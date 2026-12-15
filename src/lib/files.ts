import { readFileSync } from 'node:fs';
import { readStagedFile } from './git.js';

/**
 * Read a file from the working directory or Git index.
 *
 * @param file   Repository-relative file path.
 * @param staged Whether to read from the Git index.
 * @return File contents.
 */
export function readFile( file: string, staged = false ): string {
	return staged ? readStagedFile( file ) : readFileSync( file, 'utf8' );
}
