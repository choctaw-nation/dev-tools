import { existsSync, lstatSync } from 'node:fs';
import { extname, matchesGlob } from 'node:path';
import { styleText } from 'node:util';
import { loadConfig } from '../config.js';
import { standards } from '../standards.js';
import { git } from '../lib/git.js';
import { readFile } from '../lib/files.js';

const MAX_LINES = standards.fileLength.maxLines;
const EXTENSIONS = new Set< string >( standards.source.extensions );

/**
 * Retrieve eligible repository files.
 *
 * @param staged Whether to retrieve only staged files.
 * @return Repository-relative file paths.
 */
function getFiles( staged: boolean ): string[] {
	const { fileLengthExclusions = [] } = loadConfig( staged );
	const output = staged
		? git( [
				'diff',
				'--cached',
				'--name-only',
				'--no-renames',
				'--diff-filter=AMT',
				'-z',
				'--',
			] )
		: git( [
				'ls-files',
				'-z',
				'--cached',
				'--others',
				'--exclude-standard',
			] );

	return [ ...new Set( output.split( '\0' ) ) ]
		.filter( ( file ) => EXTENSIONS.has( extname( file ) ) )
		.filter(
			( file ) =>
				! fileLengthExclusions.some( ( pattern ) =>
					matchesGlob( file, pattern )
				)
		)
		.filter(
			( file ) =>
				staged || ( existsSync( file ) && lstatSync( file ).isFile() )
		)
		.sort();
}

/**
 * Count physical lines in a file.
 *
 * @param file   Repository-relative file path.
 * @param staged Whether to read from the Git index.
 * @return Number of lines.
 */
function countLines( file: string, staged: boolean ): number {
	const lines = readFile( file, staged ).split( /\r\n|\r|\n/u );

	return lines.length - Number( lines.at( -1 ) === '' );
}

/**
 * Validate file lengths against the organizational limit.
 *
 * @param staged Whether to validate only staged files.
 * @return Whether validation passed.
 */
export function checkFileLengths( staged = false ): boolean {
	const files = getFiles( staged );
	let passed = true;

	for ( const file of files ) {
		const lines = countLines( file, staged );

		if ( lines > MAX_LINES ) {
			console.error(
				styleText( 'red', `${ file }: ${ lines }/${ MAX_LINES } lines` )
			);
			passed = false;
		}
	}

	if ( passed ) {
		console.log(
			styleText(
				'green',
				`File length check passed (${ files.length } files).`
			)
		);
	}

	return passed;
}
