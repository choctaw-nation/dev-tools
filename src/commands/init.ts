import { styleText } from 'node:util';
import { inspectRepository } from '../lib/inspect.js';
import { resolveConfig, configureEslintMigration } from '../lib/configure.js';
import { planEslint } from '../lib/linting.js';
import { planProvisioning } from '../lib/plan.js';
import { previewPlan } from '../lib/preview.js';
import { approvePlan } from '../lib/approve.js';
import { applyPlan } from '../lib/apply.js';
import { installDependencies } from '../lib/install.js';
import { verifyProvisioning } from '../lib/verify.js';

/**
 * Inspect, configure, plan and approve repository provisioning.
 */
export async function init(): Promise< void > {
	const inspection = inspectRepository();
	if ( inspection.hasLegacyWebpackConfig ) {
		console.log(
			styleText(
				'yellow',
				'Legacy webpack.config.js detected. Use the remediate skill to migrate the configuration to ES modules.'
			)
		);
	}
	const config = resolveConfig( inspection );
	const eslintPlan = planEslint( config );

	let eslintChange = null;
	let preserveCustomEslint = false;

	if ( eslintPlan.kind === 'automatic' ) {
		eslintChange = eslintPlan.change;
	} else {
		const decision = await configureEslintMigration();

		if ( decision === 'cancel' ) {
			console.log( 'Provisioning cancelled.' );
			return;
		}

		if ( decision === 'replace' ) {
			eslintChange = eslintPlan.replacement;
		} else {
			preserveCustomEslint = true;
		}
	}

	const changes = planProvisioning(
		inspection,
		config,
		eslintChange,
		preserveCustomEslint
	);

	if ( changes.length ) {
		console.log(
			styleText( [ 'bold', 'yellow' ], '\nBefore provisioning:' )
		);
		console.log( '  - Update existing WordPress packages.' );
		console.log(
			'  - Resolve existing dependency and peer dependency conflicts.'
		);
		console.log( '  - Ensure the working tree is clean.' );
		console.log(
			styleText(
				'dim',
				'\nProvisioning manages shared development dependencies but does not resolve all consumer-specific dependency conflicts.'
			)
		);
	}

	previewPlan( changes );

	if ( ! changes.length ) {
		return;
	}

	if ( ! inspection.workingTreeClean ) {
		throw new Error( 'Provisioning requires a clean working tree.' );
	}

	console.log( '\nAdditional operations:' );
	console.log( '  - Install npm dependencies.' );
	console.log( '  - Install Composer dependencies.' );
	console.log( '  - Update dependency lockfiles as needed.' );
	console.log( '  - Initialize Husky Git hooks.' );

	if ( ! ( await approvePlan() ) ) {
		console.log( 'Provisioning cancelled.' );
		return;
	}

	applyPlan( changes );

	console.log( '\nProvisioning changes applied.' );

	await installDependencies( config, changes );

	if ( ! verifyProvisioning( config ) ) {
		throw new Error(
			'Provisioning completed with validation failures. Review the changes and resolve the reported issues.'
		);
	}

	console.log( '\nRepository provisioning completed successfully.' );

	console.log( '\nDependencies installed.' );
}
