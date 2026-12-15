import { existsSync } from 'node:fs';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

const lintStagedConfig = `export default {
	'*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}': [
		'prettier --write',
		'eslint --fix',
	],
	'*.{css,scss}': [
		'prettier --write',
		'stylelint --fix',
	],
	'*.php': 'cno lint-php',
};
`;

/**
 * Plan changes to the organizational lint-staged configuration.
 *
 * @return Proposed change, or null if unchanged.
 */
export function planLintStaged(): FileChange | null {
	const path = 'lint-staged.config.mjs';
	const before = existsSync( path ) ? readFile( path ) : null;

	if ( before === lintStagedConfig ) {
		return null;
	}

	return {
		path,
		before,
		after: lintStagedConfig,
	};
}
