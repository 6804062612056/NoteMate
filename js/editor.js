// The writing surface: scrolling pages, pencil and touch input, selection.
import { S, app, put, tx, uid, undo, redo, on, emit, putAsset, loadImage, image, freeImages } from './store.js';
import { phone, pace } from './pdfs.js';
import * as K from './ink.js';
import * as Fonts from './fonts.js';
import { h, $, btn, toast, menu, popover } from './ui.js';

export const COLORS = ['#16181f', '#2447f9', '#e0312f', '#0c8a5b', '#f08a00', '#8a3ffc', '#7a7f8c', '#ffffff'];
export const MARKS = ['#ffe44d', '#9cf09a', '#8fd8ff', '#ffb0d0', '#ffc27a', '#d5bcff'];
export const TAPES = ['#f2a900', '#e0312f', '#2447f9', '#0c8a5b', '#16181f'];
// The colours on the bar: the person's own, else the ones above. kind: pen, marker or tape
export const colorsOf = kind => { const l = S.settings['colors_' + kind]; return Array.isArray(l) && l.length ? l : { pen: COLORS.slice(0, 5), marker: MARKS, tape: TAPES }[kind]; };
export const TOOLS = { hand: 'เลื่อน', ball: 'ปากกาลูกลื่น', fountain: 'ปากกาหมึกซึม', brush: 'พู่กัน', marker: 'ไฮไลต์', eraser: 'ยางลบ', lasso: 'เลือก', shape: 'รูปทรง', text: 'ข้อความ', tape: 'เทปปิดคำตอบ', ask: 'วงถาม AI', laser: 'เลเซอร์' };
export const PENS = ['fountain', 'ball', 'brush'];
// Three sizes on the bar for each kind of tool. The three pens share theirs, and one colour: both belong to the bar, not to a pen. l: the sizes, i: the one in use
export const WIDTHS = { pen: [2.5, 4, 7], marker: [16, 26, 42], eraser: [8, 16, 28], shape: [2, 3, 6], text: [20, 26, 40], tape: [28, 40, 64] };
// How far the size slider goes
export const ends = n => { const k = kindOf(n), [a, , b] = WIDTHS[k]; return k === 'pen' ? [.5, 20] : k === 'eraser' ? [4, 40] : [a / 2, b * 2]; };
export const kindOf = n => PENS.includes(n) ? 'pen' : n, sizesOf = n => T.sizes[kindOf(n)];
export const T = {
  sizes: Object.fromEntries(Object.entries(WIDTHS).map(([k, l]) => [k, { l, i: 1 }])),
  fine: true, // the eraser has the small sizes of 6.4. Sizes kept before that are of the old, large scale and are let go
  tool: 'fountain', last: 'fountain', pen: 'fountain', // pen: the one behind the pen button of the bar
  ball: { c: '#2447f9', w: 4 }, fountain: { c: '#2447f9', w: 4 }, brush: { c: '#2447f9', w: 4 }, marker: { c: '#ffe44d', w: 26, straight: false }, // straight: what is drawn follows the hand, and becomes one straight line when the pen is lifted
  eraser: { w: 16, mode: 'stroke' }, lasso: {}, shape: { c: '#16181f', w: 3, k: 'rect', fill: null, dash: false },
  text: { c: '#16181f', w: 26, font: 'sans', b: false, u: false, align: 'left' }, tape: { c: '#f2a900', w: 40 }, laser: { c: '#ff2b2b' }, ask: { auto: false }, hand: {},
};
try { const t = JSON.parse(localStorage.cn_tools || '{}'); if (!t.fine) { delete t.eraser?.w; delete t.sizes?.eraser; } for (const k in t) if (T[k] && typeof T[k] === 'object') Object.assign(T[k], t[k]); if (PENS.includes(t.pen)) T.tool = T.last = T.pen = t.pen; inkOf(T[T.pen].c); for (const k in T.sizes) { const s = T.sizes[k], n = k === 'pen' ? 'fountain' : k, near = !t.sizes && t[n]?.w ? s.l.reduce((b, v, i) => Math.abs(v - t[n].w) < Math.abs(s.l[b] - t[n].w) ? i : b, 0) : s.i; setSize(n, near, s.l[near]); } } catch { }
// Size number i on the bar becomes w and is the one in use.
export function setSize(n, i, w) { const k = kindOf(n), s = T.sizes[k]; T.sizes[k] = { l: s.l.map((v, j) => j === i ? w : v), i }; for (const x of k === 'pen' ? PENS : [k]) T[x] = { ...T[x], w }; }
function inkOf(c) { for (const x of PENS) T[x] = { ...T[x], c }; } // the one colour of the pens
function adjust(name, opts) { T[name] = { ...T[name], ...opts }; if (opts?.c && PENS.includes(name)) inkOf(opts.c); if (opts?.w && T.sizes[kindOf(name)]) { const s = sizesOf(name), i = s.l.indexOf(opts.w); setSize(name, i < 0 ? s.i : i, opts.w); } }
export function resize(n, i, w) { setSize(n, i, w); keepTools(); }
export function putSizes(k, l) { const i = T.sizes[k].i; T.sizes[k] = { l: [...l], i }; resize(k === 'pen' ? PENS[0] : k, i, l[i]); } // all three at once
const keepTools = () => { try { localStorage.cn_tools = JSON.stringify(T); } catch { } emit('tool'); };
export function setTool(name, opts) {
  commitText(); endCrop(true); if (!TOOLS[name]) throw new Error('ไม่รู้จักเครื่องมือ ' + name);
  if (['ball', 'fountain', 'brush', 'marker'].includes(name)) T.last = name; if (PENS.includes(name)) T.pen = name;
  T.tool = name; adjust(name, opts); if (name !== 'lasso') select(null); keepTools();
}

// Puts tools back to how they were. tools: whole sets of options by name
export function putTools({ tools = {}, sizes, pick }) { commitText(); for (const n in tools) if (T[n] && typeof T[n] === 'object') T[n] = { ...tools[n] }; const p = tools[T.pen] ? T.pen : PENS.find(n => tools[n]); if (p) inkOf(T[p].c); if (sizes) T.sizes = { ...T.sizes, ...sizes }; if (pick && TOOLS[pick]) setTool(pick); else keepTools(); }
// Sets a tool up without picking it.
export function tune(name, opts) { if (!TOOLS[name]) throw new Error('ไม่รู้จักเครื่องมือ ' + name); adjust(name, opts); keepTools(); }

const GAP = 26, V = { x: 0, y: 0, z: 1 };
let told = true, base, live, bc, lc, box, W = 0, H = 0, D = 1, moving = false, tops = [], xs = [], anim = null, maxW = 1000, need = true, liveNeed = false, settle = 0, penSeen = false, penAt = 0;
export let sel = null; // {pid, ids:Set}
const HOLD = 1000, FADE = 300; let typeNow = null, clip = null, act = null, xf = null, textEd = null, laser = [], hover = null;
export const nbOf = () => S.notebooks.get(app.nb);
export const pageAt = i => S.pages.get(nbOf()?.pages[i]);
export const curPage = () => pageAt(app.page);
export const view = V;

export function mount(el) {
  addEventListener('pagehide', keepText); document.addEventListener('visibilitychange', () => document.hidden && keepText());
  box = el; base = h('canvas'); live = h('canvas', { class: 'live' }); el.append(base, live);
  bc = base.getContext('2d', phone ? {} : { alpha: false }); lc = live.getContext('2d', { desynchronized: !phone }); // on a phone neither may turn black: see phone in pdfs.js
  for (const c of [base, live]) c.addEventListener('contextrestored', redraw); const again = () => { if (document.hidden) return; for (const [k, b] of bmp) if (b.cv?.getContext('2d')?.isContextLost?.()) bmp.delete(k); redraw(); }; document.addEventListener('visibilitychange', again); addEventListener('pageshow', again);
  new ResizeObserver(() => { const r = el.getBoundingClientRect(); if (!r.width) return; const first = !W, was = W; W = r.width; H = r.height; D = Math.min(devicePixelRatio || 1, 2.5); for (const c of [base, live]) { const w = Math.round(W * D), h = Math.round(H * D); if (c.width !== w) { c.width = w; bare = false; } if (c.height !== h) c.height = h; } if (side() && xs.length) { const o = V.x - xs[app.page], ran = !!anim; if (ran) anim = null; relayoutPages(); V.x = xs[app.page] + o; if (ran && !V.fit) V.x = midX(app.page); } /* the places of the pages follow the width, so a glide to an old place would end many pages away */ const wide = (side() ? curPage()?.w || maxW : maxW) * V.z; if (first || V.fit || (wide <= was && wide > W)) fit(); clampV(); moved(); draw(); }).observe(el);
  on('settings', () => { if (flat !== S.settings.scroll && app.view === 'editor' && W) openView(app.page); });
  live.addEventListener('pointerdown', down); live.addEventListener('pointermove', move); live.addEventListener('pointerup', up); live.addEventListener('pointercancel', cancel);
  live.addEventListener('pointerleave', () => { hover = null; liveNeed = true; });
  live.addEventListener('touchend', e => { e.preventDefault(); const f = typeNow; typeNow = null; f?.(); }, { passive: false });
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu']) live.addEventListener(ev, e => e.preventDefault(), { passive: false });
  addEventListener('contextmenu', e => { if (panAt?.right || performance.now() - rightAt < 100) e.preventDefault(); }); // the drag may end outside the page, and Windows opens the menu there
  live.addEventListener('wheel', wheel, { passive: false });
  on('change', ({ kind, id }) => { if (app.view !== 'editor') return; if (kind !== 'folders') { if (sel) { const p = S.pages.get(sel.pid); if (!p || ![...sel.ids].some(i => p.items.some(x => x.id === i))) select(null); else placeBar(); } relayoutPages(); redraw(); } });
  on('image', id => { for (const [k, b] of bmp) if (b.p.bg === id || b.p.items.some(i => i.src === id)) renew(b); redraw(); });
  on('memory', () => { for (const [k, b] of bmp) drop(k, b); });
  document.fonts?.addEventListener?.('loadingdone', () => { S.pages.forEach(p => K.relayout(p.items)); for (const [k, b] of bmp) drop(k, b); redraw(); });
  requestAnimationFrame(loop);
}
// One step of a mouse wheel zooms by 8 percent. A pinch on a trackpad comes as many small steps and follows the fingers.
let turnedAt = 0, wheelAt = 0;
function wheel(e) {
  e.preventDefault(); const now = performance.now(), quiet = now - wheelAt > 150, dy = e.deltaMode ? e.deltaY * 33 : e.deltaY; wheelAt = now;
  if (e.ctrlKey || e.metaKey) return zoomAt(V.z * Math.exp(-Math.sign(dy) * Math.min(.08, Math.abs(dy) * .01)), e.offsetX, e.offsetY);
  // a page that is seen whole has nowhere to scroll to, so the wheel turns the page: one for each step, and one for each swipe on a trackpad
  if (side() && (curPage()?.h || 0) * V.z <= H - 28 && (curPage()?.w || 0) * V.z <= W && Math.abs(dy) > Math.abs(e.deltaX)) { if (Math.abs(dy) >= 80 ? now - turnedAt > 120 : quiet) { turnedAt = now; land(); snap(app.page, 0, dy > 0 ? -9 : 9); } return; }
  pan(-e.deltaX, -dy);
}
// Pages sit in one column, or side by side when the person turns pages sideways. Then each page has a screen to itself: it is seen whole, and the next one waits outside.
let flat = 'vertical'; const side = () => flat === 'horizontal';
function relayoutPages() {
  flat = S.settings.scroll; tops = []; xs = []; let at = 0; maxW = 0; const n = nbOf(); if (!n) return; const ps = n.pages.map(id => S.pages.get(id) || { w: 1000, h: 1414 });
  for (const p of ps) maxW = Math.max(maxW, p.w);
  for (const p of ps) { const room = side() ? Math.max(p.w + 60, W / least(p)) : 0; xs.push(side() ? at + (room - p.w) / 2 : (maxW - p.w) / 2); tops.push(side() ? 0 : at); at += side() ? room : p.h + GAP; }
  tops.end = at; app.page = Math.max(0, Math.min(app.page, n.pages.length - 1));
}
// The zoom a page opens at: seen whole. That would be too small to read on a phone held sideways, and for a very long page such as a tall screenshot: those fill the width.
const mouse = matchMedia('(hover:hover) and (pointer:fine)');
function least(p) { return !W || !p ? 1 : Math.min(1.25, (W - 24) / p.w, (H - 30) / p.h); } // the whole page on screen: zooming out may go this far on any device
function whole(p) { if (!W || !p) return 1; return !mouse.matches && H < 420 || p.h > p.w * 2.2 ? Math.min(1.25, (W - 24) / p.w) : least(p); }
export function openView(i = 0) { select(null); app.page = i; relayoutPages(); fit(); goTo(i); }
export function fit(width) { if (!W || !maxW) return; const pad = Math.max(12, Math.min(90, (W - 700) * .25)); V.z = (W - pad * 2) / maxW; if (V.z > 1.25) V.z = 1.25; if (side()) V.z = width ? Math.min(1.25, (W - 24) / curPage().w) : whole(curPage()); else if (!width && !mouse.matches) V.z = Math.min(V.z, whole(curPage())); V.x = side() ? midX(app.page) : (maxW - W / V.z) / 2; V.fit = !width; clampV(); redraw(); emit('view'); }
const midX = (i, z = V.z) => xs[i] + (pageAt(i)?.w || 1000) / 2 - W / z / 2;
export function goTo(i) { const n = nbOf(); if (!n) return; anim = vel = null; app.page = Math.max(0, Math.min(i, n.pages.length - 1)); if (side() && V.fit) V.z = whole(curPage()); if (side()) V.x = midX(app.page) > xs[app.page] ? xs[app.page] - 30 / V.z : midX(app.page); V.y = tops[app.page] - 14 / V.z; clampV(); redraw(); emit('view'); }
function clampV() {
  const vw = W / V.z, vh = H / V.z, m = 80 / V.z;
  if (side()) {
    const p = curPage(), l = xs.length - 1, over = 140 / V.z, e = 14 / V.z; if (!p) return;
    if (p.w * V.z > W && !anim) { const m = (pinch?.on ? W * .35 : 30) / V.z; V.x = Math.max(xs[app.page] - m, Math.min(xs[app.page] + p.w - vw + m, V.x)); } // zoomed in, the page in view is the only one: its edge never leads to the next
    else V.x = Math.max(Math.min(xs[0], midX(0)) - over, Math.min(Math.max(xs[l] + (pageAt(l)?.w || 1000) - vw, midX(l)) + over, V.x));
    V.y = vh > p.h + e * 2 && !textEd ? (p.h - vh) / 2 : Math.max(-e, Math.min(Math.max(-e, p.h - vh + m + (textEd ? vh * .6 : 0)), V.y)); return;
  }
  V.x = vw > maxW + 48 / V.z ? (maxW - vw) / 2 : Math.max(-24 / V.z, Math.min(maxW - vw + 24 / V.z, V.x));
  V.y = Math.max(-m, Math.min(Math.max(-m, (tops.end || 0) - vh + m + (textEd ? vh * .6 : 0)), V.y));
}
function pan(dx, dy) { V.x -= dx / V.z; V.y -= dy / V.z; clampV(); moved(); }
export function zoomAt(z, sx = W / 2, sy = H / 2) { z = Math.max(.2, Math.min(6, z)); const x = V.x + sx / V.z, y = V.y + sy / V.z; V.z = z; V.x = x - sx / z; V.y = y - sy / z; V.fit = false; clampV(); moved(); }
function moved() {
  moving = true; need = liveNeed = true; clearTimeout(settle); settle = setTimeout(() => { moving = false; need = true; if (side() && !pts.size && !anim) snap(app.page); }, pts.size ? 400 : 140); // painting everything sharp takes long, so a finger that only pauses does not start it
  if (!side()) { const mid = V.y + H / V.z * .4; let i = 0; while (i < tops.length - 1 && tops[i + 1] <= mid) i++; app.page = i; }
  else if (!anim && !panAt && !pinch) app.page = column(V.x + W / V.z / 2); told = false; placeBar(); placeText(); // fingers move more often than the screen is painted, so the rest of the app hears of it once a frame, in loop
}
const column = x => { let i = 0; while (i < xs.length - 1 && (xs[i] + (pageAt(i)?.w || 1000) + xs[i + 1]) / 2 <= x) i++; return i; };
// After a sideways drag: turn the page, or settle back on the one in view. A page wider than the screen is only moved about, and is turned with the buttons or keys.
function snap(from, dx = 0, vx = 0) {
  const p = pageAt(from); if (!p) return; const z = V.z, vw = W / z, m = 30 / z; let i = from;
  if (p.w * z <= W) { if (dx < -W * .16 || vx < -6) i++; else if (dx > W * .16 || vx > 6) i--; }
  i = Math.max(0, Math.min(xs.length - 1, i)); const q = pageAt(i); if (!q) return;
  const zw = V.fit ? whole(q) : least(q); if (V.z < zw * .995 || (V.fit && Math.abs(V.z - zw) > .001)) { // smaller than the whole page springs back to it
    app.page = i; V.fit = Math.abs(zw - whole(q)) < .001; emit('view'); anim = { x: midX(i, zw), y: q.h * zw > H ? -14 / zw : (q.h - H / zw) / 2, z: zw }; if (matchMedia('(prefers-reduced-motion:reduce)').matches) land(); return;
  }
  const lo = xs[i] - m, hi = xs[i] + q.w - vw + m, x = q.w * z <= W ? midX(i) : i > from ? lo : i < from ? hi : Math.max(lo, Math.min(hi, V.x));
  app.page = i; emit('view'); if (Math.abs(x - V.x) * z < .5 && i === from) return;
  anim = { x, y: i === from ? null : q.h * z > H ? -14 / z : (q.h - H / z) / 2 }; if (matchMedia('(prefers-reduced-motion:reduce)').matches) land();
}
function land() { if (!anim) return; if (anim.z) V.z = anim.z; V.x = anim.x; if (anim.y != null) V.y = anim.y; anim = null; clampV(); moved(); }
export const redraw = () => { need = liveNeed = true; };

// ---------- painting ----------
// page id -> { p, cv, next, todo, wrong }: soft copies used while the view moves. next: the one being painted, a little in each frame. todo: it has to be painted (again).
// wrong: cv shows things that are no longer on the page, so it is not shown.
const bmp = new Map(), MOST = phone ? 3 : 7;
const free = x => { if (x?.cv) x.cv.width = 0; }, drop = (k, b) => { free(b); free(b.next); bmp.delete(k); }, renew = b => { free(b.next); b.next = null; b.todo = true; };
const same = (a, b) => a.w === b.w && a.h === b.h && a.bg === b.bg && (a.paper === b.paper || JSON.stringify(a.paper) === JSON.stringify(b.paper)), grew = (a, b) => same(a, b) && b.items.length >= a.items.length && a.items.every((x, i) => x === b.items[i]);
function copyOf(p) {
  let b = bmp.get(p.id); if (b) bmp.delete(p.id); else b = { p, cv: null, next: null, todo: true, wrong: false }; bmp.set(p.id, b);
  if (b.p !== p) { // what was only added is painted over what is there
    if (b.cv && !b.todo && grew(b.p, p)) { const c = b.cv.getContext('2d'); for (let n = b.p.items.length; n < p.items.length; n++) K.drawNth(c, p, n); } else { if (!(b.next && grew(b.p, p))) renew(b); b.wrong = true; } b.p = p;
  }
  for (const [k, o] of bmp) { if (bmp.size <= MOST) break; if (o !== b) drop(k, o); } return b;
}
// Goes on with a copy until the time is up. True when it is whole.
function work(b, until) {
  if (!b.todo) return true; const { p } = b; b.next ||= K.pageStart(p, Math.min(1.5, (phone ? 1250 : 1900) / Math.max(p.w, p.h))); const x = b.next;
  while (x.n < p.items.length) { if (performance.now() > until) return false; K.drawNth(x.c, p, x.n++); }
  free(b); b.cv = x.cv; b.next = null; b.todo = b.wrong = false; return true;
}
pace.busy = () => moving;
let sharp = new Set(), busyAt = 0, trouble = 0; // sharp: the pages that were painted in full last. They must not lose anything when the view starts to move, so their copies are finished at once
const soft = p => { const b = bmp.get(p.id); return b?.p === p && b.cv && !b.wrong ? b.cv : null; }, coming = p => !!bmp.get(p.id)?.next;
function copies() {
  const now = performance.now(); if (now < trouble) return;
  try {
    if (moving) { const until = now + 4; for (const [p] of visible()) { const b = copyOf(p); work(b, sharp.has(p.id) && (!b.cv || b.wrong) ? Infinity : until); } return; }
    if (act || pts.size || need || textEd || xf) { busyAt = now; return; } if (now - busyAt < 350) return; // while nothing happens: this page and the ones next to it, so that they are there when they are turned to
    for (const i of phone ? [app.page, app.page + 1] : [app.page, app.page + 1, app.page - 1, app.page + 2]) { const p = pageAt(i); if (p && !work(copyOf(p), now + 5)) return; }
  } catch (e) { trouble = now + 3000; for (const [k, b] of bmp) drop(k, b); console.warn('copies', e); } // no memory: pages are drawn straight onto the screen
}
export const thumb = (p, w) => K.pageCanvas(p, w / p.w);
const toPage = (c, p, i) => c.setTransform(V.z * D, 0, 0, V.z * D, (xs[i] - V.x) * V.z * D, (tops[i] - V.y) * V.z * D);
const visible = () => { const n = nbOf(), o = []; n?.pages.forEach((id, i) => { const p = S.pages.get(id); if (p && tops[i] < V.y + H / V.z && tops[i] + p.h > V.y && xs[i] < V.x + W / V.z && xs[i] + p.w > V.x) o.push([p, i]); }); return o; };
let desk = '#e5e6ea';
export const setDesk = c => { desk = c; redraw(); };
function paint() {
  if (!moving) sharp = new Set(visible().map(([p]) => p.id));
  bc.setTransform(1, 0, 0, 1, 0, 0); bc.fillStyle = desk; bc.fillRect(0, 0, base.width, base.height);
  for (const [p, i] of visible()) {
    toPage(bc, p, i); bc.fillStyle = 'rgba(20,22,30,.16)'; bc.fillRect(2, 3, p.w, p.h);
    bc.save(); bc.beginPath(); bc.rect(0, 0, p.w, p.h); bc.clip();
    const skip = crop?.pid === p.id ? new Set([crop.it.id]) : xf && sel?.pid === p.id ? sel.ids : act?.cut && act.pid === p.id ? act.cut : textEd?.id && textEd.pid === p.id ? new Set([textEd.id]) : null;
    let cv = null; if (moving && !skip) cv = soft(p);
    if (cv) bc.drawImage(cv, 0, 0, p.w, p.h); else if (moving && !skip && coming(p)) K.drawPaper(bc, p); // a page that just comes in shows its paper or PDF first, and the writing a few frames later
    else { const x = V.x - xs[i], y = V.y - tops[i]; K.drawPage(bc, p, skip, { x, y, X: x + W / V.z, Y: y + H / V.z }); }
    if (act?.pid === p.id && act.extra) for (const it of act.extra.values()) for (const s of it) K.drawItem(bc, s, K.isDark(p));
    bc.restore();
    if (p.mark) { bc.fillStyle = '#e0312f'; bc.beginPath(); bc.moveTo(p.w - 70, 0); bc.lineTo(p.w - 70, 58); bc.lineTo(p.w - 54, 44); bc.lineTo(p.w - 38, 58); bc.lineTo(p.w - 38, 0); bc.fill(); }
  }
}
let bare = false; // nothing is on the upper canvas, so there is nothing to wipe
function paintLive() {
  const none = !act?.item && !act?.lasso && !crop && !sel && !laser.length && !(hover && T.tool === 'eraser'); if (none && bare) return; bare = none;
  lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, live.width, live.height);
  const at = pid => { const i = nbOf()?.pages.indexOf(pid), p = S.pages.get(pid); if (!p || i < 0) return null; toPage(lc, p, i); return p; };
  if (act?.item) { const p = at(act.pid); if (p) { lc.save(); lc.beginPath(); lc.rect(0, 0, p.w, p.h); lc.clip(); const it = act.item; if (it.t === 'stroke') { lc.fillStyle = lc.strokeStyle = it.c; if (it.pen === 'marker') { lc.globalAlpha = .5; K.fillMarker(lc, it, !act.snapped); const l = K.under(p.items, { ...it }); if (l.length) K.leaveOut(lc, l); } else K.fillStroke(lc, it, true); } else K.drawItem(lc, it, false); lc.restore(); } }
  if (act?.lasso) { at(act.pid); const q = T.tool === 'ask'; lc.strokeStyle = q ? '#e0312f' : '#2447f9'; lc.lineWidth = (q ? 3.5 : 2) / V.z; lc.lineCap = lc.lineJoin = 'round'; if (!q) lc.setLineDash([7 / V.z, 5 / V.z]); lc.beginPath(); act.lasso.forEach((q, i) => i ? lc.lineTo(...q) : lc.moveTo(...q)); lc.stroke(); lc.fillStyle = 'rgba(36,71,249,.07)'; lc.fill(); lc.setLineDash([]); }
  if (crop) { if (at(crop.pid)) drawCrop(lc); }
  else if (sel) {
    const p = at(sel.pid); if (p) {
      const items = p.items.filter(i => sel.ids.has(i.id)), show = xf ? items.map(i => K.transform(i, xf)) : items;
      if (xf) for (const i of show) K.drawItem(lc, i, K.isDark(p));
      const b = K.union(show), m = 8 / V.z, r = 7 / V.z; lc.strokeStyle = '#2447f9'; lc.lineWidth = 1.6 / V.z; lc.setLineDash([6 / V.z, 4 / V.z]); lc.strokeRect(b.x - m, b.y - m, b.w + m * 2, b.h + m * 2); lc.setLineDash([]); // one box around all that is picked
      lc.fillStyle = '#fff'; for (const q of handles(b)) { lc.beginPath(); lc.arc(q.x, q.y, r, 0, 7); lc.fill(); lc.stroke(); }
    }
  }
  if (hover && T.tool === 'eraser') { lc.setTransform(D, 0, 0, D, 0, 0); lc.strokeStyle = '#7a7f8c'; lc.lineWidth = 1.5; lc.beginPath(); lc.arc(hover.x, hover.y, T.eraser.w / 2 * V.z, 0, 7); lc.stroke(); }
  if (laser.length) {
    const now = performance.now(); for (const l of laser) l.end = act?.ray ? 0 : l.end || now; laser = laser.filter(l => !l.end || now - l.end < HOLD + FADE); lc.lineCap = lc.lineJoin = 'round'; lc.strokeStyle = T.laser.c; // lines stay while the pen is down and a little after it, then fade. Writing on starts the time of all of them again, so that a word stays whole
    for (const { pid, p: q, end } of laser) { if (!at(pid)) continue; lc.globalAlpha = end ? Math.min(1, 1 - (now - end - HOLD) / FADE) : 1; lc.lineWidth = 5 / V.z; lc.beginPath(); lc.moveTo(...q[0]); for (let i = 1; i < q.length - 1; i++) lc.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); lc.lineTo(...q.at(-1)); lc.stroke(); }
    lc.globalAlpha = 1; liveNeed = laser.some(l => l.end);
  }
}
// A painting that fails must not stop the ones after it: the caches are emptied and it is tried again a little later.
let failedAt = 0;
function draw() {
  try { if (need) { need = false; paint(); } if (liveNeed) { liveNeed = false; paintLive(); } }
  catch (e) { bc.reset?.(); lc.reset?.(); bc.fillStyle = desk; bc.fillRect(0, 0, base.width, base.height); for (const [k, b] of bmp) drop(k, b); freeImages(); if (Date.now() - failedAt > 5000) console.warn('paint', e); failedAt = Date.now(); setTimeout(redraw, 300); }
}
function loop() {
  requestAnimationFrame(loop);
  if (app.view === 'editor' && W) {
    if (anim?.z && Math.abs(anim.z / V.z - 1) > .002) { // the middle of the screen glides, so that the page does not jump sideways while its size changes
      const k = .24, a = anim, x = V.x + W / V.z / 2, y = V.y + H / V.z / 2; V.z += (a.z - V.z) * k; V.x = x + (a.x + W / a.z / 2 - x) * k - W / V.z / 2; V.y = y + (a.y + H / a.z / 2 - y) * k - H / V.z / 2; moved();
    } else if (anim) { const k = .24, dx = anim.x - V.x, dy = anim.y == null ? 0 : anim.y - V.y; if (Math.hypot(dx, dy) * V.z < 1) land(); else { V.x += dx * k; V.y += dy * k; moved(); } }
    if (vel) { pan(vel.x, vel.y); vel.x *= .94; vel.y *= .94; if (Math.hypot(vel.x, vel.y) < .4) vel = null; }
    edge(); if (crop && !S.pages.get(crop.pid)?.items.includes(crop.it)) endCrop(); // undone or changed meanwhile
    if (!told) { told = true; emit('view'); } copies(); draw();
  }
}

// ---------- selection ----------
const handles = b => { const m = 8 / V.z; return [{ k: 'scale', x: b.x + b.w + m, y: b.y + b.h + m }, { k: 'rot', x: b.x + b.w / 2, y: b.y - m - 24 / V.z }]; };
export function select(ids, pid) {
  endCrop(true);
  sel = ids && ids.length ? { pid, ids: new Set(ids) } : null; liveNeed = true; placeBar(); emit('select');
}
export const selected = () => sel ? S.pages.get(sel.pid)?.items.filter(i => sel.ids.has(i.id)) || [] : [];
export const setItems = (pid, items) => put('pages', pid, { ...S.pages.get(pid), items });
export function copySel(cut) { const s = selected(); if (!s.length) return; clip = s; if (cut) removeSel(); else toast('คัดลอกแล้ว'); emit('select'); }
export function removeSel() { const s = sel; if (!s) return; tx('ลบ', () => setItems(s.pid, S.pages.get(s.pid).items.filter(i => !s.ids.has(i.id)))); }
export function paste(items = clip, d = 30) {
  const p = curPage(); if (!items?.length || !p) return; const b = K.union(items), i = app.page;
  const cx = V.x + W / V.z / 2 - xs[i], cy = V.y + H / V.z / 2 - tops[i], same = d && items !== clip;
  const dx = same ? d : Math.max(0, Math.min(p.w - b.w, cx - b.w / 2)) - b.x, dy = same ? d : Math.max(0, Math.min(p.h - b.h, cy - b.h / 2)) - b.y;
  const add = items.map(x => ({ ...K.transform(x, { dx, dy }), id: uid('i') })); tx('วาง', () => setItems(p.id, [...p.items, ...add])); setTool('lasso'); select(add.map(x => x.id), p.id);
}
export const middle = p => { const i = nbOf()?.pages.indexOf(p.id); return i === app.page ? { x: Math.max(80, Math.min(p.w - 80, V.x + W / V.z / 2 - xs[i])), y: Math.max(80, Math.min(p.h - 80, V.y + H / V.z / 2 - tops[i])) } : { x: p.w / 2, y: p.h / 3 }; };
export const hasClip = () => !!clip;
export const recolor = c => mapSel('เปลี่ยนสี', i => i.t === 'img' ? i : { ...i, c });
const mapSel = (label, f) => { const s = sel; if (s) tx(label, () => setItems(s.pid, S.pages.get(s.pid).items.map(i => s.ids.has(i.id) ? f(i) : i))); };
// What was dragged belongs to the page its middle is dropped on. In the space between pages it stays with the page it came from.
function dropSel(t) {
  const s = sel, from = nbOf().pages.indexOf(s.pid), moved = selected().map(i => K.transform(i, t)); if (from < 0 || !moved.length) return;
  const b = K.union(moved), X = xs[from] + b.x + b.w / 2, Y = tops[from] + b.y + b.h / 2, to = nbOf().pages.findIndex((id, i) => { const p = S.pages.get(id); return p && X >= xs[i] && X <= xs[i] + p.w && Y >= tops[i] && Y <= tops[i] + p.h; });
  if (to < 0 || to === from) return mapSel('ย้าย', i => K.transform(i, t));
  const pid = nbOf().pages[to], d = { dx: xs[from] - xs[to], dy: tops[from] - tops[to] }, ids = [...s.ids];
  tx('ย้ายไปอีกหน้า', () => { setItems(s.pid, S.pages.get(s.pid).items.filter(i => !s.ids.has(i.id))); setItems(pid, [...S.pages.get(pid).items, ...moved.map(i => K.transform(i, d))]); }); select(ids, pid);
}
// Holding what is dragged at the edge of the screen brings the next page.
let edgeAt = 0, edgeT = 0;
function edge() {
  if (act?.grab !== 'move' || !act.q) return; const q = act.q, m = 44, far = Math.hypot(q.x - act.q0.x, q.y - act.q0.y) > 12, u = v => v < m ? -1 : 0, sx = u(q.x) || -u(W - q.x), sy = u(q.y) || -u(H - q.y), now = performance.now(), dt = now - edgeT, step = (dt > 100 ? 16 : dt) * .54; edgeT = now; if (!far) return; // by time, so that a 120 Hz screen is not twice as fast
  if (side()) {
    if (!sx) edgeAt = 0; else if (!edgeAt) edgeAt = now; else if (now - edgeAt > 550 && !anim) { edgeAt = now + 350; const i = app.page + sx; if (pageAt(i)) { app.page = i; anim = { x: midX(i), y: null }; emit('view'); } }
    if (sy) pan(0, -sy * step);
  } else if (sy) pan(0, -sy * step);
  const w = world(q, act.pid); if (w) { xf = { dx: w.x - act.sx, dy: w.y - act.sy }; liveNeed = true; }
}
// ---------- cropping a picture ----------
// it: the picture as it was. F: where the whole picture lies. f: the frame. Dragging inside the frame moves the picture under it.
let crop = null;
export function startCrop() { const [it] = selected(); if (!it || it.t !== 'img') return; crop = { pid: sel.pid, it, F: K.fullOf(it), f: { x: it.x, y: it.y, w: it.w, h: it.h } }; redraw(); placeBar(); }
export function endCrop(save) {
  const c = crop; if (!c) return; crop = null; if (act?.crop) act = null; if (pinch?.crop) pinch = null; redraw();
  const o = save && K.cropTo(c.it, c.F, c.f), p = S.pages.get(c.pid); if (o && p?.items.includes(c.it) && ['x', 'y', 'w', 'h'].some(k => Math.abs(o[k] - c.it[k]) > .01 || Math.abs((o.crop?.[k] ?? 0) - (c.it.crop?.[k] ?? 0)) > 1e-4)) tx('ครอบรูป', () => setItems(c.pid, p.items.map(i => i === c.it ? o : i)));
  placeBar();
}
const cropAt = q => { const w = world(q, crop.pid), i = crop.it, a = -(i.rot || 0), cx = i.x + i.w / 2, cy = i.y + i.h / 2, x = w.x - cx, y = w.y - cy; return { x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) }; };
const cropHandles = f => ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(k => ({ k, x: f.x + f.w * (k.includes('w') ? 0 : k.includes('e') ? 1 : .5), y: f.y + f.h * (k.includes('n') ? 0 : k.includes('s') ? 1 : .5) }));
function cropHit(q) { // a handle, 'pan' inside the frame, or nothing
  const { x, y } = cropAt(q), f = crop.f, r = Math.max(12, Math.min(26, Math.min(f.w, f.h) * V.z / 3.2)) / V.z, d = k => Math.hypot(k.x - x, k.y - y), k = cropHandles(f).sort((a, b) => d(a) - d(b))[0];
  return d(k) < r ? k.k : x > f.x && y > f.y && x < f.x + f.w && y < f.y + f.h ? 'pan' : null;
}
const within = (v, a, b) => Math.max(a, Math.min(b, v));
const hold2 = (F, f) => ({ ...F, x: within(F.x, f.x + f.w - F.w, f.x), y: within(F.y, f.y + f.h - F.h, f.y) }); // the picture always fills the frame
function cropDrag(a, q) {
  const p = cropAt(q), dx = p.x - a.p0.x, dy = p.y - a.p0.y, { f0, F0, crop: k } = a, m = Math.min(24, f0.w, f0.h);
  if (k === 'pan') { crop.F = hold2({ ...F0, x: F0.x + dx, y: F0.y + dy }, f0); return; }
  let l = f0.x, t = f0.y, r = l + f0.w, b = t + f0.h;
  if (k.includes('w')) l = within(l + dx, F0.x, r - m); if (k.includes('e')) r = within(r + dx, l + m, F0.x + F0.w); if (k.includes('n')) t = within(t + dy, F0.y, b - m); if (k.includes('s')) b = within(b + dy, t + m, F0.y + F0.h);
  crop.f = { x: l, y: t, w: r - l, h: b - t };
}
function cropPinch(k, from, to) { // two fingers resize the picture under the frame
  const { F, f } = crop, a = cropAt(from), b = cropAt(to); k = Math.min(Math.max(k, f.w / F.w, f.h / F.h), Math.max(1, 15 * f.w / F.w));
  crop.F = hold2({ x: b.x - (a.x - F.x) * k, y: b.y - (a.y - F.y) * k, w: F.w * k, h: F.h * k }, f); liveNeed = true;
}
function drawCrop(c) {
  const { it, F, f } = crop, im = image(it.src), cx = it.x + it.w / 2, cy = it.y + it.h / 2, u = 1 / V.z; c.save(); c.translate(cx, cy); c.rotate(it.rot || 0); c.translate(-cx, -cy);
  if (im) { c.globalAlpha = .28; c.drawImage(im, F.x, F.y, F.w, F.h); c.globalAlpha = 1; c.save(); c.beginPath(); c.rect(f.x, f.y, f.w, f.h); c.clip(); c.clearRect(f.x, f.y, f.w, f.h); c.drawImage(im, F.x, F.y, F.w, F.h); c.restore(); }
  c.lineWidth = u; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); for (const n of [1 / 3, 2 / 3]) { c.moveTo(f.x + f.w * n, f.y); c.lineTo(f.x + f.w * n, f.y + f.h); c.moveTo(f.x, f.y + f.h * n); c.lineTo(f.x + f.w, f.y + f.h * n); } c.stroke();
  c.lineWidth = 2 * u; c.strokeStyle = '#2447f9'; c.strokeRect(f.x, f.y, f.w, f.h); c.fillStyle = '#fff'; for (const q of cropHandles(f)) { c.beginPath(); c.arc(q.x, q.y, 7 * u, 0, 7); c.fill(); c.stroke(); }
  c.restore();
}

let bar;
function placeBar() {
  if (!bar) box.append(bar = h('div', { id: 'selbar', hidden: true }));
  if (!sel || xf || act) { bar.hidden = true; return; }
  if (crop && bar.for !== crop) {
    bar.for = crop; const b = (t, f, c) => h('button', { type: 'button', class: 'word ' + (c || ''), onclick: f }, t);
    bar.replaceChildren(b('ยกเลิก', () => endCrop()), b('ทั้งรูป', () => { crop.f = { ...crop.F }; liveNeed = true; placeBar(); }), b('เสร็จ', () => endCrop(true), 'go'));
  } else if (!crop && bar.for !== sel) {
    bar.for = sel; const one = selected().length === 1 && ['text', 'note'].includes(selected()[0].t);
    bar.replaceChildren(one ? btn('text', 'แก้ข้อความ', () => editText(selected()[0], sel.pid)) : selected().length === 1 && selected()[0].t === 'img' ? btn('crop', 'ครอบรูป', startCrop) : '',
      btn('claude', 'ถาม AI เรื่องที่เลือก', () => emit('ask')), btn('ball', 'เปลี่ยนสี', e => emit('recolor', e.currentTarget), selected().every(i => i.t === 'img') ? { hidden: true } : {}),
      btn('copy', 'ทำซ้ำ', () => paste(selected(), 24)), btn('cut', 'ตัด', () => copySel(true)), btn('trash', 'ลบ', removeSel),
      btn('more', 'เพิ่มเติม', e => menu(e.currentTarget, [...(selected().length === 1 && selected()[0].credit ? [['img', 'ที่มาของรูป', () => toast(selected()[0].credit, ['ปิด', () => {}])]] : []), ['copy', 'คัดลอก', () => copySel()], ['sticker', 'เก็บเป็นสติกเกอร์', () => emit('keep')], ['front', 'ไว้หน้าสุด', () => { const s = sel, p = S.pages.get(s.pid); tx('จัดลำดับ', () => setItems(s.pid, [...p.items.filter(i => !s.ids.has(i.id)), ...p.items.filter(i => s.ids.has(i.id))])); }], ['pages', 'ไว้หลังสุด', () => { const s = sel, p = S.pages.get(s.pid); tx('จัดลำดับ', () => setItems(s.pid, [...p.items.filter(i => s.ids.has(i.id)), ...p.items.filter(i => !s.ids.has(i.id))])); }]])));
  }
  const p = S.pages.get(sel.pid), i = nbOf()?.pages.indexOf(sel.pid); if (!p || i < 0) { bar.hidden = true; return; }
  const b = crop ? K.bounds(K.cropTo(crop.it, crop.F, crop.f)) : K.union(selected()); bar.hidden = false; const bw = bar.offsetWidth, bh = bar.offsetHeight;
  const x = (xs[i] + b.x + b.w / 2 - V.x) * V.z - bw / 2; let y = (tops[i] + b.y - V.y) * V.z - bh - 50; if (y < 8) y = Math.min(H - bh - 8, (tops[i] + b.y + b.h - V.y) * V.z + 26);
  bar.style.transform = `translate(${Math.max(8, Math.min(W - bw - 8, x))}px,${Math.max(8, y)}px)`;
}

// The circled part of a page as a picture; what lies outside the loop is faded.
export async function cropLoop(p, loop) {
  await Promise.all(p.items.map(i => i.src).filter(Boolean).map(i => loadImage(i).catch(() => 0))); if (p.bg) await loadImage(p.bg).catch(() => 0); // the background last: a PDF page is not kept for long
  const xs = loop.map(q => q[0]), ys = loop.map(q => q[1]), x = Math.max(0, Math.min(...xs) - 14), y = Math.max(0, Math.min(...ys) - 14), X = Math.min(p.w, Math.max(...xs) + 14), Y = Math.min(p.h, Math.max(...ys) + 14), k = Math.min(3, 1300 / Math.max(X - x, Y - y));
  const cv = h('canvas'); cv.width = Math.max(8, (X - x) * k); cv.height = Math.max(8, (Y - y) * k); const c = cv.getContext('2d'); c.scale(k, k); c.translate(-x, -y); K.drawPage(c, p);
  c.beginPath(); c.rect(x - 1, y - 1, X - x + 2, Y - y + 2); loop.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fillStyle = K.isDark(p) ? 'rgba(34,36,43,.8)' : 'rgba(255,255,255,.8)'; c.fill('evenodd');
  return { blob: await new Promise(r => cv.toBlob(r, 'image/jpeg', .9)), box: { x, y, w: X - x, h: Y - y }, ids: p.items.filter(i => K.inLasso(i, loop)).map(i => i.id) };
}

// ---------- text editing ----------
export function editText(it, pid) {
  commitText(); const isNew = !it.id; textEd = { it, pid, id: it.id, isNew, was: it.text || '', look: it, step: uid('text:') }; if (it.id) select(null);
  const ta = textEd.ta = h('textarea', { id: 'textbox', spellcheck: 'false', 'aria-label': 'ข้อความบนหน้า' }); ta.value = it.text;
  const pad = it.t === 'note' ? 18 : 0;
  ta.style.cssText = `width:${it.w}px;padding:${pad}px;font:${it.b ? 700 : 400} ${it.size}px/1.5 ${Fonts.css(it.font)};text-decoration:${it.u ? 'underline' : 'none'};color:${it.c};text-align:${it.align || 'left'};background:${it.t === 'note' ? it.bg : 'transparent'}`;
  box.append(ta); ta.oninput = () => { grow(); saveSoon(); }; ta.onblur = () => setTimeout(() => textEd?.ta === ta && document.activeElement !== ta && !document.activeElement?.closest('.pop') && commitText(), 120); // choosing a font or a size in a panel belongs to the typing
  ta.onkeydown = e => { if (e.key === 'Escape') commitText(); e.stopPropagation(); };
  textEd.bar = textBar(); textEd.grip = grip(); textEd.end = widthGrip(); grow(); ta.focus({ preventScroll: true }); redraw(); emit('tool');
  if (matchMedia('(pointer:coarse)').matches) { const i = nbOf().pages.indexOf(pid), y = (tops[i] + it.y - V.y) * V.z; if (y > H * .35) pan(0, H * .25 - y); } // keep the line above the keyboard
}
// The style of the box being typed in, else the one the next box gets. The bar shows it.
export const editing = () => !!textEd;
export const textStyle = () => textEd ? { size: textEd.it.size, font: textEd.it.font, b: !!textEd.it.b, u: !!textEd.it.u, c: textEd.it.c } : { size: T.text.w, font: T.text.font, b: !!T.text.b, u: !!T.text.u, c: T.text.c };
export function styleText(o) { // size, font, b, u, c: for the box being typed in, and for the next ones
  const t = textEd; if (t) { t.it = { ...t.it, ...o }; const i = t.it; Object.assign(t.ta.style, { font: `${i.b ? 700 : 400} ${i.size}px/1.5 ${Fonts.css(i.font)}`, textDecoration: i.u ? 'underline' : 'none', color: i.c }); grow(); saveSoon(); if (o.font) Fonts.use(Fonts.label(o.font)).then(() => textEd === t && grow()); }
  const { size, ...rest } = o; if (t?.it.t !== 'note') adjust('text', size ? { ...rest, w: size } : rest); keepTools();
}
export const focusText = () => textEd?.ta.focus({ preventScroll: true });
function textBar() { // beside the box: what is needed while typing. The rest is on the bar
  const b = h('div', { id: 'textbar', role: 'toolbar', 'aria-label': 'จัดข้อความ' });
  b.append(...colorsOf('pen').slice(0, 5).map(c => h('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'สี ' + c, onclick: () => styleText({ c }) })), btn('done', 'เสร็จ', () => commitText()));
  b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('mousedown', e => e.preventDefault()); box.append(b); return b;
}
const EDGE = 20; // how far around the box, in pixels of the screen, its edge can be taken hold of
function grip() { // a ring behind the box: dragging the edge moves the box while it is being typed in
  const g = h('div', { id: 'textedge' }); let from = null;
  g.addEventListener('mousedown', e => e.preventDefault());
  g.addEventListener('pointerdown', e => { e.preventDefault(); if (!textEd) return; g.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, ix: textEd.it.x, iy: textEd.it.y }; });
  g.addEventListener('pointermove', e => {
    const t = textEd, p = t && S.pages.get(t.pid); if (!from || !p) return; if (!from.on && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return; from.on = true; if (e.pointerType === 'pen') penAt = performance.now();
    t.it = { ...t.it, x: within(from.ix + (e.clientX - from.x) / V.z, 0, p.w - 40), y: within(from.iy + (e.clientY - from.y) / V.z, 0, p.h - t.it.size) }; placeText();
  });
  for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, () => { if (from?.on && textEd) saveSoon(); from = null; }); textEd.ta.before(g); return g;
}
function widthGrip() { // the right edge: where the words go on to the next line. When it lies outside the screen the handle waits at the edge of the screen
  const g = h('div', { id: 'textend' }); let from = null; g.addEventListener('mousedown', e => e.preventDefault());
  const along = e => { const t = textEd.it, r = t.rot || 0, i = nbOf().pages.indexOf(textEd.pid), q = local(e); return (V.x + q.x / V.z - xs[i] - t.x) * Math.cos(r) + (V.y + q.y / V.z - tops[i] - t.y) * Math.sin(r); };
  g.addEventListener('pointerdown', e => { e.preventDefault(); if (!textEd) return; g.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, off: textEd.far ? 0 : textEd.it.w - along(e) }; });
  g.addEventListener('pointermove', e => {
    const t = textEd, p = t && S.pages.get(t.pid); if (!from || !p) return; if (!from.on && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return; from.on = true; if (e.pointerType === 'pen') penAt = performance.now();
    const least = Math.max(40, t.it.size * 2); t.it = { ...t.it, fit: undefined, w: within(along(e) + from.off, least, Math.max(least, p.w - t.it.x)) }; t.ta.style.width = t.it.w + 'px'; grow();
  });
  for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, () => { if (from?.on && textEd) saveSoon(); from = null; }); textEd.ta.after(g); return g;
}
function grow() { const { ta, pid } = textEd, set = textEd.it, now = K.fitText({ ...set, text: ta.value }, S.pages.get(pid)?.w || 0); if (now.w !== set.w) { textEd.it = { ...set, w: now.w }; ta.style.width = now.w + 'px'; } const it = textEd.it; ta.style.height = '0'; ta.style.height = Math.max(ta.scrollHeight, it.t === 'note' ? it.h || 160 : 0) + 'px'; placeText(); }
function placeText() { if (!textEd) return; const { it, pid, ta, grip: g, end } = textEd, p = S.pages.get(pid), i = nbOf()?.pages.indexOf(pid); if (!p || i < 0) return; g.style.cssText = `width:${ta.offsetWidth * V.z + EDGE * 2}px;height:${ta.offsetHeight * V.z + EDGE * 2}px;transform:translate(${(xs[i] + it.x - V.x) * V.z}px,${(tops[i] + it.y - V.y) * V.z}px) rotate(${it.rot || 0}rad) translate(-${EDGE}px,-${EDGE}px)`; { const w = ta.offsetWidth * V.z, room = W - (xs[i] + it.x - V.x) * V.z - 28; textEd.far = !it.rot && w > room && room > 0; end.style.cssText = `height:${ta.offsetHeight * V.z + 8}px;transform:translate(${(xs[i] + it.x - V.x) * V.z}px,${(tops[i] + it.y - V.y) * V.z}px) rotate(${it.rot || 0}rad) translate(${textEd.far ? room : w}px,-4px)`; } ta.style.transform = `translate(${(xs[i] + it.x - V.x) * V.z}px,${(tops[i] + it.y - V.y) * V.z}px) scale(${V.z}) rotate(${it.rot || 0}rad)`; }
// The page gets the words while they are being typed, so closing the app in the middle loses nothing. All saves of one box are one step to undo.
let textTimer = 0;
const saveSoon = () => { clearTimeout(textTimer); textTimer = setTimeout(keepText, 400); };
export function keepText(last) {
  const t = textEd, p = t && S.pages.get(t.pid); clearTimeout(textTimer); if (!p) return;
  const text = t.ta.value.replace(/\s+$/, ''), blank = t.isNew && t.it.t === 'note', there = t.id && p.items.some(i => i.id === t.id);
  if (text === t.was && t.it === t.look && !(last === true && blank && !t.id)) return;
  if (!text && !blank && last !== true) return; // emptied for the moment: decide when the box closes
  t.was = text; t.look = t.it; if (!text && !blank && !there) return;
  t.id ||= uid('i'); const it = { ...t.it, id: t.id, text };
  tx('ข้อความ', () => setItems(t.pid, !text && !blank ? p.items.filter(i => i.id !== t.id) : there ? p.items.map(i => i.id === t.id ? it : i) : [...p.items, it]), t.step);
}
export function commitText() {
  if (!textEd) return; keepText(true); const { ta, bar: tb, grip: g, end } = textEd; textEd = null; tb.remove(); g.remove(); end.remove(); ta.remove(); scrollTo(0, 0); clampV(); redraw(); emit('tool');
}

// ---------- pointers ----------
const pts = new Map(); let pinch = null, vel = null, panAt = null, tap = null;
const local = e => { const r = live.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const world = (q, pid) => {
  const X = V.x + q.x / V.z, Y = V.y + q.y / V.z; let i = pid ? nbOf().pages.indexOf(pid) : side() ? column(X) : 0;
  if (!pid && !side()) while (i < tops.length - 1 && tops[i + 1] <= Y) i++;
  const p = pageAt(i); return p && { p, i, x: X - xs[i], y: Y - tops[i] };
};
const draws = e => e.pointerType !== 'touch' || S.settings.finger === 'draw' || (S.settings.finger === 'auto' && !penSeen);
const rightOf = e => e.pointerType === 'mouse' && e.button === 2; let rightAt = -1e4; // rightAt: when a drag with the right button ended
function down(e) {
  if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
  if (e.pointerType === 'pen') { penAt = performance.now(); if (!penSeen) { penSeen = true; emit('pen'); } }
  if (e.pointerType === 'touch' && ((act && act.pen) || performance.now() - penAt < 350)) return; // resting palm
  if (e.pointerType === 'pen') rest();
  const typed = !!textEd, picked = T.tool === 'text' && !!sel; commitText(); vel = null; land(); const q = local(e); try { live.setPointerCapture(e.pointerId); } catch { }
  pts.set(e.pointerId, { ...q, type: e.pointerType });
  const touches = [...pts.values()].filter(p => p.type === 'touch');
  if (touches.length === 1) tap = { t: performance.now(), n: 1, d: 0 }; else if (tap && touches.length > 1) tap.n = Math.max(tap.n, touches.length);
  if (touches.length >= 2) { if (act && !act.pen) abort(); panAt = null; const [a, b] = touches; pinch = { crop: !!crop && !!cropHit({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, sx: (a.x + b.x) / 2, z: V.z, from: app.page }; return; }
  const drags = e.button === 1 || rightOf(e); // the wheel button and the right button of a mouse move the page, whatever tool is held
  if (crop && !drags) { const k = cropHit(q); if (k) { act = { id: e.pointerId, pid: crop.pid, pen: e.pointerType === 'pen', crop: k, q0: q, p0: cropAt(q), f0: crop.f, F0: crop.F }; placeBar(); } else endCrop(true); return; }
  const held = e.pointerType === 'touch' && (T.tool === 'lasso' || T.tool === 'text') && onSel(q); // a finger moves what is selected, also when fingers otherwise scroll
  if (T.tool === 'hand' || !draws(e) && !held || drags) { panAt = { ...q, t: performance.now(), sx: q.x, sy: q.y, from: app.page, right: rightOf(e) }; return; }
  begin(e, q); if (act) { act.typed = typed; act.picked = picked; }
}
// The pencil comes down while fingers or the palm lie on the screen: from here they are only resting, until they are lifted.
function rest() {
  const on = [...pts].filter(([, p]) => p.type === 'touch'); if (!on.length) return; for (const [id] of on) pts.delete(id);
  if (act && !act.pen) abort(); const was = panAt || pinch; panAt = pinch = tap = vel = null; if (was && side()) { snap(was.from); land(); }
}
function onSel(q) { if (!sel || !selected().length) return null; const b = K.union(selected()), s = world(q, sel.pid), k = handles(b).find(k => Math.hypot(k.x - s.x, k.y - s.y) < 22 / V.z)?.k; return k || s.x > b.x - 8 && s.y > b.y - 8 && s.x < b.x + b.w + 8 && s.y < b.y + b.h + 8 ? { grab: k || 'move', b, sx: s.x, sy: s.y } : null; }
const press = e => e.pointerType === 'pen' ? Math.max(.08, e.pressure || .5) : null;
function begin(e, q) {
  const w = world(q); if (!w) return; const { p, x, y } = w, o = T[T.tool]; act = { id: e.pointerId, pid: p.id, pen: e.pointerType === 'pen', sx: x, sy: y, q0: q };
  if (sel && (T.tool === 'lasso' || T.tool === 'text')) {
    const g = onSel(q); if (g) { act = { ...act, pid: sel.pid, ...g }; xf = {}; redraw(); placeBar(); return; }
  }
  if (x < 0 || y < 0 || x > p.w || y > p.h) { act = null; if (sel) select(null); panAt = { ...q, t: performance.now(), sx: q.x, sy: q.y, from: app.page }; return; }
  if (['ball', 'fountain', 'brush', 'marker'].includes(T.tool)) { act.f = { x, y, rx: x, ry: y, v: 0, vx: 0, vy: 0, t: e.timeStamp }; act.item = { t: 'stroke', ink: 2, pen: T.tool, c: o.c, w: o.w / K.widen(T.tool), p: [x, y, press(e) ?? .5].map(K.two) }; if (T.tool === 'marker' && o.straight) act.rule = true; else holdTimer(); }
  else if (T.tool === 'shape') act.item = { t: 'shape', k: o.k === 'triangle' || o.k === 'rect' ? 'poly' : o.k, c: o.c, w: o.w, fill: o.fill, dash: o.dash, p: [x, y, x, y] };
  else if (T.tool === 'tape') act.item = { t: 'tape', c: o.c, w: o.w, p: [x, y, x + 1, y] };
  else if (T.tool === 'eraser') { act.cut = new Set(); act.extra = new Map(); act.at = [x, y]; erase(x, y); }
  else if (T.tool === 'lasso' || T.tool === 'ask') { select(null); act.lasso = [[x, y]]; }
  else if (T.tool === 'text') { select(null); act.word = wordsAt(p, x, y); } // a tap types in it, a drag moves it
  else if (T.tool === 'laser') laser.push(act.ray = { pid: p.id, p: [[x, y]], end: 0 });
  liveNeed = true;
}
// The text box whose words are at a place. Boxes reach far to the right of short words, so the empty part does not count.
const wordsAt = (p, x, y) => { const m = 8 / V.z; return p.items.findLast(i => { if (i.t !== 'text' && i.t !== 'note') return false; const b = K.union([i]); return x > b.x - m && y > b.y - m && x < b.x + b.w + m && y < b.y + b.h + m; }); };
function move(e) {
  const q = local(e); if (e.pointerType !== 'touch') { hover = q; if (T.tool === 'eraser') liveNeed = true; }
  const o = pts.get(e.pointerId); if (!o) return; let px = q.x - o.x, py = q.y - o.y; o.x = q.x; o.y = q.y; if (tap) tap.d += Math.hypot(px, py);
  if (pinch) { const [a, b] = [...pts.values()].filter(p => p.type === 'touch'); if (!b) return; const d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; if (!pinch.on) { if (Math.abs(d - pinch.d) < 10 && Math.hypot(x - pinch.x, y - pinch.y) < 10) return; pinch = { ...pinch, d, x, y, on: true }; return; } if (pinch.crop) cropPinch(d / pinch.d, pinch, { x, y }); else { pan(x - pinch.x, y - pinch.y); zoomAt(V.z * d / pinch.d, x, y); } pinch = { ...pinch, d, x, y }; return; }
  if (panAt && o.type === 'touch' && !panAt.on) { if (Math.hypot(q.x - panAt.sx, q.y - panAt.sy) < 8) return; panAt.on = true; px = py = 0; } // a finger that only lies there does not move the page
  if (panAt) { const t = performance.now(), dt = Math.max(8, t - panAt.t), dX = q.x - panAt.sx, dY = q.y - panAt.sy;
    if (side() && (curPage()?.w || 0) * V.z <= W) { if (!panAt.ax && Math.hypot(dX, dY) > 8) panAt.ax = Math.abs(dX) > Math.abs(dY) || (curPage()?.h || 0) * V.z <= H - 28 ? 'x' : 'y'; if (panAt.ax !== 'x') px = 0; if (panAt.ax !== 'y') py = 0; } // one direction at a time, so pages do not wobble
    pan(px, py); panAt = { ...panAt, x: q.x, y: q.y, t, vx: px / dt * 16, vy: py / dt * 16 }; return; }
  if (!act || act.id !== e.pointerId) return;
  if (act.pen) penAt = performance.now();
  const evs = e.getCoalescedEvents?.() || []; for (const ev of evs.length ? [...evs].sort((a, b) => a.timeStamp - b.timeStamp) : [e]) { if (ev.timeStamp < act.t) continue; act.t = ev.timeStamp; drag(ev, local(ev), e.shiftKey); } // Safari can hand over points that were drawn already
  liveNeed = true;
}
function drag(e, q, shift) {
  if (act.crop) return cropDrag(act, q);
  const { x, y } = world(q, act.pid), a = act;
  if (a.word && !a.grab) { if (Math.hypot(q.x - a.q0.x, q.y - a.q0.y) < 8) return; select([a.word.id], a.pid); a.grab = 'move'; a.b = K.union([a.word]); xf = {}; redraw(); }
  if (a.grab) {
    const b = a.b, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    a.q = q; if (a.grab === 'move') xf = { dx: x - a.sx, dy: y - a.sy };
    else if (a.grab === 'scale') xf = { k: Math.max(.08, Math.hypot(x - b.x, y - b.y) / Math.hypot(b.w, b.h || 1)), ox: b.x, oy: b.y };
    else { let r = Math.atan2(y - cy, x - cx) + Math.PI / 2; const s = Math.PI / 12, n = Math.round(r / s) * s; if (Math.abs(r - n) < .05) r = n; xf = { a: r, ox: cx, oy: cy }; }
  } else if (a.snapped) {
    if (!a.bent && Math.hypot(x - a.wx, y - a.wy) * V.z < 6) return; // a hand that only lies still changes nothing
    a.bent = true; a.item = shaped(a.item, K.bend(a.snapped, a.wx, a.wy, x, y));
  } else if (a.item?.t === 'stroke') {
    const p = a.item.p, n = p.length; a.wx = x; a.wy = y;
    const f = K.steady(a.f, x, y, e.timeStamp, V.z), d = Math.hypot(f.x - p[n - 3], f.y - p[n - 2]), pen = press(e); a.pr ??= p[2]; a.pr += ((pen ?? .75 - Math.min(1, f.v / 1600) * .5) - a.pr) * (pen == null ? .1 : .2); // a mouse has no pressure: quick is thin
    if (d >= K.gap(V.z)) p.push(K.two(f.x), K.two(f.y), K.two(a.pr)); // ink that is down stays as it is: points are only added
    if (Math.hypot(q.x - a.hx, q.y - a.hy) > 5 || a.hx == null) { a.hx = q.x; a.hy = q.y; holdTimer(); }
  } else if (a.item?.t === 'shape') {
    const k = T.shape.k; let dx = x - a.sx, dy = y - a.sy;
    if (shift && k !== 'line' && k !== 'arrow') { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx) * m; dy = Math.sign(dy) * m; }
    a.item = { ...a.item, p: shapePts(k, a.sx, a.sy, a.sx + dx, a.sy + dy) };
  } else if (a.item) { const flat = Math.abs(y - a.sy) < 18; a.item = { ...a.item, p: [a.sx, a.sy, x, flat ? a.sy : y] }; }
  else if (a.cut) rub(x, y); else if (a.lasso) a.lasso.push([x, y]); else if (a.ray) a.ray.p.push([x, y]);
}
export const shapePts = (k, x, y, X, Y) => k === 'rect' ? [x, y, X, y, X, Y, x, Y] : k === 'triangle' ? [(x + X) / 2, y, X, Y, x, Y] : k === 'ellipse' ? [(x + X) / 2, (y + Y) / 2, X, (y + Y) / 2, (x + X) / 2, Y] : [x, y, X, Y];
let hold = 0;
const shaped = (i, r) => i.pen === 'marker' ? K.markShape(i, r) : i.t === 'shape' ? { ...i, p: r.p } : { t: 'shape', k: r.k, c: i.c, w: i.w * K.widen(i.pen), fill: null, p: r.p };
function holdTimer() { clearTimeout(hold); if (act?.rule) return; hold = setTimeout(() => { const a = act; if (!a?.item || a.item.t !== 'stroke' || a.item.pen === 'marker' && a.item.p.length < 12) return; const r = K.recognize(a.item.p); if (!r) return; a.snapped = r; a.item = shaped(a.item, r); liveNeed = true; navigator.vibrate?.(8); }, 550); }
// The way from the last point is rubbed too, so a small eraser moved fast skips nothing.
function rub(x, y) { const [X, Y] = act.at, n = Math.max(1, Math.ceil(Math.hypot(x - X, y - Y) / Math.max(2, T.eraser.w / 2))); act.at = [x, y]; for (let k = 1; k <= n; k++) erase(X + (x - X) * k / n, Y + (y - Y) * k / n); }
function erase(x, y) {
  const a = act, p = S.pages.get(a.pid), r = T.eraser.w / 2; let ch = false;
  for (const i of p.items) {
    if (!a.cut.has(i.id)) { if (i.t === 'img' || i.t === 'text' || i.t === 'note' || !K.hit(i, x, y, r)) continue; a.cut.add(i.id); ch = true; if (i.t === 'stroke' && T.eraser.mode === 'part' && i.pen !== 'marker') a.extra.set(i.id, [i]); else continue; }
    const parts = a.extra.get(i.id); if (parts) { a.extra.set(i.id, parts.flatMap(s => K.hit(s, x, y, r) ? (ch = true, K.eraseAt(s, x, y, r, () => uid('i'))) : [s])); }
  }
  if (ch) need = true;
}
// iPad opens the keyboard only when a field is focused inside touchend, which follows pointerup.
function inTouch(e, f) { if (e.pointerType === 'mouse') return f(); typeNow = f; setTimeout(() => { if (typeNow === f) { typeNow = null; f(); } }, 250); }
function up(e) {
  const q = local(e), had = pts.delete(e.pointerId); if (!had) return;
  if (pinch) { if (![...pts.values()].some(p => p.type === 'touch')) { const z = pinch; pinch = null; if (z.crop) placeBar(); else if (side() && tap?.d >= 14) snap(z.from, Math.abs(V.z / z.z - 1) < .15 ? z.x - z.sx : 0); if (tap && tap.n > 1 && tap.d < 16 && performance.now() - tap.t < 350) { const l = tap.n === 2 ? undo() : redo(); if (l) toast((tap.n === 2 ? 'ย้อนกลับ: ' : 'ทำซ้ำ: ') + l); } tap = null; } return; }
  if (panAt) { const o = panAt; panAt = null; if (o.right) rightAt = performance.now(); if (Math.hypot(q.x - o.sx, q.y - o.sy) < 8) return o.right ? undefined : tapAt(q); const quick = performance.now() - o.t < 60; if (side()) snap(o.from, q.x - o.sx, quick ? o.vx || 0 : 0); if (quick && Math.hypot(side() ? 0 : o.vx || 0, o.vy || 0) > 2) vel = { x: side() ? 0 : o.vx, y: o.vy }; return; }
  if (!act || act.id !== e.pointerId) return; clearTimeout(hold);
  const a = act, p = S.pages.get(a.pid); act = null; liveNeed = true;
  if (a.crop) return placeBar();
  // a closed loop ends where it began, so for loops look at how far the line ever went
  const still = a.lasso ? a.lasso.every(w => Math.hypot(w[0] - a.sx, w[1] - a.sy) * V.z < 8) : Math.hypot(q.x - a.q0.x, q.y - a.q0.y) < 6;
  const type = it => inTouch(e, () => editText(it, p.id));
  if (a.grab) { const t = xf; xf = null; need = true; if (T.tool === 'text' && a.grab === 'move' && still && !a.word) return type(selected()[0]); if (t && (t.dx || t.dy || t.k || t.a)) { if (a.grab === 'move') dropSel(t); else mapSel('ปรับขนาด', i => K.transform(i, t)); } edgeAt = 0; if (side()) moved(); placeBar(); return; }
  if (a.item) {
    let it = a.item; if (it.t === 'stroke') { const f = a.f, n = it.p.length; if (!a.snapped && Math.hypot(f.rx - it.p[n - 3], f.ry - it.p[n - 2]) > .05) it = { ...it, p: [...it.p, K.two(f.rx), K.two(f.ry), it.p[n - 1]] }; if (a.rule) { const r = K.level(it.p); if (r) it = shaped(it, r); } if (it.p.length === 3) it.p.push(it.p[0] + .4, it.p[1] + .4, it.p[2]); } else if (still && !a.snapped) return it.t === 'tape' ? tapAt(q) : undefined;
    tx(TOOLS[T.tool], () => setItems(a.pid, [...p.items, { ...it, id: uid('i') }]));
  } else if (a.cut) { if (a.cut.size) tx('ลบด้วยยางลบ', () => setItems(a.pid, p.items.flatMap(i => a.cut.has(i.id) ? a.extra.get(i.id) || [] : [i]))); }
  else if (a.lasso && T.tool === 'ask') { // the loop is only a gesture: nothing is written on the page
    if (!still && a.lasso.length > 3) { emit('circle', { page: p, loop: a.lasso }); if (!T.ask.auto) inTouch(e, () => emit('circled', { focus: e.pointerType !== 'pen' })); } else toast('วงรอบสิ่งที่อยากถาม');
  } else if (a.lasso) {
    if (still || a.lasso.length < 4) { const i = p.items.findLast(i => K.hit(i, a.sx, a.sy, 10 / V.z)); if (i) select([i.id], p.id); else if (clip) menuPaste(q); }
    else select(K.inLoop(p.items, a.lasso).map(i => i.id), p.id);
  } else if (T.tool === 'text') {
    if (a.typed) return; // this tap only closed the box that was being typed in
    const i = a.word || p.items.findLast(i => (i.t === 'text' || i.t === 'note') && K.hit(i, a.sx, a.sy));
    if (Math.hypot(q.x - a.q0.x, q.y - a.q0.y) > 16) return; if (i) return type(i); if (a.picked) return; const t = T.text; type({ t: 'text', x: a.sx, y: a.sy - t.w * .75, w: t.w * .6, fit: 1, text: '', size: t.w, c: t.c, font: t.font, b: t.b, u: t.u, align: t.align });
  }
}
function menuPaste(q) { const a = h('i', { style: `position:absolute;left:${q.x}px;top:${q.y}px` }); box.append(a); menu(a, [['paste', 'วาง', () => paste()]]); setTimeout(() => a.remove(), 50); }
function tapAt(q) { // finger tap: peel tape, or select with the lasso tool
  const w = world(q); if (!w) return; const i = w.p.items.findLast(i => i.t === 'tape' && K.hit(i, w.x, w.y));
  if (i) tx('เปิดเทป', () => setItems(w.p.id, w.p.items.map(x => x === i ? { ...i, open: !i.open } : x)));
  else if (T.tool === 'lasso') { const j = w.p.items.findLast(i => K.hit(i, w.x, w.y, 10 / V.z)); select(j ? [j.id] : null, w.p.id); }
  else if (T.tool === 'text') { const j = wordsAt(w.p, w.x, w.y); select(j ? [j.id] : null, w.p.id); } // fingers scroll here: once it is picked, a finger moves it
}
function abort() { act = null; xf = null; clearTimeout(hold); redraw(); }
function cancel(e) { pts.delete(e.pointerId); if (![...pts.values()].some(p => p.type === 'touch')) pinch = null; panAt = null; if (act?.id === e.pointerId) abort(); placeBar(); }

export async function keepPicture(blob, most = 1800) { // stores a picture, made smaller when it is large
  const im = await createImageBitmap(blob).catch(() => null); if (!im) throw new Error('เปิดรูปนี้ไม่ได้');
  const k = Math.min(1, most / Math.max(im.width, im.height)), cv = h('canvas'); cv.width = Math.max(1, im.width * k); cv.height = Math.max(1, im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); im.close?.();
  const b = await new Promise(r => cv.toBlob(r, /png|webp|gif/.test(blob.type) ? 'image/png' : 'image/jpeg', .88)), size = { width: cv.width, height: cv.height }; cv.width = 0; if (!b) throw new Error('เปิดรูปนี้ไม่ได้');
  return { src: await putAsset(b), ...size };
}
export async function insertImage(blob, page = curPage(), more) { // more: { credit } of a picture from the internet
  const { src, ...cv } = await keepPicture(blob);
  const w = Math.min(page.w * .6, cv.width), hh = w * cv.height / cv.width, y = pageAt(app.page) === page ? Math.max(20, Math.min(page.h - hh - 20, V.y + H / V.z / 2 - tops[app.page] - hh / 2)) : 60;
  const it = { id: uid('i'), t: 'img', x: (page.w - w) / 2, y, w, h: hh, src, ...more }; tx('แทรกรูป', () => setItems(page.id, [...S.pages.get(page.id).items, it])); if (curPage()?.id === page.id) { setTool('lasso'); select([it.id], page.id); } return it;
}
document.addEventListener('paste', e => { if (app.view !== 'editor' || e.target.matches('input,textarea')) return; const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) insertImage(f).catch(x => toast(x.message)); else if (clip) paste(); });
