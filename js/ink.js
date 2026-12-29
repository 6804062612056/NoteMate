// Geometry, drawing and hit testing for page items. Page units: A4 portrait is 1000 x 1414.
import * as Lang from './lang.js';
import { getStrokeOutlinePoints } from '../vendor/freehand.js';
import { image, failed } from './store.js';
import * as Fonts from './fonts.js';
import * as Papers from './papers.js';
import * as Stickers from './stickers.js';

export const PAPERS = Papers.PAPERS;
export const PAPER_COLORS = { white: '#ffffff', yellow: '#fff6cc', dark: '#22242b' };
const PENS = { ball: { thinning: .12, k: 1 }, fountain: { thinning: .6, k: 1.25 }, brush: { thinning: .85, k: 2.2 } };

// How much wider than its number a pen draws. The size chosen on the bar is divided by it, so that every pen writes equally thick at the same size.
export const widen = pen => PENS[pen]?.k || 1;

// ---------- strokes ----------
const paths = new WeakMap(), boxes = new WeakMap(), lays = new WeakMap();
// The points as they come from a pencil shake a little and now and then step back, and every step back would be drawn as a round knot in the line.
// So a line is evened out before it is drawn: steps back go, places and pressure become an average of what is near, and the points get equal distances. What is stored stays as written.
// Ink that is down must not move while the line goes on. So distances are counted from the start in fixed steps, and a point depends only on what lies close around it.
export function even(p, w) {
  const q = []; for (let i = 0; i < p.length; i += 3) {
    const c = [p[i], p[i + 1], p[i + 2]], b = q.at(-1), a = q.at(-2); if (b && Math.hypot(c[0] - b[0], c[1] - b[1]) < .05) continue;
    // back and then on again: the turn was not meant
    if (a && i + 3 < p.length) { const ux = b[0] - a[0], uy = b[1] - a[1], back = (c[0] - b[0]) * ux + (c[1] - b[1]) * uy < 0; if (back && Math.hypot(c[0] - b[0], c[1] - b[1]) < w && (p[i + 3] - c[0]) * ux + (p[i + 4] - c[1]) * uy > 0) continue; }
    q.push(c);
  }
  if (q.length < 4) return q;
  const at = [0]; for (let i = 1; i < q.length; i++) at.push(at[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const all = at.at(-1), r = Math.min(w * .3, 1.2), step = Math.max(.4, Math.min(w * .25, 1.5)), fade = 1 - Math.exp(-step / 3), out = []; let k = 0, z = q[0][2];
  // where the line is at a distance t from its start; j walks along, so that a long line stays quick
  const mix = (t, j) => { while (j < q.length - 2 && at[j + 1] < t) j++; while (j > 0 && at[j] > t) j--; const f = (t - at[j]) / (at[j + 1] - at[j]), a = q[j], b = q[j + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, j]; };
  for (let i = 0, t = 0; ; i++) {
    t = i * step; const end = all - t < step * .5; if (end) t = all;
    const m = Math.min(1, t / (r * 3), (all - t) / (r * 3)); let x = 0, y = 0, sw = 0, j = k; // the ends stay where they are
    for (let u = -6; u <= 6; u++) { // the second factor keeps small waves as high as they were written; a plain average would flatten them
      const g = Math.exp(-u * u / 5) * (1.5 - u * u / 5), a = mix(Math.max(0, Math.min(all, t + u * r * .5 * m)), j); if (!u) { k = a[3]; z += (a[2] - z) * (i ? fade : 1); } j = a[3]; x += a[0] * g; y += a[1] * g; sw += g;
    }
    out.push([x / sw, y / sw, z]); if (end) return out;
  }
}
const FINE = 16; // the outline is made this much larger, because the library leaves out the last 3 units before the tip
function outlineOf(pts, size, thinning) {
  const l = []; let run = 0;
  for (const [x, y, pressure] of pts) { const point = [x * FINE, y * FINE], b = l.at(-1), d = b ? Math.hypot(point[0] - b.point[0], point[1] - b.point[1]) : 0; if (b && !d) continue; run += d; l.push({ point, pressure, vector: b ? [(b.point[0] - point[0]) / d, (b.point[1] - point[1]) / d] : [1, 1], distance: d, runningLength: run }); }
  if (l[1]) l[0].vector = l[1].vector;
  return getStrokeOutlinePoints(l, { size: size * FINE, thinning, smoothing: .2, simulatePressure: false, last: true }).map(([x, y]) => [x / FINE, y / FINE]);
}
// ---- strokes with ink: 2. They were evened out while they were written (steady), so here they are only drawn, and what is drawn is never taken back.
// Takes the shaking out of the hand as the points come in, looking only at what came before. Slow writing is steadied more, and so is writing up close. The ink stays a few pixels behind at most.
export function steady(f, x, y, t, z) {
  const dt = Math.max(.002, Math.min(.05, (t - f.t) / 1000 || 0)), g = 1 - Math.exp(-dt / .04); f.vx += ((x - f.rx) * z / dt - f.vx) * g; f.vy += ((y - f.ry) * z / dt - f.vy) * g; f.v = Math.hypot(f.vx, f.vy);
  const k = 1 - Math.exp(-6.28 * (1.2 + .12 / (1 + .4 * Math.max(0, z - 1)) * f.v) * dt); f.x += (x - f.x) * k; f.y += (y - f.y) * k; f.rx = x; f.ry = y; f.t = t; return f;
}
export const gap = z => Math.max(.15, Math.min(.7, 2 / z)); // how far apart the points of such a stroke are
// A curve through the middles between the points. While writing it ends at the last middle, because the rest depends on the next point.
function curve(p, live) {
  const at = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], n = p.length / 3, out = [at(0)]; if (n < 2) return out;
  let m = mid(at(0), at(1)); out.push(m);
  for (let i = 1; i < n - 1; i++) {
    const c = at(i), e = mid(c, at(i + 1)), parts = Math.max(1, Math.min(24, Math.ceil(Math.sqrt(Math.hypot(m[0] - 2 * c[0] + e[0], m[1] - 2 * c[1] + e[1]) / 4 / .012))));
    for (let j = 1; j <= parts; j++) { const u = j / parts, w = 1 - u; out.push([0, 1, 2].map(k => w * w * m[k] + 2 * u * w * c[k] + u * u * e[k])); }
    m = e;
  }
  if (!live) out.push(at(n - 1)); return out;
}
// The line is the sum of round-ended pieces, each as wide as the pressure there, so a new piece only ever adds ink. Pieces that lie on one line are drawn as one.
// They come in several paths, because one path with very many pieces is slow to fill.
function pieces(pts, size, thinning) {
  let path = new Path2D(), n = 0; const all = [path], l = pts.map(([x, y, q]) => [x, y, Math.max(.05, size * (.5 - thinning * (.5 - q)))]), TURN = Math.PI * 2;
  const one = (a, b) => {
    if (n++ === 40) { path = new Path2D(); all.push(path); n = 1; }
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), big = a[2] > b[2] ? a : b;
    if (d <= Math.abs(a[2] - b[2]) + 1e-6) { path.moveTo(big[0] + big[2], big[1]); path.arc(big[0], big[1], big[2], 0, TURN); return; }
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), s = Math.acos((a[2] - b[2]) / d); // s: where the straight edges touch the two circles
    path.moveTo(a[0] + a[2] * Math.cos(t + s), a[1] + a[2] * Math.sin(t + s)); path.arc(a[0], a[1], a[2], t + s, t - s + TURN); path.arc(b[0], b[1], b[2], t - s, t + s); path.closePath();
  };
  if (l.length < 2) { one(l[0], l[0]); return all; }
  let a = 0; for (let i = 1; i < l.length; i++) {
    const c = l[i + 1]; let flat = !!c && i - a < 12;
    if (flat) { const A = l[a], ux = c[0] - A[0], uy = c[1] - A[1], uu = ux * ux + uy * uy; for (let j = a + 1; flat && j <= i; j++) { const f = uu ? ((l[j][0] - A[0]) * ux + (l[j][1] - A[1]) * uy) / uu : -1; flat = f >= 0 && f <= 1 && Math.hypot(A[0] + ux * f - l[j][0], A[1] + uy * f - l[j][1]) < .01 && Math.abs(A[2] + (c[2] - A[2]) * f - l[j][2]) < .01; } }
    if (!flat) { one(l[a], l[i]); a = i; }
  }
  return all;
}
// A highlight is one shape made of round-ended pieces that all turn the same way, so that no part of it can cancel another and leave a hole, as a wide canvas line does at sharp turns.
// Marks of two points without ink: 2 come from the AI in older versions. They were placed for straight ends and keep them.
function simple(l, tol) { // leaves out the points that a straight line passes anyway
  const keep = new Uint8Array(l.length), todo = [[0, l.length - 1]]; keep[0] = keep[l.length - 1] = 1;
  while (todo.length) { const [a, b] = todo.pop(), [ax, ay] = l[a], dx = l[b][0] - ax, dy = l[b][1] - ay, n = dx * dx + dy * dy; let far = tol, at = 0; for (let i = a + 1; i < b; i++) { const t = n ? Math.max(0, Math.min(1, ((l[i][0] - ax) * dx + (l[i][1] - ay) * dy) / n)) : 0, d = Math.hypot(ax + dx * t - l[i][0], ay + dy * t - l[i][1]); if (d > far) { far = d; at = i; } } if (at) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return l.filter((_, i) => keep[i]);
}
export function fillMarker(c, s, live) {
  if (s.ink !== 2 && s.p.length === 6) { c.lineWidth = s.w; c.lineCap = 'butt'; c.stroke(strokePath(s)); return; }
  let path = !live && paths.get(s);
  if (!path) {
    path = new Path2D(); const l = simple(s.ink === 2 ? curve(s.p, live) : even(s.p, s.w), .12), r = s.w / 2, R = Math.PI / 2;
    if (l.length < 2) path.arc(l[0][0], l[0][1], r, 0, R * 4);
    for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], t = Math.atan2(by - ay, bx - ax); path.moveTo(ax + r * Math.cos(t + R), ay + r * Math.sin(t + R)); path.arc(ax, ay, r, t + R, t + R * 3); path.arc(bx, by, r, t - R, t + R); path.closePath(); }
    if (!live) paths.set(s, path);
  }
  c.fill(path);
}
export function fillStroke(c, s, live) {
  if (s.ink !== 2) return c.fill(strokePath(s, live)); let l = !live && paths.get(s);
  if (!l) { const k = PENS[s.pen] || PENS.ball; l = pieces(curve(s.p, live), s.w * k.k, k.thinning); if (!live) paths.set(s, l); }
  for (const p of l) c.fill(p);
}
export function strokePath(s, live) {
  if (!live && paths.has(s)) return paths.get(s);
  const path = new Path2D(), pts = s.ink === 2 ? curve(s.p, live) : even(s.p, s.w), p = s.pen === 'marker' ? pts.flat() : null;
  if (s.pen === 'marker') {
    path.moveTo(p[0], p[1]);
    if (p.length < 6) path.lineTo(p[0] + .5, p[1]);
    for (let i = 3; i < p.length - 3; i += 3) path.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
    if (p.length >= 6) path.lineTo(p.at(-3), p.at(-2));
  } else {
    const k = PENS[s.pen] || PENS.ball;
    const o = outlineOf(pts, s.w * k.k, k.thinning);
    if (o.length) { path.moveTo(...o[0]); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } path.closePath(); }
  }
  if (!live) paths.set(s, path);
  return path;
}
export const two = v => Math.round(v * 100) / 100;

// ---------- text ----------
const mctx = document.createElement('canvas').getContext('2d');
const seg = window.Intl?.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const fontOf = i => `${i.b ? 700 : 400} ${i.size}px ${Fonts.css(i.font)}`;
// i.glue: C(n,r), v[k+1] or f(x)dx is not cut at a bracket or a sign, and no line begins with a closing bracket or a comma. Pages made before this keep their lines.
const TH = /[\u0e00-\u0e7f]/, glued = (l, max) => { const out = []; for (const w of l) { const p = out.at(-1); if (p && !/\s$/.test(p) && !/^\s/.test(w) && (/^[)\]},.:;!?ๆฯ%”"']/.test(w) || /[([{“]$/.test(p) || !TH.test(p.at(-1)) && !TH.test(w[0])) && mctx.measureText(p + w).width <= max) out[out.length - 1] = p + w; else out.push(w); } return out; };
export function layout(i) {
  let l = lays.get(i); if (l) return l;
  mctx.font = fontOf(i);
  const pad = i.t === 'note' ? 18 : 0, max = Math.max(20, i.w - pad * 2), lines = [], lh = i.size * 1.5;
  for (const para of String(i.text).split('\n')) {
    let cur = '';
    let bits = seg ? [...seg.segment(para)].map(x => x.segment) : para.split(/(?<=\s)/); if (i.glue) bits = glued(bits, max);
    for (const w of bits) {
      if (cur && mctx.measureText((cur + w).trimEnd()).width > max) { lines.push(cur.trimEnd()); cur = w.trimStart(); } else cur += w;
      while (mctx.measureText(cur).width > max && [...cur].length > 1) { const c = [...cur]; let n = c.length - 1; while (n > 1 && mctx.measureText(c.slice(0, n).join('')).width > max) n--; lines.push(c.slice(0, n).join('')); cur = c.slice(n).join(''); }
    }
    lines.push(cur);
  }
  l = { lines, lh, pad, h: Math.max(lines.length * lh + pad * 2, i.t === 'note' ? i.h || 160 : 0) };
  lays.set(i, l); return l;
}
// i.fit: the box ends where its words end, and grows with them up to the edge of the page, until its width is set by hand.
export function fitText(i, pageW) {
  if (!i.fit || i.t !== 'text' || i.align && i.align !== 'left') return i; mctx.font = fontOf(i);
  const long = Math.max(...String(i.text).split('\n').map(s => mctx.measureText(s).width)), w = Math.min(Math.ceil(Math.max(long, i.size * .5) + i.size * .1), Math.max(160, pageW - i.x - 60, i.w)); return Math.abs(w - i.w) < 1 ? i : { ...i, w };
}
document.fonts?.addEventListener?.('loadingdone', () => { fontEpoch.n++; });
export const fontEpoch = { n: 0 };
export const relayout = items => items.forEach(i => { lays.delete(i); boxes.delete(i); });

// ---------- bounds ----------
const place = (i, l) => { const h = i.t === 'img' ? i.h : layout(i).h, a = i.rot || 0, cx = i.x + i.w / 2, cy = i.y + h / 2, c = Math.cos(a), s = Math.sin(a); return l.map(([x, y]) => { x += i.x - cx; y += i.y - cy; return [cx + x * c - y * s, cy + x * s + y * c]; }); }; // from the box's own coordinates to the page's
const corners = i => { const h = i.t === 'img' ? i.h : layout(i).h; return place(i, [[0, 0], [i.w, 0], [i.w, h], [0, h]]); };
// Where the letters of a text box are: its box often reaches the far edge of the page, long past the words.
function runs(i) {
  const L = layout(i); if (L.runs) return L.runs; mctx.font = fontOf(i);
  return L.runs = L.lines.flatMap((t, k) => { const w = Math.min(i.w, mctx.measureText(t).width); return t.trim() ? [{ x: i.align === 'center' ? (i.w - w) / 2 : i.align === 'right' ? i.w - w : 0, y: k * L.lh, w }] : []; });
}
export function textRuns(i) { // each line of a text box or sticky, with its place on the page
  const L = layout(i), W = i.w - L.pad * 2; mctx.font = fontOf(i);
  return L.lines.flatMap((s, k) => { if (!s.trim()) return []; const w = Math.min(W, mctx.measureText(s).width), l = L.pad + (i.align === 'center' ? (W - w) / 2 : i.align === 'right' ? W - w : 0), t = L.pad + k * L.lh + i.size * .15, e = t + i.size * 1.2, o = place(i, [[l, t], [l + w, t], [l + w, e], [l, e]]), xs = o.map(q => q[0]), ys = o.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); return [{ s, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }]; });
}
function visible(i) { // like bounds, but only as wide as the words
  const r = i.t === 'text' ? runs(i) : []; if (!r.length) return bounds(i); const l = Math.min(...r.map(a => a.x)), e = Math.max(...r.map(a => a.x + a.w)), h = layout(i).h, o = place(i, [[l, 0], [e, 0], [e, h], [l, h]]), xs = o.map(q => q[0]), ys = o.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
function samples(i) { // points that a loop must mostly hold to pick the item
  if (i.t === 'text') { const L = layout(i), r = runs(i); if (r.length) return place(i, r.flatMap(a => [.06, .2, .35, .5, .65, .8, .94].map(k => [a.x + a.w * k, a.y + L.lh * .55]))); }
  if (['text', 'note', 'img'].includes(i.t)) { const h = i.t === 'img' ? i.h : layout(i).h, n = [.1, .3, .5, .7, .9]; return place(i, n.flatMap(a => n.map(b => [i.w * a, h * b]))); }
  return outline(i);
}
const ellipsePts = p => { const o = []; for (let k = 0; k < 72; k++) { const t = k / 72 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); o.push([p[0] + (p[2] - p[0]) * c + (p[4] - p[0]) * s, p[1] + (p[3] - p[1]) * c + (p[5] - p[1]) * s]); } return o; };
export function outline(i) { // sample points that describe the item
  if (i.t === 'stroke') { const o = []; for (let k = 0; k < i.p.length; k += 3) o.push([i.p[k], i.p[k + 1]]); return o; }
  if (i.t === 'shape') { if (i.k === 'ellipse') return ellipsePts(i.p); const o = []; for (let k = 0; k < i.p.length; k += 2) o.push([i.p[k], i.p[k + 1]]); return o; }
  if (i.t === 'tape') return [[i.p[0], i.p[1]], [i.p[2], i.p[3]]];
  return corners(i);
}
export function bounds(i) {
  let b = boxes.get(i); if (b) return b;
  const o = outline(i), g = i.t === 'stroke' || i.t === 'shape' || i.t === 'tape' ? (i.w || 0) / 2 + (i.t === 'shape' && i.k === 'arrow' ? i.w * 3 : 0) : 0;
  let x = 1e9, y = 1e9, X = -1e9, Y = -1e9;
  for (const [a, c] of o) { x = Math.min(x, a); y = Math.min(y, c); X = Math.max(X, a); Y = Math.max(Y, c); }
  b = { x: x - g, y: y - g, w: X - x + g * 2, h: Y - y + g * 2 }; boxes.set(i, b); return b;
}
export function union(items) {
  let x = 1e9, y = 1e9, X = -1e9, Y = -1e9;
  for (const i of items) { const b = visible(i); x = Math.min(x, b.x); y = Math.min(y, b.y); X = Math.max(X, b.x + b.w); Y = Math.max(Y, b.y + b.h); }
  return { x, y, w: X - x, h: Y - y };
}

// ---------- drawing ----------
export function drawItem(c, i, dark) {
  c.save(); c.lineJoin = c.lineCap = 'round';
  if (i.t === 'stroke') {
    if (i.pen === 'marker') { c.globalAlpha = dark ? .45 : .5; if (!dark) c.globalCompositeOperation = 'multiply'; c.strokeStyle = c.fillStyle = i.c; fillMarker(c, i); }
    else { c.fillStyle = i.c; fillStroke(c, i); }
  } else if (i.t === 'shape') {
    c.strokeStyle = i.c; c.lineWidth = i.w; if (i.dash) c.setLineDash([i.w * 3, i.w * 2.5]);
    c.beginPath(); const pts = outline(i); pts.forEach((p, k) => k ? c.lineTo(...p) : c.moveTo(...p));
    if (i.k === 'poly' || i.k === 'ellipse') c.closePath();
    if (i.fill && i.k !== 'line' && i.k !== 'arrow') { c.fillStyle = i.fill; c.fill(); }
    if (i.w > 0) c.stroke();
    if (i.k === 'arrow') { const [a, b] = [pts.at(-2), pts.at(-1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]), r = 8 + i.w * 3; c.setLineDash([]); c.beginPath(); c.moveTo(b[0] - r * Math.cos(t - .5), b[1] - r * Math.sin(t - .5)); c.lineTo(...b); c.lineTo(b[0] - r * Math.cos(t + .5), b[1] - r * Math.sin(t + .5)); c.stroke(); }
  } else if (i.t === 'tape') {
    c.globalAlpha = i.open ? .22 : 1; c.strokeStyle = i.c; c.lineWidth = i.w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(i.p[0], i.p[1]); c.lineTo(i.p[2], i.p[3]); c.stroke();
    if (!i.open) { c.globalAlpha = .35; c.strokeStyle = '#fff'; c.lineWidth = i.w * .7; c.setLineDash([3, 14]); c.stroke(); }
  } else {
    const L = i.t === 'img' ? null : layout(i), h = L ? L.h : i.h;
    c.translate(i.x + i.w / 2, i.y + h / 2); c.rotate(i.rot || 0); c.translate(-i.w / 2, -h / 2);
    if (i.t === 'img' && Stickers.isSticker(i.src)) { const q = i.crop || { x: 0, y: 0, w: 1, h: 1 }, W = i.w / q.w, H = h / q.h; c.beginPath(); c.rect(0, 0, i.w, h); c.clip(); c.translate(-q.x * W, -q.y * H); Stickers.paint(c, i.src, W, H); }
    else if (i.t === 'img') { const im = image(i.src); const q = i.crop, W = im?.naturalWidth || im?.width, H = im?.naturalHeight || im?.height; if (im) q ? c.drawImage(im, q.x * W, q.y * H, q.w * W, q.h * H, 0, 0, i.w, h) : c.drawImage(im, 0, 0, i.w, h); else { c.fillStyle = 'rgba(128,128,128,.18)'; c.fillRect(0, 0, i.w, h); } }
    else {
      if (i.t === 'note') { c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(3, 5, i.w, h); c.fillStyle = i.bg || '#ffe066'; c.fillRect(0, 0, i.w, h); }
      c.font = fontOf(i); c.fillStyle = i.c; c.textBaseline = 'alphabetic'; c.textAlign = i.align || 'left';
      const x = i.align === 'center' ? i.w / 2 : i.align === 'right' ? i.w - L.pad : L.pad;
      L.lines.forEach((t, k) => c.fillText(t, x, L.pad + k * L.lh + i.size * 1.08));
      if (i.u) L.lines.forEach((t, k) => { const w = Math.min(i.w - L.pad * 2, c.measureText(t).width); if (t.trim()) c.fillRect(i.align === 'center' ? x - w / 2 : i.align === 'right' ? x - w : x, L.pad + k * L.lh + i.size * 1.22, w, Math.max(1, i.size * .06)); });
    }
  }
  c.restore();
}
// Highlights of one colour do not get darker where they cross. A new one leaves out what the ones before it already cover, unless something was laid over those since.
const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, lies = i => i.t === 'img' || i.t === 'note' || i.t === 'tape' || i.t === 'shape' && !!i.fill;
export function under(items, i, skip, upto = items.length) {
  const b = bounds(i), l = []; for (let k = upto - 1; k >= 0; k--) { const o = items[k], mark = o.t === 'stroke' && o.pen === 'marker'; if (!mark && !lies(o) || mark && o.c !== i.c || skip?.has(o.id) || !meet(bounds(o), b)) continue; if (!mark) break; l.push(o); } return l;
}
export function leaveOut(c, l) { c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.strokeStyle = '#000'; for (const o of l) fillMarker(c, o); }
let spare = null; // a canvas for one highlight at a time
function drawMarker(c, i, dark, l) {
  const m = c.getTransform(), b = bounds(i), x = Math.max(0, Math.floor(b.x * m.a + m.e) - 1), y = Math.max(0, Math.floor(b.y * m.d + m.f) - 1), w = Math.min(c.canvas.width, Math.ceil((b.x + b.w) * m.a + m.e) + 1) - x, h = Math.min(c.canvas.height, Math.ceil((b.y + b.h) * m.d + m.f) + 1) - y; if (w <= 0 || h <= 0) return;
  spare ||= document.createElement('canvas'); if (spare.width < w) spare.width = w; if (spare.height < h) spare.height = h; const s = spare.getContext('2d');
  s.save(); s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, w, h); s.setTransform(m.a, 0, 0, m.d, m.e - x, m.f - y); s.fillStyle = s.strokeStyle = i.c; fillMarker(s, i); leaveOut(s, l); s.restore();
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = dark ? .45 : .5; if (!dark) c.globalCompositeOperation = 'multiply'; c.drawImage(spare, 0, 0, w, h, x, y, w, h); c.restore();
}
// A shape made with the highlighter stays a highlight: one line along its edge. Points that come twice make a sharp corner.
export function markShape(i, r) {
  const o = outline({ t: 'shape', k: r.k, p: r.p }), l = r.k === 'line' ? o : r.k === 'ellipse' ? [...o, o[0]] : [...o, o[0]].flatMap(q => [q, q]); return { ...i, p: l.flatMap(q => [two(q[0]), two(q[1]), .5]) };
}
export const isLine = i => i.t === 'stroke' || i.t === 'shape' || i.t === 'tape';
export const isDark = p => p.paper.color === 'dark';
export function drawPaper(c, p) {
  const { w, h } = p, dark = isDark(p), k = p.paper.kind;
  c.fillStyle = PAPER_COLORS[p.paper.color] || '#fff'; c.fillRect(0, 0, w, h);
  if (p.bg) {
    const px = Math.abs(c.getTransform().a) * w, im = image(p.bg, px); if (im) return c.drawImage(im, 0, 0, w, h); if (px < 400) return;
    c.fillStyle = '#7a7f8c'; c.font = `400 26px ${Fonts.css('sans')}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(Lang.t(failed(p.bg) ? 'ยังเปิดหน้านี้ไม่ได้ ไฟล์อยู่ใน Google Drive' : 'กำลังเปิดหน้านี้…'), w / 2, Math.min(h / 2, 300)); return;
  }
  Papers.draw(c, p, k, { dark, font: Fonts.css('sans'), pic: p.pic, sheet: PAPER_COLORS[p.paper.color] || '#fff' });
}
export function drawPage(c, p, skip, clip) {
  drawPaper(c, p); const dark = isDark(p);
  for (const [n, i] of p.items.entries()) {
    if (skip?.has(i.id)) continue;
    if (clip) { const b = bounds(i); if (b.x > clip.X || b.y > clip.Y || b.x + b.w < clip.x || b.y + b.h < clip.y) continue; }
    drawNth(c, p, n, skip, dark);
  }
}
export function drawNth(c, p, n, skip, dark = isDark(p)) { const i = p.items[n], l = i.t === 'stroke' && i.pen === 'marker' ? under(p.items, i, skip, n) : []; if (l.length) drawMarker(c, i, dark, l); else drawItem(c, i, dark); }
// A picture of a page that is painted bit by bit, so that no frame has to wait for all of it: here with its paper only.
export function pageStart(p, scale) { const cv = pageCanvas({ ...p, items: [] }, scale); return { cv, c: cv.getContext('2d'), n: 0 }; }
export function pageCanvas(p, scale, only) {
  const cv = document.createElement('canvas'); cv.width = Math.round(p.w * scale); cv.height = Math.round(p.h * scale);
  const c = cv.getContext('2d'); if (!c) { cv.width = 0; throw new Error('no memory for a page picture'); } c.scale(scale, scale);
  drawPage(c, only ? { ...p, items: p.items.filter(i => only.has(i.id)) } : p); return cv;
}

// ---------- hit testing ----------
const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
export const inPoly = (x, y, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
export function hit(i, x, y, r = 6) {
  const b = bounds(i); if (x < b.x - r || y < b.y - r || x > b.x + b.w + r || y > b.y + b.h + r) return false;
  const o = outline(i);
  if (i.t === 'text' || i.t === 'note' || i.t === 'img') return inPoly(x, y, o);
  const R = r + (i.w || 0) / 2; if (o.length === 1) return Math.hypot(x - o[0][0], y - o[0][1]) < R;
  const closed = i.t === 'shape' && (i.k === 'poly' || i.k === 'ellipse');
  if (closed && i.fill && inPoly(x, y, o)) return true;
  for (let k = 1; k < o.length; k++) if (segDist(x, y, o[k - 1], o[k]) < R) return true;
  return closed && segDist(x, y, o.at(-1), o[0]) < R;
}
export const inLasso = (i, P) => { const o = samples(i); return o.filter(q => inPoly(q[0], q[1], P)).length > o.length * .5; };
// What a loop picks: what lies in it for a good part. When that is nothing, the topmost thing it touches.
export function inLoop(items, P) {
  const inside = q => inPoly(q[0], q[1], P), got = items.filter(i => { const o = samples(i), n = o.filter(inside).length / o.length; return i.t === 'text' || i.t === 'stroke' ? n > .3 : n > .5; }); if (got.length) return got;
  const n = P.length, x = P.reduce((s, q) => s + q[0], 0) / n, y = P.reduce((s, q) => s + q[1], 0) / n, i = items.findLast(i => samples(i).some(inside) || hit(i, x, y)); return i ? [i] : [];
}
export function eraseAt(s, x, y, r, mk) { // cut a stroke where the eraser passes
  const R = r + s.w / 2, dense = [];
  for (let k = 0; k < s.p.length; k += 3) {
    if (k) { const [a, b, q] = s.p.slice(k - 3, k), d = Math.hypot(s.p[k] - a, s.p[k + 1] - b), n = R < 8 ? Math.hypot(s.p[k] - x, s.p[k + 1] - y) < R + d ? Math.ceil(d / R * 2) : 1 : Math.floor(d / 4); for (let j = 1; j < n; j++) dense.push(a + (s.p[k] - a) * j / n, b + (s.p[k + 1] - b) * j / n, q); }
    dense.push(s.p[k], s.p[k + 1], s.p[k + 2]);
  }
  const out = []; let cur = [];
  for (let k = 0; k < dense.length; k += 3) if (Math.hypot(dense[k] - x, dense[k + 1] - y) < R) { if (cur.length > 3) out.push(cur); cur = []; } else cur.push(dense[k], dense[k + 1], dense[k + 2]);
  if (cur.length > 3) out.push(cur);
  return out.map(p => ({ ...s, id: mk(), p }));
}

// ---------- cropping ----------
// crop: the part of the picture that shows, in parts of its width and height. The whole picture stays stored, so it can be cropped again.
// F: where the whole picture lies, and f: the frame, both as if the picture were not turned.
export const fullOf = i => { const c = i.crop || { x: 0, y: 0, w: 1, h: 1 }, w = i.w / c.w, h = i.h / c.h; return { x: i.x - c.x * w, y: i.y - c.y * h, w, h }; };
export function cropTo(i, F, f) {
  const a = i.rot || 0, cx = i.x + i.w / 2, cy = i.y + i.h / 2, dx = f.x + f.w / 2 - cx, dy = f.y + f.h / 2 - cy, r = v => Math.round(v * 1e5) / 1e5;
  const o = { ...i, w: f.w, h: f.h, x: cx + dx * Math.cos(a) - dy * Math.sin(a) - f.w / 2, y: cy + dx * Math.sin(a) + dy * Math.cos(a) - f.h / 2 }, c = { x: r((f.x - F.x) / F.w), y: r((f.y - F.y) / F.h), w: r(f.w / F.w), h: r(f.h / F.h) };
  if (c.x > .001 || c.y > .001 || c.w < .998 || c.h < .998) o.crop = c; else delete o.crop; return o;
}

// ---------- transforms: scale k and turn a about (ox, oy), then move ----------
export function transform(i, { dx = 0, dy = 0, k = 1, a = 0, ox = 0, oy = 0 }) {
  const c = Math.cos(a) * k, s = Math.sin(a) * k, f = (x, y) => [ox + (x - ox) * c - (y - oy) * s + dx, oy + (x - ox) * s + (y - oy) * c + dy];
  if (i.p) { const n = i.t === 'stroke' ? 3 : 2, p = i.p.slice(); for (let j = 0; j < p.length; j += n) [p[j], p[j + 1]] = f(p[j], p[j + 1]); return { ...i, p, w: i.w * k }; }
  const h = i.t === 'img' ? i.h : layout(i).h, [cx, cy] = f(i.x + i.w / 2, i.y + h / 2), o = { ...i, w: i.w * k, rot: (i.rot || 0) + a };
  if (i.h) o.h = i.h * k; if (i.size) o.size = i.size * k;
  o.x = cx - o.w / 2; o.y = cy - h * k / 2; return o;
}

// ---------- draw-and-hold shape recognition ----------
function rdp(P, e) { if (P.length < 3) return P; let m = 0, n = 0; for (let i = 1; i < P.length - 1; i++) { const d = segDist(...P[i], P[0], P.at(-1)); if (d > m) { m = d; n = i; } } return m > e ? [...rdp(P.slice(0, n + 1), e).slice(0, -1), ...rdp(P.slice(n), e)] : [P[0], P.at(-1)]; }
// The ellipse that fits the area inside a loop, also when it is tilted: centre, half axes and the angle of the longer one.
function ellipseOf(P) {
  let A = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; const [ox, oy] = P[0];
  for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], a = P[i][0] - ox, b = P[i][1] - oy, c = q[0] - ox, d = q[1] - oy, k = a * d - c * b; A += k / 2; x += (a + c) * k / 6; y += (b + d) * k / 6; xx += (a * a + a * c + c * c) * k / 12; yy += (b * b + b * d + d * d) * k / 12; xy += (a * d + 2 * a * b + 2 * c * d + c * b) * k / 24; }
  x /= A; y /= A; xx = xx / A - x * x; yy = yy / A - y * y; xy = xy / A - x * y; const m = (xx + yy) / 2, e = Math.hypot((xx - yy) / 2, xy);
  return { x: x + ox, y: y + oy, a: 2 * Math.sqrt(m + e), b: 2 * Math.sqrt(Math.max(1e-6, m - e)), t: Math.atan2(2 * xy, xx - yy) / 2 };
}
// Four corners from a loop with corners that may be round: each side is the line through the middle of its part, and the corners are where the sides meet.
function quadOf(P, C) {
  C = C.slice(); const size = (q, i) => { const m = C.at(i - 1), n = C[(i + 1) % C.length]; return Math.abs((q[0] - m[0]) * (n[1] - m[1]) - (q[1] - m[1]) * (n[0] - m[0])); };
  while (C.length > 4) { const s = C.map(size); C.splice(s.indexOf(Math.min(...s)), 1); } if (C.length < 4) return null;
  const at = C.map(q => P.indexOf(q)), sides = at.map((i, k) => {
    const j = at[(k + 1) % 4], l = i < j ? P.slice(i, j + 1) : [...P.slice(i), ...P.slice(0, j + 1)], a = l[0], b = l.at(-1), dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy; if (!n) return null;
    const mid = l.filter(q => { const u = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / n; return u > .2 && u < .8; }); if (mid.length < 2) return [a[0], a[1], dx, dy];
    const x = mid.reduce((s, q) => s + q[0], 0) / mid.length, y = mid.reduce((s, q) => s + q[1], 0) / mid.length; let xx = 0, yy = 0, xy = 0; for (const q of mid) { xx += (q[0] - x) ** 2; yy += (q[1] - y) ** 2; xy += (q[0] - x) * (q[1] - y); }
    const t = Math.atan2(2 * xy, xx - yy) / 2; return [x, y, Math.cos(t), Math.sin(t)];
  }); if (sides.includes(null)) return null;
  const Q = sides.map((s, k) => { const r = sides.at(k - 1), d = r[2] * s[3] - r[3] * s[2]; if (Math.abs(d) < .2 * Math.hypot(r[2], r[3]) * Math.hypot(s[2], s[3])) return null; const u = ((s[0] - r[0]) * s[3] - (s[1] - r[1]) * s[2]) / d; return [r[0] + r[2] * u, r[1] + r[3] * u]; });
  return Q.includes(null) ? null : Q;
}
// After a line has become a shape the pen still holds it. A line keeps its start and its end goes with the pen; any other shape grows and turns about its middle. (ax, ay): where the pen was then.
export function bend(r, ax, ay, x, y, near = 3) { // near: how many degrees off level or upright still count as that
  if (r.k === 'line') { const [sx, sy] = r.p, g = Math.abs(Math.atan2(y - sy, x - sx)) * 180 / Math.PI; return { k: 'line', p: g < near || g > 180 - near ? [sx, sy, x, sy] : Math.abs(g - 90) < near ? [sx, sy, sx, y] : [sx, sy, x, y] }; }
  const o = outline({ t: 'shape', ...r }), xs = o.map(q => q[0]), ys = o.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, k = Math.max(.1, Math.hypot(x - cx, y - cy) / Math.max(1, Math.hypot(ax - cx, ay - cy))), R = Math.PI / 2;
  let a = Math.atan2(y - cy, x - cx) - Math.atan2(ay - cy, ax - cx); const n = Math.round(a / R) * R; if (Math.abs(a - n) < .14) a = n; // stays straight until it is clearly turned
  const c = Math.cos(a) * k, s = Math.sin(a) * k, p = []; for (let i = 0; i < r.p.length; i += 2) { const u = r.p[i] - cx, v = r.p[i + 1] - cy; p.push(cx + u * c - v * s, cy + u * s + v * c); } return { k: r.k, p };
}
// The straight line that a drawn one stands for: level at its height, upright at its place across, or slanted when it was clearly drawn so. Null for a dot.
// The height is an average in which the beginning counts most, as that is where the pen was aimed: the first fifth makes nearly two thirds of it, the second half a thirteenth.
const START = 5;
export function level(p) {
  let L = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0; const S = []; for (let i = 3; i < p.length; i += 3) { const l = Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]), x = (p[i] + p[i - 3]) / 2, y = (p[i + 1] + p[i - 2]) / 2; S.push([l, x, y, p[i] - p[i - 3], p[i + 1] - p[i - 2]]); L += l; mx += l * x; my += l * y; } // by length, so that where the pen was slow does not count more
  if (L < 6) return null; mx /= L; my /= L; for (const [l, x, y, w, h] of S) { xx += l * ((x - mx) ** 2 + w * w / 12); yy += l * ((y - my) ** 2 + h * h / 12); xy += l * ((x - mx) * (y - my) + w * h / 12); }
  const t = Math.atan2(2 * xy, xx - yy) / 2, g = Math.abs(t) * 180 / Math.PI, a = g < 20 ? 0 : g > 70 ? Math.PI / 2 : t, c = Math.cos(a), s = Math.sin(a); let lo = Infinity, hi = -Infinity;
  if (a !== t) { let at = 0, W = 0, wx = 0, wy = 0; for (const [l, x, y, w, h] of S) { const n = Math.ceil(l / L * 40) || 1; for (let k = 0; k < n; k++) { const f = (k + .5) / n, e = l / n * Math.exp(-START * (at + l * f) / L); W += e; wx += e * (x + w * (f - .5)); wy += e * (y + h * (f - .5)); } at += l; } if (a) mx = wx / W; else my = wy / W; }
  for (let i = 0; i < p.length; i += 3) { const u = (p[i] - mx) * c + (p[i + 1] - my) * s; lo = Math.min(lo, u); hi = Math.max(hi, u); } if (hi - lo < 4) return null;
  return { k: 'line', p: [mx + lo * c, my + lo * s, mx + hi * c, my + hi * s] };
}
const offLoop = (P, Q) => Math.sqrt(P.reduce((s, p) => s + Math.min(...Q.map((q, i) => segDist(...p, q, Q[(i + 1) % Q.length]))) ** 2, 0) / P.length); // how far the drawn line is from a shape, on average
export function recognize(p) {
  const P = []; for (let i = 0; i < p.length; i += 3) P.push([p[i], p[i + 1]]);
  if (P.length < 4) return null;
  let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  if (L < 30) return null;
  const a = P[0], b = P.at(-1), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (Math.max(...P.map(q => segDist(...q, a, b))) < d * .07) { const g = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI; if (g < 4 || g > 176) return { k: 'line', p: [...a, b[0], a[1]] }; if (Math.abs(g - 90) < 4) return { k: 'line', p: [...a, a[0], b[1]] }; return { k: 'line', p: [...a, ...b] }; }
  if (d > L * .22) return null;
  const xs = P.map(q => q[0]), ys = P.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), X = Math.max(...xs), Y = Math.max(...ys), w = X - x, h = Y - y, diag = Math.hypot(w, h);
  const far = P.reduce((m, q, i) => Math.hypot(q[0] - a[0], q[1] - a[1]) > Math.hypot(P[m][0] - a[0], P[m][1] - a[1]) ? i : m, 0);
  const corners = (e, near) => { const C = [...rdp(P.slice(0, far + 1), diag * e).slice(0, -1), ...rdp(P.slice(far), diag * e).slice(0, -1)]; 
    for (let i = 0; i < C.length && C.length > 2;) { // one at a time: the place where the line began often lies next to a corner, and only one of the two may go
      const q = C[i], n = C[(i + 1) % C.length], out = (q, m, n) => segDist(...q, m, n); if (Math.hypot(q[0] - n[0], q[1] - n[1]) <= diag * near) { C.splice(out(q, C.at(i - 1), n) < out(n, q, C[(i + 2) % C.length]) ? i : (i + 1) % C.length, 1); i = 0; } else if (out(q, C.at(i - 1), n) <= diag * .05) { C.splice(i, 1); i = 0; } else i++;
    }
    return C;
  };
  let C = corners(.07, .12); if (C.length < 3 || C.length === 3 && offLoop(P, C) > diag * .022) { const D = corners(.035, .07); if (D.length >= 3) C = D; } // a corner may have been missed
  if (C.length === 3) return { k: 'poly', p: C.flat() };
  // A box drawn by hand has round corners, so it is a circle only when a circle fits clearly better than four sides do.
  const E = ellipseOf(P), t = E.t, tilt = Math.abs(Math.sin(2 * t)) > .35 && E.b < E.a * .85, near = E.b > E.a * .87, ax = near ? [1, 0] : [Math.cos(t), Math.sin(t)]; if (!tilt && !near) { const v = Math.abs(ax[1]) > .7; ax[0] = v ? 0 : 1; ax[1] = v ? 1 : 0; }
  const ra = near ? (E.a + E.b) / 2 : E.a, rb = near ? ra : E.b, oval = (u, a, b) => [E.x, E.y, E.x + u[0] * a, E.y + u[1] * a, E.x - u[1] * b, E.y + u[0] * b], round = offLoop(P, ellipsePts(oval([Math.cos(t), Math.sin(t)], E.a, E.b))) / diag, Q = quadOf(P, C), four = Q ? offLoop(P, Q) / diag : 1;
  if (round < .03 && round < four * .6 && round < offLoop(P, C) / diag * .75) return { k: 'ellipse', p: oval(ax, ra, rb) };
  if (Q && four < .035 && (C.length < 5 || four < .022)) {
    const flat = Q.every((q, i) => { const n = Q[(i + 1) % 4]; return Math.abs(Math.sin(2 * Math.atan2(n[1] - q[1], n[0] - q[0]))) < .42; }); if (!flat) return { k: 'poly', p: Q.flat() }; // a box that is nearly straight is made straight
    const X4 = Q.map(q => q[0]).sort((m, n) => m - n), Y4 = Q.map(q => q[1]).sort((m, n) => m - n), l = (X4[0] + X4[1]) / 2, r = (X4[2] + X4[3]) / 2, o = (Y4[0] + Y4[1]) / 2, u = (Y4[2] + Y4[3]) / 2; return { k: 'poly', p: [l, o, r, o, r, u, l, u] };
  }
  return C.length >= 4 && C.length <= 8 ? { k: 'poly', p: C.flat() } : null;
}
