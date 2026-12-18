# CNO Development Tools

Standardized development tooling for the Choctaw Nation of Oklahoma web development team.

## Overview

`@choctawnationofoklahoma/dev-tools` centralizes development standards, repository configuration, and validation tooling to improve code quality and maintainability across projects.

The package aims to:

- Reduce configuration drift across repositories.
- Enforce consistent coding standards.
- Simplify repository provisioning and migration.
- Provide deterministic validation for developers and AI agents.
- Standardize release preparation.

## Requirements

- Node.js 26 or later
- npm 12 or later
- PHP and Composer for applicable WordPress projects

## Installation

### Provision an existing repository

From the repository root, ensure your working tree is clean and run:

```bash
npm exec --package=@choctawnationofoklahoma/dev-tools@latest -- cno init
```

Review and approve the proposed changes.

This command runs the provisioning CLI without requiring dev-tools to be installed locally first, avoiding peer dependency conflicts with legacy tooling.

Once provisioning succeeds, use `cno init` to check for configuration updates.

Custom configurations and unresolved dependency conflicts may require manual remediation.

## Getting Started

Initialize or migrate an existing repository:

```sh
npx cno init
```

## Features

- Repository inspection and provisioning
- Shared ESLint, Stylelint, and TypeScript configurations
- WordPress coding standards
- Source file length validation
- Version consistency validation
- Changelog validation
- Release preparation
- Git hook configuration
- GitHub Actions integration
- AI context packaging
- Managed repository instructions for AI agents
- On-demand agent-assisted remediation
- Automated formatting and validation through Git hooks

## Supported Projects

- WordPress plugins & Themes

## Development environment

Dev-tools requires Node.js 26 or later and npm 12 or later.

Running `cno init` automatically provisions:

- `package.json` engine requirements.
- `.nvmrc` targeting Node.js 26.
- `.npmrc` with the following dependency installation policy:

```ini
min-release-age=1
min-release-age-exclude[]=@choctawnationofoklahoma/*
```

The minimum release age reduces exposure to newly published, potentially compromised dependencies. Choctaw Nation packages are exempt to allow immediate installation of organizational releases.

Existing unrelated `.npmrc` settings and exclusions are preserved.

## Known limitations

### ESLint peer dependencies

The WordPress ESLint plugin supports ESLint 10, but some of its transitive dependencies have not updated their peer dependency declarations.

Consequently, npm may report peer dependency warnings during installation, and `npm ls eslint` may report an invalid dependency tree.

ESLint execution has been validated against WordPress plugin, classic theme, and hybrid theme repositories.

Do not bypass peer dependency enforcement using `--force` or `--legacy-peer-deps`. This limitation will be reassessed when upstream dependencies are updated.

## Development Workflow

The package establishes a shared enforcement contract across supported repositories.

### Pre-commit

- Format and lint staged source files.
- Validate staged file lengths.
- Validate version consistency and changelog requirements.

### Pre-push

- Validate JavaScript and stylesheet coding standards.
- Run TypeScript validation when configured.
- Validate Composer configuration and PHP coding standards for applicable projects.

### Continuous Integration

Provisioned repositories use a shared GitHub Actions workflow for pull request validation, with release-specific validation enabled for pull requests targeting `main`.

## Agent-Assisted Remediation

Provisioning provides managed repository instructions and an on-demand remediation skill for AI coding agents.

Agents can assist with:

- Resolving coding standards violations.
- Migrating legacy configurations.
- Resolving consumer-specific dependency conflicts.
- Performing incremental refactors while preserving existing behavior.

Provisioning does not automatically resolve every repository-specific issue. Developers remain responsible for reviewing and validating agent-generated changes.

## Known Limitations

### ESLint 10 Peer Dependencies

The WordPress ESLint plugin (`@wordpress/eslint-plugin`) includes upstream dependencies that do not yet declare ESLint 10 compatibility:

- `eslint-plugin-import`
- `eslint-plugin-jsx-a11y`
- `eslint-plugin-react`

These incompatibilities may produce peer dependency warnings during installation and `ELSPROBLEMS` errors during dependency inspection.

ESLint validation has passed integration testing in supported WordPress plugins and classic themes despite these warnings. Developers should still investigate installation and validation failures rather than assume all dependency conflicts are harmless.

Review these warnings individually. A successful installation does not necessarily indicate full dependency compatibility.

Hybrid themes, block themes, and non-WordPress projects are not currently supported.

## Development

Install dependencies:

```sh
npm ci
```

Check TypeScript:

```sh
npm run typecheck
```

Build the package:

```sh
npm run build
```

Test the CLI locally:

```sh
node dist/cli.js
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for release history.

## License

MIT
