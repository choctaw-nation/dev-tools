import { execFileSync } from 'node:child_process';
import { loadConfig } from '../config.js';
import { resolvePaths } from '../lib/paths.js';

/**
 * Validate Composer and PHP coding standards without modifying files.
 */
export function checkPhp(): void {
	const { phpRoot } = resolvePaths( loadConfig() );

	const options = {
		cwd: phpRoot || '.',
		stdio: 'inherit' as const,
	};

	execFileSync( 'composer', [ 'validate' ], options );
	execFileSync( 'composer', [ 'phpcs' ], options );
}
