// The store: a page of its own with stickers, papers and themes. All free, taken with one tap. Stickers and papers can be looked at large first.
import * as Goods from './goods.js';
import * as K from './ink.js';
import * as Papers from './papers.js';
import * as Looks from './looks.js';
import * as Stickers from './stickers.js';
import { pic } from './paperpick.js';
import { play } from './anim.js';
import { go } from './go.js';
import { h, icon, btn, sheet, toast, leave, touchy } from './ui.js';

export function styleTile(t) { const d = h('span', { class: 'tile' }, h('i', { class: 'ts' }, h('u'), h('u'), h('u')), h('i', { class: 'tm' }, h('b', null, t.name), h('span', { class: 'tb' }, h('u'), h('u'), h('u')), h('em'))); return Looks.dress(d, t.id); }
function stickerPic(s, px = 72) { const cv = h('canvas', { width: px * 2, height: px * 2 }), c = cv.getContext('2d'), k = px * 1.84 / Math.max(s.w, s.h); c.translate(px - s.w * k / 2, px - s.h * k / 2); Stickers.paint(c, s.id, s.w * k, s.h * k); return cv; }

const TABS = { stickers: ['sticker', 'แตะที่สติกเกอร์เพื่อดูตัวอย่าง โหลดแล้วอยู่ที่ปุ่มสติกเกอร์บนแถบเครื่องมือ'], papers: ['pages', 'แตะที่กระดาษเพื่อดูตัวอย่าง โหลดแล้วอยู่ในตัวเลือกกระดาษ ตอนสร้างสมุด เพิ่มหน้า หรือเปลี่ยนกระดาษ'], themes: ['shape', 'โหลดแล้วอยู่ในตั้งค่า หัวข้อธีมและหน้าตา'] };
const pack = id => Stickers.PACKS.find(p => p.id === id), groupOf = id => Papers.GROUPS.find(g => id in g[1])[0];
// What a thing looks like on its card
const ART = {
  stickers: (id, look) => h('button', { type: 'button', class: 'art stks', 'aria-label': 'ดูตัวอย่าง ' + pack(id).name, onclick: e => look(id, Math.max(0, [...e.currentTarget.children].indexOf(e.target))) }, pack(id).items.map(s => stickerPic(s))),
  papers: (id, look) => h('button', { type: 'button', class: 'art', 'aria-label': 'ดูตัวอย่าง ' + Goods.nameOf('papers', id), onclick: () => look(id) }, pic(id, 'white', 1000, 1414)),
  themes: id => styleTile(Looks.THEMES.find(t => t.id === id)),
};
const USE = { themes: ['ใช้ธีมนี้', id => go('update_settings', { style: id }).then(() => toast('เปลี่ยนธีมแล้ว')), id => Looks.now().style === id && 'ใช้อยู่'] }; // what can be put to use from here
let tab = 'stickers', redraw = null, peeking = null; // the two that are open now: the page of the store, and the window of the large picture
const both = () => { redraw?.(); peeking?.(); };
const load = (kind, id) => { Goods.get(kind, [id]); toast(`โหลด “${Goods.nameOf(kind, id)}” แล้ว`); both(); };
function acts(kind, id) { // loading it, or what can be done with it when it is loaded
  const name = Goods.nameOf(kind, id); if (!Goods.has(kind, id)) return h('div', { class: 'do' }, h('button', { type: 'button', class: 'pri', 'aria-label': 'โหลด ' + name, onclick: () => load(kind, id) }, icon('down', 20), 'โหลด'));
  const u = USE[kind], on = u?.[2]?.(id); return h('div', { class: 'do' }, u && !on ? h('button', { type: 'button', class: 'sec', onclick: () => Promise.resolve(u[1](id)).then(both) }, u[0]) : h('span', { class: 'got' }, icon('done', 18), on || 'มีแล้ว'), btn('trash', 'เอาออก ' + name, () => { Goods.drop(kind, [id]); both(); toast(`เอา “${name}” ออกแล้ว`, ['เลิกทำ', () => { Goods.get(kind, [id]); both(); }]); }));
}

// ---------- the large picture ----------
const see = { color: 'white', land: false };
// kind: stickers or papers. l: the ids to go through. id, i: which one first, and for a pack which sticker of it
function peek(kind, l, id, i = 0) {
  const stk = kind === 'stickers', all = stk ? l.flatMap(p => pack(p).items.map((s, n) => [p, n])) : l.map(p => [p, 0]); let size = '', at = Math.max(0, all.findIndex(x => x[0] === id && x[1] === i));
  const stage = h('div', { class: 'stage' }), side = h('div', { class: 'about' }), d = h('dialog', { class: 'peek', 'aria-label': 'ดูตัวอย่าง' }, stage, side), end = () => { peeking = null; leave(d); };
  const step = n => { at = (at + n + all.length) % all.length; draw(); play(stage.querySelector('canvas'), [{ opacity: 0, transform: `translateX(${n * 26}px)` }, { opacity: 1, transform: 'none' }], 180); };
  const seg = (name, l, on, f) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, l.map(([v, t, x]) => h('button', { type: 'button', 'aria-pressed': String(on === v), onclick: () => { f(v); draw(); } }, x, t)));
  // Drawn at the very size it is shown: a larger picture made smaller by the browser loses thin lines.
  const room = () => { const s = getComputedStyle(stage); return [stage.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), stage.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)].map(v => Math.max(60, v)); };
  function big(p) { const [w, t] = room(), k = Math.min(w / p.w, t / p.h), cv = K.pageCanvas(p, k * Math.min(3, devicePixelRatio || 1)); cv.style.width = p.w * k + 'px'; cv.style.height = p.h * k + 'px'; return cv; }
  const paper = () => big({ w: see.land ? 1414 : 1000, h: see.land ? 1000 : 1414, paper: { kind: all[at][0], color: see.color }, items: [] });
  function sticker() { const e = Stickers.piece(pack(all[at][0]).items[all[at][1]]), [rw, rt] = room(), w = 520, t = w / Math.min(1.3, Math.max(.85, rw / rt)), k = Math.min(w * .7 / e.w, t * .7 / e.h); return big({ w, h: t, paper: { kind: 'dots', color: see.color }, items: [{ ...e.items[0], w: e.w * k, h: e.h * k, x: (w - e.w * k) / 2, y: (t - e.h * k) / 2 }] }); }
  function draw() {
    const [p, n] = all[at], own = stk && pack(p).items;
    side.replaceChildren(h('header', null, h('h2', null, stk ? own[n].name : Goods.nameOf(kind, p)), btn('x', 'ปิด', end)), h('small', null, stk ? `ชุด ${pack(p).name} · ${n + 1} จาก ${own.length}` : `${groupOf(p)} · ${at + 1} จาก ${all.length}`),
      stk ? h('div', { class: 'few' }, own.map((s, j) => h('button', { type: 'button', 'aria-label': s.name, 'aria-pressed': String(j === n), onclick: () => { at += j - n; draw(); } }, stickerPic(s)))) : seg('แนวกระดาษ', [[false, 'แนวตั้ง', icon('tall', 20)], [true, 'แนวนอน', icon('flat', 20)]], see.land, v => { see.land = v; }),
      seg('สีกระดาษ', [['white', 'ขาว'], ['yellow', 'เหลือง'], ['dark', 'ดำ']].map(([v, t]) => [v, t, h('i', { class: 'chip', style: `--c:${K.PAPER_COLORS[v]}` })]), see.color, v => { see.color = v; }), stk ? h('small', null, 'โหลดครั้งเดียวได้ทั้งชุด') : '', acts(kind, p));
    size = room().join(); stage.replaceChildren(stk ? sticker() : paper(), btn('back', 'ก่อนหน้า', () => step(-1), { class: 'ib prev' }), btn('next', 'ถัดไป', () => step(1), { class: 'ib nxt' }));
  }
  let from = null; stage.onpointerdown = e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; }; stage.onpointerup = e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1); }; stage.onpointercancel = () => { from = null; };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('pointerdown', e => { if (e.target === d) end(); }); d.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  Looks.dress(d); peeking = draw; document.body.append(d); d.showModal(); draw(); if (touchy()) document.activeElement?.blur(); new ResizeObserver(() => { if (d.open && size !== room().join()) draw(); }).observe(stage);
}

// ---------- the page ----------
export function open(first) {
  if (first in Goods.KINDS) tab = first; if (document.querySelector('.sheet.shop[open]')) { redraw?.(); return Promise.resolve(); }
  const pane = h('div', { class: 'pane' }), nav = h('nav', { 'aria-label': 'หมวดของร้าน' }), room = h('main', null, pane);
  const part = (kind, title, l, every) => l.length ? h('section', { class: 'shelfof' }, h('h3', null, title), h('div', { class: 'goods ' + kind }, l.map(([id, name]) => h('article', { class: 'good', 'data-id': id }, ART[kind](id, (p, i) => peek(kind, every, p, i)), h('b', null, name), acts(kind, id))))) : '';
  function draw() {
    const y = room.scrollTop, l = Goods.list(tab), every = (tab === 'stickers' ? Stickers.GROUPS.flatMap(g => l.filter(([id]) => pack(id).group === g)) : l).map(x => x[0]);
    nav.replaceChildren(...Object.entries(Goods.KINDS).map(([k, t]) => h('button', { type: 'button', class: 'nav', 'data-k': k, 'aria-current': k === tab ? 'true' : null, onclick: () => { tab = k; draw(); room.scrollTop = 0; play(pane, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); } }, icon(TABS[k][0], 22), h('span', null, t), Goods.taken(k).length ? h('small', null, Goods.taken(k).length) : null)));
    pane.replaceChildren(h('div', { class: 'shophead' }, h('h3', null, Goods.KINDS[tab]), h('small', null, TABS[tab][1])), ...(tab === 'papers' ? Papers.GROUPS.map(([g, x]) => part(tab, g, l.filter(([id]) => id in x), every)) : tab === 'stickers' ? Stickers.GROUPS.map(g => part(tab, g, l.filter(([id]) => pack(id).group === g), every)) : [part(tab, `ทั้งหมด ${l.length} แบบ`, l, every)])); room.scrollTop = y;
  }
  return sheet('prefs shop', 'ร้านค้า', (d, close) => { Looks.dress(d); redraw = draw; d.redraw = () => { Looks.dress(d); draw(); }; draw(); return [h('aside', null, h('header', null, btn('back', 'กลับ', close), h('h2', null, 'ร้านค้า')), nav, h('small', { class: 'free' }, 'ฟรีทุกอย่าง และตามไปทุกเครื่องที่ล็อกอิน')), room]; }).then(() => { redraw = null; });
}
