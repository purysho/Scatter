# Scatter release & artifact contract

**Release first, buttons second.** A manual `workflow_dispatch` produces candidate artifacts only (workflow artifacts, never a GitHub Release). Only a pushed `v*` tag whose version equals `package.json` (1.0.0) and a complete successful `desktop-release.yml` run publish the public Release. Until then every download link 404s **by design** and the README says so.

## Fixed artifact contract (must match everywhere — asserted by `npm run verify:artifacts` + unit test)

| OS / arch | Asset |
|---|---|
| Windows x64 NSIS | `Scatter-Windows-x64-Setup.exe` |
| macOS Apple Silicon | `Scatter-macOS-arm64.dmg` |
| macOS Intel | `Scatter-macOS-x64.dmg` |
| Linux x64 AppImage | `Scatter-Linux-x64.AppImage` |
| Linux x64 Debian/Ubuntu | `Scatter-Linux-x64.deb` |
| Checksums | `SHA256SUMS.txt` |

All links: `https://github.com/purysho/Scatter/releases/latest/download/<exact-asset>`. Badges: Windows text-only `#0067c0` (shields has no working Windows logo), macOS `#2f2f2f` `logo=apple`, AppImage `#fcc624` black lettering `logo=linux`, Debian `#a80030` `logo=debian`.

## Steps (owner)
1. Push `main`; Settings → Pages → Source: **GitHub Actions**. Watch CI + Pages deploy.
2. Verify Pages: `https://purysho.github.io/Scatter/` loads, assets 200, console clean.
3. Optionally run **Desktop release** manually → candidate artifacts only.
4. Push tag `v1.0.0` (must equal `package.json`). The workflow refuses overwrite, builds each OS on its own runner (`macos-15-intel` for Intel), smoke-launches, generates **and verifies** `SHA256SUMS.txt`, then publishes once via `gh release create`. Any packaging failure ⇒ no partial Release.
5. Verify every URL:
   `for f in <assets> SHA256SUMS.txt; do curl -sI -L -o /dev/null -w "$f -> %{http_code}\n" "https://github.com/purysho/Scatter/releases/latest/download/$f"; done` — all must be 200.
6. Real-machine install/launch per OS (unsigned: SmartScreen/Gatekeeper first-launch notes in README). Record results in HANDOFF.md / playbook log. CI smoke ≠ native verification.

## Signing
Unsigned in v1.0.0. Never claim signed/notarised. Don't instruct users to disable system security globally.

## Cache
Bump `CACHE` in `public/sw.js` on every release (Playbook mistake #11).
