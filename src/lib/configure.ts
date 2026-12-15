import { createInterface } from 'node:readline';
import { validateConfig, type Config } from '../config.js';
import { git, isTemplateRepository } from './git.js';
import type { inspectRepository } from './inspect.js';

/**
 * Resolve configuration from repository inspection results.
 *
 * @param inspection Repository inspection results.
 * @return Validated repository configuration.
 */
export function resolveConfig(
	inspection: ReturnType< typeof inspectRepository >
): Config {
	const { type, existingConfig, composerFiles } = inspection;

	if ( existingConfig ) {
		if ( existingConfig.type !== type ) {
			throw new Error(
				'Existing configuration conflicts with the detected project type.'
			);
		}

		return existingConfig;
	}

	const autoload =
		type === 'plugin' || ! composerFiles.includes( 'composer.json' );

	const hasOrigin = git( [ 'remote' ] ).split( /\r?\n/ ).includes( 'origin' );

	const releaseBranches =
		hasOrigin && isTemplateRepository() ? [ 'trunk/*' ] : [ 'main' ];

	return validateConfig( {
		type,
		autoload,
		releaseBranches,
	} );
}

export type EslintMigrationDecision = 'replace' | 'preserve' | 'cancel';

/**
 * Request a migration decision for a custom ESLint configuration.
 *
 * @return Developer's migration decision.
 */
export async function configureEslintMigration(): Promise< EslintMigrationDecision > {
	if ( ! process.stdin.isTTY || ! process.stdout.isTTY ) {
		return 'cancel';
	}

	const prompt = createInterface( {
		input: process.stdin,
		output: process.stdout,
	} );

	console.log( '\nCustom ESLint configuration detected.' );
	console.log( '  1. Replace with the shared CNO configuration.' );
	console.log( '  2. Preserve the existing configuration.' );
	console.log( '  3. Cancel provisioning.' );

	try {
		prompt.setPrompt( '\nSelect an option [3]: ' );
		prompt.prompt();

		for await ( const answer of prompt ) {
			switch ( answer.trim() ) {
				case '1':
					return 'replace';
				case '2':
					return 'preserve';
				default:
					return 'cancel';
			}
		}

		return 'cancel';
	} finally {
		prompt.close();
	}
}
