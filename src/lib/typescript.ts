import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path/posix';
import { isDeepStrictEqual, styleText } from 'node:util';
import type { Config } from '../config.js';
import { readFile } from './files.js';
import { resolvePaths } from './paths.js';
import type { FileChange } from './plan.js';

interface TypeScriptConfig {
	extends?: string | string[];
	compilerOptions?: Record< string, unknown >;
	[ key: string ]: unknown;
}

const sharedConfig = '@choctawnationofoklahoma/dev-tools/tsconfig.json';

/**
 * Plan changes to the repository's TypeScript configuration.
 *
 * @param config Repository configuration.
 * @return Proposed change, or null if unchanged.
 */
export function planTypeScript( config: Config ): FileChange | null {
	const path = 'tsconfig.json';
	const before = existsSync( path ) ? readFile( path ) : null;
	const { sourceRoot } = resolvePaths( config );

	const baseline = JSON.parse(
		readFileSync(
			new URL( '../../templates/tsconfig.json', import.meta.url ),
			'utf8'
		)
	) as TypeScriptConfig;

	let manifest: TypeScriptConfig;

	try {
		manifest =
			before === null
				? {
						include: [ join( sourceRoot, '**/*' ) ],
						exclude: [
							'tools',
							'docs',
							'**/tests/**',
							'**/__tests__/**',
							'**/node_modules/**',
							'**/vendor/**',
							'**/dist/**',
							'**/build/**',
							'**/*.test.*',
							'**/*.spec.*',
							'**/*.config.*',
						].map( ( pattern ) => join( sourceRoot, pattern ) ),
					}
				: JSON.parse( before );
	} catch {
		console.warn( `${ path }: Manual migration required.` );

		return null;
	}

	if ( manifest.extends ) {
		if ( manifest.extends && manifest.extends !== sharedConfig ) {
			console.warn(
				styleText(
					'yellow',
					`${ path }: Existing configuration inheritance preserved.`
				)
			);

			return null;
		}

		return null;
	}

	manifest.extends = sharedConfig;

	const options = manifest.compilerOptions ?? {};
	if ( options.moduleResolution === 'node' ) {
		delete options.moduleResolution;
	}

	for ( const [ key, value ] of Object.entries(
		baseline.compilerOptions ?? {}
	) ) {
		if ( isDeepStrictEqual( options[ key ], value ) ) {
			delete options[ key ];
		}
	}

	if ( Object.keys( options ).length ) {
		manifest.compilerOptions = options;
	} else {
		delete manifest.compilerOptions;
	}

	const after = JSON.stringify( manifest, null, '\t' ) + '\n';

	return before === after ? null : { path, before, after };
}
