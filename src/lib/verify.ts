import { execFileSync } from 'node:child_process';
import type { Config } from '../config.js';
import { checkFileLengths } from '../commands/file-length.js';
import { checkVersions } from '../commands/version.js';
import { checkChangelog } from '../commands/changelog.js';
import { resolvePaths } from './paths.js';

/**
 * Execute a validation command.
 *
 * @param command Executable name.
 * @param args    Command arguments.
 * @param cwd     Working directory.
 * @return Whether validation passed.
 */
function runCheck( command: string, args: string[], cwd = '.' ): boolean {
	execFileSync( command, args, {
		cwd,
		stdio: 'inherit',
	} );

	return true;
}

/**
 * Verify the provisioned repository against development standards.
 *
 * @param config Repository configuration.
 * @return Whether all validation checks passed.
 */
export function verifyProvisioning( config: Config ): boolean {
	const { phpRoot } = resolvePaths( config );

	const checks: Record< string, () => boolean > = {
		'File length': () => checkFileLengths(),
		'Version consistency': () =>
			checkVersions( false, {
				allowUntrackedLockfiles: true,
			} ),
		Changelog: () => checkChangelog(),
		ESLint: () => runCheck( 'npm', [ 'run', 'lint:js' ] ),
		Stylelint: () => runCheck( 'npm', [ 'run', 'lint:css' ] ),
		'TypeScript (if configured)': () =>
			runCheck( 'npm', [ 'run', 'typecheck', '--if-present' ] ),
		Composer: () => runCheck( 'composer', [ 'validate' ], phpRoot || '.' ),
		PHPCS: () => runCheck( 'composer', [ 'phpcs' ], phpRoot || '.' ),
	};

	const results = new Map< string, boolean >();

	for ( const [ name, check ] of Object.entries( checks ) ) {
		console.log( `\nChecking ${ name }...` );

		try {
			results.set( name, check() );
		} catch ( error ) {
			console.error(
				error instanceof Error ? error.message : String( error )
			);

			results.set( name, false );
		}
	}

	console.log( '\nVerification results:\n' );

	for ( const [ name, passed ] of results ) {
		console.log( `${ passed ? 'PASS' : 'FAIL' }  ${ name }` );
	}

	return [ ...results.values() ].every( Boolean );
}
