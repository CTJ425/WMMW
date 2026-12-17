---
name: semver-bump
description: Enforce Semantic Versioning (SemVer) bumps in package.json on every code or UI change in WMMW before committing. Trigger whenever preparing a commit, finishing a feature/bugfix/UI update, or releasing a version.
---

# SemVer Version Bump Skill

Every change committed in this repository **must** update `"version"` in `package.json` following Semantic Versioning (`MAJOR.MINOR.PATCH`).

## Decision Matrix
- **PATCH (`0.0.+1`)**: Bug fix, CSS spacing/color tweak, typo/copy fix, dependency patch, test-only or CI-only change.
- **MINOR (`0.+1.0`)**: New feature, new UI component/control, design system refresh, new icon/logo pack, backwards-compatible Supabase migration.
- **MAJOR (`+1.0.0`)**: Breaking API/database change, incompatible auth/session migration, or full architectural rewrite.

## Procedure
1. Read current `"version"` in `package.json`.
2. Classify the change set as `PATCH`, `MINOR`, or `MAJOR` (when a commit mixes types, pick the highest tier).
3. Update `"version"` in `package.json` (and `"version"` at top-level + `packages[""].version` in `package-lock.json` if present, or run `npm version <patch|minor|major> --no-git-tag-version`).
4. Verify the build (`npm run build`) picks up the new `__APP_VERSION__` and tests pass (`npx vitest run`).
5. Include the version transition (e.g. `v0.1.0 -> v0.2.0`) in the final summary or commit message.
