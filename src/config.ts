import { readFile } from './lib/files.js';
import { resolve } from 'node:path';

export type ProjectType = 'theme' | 'plugin';

export interface Config {
	type: ProjectType;
	autoload: boolean;
	releaseBranches: string[];
	fileLengthExclusions?: string[];
}

/**
 * Determine whether a value is a non-empty string.
 */
function isNonEmptyString( value: unknown ): value is string {
	return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Determine whether a value is a non-empty array of strings.
 */
function isStringArray( value: unknown ): value is string[] {
	return (
		Array.isArray( value ) &&
		value.length > 0 &&
		value.every( isNonEmptyString )
	);
}

/**
 * Validate the repository configuration.
 */
export function validateConfig( value: unknown ): Config {
	if ( ! value || typeof value !== 'object' || Array.isArray( value ) ) {
		throw new Error( 'Expected a configuration object.' );
	}

	const {
		type,
		autoload,
		releaseBranches,
		fileLengthExclusions = [],
	} = value as Record< string, unknown >;

	if ( type !== 'theme' && type !== 'plugin' ) {
		throw new Error( 'Invalid project type.' );
	}

	if ( typeof autoload !== 'boolean' ) {
		throw new Error( 'Expected a boolean autoload value.' );
	}

	if ( ! isStringArray( releaseBranches ) ) {
		throw new Error( 'Expected at least one release branch.' );
	}

	if (
		! Array.isArray( fileLengthExclusions ) ||
		! fileLengthExclusions.every( isNonEmptyString )
	) {
		throw new Error(
			'Expected fileLengthExclusions to be an array of non-empty strings.'
		);
	}

	return {
		type,
		autoload,
		releaseBranches,
		fileLengthExclusions,
	};
}

/**
 * Load and validate repository configuration.
 *
 * @param staged Whether to read from the Git index.
 * @return Validated repository configuration.
 */
export function loadConfig( staged = false ): Config {
	const contents = readFile( 'cno.config.json', staged );

	return validateConfig( JSON.parse( contents ) );
}
