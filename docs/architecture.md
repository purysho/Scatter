# Scatter architecture

## Layers
- `src/domain/engine.ts` — UI-free domain: tokenisation, deterministic shuffle, independent validators, CSV/import guards, sample packs, artifact contract. No React imports; unit-tested with Vitest.
- `src/components` (in `src/main.tsx` today) — views: lesson bank, authoring + segmentation preview, board, projector, summary, settings, downloads.
- `src/storage/store.ts` — versioned localStorage (`scatter.v1.*`); lessons are plain JSON, unencrypted. (Playbook/spec mention IndexedDB as an option; v1 ships documented localStorage with JSON backup/erase — see privacy.md.)
- `src/export/files.ts` — CSV/JSON/worksheet/PNG export, all client-side.
- `src/i18n/strings.ts` — en-GB / zh-Hans UI strings. Teacher content is never translated.
- `electron/` — thin sandboxed shell: `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, no navigation/popups/permissions, no service worker in Electron (separate `./` base).

## Token model
`Token { id, surface, sourceStart, sourceEnd, kind }`; `Sentence { id, original, tokens, acceptedOrders: string[][], prompt?, teacherNote?, tags, sourceLocale, approved, distractors? }`; `Lesson { schema:1, id, title, level?, sentences, updatedAt }`.

Invariants enforced by `validateExercise`/`validateSession` (independent of the generator/UI):
1. Round-trip: accepted order reconstructs the approved source (whitespace-normalised; explicit `|` separators removed). Lossy tokenisation blocks play.
2. IDs unique — repeated words ("the…the…", "that that") have distinct IDs; answers are ID sequences, never string matches alone.
3. Every accepted order is a permutation of all required IDs; distractors (Challenge, teacher-supplied only) never appear in a correct answer.
4. Session validator re-checks known sentence/token IDs and that "correct" only occurs for accepted orders (or an explicit teacher override).

## Tokenisation
English default: word regex keeps internal apostrophes/hyphens (`isn't`, `teacher's`, `well-known`, curly `’`). **Attached** policy (default): trailing punctuation attaches to the preceding word (`driver.`). **Separate** policy: punctuation runs are own tiles. CJK / no-space languages: teacher-defined chunks via `|` (e.g. `我 | 昨天 | 去了 | 公园 | 。`) — never pretended whitespace tokenisation. Teacher can merge/split tokens in the preview; edits re-derive acceptedOrders and are re-validated.

## Deterministic shuffle
FNV-1a hash of the seed string → mulberry32 PRNG (`hashSeed`/`mulberry32` in engine, documented). Fisher–Yates over token **IDs** (stable regardless of duplicate surfaces), bounded reshuffle (≤50 attempts) to avoid returning identity when a nontrivial permutation exists. Same seed + input ⇒ same tray, across rerenders/reloads. Replay uses a new seed only on teacher request. Single-token / all-identical exercises are flagged "not suitable for scrambling".

## Ambiguity
The app checks literal ID-sequence equality against teacher-approved `acceptedOrders` (plus explicit case-insensitive tolerance when enabled). It does **not** claim grammatical correctness for unseen permutations. `ambiguityFlags` surfaces structural warnings (repeated words, adverbs like "also", long sentences) for teacher inspection; teachers may add validated alternative orders.

## Session snapshots & undo
Launching freezes a deep copy of the lesson (`frozenLesson`); editing the bank during a live session cannot mutate prompts. Undo/redo stacks keep ≥20 `SessionState` snapshots (tiles, checks, hints, correctness, override).

## Limits
500 chars/sentence, 500 items/bank, 2 MB import, tiles warning >30. Import is plain text only; CSV export escapes formula-leading cells (`= + - @`); labels are text-rendered (React escaping), filenames sanitised.
