import { createRequire } from 'node:module';
import type { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';

const require = createRequire( import.meta.url );

const wordpress = require( '@wordpress/eslint-plugin' ) as {
	configs: {
		recommended: Linter.Config[];
	};
};

/**
 * Create the organizational ESLint configuration.
 *
 * @param files Source file patterns.
 * @return ESLint configuration.
 */
export default function createEslintConfig( files: string[] ): Linter.Config[] {
	return defineConfig( [
		...wordpress.configs.recommended,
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
