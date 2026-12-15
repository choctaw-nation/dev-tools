import { existsSync } from 'node:fs';
import type { ProjectType } from '../config.js';
import { readFile } from './files.js';
import { git } from './git.js';

interface WordPressProject {
	type: ProjectType;
	headerFile: string;
}

/**
 * Determine whether a file contains a WordPress project header.
 *
 * @param file   Repository-relative file path.
 * @param type   WordPress project type.
 * @param staged Whether to read from the Git index.
 * @return Whether a valid project header exists.
 */
function hasWordPressHeader(
	file: string,
	type: ProjectType,
	staged: boolean
): boolean {
	const header = type === 'theme' ? 'Theme Name' : 'Plugin Name';

	const contents = Buffer.from( readFile( file, staged ) )
		.subarray( 0, 8192 )
		.toString( 'utf8' );

	const pattern = new RegExp(
		`^[ \\t/*#@]*${ header }:[ \\t]*([^\\r\\n]*)`,
		'im'
	);

	const name = contents
		.match( pattern )?.[ 1 ]
		?.split( /\*\/|\?>/ )[ 0 ]
		?.trim();

	return Boolean( name );
}

/**
 * Discover the WordPress project within the repository.
 *
 * @param staged Whether to inspect the Git index.
 * @return Detected WordPress project.
 */
export function discoverWordPressProject( staged = false ): WordPressProject {
	const args = [ 'ls-files', '--cached', '--deduplicate', '-z' ];

	if ( ! staged ) {
		args.push( '--others', '--exclude-standard' );
	}

	const files = git( args ).split( '\0' );
	const projects: WordPressProject[] = [];

	for ( const file of new Set( files ) ) {
		let type: ProjectType;

		if ( /^wp-content\/themes\/[^/]+\/style\.css$/.test( file ) ) {
			type = 'theme';
		} else if ( /^[^/]+\.php$/.test( file ) ) {
			type = 'plugin';
		} else {
			continue;
		}

		if ( ! staged && ! existsSync( file ) ) {
			continue;
		}

		if ( hasWordPressHeader( file, type, staged ) ) {
			projects.push( {
				type,
				headerFile: file,
			} );
		}
	}

	const [ project ] = projects;

	if ( ! project ) {
		throw new Error( 'No supported WordPress project was detected.' );
	}

	if ( projects.length > 1 ) {
		throw new Error(
			`Multiple WordPress projects detected:\n${ projects
				.map( ( item ) => item.headerFile )
				.join( '\n' ) }`
		);
	}

	return project;
}
