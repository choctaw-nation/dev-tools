import { spawnSync } from 'node:child_process';
import { styleText } from 'node:util';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FileChange } from './plan.js';

/**
 * Apply terminal colors to a unified diff.
 *
 * @param diff Unified diff.
 * @return Formatted diff.
 */
function colorizeDiff( diff: string ): string {
	return diff
		.split( '\n' )
		.map( ( line ) => {
			if ( line.startsWith( '+' ) ) {
				return styleText( 'green', line );
			}

			if ( line.startsWith( '-' ) ) {
				return styleText( 'red', line );
			}

			if ( line.startsWith( '@@' ) ) {
				return styleText( 'cyan', line );
			}

			return line;
		} )
		.join( '\n' );
}

/**
 * Generate a unified diff between two file contents.
 *
 * @param before Original contents.
 * @param after  Proposed contents.
 * @return Unified diff.
 */
function generateDiff( before: string, after: string ): string {
	const directory = mkdtempSync( join( tmpdir(), 'cno-preview-' ) );

	try {
		writeFileSync( join( directory, 'before' ), before );
		writeFileSync( join( directory, 'after' ), after );

		const result = spawnSync(
			'git',
			[
				'diff',
				'--no-index',
				'--no-prefix',
				'--no-ext-diff',
				'--no-color',
				'--',
				'before',
				'after',
			],
			{
				cwd: directory,
				encoding: 'utf8',
			}
		);

		if ( result.error ) {
			throw result.error;
		}

		if ( result.status !== 0 && result.status !== 1 ) {
			throw new Error( result.stderr || 'Unable to generate diff.' );
		}

		return result.stdout;
	} finally {
		rmSync( directory, { recursive: true, force: true } );
	}
}

/**
 * Display the proposed repository changes.
 *
 * @param changes Planned file changes.
 */
export function previewPlan( changes: FileChange[] ): void {
	if ( ! changes.length ) {
		console.log( 'Repository is up to date.' );
		return;
	}

	console.log( '\nProposed changes:\n' );

	for ( const { path, before, after } of changes ) {
		if ( before === null ) {
			console.log( styleText( 'green', `[CREATE] ${ path }` ) );
		} else if ( after === null ) {
			console.log( styleText( 'red', `[DELETE] ${ path }\n` ) );
			console.log( before );
		} else {
			console.log( styleText( 'yellow', `[UPDATE] ${ path }\n` ) );
			console.log( colorizeDiff( generateDiff( before, after ) ) );
		}

		console.log( styleText( 'dim', '-'.repeat( 60 ) ) );
	}

	console.log( `\n${ changes.length } proposed file changes.` );
}
