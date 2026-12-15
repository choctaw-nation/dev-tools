import { isDeepStrictEqual } from 'node:util';
import { loadConfig } from '../config.js';
import { standards } from '../standards.js';
import { git, readRevisionFile } from './git.js';
import { resolvePaths } from './paths.js';

type Manifest = {
	dependencies?: Record< string, string >;
	require?: Record< string, string >;
	autoload?: Record< string, unknown >;
	scripts?: Record< string, unknown >;
};

/**
 * Determine whether a file affects production code.
 *
 * @param file       Repository-relative file path.
 * @param sourceRoot Repository-relative application root.
 * @return Whether the file affects production code.
 */
export function isProductionFile( file: string, sourceRoot: string ): boolean {
	const { directories, files, buildFiles, excludedPaths } = standards.source;

	if ( buildFiles.some( ( path ) => path === file ) ) {
		return true;
	}

	if ( excludedPaths.some( ( pattern ) => pattern.test( file ) ) ) {
		return false;
	}

	const prefix = sourceRoot ? `${ sourceRoot }/` : '';

	if ( ! file.startsWith( prefix ) ) {
		return false;
	}

	const relativePath = file.slice( prefix.length );

	if ( files.some( ( path ) => path === relativePath ) ) {
		return true;
	}

	if ( ! relativePath.includes( '/' ) && relativePath.endsWith( '.php' ) ) {
		return true;
	}

	return directories.some( ( directory ) =>
		relativePath.startsWith( `${ directory }/` )
	);
}

/**
 * Normalize WordPress release metadata for content comparison.
 *
 * @param contents WordPress file contents.
 * @return Contents with release metadata values removed.
 */
function normalizeWordPressMetadata( contents: string ): string {
	return contents.replace(
		/^([ \t/*#@]*(?:Version|Tested up to):[ \t]*)[^\r\n]*/gim,
		'$1'
	);
}

/**
 * Determine whether the WordPress file changed beyond its version header.
 *
 * @param file Repository-relative WordPress header path.
 * @param base Base Git revision.
 * @param head Head Git revision.
 * @return Whether production content changed.
 */
function hasWordPressSourceChanges(
	file: string,
	base: string,
	head: string
): boolean {
	const existsAtBase = git( [ 'ls-tree', base, '--', file ] ).trim();
	const existsAtHead = git( [ 'ls-tree', head, '--', file ] ).trim();

	if ( ! existsAtBase || ! existsAtHead ) {
		return true;
	}

	return (
		normalizeWordPressMetadata( readRevisionFile( base, file ) ) !==
		normalizeWordPressMetadata( readRevisionFile( head, file ) )
	);
}

/**
 * Determine whether production-related manifest fields changed.
 *
 * @param file Repository-relative manifest path.
 * @param base Base Git revision.
 * @param head Head Git revision.
 * @return Whether production-related fields changed.
 */
function hasManifestChanges(
	file: string,
	base: string,
	head: string
): boolean {
	const existsAtBase = git( [ 'ls-tree', base, '--', file ] ).trim();
	const existsAtHead = git( [ 'ls-tree', head, '--', file ] ).trim();

	if ( ! existsAtBase || ! existsAtHead ) {
		return true;
	}

	const previous = JSON.parse( readRevisionFile( base, file ) ) as Manifest;

	const current = JSON.parse( readRevisionFile( head, file ) ) as Manifest;

	if ( file === 'package.json' ) {
		return (
			! isDeepStrictEqual(
				previous.dependencies,
				current.dependencies
			) || previous.scripts?.build !== current.scripts?.build
		);
	}

	return (
		! isDeepStrictEqual( previous.require, current.require ) ||
		! isDeepStrictEqual( previous.autoload, current.autoload )
	);
}

/**
 * Retrieve production files changed between two Git revisions.
 *
 * @param base Base Git revision.
 * @param head Head Git revision.
 * @return Changed production files.
 */
export function getChangedProductionFiles(
	base: string,
	head = 'HEAD'
): string[] {
	const { sourceRoot, version } = resolvePaths( loadConfig() );

	return git( [
		'diff',
		'--name-only',
		'--no-renames',
		'-z',
		base,
		head,
		'--',
	] )
		.split( '\0' )
		.filter( ( file ) => {
			if ( file === version.wordpress ) {
				return hasWordPressSourceChanges( file, base, head );
			}

			if ( file === version.source || file === version.composer ) {
				return hasManifestChanges( file, base, head );
			}

			return isProductionFile( file, sourceRoot );
		} );
}
