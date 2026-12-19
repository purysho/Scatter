// Scatter domain engine — UI-free, deterministic, independently validated.
export type Locale = 'en-GB' | 'zh-Hans';
export type Mode = 'guided' | 'standard' | 'challenge';
export interface Token { id: string; surface: string; sourceStart: number; sourceEnd: number; kind: 'word' | 'punctuation' | 'phrase' | 'distractor' }
export interface Sentence { id: string; original: string; tokens: Token[]; acceptedOrders: string[][]; prompt?: string; teacherNote?: string; tags: string[]; sourceLocale: Locale; approved: boolean; distractors?: Token[] }
export interface Lesson { schema: 1; id: string; title: string; level?: string; sentences: Sentence[]; updatedAt: string }
export interface Settings { mode: Mode; seed: string; punctuationPolicy: 'attached' | 'separate'; caseSensitive: boolean; countFirstCheckOnly: boolean; timerSeconds: number | null }
export interface Attempt { sentenceId: string; tokenIds: string[]; checks: number; hintsUsed: number; correct: boolean | null; override?: 'teacher-correct' | 'teacher-incorrect' }

export const LIMITS = { sentenceChars: 500, bankItems: 500, importBytes: 2 * 1024 * 1024, tilesWarn: 30 } as const;

let counter = 0;
export function uid(prefix = 'id'): string { counter += 1; return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`; }
// Stable IDs for a sentence use its index so tests are deterministic where needed.
export function tokenId(sentenceIdx: number, tokenIdx: number): string { return `t${sentenceIdx}-${tokenIdx}`; }

/** Explicit chunk separator: ' | ' defines teacher chunks (required for CJK). */
export function hasExplicitChunks(text: string): boolean { return text.includes('|'); }

/**
 * English/default tokenisation.
 * - Words keep internal apostrophes/hyphens intact (isn't, teacher's, well-known, curly ’).
 * - With punctuationPolicy 'attached' (default) trailing . , ! ? ; : attach to preceding word,
 *   but closing quotes are kept with the word. With 'separate', punctuation runs are own tokens.
 * - Repeated words get distinct IDs.
 * - Returns tokens with source spans; verify by reconstructing.
 */
export function tokenise(original: string, opts: { punctuationPolicy?: 'attached' | 'separate'; sentenceIdx?: number; explicitChunks?: boolean } = {}): Token[] {
  const policy = opts.punctuationPolicy ?? 'attached';
  const idx = opts.sentenceIdx ?? 0;
  const text = original;
  if (hasExplicitChunks(text) || opts.explicitChunks) {
    const parts: string[] = []; const spans: { s: number; e: number }[] = [];
    let pos = 0;
    for (const raw of text.split('|')) {
      const leading = raw.length - raw.trimStart().length;
      const trimmed = raw.trim();
      const start = pos + leading;
      if (trimmed) { parts.push(trimmed); spans.push({ s: start, e: start + trimmed.length }); }
      pos += raw.length + 1;
    }
    return parts.map((surface, i) => ({ id: tokenId(idx, i), surface, sourceStart: spans[i].s, sourceEnd: spans[i].e, kind: 'phrase' as const }));
  }
  // Regex: word = letters/digits incl internal ' ’ - ; punctuation run = . , ! ? … ; : " " ' ' ( )
  const re = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
  type Span = { surface: string; s: number; e: number; word?: boolean };
  const spans: Span[] = [];
  let m: RegExpExecArray | null;
  const wordMatches: { s: number; e: number; surface: string }[] = [];
  while ((m = re.exec(text)) !== null) wordMatches.push({ s: m.index, e: m.index + m[0].length, surface: m[0] });
  if (policy === 'attached') {
    // Each word absorbs following punctuation (and closing quotes) up to next word.
    for (let i = 0; i < wordMatches.length; i++) {
      const w = wordMatches[i];
      const nextStart = i + 1 < wordMatches.length ? wordMatches[i + 1].s : text.length;
      const trailing = text.slice(w.e, nextStart);
      // trailing may contain spaces then punctuation e.g. "driver." -> "." ; "wet, so" -> "," then space
      const punctEnd = w.e + trailing.replace(/\s+$/, '').length;
      // If punctuation separated by space (separate token case like "word , next") keep as part of word too for attached.
      spans.push({ surface: text.slice(w.s, punctEnd), s: w.s, e: punctEnd, word: true });
    }
    // Leading punctuation before first word (opening quote) prepend to first token
    if (spans.length && wordMatches.length) {
      const lead = text.slice(0, wordMatches[0].s);
      if (lead.trim()) { spans[0].surface = lead + spans[0].surface; spans[0].s = 0; }
    }
    // If text has punctuation with no words, fall back
    if (!wordMatches.length) return text.trim() ? [{ id: tokenId(idx, 0), surface: text.trim(), sourceStart: 0, sourceEnd: text.length, kind: 'phrase' }] : [];
  } else {
    // separate: words and punctuation runs are distinct tokens in source order
    const all: { s: number; surface: string; word: boolean }[] = [];
    for (const w of wordMatches) all.push({ s: w.s, surface: w.surface, word: true });
    const punctRe = /[.,!?;:…"'“”‘’()[\]{}—–-]/gu;
    let pm: RegExpExecArray | null;
    while ((pm = punctRe.exec(text)) !== null) {
      // skip apostrophes inside words (already part of word matches): if char inside a word span skip
      if (wordMatches.some(w => pm!.index >= w.s && pm!.index < w.e)) continue;
      // merge consecutive punctuation
      const prev = all[all.length - 1];
      if (prev && !prev.word && prev.s + prev.surface.length === pm.index) prev.surface += pm[0];
      else all.push({ s: pm.index, surface: pm[0], word: false });
    }
    all.sort((a, b) => a.s - b.s);
    for (const a of all) spans.push({ surface: a.surface, s: a.s, e: a.s + a.surface.length, word: a.word });
  }
  return spans.map((sp, i) => ({
    id: tokenId(idx, i), surface: sp.surface, sourceStart: sp.s, sourceEnd: sp.e,
    kind: sp.word ? 'word' as const : 'punctuation' as const
  }));
}

export function reconstruct(sentence: Sentence, orderIds?: string[]): string {
  const byId = new Map(sentence.tokens.map(t => [t.id, t]));
  const ids = orderIds ?? sentence.tokens.map(t => t.id);
  const surfaces = ids.map(id => byId.get(id)?.surface ?? '');
  // Join: punctuation tokens attach without preceding space; phrases/words single space;
  // opening punctuation handled naturally. For attached policy this reproduces original modulo multiple spaces normalised.
  let out = '';
  for (const s of surfaces) {
    if (!out) out = s;
    else if (/^[.,!?;:…%）”’)\]}]/.test(s)) out += s;
    else if (/[“‘(\[{]$/.test(out)) out += s;
    else out += ' ' + s;
  }
  return out;
}
export function normalised(s: string): string { return s.replace(/\s+/g, ' ').trim(); }

/** Build a Sentence from raw text. */
export function buildSentence(original: string, opts: Partial<Sentence> & { punctuationPolicy?: 'attached' | 'separate'; sentenceIdx?: number } = {}): Sentence {
  const tokens = tokenise(original, { punctuationPolicy: opts.punctuationPolicy, sentenceIdx: opts.sentenceIdx });
  return {
    id: opts.id ?? uid('s'), original, tokens,
    acceptedOrders: opts.acceptedOrders ?? [tokens.map(t => t.id)],
    prompt: opts.prompt, teacherNote: opts.teacherNote, tags: opts.tags ?? [],
    sourceLocale: opts.sourceLocale ?? 'en-GB', approved: opts.approved ?? true,
    distractors: opts.distractors
  };
}

/** Merge tokens i..j into one phrase token (teacher segmentation edit). Returns new token list. */
export function mergeTokens(tokens: Token[], i: number, j: number): Token[] {
  if (i < 0 || j >= tokens.length || j <= i) return tokens;
  const merged: Token = { ...tokens[i], surface: tokens.slice(i, j + 1).map(t => t.surface).join(' '), sourceEnd: tokens[j].sourceEnd, kind: 'phrase' };
  return [...tokens.slice(0, i), merged, ...tokens.slice(j + 1)];
}
export function splitToken(tokens: Token[], index: number): Token[] {
  const t = tokens[index]; if (!t) return tokens;
  const parts = t.surface.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return tokens;
  const base = t.id;
  const news = parts.map((p, k) => ({ ...t, id: k === 0 ? base : `${base}b${k}`, surface: p, kind: 'word' as const }));
  return [...tokens.slice(0, index), ...news, ...tokens.slice(index + 1)];
}

/** FNV-1a hash + mulberry32 — documented deterministic PRNG. */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a: number): () => number {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Deterministic shuffle by IDs. Bounded reshuffle (max 50) to avoid returning identity when a nontrivial permutation exists. */
export function seededShuffle<T>(items: T[], seed: string, key?: (x: T) => string): T[] {
  const k = key ?? ((x: T) => String(x));
  const isIdentity = (arr: T[]) => arr.every((v, i) => k(v) === k(items[i]));
  const allIdentical = items.every(v => k(v) === k(items[0]));
  if (items.length < 2 || allIdentical) return [...items];
  let out = [...items];
  for (let attempt = 0; attempt < 50; attempt++) {
    const rand = mulberry32(hashSeed(`${seed}#${attempt}`));
    out = [...items];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    if (!isIdentity(out)) break;
  }
  return out;
}
export function isTrivialShufflePossible(tokens: Token[]): boolean {
  if (tokens.length < 2) return true;
  const surfaces = new Set(tokens.map(t => t.surface));
  return surfaces.size < 2;
}

/** Independent validator — re-checks everything the generator/UI claim. */
export interface ValidationResult { ok: boolean; errors: string[] }
export function validateExercise(sentence: Sentence): ValidationResult {
  const errors: string[] = [];
  if (!sentence.original.trim()) errors.push('Sentence is blank.');
  if (sentence.original.length > LIMITS.sentenceChars) errors.push(`Sentence exceeds ${LIMITS.sentenceChars} characters.`);
  if (!sentence.tokens.length) errors.push('No tokens.');
  const ids = sentence.tokens.map(t => t.id);
  if (new Set(ids).size !== ids.length) errors.push('Duplicate token IDs.');
  const idSet = new Set(ids);
  if (!sentence.acceptedOrders.length) errors.push('No accepted order.');
  for (const order of sentence.acceptedOrders) {
    if (order.length !== ids.length) { errors.push('Accepted order length does not match token count.'); continue; }
    if (new Set(order).size !== order.length) errors.push('Accepted order has duplicate IDs.');
    if (!order.every(id => idSet.has(id))) errors.push('Accepted order contains unknown token ID.');
  }
  if (sentence.distractors) {
    for (const d of sentence.distractors) if (idSet.has(d.id)) errors.push('Distractor ID collides with required token.');
    for (const order of sentence.acceptedOrders) for (const d of sentence.distractors!) if (order.includes(d.id)) errors.push('Distractor appears in accepted order.');
  }
  // Round-trip: accepted order must reconstruct (normalised whitespace) the original, unless explicit chunks with ' | '.
  const srcNorm = normalised(sentence.original.replace(/\s*\|\s*/g, ' '));
  const rec = normalised(reconstruct(sentence));
  // For explicit chunks punctuation already inside chunk surfaces; comparison above handles separators.
  if (rec !== srcNorm) errors.push(`Round-trip mismatch: reconstructed "${rec}" vs source "${srcNorm}".`);
  return { ok: errors.length === 0, errors };
}
export function validateSession(lesson: Lesson, attempts: Attempt[]): ValidationResult {
  const errors: string[] = [];
  const known = new Set(lesson.sentences.map(s => s.id));
  for (const a of attempts) {
    if (!known.has(a.sentenceId)) errors.push(`Attempt references unknown sentence ${a.sentenceId}.`);
    const s = lesson.sentences.find(x => x.id === a.sentenceId);
    if (s) {
      const tokenIds = new Set(s.tokens.map(t => t.id));
      for (const id of a.tokenIds) if (!tokenIds.has(id)) errors.push(`Attempt uses unknown token ${id}.`);
      if (a.correct === true && !isAccepted(s, a.tokenIds) && a.override !== 'teacher-correct') errors.push('Attempt marked correct but order is not an accepted order.');
    }
  }
  for (const s of lesson.sentences) { const v = validateExercise(s); errors.push(...v.errors.map(e => `${s.id}: ${e}`)); }
  return { ok: errors.length === 0, errors };
}

export function isAccepted(sentence: Sentence, orderIds: string[], opts: { caseSensitive?: boolean } = {}): boolean {
  // Primary: exact ID sequence match against any accepted order.
  for (const acc of sentence.acceptedOrders) {
    if (acc.length === orderIds.length && acc.every((v, i) => v === orderIds[i])) return true;
  }
  // Case-insensitive tolerance only if explicitly enabled: compare surfaces casefolded against accepted surface sequence.
  if (opts.caseSensitive === false) {
    const byId = new Map(sentence.tokens.map(t => [t.id, t]));
    const got = orderIds.map(id => (byId.get(id)?.surface ?? '').toLowerCase());
    for (const acc of sentence.acceptedOrders) {
      const want = acc.map(id => (byId.get(id)?.surface ?? '').toLowerCase());
      if (want.length === got.length && want.every((v, i) => v === got[i])) return true;
    }
  }
  return false;
}
export function addAlternativeOrder(sentence: Sentence, orderIds: string[]): Sentence {
  const ids = new Set(sentence.tokens.map(t => t.id));
  if (orderIds.length !== sentence.tokens.length || !orderIds.every(id => ids.has(id)) || new Set(orderIds).size !== orderIds.length)
    throw new Error('Alternative order must be a permutation of all required token IDs.');
  return { ...sentence, acceptedOrders: [...sentence.acceptedOrders, orderIds] };
}
/** Structural ambiguity heuristic flags (not a grammar oracle). */
export function ambiguityFlags(sentence: Sentence): string[] {
  const flags: string[] = [];
  const surfaces = sentence.tokens.map(t => t.surface.toLowerCase());
  const dup = surfaces.filter((s, i) => surfaces.indexOf(s) !== i);
  if (dup.length) flags.push(`Repeated word(s): ${[...new Set(dup)].join(', ')} — tiles use distinct IDs; check in preview.`);
  if (surfaces.includes('also') || surfaces.includes('just') || surfaces.includes('only')) flags.push('Adverb placement can vary — teacher: consider adding an accepted alternative order if appropriate.');
  if (sentence.tokens.length >= 12) flags.push('Long sentence — consider phrase chunks.');
  return flags;
}

/** CSV helpers with injection guard. */
export function csvEscape(v: string): string {
  let s = String(v);
  if (/^[=+\-@|%]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let inQ = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) { if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c; }
    else if (c === '"') inQ = true;
    else if (c === ',' || c === '\t') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
export function importSentences(text: string, opts: { punctuationPolicy?: 'attached' | 'separate' } = {}): { lines: string[]; errors: string[] } {
  const errors: string[] = [];
  if (new Blob([text]).size > LIMITS.importBytes) { errors.push('Import exceeds 2 MB limit.'); return { lines: [], errors }; }
  const isCsv = /\.(csv|tsv)$/i.test('x.csv') && /[,;\t]/.test(text.split('\n')[0] ?? '');
  let lines: string[];
  if (/["\t]/.test(text) || text.includes(',')) {
    // Treat as CSV only if first non-empty line contains a comma/tab outside quotes heuristics; else plain lines.
    const first = text.split('\n').find(l => l.trim()) ?? '';
    if (first.includes(',') || first.includes('\t')) {
      const rows = parseCsv(text);
      lines = rows.map(r => (r[0] ?? '').trim()).filter(Boolean);
      // If header looks like "sentence,title" skip
      if (lines[0]?.toLowerCase() === 'sentence') lines.shift();
    } else lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } else lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  lines = lines.slice(0, LIMITS.bankItems);
  if (lines.length > LIMITS.bankItems) errors.push('Bank limit reached.');
  lines.forEach((l, i) => { if (l.length > LIMITS.sentenceChars) errors.push(`Line ${i + 1} exceeds ${LIMITS.sentenceChars} characters.`); });
  void isCsv; void opts;
  return { lines, errors };
}
export function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, '-').slice(0, 80) || 'scatter-export';
}

// ---------- Sample packs (original sentences authored for Scatter) ----------
export function samplePacks(): { title: string; level: string; sentences: string[]; promptZh?: string }[] {
  return [
    { title: 'Emergency helpers', level: 'A1–A2', sentences: [
      'The firefighter was helping the driver.',
      'The paramedic was checking the patient.',
      'The police officer was talking to the driver.',
      'The ambulance was waiting near the school.',
      'The firefighters were working together.'
    ]},
    { title: 'Family & friends', level: 'A1', sentences: [
      'He is my uncle.',
      'She is my aunt.',
      'We are happy together.',
      'Is he your grandpa?',
      'My cousin has a big family.',
      'You have a big family.'
    ]},
    { title: 'Connectors & explanations', level: 'A2/B1', sentences: [
      'I stayed inside because it was raining.',
      'The road was wet, so we walked carefully.',
      'I wanted to play, but I had homework.',
      'She looked for her bag and found it.'
    ]},
    { title: '中文分句练习 Chinese chunks', level: 'A1–A2', promptZh: '教师自编词块（用 | 分隔） · Teacher-defined chunks', sentences: [
      '我 | 昨天 | 去了 | 公园 | 。',
      '她 | 是 | 我的 | 老师 | 。',
      '我们 | 一起 | 学习 | 汉语 | 。'
    ]}
  ];
}
export function buildSampleLesson(packIdx = 0): Lesson {
  const pack = samplePacks()[packIdx] ?? samplePacks()[0];
  const sentences = pack.sentences.map((text, i) => {
    const s = buildSentence(text, { sentenceIdx: i, sourceLocale: /[\u4e00-\u9fff]/.test(text) ? 'zh-Hans' : 'en-GB', tags: [pack.title.toLowerCase()] });
    return { ...s, id: `sample-p${packIdx}-s${i}` };
  });
  return { schema: 1, id: `lesson-sample-${packIdx}`, title: pack.title, level: pack.level, sentences, updatedAt: new Date().toISOString() };
}
export function emptyLesson(title = 'My lesson'): Lesson {
  return { schema: 1, id: uid('lesson'), title, level: undefined, sentences: [], updatedAt: new Date().toISOString() };
}
export const ARTIFACTS = [
  'Scatter-Windows-x64-Setup.exe',
  'Scatter-macOS-arm64.dmg',
  'Scatter-macOS-x64.dmg',
  'Scatter-Linux-x64.AppImage',
  'Scatter-Linux-x64.deb',
  'SHA256SUMS.txt'
] as const;
export const RELEASE_BASE = 'https://github.com/purysho/Scatter/releases/latest/download/';
