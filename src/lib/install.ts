import { styleText, stripVTControlCharacters } from 'node:util';
import { execFileSync, spawn } from 'node:child_process';
import {
	constants,
	copyFileSync,
	existsSync,
	renameSync,
	unlinkSync,
	rmSync,
} from 'node:fs';
import { approveCleanInstall } from './approve.js';
import type { Config } from '../config.js';
import type { FileChange } from './plan.js';
import { resolvePaths } from './paths.js';

/**
 * Create an installation environment without inherited npm exec package options.
 *
 * @return Child process environment.
 */
function getInstallEnvironment(): NodeJS.ProcessEnv {
	const env = { ...process.env };

	delete env.npm_config_package;
	delete env.NPM_CONFIG_PACKAGE;

	return env;
}

/**
 * Run npm install while preserving live output and capturing errors.
 *
 * @return Installation result and captured error output.
 */
function runNpmInstall(): Promise< {
	code: number | null;
	stderr: string;
} > {
	return new Promise( ( resolve, reject ) => {
		const child = spawn( 'npm', [ 'install' ], {
			env: getInstallEnvironment(),
			stdio: [ 'inherit', 'inherit', 'pipe' ],
		} );

		let stderr = '';

		child.stderr.setEncoding( 'utf8' );

		child.stderr.on( 'data', ( chunk: string ) => {
			stderr += chunk;
			process.stderr.write( chunk );
		} );

		child.once( 'error', reject );

		child.once( 'close', ( code ) => {
			resolve( { code, stderr } );
		} );
	} );
}

/**
 * Install npm dependencies with optional lockfile recovery.
 *
 * @throws {Error} If dependency installation fails.
 */
async function installNpmDependencies(): Promise< void > {
	const result = await runNpmInstall();

	if ( result.code === 0 ) {
		return;
	}

	const lockfile = 'package-lock.json';
	const backup = `${ lockfile }.bak`;
	const resolutionFailed = /^npm (?:error|ERR!) code ERESOLVE\s*$/m.test(
		stripVTControlCharacters( result.stderr )
	);
	if ( resolutionFailed ) {
		console.error(
			styleText(
				[ 'bold', 'yellow' ],
				'\nDependency compatibility issue detected.'
			)
		);
		console.error( styleText( 'cyan', 'Recommended consumer actions:' ) );
		console.error( '  - Update existing WordPress packages.' );
		console.error( '  - Review conflicting peer dependency versions.' );
		console.error(
			'  - Resolve conflicts in package.json before retrying.'
		);
		console.error(
			styleText(
				'dim',
				'Regenerating the lockfile alone may not resolve dependency incompatibilities.'
			)
		);
	}
	if ( ! resolutionFailed ) {
		throw new Error( 'Command failed: npm install' );
	}

	if ( existsSync( backup ) ) {
		throw new Error(
			`Clean installation blocked: ${ backup } already exists.`
		);
	}

	if ( ! ( await approveCleanInstall() ) ) {
		throw new Error( 'Clean installation declined.' );
	}

	const hasLockfile = existsSync( lockfile );

	if ( hasLockfile ) {
		copyFileSync( lockfile, backup, constants.COPYFILE_EXCL );

		console.log(
			styleText( 'cyan', `Original lockfile backed up to ${ backup }.` )
		);
	}

	try {
		rmSync( lockfile, { force: true } );
		rmSync( 'node_modules', { recursive: true, force: true } );

		console.log( styleText( 'cyan', 'Retrying npm install...' ) );

		const retry = await runNpmInstall();

		if ( retry.code !== 0 ) {
			throw new Error( 'npm installation retry failed.' );
		}
	} catch ( error ) {
		if ( hasLockfile ) {
			renameSync( backup, lockfile );

			console.log( styleText( 'green', 'Original lockfile restored.' ) );
		} else {
			rmSync( lockfile, { force: true } );
		}

		rmSync( 'node_modules', { recursive: true, force: true } );

		console.warn(
			styleText( 'yellow', 'npm dependencies are not installed.' )
		);

		throw error;
	}

	if ( hasLockfile ) {
		unlinkSync( backup );
	}

	console.log( styleText( 'green', 'Clean npm installation completed.' ) );
}

/**
 * Install dependencies for the provisioned repository.
 *
 * @param config  Repository configuration.
 * @param changes Applied provisioning changes.
 */
export async function installDependencies(
	config: Config,
	changes: FileChange[]
): Promise< void > {
	const { phpRoot, version } = resolvePaths( config );

	const composerChanged = changes.some(
		( change ) => change.path === version.composer
	);

	const updateComposer =
		composerChanged && existsSync( version.composerLock );

	const commands = [
		{
			command: 'npm',
			args: [ 'install' ],
			cwd: '.',
		},
		{
			command: 'composer',
			args: updateComposer
				? [ 'update', '--minimal-changes', '--no-interaction' ]
				: [ 'install', '--no-interaction' ],
			cwd: phpRoot || '.',
		},
		{
			command: 'npm',
			args: [ 'exec', '--offline', '--no', '--', 'husky' ],
			cwd: '.',
		},
	];

	for ( const [ index, operation ] of commands.entries() ) {
		const { command, args, cwd } = operation;

		console.log( `\nRunning ${ command } ${ args.join( ' ' ) }...` );

		try {
			if ( command === 'npm' && args[ 0 ] === 'install' ) {
				await installNpmDependencies();
			} else {
				execFileSync( command, args, {
					cwd,
					env: getInstallEnvironment(),
					stdio: 'inherit',
				} );
			}
		} catch ( error ) {
			console.error( '\nDependency installation failed.' );
			console.error( 'Applied file changes have been retained.' );
			console.error( '\nResolve the failure, then run:' );

			for ( const remaining of commands.slice( index ) ) {
				console.error(
					`  From ${ remaining.cwd }: ${ remaining.command } ${ remaining.args.join( ' ' ) }`
				);
			}

			console.error( '\nRun repository validation after installation.' );

			throw error;
		}
	}
}
