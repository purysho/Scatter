#!/usr/bin/env python3
"""Build Scatter-source.zip by allowlist and assert archive integrity/contents (Playbook §9)."""
import os, zipfile, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOW_DIRS = ['.github', 'docs', 'electron', 'marketing', 'public', 'scripts', 'src', 'tests']
ALLOW_FILES = ['.gitignore', 'CHANGELOG.md', 'CONTRIBUTING.md', 'HANDOFF.md', 'LICENSE', 'README.md',
               'SECURITY.md', 'electron-builder.yml', 'index.html', 'package.json', 'package-lock.json',
               'playwright.config.ts', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts']
out = os.path.join(ROOT, 'Scatter-source.zip')
if os.path.exists(out): os.remove(out)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d in ALLOW_DIRS:
        for base, dirs, files in os.walk(os.path.join(ROOT, d)):
            dirs[:] = [x for x in dirs if x not in ('node_modules', 'dist', 'release', 'test-results', 'playwright-report')]
            for f in files:
                if f.endswith('.zip') or f.endswith('.log'): continue
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, ROOT))
    for f in ALLOW_FILES:
        p = os.path.join(ROOT, f)
        if os.path.exists(p): z.write(p, f)
# Assert on the archive itself
z = zipfile.ZipFile(out); names = z.namelist()
assert z.testzip() is None, 'corrupt zip'
for banned in ('node_modules/', 'dist/', 'release/', 'test-results/', 'playwright-report/', 'wrangler.jsonc', 'freecode.jsonc'):
    assert not any(banned in n for n in names), f'forbidden {banned}'
must = ['package.json', 'package-lock.json', 'README.md', 'HANDOFF.md', 'LICENSE', 'tsconfig.json',
        'playwright.config.ts', 'scripts/serve-dist.mjs', 'docs/SHIPPING-PLAYBOOK.md',
        '.github/workflows/ci.yml', '.github/workflows/pages.yml', '.github/workflows/desktop-release.yml',
        'electron-builder.yml', 'src/main.tsx', 'tests/e2e.spec.ts', 'tests/domain.test.ts']
missing = [m for m in must if m not in names]
assert not missing, f'missing required source: {missing}'
assert not [n for n in names if n.endswith('.zip')], 'nested archive'
print(f'Source ZIP: integrity OK; no forbidden content; required files present ({len(names)} files)')
print('ZIP:', out)
