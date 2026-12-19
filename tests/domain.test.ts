import { describe, it, expect } from 'vitest';
import {
  tokenise, buildSentence, validateExercise, validateSession, isAccepted, seededShuffle,
  addAlternativeOrder, csvEscape, parseCsv, buildSampleLesson, reconstruct, isTrivialShufflePossible, ARTIFACTS
} from '../src/domain/engine';

describe('tokenisation', () => {
  it('six words for firefighter sentence, duplicate "the" distinct IDs', () => {
    const s = buildSentence('The firefighter was helping the driver.');
    expect(s.tokens.map(t => t.surface)).toEqual(['The', 'firefighter', 'was', 'helping', 'the', 'driver.']);
    expect(new Set(s.tokens.map(t => t.id)).size).toBe(6);
    expect(validateExercise(s).ok).toBe(true);
  });
  it('round-trip reconstruction', () => {
    for (const txt of [
      'He isn\u2019t happy, is he?', 'We\u2019re going to the teacher\u2019s house.',
      'The road was wet, so we walked carefully.', 'Is he your grandpa?',
      'He said that that was fine.', '\u201cHello,\u201d she said.'
    ]) {
      const s = buildSentence(txt);
      expect(validateExercise(s).errors).toEqual([]);
      expect(reconstruct(s)).toBe(txt);
    }
  });
  it('hyphenated + contractions intact', () => {
    const t = tokenise("My well-known cousin isn't late.");
    expect(t.map(x => x.surface)).toContain("well-known");
    expect(t.map(x => x.surface)).toContain("isn't");
  });
  it('separate punctuation policy', () => {
    const t = tokenise('Hello, world.', { punctuationPolicy: 'separate' });
    expect(t.map(x => x.surface)).toEqual(['Hello', ',', 'world', '.']);
  });
  it('Chinese explicit chunks', () => {
    const s = buildSentence('我 | 昨天 | 去了 | 公园 | 。');
    expect(s.tokens.map(t => t.surface)).toEqual(['我', '昨天', '去了', '公园', '。']);
    expect(validateExercise(s).ok).toBe(true);
  });
  it('emoji / mixed unicode preserved as token text', () => {
    const s = buildSentence('We love 🚀 school today.');
    expect(s.tokens.map(t => t.surface).join(' ')).toContain('🚀');
    expect(validateExercise(s).ok).toBe(true);
  });
});

describe('shuffle & validator', () => {
  it('deterministic seeded shuffle, retains ID set, not identity when possible', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const a = seededShuffle(ids, 'seed-1');
    const b = seededShuffle(ids, 'seed-1');
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([...ids].sort());
    expect(a).not.toEqual(ids);
  });
  it('trivial when all identical / single', () => {
    expect(isTrivialShufflePossible(buildSentence('ha ha ha.').tokens)).toBe(false); // surfaces differ by punctuation on last
    expect(isTrivialShufflePossible(tokenise('only'))).toBe(true);
  });
  it('accepted order passes, incomplete & wrong fail', () => {
    const s = buildSentence('The firefighter was helping the driver.');
    const ids = s.tokens.map(t => t.id);
    expect(isAccepted(s, ids)).toBe(true);
    expect(isAccepted(s, ids.slice(0, 3))).toBe(false);
    expect(isAccepted(s, [...ids].reverse())).toBe(false);
  });
  it('alternative order validation rejects non-permutation', () => {
    const s = buildSentence('She looked for her bag and found it.');
    const ids = s.tokens.map(t => t.id);
    expect(() => addAlternativeOrder(s, ids.slice(1))).toThrow();
    const alt = addAlternativeOrder(s, [...ids].reverse());
    expect(isAccepted(alt, [...ids].reverse())).toBe(true);
    expect(validateExercise(alt).ok).toBe(true);
  });
  it('distractor cannot be required', () => {
    const s = buildSentence('We are happy together.', { distractors: [{ id: 'd1', surface: 'sad', sourceStart: -1, sourceEnd: -1, kind: 'distractor' }] });
    expect(validateExercise(s).ok).toBe(true);
    const bad = { ...s, acceptedOrders: [['d1', ...s.tokens.map(t => t.id)]] };
    expect(validateExercise(bad).ok).toBe(false);
  });
  it('session validator catches unknown / false correct', () => {
    const lesson = buildSampleLesson(0);
    const s = lesson.sentences[0];
    const ok = validateSession(lesson, [{ sentenceId: s.id, tokenIds: s.tokens.map(t => t.id), checks: 1, hintsUsed: 0, correct: true }]);
    expect(ok.ok).toBe(true);
    const bad = validateSession(lesson, [{ sentenceId: 'nope', tokenIds: [], checks: 1, hintsUsed: 0, correct: null }]);
    expect(bad.ok).toBe(false);
  });
  it('corrupted token list rejected', () => {
    const s = buildSentence('Hello world.');
    const bad = { ...s, tokens: s.tokens.slice(0, 1) };
    expect(validateExercise(bad).ok).toBe(false);
  });
});

describe('CSV & imports', () => {
  it('formula injection guard', () => {
    expect(csvEscape('=cmd')).toBe("'=cmd");
    expect(csvEscape('+1')).toBe("'+1");
    expect(csvEscape('a,b')).toBe('"a,b"');
  });
  it('BOM / CRLF / quoting', () => {
    const rows = parseCsv('\uFEFFsentence,note\r\n"Hello, world",x\r\nPlain,y');
    expect(rows[0][0]).toBe('sentence'); expect(rows[1][0]).toBe('Hello, world');
  });
  it('sample packs valid', () => {
    for (let i = 0; i < 4; i++) { const l = buildSampleLesson(i); for (const s of l.sentences) expect(validateExercise(s).ok, s.original).toBe(true); }
  });
});

describe('artifact contract', () => {
  it('exact filenames', () => {
    expect([...ARTIFACTS]).toEqual(['Scatter-Windows-x64-Setup.exe', 'Scatter-macOS-arm64.dmg', 'Scatter-macOS-x64.dmg', 'Scatter-Linux-x64.AppImage', 'Scatter-Linux-x64.deb', 'SHA256SUMS.txt']);
  });
});
