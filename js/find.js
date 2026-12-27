// Where the words of a page are, so that a mark lands on the text itself and not on a guess from a picture.
import { getAsset } from './store.js';
import * as K from './ink.js';
import { isPdf, textOf } from './pdfs.js';

const key = s => s.normalize('NFKC').toLowerCase().replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―−]/g, '-').replace(/[\s\u200b-\u200d\ufeff\u00ad]/g, ''), loose = s => s.replace(/[\p{M}\p{Cc}\ufffd\ue000-\uf8ff]/gu, '');
const word = /[\p{L}\p{N}]/u, cx = document.createElement('canvas').getContext('2d');
export const box = l => { const x = Math.min(...l.map(b => b.x)), y = Math.min(...l.map(b => b.y)); return { x, y, w: Math.max(...l.map(b => b.x + b.w)) - x, h: Math.max(...l.map(b => b.y + b.h)) - y }; };
const sameLine = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * .5;

// Pieces of text with their places: the text of the PDF, then text boxes and stickies. ok: the PDF could be read.
export async function pieces(p) {
  let pdf = []; if (isPdf(p.bg)) try { pdf = await textOf(p.bg, getAsset, p.w); } catch (e) { console.error('pdf text', e); }
  return { pdf, own: p.items.filter(i => i.t === 'text' || i.t === 'note').flatMap(K.textRuns) };
}
export function lines(l) { // pieces that stand side by side, joined
  const o = []; for (const b of l) { const a = o.at(-1), gap = a && b.x - a.x - a.w; if (a && sameLine(a, b) && gap > -b.h && gap < b.h * 1.5) Object.assign(a, box([a, b]), { s: a.s + (gap > b.h * .2 && !/\s$/.test(a.s) && !/^\s/.test(b.s) ? ' ' : '') + b.s }); else if (b.s.trim()) o.push({ ...b }); }
  return o.map(b => ({ ...b, s: b.s.trim() }));
}
function letters(l, f) { // every letter with its own box; a PDF gives only the width of a whole piece
  const o = []; cx.font = '20px sans-serif';
  for (const b of l) { const all = cx.measureText(b.s).width || 1; let t = ''; for (const c of b.s) { const a = cx.measureText(t).width / all; t += c; const e = cx.measureText(t).width / all; for (const k of f(key(c))) o.push({ k, x: b.x + b.w * a, y: b.y, w: b.w * (e - a), h: b.h }); } }
  return o;
}
const joined = (a, b) => a && b && sameLine(a, b) && b.x - a.x - a.w < b.h * .2 && b.x > a.x - b.h && word.test(a.k) && word.test(b.k);
function search(l, text, f) {
  const o = letters(l, f), s = o.map(a => a.k).join(''), q = f(key(text)), at = []; if (!q) return []; // k is one UTF-16 unit or one whole letter, so positions are counted in letters below
  const n = [...q].length, pos = []; let u = 0; for (const a of o) { pos.push(u); u += a.k.length; } const index = new Map(pos.map((v, i) => [v, i]));
  for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + 1)) { const a = index.get(i); if (a == null) continue; const e = a + n - 1, rows = []; for (const c of o.slice(a, e + 1)) { const r = rows.at(-1); if (r && sameLine(r, c)) Object.assign(r, box([r, c])); else rows.push({ x: c.x, y: c.y, w: c.w, h: c.h }); } at.push({ rows, ...box(rows), whole: !joined(o[a - 1], o[a]) && !joined(o[e], o[e + 1]) }); }
  return at.some(a => a.whole) ? at.filter(a => a.whole) : at; // ".py" is not the start of ".python"
}
export function find(l, text) { const a = search(l, text, s => s); return a.length ? a : search(l, text, loose); } // Thai marks are often broken inside PDFs, so they are left out the second time
export function nearest(at, from) { const cost = a => a.y - from.y + Math.abs(a.x - from.x) * .25; return at.filter(a => a.y > from.y - from.h * .5 && !(a.x === from.x && a.y === from.y)).sort((a, b) => cost(a) - cost(b))[0]; }
