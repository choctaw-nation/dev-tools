import semver from 'semver';
import { dirname } from 'node:path/posix';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadConfig } from '../config.js';
import { standards } from '../standards.js';
import { readFile } from '../lib/files.js';
import { resolvePaths } from '../lib/paths.js';
import { git, isTemplateRepository } from '../lib/git.js';
import { checkVersions } from './version.js';
import { checkChangelog } from './changelog.js';

/**
 * Prepare an updated npm lockfile without changing dependencies.
 *
 * @param file    npm lockfile path.
 * @param current Current version.
 * @param next    Next release version.
 * @return Updated lockfile contents.
 */
function updateNpmLockfile(
	file: string,
	current: string,
	next: string
): string {
	const contents = readFile( file );
	const data = JSON.parse( contents ) as {
		version?: string;
		packages?: Record< string, { version?: string } >;
	};

	const root = data.packages?.[ '' ];

	if ( data.version !== current || root?.version !== current ) {
		throw new Error( 'npm lockfile version mismatch.' );
	}

	data.version = next;
	root.version = next;

	const indent = contents.match( /\n([ \t]+)"/ )?.[ 1 ] ?? '\t';

	return JSON.stringify( data, null, indent ) + '\n';
}

/**
 * Promote Unreleased changelog entries into a new release.
 *
 * @param next Next release version.
 * @return Updated changelog contents.
 */
function updateChangelog( next: string ): string {
	const contents = readFile( standards.changelog.file );
	const heading = contents.match( /^## \[Unreleased\][ \t]*\r?$/m );

	if ( heading?.index === undefined ) {
		throw new Error( 'Missing Unreleased section.' );
	}

	const start = heading.index + heading[ 0 ].length;
	const remainder = contents.slice( start );
	const boundary = remainder.search( /^## /m );

	const entries = (
		boundary === -1 ? remainder : remainder.slice( 0, boundary )
	).trim();

	if ( ! /^[-*+]\s+\S/m.test( entries ) ) {
		throw new Error( 'No Unreleased changelog entries.' );
	}

	const history = boundary === -1 ? '' : remainder.slice( boundary );

	if (
		history
			.split( /\r?\n/ )
			.some( ( line ) => line.startsWith( `## [${ next }] - ` ) )
	) {
		throw new Error( `Release ${ next } already exists.` );
	}

	const date = new Date().toISOString().slice( 0, 10 );
	const newline = contents.includes( '\r\n' ) ? '\r\n' : '\n';

	return (
		[
			contents.slice( 0, heading.index ).trimEnd(),
			'## [Unreleased]',
			`## [${ next }] - ${ date }${ newline }${ newline }${ entries }`,
			history,
		]
			.filter( Boolean )
			.join( newline.repeat( 2 ) )
			.trimEnd() + newline
	);
}

/**
 * Calculate and optionally apply the next release version.
 *
 * @param increment Semantic version increment.
 * @param apply     Whether to apply the proposed changes.
 */
export function prepareRelease(
	increment: string | undefined,
	apply = false
): void {
	if (
		increment !== 'major' &&
		increment !== 'minor' &&
		increment !== 'patch'
	) {
		throw new Error( 'Expected major, minor, or patch.' );
	}

	const { version: files } = resolvePaths( loadConfig() );

	const { version } = JSON.parse( readFile( files.source ) ) as {
		version?: string;
	};

	if ( ! version || ! semver.valid( version ) ) {
		throw new Error( 'Invalid current version.' );
	}

	const next = semver.inc( version, increment );

	if ( ! next ) {
		throw new Error( 'Unable to calculate the next version.' );
	}

	const updates = new Map( [
		[ files.source, updateJsonVersion( files.source, version, next ) ],
		[ files.composer, updateJsonVersion( files.composer, version, next ) ],
		[
			files.wordpress,
			updateWordPressVersion( files.wordpress, version, next ),
		],
	] );

	const composerLock = isTemplateRepository()
		? undefined
		: files.composerLock;

	if ( composerLock ) {
		git( [
			'ls-files',
			'--error-unmatch',
			'--',
			files.lockfile,
			composerLock,
		] );

		updates.set(
			files.lockfile,
			updateNpmLockfile( files.lockfile, version, next )
		);

		console.log( `Composer lockfile refresh required: ${ composerLock }` );
	}

	updates.set( standards.changelog.file, updateChangelog( next ) );

	console.log( 'Files to update:' );

	for ( const file of updates.keys() ) {
		console.log( `  ${ file }` );
	}

	console.log( `Proposed release: ${ version } → ${ next }` );

	if ( apply ) {
		applyRelease( updates, composerLock );
	} else {
		console.log( 'Preview only. Use --apply to prepare the release.' );
	}
}

/**
 * Apply and validate the proposed release changes.
 *
 * @param updates      Proposed file contents.
 * @param composerLock Composer lockfile path, if required.
 */
function applyRelease(
	updates: Map< string, string >,
	composerLock?: string
): void {
	if ( git( [ 'status', '--porcelain' ] ).trim() ) {
		throw new Error( 'Release preparation requires a clean working tree.' );
	}

	const originals = new Map< string, Buffer >();

	for ( const file of updates.keys() ) {
		originals.set( file, readFileSync( file ) );
	}

	if ( composerLock ) {
		originals.set( composerLock, readFileSync( composerLock ) );
	}

	try {
		for ( const [ file, contents ] of updates ) {
			writeFileSync( file, contents );
		}

		if ( composerLock ) {
			execFileSync(
				'composer',
				[
					'update',
					'--lock',
					'--no-install',
					'--no-scripts',
					'--no-plugins',
					'--no-interaction',
				],
				{
					cwd: dirname( composerLock ),
					stdio: 'inherit',
				}
			);
		}

		if ( ! checkVersions() || ! checkChangelog() ) {
			throw new Error( 'Release validation failed.' );
		}
	} catch ( error ) {
		for ( const [ file, contents ] of originals ) {
			writeFileSync( file, contents );
		}

		throw error;
	}

	console.log( 'Release prepared. Review changes before committing.' );
}

/**
 * Prepare a JSON manifest with an updated version.
 *
 * @param file    Manifest file path.
 * @param current Current version.
 * @param next    Next release version.
 * @return Updated file contents.
 */
function updateJsonVersion(
	file: string,
	current: string,
	next: string
): string {
	const contents = readFile( file );
	const data = JSON.parse( contents ) as { version?: string };

	if ( data.version !== current ) {
		throw new Error( `${ file }: Version mismatch.` );
	}

	data.version = next;

	const indent = contents.match( /\n([ \t]+)"/ )?.[ 1 ] ?? '\t';

	return JSON.stringify( data, null, indent ) + '\n';
}

/**
 * Prepare an updated WordPress version header.
 *
 * @param file    WordPress header file path.
 * @param current Current version.
 * @param next    Next release version.
 * @return Updated file contents.
 */
function updateWordPressVersion(
	file: string,
	current: string,
	next: string
): string {
	const contents = readFile( file );
	const pattern = /^([ \t/*#@]*Version:[ \t]*)([^\r\n]*)/im;
	const match = contents.match( pattern );
	const version = match?.[ 2 ]?.split( /\*\/|\?>/ )[ 0 ]?.trim();

	if ( version !== current ) {
		throw new Error( `${ file }: WordPress version mismatch.` );
	}

	return contents.replace(
		pattern,
		( _, prefix: string, value: string ) =>
			prefix + value.replace( current, next )
	);
}
