import { execFileSync } from 'node:child_process';
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	globSync,
} from 'node:fs';
import { join } from 'node:path';

/**
 * Generate a ZIP archive containing the repository's AI context files.
 */
export function zipAi(): void {
	const { name, version, aiFiles } = JSON.parse(
		readFileSync( 'package.json', 'utf8' )
	) as {
		name: string;
		version: string;
		aiFiles: string[];
	};

	if ( ! Array.isArray( aiFiles ) || ! aiFiles.length ) {
		throw new Error( 'Add at least one path to aiFiles in package.json.' );
	}

	const archivePaths = new Set< string >();

	for ( const entry of aiFiles ) {
		if ( existsSync( entry ) ) {
			archivePaths.add( entry );
			continue;
		}

		const matches = globSync( entry );

		if ( matches.length === 0 ) {
			throw new Error(
				`No files or directories match aiFiles entry: ${ entry }`
			);
		}

		for ( const match of matches ) {
			archivePaths.add( match );
		}
	}

	const now = new Date();
	const year = now.getFullYear();
	const month = String( now.getMonth() + 1 ).padStart( 2, '0' );
	const day = String( now.getDate() ).padStart( 2, '0' );
	const hour = String( now.getHours() ).padStart( 2, '0' );
	const minute = String( now.getMinutes() ).padStart( 2, '0' );
	const second = String( now.getSeconds() ).padStart( 2, '0' );

	const timestamp = `${ year }-${ month }-${ day }--${ hour }-${ minute }-${ second }`;
	const packageName = name.split( '/' ).at( -1 );
	const output = `${ packageName }--${ version }--${ timestamp }.zip`;
	const tempDir = mkdtempSync( '.ai-zip-' );
	const archive = join( tempDir, 'archive.zip' );

	try {
		execFileSync(
			'zip',
			[ '-q', '-r', '-y', '-MM', archive, '--', ...archivePaths ],
			{ stdio: 'inherit' }
		);

		renameSync( archive, output );
		console.log( `Created ${ output }` );
	} finally {
		rmSync( tempDir, { recursive: true, force: true } );
	}
}
