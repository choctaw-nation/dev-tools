import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path/posix';
import type { Config } from '../config.js';
import { readFile } from './files.js';
import { resolvePaths } from './paths.js';
import type { FileChange } from './plan.js';

type EslintPlan =
	| { kind: 'automatic'; change: FileChange | null }
	| { kind: 'custom'; replacement: FileChange };

const eslintImport =
	"import createEslintConfig from '@choctawnationofoklahoma/dev-tools/eslint';";

/**
 * Generate the default consumer ESLint configuration.
 *
 * @param sourceRoot   WordPress source directory.
 * @param declarations Glob pattern for TypeScript declaration files.
 * @return ESLint configuration contents.
 */
function generateEslintConfig(
	sourceRoot: string,
	declarations = join( sourceRoot, 'src/**/*.d.ts' )
): string {
	const files = join( sourceRoot, '**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}' );

	const configCall = sourceRoot
		? `...createEslintConfig( [\n\t\t'${ files }',\n\t] ),`
		: `...createEslintConfig( [ '${ files }' ] ),`;

	return `${ eslintImport }
import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const gitignorePath = fileURLToPath( new URL( '.gitignore', import.meta.url ) );

export default defineConfig( [
	...( existsSync( gitignorePath )
		? [ includeIgnoreFile( gitignorePath, { gitignoreResolution: true } ) ]
		: [] ),
	globalIgnores( [ '${ declarations }' ] ),
	${ configCall }
] );
`;
}

/**
 * Plan changes to the repository's ESLint configuration.
 *
 * @param config Repository configuration.
 * @return Automatic migration or custom configuration replacement.
 */
export function planEslint( config: Config ): EslintPlan {
	const path = 'eslint.config.mjs';
	const before = existsSync( path ) ? readFile( path ) : null;
	const { sourceRoot } = resolvePaths( config );

	if ( before === null ) {
		return {
			kind: 'automatic',
			change: {
				path,
				before,
				after: generateEslintConfig( sourceRoot ),
			},
		};
	}

	if ( before.includes( '@choctawnationofoklahoma/dev-tools/eslint' ) ) {
		return {
			kind: 'automatic',
			change: null,
		};
	}

	if ( config.type === 'plugin' ) {
		const legacyCompat = readFileSync(
			new URL(
				'../../templates/legacy/eslint-plugin-compat.mjs',
				import.meta.url
			),
			'utf8'
		);

		if ( before.trim() === legacyCompat.trim() ) {
			return {
				kind: 'automatic',
				change: {
					path,
					before,
					after: generateEslintConfig(
						sourceRoot,
						'src/js/**/*.d.ts'
					),
				},
			};
		}
	}

	const legacy = readFileSync(
		new URL(
			`../../templates/legacy/eslint-${ config.type }.mjs`,
			import.meta.url
		),
		'utf8'
	).replaceAll( 'wp-content/themes/cno-starter-theme', sourceRoot );

	if ( before.trim() !== legacy.trim() ) {
		return {
			kind: 'custom',
			replacement: {
				path,
				before,
				after: generateEslintConfig( sourceRoot ),
			},
		};
	}

	const start = before.indexOf( '\t...wordpress.configs.recommended,' );
	const end = before.indexOf( "\t{\n\t\tname: 'project/node-tools'," );

	const files = join( sourceRoot, 'src/**/*.{js,ts,jsx,tsx}' );

	const after = before
		.replace(
			before.slice( start, end ),
			`\t...createEslintConfig( [ '${ files }' ] ),\n`
		)
		.replace(
			"import wordpress from '@wordpress/eslint-plugin';",
			eslintImport
		);

	return {
		kind: 'automatic',
		change: { path, before, after },
	};
}

const stylelintIgnoreFilesPattern = /^\tignoreFiles: \[([\s\S]*?)\],$/m;

/**
 * Extract static exclusions from a legacy Stylelint configuration.
 *
 * @param content Stylelint configuration contents.
 * @return Exclusions, or null if the array cannot be safely migrated.
 */
function extractStylelintIgnoreFiles( content: string ): string[] | null {
	const entries = content.match( stylelintIgnoreFilesPattern )?.[ 1 ];

	if (
		entries === undefined ||
		! /^\s*(?:'[^'\\\r\n]+'\s*(?:,\s*'[^'\\\r\n]+'\s*)*,?)?\s*$/.test(
			entries
		)
	) {
		return null;
	}

	return [ ...entries.matchAll( /'[^'\\\r\n]+'/g ) ].map( ( match ) =>
		match[ 0 ].slice( 1, -1 )
	);
}

/**
 * Generate the consumer Stylelint configuration.
 *
 * @param config              Repository configuration.
 * @param sourceRoot          WordPress source directory.
 * @param existingIgnoreFiles Existing repository exclusions.
 * @return Stylelint configuration contents.
 */
function generateStylelintConfig(
	config: Config,
	sourceRoot: string,
	existingIgnoreFiles: string[] = []
): string {
	const defaults = [ '**/node_modules/**', '**/vendor/**', '**/build/**' ];

	if ( config.type === 'theme' ) {
		const legacyBreakpoint = join(
			sourceRoot,
			'src/styles/abstracts/_bs_breakpoints.scss'
		);

		defaults.push(
			existingIgnoreFiles.includes( legacyBreakpoint )
				? legacyBreakpoint
				: join(
						sourceRoot,
						'src/styles/abstracts/_bs-breakpoints.scss'
					)
		);
	}

	const ignoreFiles = [
		...new Set( [ ...defaults, ...existingIgnoreFiles ] ),
	];

	const formattedIgnoreFiles =
		config.type === 'theme' || ignoreFiles.length > 3
			? `[\n${ ignoreFiles.map( ( file ) => `\t\t'${ file }',` ).join( '\n' ) }\n\t]`
			: `[ ${ ignoreFiles.map( ( file ) => `'${ file }'` ).join( ', ' ) } ]`;

	return [
		"/** @type {import('stylelint').Config} */",
		'export default {',
		"\textends: [ '@choctawnationofoklahoma/dev-tools/stylelint' ],",
		`\tignoreFiles: ${ formattedIgnoreFiles },`,
		'};',
		'',
	].join( '\n' );
}

/**
 * Normalize recognized legacy Stylelint configuration differences.
 *
 * @param content Stylelint configuration contents.
 * @return Normalized configuration for comparison.
 */
function normalizeLegacyStylelint( content: string ): string {
	return content
		.replace(
			"'^_?(-?[a-z][a-z0-9]*)(-[a-z0-9]+)*(__[a-z0-9]+)?(--[a-z0-9]+)?$'",
			() =>
				"'^([a-z0-9]+(?:-[a-z0-9]+)*)(?:__(?:[a-z0-9]+(?:-[a-z0-9]+)*))?(?:--(?:[a-z0-9]+(?:-[a-z0-9]+)*))?$'"
		)
		.replace(
			"'^_?(-?[a-z][a-z0-9]*)(-[a-z0-9]+)*(?:__([a-z0-9]+(?:-[a-z0-9]+)*))?(?:--([a-z0-9]+(?:-[a-z0-9]+)*))?$'",
			() =>
				"'^([a-z0-9]+(?:-[a-z0-9]+)*)(?:__(?:[a-z0-9]+(?:-[a-z0-9]+)*))?(?:--(?:[a-z0-9]+(?:-[a-z0-9]+)*))?$'"
		)
		.replace(
			'Expected class selector to be kebab-case or BEM-style (block__element--modifier)',
			'Expected class selector to be kebab-case or BEM (block__element--modifier)'
		)
		.replace(
			'Expected selector class to be kebab-case or BEM-style',
			'Expected class selector to be kebab-case or BEM (block__element--modifier)'
		)
		.replace( stylelintIgnoreFilesPattern, '\tignoreFiles: [],' )
		.trim();
}

/**
 * Plan changes to the repository's Stylelint configuration.
 *
 * @param config Repository configuration.
 * @return Proposed change, or null if unchanged.
 */
export function planStylelint( config: Config ): FileChange | null {
	const path = 'stylelint.config.mjs';
	const before = existsSync( path ) ? readFile( path ) : null;
	if ( before?.includes( '@choctawnationofoklahoma/dev-tools/stylelint' ) ) {
		return null;
	}
	const { sourceRoot } = resolvePaths( config );
	let existingIgnoreFiles: string[];

	if ( before !== null ) {
		const legacy = readFileSync(
			new URL(
				`../../templates/legacy/stylelint-${ config.type }.mjs`,
				import.meta.url
			),
			'utf8'
		).replaceAll( 'wp-content/themes/cno-starter-theme', sourceRoot );

		const exclusions = extractStylelintIgnoreFiles( before );
		const normalizedBefore = normalizeLegacyStylelint( before );
		const normalizedLegacy = normalizeLegacyStylelint( legacy );

		const legacyWithoutBem = normalizedLegacy.replace(
			/\n\t\t\/\/ Allow kebab-case and BEM[^\n]*\n\t\t'selector-class-pattern': \[[\s\S]*?\n\t\t\],/,
			''
		);

		const isRecognized =
			normalizedBefore === normalizedLegacy ||
			( config.type === 'theme' &&
				normalizedBefore === legacyWithoutBem );

		if ( ! isRecognized || exclusions === null ) {
			console.warn(
				`${ path }: Custom configuration preserved. Manual migration required.`
			);

			return null;
		}

		existingIgnoreFiles = exclusions;
	} else {
		existingIgnoreFiles = [];
	}

	const after = generateStylelintConfig(
		config,
		sourceRoot,
		existingIgnoreFiles
	);

	return before === after ? null : { path, before, after };
}
