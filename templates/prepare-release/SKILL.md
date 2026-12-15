---
name: prepare-release
description: Prepare a production or template release by reviewing changes, validating changelog entries, determining the appropriate SemVer increment, and running the repository's release preparation command.
---

# Prepare Release

## Objective

Prepare a release for human review without introducing unrelated changes or deploying the release.

## Release Policy

- Read `cno.config.json` to identify release branches.
- Merges into configured release branches represent releases.
- Other branches accumulate changes under `[Unreleased]`.
- Each release branch maintains an independent version and changelog history.

## Procedure

### 1. Identify the release

- Identify the intended release target branch.
- Fetch the latest target branch.
- Review the cumulative changes against that branch.
- Identify the current released version.

Do not assume the target branch is `main`.

### 2. Review the changelog

Review `CHANGELOG.md` against the actual changes.

- Ensure meaningful changes are documented under `[Unreleased]`.
    - Compare [Unreleased] with the full diff against the release target.
    - If a meaningful change is missing or an entry describes it inaccurately, propose the exact changelog wording and explain who it affects. Ask for approval before editing. If the notes already cover the changes, say so and continue.

- Identify missing, inaccurate, or redundant entries.
- Group entries using Keep a Changelog categories.
- Describe the impact of changes rather than individual implementation details.
- Preserve historical release entries.

### 3. Determine the version increment

Use Semantic Versioning:

- **Major:** Backwards-incompatible changes.
- **Minor:** Backwards-compatible functionality or enhancements.
- **Patch:** Backwards-compatible fixes or maintenance.

Consider compatibility with existing consumers of the theme.

Choose the highest increment justified by the cumulative changes.

Explain the proposed increment and request human approval before applying it.

### 4. Prepare the release

Ensure the Git working tree is clean.

Preview the release:

`cno release-prepare <increment>`

After approval, apply the release:

`cno release-prepare <increment> --apply`

Do not manually synchronize version numbers, lockfiles, or release headings.

If changelog corrections leave the working tree dirty, stop and request authorization to commit those changes before applying the release.

Never bypass the clean working tree requirement.

### 5. Validate the release

Run the repository's applicable validation commands.

Review the resulting Git diff and confirm that:

- Version numbers are consistent.
- The changelog contains the new release section.
- The Unreleased section is empty.
- Historical changelog entries remain unchanged.
- Dependency versions remain unchanged.
- No unrelated files were modified.

Stop and report any validation failures.

### 6. Report the results

Provide a concise summary containing:

- Target branch.
- Previous version.
- Proposed release version.
- Justification for the version increment.
- Release notes.
- Modified files.
- Validation results.

## Constraints

- Never prepare a release unless explicitly requested.
- Never invent undocumented changes.
- Never bypass validation checks.
- Never modify enforcement tooling to make a release pass.
- Never discard existing developer changes.
- Never commit, push, merge, tag, or deploy without explicit authorization.
