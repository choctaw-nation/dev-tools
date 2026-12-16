import semver from 'semver';
import { readFileSync } from 'node:fs';
import { readFile } from './files.js';
import type { FileChange } from './plan.js';

interface PackageManifest {
	engines?: Record< string, string >;
	scripts?: Record< string, string >;
	dependencies?: Record< string, string >;
	devDependencies?: Record< string, string >;
	[ key: string ]: unknown;
}

/**
 * Plan changes to the repository's package manifest.
 *
 * @param needsTypeScript                   Whether TypeScript validation is needed.
 * @param removeLegacyEslintDependencies    Whether to remove legacy ESLint dependencies.
 * @param preserveCustomEslint              Whether to preserve custom ESLint configuration.
 * @param removeLegacyStylelintDependencies Whether to remove legacy Stylelint dependencies.
 * @return Proposed change, or null if unchanged.
 */
export function planPackageJson(
	needsTypeScript: boolean,
	removeLegacyEslintDependencies: boolean,
	preserveCustomEslint: boolean,
	removeLegacyStylelintDependencies: boolean
): FileChange | null {
	const before = readFile( 'package.json' );
	const manifest = JSON.parse( before ) as PackageManifest;
	manifest.prettier ??= '@wordpress/prettier-config';

	const { version, peerDependencies, engines } = JSON.parse(
		readFileSync( new URL( '../../package.json', import.meta.url ), 'utf8' )
	) as {
		version: string;
		peerDependencies: Record< string, string >;
		engines: Record< string, string >;
	};

	manifest.engines = {
		...manifest.engines,
		...engines,
	};

	const scripts = ( manifest.scripts ??= {} );

	Object.assign( scripts, {
		'check:file-length': 'cno file-length',
		'check:file-length:staged': 'cno file-length --staged',
		'check:version': 'cno version',
		'check:version:staged': 'cno version --staged',
		'check:version:increment': 'cno version --increment',
		'check:changelog': 'cno changelog',
		'check:changelog:staged': 'cno changelog --staged',
		'check:changelog:changes': 'cno changelog-changes',
		'lint:staged': 'lint-staged --continue-on-error --no-revert',
		'lint:js': 'eslint .',
		'lint:css': "stylelint '**/*.scss' '**/*.css' --allow-empty-input",
		'release:prepare': 'cno release-prepare',
	} );

	scripts.prepare ??= 'husky';
	scripts[ 'zip-ai' ] = 'cno zip-ai';
	if ( needsTypeScript ) {
		scripts.typecheck ??= 'tsc --project tsconfig.json --noEmit';
	}

	const dependencies = ( manifest.devDependencies ??= {} );

	if ( removeLegacyEslintDependencies ) {
		for ( const name of [
			'@eslint/compat',
			'@eslint/eslintrc',
			'@wordpress/eslint-plugin',
			'eslint-config-prettier',
			'eslint-import-resolver-typescript',
			'eslint-plugin-react-hooks',
		] ) {
			delete manifest.dependencies?.[ name ];
			delete dependencies[ name ];
		}
	}
	if ( removeLegacyStylelintDependencies ) {
		delete manifest.dependencies?.[ 'stylelint-scss' ];
		delete dependencies[ 'stylelint-scss' ];
	}
	const migrations = {
		'@wordpress/scripts': '^37.3.0',
		'stylelint-config-standard-scss': '^18.0.0',
	};

	for ( const [ name, constraint ] of Object.entries( migrations ) ) {
		const target =
			manifest.dependencies?.[ name ] !== undefined
				? manifest.dependencies
				: dependencies;

		const current = target[ name ];

		if ( ! current || ! semver.validRange( current ) ) {
			continue;
		}

		const minimum = semver.minVersion( constraint );

		if ( minimum && ! semver.subset( current, `>=${ minimum.version }` ) ) {
			target[ name ] = constraint;
		}
	}

	const required = {
		husky: '^9.1.7',
		'lint-staged': '^17.7.0',
		prettier: 'npm:wp-prettier@^3',
		'@choctawnationofoklahoma/dev-tools': `^${ version }`,
		'@wordpress/prettier-config': '^5.3.0',
	};

	for ( const [ name, constraint ] of Object.entries( required ) ) {
		if ( manifest.dependencies?.[ name ] === undefined ) {
			dependencies[ name ] ??= constraint;
		}
	}

	if ( needsTypeScript ) {
		const legacyAlias = 'npm:typescript@^7.0.2';

		for ( const target of [ manifest.dependencies, dependencies ] ) {
			if ( target?.[ '@typescript/native' ] === legacyAlias ) {
				delete target[ '@typescript/native' ];
			}
		}

		const typeScriptDependencies = {
			typescript: 'npm:@typescript/typescript6@^6.0.2',
			'typescript-native': 'npm:typescript@^7.0.2',
		};

		for ( const [ name, constraint ] of Object.entries(
			typeScriptDependencies
		) ) {
			const target =
				manifest.dependencies?.[ name ] !== undefined
					? manifest.dependencies
					: dependencies;

			target[ name ] = constraint;
		}
	}

	for ( const name of [ 'eslint', 'stylelint' ] ) {
		const constraint = peerDependencies[ name ];

		if ( ! constraint || ! semver.validRange( constraint ) ) {
			throw new Error(
				`Missing or invalid peer dependency constraint for ${ name }.`
			);
		}

		const target =
			manifest.dependencies?.[ name ] !== undefined
				? manifest.dependencies
				: dependencies;

		const current = target[ name ];

		const compatible = Boolean(
			current &&
			semver.validRange( current ) &&
			semver.subset( current, constraint )
		);

		if ( compatible ) {
			continue;
		}

		if ( name === 'eslint' && preserveCustomEslint ) {
			throw new Error(
				`The custom ESLint configuration requires manual migration. ` +
					`dev-tools requires ESLint ${ constraint }, but found ${ current ?? 'no declared version' }.`
			);
		}

		target[ name ] = constraint;
	}

	const after = JSON.stringify( manifest, null, '\t' ) + '\n';

	if ( before === after ) {
		return null;
	}

	return {
		path: 'package.json',
		before,
		after,
	};
}
