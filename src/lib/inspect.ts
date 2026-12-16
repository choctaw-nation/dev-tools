import { existsSync, lstatSync } from 'node:fs';
import { standards } from '../standards.js';
import { loadConfig } from '../config.js';
import { readFile } from './files.js';
import { git } from './git.js';
import { resolvePaths } from './paths.js';
import { discoverWordPressProject } from './wordpress.js';

/**
 * Determine whether a project contains JavaScript or TypeScript source files.
 *
 * @param sourceRoot WordPress project directory.
 * @return Whether applicable source files exist.
 */
function hasScriptSources( sourceRoot: string ): boolean {
	const files = git( [
		'ls-files',
		'--cached',
		'--others',
		'--exclude-standard',
		'-z',
		'--',
		sourceRoot || '.',
	] ).split( '\0' );

	return files.some( ( file ) => {
		const path = sourceRoot ? file.slice( sourceRoot.length + 1 ) : file;

		return (
			/\.(?:js|jsx|mjs|cjs|ts|tsx|mts|cts)$/.test( path ) &&
			! standards.source.excludedPaths.some( ( pattern ) =>
				pattern.test( path )
			) &&
			! /(?:^|\/)(?:vendor|node_modules|dist|build)\//.test( path ) &&
			lstatSync( file, { throwIfNoEntry: false } )?.isFile() === true
		);
	} );
}

/**
 * Inspect a repository without modifying its files or Git index.
 *
 * @return Repository inspection results.
 */
export function inspectRepository() {
	const root = git( [ 'rev-parse', '--show-toplevel' ] ).trim();

	if ( git( [ 'rev-parse', '--show-prefix' ] ).trim() ) {
		throw new Error( 'Run cno init from the repository root.' );
	}

	const { type } = discoverWordPressProject();
	const manifest = JSON.parse( readFile( 'package.json' ) ) as {
		name?: string;
		scripts?: Record< string, string >;
	} | null;

	if ( typeof manifest?.name !== 'string' || ! manifest.name.trim() ) {
		throw new Error( 'Invalid package name.' );
	}

	const rootPaths = resolvePaths( {
		type,
		autoload: false,
	} );

	const sourcePaths = resolvePaths( {
		type,
		autoload: true,
	} );

	const composerFiles = [
		...new Set( [
			rootPaths.version.composer,
			rootPaths.version.composerLock,
			sourcePaths.version.composer,
			sourcePaths.version.composerLock,
		] ),
	].filter( ( file ) => existsSync( file ) );

	const existingConfig = existsSync( 'cno.config.json' )
		? loadConfig()
		: null;

	const workingTreeClean =
		git( [ '--no-optional-locks', 'status', '--porcelain=v1' ] ).trim()
			.length === 0;

	const needsTypeScript =
		existsSync( 'tsconfig.json' ) ||
		Boolean( manifest.scripts?.typecheck ) ||
		hasScriptSources( rootPaths.sourceRoot );

	return {
		root,
		type,
		existingConfig,
		composerFiles,
		needsTypeScript,
		workingTreeClean,
		hasLegacyWebpackConfig: existsSync( 'webpack.config.js' ),
	};
}
