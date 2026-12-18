# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-18

### Fixed

- Preserve repository-specific Stylelint exclusions when migrating recognized legacy configurations.
- Prevent inherited npm package options from interfering with dependency installation during CLI bootstrapping.
- Migrate recognized legacy PHPCS rulesets to the shared coding standard while preserving repository-specific exclusions.

### Changed

- Document dependency-independent CLI bootstrapping for existing repositories.
- Files array includes new tests for AI context archive generation.

## [1.0.0] - 2026-12-16

### Added

- Initial stable public npm release.

### Changed

- Verified provisioning and enforcement workflows across WordPress plugins, classic themes, and hybrid themes.

## [0.4.0] - 2026-12-16

### Added

- Prettier formatting for staged JavaScript, TypeScript, CSS, and SCSS files.
- Integration of WordPress Prettier into staged source file formatting.
- Pre-push validation for JavaScript, TypeScript, and stylesheets.
- Composer and PHP coding standards validation before pushing.
- On-demand agent remediation skill for resolving validation failures through incremental, behavior-preserving changes.
- Legacy Webpack configuration detection and agent-assisted ES module migration guidance.
- Provisioning of managed repository instructions for AI coding agents.
- Provision Node and npm engine requirements, `.nvmrc`, and npm release-age settings.

### Changed

- Moved TypeScript validation from pre-commit to pre-push.
- Consolidated general agent constraints into managed Copilot instructions.

### Fixed

- Document upstream ESLint 10 peer dependency compatibility limitations.
- Corrected ESLint global declarations to distinguish browser source code from Node.js development tooling.
- Replaced the local test package path with a version-based npm dependency constraint.
- Resolved TypeScript 7 peer dependency compatibility issues.

## [0.3.0] - 2026-12-14

### Added

- Centralized development tooling through the `cno` CLI.
- Repository inspection, provisioning, and legacy configuration migration.
- Support for WordPress plugins and classic themes.
- Shared ESLint, Stylelint, and TypeScript configurations.
- WordPress Prettier provisioning.
- Composer and PHP_CodeSniffer provisioning.
- Git hook and GitHub Actions configuration.
- Source file length validation with repository-specific exclusions.
- Version consistency and increment validation.
- Changelog validation and release preparation.
- AI context archive generation.
- Dependency installation failure recovery.

### Changed

- Adopted TypeScript 7 with TypeScript 6 API compatibility.
- Standardized repository configuration and validation workflows.
- Centralized previously repository-specific development tooling.
