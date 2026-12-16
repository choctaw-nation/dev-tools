---
name: remediate
description: Resolve repository validation failures through incremental, behavior-preserving remediation.
---

# Remediate

## Objective

Resolve validation failures while preserving existing functionality and architectural boundaries.

## Procedure

### 1. Establish a baseline

- Read the applicable repository instructions and configuration.
- Inspect the Git working tree.
- Run applicable validation commands without applying fixes.
- Record existing validation failures.

### 2. Classify failures

Group failures by root cause rather than individual diagnostics.

- Mechanical: Formatting and straightforward standards violations.
- Behavioral: Changes requiring refactoring or affecting runtime behavior.
- Tooling: Defects in shared enforcement or repository configuration.

Distinguish shared tooling defects from consumer-specific configuration problems.

### 3. Plan remediation

- Identify dependencies between failure groups.
- Prioritize mechanical fixes before behavioral refactoring.
- Organize changes into small, independently verifiable batches.
- Present the proposed sequence and request approval before editing.

### 4. Remediate

- Use existing automated fixes where applicable.
- Address root causes rather than individual symptoms.
- Preserve existing behavior and public interfaces.
- Report shared tooling defects instead of introducing consumer-specific workarounds.
- Request approval before expanding the agreed scope.

### 5. Validate

- Run relevant validation commands after each batch.
- Review changes for unintended effects.
- Perform appropriate browser smoke tests for changes affecting browser behavior.
- Run full repository validation after completing remediation.

Distinguish verified behavior from behavior that could not be tested.

### 6. Report results

Provide a concise summary containing:

- Resolved failures.
- Modified files.
- Validation results.
- Behavioral verification.
- Outstanding failures and tooling defects.
- Remaining risks.

Review whether meaningful changes require a changelog entry.

## Legacy Webpack Configuration

When `webpack.config.js` is present:

- Inspect its module syntax and existing build scripts.
- Migrate the configuration to `webpack.config.mjs`.
- Replace CommonJS imports, exports and path resolution with ES module equivalents.
- Update references to the configuration file.
- Preserve existing entry points, output paths and build behavior.
- Validate linting and the production build.

## Constraints

- Do not introduce unrelated refactoring.
- Do not change functionality solely to satisfy validation.
- Do not introduce new testing infrastructure as part of remediation.
- Do not prepare a release as part of remediation.
