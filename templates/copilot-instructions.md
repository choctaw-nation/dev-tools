## General

- Inspect existing implementations before proposing changes.
- Follow established architectural boundaries.
- Prefer existing implementations over new abstractions.
- Do not introduce dependencies without approval.
- Prioritize accessibility and human-readable code.
- Delegate code formatting to repository linting tools.
- Run applicable repository validation commands before completing work.
- Never bypass validation checks or weaken enforcement to make validation pass.
- Never discard existing developer changes.
- Never commit, push, merge, tag, or deploy without explicit authorization.

## Testing

- Write clear, descriptive test names using plain language according to ISO 24495-1:2023.
- Ensure test names accurately reflect the behavior being tested.
- Prefer integration and end-to-end tests over unit tests.
- Use consistent terminology throughout tests.

## PHP

- Always use PHP ^8.4 and WordPress ^7.2.
- Follow WordPress coding standards and best practices, but never use l10n or i18n functions.
- Use the WordPress test suite (WP_UnitTestCase) when writing PHP tests.
- Use the PHP and dependency requirements defined in composer.json.

## TypeScript

- Write TypeScript instead of JavaScript.
- Use package.json as the source of truth for dependencies and runtime versions.
