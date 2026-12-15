import { lstatSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { git } from './git.js';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

/**
 * Validate a planned file change before modifying the repository.
 *
 * @param change Proposed file change.
 */
function validateChange( change: FileChange ): void {
	const path = relative( process.cwd(), resolve( change.path ) );
	const segments = path.split( sep );

	if (
		! path ||
		isAbsolute( path ) ||
		segments[ 0 ] === '..' ||
		segments.some( ( segment ) => segment.toLowerCase() === '.git' )
	) {
		throw new Error( `Invalid provisioning path: ${ change.path }` );
	}

	let current = process.cwd();

	for ( const segment of segments ) {
		current = resolve( current, segment );

		const entry = lstatSync( current, {
			throwIfNoEntry: false,
		} );

		if ( entry?.isSymbolicLink() ) {
			throw new Error( `Symbolic links are not supported: ${ current }` );
		}
	}

	const entry = lstatSync( change.path, {
		throwIfNoEntry: false,
	} );

	if ( entry && ! entry.isFile() ) {
		throw new Error( `Expected a file: ${ change.path }` );
	}

	const before = entry ? readFile( change.path ) : null;

	if ( before !== change.before ) {
		throw new Error( `File changed since planning: ${ change.path }` );
	}
}

/**
 * Apply the approved repository provisioning plan.
 *
 * @param changes Approved file changes.
 */
export function applyPlan( changes: FileChange[] ): void {
	if (
		git( [
			'--no-optional-locks',
			'status',
			'--porcelain=v1',
			'--untracked-files=all',
		] ).trim()
	) {
		throw new Error( 'Working tree is no longer clean.' );
	}

	for ( const change of changes ) {
		validateChange( change );
	}

	for ( const { path, after } of changes ) {
		if ( after === null ) {
			unlinkSync( path );
		} else {
			mkdirSync( dirname( path ), { recursive: true } );
			writeFileSync( path, after, 'utf8' );
		}

		console.log( `Applied: ${ path }` );
	}
}
