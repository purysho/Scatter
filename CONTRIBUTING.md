# Contributing to Scatter

1. Fork, branch from `main`. Node ≥ 20.
2. `npm ci && npm run typecheck && npm test && npm run build && npm run test:e2e`
3. Keep domain rules in `src/domain/engine.ts` (UI-free) with tests in `tests/domain.test.ts`. E2E locators must be collision-safe (`exact: true` where needed — Playbook §3/O4).
4. Artifact filenames are a fixed contract (docs/release.md) — never rename in one place only.
5. Update HANDOFF.md + the playbook project log for new failures; promote reusable lessons into the mistake catalogue.
