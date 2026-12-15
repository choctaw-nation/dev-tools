import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path/posix';
import type { Config } from '../config.js';
import type { FileChange } from './plan.js';
import { resolvePaths } from './paths.js';

/**
 * Plan the creation of a repository PHPCS ruleset.
 *
 * @param config Repository configuration.
 * @return Proposed change, or null if a ruleset exists.
 */
export function planPhpcs( config: Config ): FileChange | null {
	const { phpcs, phpRoot, sourceRoot } = resolvePaths( config );

	const filenames = [
		'.phpcs.xml',
		'phpcs.xml',
		'.phpcs.xml.dist',
		'phpcs.xml.dist',
	];

	let directory = phpRoot || '.';

	while ( true ) {
		if (
			filenames.some( ( file ) => existsSync( join( directory, file ) ) )
		) {
			return null;
		}

		if ( directory === '.' ) {
			break;
		}

		directory = dirname( directory );
	}

	const sharedRuleset = relative(
		phpRoot || '.',
		'node_modules/@choctawnationofoklahoma/dev-tools/configs/phpcs.xml.dist'
	);

	const reference = sharedRuleset.startsWith( '../' )
		? sharedRuleset
		: `./${ sharedRuleset }`;

	const scope = relative( phpRoot || '.', sourceRoot || '.' ) || '.';

	const themeRule =
		config.type === 'theme'
			? `
	<!-- Allow WordPress theme template filenames. -->
	<rule ref="WordPress.Files.FileName">
		<properties>
			<property name="is_theme" value="true"/>
		</properties>
	</rule>
`
			: '';

	return {
		path: phpcs,
		before: null,
		after: `<?xml version="1.0"?>
<ruleset name="Project PHP Coding Standard">

	<!-- Define the PHP scan target. -->
	<file>${ scope }</file>

	<!-- Inherit the shared CNO coding standard. -->
	<rule ref="${ reference }"/>
${ themeRule }
</ruleset>
`,
	};
}
