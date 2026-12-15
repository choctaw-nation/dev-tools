import { dirname, join } from 'node:path/posix';
import type { Config } from '../config.js';
import { discoverWordPressProject } from './wordpress.js';

/**
 * Resolve repository-relative paths from project configuration.
 *
 * @param config Repository configuration.
 * @param staged Whether to inspect the Git index.
 * @return Resolved repository paths.
 */
export function resolvePaths(
	config: Pick< Config, 'type' | 'autoload' >,
	staged = false
) {
	const project = discoverWordPressProject( staged );

	if ( project.type !== config.type ) {
		throw new Error(
			'Configured project type conflicts with the detected project type.'
		);
	}

	const sourceRoot =
		project.type === 'theme' ? dirname( project.headerFile ) : '';

	const phpRoot = config.autoload ? sourceRoot : '';

	return {
		sourceRoot,
		phpRoot,
		phpcs: join( phpRoot, 'phpcs.xml.dist' ),
		version: {
			source: 'package.json',
			lockfile: 'package-lock.json',
			composer: join( phpRoot, 'composer.json' ),
			composerLock: join( phpRoot, 'composer.lock' ),
			wordpress: project.headerFile,
		},
	};
}
