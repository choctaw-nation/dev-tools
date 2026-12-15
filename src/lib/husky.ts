import { existsSync } from 'node:fs';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

const preCommit = `set -e

npm run lint:staged
npm run check:file-length:staged
npm run check:version:staged
npm run typecheck --if-present
npm run check:changelog:staged
`;

/**
 * Plan changes to the organizational pre-commit hook.
 *
 * @return Proposed change, or null if unchanged.
 */
export function planHusky(): FileChange | null {
	const path = '.husky/pre-commit';
	const before = existsSync( path ) ? readFile( path ) : null;

	if ( before === preCommit ) {
		return null;
	}

	return {
		path,
		before,
		after: preCommit,
	};
}
