import type { Lesson, Sentence } from '../domain/engine';
import { csvEscape, safeFilename } from '../domain/engine';

export function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = safeFilename(filename); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function lessonToCsv(lesson: Lesson): string {
  const head = 'sentence,prompt,teacherNote,level';
  const rows = lesson.sentences.map(s => [s.original, s.prompt ?? '', s.teacherNote ?? '', lesson.level ?? ''].map(csvEscape).join(','));
  return [head, ...rows].join('\n');
}
export function lessonToJson(lesson: Lesson): string { return JSON.stringify({ app: 'Scatter', schema: 1, exportedAt: new Date().toISOString(), lesson }, null, 2); }
export function parseLessonJson(text: string): Lesson {
  const p = JSON.parse(text);
  const lesson = p?.lesson ?? p;
  if (!lesson || lesson.schema !== 1 || !Array.isArray(lesson.sentences) || typeof lesson.title !== 'string') throw new Error('Not a valid Scatter v1 backup (schema 1).');
  for (const s of lesson.sentences) {
    if (typeof s.original !== 'string' || !Array.isArray(s.tokens) || !Array.isArray(s.acceptedOrders)) throw new Error('Backup contains an invalid sentence.');
  }
  return lesson as Lesson;
}
/** Worksheet HTML for printing; answer key is a separate page via CSS page-break. */
export function openWorksheet(lesson: Lesson, shuffled: Record<string, string[]>, sentences: Sentence[]): void {
  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
  const q = sentences.map((s, i) => {
    const byId = new Map(s.tokens.map(t => [t.id, t.surface]));
    const tiles = (shuffled[s.id] ?? s.tokens.map(t => t.id)).map(id => esc(byId.get(id) ?? '')).join(' · ');
    return `<section><h3>${i + 1}.</h3><p class="tiles">${tiles}</p><div class="lines"></div><div class="lines"></div></section>`;
  }).join('');
  const key = sentences.map((s, i) => `<p>${i + 1}. ${esc(s.original)}</p>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(lesson.title)} — Scatter worksheet</title><style>body{font-family:system-ui,sans-serif} .tiles{font-size:20px} .lines{border-bottom:2px solid #333;height:34px} .key{page-break-before:always}</style></head><body><h1>${esc(lesson.title)}</h1>${q}<div class="key"><h2>Teacher answer key</h2>${key}</div></body></html>`;
  const w = window.open('', '_blank'); if (!w) return; w.document.write(html); w.document.close(); w.focus();
}
/** Client-side 1920x1080 classroom PNG via canvas. */
export async function exportClassroomPng(title: string, prompt: string, answerSurfaces: string[], traySurfaces: string[]): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#FAF7F1'; ctx.fillRect(0, 0, 1920, 1080);
  ctx.fillStyle = '#192C44'; ctx.font = 'bold 64px system-ui, sans-serif'; ctx.fillText('Scatter', 80, 110);
  ctx.font = '40px system-ui, sans-serif'; ctx.fillStyle = '#25313D'; ctx.fillText(title.slice(0, 60), 80, 180);
  if (prompt) { ctx.font = '44px system-ui, sans-serif'; ctx.fillText(prompt.slice(0, 80), 80, 260); }
  const drawTiles = (tiles: string[], y: number, label: string, bg: string) => {
    ctx.font = 'bold 40px system-ui, sans-serif'; ctx.fillStyle = '#25313D'; ctx.fillText(label, 80, y);
    let x = 80; const yy = y + 30;
    for (const s of tiles) {
      const wdt = Math.min(560, ctx.measureText(s).width + 56);
      if (x + wdt > 1840) { x = 80; }
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, yy, wdt, 92, 18); ctx.fill();
      ctx.fillStyle = '#192C44'; ctx.fillText(s.slice(0, 40), x + 24, yy + 62);
      x += wdt + 20;
    }
  };
  drawTiles(answerSurfaces.length ? answerSurfaces : ['—'], 380, 'Your sentence', '#63C9C6');
  drawTiles(traySurfaces, 640, 'Word bank', '#F0BD64');
  ctx.font = '28px system-ui, sans-serif'; ctx.fillStyle = '#666'; ctx.fillText('Put the words together. Build the sentence.', 80, 1020);
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('PNG failed')), 'image/png'));
}
