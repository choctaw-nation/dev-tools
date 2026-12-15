import { existsSync } from 'node:fs';
import { standards } from '../standards.js';
import type { FileChange } from './plan.js';

/**
 * Plan the initialization of a missing changelog.
 *
 * @return Proposed change, or null if a changelog exists.
 */
export function planChangelog(): FileChange | null {
	const path = standards.changelog.file;

	if ( existsSync( path ) ) {
		return null;
	}

	return {
		path,
		before: null,
		after: `# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
`,
	};
}
