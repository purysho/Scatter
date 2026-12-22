# Scatter

**Put the words together. Build the sentence.**

Paste a sentence. Scatter it. Rebuild it. An offline-first sentence reconstruction studio for teachers — turn target sentences into interactive word/phrase tile puzzles for the projector or a single device. No accounts, no tracking, no internet needed after first load.

▶ [Open the live app](https://purysho.github.io/Scatter/)

[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-%E2%96%BC-0067c0?style=for-the-badge)](https://github.com/purysho/Scatter/releases/latest/download/Scatter-Windows-x64-Setup.exe)
[![Download for macOS](https://img.shields.io/badge/Download%20for%20macOS-%E2%96%BC-2f2f2f?style=for-the-badge&logo=apple)](https://github.com/purysho/Scatter/releases/latest/download/Scatter-macOS-arm64.dmg)
[![macOS Intel](https://img.shields.io/badge/macOS%20Intel-%E2%96%BC-2f2f2f?style=for-the-badge&logo=apple)](https://github.com/purysho/Scatter/releases/latest/download/Scatter-macOS-x64.dmg)
[![Download for Linux AppImage](https://img.shields.io/badge/Download%20for%20Linux%20(AppImage)-%E2%96%BC-fcc624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/purysho/Scatter/releases/latest/download/Scatter-Linux-x64.AppImage)
[![Download for Debian / Ubuntu](https://img.shields.io/badge/Download%20for%20Debian%20%2F%20Ubuntu-%E2%96%BC-a80030?style=for-the-badge&logo=debian)](https://github.com/purysho/Scatter/releases/latest/download/Scatter-Linux-x64.deb)

> **Release status: pending.** Download links above return 404 until the first `v1.0.0` tag publishes a Release — this is by design (release first, buttons second). Windows/macOS Intel assets: `Scatter-macOS-x64.dmg`; checksums in `SHA256SUMS.txt` next to each installer. Full contract: [docs/release.md](docs/release.md).

![Scatter hero — original artwork](public/icons/social-preview.png "Scatter — Put the words together. Build the sentence.")

## Screenshots

| Authoring studio | Scrambled sentence | Correct reconstruction |
|---|---|---|
| ![Authoring studio](public/screenshots/authoring.jpg "Authoring studio") | ![Scrambled sentence](public/screenshots/scrambled.jpg "Scrambled sentence") | ![Correct reconstruction](public/screenshots/correct.jpg "Correct reconstruction") |

| Projector mode | 简体中文界面 | Mobile (390px) |
|---|---|---|
| ![Projector mode](public/screenshots/projector.jpg "Projector mode") | ![Simplified Chinese UI](public/screenshots/zh-hans.jpg "Simplified Chinese UI") | ![Mobile](public/screenshots/mobile.jpg "Mobile") |

Screenshots are captured from the running production build (`npm run capture:screenshots`) with fictional demo sentences. If a capture has not been generated yet in your checkout, run that script after `npm run build`.

## Features

- **Teacher-first authoring** — paste sentences one per line, import CSV/TSV/TXT, or use bundled original sample packs (Emergency helpers, Family & friends, Connectors, Chinese chunks). Editable tile segmentation preview: merge/split chunks, punctuation attached or separate, explicit `|` chunks for Chinese, optional prompt/translation and tags supplied by the teacher.
- **Three scaffolds** — Guided (optional locked first tile, numbered slots), Standard, Challenge (teacher-supplied distractors only). Case/punctuation tolerance is explicit. Teacher can add accepted alternative orders; the app never claims a grammar oracle.
- **Accessible board** — click/tap, drag, and full keyboard operation (Tab, Enter/Space, arrows, Move left/right). Duplicates keep distinct IDs ("The … the …"), contractions/apostrophes stay intact, undo/redo (20), reset, skip, pause/resume timer, teacher correct/incorrect override with audit note.
- **Projector mode** — large tiles and buttons; teacher-only notes are never rendered there. A presentation mode, not a security boundary — the teacher chooses before showing answers.
- **Exports** — print worksheet + separate teacher answer-key page, 1920×1080 classroom PNG (client-side canvas, CJK supported), CSV bank, JSON backup with merge/replace via import, session summary (items tried, first-check results, retries, hints — no student identities).
- **Bilingual UI** — complete English (en-GB) / Simplified Chinese (zh-Hans) interface with persisted choice; teacher-supplied content is never machine-translated.
- **Offline-first PWA + Electron** — works offline after first load; lessons stored only in this browser (`localStorage`, unencrypted) with user-controlled JSON backup and erase-all. No server, auth, analytics or telemetry.

## Privacy & offline

Lessons never leave the device except via files you export yourself. There are no student accounts or personal data. See [docs/privacy.md](docs/privacy.md).

## First-launch notes (unsigned installers)

Desktop installers are **unsigned** in v1.0.0. Windows SmartScreen / macOS Gatekeeper may warn on first launch — use “More info → Run anyway” / right-click → Open only for downloads from the official Purysho GitHub release. Linux AppImages may need `chmod +x`. Do not disable system security globally.

## Documentation

- [Architecture](docs/architecture.md) · [Testing & evidence](docs/testing.md) · [Release & artifact contract](docs/release.md) · [Privacy](docs/privacy.md) · [Accessibility](docs/accessibility.md) · [Shipping playbook](docs/SHIPPING-PLAYBOOK.md) · [Handoff](HANDOFF.md)

## Develop

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run test:e2e        # serves dist/ via scripts/serve-dist.mjs on :4173/Scatter/
npm run capture:screenshots
```

Stack: React + strict TypeScript + Vite, Vitest + Playwright, thin Electron (sandboxed, `nodeIntegration:false`). Node ≥ 20.

## Limitations (honest)

Checking is literal reconstruction of a teacher-approved ID sequence, not grammar understanding. Ambiguity detection is structural/heuristic only. Local storage is unencrypted browser storage — export JSON backups for safekeeping. See HANDOFF.md for the full gate matrix.

## Licence

MIT — see [LICENSE](LICENSE). © Purysho. Owner: Oliver Mclennan.

<!-- purysho-education-collection -->
## Purysho education collection

Explore the [classroom tool catalogue](https://purysho.github.io/#tools) and [developer portfolio](https://github.com/purysho). Consult this repository's licence, release notes and limitations before deployment.
