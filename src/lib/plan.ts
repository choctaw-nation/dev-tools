import { existsSync } from 'node:fs';
import { readFile } from './files.js';
import type { Config } from '../config.js';
import type { inspectRepository } from './inspect.js';
import { planPackageJson } from './package-json.js';
import { planHusky } from './husky.js';
import { planLintStaged } from './lint-staged.js';
import { planGitHubActions } from './github-actions.js';
import { planCopilotSkill, planCopilotInstructions } from './copilot.js';
import { planStylelint } from './linting.js';
import { planTypeScript } from './typescript.js';
import { planComposer } from './composer.js';
import { planPhpcs } from './phpcs.js';
import { planChangelog } from './changelog.js';

export interface FileChange {
	path: string;
	before: string | null;
	after: string | null;
}

/**
 * Plan repository provisioning changes.
 *
 * @param inspection           Repository inspection results.
 * @param config               Resolved repository configuration.
 * @param eslintChange         Selected ESLint configuration change.
 * @param preserveCustomEslint Whether to preserve custom ESLint configuration.
 * @return Proposed file changes.
 */
export function planProvisioning(
	inspection: ReturnType< typeof inspectRepository >,
	config: Config,
	eslintChange: FileChange | null,
	preserveCustomEslint: boolean
): FileChange[] {
	const changes: FileChange[] = [];

	if ( ! inspection.existingConfig ) {
		changes.push( {
			path: 'cno.config.json',
			before: null,
			after: JSON.stringify( config, null, '\t' ) + '\n',
		} );
	}

	if ( eslintChange ) {
		changes.push( eslintChange );
	}

	const stylelintChange = planStylelint( config );
	const packageChange = planPackageJson(
		inspection.needsTypeScript,
		eslintChange !== null,
		preserveCustomEslint,
		stylelintChange !== null && stylelintChange.before !== null
	);
	if ( packageChange ) {
		changes.push( packageChange );
	}

	const nvmrc = existsSync( '.nvmrc' ) ? readFile( '.nvmrc' ) : null;
	const expectedNvmrc = '26\n';

	if ( nvmrc !== expectedNvmrc ) {
		changes.push( {
			path: '.nvmrc',
			before: nvmrc,
			after: expectedNvmrc,
		} );
	}

	const npmrc = existsSync( '.npmrc' ) ? readFile( '.npmrc' ) : null;
	const npmrcLines = ( npmrc ?? '' ).split( /\r?\n/ );

	if ( npmrcLines.at( -1 ) === '' ) {
		npmrcLines.pop();
	}

	const preservedLines = npmrcLines.filter(
		( line ) =>
			! /^\s*min-release-age\s*=/.test( line ) &&
			! /^\s*min-release-age-exclude\[\]\s*=\s*(['"]?)@choctawnationofoklahoma\/\*\1\s*(?:[#;].*)?$/.test(
				line
			)
	);

	const expectedNpmrc =
		[
			...preservedLines,
			'min-release-age=1',
			'min-release-age-exclude[]=@choctawnationofoklahoma/*',
		].join( '\n' ) + '\n';

	if ( npmrc !== expectedNpmrc ) {
		changes.push( {
			path: '.npmrc',
			before: npmrc,
			after: expectedNpmrc,
		} );
	}

	changes.push( ...planHusky() );

	const lintStagedChange = planLintStaged();
	if ( lintStagedChange ) {
		changes.push( lintStagedChange );
	}

	const githubActionsChange = planGitHubActions( config );
	if ( githubActionsChange ) {
		changes.push( githubActionsChange );
	}
	const copilotSkills = [ 'prepare-release', 'remediate' ];
	copilotSkills.forEach( ( skill ) => {
		const change = planCopilotSkill(
			skill as 'prepare-release' | 'remediate'
		);
		if ( change ) {
			changes.push( change );
		}
	} );

	const copilotChange = planCopilotInstructions();
	if ( copilotChange ) {
		changes.push( copilotChange );
	}

	if ( stylelintChange ) {
		changes.push( stylelintChange );
	}

	if ( inspection.needsTypeScript ) {
		const typescriptChange = planTypeScript( config );
		if ( typescriptChange ) {
			changes.push( typescriptChange );
		}
	}

	const composerChange = planComposer( config );
	if ( composerChange ) {
		changes.push( composerChange );
	}

	const phpcsChange = planPhpcs( config );
	if ( phpcsChange ) {
		changes.push( phpcsChange );
	}

	const changelogChange = planChangelog();
	if ( changelogChange ) {
		changes.push( changelogChange );
	}

	return changes;
}
