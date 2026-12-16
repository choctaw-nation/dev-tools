import { existsSync, readFileSync } from 'node:fs';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

/**
 * Plan changes to a managed Copilot skill.
 *
 * @param name Skill directory name.
 * @return Proposed change, or null if unchanged.
 */
export function planCopilotSkill(
	name: 'prepare-release' | 'remediate'
): FileChange | null {
	const path = `.github/skills/${ name }/SKILL.md`;
	const before = existsSync( path ) ? readFile( path ) : null;

	const after = readFileSync(
		new URL( `../../templates/${ name }/SKILL.md`, import.meta.url ),
		'utf8'
	);

	return before === after ? null : { path, before, after };
}

/**
 * Plan changes to managed Copilot instructions.
 *
 * @return Proposed change, or null if unchanged.
 */
export function planCopilotInstructions(): FileChange | null {
	const path = '.github/copilot-instructions.md';
	const before = existsSync( path ) ? readFile( path ) : null;

	const begin = '<!-- cno:begin -->';
	const end = '<!-- cno:end -->';

	const instructions = readFileSync(
		new URL( '../../templates/copilot-instructions.md', import.meta.url ),
		'utf8'
	).trim();

	const managed = `${ begin }\n\n${ instructions }\n\n${ end }`;
	const existing = before ?? '';

	const startIndex = existing.indexOf( begin );
	const endIndex = existing.indexOf( end );

	let after: string;

	if ( startIndex === -1 && endIndex === -1 ) {
		after = existing ? `${ managed }\n\n${ existing }` : `${ managed }\n`;
	} else {
		if (
			startIndex === -1 ||
			endIndex < startIndex ||
			startIndex !== existing.lastIndexOf( begin ) ||
			endIndex !== existing.lastIndexOf( end )
		) {
			throw new Error( `Invalid managed section in ${ path }.` );
		}

		after =
			existing.slice( 0, startIndex ) +
			managed +
			existing.slice( endIndex + end.length );
	}

	return before === after ? null : { path, before, after };
}
