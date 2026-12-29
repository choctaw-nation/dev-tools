import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path/posix';
import type { Config } from '../config.js';
import type { FileChange } from './plan.js';
import { resolvePaths } from './paths.js';

/**
 * Separate known legacy PHPCS policy from global file exclusions.
 *
 * @param content Ruleset contents.
 * @return Normalized policy and exclusions, or null if unsupported.
 */
function normalizeLegacyPhpcs( content: string ) {
	const normalized = content
		.replace( /<!--[\s\S]*?-->/g, '' )
		.replace( />\s+</g, '><' )
		.replace( /\s+(\/>|\?>)/g, '$1' )
		.trim();

	const pattern =
		/<\/description>((?:<exclude-pattern>[^<>&\r\n]+<\/exclude-pattern>)*)(?=<config\b)/;

	const block = normalized.match( pattern )?.[ 1 ];

	if ( block === undefined ) {
		return null;
	}

	const exclusions = [
		...block.matchAll( /<exclude-pattern>([^<]+)<\/exclude-pattern>/g ),
	]
		.map( ( match ) => match[ 1 ] )
		.filter( ( exclusion ) => exclusion !== undefined );

	return {
		policy: normalized.replace( pattern, '</description>' ),
		exclusions,
	};
}

/**
 * Identify recognized legacy rulesets and retain necessary exclusions.
 *
 * @param content Ruleset contents.
 * @param type    Repository type.
 * @return Exclusions to retain, or null if migration is unsupported.
 */
function getMigratedPhpcsExclusions(
	content: string,
	type: Config[ 'type' ]
): string[] | null {
	const candidate = normalizeLegacyPhpcs( content );

	if ( ! candidate ) {
		return null;
	}

	const templates = [ 'phpcs.xml.dist', 'phpcs-with-tests.xml.dist' ];

	const isRecognized = templates.some( ( filename ) => {
		const legacy = readFileSync(
			new URL( `../../templates/legacy/${ filename }`, import.meta.url ),
			'utf8'
		);

		return normalizeLegacyPhpcs( legacy )?.policy === candidate.policy;
	} );

	if ( ! isRecognized ) {
		return null;
	}

	const superseded = [
		'/vendor/*',
		'/node_modules/*',
		'/wp-content/themes/*/dist/*',
		'/wp-content/themes/*/.wp-tests/*',
		'*.min.js',
	];

	if ( type === 'theme' ) {
		superseded.push(
			'/docroot/wp-admin/*',
			'/docroot/wp-includes/*',
			'/docroot/wp-*.php',
			'/docroot/index.php',
			'/docroot/xmlrpc.php',
			'/docroot/wp-content/plugins/*',
			'/wp-config-sample.php'
		);
	}

	return [
		...new Set(
			candidate.exclusions.filter(
				( exclusion ) => ! superseded.includes( exclusion )
			)
		),
	];
}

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
	let path: string;
	let before: string | null;
	let exclusions: string[];

	while ( true ) {
		const [ filename, ...others ] = filenames.filter( ( file ) =>
			existsSync( join( directory, file ) )
		);

		if ( filename ) {
			if ( directory !== ( phpRoot || '.' ) || others.length ) {
				console.warn(
					'Inherited or multiple PHPCS rulesets detected. Manual migration required.'
				);

				return null;
			}

			const existingPath = join( directory, filename );
			const contents = readFileSync( existingPath, 'utf8' );

			if (
				contents.includes(
					'@choctawnationofoklahoma/dev-tools/configs/phpcs.xml.dist'
				)
			) {
				return null;
			}

			const migratedExclusions = getMigratedPhpcsExclusions(
				contents,
				config.type
			);

			if ( migratedExclusions === null ) {
				console.warn(
					`${ existingPath }: Custom ruleset preserved. Manual migration required.`
				);

				return null;
			}

			exclusions = migratedExclusions;
			path = existingPath;
			before = contents;
			break;
		}

		if ( directory === '.' ) {
			path = phpcs;
			before = null;
			exclusions = [];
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
	const exclusionRules = exclusions
		.map(
			( pattern ) => `\n\t<exclude-pattern>${ pattern }</exclude-pattern>`
		)
		.join( '' );

	return {
		path,
		before,
		after: `<?xml version="1.0"?>
<ruleset name="Project PHP Coding Standard">

		<!-- Define the PHP scan target. -->
	<file>${ scope }</file>${ exclusionRules }

	<!-- Inherit the shared CNO coding standard. -->
	<rule ref="${ reference }"/>
${ themeRule }
</ruleset>
`,
	};
}
