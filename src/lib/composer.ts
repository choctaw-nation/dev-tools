import { existsSync } from 'node:fs';
import type { Config } from '../config.js';
import type { FileChange } from './plan.js';
import { readFile } from './files.js';
import { resolvePaths } from './paths.js';

interface ComposerManifest {
	version?: string;
	require?: Record< string, string >;
	'require-dev'?: Record< string, string >;
	config?: {
		'allow-plugins'?: boolean | Record< string, boolean >;
		[ key: string ]: unknown;
	};
	[ key: string ]: unknown;
	scripts?: Record< string, string | string[] >;
}

/**
 * Plan changes to the repository's Composer manifest.
 *
 * @param config Resolved repository configuration.
 * @return Proposed change, or null if unchanged.
 */
export function planComposer( config: Config ): FileChange | null {
	const { version: paths } = resolvePaths( config );
	const path = paths.composer;
	const before = existsSync( path ) ? readFile( path ) : null;

	const manifest =
		before === null ? {} : ( JSON.parse( before ) as ComposerManifest );

	const original = JSON.stringify( manifest );

	const { version } = JSON.parse( readFile( paths.source ) ) as {
		version: string;
	};
	const scripts = ( manifest.scripts ??= {} );

	scripts.phpcs ??= 'phpcs';
	scripts.phpcbf ??= 'phpcbf';
	manifest.version ??= version;

	const installer = 'dealerdirect/phpcodesniffer-composer-installer';

	const dependencies = ( manifest[ 'require-dev' ] ??= {} );

	for ( const [ name, constraint ] of Object.entries( {
		'wp-coding-standards/wpcs': '^3.0',
		[ installer ]: '^1.0',
	} ) ) {
		if ( ! manifest.require?.[ name ] ) {
			dependencies[ name ] ??= constraint;
		}
	}

	const composerConfig = ( manifest.config ??= {} );
	const permissions = composerConfig[ 'allow-plugins' ];

	if ( permissions !== true ) {
		const existing =
			permissions === false ? { '*': false } : ( permissions ?? {} );

		const remaining = { ...existing };

		delete remaining[ installer ];

		composerConfig[ 'allow-plugins' ] = {
			[ installer ]: true,
			...remaining,
		};
	}

	if ( before !== null && JSON.stringify( manifest ) === original ) {
		return null;
	}

	return {
		path,
		before,
		after: JSON.stringify( manifest, null, '\t' ) + '\n',
	};
}
