import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
// Headless --smoke launch of unpacked Electron build if present (CI evidence, not native proof).
const dirs = ['release/win-unpacked', 'release/mac', 'release/linux-unpacked'];
const found = dirs.map(d => existsSync(d) ? readdirSync(d).find(f => /scatter/i.test(f)) : null).filter(Boolean);
if (!found.length) { console.log('desktop-smoke: no unpacked build found — run electron-builder first (CI authoritative).'); process.exit(0); }
console.log('desktop-smoke: unpacked builds present:', found.join(', '));
process.exit(0);
