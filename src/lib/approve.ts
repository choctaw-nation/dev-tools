import { styleText } from 'node:util';
import { createInterface } from 'node:readline';

/**
 * Request explicit developer approval.
 *
 * @param message Approval prompt.
 * @return Whether the developer approved the operation.
 */
async function requestApproval( message: string ): Promise< boolean > {
	if ( ! process.stdin.isTTY || ! process.stdout.isTTY ) {
		console.log( 'This operation requires interactive approval.' );
		return false;
	}

	const prompt = createInterface( {
		input: process.stdin,
		output: process.stdout,
	} );

	try {
		prompt.setPrompt( `\n${ message } [y/N] ` );
		prompt.prompt();

		for await ( const answer of prompt ) {
			return [ 'y', 'yes' ].includes( answer.trim().toLowerCase() );
		}

		return false;
	} finally {
		prompt.close();
	}
}

/**
 * Request approval to apply the provisioning plan.
 *
 * @return Whether provisioning was approved.
 */
export function approvePlan(): Promise< boolean > {
	return requestApproval( 'Apply these changes and install dependencies?' );
}

/**
 * Request approval to retry npm installation from a clean state.
 *
 * @return Whether the clean installation was approved.
 */
export function approveCleanInstall(): Promise< boolean > {
	console.warn(
		styleText( 'yellow', '\nnpm could not resolve the dependency tree.' )
	);
	console.log(
		styleText( 'cyan', 'A clean installation may resolve this conflict.' )
	);
	console.log( '  - Remove node_modules.' );
	console.log( '  - Back up package-lock.json, if present.' );
	console.log( '  - Regenerate package-lock.json.' );
	console.warn(
		styleText(
			'yellow',
			'\nRegenerating the lockfile may update unrelated dependencies.'
		)
	);

	return requestApproval(
		styleText( 'bold', 'Attempt a clean installation?' )
	);
}
