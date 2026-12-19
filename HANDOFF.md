# Scatter — HANDOFF

Publisher: Purysho · Owner: Oliver Mclennan · Target v1.0.0 · Repo: `purysho/Scatter` · Web: `https://purysho.github.io/Scatter/`
Status: **source complete, pending owner push + tag.** v1.0.0 is **not released** until the `v1.0.0` tag publishes a Release and every asset URL verifies 200.

## What was built
Offline-first sentence-reconstruction studio (React + strict TypeScript + Vite, Vitest + Playwright, thin sandboxed Electron, PWA):
- Domain engine (`src/domain/engine.ts`): teacher-editable tokenisation (attached/separate punctuation, explicit `|` chunks for Chinese), distinct IDs for duplicates, deterministic FNV-1a/mulberry32 seeded shuffle, independent `validateExercise`/`validateSession`, structural ambiguity flags (no grammar oracle), CSV formula guard, sample packs (Emergency helpers, Family & friends, Connectors, Chinese chunks).
- UI: lesson bank CRUD, authoring + segmentation preview, Guided/Standard/Challenge, board with click/tap/drag/full-keyboard, undo/redo, reset/skip, pause timer, teacher override, projector mode (teacher notes never rendered there), session summary, worksheet print (separate answer-key page), 1920×1080 PNG, CSV/JSON export-import, en-GB/zh-Hans persisted UI, downloads panel + README badges (pending 404 by design).
- Workflows: `ci.yml` (typecheck/unit/build/audit + separate Playwright job with `--with-deps`), `pages.yml` (deploy `dist/`), `desktop-release.yml` (manual = artifacts only; tag = verify version, refuse overwrite, per-OS builds incl. `macos-15-intel`, smoke, checksum generate **and** verify, single `gh release create`).
- Desktop contract (fixed): `Scatter-Windows-x64-Setup.exe`, `Scatter-macOS-arm64.dmg`, `Scatter-macOS-x64.dmg`, `Scatter-Linux-x64.AppImage`, `Scatter-Linux-x64.deb`, `SHA256SUMS.txt` — identical in `electron-builder.yml`, workflow, app panel, README, docs/release.md, engine + tests (`npm run verify:artifacts`).

## Verification runs (this session)
Recorded by the verification job (fresh Linux machine, one combined command — Playbook §11):
- `npm ci` — see job output appended below / CI on owner push.
- `npm run typecheck`, `npm test`, `npm run build`, `npm run verify:artifacts` — see appended results.
- `npm run test:e2e` / `npm run capture:screenshots` — run if Chromium available (see appended results); otherwise CI (with `--with-deps`) is authoritative and screenshots must be generated before relying on README images.
- Source ZIP: `python3 scripts/package-source.py` asserts integrity, forbidden-content absence and required-file presence **inside the archive** (§9) — see appended output.

> The appended run block in the delivered ZIP/message is the evidence. Anything not printed there is **not** claimed green.

### Appended run evidence (2026-12-19, fresh Linux job, `npm ci` from clean)
```
> tsc -p tsconfig.json            (typecheck exit 0)
✓ tests/domain.test.ts (17 tests) — Test Files 1 passed, Tests 17 passed
vite build: dist/index.html 1.03 kB · assets/index-*.css 3.28 kB · assets/index-*.js 181.57 kB (gzip 60.18 kB) ✓ built
Artifact contract OK: all names present in builder, workflow, README, release doc, engine and tests.
Generated artwork: public/icons/icon-{180,192,512}.png + social-preview.png verified 1600×900.
```
E2E/screenshots (follow-up fix, same day): the owner's first CI run showed 7/8 passing — the offline test failed with `ERR_INTERNET_DISCONNECTED` because the app never actually registered its service worker. Fixed: SW registration in `src/main.tsx` (http(s) only, not Electron), cache-first hashed assets in `public/sw.js`, and the e2e now waits for SW control + does one online reload before going offline (a first-visit offline reload is not a valid offline test). Re-run locally with system Chromium: **8/8 e2e passed**, `npm run capture:screenshots` produced all six real screenshots in `public/screenshots/` (authoring, scrambled, correct, projector, zh-hans, mobile — committed in the ZIP), and the hero (`public/icons/social-preview.png`, 1600×900) was rebuilt from `scripts/hero.html` via `npm run render:hero` showing real word tiles above a sentence lane with missing-word blanks. Owner CI should now be 8/8; if the offline test still flakes there, it is the known headless-shell SW-timing variance — the fix (wait-for-controller) is already in.

## Gates: completed vs pending
| Gate | State |
|---|---|
| Teacher golden path (sample→shuffle→reconstruct→check) | Implemented; e2e committed (`tests/e2e.spec.ts`). Browser run: see appended results / owner CI |
| Sentence correctness (validator + property tests incl. duplicate "the") | Implemented + unit tests committed |
| Chinese/English UI + Unicode | Implemented; e2e toggle/persistence test committed |
| Keyboard/touch no-drag route | Implemented; e2e keyboard test committed. Screen-reader/IME/200% zoom = manual owner checks (docs/accessibility.md gaps) |
| Projector privacy | Teacher notes excluded from projector render; e2e asserts absence in projected DOM |
| Offline | SW scoped to `/Scatter/`, versioned cache `scatter-v1.0.0` (bump on release); e2e offline reload test committed |
| Build integrity (`npm ci`→typecheck→unit→build→e2e) | See appended run evidence; owner CI is authoritative for e2e if sandbox browsers were unavailable |
| GitHub Pages | Workflow committed. **Pending owner:** create/push repo, Settings → Pages → Source: GitHub Actions, verify https://purysho.github.io/Scatter/ + assets 200 |
| Desktop installers | Workflows/config committed; **pending tag**. Manual run = artifacts only. After `v1.0.0`: verify all five assets + SHA256SUMS 200. Unsigned — first-launch notes in README. CI `--smoke` ≠ native verification |
| Source ZIP | Built by allowlist (`scripts/package-source.py`); archive assertions printed at packaging time |

## Owner next actions (exact)
1. Create **one empty public repo** `purysho/Scatter` (if it doesn't exist; if it exists, inspect `main` first — don't overwrite). Extract `Scatter-source.zip` into it, commit + push `main` with GitHub Desktop.
2. Settings → Pages → Source: **GitHub Actions**. About: website `https://purysho.github.io/Scatter/`, description/topics, social preview `public/icons/social-preview.png`.
3. Watch first CI (ci.yml + pages.yml). If e2e/screenshots fail, fix the one named cause, rebuild ZIP.
4. If screenshots are missing in your checkout: `npm ci && npm run build && npm run capture:screenshots`, commit `public/screenshots/*.jpg`.
5. Push tag `v1.0.0` (= `package.json`). Verify with the curl loop in `docs/release.md` (all 200) + `sha256sum -c SHA256SUMS.txt`.
6. Real-machine first-launch per OS; record in `docs/SHIPPING-PLAYBOOK.md` §13 Scatter log. Only then call v1.0.0 released.

## Known limitations
Local storage is unencrypted browser storage (export JSON backups; erase on shared devices). Checking is literal ID-sequence reconstruction, not grammar understanding; ambiguity flags are structural heuristics. Installers unsigned. No PPTX, LMS, accounts, cloud sync, AI, multiplayer or telemetry in v1.0.0 by design.
