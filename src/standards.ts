export const standards = {
	fileLength: {
		maxLines: 500,
	},
	changelog: {
		file: 'CHANGELOG.md',
	},
	source: {
		directories: [
			'img',
			'inc',
			'parts',
			'patterns',
			'src',
			'styles',
			'template-parts',
			'templates',
		],
		files: [ 'style.css', 'theme.json', 'block.json' ],
		buildFiles: [ 'webpack.config.mjs' ],
		extensions: [
			'.php',
			'.js',
			'.jsx',
			'.mjs',
			'.cjs',
			'.ts',
			'.tsx',
			'.mts',
			'.cts',
			'.css',
			'.scss',
			'.html',
		],
		excludedPaths: [
			/^(?:tools|tests|docs|vendor|node_modules|build|dist)\//,
			/(?:^|\/)(?:__tests__|tests)\//,
			/\.(?:test|spec)\.[^.]+$/,
			/\.config\.[^.]+$/,
		],
	},
} as const;
