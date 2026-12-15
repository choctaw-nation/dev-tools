import semver from 'semver';
import { readFile } from '../lib/files.js';
import { standards } from '../standards.js';

const FILE = standards.changelog.file;
const STAGED = process.argv.includes( '--staged' );

const CATEGORIES = new Set( [
	'Added',
	'Changed',
	'Deprecated',
	'Removed',
	'Fixed',
	'Security',
] );

/**
 * Validate an ISO-formatted calendar date.
 *
 * @param date Date string.
 * @return Whether the date is valid.
 */
function isValidDate( date: string ): boolean {
	const parsed = new Date( date );

	return (
		/^\d{4}-\d{2}-\d{2}$/.test( date ) &&
		! Number.isNaN( parsed.getTime() ) &&
		parsed.toISOString().slice( 0, 10 ) === date
	);
}

/**
 * Validate changelog headings and release metadata.
 *
 * @param staged Whether to read from the Git index.
 * @return Whether validation passed.
 */
export function checkChangelog( staged = false ): boolean {
	const contents = readFile( FILE, staged );
	const lines = contents.split( /\r\n|\r|\n/u );
	const versions = new Set< string >();

	let hasUnreleased = false;
	let hasSection = false;
	let passed = true;

	/**
	 * Report a changelog violation.
	 *
	 * @param message Diagnostic message.
	 * @param line    Line number.
	 */
	function reportError( message: string, line: number ): void {
		console.error( `${ FILE }:${ line }: ${ message }` );
		passed = false;
	}

	if ( contents.trimStart().split( /\r?\n/ )[ 0 ] !== '# Changelog' ) {
		reportError( 'Expected "# Changelog" document title.', 1 );
	}

	for ( const [ index, line ] of lines.entries() ) {
		const heading = line.trim();
		const lineNumber = index + 1;

		if ( heading.startsWith( '## ' ) ) {
			if ( ! hasSection && heading !== '## [Unreleased]' ) {
				reportError(
					'First section must be [Unreleased].',
					lineNumber
				);
			}

			hasSection = true;

			if ( heading === '## [Unreleased]' ) {
				if ( hasUnreleased ) {
					reportError( 'Duplicate Unreleased section.', lineNumber );
				}

				hasUnreleased = true;
				continue;
			}

			const [ , version, date ] =
				heading.match(
					/^## \[(\d[^\]\s]*)\] - (\d{4}-\d{2}-\d{2})(?: \[YANKED\])?$/
				) ?? [];

			if ( ! version || ! date ) {
				reportError( 'Invalid release heading.', lineNumber );
				continue;
			}

			if ( ! semver.valid( version ) ) {
				reportError( `Invalid version: ${ version }.`, lineNumber );
			}

			if ( ! isValidDate( date ) ) {
				reportError( `Invalid release date: ${ date }.`, lineNumber );
			}

			if ( versions.has( version ) ) {
				reportError( `Duplicate version: ${ version }.`, lineNumber );
			}

			versions.add( version );
		}

		if ( heading.startsWith( '### ' ) ) {
			const category = heading.slice( 4 );

			if ( ! hasSection || ! CATEGORIES.has( category ) ) {
				reportError(
					`Invalid change category: ${ category }.`,
					lineNumber
				);
			}
		}
	}

	if ( ! hasUnreleased ) {
		reportError( 'Missing Unreleased section.', 1 );
	}

	if ( passed ) {
		console.log( 'Changelog structure check passed.' );
	}

	return passed;
}
