import { execFileSync } from 'node:child_process';

export const TEMPLATE_REPOSITORY = 'choctaw-nation/cno-template-theme';

/**
 * Identify the template by its GitHub origin using a local Git lookup.
 *
 * @return Whether the origin points to the template repository.
 */
export function isTemplateRepository(): boolean {
	const origin = git( [ 'ls-remote', '--get-url', 'origin' ] ).trim();
	const match = origin.match(
		/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+\/[^/]+?)\/?$/i
	);

	return (
		match?.[ 1 ]?.replace( /\.git$/i, '' ).toLowerCase() ===
		TEMPLATE_REPOSITORY
	);
}

/**
 * Execute a Git command.
 *
 * @param args Command arguments.
 * @return Command output.
 */
export function git( args: string[] ): string {
	return execFileSync( 'git', args, {
		encoding: 'utf8',
		maxBuffer: 32 * 1024 * 1024,
	} );
}

/**
 * Read a file from the Git index.
 *
 * @param file Repository-relative file path.
 * @return File contents.
 */
export function readStagedFile( file: string ): string {
	return git( [ 'show', `:${ file }` ] );
}

/**
 * Read a file at a specific Git revision.
 *
 * @param revision Git revision.
 * @param file     Repository-relative file path.
 * @return File contents.
 */
export function readRevisionFile( revision: string, file: string ): string {
	return git( [ 'show', `${ revision }:${ file }` ] );
}
