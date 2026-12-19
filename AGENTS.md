# WMMW (`個人記帳`) — Project Agent Guidelines

## Mandatory Versioning Rule (SemVer)
Every code, UI, or configuration change committed to this repository **MUST** bump the `"version"` field in `package.json` (and keep `package-lock.json` in sync if modified) according to **Semantic Versioning (`MAJOR.MINOR.PATCH`)**:

- **`PATCH` (`x.y.Z`)**: Bug fixes, copy edits, style tweaks, test additions, CI/config adjustments, or small refactors with no new user-facing feature.
- **`MINOR` (`x.Y.0`)**: New user-facing features, new pages/controls, significant UI redesigns, or new database migrations that remain backwards-compatible.
- **`MAJOR` (`X.0.0`)**: Breaking schema/API changes, major architectural rewrites, or incompatible auth/data model changes.

Also follow the repository skill `.agents/skills/semver-bump/SKILL.md` before every commit. The version is injected into the UI via `__APP_VERSION__` (see `vite.config.ts`).

## Test-Driven Development
The owner develops this project test-first (decided 2026-12-19):
1. Write or change a test that states the behaviour and watch it fail for the right reason.
2. Make the smallest change that turns it green, then refactor with the suite green.
3. Bugs get a regression test that reproduces them before the fix.

Where tests live:
- Unit and component tests: `src/**/*.test.{ts,tsx}` and `tests/` (Vitest + jsdom + Testing Library).
- End-to-end and smoke tests: `e2e/*.spec.ts` (Playwright, phone 390×844 and desktop 1280×860 projects).
  `e2e/mockSupabase.ts` answers every Supabase request in the browser from deterministic data, with the
  clock fixed at 2026-12-18; the suite never touches a real database. jsdom has no layout, so anything about
  sizes, scrolling, the viewport or the iOS shell belongs in `e2e/`.

## Quality Gates
Before committing or pushing any branch:
1. Run `npm run lint` (ESLint must pass with 0 errors).
2. Run `npx vitest run` (all unit tests must pass).
3. Run `npm run build` (TypeScript + Vite production build must succeed).
4. Run `npm run test:e2e` (all Playwright e2e and smoke tests must pass; first run `npx playwright install chromium`).

## Branching & Deployment
- Never commit directly to `main` when developing experimental UI or features unless explicitly requested; use feature branches (`feat/*`, `fix/*`) so Cloudflare Workers Preview deployments can be verified against the dev Supabase database first.
- Keep `DESIGN.md` updated whenever the visual design system changes.
