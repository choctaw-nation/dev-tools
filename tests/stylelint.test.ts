import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { execFileSync } from 'node:child_process';
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectRepository } from '../dist/lib/inspect.js';
import { planProvisioning } from '../dist/lib/plan.js';
import { planStylelint } from '../dist/lib/linting.js';
import type { Config } from '../src/config.ts';

const sourceRoot = 'wp-content/themes/example';

const config: Config = {
	type: 'theme',
	autoload: false,
	releaseBranches: [ 'main' ],
};

/**
 * Create an isolated repository containing a legacy Stylelint fixture.
 *
 * @param t Test context.
 * @return Legacy configuration contents.
 */
function createFixture( t: TestContext ): string {
	const originalDirectory = process.cwd();
	const directory = mkdtempSync( join( tmpdir(), 'cno-stylelint-' ) );

	t.after( () => {
		process.chdir( originalDirectory );
		rmSync( directory, { recursive: true, force: true } );
	} );

	process.chdir( directory );

	execFileSync( 'git', [ 'init', '--quiet' ] );

	mkdirSync( sourceRoot, { recursive: true } );
	writeFileSync(
		join( sourceRoot, 'style.css' ),
		'/* Theme Name: Example */\n'
	);

	return readFileSync(
		new URL( '../templates/legacy/stylelint-theme.mjs', import.meta.url ),
		'utf8'
	).replaceAll( 'wp-content/themes/cno-starter-theme', sourceRoot );
}

test( 'migrates standard legacy configuration', ( t ) => {
	writeFileSync( 'stylelint.config.mjs', createFixture( t ) );

	const change = planStylelint( config );

	assert.ok( change?.after );
	assert.ok(
		change.after.includes( '@choctawnationofoklahoma/dev-tools/stylelint' )
	);
} );

test( 'preserves additional exclusions without duplicates', ( t ) => {
	const exclusion = `${ sourceRoot }/css/custom.css`;
	const legacy = createFixture( t ).replace(
		"_bs-breakpoints.scss',",
		`_bs-breakpoints.scss',\n\t\t'${ exclusion }',\n\t\t'**/build/**',`
	);

	writeFileSync( 'stylelint.config.mjs', legacy );

	const change = planStylelint( config );

	assert.ok( change?.after );
	assert.ok( change.after.includes( exclusion ) );
	assert.equal( change.after.split( "'**/build/**'" ).length, 2 );
} );

test( 'migrates legacy configuration without BEM rules', ( t ) => {
	const legacy = createFixture( t )
		.replace(
			/\n\t\t\/\/ Allow kebab-case and BEM[^\n]*\n\t\t'selector-class-pattern': \[[\s\S]*?\n\t\t\],/,
			''
		)
		.replace( '_bs-breakpoints.scss', '_bs_breakpoints.scss' );

	writeFileSync( 'stylelint.config.mjs', legacy );

	const change = planStylelint( config );

	assert.ok( change?.after );
	assert.ok( change.after.includes( '_bs_breakpoints.scss' ) );
	assert.ok( ! change.after.includes( '_bs-breakpoints.scss' ) );
} );

test( 'preserves custom linting rules', ( t ) => {
	const legacy = createFixture( t ).replace(
		"'always-where-possible'",
		"'never'"
	);

	writeFileSync( 'stylelint.config.mjs', legacy );

	assert.equal( planStylelint( config ), null );
} );

test( 'preserves dynamic exclusion arrays', ( t ) => {
	const legacy = createFixture( t ).replace(
		/^\tignoreFiles: \[[\s\S]*?\],$/m,
		'\tignoreFiles: [ ...[] ],'
	);

	writeFileSync( 'stylelint.config.mjs', legacy );

	assert.equal( planStylelint( config ), null );
} );

test( 'migration is idempotent', ( t ) => {
	writeFileSync( 'stylelint.config.mjs', createFixture( t ) );

	const change = planStylelint( config );

	assert.ok( change?.after );

	writeFileSync( 'stylelint.config.mjs', change.after );

	assert.equal( planStylelint( config ), null );
} );

test( 'provisioning removes superseded Stylelint dependencies', ( t ) => {
	const legacy = createFixture( t ).replace(
		"_bs-breakpoints.scss',",
		"_bs-breakpoints.scss',\n\t\t'**/custom.css',"
	);

	writeFileSync( 'stylelint.config.mjs', legacy );

	writeFileSync(
		'package.json',
		JSON.stringify( {
			name: 'example-theme',
			version: '1.0.0',
			devDependencies: {
				stylelint: '^16.26.1',
				'stylelint-config-standard-scss': '^16.0.0',
				'stylelint-scss': '^6.13.0',
				'@wordpress/scripts': '^38.0.1',
			},
		} )
	);

	const changes = planProvisioning(
		inspectRepository(),
		config,
		null,
		false
	);

	const packageChange = changes.find(
		( change ) => change.path === 'package.json'
	);

	assert.ok( packageChange?.after );

	const { devDependencies } = JSON.parse( packageChange.after );

	assert.equal( devDependencies.stylelint, '^18.0.0' );
	assert.equal(
		devDependencies[ 'stylelint-config-standard-scss' ],
		'^18.0.0'
	);
	assert.equal( devDependencies[ 'stylelint-scss' ], undefined );
	assert.equal( devDependencies[ '@wordpress/scripts' ], '^38.0.1' );
} );
