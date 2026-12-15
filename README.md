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

```sh
npm install --save-dev @choctawnationofoklahoma/dev-tools
```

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

## Supported Projects

- WordPress plugins
- Classic WordPress themes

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
