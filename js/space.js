// Finds room on a page. What is printed, written or pasted there is looked at as a picture, so it works for scans, figures and handwriting too.
import { image } from './store.js';
import * as K from './ink.js';
import { ready } from './files.js';

const Q = .5; // pixels for each page unit
// all: shapes and highlights count too. Otherwise words may go inside a shape or on a highlight.
export async function room(p, all) {
  await ready(p); const w = Math.round(p.w * Q), h = Math.round(p.h * Q), table = () => new Uint32Array((w + 1) * (h + 1)), sum = table(), full = table(), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }), over = all ? null : new Set(p.items.filter(i => i.t === 'shape' || i.t === 'stroke' && i.pen === 'marker').map(i => i.id));
  if (!p.bg || image(p.bg)) {
    c.scale(Q, Q); K.drawPage(c, { ...p, paper: { ...p.paper, kind: 'none' } }, over); const d = c.getImageData(0, 0, w, h).data, L = new Uint8Array(w * h), n = new Uint32Array(256);
    for (let i = 0, k = 0; i < L.length; i++, k += 4) n[L[i] = Math.floor((d[k] * 3 + d[k + 1] * 6 + d[k + 2]) / 10)]++; // whole numbers, or a coloured page counts as full
    let bg = 0; for (let i = 1; i < 256; i++) if (n[i] > n[bg]) bg = i;
    const ink = L.map(v => Math.abs(v - bg) > 45 ? 1 : 0), drawn = ink.slice(), row = (y, a, b) => { let s = 0; if (y >= 0 && y < h) for (let x = a; x < b; x++) s += drawn[y * w + x]; return s; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // a long thin line, also a dotted one, is there to write on
      if (!drawn[y * w + x]) continue; let e = x, gap = 0, on = 0; for (let k = x; k < w && gap < 5; k++) if (drawn[y * w + k]) { e = k; gap = 0; on++; } else gap++;
      if (e - x >= 50 && row(y - 3, x, e) + row(y + 3, x, e) < (e - x) * .06) ink.fill(0, y * w + x, y * w + e + 1); x = e;
    }
    for (const [from, to] of [[ink, sum], [drawn, full]]) for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w; x++) { s += from[y * w + x]; to[(y + 1) * (w + 1) + x + 1] = to[y * (w + 1) + x + 1] + s; }
  }
  cv.width = 0; const own = [], at = (x, y, t = full) => t[Math.max(0, Math.min(h, y)) * (w + 1) + Math.max(0, Math.min(w, x))];
  const taken = (b, t = sum) => { // t: full counts the thin lines as well
    const x = Math.floor(b.x * Q), y = Math.floor(b.y * Q), X = Math.ceil((b.x + b.w) * Q), Y = Math.ceil((b.y + b.h) * Q); return at(X, Y, t) - at(x, Y, t) - at(X, y, t) + at(x, y, t) > 3 || own.some(o => hits(o, b)); };
  return { taken, full, add: l => own.push(...l), low: () => { for (let y = h; y > 0; y--) if (at(w, y) - at(w, y - 1) > 2) return Math.max(y / Q, ...own.map(o => o.y + o.h)); return Math.max(0, ...own.map(o => o.y + o.h)); } };
}
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const lines = i => i.t === 'text' ? K.textRuns(i) : [K.bounds(i)], words = i => i.t === 'text' || i.t === 'note';
const move = (i, dy) => dy ? K.transform(i, { dx: 0, dy, k: 1, a: 0, ox: 0, oy: 0 }) : i;
// How far down l must go, from where it is, to cover nothing. null: there is no room before the bottom.
export function drop(r, l, p, pad = 3, strict = false, step = 4) {
  const b = l.flatMap(lines).map(o => ({ x: o.x - pad, y: o.y - pad, w: o.w + pad * 2, h: o.h + pad * 2 })); if (!b.length) return 0; const end = Math.max(...b.map(o => o.y + o.h));
  for (let dy = 0; end + dy <= p.h - (dy ? 20 : 0); dy += step) if (!b.some(o => r.taken({ ...o, y: o.y + dy }, strict ? r.full : undefined))) return dy; return null;
}
// Words on ruled paper sit on its lines, right of the margin line, as a person writes. Labels in or beside a drawing stay where they are.
export const isRuled = p => !p.bg && p.paper.kind === 'ruled', LINE = 40, BODY = 80 / 3; // BODY: the size whose lines are 40 apart
const base = i => i.y + i.size * 1.08;
export function rule(list, p) {
  if (!isRuled(p)) return list;
  const figs = [...list, ...p.items.filter(i => i.t !== 'stroke')].filter(i => i.t !== 'text' && i.t !== 'note' && !(i.t === 'stroke' && i.pen === 'marker')).map(i => { const b = K.bounds(i); return { x: b.x - 20, y: b.y - 20, w: b.w + 40, h: b.h + 40 }; });
  const free = list.filter(i => i.t === 'text' && !i.r && !lines(i).some(l => figs.some(f => hits(l, f)))), left = free.filter(i => i.align === 'left'), dx = Math.max(0, 126 - Math.min(126, ...left.map(i => i.x))), done = [], out = new Map();
  for (const i of [...free].sort((a, b) => base(a) - base(b))) {
    let n = i; if (dx && i.align === 'left' && i.x < 186) n = { ...n, x: i.x + dx, w: Math.max(40, i.w - dx) };
    if (i.size >= 20 && i.size <= 32) n = { ...n, size: BODY }; else if (K.layout(n).lines.length > 1) n = { ...n, size: i.size < 20 ? BODY / 2 : i.size < 40 ? BODY : BODY * 2 };
    const L = K.layout(n), runs = lines(n), x = Math.min(...runs.map(r => r.x)), X = Math.max(...runs.map(r => r.x + r.w)); let at = Math.max(0, Math.round((base(i) - 126) / LINE));
    for (const d of done) if (x < d.X && d.x < X) at = Math.max(at, d.end + Math.max(Math.ceil((n.size * .93 + d.size * .27) / LINE), base(i) - d.was > Math.min(i.size, d.asked) * 1.5 * 1.45 ? 2 : 1)); // a blank line that was meant stays
    n = { ...n, y: 126 + at * LINE - n.size * 1.08 }; done.push({ x, X, size: n.size, asked: i.size, was: base(i) + (K.layout(i).lines.length - 1) * i.size * 1.5, end: at + Math.ceil((L.lines.length - 1) * L.lh / LINE) }); out.set(i, n);
  }
  return list.map(i => out.get(i) || i);
}
// New items as they were asked for, but no words on top of other words or of what is on the page. Things that stand together move together.
export function settle(r, list, p) {
  const step = isRuled(p) ? LINE : 4; let l = rule(list, p), moved = 0;
  for (let k = 0; k < l.length; k++) { if (!words(l[k])) continue; for (let j = 0; j < k; j++) { if (!words(l[j]) || l[j].t !== l[k].t) continue; const a = lines(l[j]), b = lines(l[k]); if (!a.some(x => b.some(y => hits(x, y)))) continue; const top = K.bounds(l[k]).y, dy = Math.ceil((Math.max(...a.map(x => x.y + x.h)) + 4 - Math.min(...b.map(y => y.y))) / step) * step; l = l.map((i, n) => n >= k && K.bounds(i).y >= top - 2 ? move(i, dy) : i); moved = Math.max(moved, dy); } }
  const box = l.map(i => K.bounds(i)), g = l.map((_, i) => i), root = i => g[i] === i ? i : root(g[i]), near = (a, b) => hits({ x: a.x - 14, y: a.y - 14, w: a.w + 28, h: a.h + 28 }, { x: b.x - 14, y: b.y - 14, w: b.w + 28, h: b.h + 28 });
  for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) if (near(box[i], box[j])) g[root(i)] = root(j);
  const sets = new Map(); l.forEach((_, i) => { const k = root(i); sets.set(k, [...sets.get(k) || [], i]); });
  for (const s of [...sets.values()].sort((a, b) => Math.min(...a.map(i => box[i].y)) - Math.min(...b.map(i => box[i].y)))) {
    const t = s.map(i => l[i]).filter(words), dy = drop(r, t, p, 3, false, step); if (dy === null) return null; for (const i of s) l[i] = move(l[i], dy); moved = Math.max(moved, dy); r.add(s.map(i => l[i]).filter(words).flatMap(lines));
  }
  return { items: l, moved: Math.round(moved) };
}
