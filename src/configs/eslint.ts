import { createRequire } from 'node:module';
import type { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

const require = createRequire( import.meta.url );

const wordpress = require( '@wordpress/eslint-plugin' ) as {
	configs: {
		recommended: Linter.Config[];
	};
};

/**
 * Create the organizational ESLint configuration.
 *
 * @param files               Source file patterns.
 * @param additionalNodeFiles Additional Node.js file patterns.
 * @return ESLint configuration.
 */
export default function createEslintConfig(
	files: string[],
	additionalNodeFiles: string[] = []
): Linter.Config[] {
	const nodeFiles = [
		'**/*.config.{js,mjs,cjs,ts,mts,cts}',
		'tools/**/*.{js,mjs,cjs,ts,mts,cts}',
		'specs/**/*.{js,mjs,cjs,ts,mts,cts}',
		...additionalNodeFiles,
	];

	return defineConfig( [
		...wordpress.configs.recommended.map( ( config ) =>
			config.languageOptions?.globals
				? {
						...config,
						languageOptions: {
							...config.languageOptions,
							globals: {},
						},
					}
				: config
		),
		{
			name: 'cno/browser',
			files,
			ignores: nodeFiles,
			languageOptions: {
				globals: {
					...globals.browser,
					wp: 'readonly',
					SCRIPT_DEBUG: 'readonly',
				},
			},
		},
		{
			name: 'cno/node',
			files: nodeFiles,
			languageOptions: {
				globals: globals.nodeBuiltin,
			},
		},
		{
			name: 'cno/recommended',
			files,
			rules: {
				'jsdoc/require-param': 'off',
				'jsdoc/require-param-description': 'error',
				'jsdoc/require-param-name': 'off',
				'no-console': 'warn',
				'import/no-duplicates': 'error',
			},
		},
	] );
}
