import { git, readRevisionFile } from '../lib/git.js';
import { getChangedProductionFiles } from '../lib/changes.js';
import { standards } from '../standards.js';

const CHANGELOG = standards.changelog.file;

/**
 * Read a specific changelog section without its heading.
 *
 * @param contents Changelog contents.
 * @param version  Release version or Unreleased.
 * @return Section body, if present.
 */
function getSection( contents: string, version: string ): string | undefined {
	for ( const section of contents.split( /^## /m ).slice( 1 ) ) {
		const [ heading, ...lines ] = section.split( /\r\n|\r|\n/u );
		const title = heading?.trim();

		const matches =
			version === 'Unreleased'
				? title === '[Unreleased]'
				: title?.startsWith( `[${ version }] - ` );

		if ( matches ) {
			return lines.join( '\n' ).trim();
		}
	}

	return undefined;
}

/**
 * Validate changelog entries for a release.
 *
 * @param baseRef Release target branch reference.
 */
function checkReleaseChangelog( baseRef: string ): void {
	const { version } = JSON.parse(
		readRevisionFile( 'HEAD', 'package.json' )
	) as { version?: string };

	if ( ! version ) {
		throw new Error( 'Missing release version.' );
	}

	const previous = readChangelog( baseRef );
	const current = readChangelog( 'HEAD' );
	const release = getSection( current, version );

	if ( getSection( previous, version ) !== undefined ) {
		throw new Error(
			`Version ${ version } already exists in the target changelog.`
		);
	}

	if ( ! release || ! getEntries( release ).size ) {
		throw new Error( `Add changelog entries under [${ version }].` );
	}

	if ( getSection( current, 'Unreleased' ) !== '' ) {
		throw new Error(
			'The Unreleased section must be empty for a release.'
		);
	}

	console.log( `Release changelog check passed (${ version }).` );
}

/**
 * Read the changelog at a Git revision.
 *
 * @param revision Git revision.
 * @return Changelog contents.
 */
function readChangelog( revision: string ): string {
	const exists = git( [ 'ls-tree', revision, '--', CHANGELOG ] ).trim();

	return exists ? readRevisionFile( revision, CHANGELOG ) : '';
}

/**
 * Extract normalized changelog entries.
 *
 * @param contents       Changelog contents.
 * @param unreleasedOnly Restrict entries to Unreleased.
 * @return Unique changelog entries.
 */
function getEntries( contents: string, unreleasedOnly = false ): Set< string > {
	const entries = new Set< string >();
	let unreleased = false;

	for ( const line of contents.split( /\r\n|\r|\n/u ) ) {
		if ( line.startsWith( '## ' ) ) {
			unreleased = line.trim() === '## [Unreleased]';
		}

		if ( unreleasedOnly && ! unreleased ) {
			continue;
		}

		const entry = line.match( /^[-*+]\s+(\S.*)$/ )?.[ 1 ];

		if ( entry ) {
			entries.add( entry.trim().replace( /\s+/g, ' ' ) );
		}
	}

	return entries;
}

/**
 * Require new changelog entries for production changes.
 *
 * @param baseRef Target branch reference.
 * @param release Whether to validate a prepared release.
 * @return Whether validation passed.
 */
export function checkChangelogChanges(
	baseRef: string,
	release = false
): boolean {
	if ( ! baseRef || baseRef.startsWith( '-' ) ) {
		throw new Error( 'A valid Git base reference is required.' );
	}

	if ( release ) {
		checkReleaseChangelog( baseRef );
		return true;
	}

	const base = git( [ 'merge-base', baseRef, 'HEAD' ] ).trim();
	const files = getChangedProductionFiles( base );

	if ( ! files.length ) {
		console.log( 'No production changes require a changelog entry.' );
		return true;
	}

	const previous = getEntries( readChangelog( base ) );
	const current = getEntries( readChangelog( 'HEAD' ), true );

	const added = [ ...current ].filter( ( entry ) => ! previous.has( entry ) );

	if ( ! added.length ) {
		console.error(
			'Production files changed without a new Unreleased changelog entry:'
		);

		for ( const file of files ) {
			console.error( `  ${ file }` );
		}

		return false;
	}

	console.log( 'Changelog change check passed.' );

	return true;
}
