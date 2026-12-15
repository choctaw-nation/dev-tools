import semver from 'semver';
import { loadConfig } from '../config.js';
import { resolvePaths } from '../lib/paths.js';
import { readFile } from '../lib/files.js';
import { git, readRevisionFile, isTemplateRepository } from '../lib/git.js';

interface PackageMetadata {
	version?: string;
	packages?: Record< string, { version?: string } >;
}

/**
 * Read package metadata.
 *
 * @param file   Repository-relative JSON file path.
 * @param staged Whether to read from the Git index.
 * @return Package metadata.
 */
function readPackage( file: string, staged: boolean ): PackageMetadata {
	return JSON.parse( readFile( file, staged ) ) as PackageMetadata;
}

/**
 * Read the WordPress version header.
 *
 * @param file   WordPress header file.
 * @param staged Whether to read from the Git index.
 * @return WordPress version, if present.
 */
function readWordPressVersion(
	file: string,
	staged: boolean
): string | undefined {
	const contents = Buffer.from( readFile( file, staged ) )
		.subarray( 0, 8192 )
		.toString( 'utf8' );

	const match = contents.match( /^[ \t/*#@]*Version:[ \t]*([^\r\n]*)/im );

	return match?.[ 1 ]?.split( /\*\/|\?>/ )[ 0 ]?.trim();
}

/**
 * Check whether a version uses canonical SemVer syntax.
 *
 * @param version Version string.
 * @return Whether the version is valid.
 */
function isValidVersion( version: string ): boolean {
	const parsed = semver.parse( version );

	if ( ! parsed ) {
		return false;
	}

	const build = parsed.build.join( '.' );
	const canonical = build ? `${ parsed.version }+${ build }` : parsed.version;

	return version === canonical;
}

/**
 * Validate consistency across version-bearing files.
 *
 * @param staged                          Whether to read from the Git index.
 * @param options                         Version validation options.
 * @param options.allowUntrackedLockfiles Whether to allow lockfiles that are not tracked by Git.
 * @return Whether validation passed.
 */
export function checkVersions(
	staged = false,
	options: { allowUntrackedLockfiles?: boolean } = {}
): boolean {
	const config = loadConfig( staged );
	const { version: files } = resolvePaths( config, staged );
	const version = readPackage( files.source, staged ).version;

	if ( ! version || ! isValidVersion( version ) ) {
		throw new Error( `${ files.source }: Invalid semantic version.` );
	}

	const versions: Record< string, string | undefined > = {
		[ files.wordpress ]: readWordPressVersion( files.wordpress, staged ),
		[ files.composer ]: readPackage( files.composer, staged ).version,
	};

	if ( ! isTemplateRepository() ) {
		if ( staged || ! options.allowUntrackedLockfiles ) {
			git( [
				'ls-files',
				'--error-unmatch',
				'--',
				files.lockfile,
				files.composerLock,
			] );
		}

		readFile( files.composerLock, staged );

		const lockfile = readPackage( files.lockfile, staged );

		versions[ files.lockfile ] = lockfile.version;
		versions[ `${ files.lockfile } (root)` ] =
			lockfile.packages?.[ '' ]?.version;
	}

	let passed = true;

	for ( const [ file, actual ] of Object.entries( versions ) ) {
		if ( actual !== version ) {
			console.error(
				`${ file }: Expected ${ version }, found ${ actual ?? 'missing' }.`
			);

			passed = false;
		}
	}

	if ( passed ) {
		console.log( `Version check passed (${ version }).` );
	}

	return passed;
}

/**
 * Require a version increment for a production release.
 *
 * @param baseRef Target branch reference.
 */
export function checkVersionIncrement( baseRef: string ): void {
	const file = 'package.json';

	const previous = (
		JSON.parse( readRevisionFile( baseRef, file ) ) as PackageMetadata
	 ).version;

	const current = (
		JSON.parse( readRevisionFile( 'HEAD', file ) ) as PackageMetadata
	 ).version;

	if (
		! previous ||
		! current ||
		! isValidVersion( previous ) ||
		! isValidVersion( current )
	) {
		throw new Error( 'Cannot compare invalid semantic versions.' );
	}

	if ( ! semver.gt( current, previous ) ) {
		throw new Error(
			`A production release requires a version greater than ${ previous }. Found ${ current }.`
		);
	}

	console.log(
		`Version increment check passed (${ previous } → ${ current }).`
	);
}
