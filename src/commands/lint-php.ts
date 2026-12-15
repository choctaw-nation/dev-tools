import { spawnSync } from 'node:child_process';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { loadConfig } from '../config.js';
import { resolvePaths } from '../lib/paths.js';

/**
 * Run a Composer-installed PHP linting executable.
 *
 * @param command Executable name.
 * @param files   Absolute file paths.
 * @param cwd     Composer directory.
 * @return Process exit status.
 */
function runPhpLinter(
	command: 'phpcbf' | 'phpcs',
	files: string[],
	cwd: string
): number {
	const executable = resolve( cwd, 'vendor/bin', command );

	const result = spawnSync( executable, files, {
		cwd,
		stdio: 'inherit',
	} );

	if ( result.error ) {
		throw result.error;
	}

	return result.status ?? 1;
}

/**
 * Auto-fix and validate PHP files within the WordPress project.
 *
 * @param files Files supplied by lint-staged.
 * @return Whether PHP linting passed.
 */
export function lintPhp( files: string[] ): boolean {
	const config = loadConfig();
	const paths = resolvePaths( config );

	const sourceRoot = resolve( paths.sourceRoot );
	const phpRoot = resolve( paths.phpRoot );

	const phpFiles = files
		.map( ( file ) => resolve( file ) )
		.filter( ( file ) => {
			const path = relative( sourceRoot, file );

			return (
				path !== '..' &&
				! path.startsWith( `..${ sep }` ) &&
				! isAbsolute( path ) &&
				path.endsWith( '.php' )
			);
		} );

	if ( ! phpFiles.length ) {
		return true;
	}

	const status = runPhpLinter( 'phpcbf', phpFiles, phpRoot );

	if ( ! [ 0, 1, 2 ].includes( status ) ) {
		return false;
	}

	return runPhpLinter( 'phpcs', phpFiles, phpRoot ) === 0;
}
