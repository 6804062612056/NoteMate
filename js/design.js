// Pages that look designed. The AI gives only the content, as blocks; here every block becomes boxes, tables, diagrams and text with a place, a size and colours, and goes on to as many pages as it needs.
// What comes out are ordinary items of a page, so all of it can be moved, changed and written on.
import { uid } from './store.js';
import * as K from './ink.js';
import { contrast } from './looks.js';
import { plain } from './tex.js';
import { drawn, sticker } from './handmade.js';

// tones: [strong, pale], used in turn. The first is the main colour.
// draw: made to look written and stuck together by a person, see handmade.js. big: the font of titles. grid: words stand on the ruled lines, 40 apart. side: headings stand in a column at the left.
export const LOOKS = {
  notes: { name: 'โน้ตนักเรียน', draw: 'hand', font: 'Itim', big: 'Sriracha', paper: 'ruled', color: 'white', ink: '#23263a', soft: '#6a6f86', line: '#c3cadb', left: 130, grid: 96.2, size: 80 / 3, tones: [['#2456c9', '#e6eeff'], ['#d02f6b', '#ffe6f0'], ['#2b8a3e', '#e5f6e8'], ['#c85f0a', '#fff0e0']] },
  magazine: { name: 'นิตยสาร', draw: 'mag', font: 'Sarabun', big: 'Trirong', paper: 'blank', color: 'white', ink: '#17181c', soft: '#6b6d75', line: '#d6d6d9', tones: [['#c8102e', '#f8eeef'], ['#17181c', '#f1f1f2']] },
  scrapbook: { name: 'สมุดภาพ', draw: 'scrap', font: 'Mali', big: 'Itim', paper: 'dots', color: 'yellow', ink: '#40342b', soft: '#80705f', line: '#d9cbb4', tones: [['#a2573a', '#f9e4d6'], ['#4b7d58', '#e2f0df'], ['#b34a68', '#fae1e8'], ['#456f95', '#dfebf6']] },
  cornell: { name: 'คอร์เนลล์', draw: 'hand', neat: true, font: 'IBM Plex Sans Thai Looped', paper: 'cornell', color: 'white', ink: '#1f2433', soft: '#646b7e', line: '#c9d0df', left: 50, side: 250, grid: 136.2, size: 80 / 3, tones: [['#1f4e9c', '#e8effb'], ['#b3261e', '#fdecea'], ['#27694a', '#e6f3ec']] },
  modern: { name: 'ทันสมัย', font: 'sans', paper: 'blank', color: 'white', ink: '#1b1e28', soft: '#5a6070', line: '#d5d9e4', head: 'band', r: 16, tones: [['#2447f9', '#e9edff'], ['#0b7a5b', '#e3f5ee'], ['#c2410c', '#fff0e6'], ['#7b2fd0', '#f3eaff'], ['#b4235a', '#ffe9f1']] },
  pastel: { name: 'พาสเทล', font: 'Mali', paper: 'dots', color: 'white', ink: '#3b2f45', soft: '#6d5f78', line: '#e6d9ea', head: 'cloud', r: 26, tones: [['#b83280', '#ffe3f1'], ['#2b7a99', '#ddf3fb'], ['#2f7d4f', '#dff5e5'], ['#5b53b8', '#e8e6ff'], ['#b04a12', '#ffe8d6']] },
  notebook: { name: 'สมุดจดมือ', font: 'Mali', paper: 'grid', color: 'white', ink: '#22264a', soft: '#5b5f7d', line: '#b9c0d8', head: 'marker', r: 10, sketch: true, tones: [['#1f4fbf', '#eaf1ff'], ['#6b3fb0', '#f3ecff'], ['#1f7a45', '#e8f7ec'], ['#9a5b00', '#fff5d6'], ['#c0322b', '#ffeceb']] },
  formal: { name: 'ทางการ', font: 'Sarabun', paper: 'blank', color: 'white', ink: '#1c2230', soft: '#565e70', line: '#c4cad6', head: 'rule', r: 4, tones: [['#1f3a68', '#edf1f8'], ['#5d4a1f', '#f7f2e4'], ['#27594a', '#e9f3ef'], ['#404858', '#eff1f5'], ['#7d2a37', '#f8ecee']] },
  dark: { name: 'กระดานมืด', font: 'sans', paper: 'blank', color: 'dark', ink: '#f2f3f7', soft: '#b3b8c7', line: '#4a4f5e', head: 'band', r: 16, tones: [['#8ea2ff', '#2e3350'], ['#5fd6ac', '#27403a'], ['#ffb86b', '#443728'], ['#d3a6ff', '#3c3050'], ['#ff93b5', '#472d38']] },
};
export const TYPES = ['heading', 'text', 'points', 'box', 'formula', 'cards', 'table', 'steps', 'flow', 'tree', 'chart', 'picture', 'divider'];
const SIZE = 23, GAP = 26;
const on = c => contrast('#ffffff', c) >= 4 ? '#ffffff' : '#15161b', one = v => Math.round(v * 10) / 10, say = v => plain(String(v ?? '')).replace(/\*\*(.+?)\*\*|__(.+?)__/g, '$1$2').replace(/^\s*(#{1,6}|[-•*])\s+/gm, '').trim(); // no Markdown marks on a page
const text = (t, x, y, w, o) => ({ id: uid('i'), t: 'text', x, y, w, text: t, size: SIZE, c: '#000000', font: 'sans', b: false, align: 'left', ...o }), high = i => K.layout(i).h;
const line = (p, c, w = 2, k = 'line', dash = false) => ({ id: uid('i'), t: 'shape', k, c, w, fill: null, dash, p: p.map(one) });
function rect(x, y, w, h, fill, r = 14, c, lw = 0, dash = false) { // c, lw: its outline
  r = Math.min(r, w / 2, h / 2); const p = [], arc = (X, Y, from) => { for (let k = 0; k <= 5; k++) { const a = (from + k * 18) * Math.PI / 180; p.push(one(X + r * Math.cos(a)), one(Y + r * Math.sin(a))); } };
  if (r < 1) p.push(x, y, x + w, y, x + w, y + h, x, y + h); else { arc(x + w - r, y + r, -90); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, 90); arc(x + r, y + r, 180); } return { id: uid('i'), t: 'shape', k: 'poly', c: c || fill, w: lw, fill, dash, p: p.map(one) };
}
const disc = (x, y, r, fill, c, lw = 0) => ({ id: uid('i'), t: 'shape', k: 'ellipse', c: c || fill, w: lw, fill, dash: false, p: [x, y, x + r, y, x, y + r].map(one) });

// The line at the top of the second page and those after it, and the number at the bottom.
export function runner(title, w, { font, c, ink = c }) { const m = 60, t = text(say(title), m, 34, w - m * 2, { size: 19, b: true, c: ink, font }), l = K.layout(t).lines; if (l.length > 1) t.text = l[0] + '…'; return [t, line([m, 70, w - m, 70], c, 2.5)]; }
export const footer = (s, w, h, { font, soft }) => text(s, 60, h - 46, w - 120, { size: 17, align: 'center', c: soft, font });
// The look that a page was made with, as far as its colours and fonts tell, so that what is added later goes with it.
export function guess(p) {
  if (p.design && LOOKS[p.design.look]) return p.design; const dark = K.isDark(p), has = new Set(p.items.flatMap(i => [i.c, i.fill]).filter(Boolean)), fonts = new Map(); for (const i of p.items) if (i.t === 'text') fonts.set(i.font, (fonts.get(i.font) || 0) + i.text.length); const font = [...fonts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const score = L => (L.font === font ? 2 : 0) + L.tones.flat().filter(c => has.has(c)).length + (has.has(L.ink) ? 2 : 0) + (has.has(L.line) ? 1 : 0), [look, L] = Object.entries(LOOKS).filter(([, L]) => !L.draw && (L.color === 'dark') === dark).sort((a, b) => score(b[1]) - score(a[1]))[0];
  const main = has.has(L.tones[0][0]) || score(L) < 4 ? null : p.items.find(i => i.t === 'shape' && /^#[0-9a-f]{6}$/i.test(i.fill || '') && (i.k === 'ellipse' || L.head === 'band') && !L.tones.flat().includes(i.fill))?.fill || null; return { look, color: main, unsure: score(L) < 6, font: score(L) < 6 && font || null }; // unsure: nothing but plain writing, and font is the one it is typed in
}

const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const fit = (c, bg, least) => { const to = contrast('#ffffff', bg) > 4 ? '#ffffff' : '#000000'; for (let k = 0; k < 1; k += .08) { const v = mix(c, to, k); if (contrast(v, bg) >= least) return v; } return to; }; // the colour, darker or lighter until it can be read there
// color: another main colour. more: what the person asked for on top of the look: { colors, paper (white, yellow, dark), font, big }
export function maker(look, color, more = {}) {
  let L = LOOKS[look] || LOOKS.modern; if (more.font) L = { ...L, font: more.font, big: more.big || more.font }; else if (more.big) L = { ...L, big: more.big };
  if (more.paper && more.paper !== L.color) { const d = more.paper === 'dark', was = L.color === 'dark'; L = { ...L, color: more.paper, ...(d === was ? {} : d ? { ink: '#f2f3f7', soft: '#b3b8c7', line: '#4a4f5e', tones: L.tones.map(([c]) => [fit(c, '#22242b', 5), mix(c, '#22242b', .72)]) } : { ink: '#1b1e28', soft: '#5a6070', line: '#d5d9e4', tones: L.tones.map(([c]) => [fit(c, '#ffffff', 4.2), mix(c, '#ffffff', .88)]) }) }; }
  if (more.plain) { const r = more.plain === 'ruled', hand = r && L.draw === 'hand'; L = { ...L, grid: hand ? 96.2 : 0, side: 0, left: hand ? 130 : 0, size: r ? 80 / 3 : 0 }; } // on paper that is not the one of the look
  const dark = L.color === 'dark', ground = K.PAPER_COLORS[L.color], all = more.colors?.length ? more.colors.slice(0, 5) : null; if (all) { L = { ...L, tones: all.map(c => [dark ? fit(c, ground, 4) : c, mix(c, ground, dark ? .72 : .86)]), lights: all.map(c => dark ? c : mix(c, '#ffffff', .35)) }; color = null; }
  const tones = L.tones.map(t => [...t]); if (color) { const v = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), to = dark ? [34, 36, 43] : [255, 255, 255], k = dark ? .72 : .89; tones[0] = [color, '#' + v.map((a, i) => Math.round(a + (to[i] - a) * k).toString(16).padStart(2, '0')).join('')]; }
  const strong = i => tones[i % tones.length][0], pale = i => tones[i % tones.length][1], readable = i => contrast(strong(i), pale(i)) >= 3.6 ? strong(i) : L.ink, T = (t, x, y, w, o) => text(t, x, y, w, { c: L.ink, font: L.font, ...o }), clear = i => fit(strong(i), ground, 4), D = L.draw, SZ = L.size || SIZE, G = L.grid, R = L.r ?? 6, sit = size => G ? 28.8 - size * 1.08 : 0; // sit: how far down words of that size go to stand on the line
  const frame = (x, y, w, h, i) => L.sketch ? rect(x, y, w, h, pale(i), L.r, strong(i), 2, true) : L.head === 'rule' ? rect(x, y, w, h, pale(i), L.r, L.line, 1.5) : rect(x, y, w, h, pale(i), L.r);
  // **words** become a stroke of the highlighter behind them, or a line under them. Gives what to draw before and after the text.
  const wide = (i, s) => s ? K.textRuns({ ...i, text: s + '.', w: 1e5, align: 'left' })[0].w - K.textRuns({ ...i, text: '.', w: 1e5, align: 'left' })[0].w : 0, lights = L.lights || ['#ffe44d', '#ffb0d0', '#a5e59a', '#9ad7ff'];
  function rich(v, x, y, w, o) {
    const at = []; let n = 0; const s = plain(String(v ?? '')).replace(/^\s*(#{1,6}|[-•*])\s+/gm, '').trim().split(/\*\*(.+?)\*\*/s).map((q, k) => { q = q.replace(/__(.+?)__/g, '$1'); if (k % 2) at.push([n, n + q.length]); n += q.length; return q; }).join(''), i = T(s, x, y, w, o), back = []; if (!at.length) return [i];
    const Q = K.layout(i); let from = 0; Q.lines.forEach((q, k) => { const a = Math.max(from, s.indexOf(q, from)), b = a + q.length; from = b; for (const [c, d] of at) { const e = Math.max(a, c), f = Math.min(b, d); if (f <= e) continue; const all = wide(i, q), left = x + (i.align === 'center' ? (w - all) / 2 : i.align === 'right' ? w - all : 0) + wide(i, q.slice(0, e - a)), W = wide(i, q.slice(e - a, f - a)), Y = y + k * Q.lh; back.push(D === 'mag' || L.head === 'rule' || L.head === 'band' ? line([left, Y + i.size * 1.32, left + W, Y + i.size * 1.32], strong(0), 2.5) : { id: uid('i'), t: 'stroke', ink: 2, pen: 'marker', c: lights[o?.mk ? o.mk % lights.length : 0], w: i.size * .84, p: [left + i.size * .16, Y + i.size * .82, .5, Math.max(left + i.size * .3, left + W - i.size * .16), Y + i.size * .82, .5].map(one) }); } });
    delete i.mk; return [...back, i];
  }
  // Words and points below each other. Gives the items and where they end.
  function words(b, x, y, w, o = {}) {
    const out = [], size = o.size || SZ, gap = L.grid && size === SZ ? 0 : 4, f = o.font ? { font: o.font } : {}, t = say(b.text); if (t) { const l = rich(b.text, x, y, w, { size, ...f, ...(o.align ? { align: o.align } : {}) }); out.push(...l); y += high(l.at(-1)) + gap; }
    for (const [k, v] of (b.items || []).filter(v => say(v)).entries()) { const l = rich(v, x + 24, y, w - 24, { size, ...f }), c = o.dot || (D ? clear(0) : strong(0)); out.push(D ? H.bullet(x + 9, y + size * .78, size, c, k) : disc(x + 9, y + size * .78, 4.5, c), ...l); y += high(l.at(-1)) + gap; } return { out, y: out.length ? y - gap : y };
  }
  const H = D ? drawn({ L, T, SZ, ground, sit, words, rect, disc, line, strong, pale, clear, say, high, on, dark }) : null;
  const SIGN = { key: ['★', 0, 'สำคัญ'], note: ['i', 1, 'เสริม'], warn: ['!', 4, 'ระวัง'], example: ['ตย', 2, 'ตัวอย่าง'], tip: ['✓', 3, 'เคล็ดลับ'] };
  const kinds = { // each gives { items, h } for a width, from 0, 0. least: at least this high
    heading: (b, w) => { const n = b.no, i = T(say(b.text || b.title), n ? 54 : 0, 0, w - (n ? 54 : 0), { size: 33, b: true, c: L.head === 'rule' ? strong(0) : L.ink }), hh = high(i); return { h: hh + 10, items: [...(n ? [L.r > 5 ? disc(20, 26, 20, strong(0)) : rect(0, 7, 40, 38, strong(0), 4), T(String(n), 0, 8, 40, { size: 24, b: true, align: 'center', c: on(strong(0)) })] : []), i, ...(L.head === 'marker' ? [{ id: uid('i'), t: 'stroke', ink: 2, pen: 'marker', c: '#ffe44d', w: 16, p: [n ? 58 : 6, 40, .5, Math.min(w, (n ? 54 : 0) + K.union([i]).w), 40, .5] }] : [line([0, hh + 6, w, hh + 6], L.line, 2)])] }; },
    text: (b, w) => { const t = say(b.title), h1 = t ? T(t, 0, 0, w, { b: true, size: L.grid ? SZ : 26, ...(D ? { c: clear(b.k || 0), font: H.big } : {}) }) : null, lead = D === 'mag' && b.lead ? { size: 28 } : {}, r = words(b, 0, h1 ? high(h1) + (L.grid ? 0 : 2) : 0, w, lead); return { h: r.y, items: [h1, ...r.out].filter(Boolean) }; },
    box: (b, w, least = 0) => {
      const [sign, i, name] = SIGN[b.kind] || SIGN.key, pad = 22, t = say(b.title) || name, big = [...sign].length > 1, head = T(t, pad + 46, 16, w - pad * 2 - 46, { b: true, size: 25, c: readable(i) }), r = words(b, pad, 16 + high(head) + 6, w - pad * 2, { dot: strong(i) }), h = Math.max(least, r.y + 20);
      return { h, stretch: true, items: [frame(0, 0, w, h, i), ...(L.head === 'rule' ? [rect(0, 0, 7, h, strong(i), 0)] : []), disc(pad + 16, 35, 17, strong(i)), T(sign, pad - 4, big ? 22 : 18.5, 40, { size: big ? 17 : 22, b: true, align: 'center', c: on(strong(i)), font: 'sans' }), head, ...r.out] };
    },
    formula: (b, w, least = 0) => {
      const t = say(b.title), h1 = t ? T(t, 20, 14, w - 40, { b: true, size: 22, align: 'center', c: D ? clear(0) : readable(0) }) : null; let y = h1 ? 14 + high(h1) : 16, size = 36; const f = () => T(say(b.text), 20, y, w - 40, { b: true, size, align: 'center' }); let i = f(); const rows = say(b.text).split('\n').length; while (size > 22 && K.layout(i).lines.length > rows) { size -= 2; i = f(); } y += high(i) + 2;
      const notes = (b.items || []).map(say).filter(Boolean).map(v => { const n = T(v, 20, y, w - 40, { size: 20, align: 'center', c: L.soft }); y += high(n); return n; }), h = Math.max(least, y + 16); return { h, stretch: true, items: [...(D ? D === 'mag' ? [line([0, 0, w, 0], L.ink, 1.5), line([0, h, w, h], L.ink, 1.5)] : H.cell(2, 2, w - 6, h - 4, 0) : [rect(0, 0, w, h, pale(0), L.r, strong(0), 2.5)]), h1, i, ...notes].filter(Boolean) };
    },
    cards: (b, w) => {
      const l = (b.cards || []).filter(c => c.title || c.text || c.items?.length), n = l.length, cols = w < 560 ? 1 : w < 760 || n === 2 || n === 4 ? Math.min(n, 2) : Math.min(n, 3), items = []; let y = 0; const h0 = say(b.title); if (h0) { const i = T(h0, 0, 0, w, { b: true, size: 26 }); items.push(i); y = high(i) + 8; }
      for (let k = 0; k < n; k += cols) {
        const some = l.slice(k, k + cols), cw = (w - (some.length - 1) * 18) / some.length, row = some.map((c, j) => { const t = k + j, x = j * (cw + 18), title = say(c.title), head = title ? T(title, x + 16, y + 9, cw - 32, { b: true, size: 23, c: L.sketch ? readable(t) : on(strong(t)), align: 'center' }) : null, hh = head ? high(head) + 18 : 0, r = words(c, x + 18, y + hh + 14, cw - 36, { size: 21, dot: strong(t) }); return { x, t, head, hh, r }; }), h = Math.max(...row.map(c => (c.r.out.length ? c.r.y + 18 : y + c.hh) - y));
        for (const c of row) items.push(frame(c.x, y, cw, h, c.t), ...(c.head ? [...(L.sketch ? [line([c.x + 14, y + c.hh, c.x + cw - 14, y + c.hh], strong(c.t), 2)] : [rect(c.x, y, cw, c.hh, strong(c.t), Math.min(L.r, c.hh / 2)), ...(h > c.hh + 4 ? [rect(c.x, y + c.hh / 2, cw, c.hh / 2, strong(c.t), 0)] : [])]), c.head] : []), ...c.r.out); y += h + 18;
      } return { h: y - 18, items };
    },
    table: (b, w) => {
      const rows = [b.header, ...(b.rows || [])].filter(r => r?.length).map(r => r.map(say)), head = !!b.header?.length, n = Math.max(1, ...rows.map(r => r.length)), snug = G && n < 5, size = snug ? SZ : n > 5 ? 17 : n > 3 ? 19 : 21, pad = n > 5 ? 8 : 12, items = [], need = Array.from({ length: n }, (_, k) => Math.max(...rows.map(r => Math.sqrt([...(r[k] || '')].length + 3)))), all = need.reduce((a, c) => a + c, 0), W = need.map(v => Math.max(v / all, .55 / n)), sum = W.reduce((a, c) => a + c, 0), at = [0]; W.forEach(v => at.push(at.at(-1) + v / sum * w));
      let y = 0; const h0 = say(b.title); if (h0) { const i = T(h0, 0, 0, w, { b: true, size: G ? SZ : 26 }); items.push(i); y = high(i) + (G ? 0 : 8); } const top = y;
      rows.forEach((r, k) => { const hd = head && !k, cells = r.slice(0, n).map((t, j) => t && T(t, at[j] + pad, y + (snug ? 0 : 8), at[j + 1] - at[j] - pad * 2, { size, b: hd || !j && n > 1, c: hd ? D ? clear(0) : on(strong(0)) : L.ink, ...(hd && D ? { font: H.big } : {}) })).filter(Boolean), h = Math.max(size * 1.5, ...cells.map(high)) + (snug ? 0 : 16); if (D) { if (hd) items.push(...(D === 'scrap' ? [rect(0, y, w, h, pale(0), 0)] : []), line([0, y + h - (snug ? 5 : 0), w, y + h - (snug ? 5 : 0)], D === 'mag' ? L.ink : clear(0), D === 'mag' ? 1.5 : 3)); } else if (hd) items.push(rect(0, y, w, h, strong(0), 0)); else if ((k + head) % 2) items.push(rect(0, y, w, h, pale(0), 0)); items.push(...cells); y += h; if (k < rows.length - 1 && !hd && !snug) items.push(line([0, y, w, y], L.line, 1)); }); if (G && !snug) items.unshift(rect(-6, top - 2, w + 12, y - top + 4, ground, 0));
      if (D !== 'mag') for (let j = 1; j < n; j++) items.push(line([at[j], top + (D ? 6 : 0), at[j], y - (D ? 4 : 0)], L.line, D ? 1.5 : 1)); if (D === 'scrap') items.unshift(rect(4, top + 6, w, y - top, '#0000001a', 2), rect(0, top, w, y - top, dark ? '#2f323d' : '#fffefa', 2, L.line, 1.5)); else if (D === 'mag') items.push(line([0, top, w, top], L.ink, 4), line([0, y, w, y], L.ink, 1.5)); else if (!D) items.push(rect(0, top, w, y - top, null, 0, strong(0), 2)); return { h: y + 2, items };
    },
    steps: (b, w) => {
      const items = []; let y = 0; const h0 = say(b.title); if (h0) { const i = T(h0, 0, 0, w, { b: true, size: G ? SZ : 26 }); items.push(i); y = high(i) + (G ? 0 : 8); } const l = b.cards?.length ? b.cards : (b.items || []).map(text => ({ text })), from = b.from || 0;
      l.forEach((c, k) => { const t = say(c.title), h1 = t ? T(t, 62, y + (G ? 0 : 2), w - 62, { b: true, size: G ? SZ : 24 }) : null, r = words(c, 62, h1 ? y + (G ? 0 : 2) + high(h1) : y + (G ? 0 : 4), w - 62, { size: G ? SZ : 22, dot: strong(k) }), end = Math.max(y + (G ? 40 : 44), r.y, h1 ? h1.y + high(h1) : 0) + (G ? 0 : 16); if (k < l.length - 1 && !D) items.push(line([22, y + 44, 22, end + 2], L.line, 3)); items.push(...(D ? H.number(from + k + 1, k, y) : [disc(22, y + 22, 21, strong(k)), T(String(from + k + 1), 0, y + 5, 44, { size: 23, b: true, align: 'center', c: on(strong(k)) })]), ...(h1 ? [h1] : []), ...r.out); y = end; }); return { h: y - (G ? 0 : 16), items };
    },
    flow: (b, w) => { // boxes joined by arrows; a full row turns back below
      const l = b.cards?.length ? b.cards : (b.items || []).map(title => ({ title })), items = [], h0 = say(b.title); let y = 0; if (h0) { const i = T(h0, 0, 0, w, { b: true, size: 26 }); items.push(i); y = high(i) + 10; } const n = l.length, cols = Math.max(1, Math.min(n, n === 4 && w < 860 ? 2 : Math.floor((w + 46) / 206))), cw = (w - (cols - 1) * 46) / cols; let last = null;
      for (let k = 0; k < n; k += cols) {
        const back = k / cols % 2 === 1, row = l.slice(k, k + cols).map((c, j) => { const x = (back ? cols - 1 - j : j) * (cw + 46), t = say(c.title), h1 = t ? T(t, x + 12, y + 14, cw - 24, { b: true, size: 22, align: 'center', c: D ? H.word(k + j) : readable(k + j), ...(D ? { font: H.big } : {}) }) : null, r = words({ text: c.text, items: c.items }, x + 14, y + 14 + (h1 ? high(h1) + 2 : 0), cw - 28, { size: 19, align: 'center', dot: strong(k + j) }); return { x, h1, r, t: k + j }; }), h = Math.max(66, ...row.map(c => (c.r.out.length ? c.r.y : y + 14 + high(c.h1 || T('ก', 0, 0, 99, {}))) + 14 - y));
        if (last) items.push(line([last.x + cw / 2, last.y + 4, last.x + cw / 2, y - 6], L.soft, 3, 'arrow')); row.forEach((c, j) => { const f = D ? H.cell(c.x, y, cw, h, c.t) : [rect(c.x, y, cw, h, pale(c.t), L.r, strong(c.t), 2.5)], dy = (h - ((c.r.out.length ? c.r.y : y + 14 + (c.h1 ? high(c.h1) : 0)) + 14 - y)) / 2; items.push(...f, ...[c.h1, ...c.r.out].filter(Boolean).map(i => K.transform(i, { dy }))); if (j < row.length - 1) items.push(line(back ? [c.x - 7, y + h / 2, c.x - 38, y + h / 2] : [c.x + cw + 7, y + h / 2, c.x + cw + 38, y + h / 2], L.soft, 3, 'arrow')); }); last = { x: row.at(-1).x, y: y + h }; y += h + 46;
      } return { h: y - 46, items };
    },
    tree: (b, w) => { // one thing and its branches
      const l = b.cards || [], n = l.length, root = say(b.title || b.text), items = []; if (!n) return kinds.box({ title: root }, w);
      if (n <= 4 && w / n >= 210) {
        const rt = T(root, 0, 12, w, { b: true, size: 26, align: 'center', c: D ? H.word(0, true) : on(strong(0)), ...(D ? { font: H.big } : {}) }), rw = Math.min(w, K.union([rt]).w + 60), rh = high(rt) + 24, cw = (w - (n - 1) * 18) / n, top = rh + 44, cs = l.map((c, k) => { const x = k * (cw + 18), h1 = say(c.title) ? T(say(c.title), x + 12, top + 12, cw - 24, { b: true, size: 22, align: 'center', c: D ? H.word(k) : readable(k) }) : null, r = words(c, x + 14, top + 12 + (h1 ? high(h1) + 4 : 0), cw - 28, { size: 19, dot: strong(k) }); return { x, h1, r }; }), h = Math.max(...cs.map(c => c.r.y)) + 16 - top, mid = k => cs[k].x + cw / 2;
        items.push(line([w / 2, rh, w / 2, rh + 22], L.soft, 3), ...(n > 1 ? [line([mid(0), rh + 22, mid(n - 1), rh + 22], L.soft, 3)] : []), ...(D ? H.cell((w - rw) / 2, 0, rw, rh, 0, true) : [rect((w - rw) / 2, 0, rw, rh, strong(0), L.r)]), rt); cs.forEach((c, k) => items.push(line([mid(k), rh + 22, mid(k), top], L.soft, 3), ...(D ? H.cell(c.x, top, cw, h, k) : [rect(c.x, top, cw, h, pale(k), L.r, strong(k), 2.5)]), ...(c.h1 ? [c.h1] : []), ...c.r.out)); return { h: top + h, items };
      }
      const rw = Math.min(210, w * .28), x = rw + 56, cw = w - x; let y = 0; const mids = []; l.forEach((c, k) => { const h1 = say(c.title) ? T(say(c.title), x + 16, y + 10, cw - 32, { b: true, size: 22, c: D ? H.word(k) : readable(k) }) : null, r = words(c, x + 16, y + 10 + (h1 ? high(h1) : 0), cw - 32, { size: 20, dot: strong(k) }), h = r.y + 12 - y; items.push(...(D ? H.cell(x, y, cw, h, k) : [rect(x, y, cw, h, pale(k), L.r, strong(k), 2)]), ...(h1 ? [h1] : []), ...r.out); mids.push(y + h / 2); y += h + 14; }); y -= 14;
      const rt = T(root, 12, 0, rw - 24, { b: true, size: 24, align: 'center', c: D ? H.word(0, true) : on(strong(0)) }), rh = high(rt) + 36, ry = Math.max(0, y / 2 - rh / 2), bus = rw + 28; return { h: Math.max(y, rh), items: [line([rw, ry + rh / 2, bus, ry + rh / 2], L.soft, 3), line([bus, Math.min(mids[0], ry + rh / 2), bus, Math.max(mids.at(-1), ry + rh / 2)], L.soft, 3), ...mids.map(m => line([bus, m, x, m], L.soft, 3)), ...(D ? H.cell(0, ry, rw, rh, 0, true) : [rect(0, ry, rw, rh, strong(0), L.r)]), { ...rt, y: ry + 18 }, ...items] };
    },
    chart: (b, w) => {
      const l = (b.items || []).map(say), v = (b.values || []).slice(0, l.length), most = Math.max(...v.map(Math.abs), 1e-9), items = [], lw = Math.min(w * .32, 260); let y = 0; const h0 = say(b.title); if (h0) { const i = T(h0, 0, 0, w, { b: true, size: G ? SZ : 26 }); items.push(i); y = high(i) + (G ? 0 : 10); } const top = y;
      v.forEach((n, k) => { const t = T(l[k], 0, y + (G ? sit(20) : 2), lw - 14, { size: 20, align: 'right' }), h = G ? Math.ceil((high(t) + sit(20)) / 40 - .1) * 40 - 8 : Math.max(38, high(t) + 4), bw = Math.max(6, Math.abs(n) / most * (w - lw - 110)); items.push(t, ...(D ? H.bar(lw, y + h / 2 - (G ? 12 : 14), bw, G ? 24 : 28, k) : [rect(lw, y + h / 2 - 14, bw, 28, strong(k), Math.min(8, R))]), T(`${n.toLocaleString('en-US')}${b.unit ? ' ' + say(b.unit) : ''}`, lw + bw + 10, G ? y + sit(20) : y + h / 2 - 16, 200, { size: 20, b: true })); y += h + 8; }); items.push(line([lw, top - 4, lw, y - 4], L.line, 2)); return { h: y, items };
    },
    picture: (b, w, most = 520) => { const p = b.img, k = Math.min(w / p.w, most / p.h, 2.2), pw = p.w * k, ph = p.h * k, x = (w - pw) / 2, cap = say(b.text || b.title), t = cap ? T(cap, 0, ph + 10, w, { size: 19, align: 'center', c: L.soft }) : null, y = ph + (t ? 10 + high(t) : 4); return { h: y, items: [{ id: uid('i'), t: 'img', x, y: 0, w: pw, h: ph, src: p.src, ...(p.credit && { credit: p.credit }) }, rect(x, 0, pw, ph, null, 0, L.line, 2), t].filter(Boolean) }; },
    divider: (b, w) => { const s = b.stk, W = Math.min(w, 520); return s ? { h: W * s.h / s.w, items: [{ id: uid('i'), t: 'img', x: (w - W) / 2, y: 0, w: W, h: W * s.h / s.w, src: s.id }] } : { h: 6, items: [line([w * .3, 3, w * .7, 3], L.line, 2)] }; },
  };
  kinds.points = kinds.text; if (D) Object.assign(kinds, H.kinds);
  // One block, with its sticker at the right when it has one
  const BESIDE = new Set(['text', 'points', 'box', 'steps', 'formula']), draw1 = (b, w, o) => {
    const f = kinds[b.type] || kinds.text, s = b.stk; if (!s || !BESIDE.has(b.type) || w < 440) { const r = f(b, w, o); if (s && !D && b.type === 'heading' && r.items.length) r.items.push(sticker(s, w - 60, r.h / 2 - 32, 56)); return r; }
    const size = 92, k = size / Math.max(s.w, s.h), r = f(b, w - 112, o), h = Math.max(r.h, s.h * k + 4); return { ...r, h, items: [...r.items, sticker(s, w - 100 + (size - s.w * k) / 2, r.h < 260 ? (h - s.h * k) / 2 : 6, size, D && D !== 'mag' ? ((say(b.title) + say(b.text)).length % 5 - 2) * .05 : 0)] };
  };
  // Two parts of a block that is too long for one place, or null when it cannot be cut.
  function cut(b, fits) {
    const key = ['cards', 'rows', 'items'].find(k => b[k]?.length > 1); if (['tree', 'chart', 'flow', 'picture', 'heading', 'formula', 'divider'].includes(b.type)) { if (b.type === 'tree' || b.type === 'chart' || b.type === 'flow') return key && !fits ? parts(b, key, Math.ceil(b[key].length / 2)) : null; return null; }
    if (key && !(b.text && say(b.text).length > 900)) { let n = b[key].length - 1; if (fits) while (n > 0 && !fits(parts(b, key, n)[0])) n--; return n > 0 ? parts(b, key, n) : null; }
    const l = String(b.text ?? '').split(/(?<=\n)|(?<=[.!?ฯ]\s)|(?<=\s)/), upTo = m => { const t = l.slice(0, m).join(''); return (t.split('**').length - 1) % 2 ? [t + '**', '**'] : [t, '']; }; if (l.length < 2) return null; let n = l.length - 1; if (fits) { let lo = 0, hi = n; while (lo < hi) { const m = Math.ceil((lo + hi) / 2); fits({ ...b, text: upTo(m)[0], items: [] }) ? lo = m : hi = m - 1; } n = lo; } return n > 0 ? [{ ...b, text: upTo(n)[0], items: [] }, { ...b, stk: null, title: b.title && b.type === 'box' ? b.title + ' (ต่อ)' : '', text: upTo(n)[1] + l.slice(n).join('') }] : null;
  }
  const parts = (b, key, n) => [{ ...b, [key]: b[key].slice(0, n), ...(key === 'items' && b.values ? { values: b.values.slice(0, n) } : {}) }, { ...b, stk: null, title: b.type === 'tree' || b.type === 'box' ? b.title : '', text: b.type === 'tree' ? b.text : '', [key]: b[key].slice(n), from: (b.from || 0) + n, ...(key === 'items' && b.values ? { values: b.values.slice(n) } : {}) }];

  function top(title, sub, w, stks = []) { // the head of the first page
    title = say(title); sub = say(sub); if (D) return H.top(title, sub, w, stks); const m = 60, c = L.head === 'band' || L.head === 'cloud', x = m + (L.head === 'cloud' ? 6 : 0), ink = L.head === 'band' ? on(strong(0)) : L.head === 'cloud' ? readable(0) : L.head === 'rule' ? strong(0) : L.ink, W = w - x - m - (c ? 110 : 0);
    let size = 54; const f = () => T(title, x, L.head === 'band' ? 44 : 56, W, { size, b: true, c: ink, ...(L.head === 'rule' ? { align: 'center' } : {}) }); let t = f(); while (size > 34 && K.layout(t).lines.length > 1) { size -= 2; t = f(); } let y = t.y + high(t); const s = sub ? T(sub, x, y + 2, W, { size: 24, c: L.head === 'band' ? ink : L.soft, ...(L.head === 'rule' ? { align: 'center' } : {}) }) : null; if (s) y += 2 + high(s);
    if (L.head === 'band') return { h: y + 60, items: [rect(0, 0, w, y + 30, strong(0), 0), disc(w - 40, 20, 110, dark ? '#0000001c' : '#ffffff24'), disc(w - 150, y - 18, 46, dark ? '#0000001c' : '#ffffff24'), t, s].filter(Boolean) };
    if (L.head === 'cloud') return { h: y + 56, items: [rect(36, 36, w - 72, y - 8, pale(0), 40), disc(w - 100, 82, 26, strong(1) + '55'), disc(w - 150, 112, 14, strong(2) + '66'), disc(w - 78, 128, 10, strong(3) + '66'), t, s].filter(Boolean) };
    if (L.head === 'rule') return { h: y + 44, items: [line([m, 44, w - m, 44], strong(0), 5), t, s, line([m, y + 14, w - m, y + 14], strong(0), 2)].filter(Boolean) };
    return { h: y + 40, items: [...K.textRuns(t).map(r => ({ id: uid('i'), t: 'stroke', ink: 2, pen: 'marker', c: '#ffe44d', w: 26, p: [r.x, r.y + r.h * .78, .5, r.x + r.w, r.y + r.h * .78, .5].map(one) })), t, s].filter(Boolean) };
  }
  const ink = () => ({ font: L.big || L.font, c: D ? clear(0) : strong(0), ink: contrast(strong(0), dark ? '#22242b' : '#ffffff') >= 4 ? strong(0) : L.ink, soft: L.soft });
  // Each block by itself, to be put between what is on a page: [{ pic, draw(f) }], where f makes a picture smaller. A heading stays with what it is above. most: how high a block may be.
  function units(blocks, w, most) {
    let K0 = 0; const out = [], l = blocks.map(b => { if (b.type !== 'heading') return b; if (D) return { ...b, k: K0++ }; const s = say(b.text || b.title), m = /^(\d{1,2})[.)]?\s+(?=\D)/.exec(s); return { ...b, text: m ? s.slice(m[0].length) : s, no: m?.[1] }; }), draw = (b, f = 1) => b.type === 'picture' ? kinds.picture(b, w, Math.min(w / b.img.w, 520 / b.img.h, 2.2) * b.img.h * f) : draw1(b, w, b.type === 'heading' && D ? { flat: true } : undefined); let over = [];
    for (let k = 0; k < l.length; k++) {
      const b = l[k], r = draw(b); if (!r.items.length) continue; if (b.type === 'heading') { over.push(b); continue; } if (r.h > most) { const c = cut(b, q => draw(q).h <= most) || cut(b, null); if (c) { l.splice(k--, 1, ...c); continue; } }
      const up = over; over = []; out.push({ pic: b.type === 'picture', grid: !!G, draw: f => { const items = []; let y = 0; for (const q of up) { const d = draw(q); items.push(...d.items.map(i => K.transform(i, { dy: y }))); y = G ? Math.ceil((y + d.h + (['text', 'points', 'cards', 'steps', 'table'].includes(b.type) ? 0 : 14)) / 40 - .02) * 40 : y + d.h + 14; } const d = draw(b, f); return { h: y + d.h, items: [...items, ...d.items.map(i => y ? K.transform(i, { dy: y }) : i)] }; } });
    } for (const b of over) out.push({ grid: !!G, draw: () => draw(b) }); return out;
  }
  // Lays the blocks out. start: how far down the first page is taken already (then it gets no head). Gives a list of items for each page.
  function lay({ title, subtitle, blocks, stks = [], foot }, { w, h, start = 0 }) {
    const m = L.left || 60, edge = L.grid && !L.side ? 50 : 60, end = h - (L.side ? 250 : 70), two = w >= 1200 && !L.side, x0 = L.side ? 300 : m, cw = two ? (w - m - edge - 36) / 2 : w - x0 - edge, pages = [], put = (l, dx, dy) => pages.at(-1).push(...l.map(i => K.transform(i, { dx, dy }))), snap = v => L.grid ? L.grid + Math.max(0, Math.ceil((v - L.grid) / 40 - .02)) * 40 : v; let x = x0, y = 0, from = 0, col = 0, sideTo = 0, flip = false;
    const fresh = first => { pages.push([]); col = 0; sideTo = 0; x = x0; if (first && start) y = start; else if (first && say(title)) { const t = top(title, subtitle, w, stks); put(t.items, 0, 0); y = t.h; } else if (!first && say(title)) { put(runner(title, w, ink()), 0, 0); y = 96; } else y = 60; from = y = snap(y); };
    const next = () => { if (two && !col) { col = 1; x = m + cw + 36; y = from; } else fresh(false); }, room = () => end - y, on1 = v => { y = snap(y + v); };
    fresh(true); if (start && end - y < 160) fresh(false); let no = 0; const many = !D && blocks.filter(b => b.type === 'heading').length > 1;
    const l = blocks.map(b => { b = { ...b }; if (b.type === 'heading') { b.text = say(b.text || b.title).replace(/^\s*\d{1,2}[.)]\s+/, ''); b.k = no++; if (many) b.no = no; } else b.k = Math.max(0, no - 1); return b; }), draw = (b, W = cw, o) => draw1(b, W, o); if (l[0]?.type === 'text' && !l[0].title) l[0].lead = true;
    const besides = b => b && ['text', 'points', 'box', 'steps'].includes(b.type), pic = b => b?.type === 'picture' && b.img.w / b.img.h < 1.9;
    for (let k = 0; k < l.length; k++) {
      const b = l[k], after = l[k + 1], pair = !two && cw >= 760 && ['box', 'formula'].includes(b.type) && after && ['box', 'formula'].includes(after.type) && !(b.stk || after.stk);
      if (pair) { const W = (cw - 20) / 2, a = draw(b, W), c = draw(after, W), hh = Math.max(a.h, c.h); if (hh <= 420 && Math.min(a.h, c.h) > hh * .5) { if (hh > room()) next(); put(draw(b, W, hh).items, x, y); put(draw(after, W, hh).items, x + W + 20, y); on1(hh + GAP); k++; continue; } }
      if (D && !two && cw >= 760 && (pic(b) && besides(after) || besides(b) && pic(after))) { // a picture and the words about it stand side by side, the picture right, then left
        const p = pic(b) ? b : after, q = p === b ? after : b; let W, V, a, c, hh; for (const [f, most] of [[.4, 420], [.34, 300], [.28, 220]]) { W = cw * f; V = cw - W - 30; a = draw({ ...p, left: flip }, W, most); c = draw({ ...q, stk: null }, V); hh = Math.max(a.h, c.h); if (c.h > a.h * .45) break; } if (hh <= 640 && c.h > a.h * .3 && c.h < a.h * 2) { if (hh > room()) next(); put(a.items, flip ? x : x + V + 30, y); put(c.items, flip ? x + W + 30 : x, y + (L.grid || D === 'mag' ? 0 : Math.max(0, Math.min(40, (a.h - c.h) / 2)))); flip = !flip; on1(hh + GAP); k++; continue; }
      }
      let r = draw(b); if (!r.items.length) continue;
      if (b.type === 'heading') {
        if (y < sideTo) y = snap(sideTo + 8); const f = after && draw(after), need = (r.side ? 0 : r.h + 14) + Math.max(r.reach || 0, Math.min(f?.h || 0, 150)); if (need > room() && y > from + 40) next();
        if (r.side) { put(r.items, m, y); sideTo = y + r.reach; if (!after || after.type === 'heading') on1(r.reach + GAP); } else { put(r.items, x, y); on1(r.h + (G ? ['text', 'points', 'cards', 'steps', 'table'].includes(after?.type) && !(after.type === 'cards' && b.stk) ? 0 : 14 : D === 'mag' ? 24 : D ? 12 : 14)); } continue; // a heading never stands alone at the bottom
      }
      if (r.h > room()) {
        if (D && b.type === 'picture' && room() > 380) { const s = draw(b, cw, room() - 120); if (s.h <= room()) { put(s.items, x, y); on1(s.h + GAP); continue; } } // a little smaller rather than a hole at the foot of the page
        const free = room(), fits = q => draw(q).h <= room(); let c = free > 220 || y <= from + 1 ? cut(b, fits) : null; if (!c && y > from + 1) { next(); k--; continue; }
        if (!c) c = cut(b, null); if (c) { l.splice(k, 1, ...c); k--; continue; }
        if (b.type === 'picture') r = draw(b, cw, room() - 110); // what cannot be cut stands as it is
      }
      put(r.items, x, y); on1(r.h + GAP);
    }
    if (L.side && say(foot)) pages.at(-1).push(...words({ text: foot }, 50, h - 214, w - 110, { size: 24 }).out);
    if (say(title) && !start && pages.length > 1) pages.forEach((p, i) => p.push(footer(`${i + 1} / ${pages.length}`, w, h, ink()))); return pages;
  }
  return { lay, units, ink, L };
}
