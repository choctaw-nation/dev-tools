import { defineConfig } from 'eslint/config';
import globals from 'globals';
import createEslintConfig from './src/configs/eslint.ts';

export default defineConfig( [
	...createEslintConfig( [ 'src/**/*.ts' ] ),
	{
		name: 'cno/node-cli',
		files: [ 'src/**/*.ts' ],
		languageOptions: {
			globals: globals.nodeBuiltin,
		},
		rules: {
			'no-console': 'off',
		},
	},
] );
