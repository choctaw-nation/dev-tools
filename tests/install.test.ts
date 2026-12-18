import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

test( 'installation removes inherited npm package options', ( t ) => {
	const directory = mkdtempSync( join( tmpdir(), 'cno-install-' ) );
	const bin = join( directory, 'bin' );
	const sourceRoot = join( directory, 'wp-content/themes/example' );

	t.after( () => {
		rmSync( directory, { recursive: true, force: true } );
	} );

	execFileSync( 'git', [ 'init', '--quiet' ], { cwd: directory } );

	mkdirSync( bin );
	mkdirSync( sourceRoot, { recursive: true } );

	writeFileSync(
		join( sourceRoot, 'style.css' ),
		'/* Theme Name: Example */\n'
	);

	const executable = [
		'#!/bin/sh',
		'set -eu',
		'test "${npm_config_package+x}" != x',
		'test "${NPM_CONFIG_PACKAGE+x}" != x',
		'test "$npm_config_registry" = "https://example.invalid/"',
		'printf "%s %s\\n" "${0##*/}" "$*" >> install.log',
		'',
	].join( '\n' );

	for ( const command of [ 'npm', 'composer' ] ) {
		writeFileSync( join( bin, command ), executable, {
			mode: 0o755,
		} );
	}

	const moduleUrl = new URL( '../dist/lib/install.js', import.meta.url ).href;

	execFileSync(
		process.execPath,
		[
			'--input-type=module',
			'--eval',
			`
			import { installDependencies } from ${ JSON.stringify( moduleUrl ) };

			await installDependencies( {
				type: 'theme',
				autoload: false,
				releaseBranches: [ 'main' ],
			}, [] );
			`,
		],
		{
			cwd: directory,
			env: {
				...process.env,
				PATH: `${ bin }${ delimiter }${ process.env.PATH ?? '' }`,
				npm_config_package: 'legacy-bootstrap',
				NPM_CONFIG_PACKAGE: 'legacy-bootstrap',
				npm_config_registry: 'https://example.invalid/',
			},
		}
	);

	assert.deepEqual(
		readFileSync( join( directory, 'install.log' ), 'utf8' )
			.trim()
			.split( '\n' ),
		[
			'npm install',
			'composer install --no-interaction',
			'npm exec --offline --no -- husky',
		]
	);
} );
