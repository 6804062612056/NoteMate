// The looks of a page that should feel made by a person: pen lines that are not quite straight, words marked with a highlighter, taped pictures, stickers, and no coloured box round everything.
// design.js lays the blocks out; here is how each of them is drawn. L.draw: hand (notes, cornell), mag (magazine) or scrap (scrapbook). L.neat: straight lines instead of drawn ones.
import { uid } from './store.js';
import * as K from './ink.js';
import * as Stickers from './stickers.js';

const one = v => Math.round(v * 10) / 10, TAPES = ['tape-yellow', 'tape-grid', 'tape-heart', 'tape-leaf', 'tape-wave', 'tape-plaid', 'tape-kraft', 'tape-star'].map(n => 'stk:tape/' + n);
const wob = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; // the same number gives the same wobble, so a page comes out alike each time it is laid out
export const pen = (l, c, w = 3, kind = 'ball') => ({ id: uid('i'), t: 'stroke', ink: 2, pen: kind, c, w, p: l.flatMap(([x, y]) => [one(x), one(y), .5]) });
export const mark = (x, y, w, size, c) => pen([[x + size * .2, y], [x + w / 2, y + .6], [Math.max(x + size * .3, x + w - size * .2), y]], c, size * .82, 'marker');
export const sticker = (s, x, y, size, a = 0) => { const k = size / Math.max(s.w, s.h), i = { id: uid('i'), t: 'img', x, y, w: s.w * k, h: s.h * k, src: s.id }; return a ? { ...i, rot: a } : i; };
function loop(x, y, w, h, c, lw = 3) { // a box drawn by hand, whose end runs a little past its beginning
  const r = Math.min(14, h / 3), l = [], go = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 90)); for (let i = 0; i <= n; i++) { const s = l.length + w + h; l.push([x0 + (x1 - x0) * i / n + wob(s) * 1.3, y0 + (y1 - y0) * i / n + wob(s + 9) * 1.3]); } };
  go(x + r + 6, y + 1, x + w - r, y); go(x + w, y + r, x + w - 1, y + h - r); go(x + w - r, y + h, x + r, y + h - 1); go(x, y + h - r, x + 1, y + r); l.push([x + r * .5, y + r * .35], [x + r + 4, y - 2], [x + r + 30, y - 3]); return pen(l, c, lw);
}
function round(cx, cy, r, c, lw = 2.6) { const l = []; for (let k = 0; k <= 15; k++) { const a = (-100 + k * 27) * Math.PI / 180, q = r * (1 + wob(cx + k) * .035 - k * .003); l.push([cx + q * Math.cos(a), cy + q * .96 * Math.sin(a)]); } return pen(l, c, lw); }
const under = (x, y, w, c, lw = 3) => pen([[x, y + 1], [x + w * .3, y - 1.4], [x + w * .65, y + 1.6], [x + w, y - .6]], c, lw);

// ctx: the helpers of design.js for one look
export function drawn(ctx) {
  const { L, T, words, rect, disc, line, strong, pale, clear, say, high, on, dark, SZ, ground, sit } = ctx, G = L.grid, D = L.draw, big = L.big || L.font, sheet = dark ? '#2f323d' : '#fffefa', shade = dark ? '#00000055' : '#0000001a';
  const lights = L.lights || ['#ffe44d', '#ffb0d0', '#a5e59a', '#9ad7ff'], light = k => lights[k % lights.length], tapes = (L.tapes || TAPES), tape = (k, cx, y, a = 0, w = 118) => ({ id: uid('i'), t: 'img', x: cx - w / 2, y, w, h: w * 44 / 170, src: tapes[Math.abs(k) % tapes.length], rot: a });
  const paper = (x, y, w, h, c = sheet) => [rect(x + 4, y + 6, w, h, shade, 3), rect(x, y, w, h, c, 3, dark ? L.line : '#0000001f', 1)], frame = (x, y, w, h, c, lw) => [...(G ? [rect(x, y, w, h, ground, 8)] : []), L.neat ? rect(x, y, w, h, null, 8, c, 2) : loop(x, y, w, h, c, lw)]; // on ruled paper the lines do not go through the words in it
  const width = i => Math.min(i.w, K.union([i]).w);
  // A small box, as in a flow, a tree or round a formula. solid: the one in the middle
  const cell = (x, y, w, h, i, solid) => D === 'scrap' ? paper(x, y, w, h, solid ? pale(i) : sheet) : D === 'mag' ? solid ? [rect(x, y, w, h, strong(0), 0)] : [rect(x, y, w, h, pale(i), 0), rect(x, y, w, 4, strong(i), 0)] : frame(x, y, w, h, clear(i)).flatMap((f, k, l) => solid && k === l.length - 1 ? [mark(x + 8, y + h / 2, w - 16, Math.min(46, h * .8), light(i)), f] : [f]);
  const bar = (x, y, w, h, i) => D === 'hand' ? [rect(x, y, w, h, light(i), 0), rect(x, y, w, h, null, 0, clear(i), 2)] : [rect(x, y, w, h, strong(D === 'mag' ? 0 : i), 0)];
  const word = (i, solid) => D === 'mag' && solid ? on(strong(0)) : solid ? L.ink : clear(i); // the colour of the words in it
  const bullet = (x, y, size, c, k = 0) => D === 'mag' ? rect(x - 4, y - 4, 8, 8, c, 0) : D === 'scrap' ? disc(x, y, 5, c) : pen([[x - 7, y + wob(k + y) * 1.2], [x + 6, y + wob(k + y + 3) * 1.2]], c, 3.4);
  const number = (n, k, y) => D === 'mag' ? [T(String(n), 0, y - 12, 54, { size: 44, b: true, c: strong(0), font: big })] : D === 'scrap' ? [disc(22, y + 22, 21, pale(k), strong(k), 2), T(String(n), 0, y + 5, 44, { size: 23, b: true, align: 'center', c: clear(k) })] : [L.neat ? disc(22, y + 21, 18, null, clear(k), 2.4) : round(22, y + 21, 19, clear(k)), T(String(n), 0, y + 4, 44, { size: 23, b: true, align: 'center', c: clear(k) })];
  const row = 40, lift = sit; // on ruled paper the words stand on the lines

  const kinds = {
    heading(b, w, o = {}) {
      const s = b.stk, t = say(b.text || b.title), k = b.k || 0; if (!t) return { h: 0, items: [] };
      if (L.side && !o.flat) { const i = T(t, 0, lift(25), L.side - 24, { size: 25, b: true, c: clear(k), font: big }); return { side: true, h: high(i), items: [i, ...(s ? [sticker(s, 20, lift(25) + high(i) + 6, 84, wob(k + 2) * .08)] : [])].filter(Boolean), reach: high(i) + (s ? 96 : 0) }; }
      if (D === 'mag') { const i = T(t, 0, 16, w - (s ? 90 : 0), { size: 38, b: true, font: big }), h = 16 + high(i); return { h, items: [line([0, 0, w, 0], L.ink, 1.5), rect(0, 0, 64, 6, strong(0), 0), i, ...(s ? [sticker(s, w - 78, 14, 72)] : [])] }; }
      const size = L.grid ? 35 : 34, i = T(t, D === 'scrap' ? 18 : 0, lift(size), w - (s ? 100 : 10), { size, b: true, font: big }), h = L.grid ? Math.max(row, Math.ceil(high(i) / row - .4) * row) : high(i), W = width(i), runs = K.textRuns(i), x = Math.max(...runs.map(r => r.x + r.w));
      return { h, items: [...runs.map(r => mark(r.x - 6, r.y + r.h * .62, r.w + 12, size * .74, light(k))), i, ...(s ? [sticker(s, Math.min(w - 76, x + 16), i.y + high(i) / 2 - (G ? 44 : 39), G ? 68 : 74, wob(k + W) * .14)] : [])] };
    },
    box(b, w, least = 0) {
      const kind = b.kind || 'key', t = say(b.title), k = { key: 0, note: 3, warn: 1, example: 2, tip: 2 }[kind] ?? 0, red = dark ? '#ff8f8f' : '#cf2438';
      if (D === 'mag') { const quote = kind === 'key', h1 = t ? T(t, 26, 2, w - 26, { b: true, size: 20, c: strong(0) }) : null, r = words(b, 26, h1 ? high(h1) + 4 : 0, w - 26, { size: quote ? 27 : 22, ...(quote ? { font: big } : {}) }), h = Math.max(least, r.y + 6); return { h, stretch: true, items: [rect(0, 2, kind === 'warn' ? 10 : 5, h - 4, kind === 'note' ? L.soft : strong(0), 0), h1, ...r.out].filter(Boolean) }; }
      if (D === 'scrap') { const h1 = t ? T(t, 24, 26, w - 48, { b: true, size: 26, c: kind === 'warn' ? red : clear(k), font: big }) : null, r = words(b, 24, h1 ? 28 + high(h1) : 30, w - 48), h = Math.max(least, r.y + 22); return { h, stretch: true, items: [...paper(0, 8, w - 4, h - 14, kind === 'key' ? pale(k) : sheet), tape(k + t.length, kind === 'key' ? w / 2 : 70, 0, wob(w + h) * .05), h1, ...r.out].filter(Boolean) }; }
      if (kind === 'key') { const c = dark ? '#4a4427' : '#fff3b0', h1 = t ? T(t, 24, 24, w - 48, { b: true, size: 26, font: big }) : null, r = words(b, 24, h1 ? 26 + high(h1) : 28, w - 48, { size: 24 }), h = Math.max(least, r.y + 22), f = 22; return { h, stretch: true, items: [rect(4, 14, w - 6, h - 16, shade, 2), { id: uid('i'), t: 'shape', k: 'poly', c, w: 0, fill: c, dash: false, p: [0, 8, w - 4, 8, w - 4, h - 6 - f, w - 4 - f, h - 6, 0, h - 6].map(one) }, { id: uid('i'), t: 'shape', k: 'poly', c, w: 0, fill: dark ? '#6b6237' : '#ecd36a', dash: false, p: [w - 4, h - 6 - f, w - 4 - f, h - 6, w - 4 - f, h - 6 - f].map(one) }, tape(k + t.length, w / 2, -4, wob(w) * .04), h1, ...r.out].filter(Boolean) }; }
      if (kind === 'example' || kind === 'tip') { const h1 = t ? T(t, 38, 0, w - 38, { b: true, size: G ? SZ : 25, c: clear(k), font: big }) : null, r = words(b, 38, h1 ? high(h1) : 0, w - 38, { size: G ? SZ : 24 }), h = Math.max(G ? 0 : least, r.y + 4), m = h / 2; return { h, items: [L.neat ? line([14, 2, 14, h - 2], clear(k), 3) : pen([[26, 3], [16, 8], [15, m * .5], [14, m - 12], [3, m], [14, m + 12], [15, m * 1.5], [16, h - 8], [26, h - 3]], clear(k), 3), h1, ...r.out].filter(Boolean) }; }
      const c = kind === 'warn' ? red : clear(k), h1 = t ? T(t, 24, 16, w - 48, { b: true, size: 25, c, font: big }) : null, r = words(b, 24, h1 ? 18 + high(h1) : 18, w - 48, { size: 24 }), h = Math.max(least, r.y + 18); return { h, stretch: true, items: [...(kind === 'warn' ? frame(3, 4, w - 6, h - 8, c, 3.4) : [rect(3, 4, w - 6, h - 8, G ? ground : null, 12, c, 2, true)]), h1, ...r.out].filter(Boolean) };
    },
    cards(b, w) {
      const l = (b.cards || []).filter(c => c.title || c.text || c.items?.length), n = l.length, cols = w < 560 ? 1 : w < 760 || n === 2 || n === 4 ? Math.min(n, 2) : Math.min(n, 3), gap = D === 'scrap' ? 22 : 40, items = []; let y = 0; const h0 = say(b.title); if (h0) { const i = T(h0, 0, 0, w, { b: true, size: G ? SZ : 26, font: big }); items.push(i); y = high(i) + (G ? 0 : 10); }
      for (let k = 0; k < n; k += cols) {
        const some = l.slice(k, k + cols), cw = (w - (some.length - 1) * gap) / some.length, pad = D === 'scrap' ? 20 : 0, down = D === 'scrap' ? 24 : D === 'mag' ? 14 : 0;
        const row = some.map((c, j) => { const t = k + j, x = j * (cw + gap), h1 = say(c.title) ? T(say(c.title), x + pad, y + down, cw - pad * 2, { b: true, size: G ? SZ : 25, c: D === 'mag' ? L.ink : clear(t), font: big }) : null, r = words(c, x + pad, y + down + (h1 ? high(h1) + (G ? 0 : 6) : 0), cw - pad * 2, { size: G ? SZ : 22 }); return { x, t, h1, r }; }), h = Math.max(...row.map(c => (c.r.out.length ? c.r.y : y + down + (c.h1 ? high(c.h1) : 0)) - y)) + (D === 'scrap' ? 24 : 4);
        row.forEach((c, j) => { if (D === 'scrap') items.push(...paper(c.x, y + 8, cw, h - 10, c.t % 2 ? pale(c.t) : sheet), tape(c.t + 1, c.x + cw / 2, y - 2, wob(c.t + cw) * .06, 96)); else if (D === 'mag') items.push(rect(c.x, y, cw, 4, strong(c.t), 0)); else { if (c.h1) items.push(L.neat ? line([c.x, y + high(c.h1) - (G ? 5 : -1), c.x + cw - 8, y + high(c.h1) - (G ? 5 : -1)], clear(c.t), 2) : under(c.x, y + high(c.h1) - (G ? 5 : -1), Math.min(cw - 8, width(c.h1) + 10), clear(c.t))); if (j) items.push(line([c.x - gap / 2, y + 4, c.x - gap / 2, y + h - 4], L.line, 2, 'line', true)); } if (c.h1) items.push(c.h1); items.push(...c.r.out); }); y = G ? Math.ceil((y + h + 12) / 40) * 40 : y + h + 24;
      } return { h: y - (G ? 30 : 24), items };
    },
    picture(b, w, most = L.side ? 360 : D === 'mag' ? 560 : 470) {
      const p = b.img, cap = say(b.text || b.title), from = p.credit && { credit: p.credit };
      if (D === 'mag' || L.neat) { const k = Math.min(w / p.w, most / p.h, 2.2), pw = p.w * k, ph = p.h * k, x = L.neat ? 0 : Math.max(0, w - pw) * (b.left ? 0 : 1), t = cap ? T(cap, x, ph + 8, pw, { size: 18, c: L.soft }) : null, y = ph + (t ? 8 + high(t) : 4); return { h: y, items: [{ id: uid('i'), t: 'img', x, y: 0, w: pw, h: ph, src: p.src, ...from }, ...(L.neat ? [rect(x, 0, pw, ph, null, 0, L.line, 1.5)] : []), t].filter(Boolean) }; }
      const f = 14, k = Math.min((w - f * 2 - 12) / p.w, most / p.h, 2.2), pw = p.w * k, ph = p.h * k, W = pw + f * 2, x = (w - W) / 2, t = cap ? T(cap, x + 10, 20 + f + ph + 6, W - 20, { size: 20, align: 'center', c: dark ? L.ink : '#3b3b46', font: big }) : null, y = 20 + f + ph + (t ? 8 + high(t) : f), h = y + 6, a = wob(pw + ph) * .017, o = { a, ox: w / 2, oy: h / 2 };
      return { h: h + 10, items: [...[rect(x + 4, 24, W, h - 20, shade, 2), rect(x, 18, W, h - 18, sheet, 2, dark ? L.line : '#d8dbe4', 1), { id: uid('i'), t: 'img', x: x + f, y: 18 + f, w: pw, h: ph, src: p.src, ...from }, t].filter(Boolean).map(i => K.transform(i, o)), tape(Math.round(pw), w / 2, 4, a + wob(ph) * .05)] };
    },
    divider(b, w) { const s = b.stk || Stickers.match(D === 'scrap' ? 'line-leaf' : 'line-wave'), W = Math.min(w, 520), h = W * s.h / s.w; return D === 'mag' && !b.stk ? { h: 6, items: [line([w * .35, 3, w * .65, 3], L.line, 2)] } : { h, items: [{ id: uid('i'), t: 'img', x: (w - W) / 2, y: 0, w: W, h, src: s.id }] }; },
  };
  // The head of the first page. stks: stickers beside the title
  function top(title, sub, w, stks = []) {
    const m = L.left || 60, right = stks.length ? 76 + Math.min(3, stks.length) * 50 : 0, fit = (size, least, o) => { let t; do { t = T(title, o.x, o.y, o.w, { size, b: true, font: big, ...o.more }); size -= 2; } while (size >= least && K.layout(t).lines.length > 1); return t; }, group = (x, y, s = 108, to = -1) => stks.slice(0, 3).map((q, i) => sticker(q, x + (i ? to < 0 ? 10 - i * 60 : s - 46 + i * 58 : 0), y + (i ? i % 2 ? 46 : 14 : 0), i ? s * .5 : s, [.09, -.16, .12][i]));
    if (L.side) { const t = fit(sub ? 36 : 44, 28, { x: 50, y: sub ? 20 : 34, w: w - 110 - right }), s = sub ? T(sub, 50, t.y + high(t) - 4, w - 110 - right, { size: 18, c: L.soft }) : null; const over = Math.max(0, t.y + high(t) + (s ? high(s) - 6 : 0) - 112); return { h: 136.2 + Math.ceil(over / row) * row, items: [t, s, ...group(w - 150, 8, 92)].filter(Boolean) }; }
    if (D === 'mag') { const t = fit(76, 44, { x: m, y: 74, w: w - m * 2 - right }), s = sub ? T(sub, m, t.y + high(t) + 4, w - m * 2 - right, { size: 24, c: L.soft }) : null, y = t.y + high(t) + (s ? 8 + high(s) : 8); return { h: y + 44, items: [rect(m, 52, 96, 9, strong(0), 0), t, s, ...group(w - m - 118, 48, 118)].filter(Boolean) }; }
    if (D === 'scrap') { const t = fit(52, 34, { x: m + 40, y: 68, w: w - m * 2 - 80 - right }), s = sub ? T(sub, m + 40, t.y + high(t) - 2, w - m * 2 - 80 - right, { size: 22, c: L.soft }) : null, W = Math.min(w - m * 2 - right * .5, Math.max(width(t), s ? width(s) : 0) + 92), h = t.y + high(t) + (s ? high(s) - 2 : 0) + 16 - 52; return { h: 52 + h + 40, items: [...paper(m, 52, W, h), tape(1, m + 44, 40, -.22, 110), tape(1, m + W - 40, 40, .2, 110), t, s, ...group(m + W - 26, 34, 112, 1)].filter(Boolean) }; }
    const t = fit(60, 38, { x: m, y: 34, w: w - m - 50 - right }), W = width(t), y = t.y + high(t), s = sub ? T(sub, m, L.grid ? 96.2 + Math.ceil(Math.max(0, y - 100) / row) * row : y + 6, w - m - 50 - right, { size: 24, c: L.soft }) : null; return { h: s ? s.y + high(s) + 22 : y + (K.layout(t).lines.length > 1 ? 46 : 26), items: [mark(m - 8, y - 22, W + 16, 26, light(0)), t, s, ...group(w - 164, 14, 112)].filter(Boolean) };
  }
  return { kinds, top, cell, bar, word, bullet, number, big };
}
