import type { Lesson } from '../domain/engine';
const KEY = 'scatter.v1.lessons';
const LOCALE_KEY = 'scatter.v1.locale';
export function loadLessons(): Lesson[] {
  try { const raw = localStorage.getItem(KEY); if (!raw) return []; const p = JSON.parse(raw); return Array.isArray(p) ? p.filter((l: Lesson) => l && l.schema === 1 && Array.isArray(l.sentences)) : []; }
  catch { return []; }
}
export function saveLessons(lessons: Lesson[]): void { try { localStorage.setItem(KEY, JSON.stringify(lessons)); } catch { /* quota: keep in-memory */ } }
export function eraseAll(): void { localStorage.removeItem(KEY); }
export function loadLocale(): 'en-GB' | 'zh-Hans' { return localStorage.getItem(LOCALE_KEY) === 'zh-Hans' ? 'zh-Hans' : 'en-GB'; }
export function saveLocale(l: 'en-GB' | 'zh-Hans'): void { localStorage.setItem(LOCALE_KEY, l); }
