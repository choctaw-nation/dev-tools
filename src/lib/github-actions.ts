import { existsSync } from 'node:fs';
import type { Config } from '../config.js';
import { readFile } from './files.js';
import { resolvePaths } from './paths.js';
import type { FileChange } from './plan.js';

/**
 * Generate a GitHub Actions release branch expression.
 *
 * @param branches Configured release branches.
 * @return GitHub Actions expression.
 */
function releaseBranchExpression( branches: string[] ): string {
	return branches
		.map( ( branch ) => {
			const isPrefix = branch.endsWith( '/*' );
			const name = isPrefix ? branch.slice( 0, -1 ) : branch;

			if ( /[*?\[\]]/.test( name ) ) {
				throw new Error(
					`Unsupported release branch pattern: ${ branch }`
				);
			}

			const value = name.replaceAll( "'", "''" );

			return isPrefix
				? `startsWith(github.base_ref, '${ value }')`
				: `github.base_ref == '${ value }'`;
		} )
		.join( ' || ' );
}

/**
 * Plan changes to the repository validation workflow.
 *
 * @param config Resolved repository configuration.
 * @return Proposed change, or null if unchanged.
 */
export function planGitHubActions( config: Config ): FileChange | null {
	const path = '.github/workflows/validate.yml';
	const before = existsSync( path ) ? readFile( path ) : null;
	const { phpRoot } = resolvePaths( config );
	const releaseTarget = releaseBranchExpression( config.releaseBranches );

	const after = `# yaml-language-server: $schema=https://json.schemastore.org/github-workflow.json
name: Pull Request Validation

on:
  pull_request:
    types:
      - opened
      - synchronize
      - reopened
      - ready_for_review
      - converted_to_draft
      - edited

permissions:
  contents: read

concurrency:
  group: \${{ github.workflow }}-\${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  validation:
    uses: choctaw-nation/shared-github-actions/.github/workflows/validate.yml@2.0.1
    with:
      is_release_target: \${{ ${ releaseTarget } }}
      php_working_directory: ${ JSON.stringify( phpRoot || '.' ) }
`;

	if ( before === after ) {
		return null;
	}

	return {
		path,
		before,
		after,
	};
}
