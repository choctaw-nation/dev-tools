import { fileURLToPath } from 'node:url';
import type { Config } from 'stylelint';

const config: Config = {
	extends: [
		fileURLToPath(
			import.meta.resolve( 'stylelint-config-standard-scss' )
		),
	],
	rules: {
		'color-named': 'always-where-possible',
		'scss/at-function-pattern': [
			'^_?(-?[a-z][a-z0-9]*)(-[a-z0-9]+)*$',
			{
				message: 'Expected function name to be kebab-case',
			},
		],
		'scss/at-mixin-pattern': [
			'^_?(-?[a-z][a-z0-9]*)(-[a-z0-9]+)*$',
			{
				message: 'Expected mixin name to be kebab-case',
			},
		],
		'custom-property-pattern': [
			'^--(wp--[a-z]+(--[a-z0-9]+)*)|([a-z]+(-[a-z0-9]+)*)$',
			{
				message:
					'Expected kebab-case or WordPress-style custom property',
			},
		],
		'selector-class-pattern': [
			'^([a-z0-9]+(?:-[a-z0-9]+)*)(?:__(?:[a-z0-9]+(?:-[a-z0-9]+)*))?(?:--(?:[a-z0-9]+(?:-[a-z0-9]+)*))?$',
			{
				message: 'Expected class selector to be kebab-case or BEM',
			},
		],
	},
};

export default config;
