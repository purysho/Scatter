import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ARTIFACTS, RELEASE_BASE, addAlternativeOrder, ambiguityFlags, buildSampleLesson, buildSentence,
  csvEscape, emptyLesson, importSentences, isAccepted, isTrivialShufflePossible, mergeTokens,
  reconstruct, samplePacks, seededShuffle, splitToken, uid, validateExercise, LIMITS,
  type Lesson, type Locale, type Mode, type Sentence, type Settings
} from './domain/engine';
import { t, type StrKey } from './i18n/strings';
import { eraseAll, loadLessons, loadLocale, saveLessons, saveLocale } from './storage/store';
import { downloadText, lessonToCsv, lessonToJson, openWorksheet, parseLessonJson, exportClassroomPng } from './export/files';
import './styles.css';

type S = (k: StrKey) => string;

interface SessionState {
  lessonId: string; sentenceIdx: number; tray: string[]; lane: string[];
  checks: number; hints: number; correct: boolean | null; showAnswer: boolean;
  seed: string; elapsed: number; firstCheckCorrect: boolean | null; override?: string;
  lockedFirst: boolean; numberSlots: boolean;
}
interface AttemptRec { sentenceId: string; checks: number; hints: number; correct: boolean | null; firstCheckCorrect: boolean | null; override?: string }

function shuffleFor(sentence: Sentence, settings: Settings, seed: string, mode: Mode): string[] {
  let ids = sentence.tokens.map(tk => tk.id);
  if (mode === 'challenge' && sentence.distractors?.length) ids = [...ids, ...sentence.distractors.map(d => d.id)];
  return seededShuffle(ids, seed, id => {
    const t = sentence.tokens.find(x => x.id === id) ?? sentence.distractors?.find(x => x.id === id);
    return t ? `${id}:${t.surface}` : id;
  });
}

function App() {
  const [locale, setLocale] = useState<Locale>(() => loadLocale());
  const s = useCallback((k: StrKey) => t(locale, k), [locale]);
  const [lessons, setLessons] = useState<Lesson[]>(() => { const l = loadLessons(); return l.length ? l : [buildSampleLesson(0), buildSampleLesson(1), buildSampleLesson(2)]; });
  const [activeId, setActiveId] = useState<string>('');
  const [settings, setSettings] = useState<Settings>({ mode: 'standard', seed: 'class-1', punctuationPolicy: 'attached', caseSensitive: true, countFirstCheckOnly: true, timerSeconds: 0 });
  const [newText, setNewText] = useState('The firefighter was helping the driver.');
  const [segSentenceId, setSegSentenceId] = useState<string>('');
  const [archived, setArchived] = useState<string[]>([]);
  const [projector, setProjector] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);
  const [attempts, setAttempts] = useState<AttemptRec[]>([]);
  const [session, setSession] = useState<SessionState | null>(null);
  const [undoStack, setUndoStack] = useState<SessionState[]>([]);
  const [redoStack, setRedoStack] = useState<SessionState[]>([]);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [distractorText, setDistractorText] = useState('');
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedLive, setElapsedLive] = useState(0);
  const dragId = useRef<string | null>(null);
  const lastTick = useRef<number>(0);

  useEffect(() => { saveLessons(lessons); }, [lessons]);
  useEffect(() => { localStorage.setItem('scatter.locale', locale); saveLocale(locale); document.documentElement.lang = locale; }, [locale]);
  useEffect(() => { if (lessons[0] && !activeId) setActiveId(lessons[0].id); }, [lessons, activeId]);
  useEffect(() => {
    if (!timerRunning || !settings.timerSeconds) return;
    lastTick.current = Date.now();
    const iv = setInterval(() => { const now = Date.now(); setElapsedLive(e => e + (now - lastTick.current) / 1000); lastTick.current = now; }, 500);
    return () => { clearInterval(iv); setTimerRunning(false); };
  }, [timerRunning, settings.timerSeconds]);

  const lesson = lessons.find(l => l.id === activeId) ?? lessons[0];
  const currentSentence: Sentence | undefined = lesson?.sentences[session?.sentenceIdx ?? 0];
  // Frozen snapshot for live session: deep copy at launch so bank edits never mutate it.
  const [frozenLesson, setFrozenLesson] = useState<Lesson | null>(null);
  const liveLesson = frozenLesson ?? lesson;
  const liveSentence = liveLesson?.sentences[session?.sentenceIdx ?? 0];

  const updateLesson = (fn: (l: Lesson) => Lesson) => setLessons(prev => prev.map(l => l.id === lesson.id ? { ...fn(l), updatedAt: new Date().toISOString() } : l));

  const startSession = useCallback((lsn: Lesson, seedOverride?: string) => {
    const frozen: Lesson = JSON.parse(JSON.stringify(lsn));
    const first = frozen.sentences.find(x => validateExercise(x).ok);
    if (!first) { setErrMsg('No playable sentence — check the tile preview / round-trip validation.'); return; }
    setFrozenLesson(frozen);
    const idx = frozen.sentences.indexOf(first);
    const seed = seedOverride ?? settings.seed;
    const tray = shuffleFor(first, settings, seed, settings.mode);
    setSession({ lessonId: frozen.id, sentenceIdx: idx, tray, lane: [], checks: 0, hints: 0, correct: null, showAnswer: false, seed, elapsed: 0, firstCheckCorrect: null, lockedFirst: settings.mode === 'guided', numberSlots: false });
    setAttempts([]); setSessionDone(false); setUndoStack([]); setRedoStack([]); setMsg('');
    setElapsedLive(0); setTimerRunning(false);
    if (settings.mode === 'guided') { /* locked handled in UI */ }
  }, [settings]);

  const pushUndo = () => { if (session) { setUndoStack(u => [...u.slice(-19), JSON.parse(JSON.stringify(session))]); setRedoStack([]); } };
  const mutate = (next: SessionState) => { pushUndo(); setSession(next); };

  // Locked first tile in Guided: pre-place first accepted token and exclude from tray.
  useEffect(() => {
    if (!session || !liveSentence || session.lane.length || !session.lockedFirst) return;
    const firstId = liveSentence.acceptedOrders[0][0];
    setSession(prev => prev ? { ...prev, lane: [firstId], tray: prev.tray.filter(id => id !== firstId) } : prev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.sentenceIdx]);

  const placeTile = (id: string) => {
    if (!session || !liveSentence) return;
    if (session.lockedFirst && session.lane[0] === id && session.lane.length === 1 && session.checks === 0) return;
    mutate({ ...session, tray: session.tray.filter(x => x !== id), lane: [...session.lane, id] });
  };
  const removeTile = (id: string, atIdx: number) => {
    if (!session) return;
    if (session.lockedFirst && atIdx === 0) return;
    mutate({ ...session, lane: session.lane.filter((_, i) => i !== atIdx), tray: [...session.tray, id] });
  };
  const moveInLane = (atIdx: number, dir: -1 | 1) => {
    if (!session) return;
    const to = atIdx + dir; if (to < 0 || to >= session.lane.length) return;
    if (session.lockedFirst && (atIdx === 0 || to === 0)) return;
    const lane = [...session.lane]; [lane[atIdx], lane[to]] = [lane[to], lane[atIdx]];
    mutate({ ...session, lane });
  };
  const doUndo = () => { const prev = undoStack[undoStack.length - 1]; if (!prev || !session) return; setRedoStack(r => [...r, session]); setUndoStack(u => u.slice(0, -1)); setSession(prev); };
  const doRedo = () => { const nxt = redoStack[redoStack.length - 1]; if (!nxt || !session) return; setUndoStack(u => [...u, session]); setRedoStack(r => r.slice(0, -1)); setSession(nxt); };

  const doCheck = () => {
    if (!session || !liveSentence) return;
    const required = liveSentence.tokens.map(tk => tk.id);
    const laneRequired = session.lane.filter(id => required.includes(id));
    if (laneRequired.length < required.length) { setMsg(s('incomplete')); return; }
    const ok = isAccepted(liveSentence, laneRequired, { caseSensitive: settings.caseSensitive });
    const checks = session.checks + 1;
    const first = session.firstCheckCorrect === null ? ok : session.firstCheckCorrect;
    mutate({ ...session, checks, correct: ok, firstCheckCorrect: first });
    setMsg(ok ? s('wellDone') : s('notQuite'));
    setAttempts(prev => {
      const rec: AttemptRec = { sentenceId: liveSentence.id, checks, hints: session.hints, correct: ok, firstCheckCorrect: first };
      const ex = prev.find(a => a.sentenceId === rec.sentenceId);
      return ex ? prev.map(a => a.sentenceId === rec.sentenceId ? rec : a) : [...prev, rec];
    });
  };
  const doHint = () => {
    if (!session || !liveSentence) return;
    mutate({ ...session, hints: session.hints + 1, showAnswer: session.showAnswer });
    setMsg(liveSentence.prompt ?? liveSentence.teacherNote ? (liveSentence.prompt ?? '') : (locale === 'zh-Hans' ? '想一想：主语在前，动词在后。' : 'Think: who…? doing what…?'));
  };
  const nextSentence = () => {
    if (!session || !liveLesson) return;
    const cur = liveLesson.sentences[session.sentenceIdx];
    let idx = session.sentenceIdx + 1;
    while (idx < liveLesson.sentences.length && !validateExercise(liveLesson.sentences[idx]).ok) idx++;
    if (idx >= liveLesson.sentences.length) { setSessionDone(true); return; }
    const nx = liveLesson.sentences[idx];
    const tray = shuffleFor(nx, settings, session.seed, settings.mode);
    setClearedHint();
    setSession({ ...session, sentenceIdx: idx, tray, lane: [], checks: 0, hints: 0, correct: null, showAnswer: false, firstCheckCorrect: null, lockedFirst: settings.mode === 'guided', numberSlots: false, override: undefined });
    void cur; setMsg(''); setUndoStack([]); setRedoStack([]);
  };
  const setClearedHint = () => setMsg('');
  const replayNewSeed = () => {
    if (!session || !liveLesson) return;
    const seed = `${settings.seed}-${Math.floor(Math.random() * 1e6)}`;
    startSession(liveLesson, seed);
  };
  const overrideMark = (v: 'teacher-correct' | 'teacher-incorrect') => {
    if (!session || !liveSentence) return;
    mutate({ ...session, correct: v === 'teacher-correct', override: v });
    setAttempts(prev => prev.map(a => a.sentenceId === liveSentence.id ? { ...a, correct: v === 'teacher-correct', override: v } : a));
    setMsg(`${s('teacherOverride')}: ${v === 'teacher-correct' ? s('correct') : s('incorrect')}`);
  };

  const addSentences = (text: string) => {
    const { lines, errors } = importSentences(text);
    if (errors.length) setErrMsg(errors.join(' '));
    if (!lines.length || !lesson) return;
    const startIdx = lesson.sentences.length;
    const news = lines.map((line, i) => buildSentence(line, { sentenceIdx: startIdx + i, punctuationPolicy: settings.punctuationPolicy }));
    updateLesson(l => ({ ...l, sentences: [...l.sentences, ...news].slice(0, LIMITS.bankItems) }));
    setSegSentenceId(news[0].id); setNewText('');
  };

  const onImportFile = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    if (f.name.toLowerCase().endsWith('.json')) { try { const l = parseLessonJson(text); setLessons(p => [...p, l]); setActiveId(l.id); } catch (e) { setErrMsg(String(e)); } return; }
    addSentences(text);
  };

  const segSentence = lesson?.sentences.find(x => x.id === segSentenceId) ?? lesson?.sentences[0];
  const segValidation = segSentence ? validateExercise(segSentence) : null;
  const flags = segSentence ? ambiguityFlags(segSentence) : [];
  const trivial = segSentence ? isTrivialShufflePossible(segSentence.tokens) : true;

  const surfaceOf = (sent: Sentence, id: string) => sent.tokens.find(x => x.id === id)?.surface ?? sent.distractors?.find(x => x.id === id)?.surface ?? id;
  const byIdAll = (sent: Sentence) => new Map([...sent.tokens, ...(sent.distractors ?? [])].map(x => [x.id, x]));

  const summary = useMemo(() => ({
    tried: attempts.length,
    first: attempts.filter(a => a.firstCheckCorrect).length,
    retries: attempts.reduce((n, a) => n + Math.max(0, a.checks - 1), 0),
    hints: attempts.reduce((n, a) => n + a.hints, 0)
  }), [attempts]);

  const onPng = async () => {
    if (!liveSentence || !session) return;
    const blob = await exportClassroomPng(liveLesson.title, liveSentence.prompt ?? '', session.lane.map(id => surfaceOf(liveSentence, id)), session.tray.map(id => surfaceOf(liveSentence, id)));
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'scatter-classroom.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const onPrint = () => { if (!lesson) return; const shuffled: Record<string, string[]> = {}; lesson.sentences.forEach(sn => shuffled[sn.id] = shuffleFor(sn, settings, settings.seed, settings.mode)); openWorksheet(lesson, shuffled, lesson.sentences); };

  const downloadButtons = (compact = false) => (
    <div className="downloads" aria-label={s('downloadTitle')}>
      <h2>{s('downloadTitle')}</h2>
      <p className="small">{s('pending')}</p>
      <a className="dl-win" href={`${RELEASE_BASE}Scatter-Windows-x64-Setup.exe`}>Download for Windows (.exe)</a>
      <a className="dl-mac" href={`${RELEASE_BASE}Scatter-macOS-arm64.dmg`}>Download for macOS — Apple Silicon (.dmg)</a>
      <a className="dl-mac" href={`${RELEASE_BASE}Scatter-macOS-x64.dmg`}>Download for macOS — Intel (.dmg)</a>
      <a className="dl-app" href={`${RELEASE_BASE}Scatter-Linux-x64.AppImage`}>Download for Linux — AppImage</a>
      <a className="dl-deb" href={`${RELEASE_BASE}Scatter-Linux-x64.deb`}>Download for Linux — Debian / Ubuntu (.deb)</a>
      <p className="small">Checksums: <a href={`${RELEASE_BASE}SHA256SUMS.txt`}>SHA256SUMS.txt</a>{!compact ? ` · ${ARTIFACTS.join(' · ')}` : ''}</p>
    </div>
  );

  const tileButton = (sent: Sentence, id: string, opts: { placed?: boolean; locked?: boolean; laneIdx?: number } = {}) => {
    const surf = surfaceOf(sent, id);
    const sel = false;
    return (
      <button key={id} type="button" className={`tile ${opts.placed ? 'placed' : 'tray'} ${opts.locked ? 'locked' : ''} ${sel ? 'selected' : ''}`}
        draggable={!opts.locked}
        onDragStart={() => { dragId.current = id; }}
        onClick={() => opts.placed ? removeTile(id, opts.laneIdx ?? -1) : placeTile(id)}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft' && opts.placed) moveInLane(opts.laneIdx ?? 0, -1);
          if (e.key === 'ArrowRight' && opts.placed) moveInLane(opts.laneIdx ?? 0, 1);
          if (e.key === 'Escape') (e.currentTarget as HTMLElement).blur();
        }}
        aria-label={opts.locked ? `${surf} (${s('locked')})` : surf}
      >
        {session?.numberSlots && opts.placed ? <span className="slotnum">{(opts.laneIdx ?? 0) + 1}</span> : null}{surf}
      </button>
    );
  };

  const board = (inProjector: boolean) => {
    if (!session || !liveSentence || !liveLesson) return <p>{s('preview')}</p>;
    const sent = liveSentence;
    const remaining = (() => { setTimeout(() => {}, 0); return 0; })();
    void remaining;
    return (
      <div>
        <p className="big">{s('round')} {session.sentenceIdx + 1} {s('of')} {liveLesson.sentences.length} · {session.lane.length}/{sent.tokens.length} {s('tilesPlaced')}</p>
        {sent.prompt && <p className="big">{sent.prompt}</p>}
        {settings.timerSeconds ? <p>{timerRunning ? `${Math.max(0, Math.floor(settings.timerSeconds - elapsedLive - session.elapsed))}s` : s('timerPaused')}</p> : null}
        <div aria-live="polite" role="status" className="feedback">{msg}{errMsg && <span className="error"> {errMsg}</span>}</div>
        <h3>{s('answerLane')}</h3>
        <div className="lane filled" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragId.current && session.tray.includes(dragId.current)) placeTile(dragId.current); }}>
          {session.lane.map((id, i) => (
            <span key={id}>{tileButton(sent, id, { placed: true, locked: session.lockedFirst && i === 0, laneIdx: i })}
              {inProjector && <span className="row"><button onClick={() => moveInLane(i, -1)} aria-label={`${s('moveLeft')} ${surfaceOf(sent, id)}`}>←</button><button onClick={() => moveInLane(i, 1)} aria-label={`${s('moveRight')} ${surfaceOf(sent, id)}`}>→</button></span>}
            </span>
          ))}
          {!session.lane.length && <span className="small">—</span>}
        </div>
        <h3>{s('wordBank')}</h3>
        <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const id = dragId.current; if (id && session.lane.includes(id)) removeTile(id, session.lane.indexOf(id)); }}>
          {session.tray.map(id => tileButton(sent, id))}
          {!session.tray.length && <span className="small">✓</span>}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary big" onClick={doCheck}>{s('check')}</button>
          <button className="aqua" onClick={doHint}>{s('hint')}</button>
          <button className="amber" onClick={() => mutate({ ...session, showAnswer: true })}>{s('showAnswer')}</button>
          <button onClick={nextSentence}>{s('next')}</button>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={doUndo} disabled={!undoStack.length}>{s('undo')}</button>
          <button onClick={doRedo} disabled={!redoStack.length}>{s('redo')}</button>
          <button onClick={() => { if (confirm('?')) mutate({ ...session, lane: session.lockedFirst ? session.lane.slice(0, 1) : [], tray: shuffleFor(sent, settings, session.seed, settings.mode).filter(id => !(session.lockedFirst && session.lane[0] === id)), correct: null }); }}>{s('reset')}</button>
          <button onClick={() => setTimerRunning(r => !r)}>{timerRunning ? s('pause') : s('resume')}</button>
          <button onClick={() => { overrideMark('teacher-correct'); }}>{s('correct')}</button>
          <button onClick={() => { overrideMark('teacher-incorrect'); }}>{s('incorrect')}</button>
        </div>
        {session.showAnswer && <p className="big" aria-live="polite">✓ {reconstruct(sent)}</p>}
        {session.override && <p className="small">{s('teacherOverride')}: {session.override}</p>}
      </div>
    );
  };

  return (
    <div className={projector ? 'projector' : ''}>
      <header className="top slim">
        <div className="row">
          <h1>Scatter</h1>
          <span className="tag">{s('tagline')}</span>
        </div>
        <div className="row">
          <label style={{ color: '#fff', margin: 0 }}>{s('lang')}
            <select aria-label={s('lang')} value={locale} onChange={e => setLocale(e.target.value as Locale)} style={{ width: 'auto', marginLeft: 6 }}>
              <option value="en-GB">English (en-GB)</option><option value="zh-Hans">简体中文 (zh-Hans)</option>
            </select>
          </label>
          <button className="amber" onClick={() => setProjector(true)} disabled={!session}>{s('projector')}</button>
        </div>
      </header>

      {projector && session ? (
        <main>
          <div className="row"><button onClick={() => setProjector(false)}>{s('exitProjector')}</button></div>
          {board(true)}
        </main>
      ) : (
        <main className="simple">
          <section className="heroCard">
            <h2>{lesson?.title ?? 'Scatter'}</h2>
            <p>{s('subtitle')} {lesson?.sentences.length ? `· ${lesson.sentences.length} ${s('round')}` : ''}</p>
            <div className="row">
              <button className="amber big" onClick={() => lesson && startSession(lesson)} disabled={!lesson?.sentences.length}>▶ {s('shuffle')} — {s('preview')}</button>
              <label style={{ color: '#fff', margin: 0 }}>
                <select id="sample-pack" aria-label={s('trySample')} style={{ width: 'auto', marginLeft: 8 }}>
                  {samplePacks().map((p, i) => <option key={p.title} value={i}>{p.title} ({p.level})</option>)}
                </select>
              </label>
              <button onClick={() => { const sel = document.getElementById('sample-pack') as HTMLSelectElement | null; const l = buildSampleLesson(sel ? Number(sel.value) : 0); setLessons(prev => [...prev, l]); setActiveId(l.id); }}>{s('trySample')}</button>
            </div>
          </section>

          <section className="card">
            <h3>1 · {s('lessonBank')}</h3>
            <div className="pills">
              {lessons.filter(l => !archived.includes(l.id)).map(l => (
                <button key={l.id} type="button" className={`pill ${l.id === lesson?.id ? 'active' : ''}`} onClick={() => setActiveId(l.id)}>{l.title}{l.level ? ` · ${l.level}` : ''} ({l.sentences.length})</button>
              ))}
              <button type="button" className="pill" onClick={() => { const l = emptyLesson(s('newLesson')); setLessons(p => [...p, l]); setActiveId(l.id); }}>+ {s('createLesson')}</button>
            </div>
            {lesson && (
              <div className="row small-actions">
                <button type="button" onClick={() => { const t2 = prompt(s('rename'), lesson.title); if (t2) updateLesson(x => ({ ...x, title: t2 })); }}>{s('rename')}</button>
                <button type="button" onClick={() => { const copy = { ...JSON.parse(JSON.stringify(lesson)), id: uid('lesson'), title: `${lesson.title} (copy)` }; setLessons(p => [...p, copy]); }}>{s('duplicate')}</button>
                <button type="button" onClick={() => setArchived(a => [...a, lesson.id])}>{s('archive')}</button>
                <button type="button" onClick={() => { if (confirm(s('delete'))) setLessons(p => p.filter(x => x.id !== lesson.id)); }}>{s('delete')}</button>
              </div>
            )}

            <h3 style={{ marginTop: 26 }}>2 · {s('addSentences')}</h3>
            <label htmlFor="paste">{s('paste')}</label>
            <textarea id="paste" rows={3} value={newText} onChange={e => setNewText(e.target.value)} placeholder="The firefighter was helping the driver." />
            <div className="row" style={{ marginTop: 10 }}>
              <button className="primary" onClick={() => addSentences(newText)}>{s('addSentences')}</button>
            </div>
            {errMsg && <p className="error" role="alert">{errMsg}</p>}
            <details style={{ marginTop: 14 }}>
              <summary>{s('textImport')} / {s('jsonImport')} · {s('print')} · {s('csvExport')} · {s('png')}</summary>
              <div className="row" style={{ marginTop: 12 }}>
                <label style={{ margin: 0 }}>{s('textImport')} <input type="file" accept=".csv,.tsv,.txt" onChange={e => onImportFile(e.target.files?.[0])} /></label>
                <label style={{ margin: 0 }}>{s('jsonImport')} <input type="file" accept=".json" onChange={e => onImportFile(e.target.files?.[0])} /></label>
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <button onClick={onPrint} disabled={!lesson?.sentences.length}>{s('print')}</button>
                <button onClick={() => lesson && downloadText(`${lesson.title}.csv`, lessonToCsv(lesson), 'text/csv;charset=utf-8')}>{s('csvExport')}</button>
                <button onClick={() => lesson && downloadText(`${lesson.title}.json`, lessonToJson(lesson), 'application/json')}>{s('jsonExport')}</button>
                <button onClick={onPng} disabled={!session}>{s('png')}</button>
              </div>
            </details>
          </section>

          {segSentence && (
            <section className="card" aria-label={s('segmentation')}>
              <h3>3 · {s('preview')}</h3>
              <p className="big-in-card">{segSentence.original}</p>
              <div>{segSentence.tokens.map(tk => <span key={tk.id} className="chip">{tk.surface}</span>)}</div>
              <p className={segValidation?.ok ? 'small' : 'error'}>
                {segValidation?.ok ? `✓ ${s('suitable')} · ${segSentence.tokens.length} tiles` : `${s('notSuitable')}: ${segValidation?.errors.join(' ')}`}
              </p>
              {trivial && <p className="warn">{s('notSuitable')} — {locale === 'zh-Hans' ? '没有可改变的顺序；请合并为词块练习或删除。' : 'no nontrivial permutation exists; merge into phrase chunks or remove.'}</p>}
              {flags.map(f => <p key={f} className="warn">{f}</p>)}
              <details style={{ marginTop: 12 }}>
                <summary>{s('mergeSplit')} · {s('teacherNote')} · {s('translation')}</summary>
                <div className="row" style={{ marginTop: 12 }}>
                  <button onClick={() => updateLesson(l => ({ ...l, sentences: l.sentences.map(x => { if (x.id !== segSentence.id) return x; const toks = mergeTokens(x.tokens, 0, Math.min(1, x.tokens.length - 1)); return { ...x, tokens: toks, acceptedOrders: [toks.map(tk => tk.id)] }; }) }))}>{s('mergeSplit')} (1+2)</button>
                  <button onClick={() => updateLesson(l => ({ ...l, sentences: l.sentences.map(x => { if (x.id !== segSentence.id) return x; const toks = splitToken(x.tokens, 0); return { ...x, tokens: toks, acceptedOrders: [toks.map(tk => tk.id)] }; }) }))}>{s('mergeSplit')} (split first)</button>
                  <button onClick={() => { if (session) { try { const alt = addAlternativeOrder(segSentence, [...session.lane]); updateLesson(l => ({ ...l, sentences: l.sentences.map(x => x.id === segSentence.id ? alt : x) })); } catch (e) { setErrMsg(String(e)); } } }}>{s('alternative')}</button>
                </div>
                <label>{s('teacherNote')}<textarea rows={2} value={segSentence.teacherNote ?? ''} onChange={e => updateLesson(l => ({ ...l, sentences: l.sentences.map(x => x.id === segSentence.id ? { ...x, teacherNote: e.target.value } : x) }))} /></label>
                <label>{s('translation')}<input value={segSentence.prompt ?? ''} onChange={e => updateLesson(l => ({ ...l, sentences: l.sentences.map(x => x.id === segSentence.id ? { ...x, prompt: e.target.value } : x) }))} /></label>
                <label>{s('tags')}<input value={segSentence.tags.join(', ')} onChange={e => updateLesson(l => ({ ...l, sentences: l.sentences.map(x => x.id === segSentence.id ? { ...x, tags: e.target.value.split(',').map(v => v.trim()).filter(Boolean) } : x) }))} /></label>
                <div className="row">
                  <label style={{ flex: 1 }}>{s('title')}<input value={lesson?.title ?? ''} onChange={e => updateLesson(l => ({ ...l, title: e.target.value }))} /></label>
                  <label style={{ flex: 1 }}>{s('level')}<input value={lesson?.level ?? ''} onChange={e => updateLesson(l => ({ ...l, level: e.target.value }))} /></label>
                </div>
              </details>
            </section>
          )}

          <section className="card">
            <h3>4 · {s('preview')} — {s('shuffle')}</h3>
            {session ? board(false) : (
              <p className="small">{locale === 'zh-Hans' ? '选择一课，然后按上方的 Shuffle 开始。' : 'Pick a lesson above, then press Shuffle to play.'}</p>
            )}
            {sessionDone && (
              <section className="warn"><h3>{s('sessionSummary')}</h3>
                <p>{s('itemsTried')}: {summary.tried} · {s('firstCheck')}: {summary.first} · {s('retries')}: {summary.retries} · {s('hints')}: {summary.hints}</p>
                <div className="row"><button onClick={() => lesson && startSession(lesson)}>{s('replay')}</button><button onClick={onPrint}>{s('print')}</button><button onClick={onPng}>{s('png')}</button></div>
              </section>
            )}
            <details style={{ marginTop: 16 }}>
              <summary>{s('settings')}</summary>
              <label>{s('mode')}</label>
              <div className="segmented">
                {(['guided', 'standard', 'challenge'] as Mode[]).map(m => (
                  <button key={m} type="button" aria-pressed={settings.mode === m} onClick={() => setSettings(x => ({ ...x, mode: m }))}>{s(m)}</button>
                ))}
              </div>
              <div className="row">
                <label style={{ flex: 1 }}>{s('seed')}<input value={settings.seed} onChange={e => setSettings(x => ({ ...x, seed: e.target.value }))} /></label>
                <label style={{ flex: 1 }}>{s('timer')}<input type="number" min={0} value={settings.timerSeconds ?? 0} onChange={e => setSettings(x => ({ ...x, timerSeconds: Number(e.target.value) || null }))} /></label>
              </div>
              <label><input type="checkbox" style={{ width: 'auto' }} checked={settings.punctuationPolicy === 'separate'} onChange={e => setSettings(x => ({ ...x, punctuationPolicy: e.target.checked ? 'separate' : 'attached' }))} /> {s('separatePunct')}</label>
              <label><input type="checkbox" style={{ width: 'auto' }} checked={settings.caseSensitive} onChange={e => setSettings(x => ({ ...x, caseSensitive: e.target.checked }))} /> {s('caseSensitive')}</label>
              <label><input type="checkbox" style={{ width: 'auto' }} checked={!!session?.lockedFirst} onChange={e => session && mutate({ ...session, lockedFirst: e.target.checked })} /> {s('lockFirst')}</label>
              <label><input type="checkbox" style={{ width: 'auto' }} checked={!!session?.numberSlots} onChange={e => session && mutate({ ...session, numberSlots: e.target.checked })} /> {s('numberSlots')}</label>
              {settings.mode === 'challenge' && (
                <div><label>{s('distractor')}<input value={distractorText} onChange={e => setDistractorText(e.target.value)} /></label>
                  <button onClick={() => { if (segSentence && distractorText.trim()) { const d = { id: `d-${uid('x')}`, surface: distractorText.trim(), sourceStart: -1, sourceEnd: -1, kind: 'distractor' as const }; updateLesson(l => ({ ...l, sentences: l.sentences.map(x => x.id === segSentence.id ? { ...x, distractors: [...(x.distractors ?? []), d] } : x) })); setDistractorText(''); } }}>{s('addDistractor')}</button>
                </div>
              )}
            </details>
          </section>

          <details className="card">
            <summary>{s('downloadTitle')}</summary>
            {downloadButtons(true)}
          </details>

          <footer className="row" style={{ justifyContent: 'space-between' }}>
            <span className="small">{s('offline')}</span>
            <button className="small" onClick={() => { if (confirm(s('eraseConfirm'))) { eraseAll(); setLessons([buildSampleLesson(0)]); } }}>{s('erase')}</button>
          </footer>
        </main>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

// Register the scoped service worker for offline use (not in Electron — file:// has no SW).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href, { scope: new URL('./', document.baseURI).href })
      .catch(() => { /* offline cache is progressive enhancement */ });
  });
}
