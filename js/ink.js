// Geometry, drawing and hit testing for page items. Page units: A4 portrait is 1000 x 1414.
import { getStrokeOutlinePoints } from '../vendor/freehand.js';
import { image, failed } from './store.js';

export const FONTS = { sans: 'Anuphan, "Noto Sans Thai", sans-serif', hand: 'Mali, "Noto Sans Thai", cursive', serif: '"Noto Serif Thai", Georgia, serif', mono: 'ui-monospace, Menlo, monospace' };
export const PAPERS = { blank: 'เปล่า', ruled: 'เส้นบรรทัด', grid: 'ตาราง', dots: 'จุด', cornell: 'คอร์เนลล์', todo: 'เช็กลิสต์', week: 'แพลนรายสัปดาห์', music: 'บรรทัดห้าเส้น' };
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
const fontOf = i => `${i.b ? 700 : 400} ${i.size}px ${FONTS[i.font] || FONTS.sans}`;
export function layout(i) {
  let l = lays.get(i); if (l) return l;
  mctx.font = fontOf(i);
  const pad = i.t === 'note' ? 18 : 0, max = Math.max(20, i.w - pad * 2), lines = [], lh = i.size * 1.5;
  for (const para of String(i.text).split('\n')) {
    let cur = '';
    for (const w of seg ? [...seg.segment(para)].map(x => x.segment) : para.split(/(?<=\s)/)) {
      if (cur && mctx.measureText((cur + w).trimEnd()).width > max) { lines.push(cur.trimEnd()); cur = w.trimStart(); } else cur += w;
      while (mctx.measureText(cur).width > max && [...cur].length > 1) { const c = [...cur]; let n = c.length - 1; while (n > 1 && mctx.measureText(c.slice(0, n).join('')).width > max) n--; lines.push(c.slice(0, n).join('')); cur = c.slice(n).join(''); }
    }
    lines.push(cur);
  }
  l = { lines, lh, pad, h: Math.max(lines.length * lh + pad * 2, i.t === 'note' ? i.h || 160 : 0) };
  lays.set(i, l); return l;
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
    if (i.t === 'img') { const im = image(i.src); const q = i.crop, W = im?.naturalWidth || im?.width, H = im?.naturalHeight || im?.height; if (im) q ? c.drawImage(im, q.x * W, q.y * H, q.w * W, q.h * H, 0, 0, i.w, h) : c.drawImage(im, 0, 0, i.w, h); else { c.fillStyle = 'rgba(128,128,128,.18)'; c.fillRect(0, 0, i.w, h); } }
    else {
      if (i.t === 'note') { c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(3, 5, i.w, h); c.fillStyle = i.bg || '#ffe066'; c.fillRect(0, 0, i.w, h); }
      c.font = fontOf(i); c.fillStyle = i.c; c.textBaseline = 'alphabetic'; c.textAlign = i.align || 'left';
      const x = i.align === 'center' ? i.w / 2 : i.align === 'right' ? i.w - L.pad : L.pad;
      L.lines.forEach((t, k) => c.fillText(t, x, L.pad + k * L.lh + i.size * 1.08));
    }
  }
  c.restore();
}
export const isLine = i => i.t === 'stroke' || i.t === 'shape' || i.t === 'tape';
// A thin edge that follows the lines themselves: draw them wide, then clear all but the rim. Lines that cross share one edge.
export function halo(c, items, gap, rim, color) {
  c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash([]); c.strokeStyle = c.fillStyle = color;
  for (const g of [gap + rim, gap]) {
    for (const i of items) {
      const o = outline(i), closed = i.t === 'shape' && (i.k === 'poly' || i.k === 'ellipse');
      c.lineWidth = (i.w || 0) * (i.t === 'stroke' && i.pen !== 'marker' ? (PENS[i.pen] || PENS.ball).k : 1) + g * 2;
      c.beginPath(); o.forEach((q, k) => k ? c.lineTo(...q) : c.moveTo(...q)); if (o.length === 1) c.lineTo(...o[0]);
      if (closed) { c.closePath(); c.fill(); }
      if (i.t === 'shape' && i.k === 'arrow') { const [a, b] = [o.at(-2), o.at(-1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]), r = 8 + i.w * 3; c.moveTo(b[0] - r * Math.cos(t - .5), b[1] - r * Math.sin(t - .5)); c.lineTo(...b); c.lineTo(b[0] - r * Math.cos(t + .5), b[1] - r * Math.sin(t + .5)); }
      c.stroke();
    }
    c.globalCompositeOperation = 'destination-out';
  }
  c.restore();
}
export const isDark = p => p.paper.color === 'dark';
export function drawPaper(c, p) {
  const { w, h } = p, dark = isDark(p), k = p.paper.kind;
  c.fillStyle = PAPER_COLORS[p.paper.color] || '#fff'; c.fillRect(0, 0, w, h);
  if (p.bg) {
    const px = Math.abs(c.getTransform().a) * w, im = image(p.bg, px); if (im) return c.drawImage(im, 0, 0, w, h); if (px < 400) return;
    c.fillStyle = '#7a7f8c'; c.font = `400 26px ${FONTS.sans}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(failed(p.bg) ? 'ยังเปิดหน้านี้ไม่ได้ ไฟล์อยู่ใน Google Drive' : 'กำลังเปิดหน้านี้…', w / 2, Math.min(h / 2, 300)); return;
  }
  const line = dark ? '#474b57' : '#c9d3ee', red = dark ? '#8a4a55' : '#f0a5a5';
  c.strokeStyle = line; c.fillStyle = dark ? '#5d6270' : '#aab6d8'; c.lineWidth = 1.2; c.beginPath();
  const H = (y, a = 0, b = w) => { c.moveTo(a, y); c.lineTo(b, y); }, V = (x, a = 0, b = h) => { c.moveTo(x, a); c.lineTo(x, b); };
  if (k === 'ruled') { for (let y = 130; y < h - 30; y += 40) H(y); }
  if (k === 'grid') { for (let y = 40; y < h; y += 40) H(y); for (let x = 40; x < w; x += 40) V(x); }
  if (k === 'dots') for (let y = 40; y < h; y += 40) for (let x = 40; x < w; x += 40) c.fillRect(x - 1.5, y - 1.5, 3, 3);
  if (k === 'cornell') { for (let y = 170; y < h - 250; y += 40) H(y, 290, w - 40); }
  if (k === 'todo') { for (let y = 170; y < h - 40; y += 54) { c.rect(60, y - 32, 24, 24); H(y, 105, w - 60); } }
  if (k === 'music') for (let y = 120; y < h - 90; y += 130) for (let n = 0; n < 5; n++) H(y + n * 13, 50, w - 50);
  if (k === 'week') { const g = (h - 150) / 4; for (let r = 0; r < 4; r++) { c.rect(50, 110 + r * g, w / 2 - 60, g - 16); c.rect(w / 2 + 10, 110 + r * g, w / 2 - 60, g - 16); } }
  c.stroke();
  if (k === 'week') { c.fillStyle = dark ? '#c5c9d6' : '#5b678c'; c.font = `600 20px ${FONTS.sans}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const g = (h - 150) / 4;['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์', 'บันทึก'].forEach((d, i) => c.fillText(d, i % 2 ? w / 2 + 26 : 66, 142 + (i >> 1) * g)); }
  c.strokeStyle = red; c.beginPath();
  if (k === 'ruled') V(110); if (k === 'cornell') { V(270, 110, h - 230); H(110, 40, w - 40); H(h - 230, 40, w - 40); }
  c.stroke();
}
export function drawPage(c, p, skip, clip) {
  drawPaper(c, p); const dark = isDark(p);
  for (const i of p.items) {
    if (skip?.has(i.id)) continue;
    if (clip) { const b = bounds(i); if (b.x > clip.X || b.y > clip.Y || b.x + b.w < clip.x || b.y + b.h < clip.y) continue; }
    drawItem(c, i, dark);
  }
}
export function pageCanvas(p, scale, only) {
  const cv = document.createElement('canvas'); cv.width = Math.round(p.w * scale); cv.height = Math.round(p.h * scale);
  const c = cv.getContext('2d'); c.scale(scale, scale);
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
export const mostlyIn = (i, b) => { const o = outline(i); return o.filter(q => q[0] >= b.x && q[0] <= b.x + b.w && q[1] >= b.y && q[1] <= b.y + b.h).length > o.length * .6; };
export function isScribble(p) { // a dense zigzag: many turns back and forth in a small space
  let L = 0, best = 0; const b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i += 3) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); if (i) L += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]); }
  const D = Math.hypot(b[2] - b[0], b[3] - b[1]); if (D < 30 || L < D * 3.5) return false;
  for (const k of [0, 1]) { const min = (b[k + 2] - b[k]) * .4; let n = 0, dir = 0, ext = p[k]; for (let i = 3; i < p.length; i += 3) { const v = p[i + k], d = v - ext; if (dir === 0 ? Math.abs(d) > min : d * dir < -min) { n++; dir = Math.sign(d); ext = v; } else if (d * dir > 0) ext = v; } if (min > 8) best = Math.max(best, n); }
  return best >= 6;
}
export function eraseAt(s, x, y, r, mk) { // cut a stroke where the eraser passes
  const R = r + s.w / 2, dense = [];
  for (let k = 0; k < s.p.length; k += 3) {
    if (k) { const [a, b, q] = s.p.slice(k - 3, k), d = Math.hypot(s.p[k] - a, s.p[k + 1] - b), n = Math.floor(d / 4); for (let j = 1; j < n; j++) dense.push(a + (s.p[k] - a) * j / n, b + (s.p[k + 1] - b) * j / n, q); }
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
export function recognize(p) {
  const P = []; for (let i = 0; i < p.length; i += 3) P.push([p[i], p[i + 1]]);
  if (P.length < 4) return null;
  let L = 0, area = 0; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); area += P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1]; }
  if (L < 30) return null;
  const a = P[0], b = P.at(-1), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (Math.max(...P.map(q => segDist(...q, a, b))) < d * .07) { const g = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI; if (g < 4 || g > 176) return { k: 'line', p: [...a, b[0], a[1]] }; if (Math.abs(g - 90) < 4) return { k: 'line', p: [...a, a[0], b[1]] }; return { k: 'line', p: [...a, ...b] }; }
  if (d > L * .22) return null;
  area = Math.abs(area + b[0] * a[1] - a[0] * b[1]) / 2;
  const xs = P.map(q => q[0]), ys = P.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), X = Math.max(...xs), Y = Math.max(...ys), w = X - x, h = Y - y, diag = Math.hypot(w, h);
  const far = P.reduce((m, q, i) => Math.hypot(q[0] - a[0], q[1] - a[1]) > Math.hypot(P[m][0] - a[0], P[m][1] - a[1]) ? i : m, 0);
  let C = [...rdp(P.slice(0, far + 1), diag * .07).slice(0, -1), ...rdp(P.slice(far), diag * .07).slice(0, -1)];
  C = C.filter((q, i) => { const n = C[(i + 1) % C.length], m = C.at(i - 1); return Math.hypot(q[0] - n[0], q[1] - n[1]) > diag * .12 && segDist(...q, m, n) > diag * .05; });
  if (C.length === 3) return { k: 'poly', p: C.flat() };
  const fill = area / (w * h);
  if (C.length === 4 && fill > .86) return { k: 'poly', p: [x, y, X, y, X, Y, x, Y] };
  if (Math.abs(fill - .785) < .09) { const cx = (x + X) / 2, cy = (y + Y) / 2, r = Math.abs(w - h) < diag * .1 ? (w + h) / 4 : 0; return { k: 'ellipse', p: [cx, cy, cx + (r || w / 2), cy, cx, cy + (r || h / 2)] }; }
  return C.length >= 4 && C.length <= 8 ? { k: 'poly', p: C.flat() } : null;
}
