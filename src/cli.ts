#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { checkFileLengths } from './commands/file-length.js';
import { checkVersions, checkVersionIncrement } from './commands/version.js';
import { checkChangelog } from './commands/changelog.js';
import { checkChangelogChanges } from './commands/changelog-changes.js';
import { prepareRelease } from './commands/release-prepare.js';
import { zipAi } from './commands/zip-ai.js';
import { init } from './commands/init.js';
import { lintPhp } from './commands/lint-php.js';
import { checkPhp } from './commands/check-php.js';
import { auditNpmScript } from './commands/audit-npm-script.js';

/**
 * Display the available CLI commands.
 */
function printHelp(): void {
	console.log( `
CNO Development Tools

Usage:
  cno <command>

Commands:
  init               Provision a repository with the CNO development baseline.
  file-length        Check that files do not exceed the maximum length.
  version            Check that version numbers are consistent across files.
  changelog	         Check that the changelog is well-formed and up to date.
  changelog-changes	 Check that production changes have corresponding changelog entries.
  release-prepare    Prepare a release by updating version numbers and the changelog.
  zip-ai 		     Generate a ZIP archive containing the repository's AI context files.
  lint-php           Auto-fix and validate PHP files.
  check-php           Validate Composer and PHP coding standards without modifying files.
  audit-npm-script   Inspect an npm package for lifecycle scripts and risky code patterns.

Options:
  -h, --help    Display help.
  --staged	 Read files from the Git index instead of the working directory.
  --increment <version>    Validate that the version increment is valid.
` );
}

/**
 * Parse command-line arguments and dispatch the requested command.
 */
async function main(): Promise< void > {
	const { values, positionals } = parseArgs( {
		allowPositionals: true,
		options: {
			help: {
				type: 'boolean',
				short: 'h',
			},
			staged: {
				type: 'boolean',
				default: false,
			},
			increment: {
				type: 'string',
			},
			release: {
				type: 'boolean',
				default: false,
			},
			apply: {
				type: 'boolean',
				default: false,
			},
		},
	} );

	const [ command ] = positionals;

	if ( values.help || ! command ) {
		printHelp();
		return;
	}

	switch ( command ) {
		case 'init':
			await init();
			break;

		case 'file-length':
			process.exitCode = checkFileLengths( values.staged ) ? 0 : 1;
			break;

		case 'version':
			if ( values.increment !== undefined ) {
				if (
					! values.increment ||
					values.increment.startsWith( '-' ) ||
					values.staged
				) {
					throw new Error(
						'Increment validation requires a Git base reference and cannot run in staged mode.'
					);
				}

				checkVersionIncrement( values.increment );
				break;
			}

			process.exitCode = checkVersions( values.staged ) ? 0 : 1;
			break;

		case 'changelog':
			process.exitCode = checkChangelog( values.staged ) ? 0 : 1;
			break;

		case 'changelog-changes': {
			const baseRef = positionals[ 1 ];

			if ( ! baseRef || values.staged ) {
				throw new Error(
					'Changelog change validation requires a Git base reference and cannot run in staged mode.'
				);
			}

			process.exitCode = checkChangelogChanges( baseRef, values.release )
				? 0
				: 1;

			break;
		}

		case 'zip-ai':
			zipAi();
			break;

		case 'release-prepare':
			if ( values.staged ) {
				throw new Error(
					'Release preparation cannot run in staged mode.'
				);
			}

			prepareRelease( positionals[ 1 ], values.apply );
			break;

		case 'lint-php':
			process.exitCode = lintPhp( positionals.slice( 1 ) ) ? 0 : 1;
			break;
		case 'check-php':
			checkPhp();
			break;

		case 'audit-npm-script': {
			const specifier = positionals[ 1 ];

			if ( ! specifier || positionals.length !== 2 ) {
				throw new Error(
					'Usage: cno audit-npm-script <package@version>'
				);
			}

			auditNpmScript( specifier );
			break;
		}

		default:
			console.error( `Unknown command: ${ command }` );
			process.exitCode = 1;
	}
}

try {
	await main();
} catch ( error ) {
	console.error( error instanceof Error ? error.message : String( error ) );
	process.exitCode = 1;
}
