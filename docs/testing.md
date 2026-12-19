# Scatter testing & evidence

## Automated
| Suite | File | Run |
|---|---|---|
| Unit / property / invariant | `tests/domain.test.ts` | `npm test` (Vitest) |
| Typecheck (strict TS) | `tsconfig.json` + `typescript` dep | `npm run typecheck` |
| Browser acceptance | `tests/e2e.spec.ts` (Playwright, exact locators) | `npm run test:e2e` — serves **production `dist/`** via `scripts/serve-dist.mjs` at `/Scatter/` on :4173 |
| Artifact contract | `scripts/verify-artifacts.mjs` + domain test | `npm run verify:artifacts` |

Unit coverage targets: duplicate-word IDs (six-tile firefighter sentence), contractions/curly apostrophes/hyphens/quotes, punctuation attached vs separate, explicit Chinese chunks, emoji/mixed Unicode, round-trip reconstruction, deterministic seeded shuffle + ID-set retention, trivial-shuffle detection, incomplete/incorrect rejection, alternative-order validation, distractor exclusion, session validator, CSV formula guard + BOM/CRLF/quoting, sample-pack validity, artifact-name contract.

E2E coverage: sample → shuffle → reconstruct → correct; incomplete-check prompt; keyboard-only placement/arrows; zh-Hans toggle + persistence; all five download links + SHA256SUMS href contract; projector privacy (teacher-note text absent from projected DOM); 390px mobile; offline second load.

## Traceability (spec §6 acceptance matrix)
Golden path → e2e test 1 + `public/screenshots/correct.jpg`. Sentence correctness → `validateExercise`/`validateSession` + property tests. Bilingual → e2e toggle + zh screenshot. Keyboard → e2e keyboard test. Projector privacy → e2e projector test. Offline → e2e offline reload. Build integrity → clean `npm ci` gate (see HANDOFF.md for the actual run log). Pages/desktop/ZIP → verified only with real HTTP/archive evidence; pending states are labelled, never claimed.

## Screenshots
`npm run capture:screenshots` (Playwright, ~1280px, fictional sentences) writes `public/screenshots/{authoring,scrambled,correct,projector,zh-hans,mobile}.jpg`. Script is committed; regenerate on the owner's machine/CI after `npm run build` if the sandbox cannot run Chromium.

## Manual / not automated
Screen-reader pass, 200% zoom, phonetic IME input, PowerPoint-free classroom projection check, native installer launch per OS, SmartScreen/Gatekeeper first launch — reported honestly in HANDOFF.md; CI smoke is not a substitute.
