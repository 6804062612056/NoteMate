// How a page is built up from top to bottom, so that something can be put in between and the rest makes room, as in a word processor:
// first the free space is used, then what follows moves down, then gaps close and pictures shrink a little, and what still does not fit goes on to the next page.
import { uid } from './store.js';
import * as K from './ink.js';
import * as Find from './find.js';
import { runner, footer } from './design.js';

export const GAP = 26; // between two blocks. Closer than JOIN, things belong together
const JOIN = 21, LINE = 40, LOOSE = 34, NUMBER = /^\s*(\d+)\s*\/\s*(\d+)\s*$/;
const box = i => K.bounds(i), low = b => b.y + b.h, isText = i => i.t === 'text' || i.t === 'note', sum = l => l.reduce((t, v) => t + v, 0);
export const isRuled = p => !p.bg && p.paper.kind === 'ruled';

// ---------- what a page consists of ----------
// { head, foot, cols }: the title at the top and the page number stay where they are. cols: the columns, each with its blocks. A block is what stands close together, such as a heading and its points; its bands are the lines and boxes in it.
export function parts(p) {
  const all = p.items.map((i, z) => ({ i, z, b: box(i) })), fixed = o => o.i.stamp || isText(o.i) && NUMBER.test(o.i.text) && o.b.y > p.h - 92, foot = all.filter(fixed), rest = all.filter(o => !fixed(o)).sort((a, b) => a.b.y - b.b.y || a.z - b.z);
  const sizes = rest.filter(o => isText(o.i) && !o.i.b).flatMap(o => Array(Math.min(60, 1 + (o.i.text.length >> 3))).fill(o.i.size)).sort((a, b) => a - b), body = sizes[sizes.length >> 1] || 24;
  const top = bandsOf(rest), head = []; for (let k = 0, title = false; k < top.length; k++) {
    const b = top[k], t = b.l.filter(o => isText(o.i)), wide = b.l.some(o => o.i.t === 'shape' && o.b.w > p.w * .8), after = head.length ? b.y - low(head.at(-1)) : 0, big = t.some(o => o.i.size >= 34);
    if (wide && b.y <= 75 || wide && !t.length && head.length && after < 20 || big && !title && b.y < 130 || title && t.length === 1 && b.l.length === 1 && t[0].i.size <= 25 && !t[0].i.b && after <= 8 || !k && b.y < 50 && t.length === 1 && top[1]?.y < 80 && top[1].l.every(o => o.i.t === 'shape' && o.b.w > p.w * .8)) { head.push(b); title ||= big; } else break;
  }
  const inHead = new Set(head.flatMap(b => b.l)), main = rest.filter(o => !inHead.has(o)), mid = p.w / 2, two = p.w >= 1200 && main.length > 0 && !main.some(o => o.b.x < mid - 6 && o.b.x + o.b.w > mid + 6), plainly = main.filter(o => o.i.pen !== 'marker'), left = Math.min(...(plainly.length ? plainly : main).map(o => o.b.x)), /* a highlighter begins a little before its words */ x = two ? 60 : left >= 36 && left <= 140 ? left : isRuled(p) ? 126 : 60, cw = two ? (p.w - 156) / 2 : p.w - x - Math.min(60, x);
  const start = head.length ? low(head.at(-1)) + (head.some(b => b.l.some(o => o.i.size >= 34)) ? 30 : GAP) : isRuled(p) ? 86 : 60, end = Math.min(p.h - (foot.length ? 70 : 60), ...foot.filter(o => o.b.y > p.h * .8).map(o => o.b.y - 10));
  const cols = (two ? [main.filter(o => o.b.x < mid), main.filter(o => o.b.x >= mid)] : [main]).map((l, c) => { const blocks = blocksOf(bandsOf(l), body); return { p, x: x + c * (cw + 36), w: cw, top: blocks[0] && blocks[0].y < start + 60 ? Math.min(blocks[0].y, start) : start, end, blocks }; });
  return { p, head, foot, cols, body };
}
function bandsOf(l) { const o = []; for (const e of l) { const a = o.at(-1); if (a && e.b.y < low(a) - Math.min(6, e.b.h * .3)) { a.l.push(e); a.h = Math.max(low(a), low(e.b)) - a.y; } else o.push({ l: [e], y: e.b.y, h: e.b.h }); } return o; }
// The size of a band that is a heading, else 0. Large words inside a box are none.
function heading(b, body) {
  const t = b.l.filter(o => isText(o.i) && o.i.text.trim()).sort((a, c) => c.i.size - a.i.size)[0]; if (!t || t.i.size < body * (t.i.b ? 1.2 : 1.35) || t.i.text.length > 160) return 0; const v = K.union([t.i]);
  return b.l.some(o => o.i.t === 'shape' && o.i.k !== 'line' && o.b.h > v.h * .9 && o.b.x <= v.x + 4 && o.b.x + o.b.w >= v.x + v.w - 4) ? 0 : t.i.size;
}
function blocksOf(bands, body) {
  const o = []; for (const b of bands) { const a = o.at(-1), size = heading(b, body), gap = a ? b.y - low(a) : 0; if (a && !size && gap < (a.only ? 46 : JOIN)) { a.bands.push(b); a.h = Math.max(low(a), low(b)) - a.y; a.only &&= b.l.every(e => e.i.t === 'shape' && e.b.h < 12); } else o.push({ bands: [b], y: b.y, h: b.h, gap: a ? gap : 0, size, only: !!size }); } return o; // only: a heading with nothing below it yet
}
const itemsOf = b => b.bands.flatMap(x => x.l).sort((a, c) => a.z - c.z).map(o => o.i);
const kinds = l => l.some(i => i.t === 'img') ? '(picture)' : l.some(i => i.t === 'stroke' && i.pen !== 'marker') ? '(handwriting)' : l.some(i => i.t === 'tape') ? '(tape)' : '(drawing)';
export const about = b => { const l = itemsOf(b), t = b.bands.flatMap(x => x.l).filter(o => isText(o.i)).map(o => o.i.text.replace(/\s+/g, ' ').trim()).filter(s => s.length > 1); return t.length ? t.slice(0, 2).join(' / ').slice(0, 60) : kinds(l); };
// For the AI: the blocks with their numbers, and how much is free below them.
export function outline(p) { const t = parts(p), l = t.cols.flatMap(c => c.blocks); return { blocks: l.map((b, k) => ({ block: k + 1, y: Math.round(b.y), h: Math.round(b.h), is: about(b) })), free_below: Math.max(0, Math.round(t.cols.at(-1).end - (t.cols.at(-1).blocks.length ? low(t.cols.at(-1).blocks.at(-1)) : t.cols.at(-1).top))) }; }

// Which blocks a part of the page takes in, as [number, words].
export const within = (p, r) => p.bg ? [] : parts(p).cols.flatMap(c => c.blocks.map(b => [c, b])).map(([c, b], k) => [k + 1, about(b), Math.min(low(b), r.y + r.h) - Math.max(b.y, r.y) > Math.min(b.h, r.h) * .3 && r.x < c.x + c.w && r.x + r.w > c.x]).filter(b => b[2]).map(b => b.slice(0, 2));

// ---------- where ----------
// v: words that are typed on the page, or "block 3". Gives the column, block and band. b: -1 is the title of the page.
export function target(t, v) {
  const n = /^\s*(?:block|บล็อก|#)\s*(\d+)\s*$/i.exec(v), all = t.cols.flatMap((c, k) => c.blocks.map((_, b) => ({ c: k, b }))), list = () => all.length ? 'Its blocks: ' + all.slice(0, 20).map(({ c, b }, k) => `${k + 1} ${about(t.cols[c].blocks[b])}`).join('; ') : 'It is empty';
  if (n) { const o = all[n[1] - 1]; if (!o) throw new Error(`No block ${n[1]} on this page. ${list()}`); const b = t.cols[o.c].blocks[o.b]; return { ...o, n: b.bands.length - 1, heading: !!b.size, whole: true }; }
  const at = Find.find(t.p.items.filter(isText).flatMap(K.textRuns), v), hit = at.map(a => { const y = a.y + a.h / 2, x = a.x + a.w / 2; if (t.head.some(h => y >= h.y && y <= low(h))) return { c: 0, b: -1, n: 0, heading: true }; for (let c = 0; c < t.cols.length; c++) { const col = t.cols[c]; if (t.cols.length > 1 && (x < col.x - 20 || x > col.x + col.w + 20)) continue; for (let b = 0; b < col.blocks.length; b++) { const k = col.blocks[b].bands.findIndex(z => y >= z.y - 1 && y <= low(z) + 1); if (k >= 0) return { c, b, n: k, heading: !k && !!col.blocks[b].size }; } } return null; }).filter(Boolean);
  if (!hit.length) throw new Error(`The words "${String(v).slice(0, 60)}" are not typed on this page. ${list()}. Quote words from it, or say block and its number`); return hit.find(h => h.heading && h.b >= 0) || hit[0];
}
function split(b, n) { // after band n
  if (n >= b.bands.length - 1) return [b]; const part = (l, gap, o) => ({ bands: l, y: l[0].y, h: Math.max(...l.map(low)) - l[0].y, gap, size: 0, only: false, ...o }), a = b.bands.slice(0, n + 1), c = b.bands.slice(n + 1); return [part(a, b.gap, { size: b.size }), part(c, c[0].y - Math.max(...a.map(low)))];
}
// The place before or after what was meant, as a number in the list of blocks. Below a heading is below its whole section.
export function place(col, t, side) {
  if (t.b < 0) return 0; const l = col.blocks, b = l[t.b]; if (side === 'above') { if (t.whole || !t.n) return t.b; l.splice(t.b, 1, ...split(b, t.n - 1)); return t.b + 1; }
  if (t.heading) { let k = t.b; while (l[k + 1] && !(l[k + 1].size >= b.size - 1)) k++; return k + 1; } l.splice(t.b, 1, ...split(b, t.n)); return t.b + 1;
}

// ---------- the pages that belong together ----------
const titleOf = t => t.head.flatMap(b => b.l).filter(o => isText(o.i) && !o.i.stamp).map(o => o.i).sort((a, b) => b.size - a.size)[0], numberOf = t => t.foot.map(o => NUMBER.exec(o.i.text || '')).find(Boolean);
const same = (a, b) => { const x = a.replace(/…$/, ''), y = b.replace(/…$/, ''); return !!x && !!y && (x.startsWith(y) || y.startsWith(x)); };
function follows(a, b) { // is b the next page of the same piece of work?
  if (!b || b.p.bg || a.p.w !== b.p.w || a.p.h !== b.p.h || a.p.paper.color !== b.p.paper.color) return false; const n = numberOf(a), m = numberOf(b); if (n && m) return +m[1] === +n[1] + 1 && m[2] === n[2]; const t = titleOf(a), u = titleOf(b); return !!t && !!u && u.size < 34 && same(t.text, u.text);
}
// page: where something changes. after: the pages behind it, in order. blank(from): makes an empty page with that size and paper.
export function book(page, after, blank, ink) { // ink: { font, c, soft }, the look of a designed page
  const first = parts(page), list = [first]; for (const p of after) { if (p.bg) break; const t = parts(p); if (!follows(list.at(-1), t)) break; list.push(t); } const slots = list.flatMap(t => t.cols.map(c => ({ ...c, t }))), fresh = [], designed = !!titleOf(first) && first.head.length > 0;
  const grow = () => { // another page behind the last one, with the same head
    const last = slots.at(-1).t, p = blank(last.p), t = titleOf(last); let head = []; if (designed && t) { const old = list.find(x => titleOf(x)?.size < 34); head = old ? old.head.flatMap(b => b.l).map(o => ({ ...o.i, id: uid('i') })) : runner(t.text, p.w, ink); }
    p.items = head; const made = { ...parts(p), made: true }, two = first.cols.length > 1; made.cols = two ? first.cols.map(c => ({ ...c, p, top: made.cols[0].top, end: first.cols[0].end, blocks: [] })) : made.cols.map(c => ({ ...c, x: first.cols[0].x, w: first.cols[0].w, end: Math.min(c.end, p.h - 70), blocks: [] })); fresh.push({ page: p, after: last.p.id }); list.push(made); slots.push(...made.cols.map(c => ({ ...c, t: made }))); };
  return { first, list, slots, fresh, grow, designed, ink, out: new Map(), gone: new Set(), add: new Map(), moved: [] };
}

// ---------- pouring ----------
// A piece is a block on its way: draw(f) gives { items, h } from 0, 0, where f makes a picture smaller.
const piece = (b, s) => { const items = itemsOf(b); return { b, from: s, h: b.h, gap: b.gap, only: b.only, draw: () => ({ h: b.h, items, x: s.x, y: b.y }) }; };
const snap = (s, dy) => isRuled(s.p) ? Math.ceil(dy / LINE - .01) * LINE : dy; // words stay on the lines of the paper
function put(B, s, w, y, k = 1) { // sets a piece down in column s at height y
  const d = w.now ||= w.draw(1), dy = w.b ? snap(s, y - d.y) : y, dx = w.b ? s.x - d.x : s.x, at = w.b ? d.y + dy : y, l = d.items.map(i => { const n = dx || dy ? K.transform(i, { dx, dy }) : i; return k === 1 ? n : K.transform(n, { k, ox: s.x + s.w / 2, oy: at }); });
  if (w.b && w.from.p === s.p) l.forEach((n, j) => B.out.set(d.items[j].id, n)); else { if (w.b) { d.items.forEach(i => B.gone.add(i.id)); if (!B.moved.includes(w)) B.moved.push(w); } B.add.set(s.p.id, [...B.add.get(s.p.id) || [], ...(w.b ? l.map(i => i.by ? i : { ...i, by: 'me' }) : l)]); if (!w.b) (B.landed ||= []).push(s.p.id); } // what is moved to another page is not the AI's own for that
  return at + d.h * k;
}
const gapOf = w => w.b ? Math.min(w.gap || GAP, w.most || LOOSE) : GAP;
// Everything in list below each other from y. Null when it does not fit. k: all of it smaller.
function stack(s, list, y, k = 1) { const at = []; let e = y; list.forEach((w, j) => { if (j) e += Math.max(20, gapOf(w) * k); if (w.b) e = w.now.y + snap(s, e - w.now.y); at.push(e); e += w.now.h * k; }); return e <= s.end + 1 ? at : null; }
const sit = (s, u, y) => u.grid && isRuled(s.p) ? 96.2 + Math.ceil((y - 96.2) / LINE - .02) * LINE : y; // where a unit whose words stand on the lines may begin
const draws = (l, f) => l.forEach(w => { w.now = w.draw(f); w.h = w.now.h; });
// Puts units into column si between its blocks, before number k.
export function insert(B, si, k, units, { keep = false, y: from } = {}) {
  const s = B.slots[si], before = s.blocks.slice(0, k).map(b => piece(b, s)), after = s.blocks.slice(k).map(b => piece(b, s)), y0 = from ?? (before.length ? low(before.at(-1).b) + GAP : s.top); draws([...before, ...after], 1); if (after[0]) after[0].gap = Math.max(GAP, after[0].gap);
  const small = !isRuled(s.p) && ![...before, ...after].some(w => itemsOf(w.b).some(i => i.t === 'stroke' && i.pen !== 'marker')), pics = units.some(u => u.pic), tries = [[1, 1], ...(pics ? [[.9, 1], [.8, 1], [.7, 1]] : []), ...(small ? pics ? [[.8, .95], [.7, .92]] : [[1, .94]] : []), ...(keep ? [...(pics ? [[.6, 1], [.5, 1]] : []), ...(small || !isRuled(s.p) ? (pics ? [[.7, .87], [.6, .85], [.55, .8], [.5, .75], [.45, .7]] : [[1, .88], [1, .82], [1, .76], [1, .7]]) : [])] : [])];
  for (const [f, z] of tries) {
    draws(units, f); const need = units.reduce((y, u) => sit(s, u, y) + u.h + GAP, y0) - y0;
    if (z === 1) {
      const d = after.length ? y0 + need - after[0].b.y : 0, lowEnd = after.length ? low(after.at(-1).b) + snap(s, Math.max(0, d)) : y0 + need - GAP;
      if (lowEnd <= Math.max(s.end, after.length && d <= 0 ? lowEnd : 0) + 1) { let y = y0; for (const u of units) y = put(B, s, u, sit(s, u, y)) + GAP; if (d > 0) after.forEach(w => put(B, s, w, w.b.y + d)); return { size: f }; }
      const at = after.length && stack(s, after, y0 + need); if (at) { let y = y0; for (const u of units) y = put(B, s, u, sit(s, u, y)) + GAP; after.forEach((w, j) => put(B, s, w, at[j])); return { size: f }; } continue;
    }
    const all = [...before, ...units, ...after], at = stack(s, all, before.length ? before[0].b.y : y0, z); if (at) { all.forEach((w, j) => put(B, s, w, at[j], z)); return { size: f * z, all: z }; }
  }
  const room = s.end - y0; let f = 1; if (pics) for (f of [1, .85, .7]) { draws(units.slice(0, 1), f); if (units[0].h <= room) break; } draws(units, f); if (units[0].h > room) draws(units, f = 1);
  pour(B, si, [...units, ...after], y0); return { size: f, next: true, full: keep };
}
// Does a line or an arrow go from band a down to band c? A drawing is not cut there.
const joined = (a, c) => !!c && [a, c].some((z, k) => z.l.some(({ i, b }) => i.t === 'shape' && (i.k === 'line' || i.k === 'arrow') && b.h > b.w && (k ? b.y <= c.y + 3 : low(b) >= low(a) - 3)));
// Sets pieces down one after the other; what does not fit goes on at the top of the next column or page, whose own blocks make room.
function pour(B, si, list, y) {
  const s = B.slots[si]; let first = true, j = 0;
  for (; j < list.length; j++) {
    const w = list[j]; w.now ||= w.draw(1); const next = list[j + 1], at = sit(s, w, first ? y : y + gapOf(w)), room = s.end - at, need = w.now.h + (w.only && next ? GAP + Math.min(150, (next.now ||= next.draw(1)).h) : 0); // a heading never stays behind alone
    if (need <= room + 1) { y = put(B, s, w, at); first = false; continue; }
    const cut = w.b && w.b.bands.length > 1 && room > 200 && w.b.h > (s.end - s.top) * .25 && w.b.bands.findLastIndex((z, n) => low(z) - w.b.y <= room && (w.b.h > s.end - s.top || !joined(z, w.b.bands[n + 1]))), solo = w.b?.size ? 1 + w.b.bands.slice(1).findIndex(z => !z.l.every(e => e.i.t === 'shape' && e.b.h < 12)) : 0;
    if (cut !== false && cut >= Math.max(1, solo) && cut < w.b.bands.length - 1) { const [a, c] = split(w.b, cut), A = { ...piece(a, w.from), gap: w.gap }; draws([A], 1); put(B, s, A, at); list = [...list.slice(0, j), null, piece(c, w.from), ...list.slice(j + 1)]; j++; break; }
    if (first && y <= s.top + 1) { const k = Math.max(.5, room / w.now.h); y = put(B, s, w, at, Math.min(1, k)); first = false; continue; } break; // too tall for any page
  }
  const rest = list.slice(j); if (!rest.length) return; if (!B.slots[si + 1]) B.grow(); const n = B.slots[si + 1], own = n.blocks.map(b => piece(b, n)); draws([...rest, ...own], 1);
  const need = sum(rest.map((w, i) => w.now.h + (i ? gapOf(w) : 0))); if (!own.length) return pour(B, si + 1, rest, n.top); const d = n.top + need + GAP - own[0].b.y;
  if (need <= n.end - n.top && low(own.at(-1).b) + Math.max(0, d) <= n.end) { let y = n.top; rest.forEach((w, i) => { y = put(B, n, w, y + (i ? gapOf(w) : 0)); }); if (d > 0) own.forEach(w => put(B, n, w, w.b.y + d)); return; }
  own[0].gap = GAP; n.blocks = []; pour(B, si + 1, [...rest, ...own], n.top);
}
// Puts the blocks of the first page in another order, closes gaps, changes sizes or sends blocks on to the next page.
export function arrange(B, { order, next = [], sizes = new Map(), gap, fit }) {
  const mine = B.slots.filter(s => s.p === B.first.p), all = mine.flatMap(s => s.blocks.map(b => piece(b, s))), pick = n => { if (!all[n - 1]) throw new Error(`No block ${n}; the page has ${all.length}`); return all[n - 1]; }; next = [...new Set(next)].map(pick);
  let l = order ? [...new Set(order)].map(pick) : [...all]; if (order) l.push(...all.filter(w => !l.includes(w))); l = l.filter(w => !next.includes(w)); if (!all.length) throw new Error('This page has nothing that can be arranged');
  for (const [n, by] of sizes) { const w = pick(n), v = K.union(itemsOf(w.b)), s = w.from, k = Math.max(.3, Math.min(by, s.w / v.w, (s.end - s.top) / w.b.h)); w.draw = () => { const X = v.x + v.w / 2, items = itemsOf(w.b).map(i => K.transform(i, { k, ox: X, oy: w.b.y })), u = K.union(items), dx = Math.max(0, s.x - u.x) - Math.max(0, u.x + u.w - s.x - s.w); return { h: w.b.h * k, x: s.x, y: w.b.y, items: dx ? items.map(i => K.transform(i, { dx })) : items }; }; }
  draws([...l, ...next], 1); if (gap != null) l.forEach(w => { w.gap = w.most = Math.max(1, gap); }); const s = mine[0], y = s.top; mine.forEach(c => { c.blocks = []; });
  if (fit && mine.length === 1) for (const k of [1, .95, .9, .85, .8, .75, .7]) { const at = stack(s, l, y, k); if (at) { l.forEach((w, j) => put(B, s, w, at[j], k)); if (next.length) after(); return { all: k, fits: true }; } }
  function after() { const i = mine.length; B.slots[i] || B.grow(); const n = B.slots[i], own = n.blocks.map(b => piece(b, n)); n.blocks = []; draws(own, 1); if (own[0]) own[0].gap = GAP; pour(B, i, [...next, ...own], n.top); }
  if (!next.length) { pour(B, 0, l, y); return { fits: !B.moved.length }; } const was = B.slots.length; if (l.length) pour(B, 0, l, y); if (B.moved.length || B.slots.length > was) throw new Error('What stays does not fit on the page either: send more blocks on with to_next'); after(); return { fits: true };
}
// A picture at the right of the words of a block, which wrap earlier. Gives what replaces the block, or null when the block is no plain text.
export function beside(col, t, img, width) {
  const b = col.blocks[t.b], thin = z => z.l.every(e => e.i.t === 'shape' && e.b.h < 12); if (!b) return null; let n = 0; if (b.size) { n = 1; while (b.bands[n] && thin(b.bands[n])) n++; } const top = b.bands.slice(0, n), rows = b.bands.slice(n), ratio = img.w / img.h, X = col.x + col.w; if (!rows.length || rows.flatMap(z => z.l).some(({ i, b: v }) => !(i.t === 'text' && i.align !== 'center' && !i.rot || i.t === 'shape' && (v.h < 12 || v.w < 70 && v.h < 70) || i.t === 'stroke' && i.pen === 'marker'))) return null;
  const set = pw => { const edge = X - pw - 28, out = top.flatMap(z => z.l.map(e => [e.z, e.i])); let e = rows[0].y; for (let k = 0; k < rows.length; k++) { const z = rows[k]; if (k) e += Math.max(2, z.y - low(rows[k - 1])); const dy = e - z.y, l = z.l.map(({ i, z: n }) => { const m = K.transform(i, { dy }); return [n, m.t !== 'text' || m.x + m.w <= edge ? m : edge - m.x < 170 ? null : { ...m, w: edge - m.x }]; }); if (l.some(m => !m[1])) return null; out.push(...l); e = Math.max(...l.map(m => low(box(m[1])))); } return { out: out.sort((a, b) => a[0] - b[0]).map(m => m[1]), h: e - rows[0].y }; };
  for (let pw = Math.min(width || col.w * .42, col.w * .6), k = 0; k < 6 && pw >= 170; k++, pw *= .86) { const r = set(pw), ph = pw / ratio; if (!r || ph > Math.max(r.h * 1.5, 230) && k < 5 && !width) continue; const y = rows[0].y + 4, h = Math.max(rows[0].y + r.h, y + ph) - b.y; return { h, w: pw, items: r.out.map(i => K.transform(i, { dx: -col.x, dy: -b.y })), pic: { x: X - pw - col.x, y: y - b.y, w: pw, h: ph } }; } return null;
}
// The items of every page that changed. order: all pages of the notebook as they will stand, for the page numbers (2 / 5) that designed pages have.
export function finish(B, order) {
  const pages = new Map(); for (const t of B.list) { const p = t.p, l = p.items.filter(i => !B.gone.has(i.id)).map(i => B.out.get(i.id) || i), add = B.add.get(p.id) || []; if (t.made || add.length || l.some((i, k) => i !== p.items[k]) || l.length !== p.items.length) pages.set(p.id, [...l, ...add]); }
  if (!B.fresh.length || !B.designed) return pages; const made = new Set(B.fresh.map(f => f.page.id)), no = p => { for (const i of p.items) { const m = isText(i) && NUMBER.exec(i.text); if (m && i.y > p.h - 92) return m; } return null; }, own = no(B.first.p), at = order.indexOf(B.first.p); let run = B.list.map(t => t.p);
  if (own) { run = [B.first.p]; for (const step of [-1, 1]) for (let k = at + step, want = +own[1] + step; order[k]; k += step) { if (made.has(order[k].id)) { run.push(order[k]); continue; } const m = no(order[k]); if (m && m[2] === own[2] && +m[1] === want) { run.push(order[k]); want += step; } else if (m) break; } } else if (B.list.some(t => !t.made && no(t.p))) return pages;
  run = order.filter(p => run.includes(p)); run.forEach((p, k) => { const l = pages.get(p.id) || p.items, s = `${k + 1} / ${run.length}`, i = l.findIndex(i => isText(i) && NUMBER.test(i.text) && i.y > p.h - 92); pages.set(p.id, i >= 0 ? l.with(i, { ...l[i], text: s }) : [...l, footer(s, p.w, p.h, B.ink)]); }); return pages;
}
