import { existsSync } from 'node:fs';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

const preCommit = `set -e

npm run lint:staged
npm run check:file-length:staged
npm run check:version:staged
npm run check:changelog:staged
`;

const prePush = `set -e

npm run lint:js
npm run lint:css
npm run typecheck --if-present
npm exec --offline --no -- cno check-php
`;

/**
 * Plan changes to the organizational Git hooks.
 *
 * @return Proposed hook changes.
 */
export function planHusky(): FileChange[] {
	const changes: FileChange[] = [];

	const hooks = {
		'.husky/pre-commit': preCommit,
		'.husky/pre-push': prePush,
	};

	for ( const [ path, after ] of Object.entries( hooks ) ) {
		const before = existsSync( path ) ? readFile( path ) : null;

		if ( before !== after ) {
			changes.push( { path, before, after } );
		}
	}

	return changes;
}
