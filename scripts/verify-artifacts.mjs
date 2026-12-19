import { readFileSync, existsSync } from 'node:fs';
const artifacts = ['Scatter-Windows-x64-Setup.exe','Scatter-macOS-arm64.dmg','Scatter-macOS-x64.dmg','Scatter-Linux-x64.AppImage','Scatter-Linux-x64.deb','SHA256SUMS.txt'];
const must = [...artifacts];
const files = ['.github/workflows/desktop-release.yml','electron-builder.yml','README.md','docs/release.md','src/domain/engine.ts','tests/domain.test.ts'];
let ok = true;
for (const f of files) { if (!existsSync(f)) { console.error('missing', f); ok = false; continue; } const t = readFileSync(f, 'utf8'); for (const a of must) if (!t.includes(a)) { console.error(`${f} missing artifact ${a}`); ok = false; } }
console.log(ok ? 'Artifact contract OK: all names present in builder, workflow, README, release doc, engine and tests.' : 'Artifact contract FAILED');
process.exit(ok ? 0 : 1);
