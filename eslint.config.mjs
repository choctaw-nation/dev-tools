import { defineConfig } from 'eslint/config';
import createEslintConfig from './src/configs/eslint.ts';

export default defineConfig( [
	...createEslintConfig( [ 'src/**/*.ts' ], [ 'src/**/*.ts' ] ),
	{
		name: 'cno/node-cli',
		files: [ 'src/**/*.ts' ],
		rules: {
			'no-console': 'off',
		},
	},
] );
