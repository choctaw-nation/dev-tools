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
import { planPhpcs } from '../dist/lib/phpcs.js';
import type { Config } from '../src/config.ts';

const sourceRoot = 'wp-content/themes/example';

const config: Config = {
	type: 'theme',
	autoload: false,
	releaseBranches: [ 'main' ],
};

/**
 * Create an isolated repository with a legacy PHPCS fixture.
 *
 * @param t        Test context.
 * @param template Legacy ruleset filename.
 * @return Legacy ruleset contents.
 */
function createFixture( t: TestContext, template = 'phpcs.xml.dist' ): string {
	const originalDirectory = process.cwd();
	const directory = mkdtempSync( join( tmpdir(), 'cno-phpcs-' ) );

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
		new URL( `../templates/legacy/${ template }`, import.meta.url ),
		'utf8'
	);
}

test( 'migrates recognized legacy PHPCS ruleset', ( t ) => {
	const legacy = createFixture( t );

	writeFileSync( 'phpcs.xml.dist', legacy );

	const change = planPhpcs( config );

	assert.ok( change?.after );
	assert.equal( change.path, 'phpcs.xml.dist' );
	assert.equal( change.before, legacy );
	assert.ok( change.after.includes( `<file>${ sourceRoot }</file>` ) );
	assert.ok(
		change.after.includes(
			'@choctawnationofoklahoma/dev-tools/configs/phpcs.xml.dist'
		)
	);
} );

test( 'migrates legacy ruleset with testing exceptions', ( t ) => {
	const legacy = createFixture( t, 'phpcs-with-tests.xml.dist' );

	writeFileSync( 'phpcs.xml.dist', legacy );

	const change = planPhpcs( config );

	assert.ok( change?.after );
	assert.ok(
		change.after.includes(
			'<exclude-pattern>/wp-content/themes/*/tests/bootstrap.php</exclude-pattern>'
		)
	);
} );

test( 'preserves repository-specific exclusions', ( t ) => {
	const exclusion = `<exclude-pattern>/${ sourceRoot }/fixtures/*</exclude-pattern>`;

	const legacy = createFixture( t ).replace(
		'</description>',
		`</description>\n\t${ exclusion }`
	);

	writeFileSync( 'phpcs.xml.dist', legacy );

	const change = planPhpcs( config );

	assert.ok( change?.after );
	assert.ok( change.after.includes( exclusion ) );
} );

test( 'recognizes insignificant formatting and comment differences', ( t ) => {
	const legacy = createFixture( t )
		.replace( ' ?>', '?>' )
		.replace(
			'<!-- Minimum WordPress Version -->',
			'<!-- Supported WordPress version. -->'
		);

	writeFileSync( 'phpcs.xml.dist', legacy );

	assert.ok( planPhpcs( config )?.after );
} );

test( 'preserves custom rule-specific exceptions', ( t ) => {
	const legacy = createFixture( t, 'phpcs-with-tests.xml.dist' ).replace(
		'<exclude-pattern>/tests/*</exclude-pattern>',
		'<exclude-pattern>/src/*</exclude-pattern>'
	);

	writeFileSync( 'phpcs.xml.dist', legacy );

	assert.equal( planPhpcs( config ), null );
} );

test( 'generates a missing PHPCS ruleset', ( t ) => {
	createFixture( t );

	const change = planPhpcs( config );

	assert.ok( change?.after );
	assert.equal( change.path, 'phpcs.xml.dist' );
	assert.equal( change.before, null );
	assert.ok( change.after.includes( `<file>${ sourceRoot }</file>` ) );
} );

test( 'PHPCS migration is idempotent', ( t ) => {
	writeFileSync( 'phpcs.xml.dist', createFixture( t ) );

	const change = planPhpcs( config );

	assert.ok( change?.after );

	writeFileSync( change.path, change.after );

	assert.equal( planPhpcs( config ), null );
} );

test( 'preserves inherited PHPCS rulesets', ( t ) => {
	writeFileSync( 'phpcs.xml.dist', createFixture( t ) );

	assert.equal( planPhpcs( { ...config, autoload: true } ), null );
} );

test( 'preserves multiple PHPCS rulesets', ( t ) => {
	const legacy = createFixture( t );

	writeFileSync( 'phpcs.xml.dist', legacy );
	writeFileSync( 'phpcs.xml', legacy );

	assert.equal( planPhpcs( config ), null );
} );
