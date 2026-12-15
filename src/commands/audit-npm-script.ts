import semver from 'semver';
import { execFileSync, spawnSync } from 'node:child_process';
import {
	appendFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	writeFileSync,
} from 'node:fs';
import { join, basename } from 'node:path';

interface PackedPackage {
	filename: string;
	files: { path: string }[];
}

const riskPatterns = {
	'01-lifecycle':
		/preinstall|postinstall|prepare|node-gyp|node-pre-gyp|prebuild-install/i,
	'02-shell-exec':
		/child_process|exec|spawn|shell:\s*true|\/bin\/sh|cmd\.exe|powershell/i,
	'03-network': /curl|wget|fetch|https?:\/\/|request\(|axios|got\(/i,
	'04-dynamic-code':
		/eval|Function\(|setTimeout\(|setInterval\(|vm\.runIn|vm\.Script/i,
	'05-obfuscation': /base64|atob|btoa|fromCharCode|charCodeAt|Buffer\.from/i,
	'06-filesystem':
		/chmod|chown|sudo|rm\s+-rf|unlink|rmdir|writeFile|appendFile|mkdir/i,
	'07-secrets-env':
		/npmrc|\.ssh|token|password|passwd|secret|credential|private_key|process\.env/i,
};

/**
 * Collect an npm package for manual security review.
 *
 * @param specifier Exact npm package name and version.
 */
export function auditNpmScript( specifier: string ): void {
	const separator = specifier.lastIndexOf( '@' );
	const name = specifier.slice( 0, separator );
	const version = specifier.slice( separator + 1 );

	if (
		separator <= 0 ||
		! /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test( name ) ||
		! /^\d/.test( version ) ||
		! semver.valid( version )
	) {
		throw new Error(
			'Provide an exact package version, e.g. @parcel/watcher@2.5.6.'
		);
	}

	const auditRoot = '.tmp/npm-audit';
	const safeName = specifier.replace( /^@/, '' ).replace( /[/@]/g, '-' );

	mkdirSync( auditRoot, { recursive: true } );

	const directory = mkdtempSync( join( auditRoot, `${ safeName }-` ) );

	console.log( `Auditing ${ specifier }` );

	const explanation = spawnSync( 'npm', [ 'explain', specifier ], {
		encoding: 'utf8',
	} );

	if ( explanation.error ) {
		throw explanation.error;
	}

	writeFileSync(
		join( directory, 'explain.txt' ),
		( explanation.stdout ?? '' ) + ( explanation.stderr ?? '' )
	);

	const metadata = execFileSync(
		'npm',
		[
			'view',
			specifier,
			'scripts',
			'repository',
			'dist.integrity',
			'--json',
		],
		{ encoding: 'utf8' }
	);

	writeFileSync( join( directory, 'npm-view.json' ), metadata );

	const archive = execFileSync(
		'npm',
		[
			'pack',
			specifier,
			'--ignore-scripts',
			'--json',
			'--pack-destination',
			directory,
		],
		{ encoding: 'utf8' }
	);

	writeFileSync( join( directory, 'npm-pack.json' ), archive );

	const packed = inspectLifecycleScripts( directory, archive );

	scanPackage( directory, packed );

	console.log( `Package collected: ${ directory }` );
}

/**
 * Inspect lifecycle scripts without executing package code.
 *
 * @param directory Audit output directory.
 * @param archive   JSON output from npm pack.
 */
function inspectLifecycleScripts(
	directory: string,
	archive: string
): PackedPackage {
	const packages = JSON.parse( archive ) as Record< string, PackedPackage >;
	const [ packed ] = Object.values( packages );

	if (
		! packed?.filename ||
		basename( packed.filename ) !== packed.filename ||
		! packed.filename.endsWith( '.tgz' ) ||
		! Array.isArray( packed.files )
	) {
		throw new Error( 'Invalid npm pack metadata.' );
	}

	const manifest = execFileSync(
		'tar',
		[
			'-xOzf',
			join( directory, packed.filename ),
			'--',
			'package/package.json',
		],
		{ encoding: 'utf8' }
	);

	const pkg = JSON.parse( manifest ) as {
		scripts?: Record< string, string >;
		gypfile?: boolean;
	};

	const scripts = pkg.scripts ?? {};

	const lifecycle = [
		'preinstall',
		'install',
		'postinstall',
		'prepublish',
		'preprepare',
		'prepare',
		'postprepare',
	];

	const findings: string[] = [];

	for ( const name of lifecycle ) {
		if ( scripts[ name ] ) {
			findings.push( `${ name }: ${ scripts[ name ] }` );
		}
	}

	const hasBinding = packed.files.some(
		( file ) => file.path === 'binding.gyp'
	);

	if (
		hasBinding &&
		pkg.gypfile !== false &&
		! scripts.preinstall &&
		! scripts.install
	) {
		findings.push( 'install: node-gyp rebuild (implicit)' );
	}

	writeFileSync( join( directory, 'package.json' ), manifest );

	writeFileSync(
		join( directory, 'lifecycle-scripts.txt' ),
		findings.length
			? findings.join( '\n' ) + '\n'
			: 'No lifecycle scripts detected.\n'
	);

	return packed;
}

/**
 * Read a text file from an npm archive without extracting it.
 *
 * @param archive Archive filesystem path.
 * @param path    Relative package file path.
 * @return File contents, or null if the file cannot be scanned.
 */
function readArchiveFile( archive: string, path: string ): string | null {
	if (
		/[\x00-\x1f\x7f\\*?\[\]]/.test( path ) ||
		path
			.split( '/' )
			.some(
				( segment ) => ! segment || segment === '.' || segment === '..'
			)
	) {
		return null;
	}

	const result = spawnSync(
		'tar',
		[ '-xOzf', archive, '--', `package/${ path }` ],
		{
			maxBuffer: 8 * 1024 * 1024,
			timeout: 10_000,
		}
	);

	if ( result.error || result.status !== 0 || result.stdout.includes( 0 ) ) {
		return null;
	}

	try {
		return new TextDecoder( 'utf-8', {
			fatal: true,
		} ).decode( result.stdout );
	} catch {
		return null;
	}
}

/**
 * Scan package contents for potentially risky code patterns.
 *
 * @param directory Audit output directory.
 * @param packed    Validated package archive metadata.
 */
function scanPackage( directory: string, packed: PackedPackage ): void {
	const archive = join( directory, packed.filename );
	const output = join( directory, 'risky-patterns' );
	const categories = Object.entries( riskPatterns );
	const allFile = join( output, 'all.txt' );
	const skippedFile = join( output, 'skipped.txt' );
	const categoryCounts = new Map< string, number >();
	const fileCounts = new Map< string, number >();

	let matchedLines = 0;
	let skippedFiles = 0;

	mkdirSync( output, { recursive: true } );

	writeFileSync( allFile, '' );
	writeFileSync( skippedFile, '' );

	for ( const [ category ] of categories ) {
		writeFileSync( join( output, `${ category }.txt` ), '' );
	}

	for ( const { path } of packed.files ) {
		const contents = readArchiveFile( archive, path );

		if ( contents === null ) {
			skippedFiles++;
			appendFileSync( skippedFile, JSON.stringify( path ) + '\n' );
			continue;
		}

		const lines = contents.split( /\r?\n/ );

		for ( const [ index, line ] of lines.entries() ) {
			const matches = categories.filter( ( [ , pattern ] ) =>
				pattern.test( line )
			);

			if ( ! matches.length ) {
				matchedLines++;

				fileCounts.set( path, ( fileCounts.get( path ) ?? 0 ) + 1 );
				continue;
			}

			const finding = `${ path }:${ index + 1 }:${ line }\n`;

			appendFileSync( allFile, finding );

			for ( const [ category ] of matches ) {
				categoryCounts.set(
					category,
					( categoryCounts.get( category ) ?? 0 ) + 1
				);
				appendFileSync( join( output, `${ category }.txt` ), finding );
			}
		}
	}

	const reviewFile = join( output, 'review-first.txt' );

	writeFileSync( reviewFile, '' );

	for ( const [ category ] of categories ) {
		appendFileSync(
			reviewFile,
			readFileSync( join( output, `${ category }.txt` ) )
		);
	}

	const summary = [
		'Risky pattern summary',
		'',
		`Package files: ${ packed.files.length }`,
		`Scanned files: ${ packed.files.length - skippedFiles }`,
		`Skipped files: ${ skippedFiles }`,
		`Matching lines: ${ matchedLines }`,
		`Affected files: ${ fileCounts.size }`,
		'',
		'Findings by category:',
		...categories.map(
			( [ category ] ) =>
				`${ category }: ${ categoryCounts.get( category ) ?? 0 }`
		),
		'',
		'Most common matching files:',
		...[ ...fileCounts.entries() ]
			.sort( ( a, b ) => b[ 1 ] - a[ 1 ] )
			.slice( 0, 25 )
			.map( ( [ path, count ] ) => `${ count }\t${ path }` ),
		'',
		'Pattern matching does not establish package safety.',
		'Review lifecycle scripts and skipped files separately.',
	];

	writeFileSync( join( output, 'summary.txt' ), summary.join( '\n' ) + '\n' );

	console.log( summary.join( '\n' ) );
}
