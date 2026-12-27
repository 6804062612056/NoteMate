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
function stickerPic(s, px = 72, cv = h('canvas', { width: px * 2, height: px * 2 })) { const c = cv.getContext('2d'), k = px * 1.84 / Math.max(s.w, s.h); c.translate(px - s.w * k / 2, px - s.h * k / 2); Stickers.paint(c, s.id, s.w * k, s.h * k); return cv; }

// In the store there are hundreds: each is drawn when it comes near the screen, a few at a time, and until then only its place is kept.
const todo = new Map(), near = globalThis.IntersectionObserver && new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { near.unobserve(e.target); const s = todo.get(e.target); todo.delete(e.target); if (s) stickerPic(s, 72, e.target); } }, { rootMargin: '500px' });
function later(s) { const cv = h('canvas', { width: 144, height: 144 }); if (near) { todo.set(cv, s); near.observe(cv); } else stickerPic(s, 72, cv); return cv; }
const forget = () => { near?.disconnect(); todo.clear(); };
const plain = s => s.toLowerCase().replace(/[\s-]+/g, ''), hits = (id, q) => { const p = pack(id); return [p.name, p.group, p.id, p.style || '', ...p.items.flatMap(s => [s.name, s.id.split('/')[1]])].some(n => plain(n).includes(q)); };

const TABS = { stickers: ['sticker', 'แตะที่สติกเกอร์เพื่อดูตัวอย่าง โหลดแล้วอยู่ที่ปุ่มสติกเกอร์บนแถบเครื่องมือ'], papers: ['pages', 'แตะที่กระดาษเพื่อดูตัวอย่าง โหลดแล้วอยู่ในตัวเลือกกระดาษ ตอนสร้างสมุด เพิ่มหน้า หรือเปลี่ยนกระดาษ'], themes: ['shape', 'โหลดแล้วอยู่ในตั้งค่า หัวข้อธีมและหน้าตา'] };
const pack = id => Stickers.PACKS.find(p => p.id === id), groupOf = id => Papers.GROUPS.find(g => id in g[1])[0];
// What a thing looks like on its card
const ART = {
  stickers: (id, look) => h('button', { type: 'button', class: 'art stks', 'aria-label': 'ดูตัวอย่าง ' + pack(id).name, onclick: e => look(id, Math.max(0, [...e.currentTarget.children].indexOf(e.target))) }, pack(id).items.map(s => later(s))),
  papers: (id, look) => h('button', { type: 'button', class: 'art', 'aria-label': 'ดูตัวอย่าง ' + Goods.nameOf('papers', id), onclick: () => look(id) }, pic(id, 'white', 1000, 1414)),
  themes: id => styleTile(Looks.THEMES.find(t => t.id === id)),
};
const USE = { themes: ['ใช้ธีมนี้', id => go('update_settings', { style: id }).then(() => toast('เปลี่ยนธีมแล้ว')), id => Looks.now().style === id && 'ใช้อยู่'] }; // what can be put to use from here
let tab = 'stickers', asked = '', redraw = null, peeking = null; // the two that are open now: the page of the store, and the window of the large picture
const both = () => { redraw?.(); peeking?.(); };
const load = (kind, id) => { Goods.get(kind, [id]); toast(`โหลด “${Goods.nameOf(kind, id)}” แล้ว`); both(); };
function acts(kind, id, cls = 'sec') { // loading it, or what can be done with it when it is loaded
  const name = Goods.nameOf(kind, id); if (!Goods.has(kind, id)) return h('div', { class: 'do' }, h('button', { type: 'button', class: 'pri', 'aria-label': 'โหลด ' + name, onclick: () => load(kind, id) }, icon('down', 20), 'โหลด'));
  const u = USE[kind], on = u?.[2]?.(id); return h('div', { class: 'do' }, u && !on ? h('button', { type: 'button', class: cls, onclick: () => Promise.resolve(u[1](id)).then(both) }, u[0]) : h('span', { class: 'got' }, icon('done', 18), on || 'มีแล้ว'), Goods.own(kind, id) ? '' : btn('trash', 'เอาออก ' + name, () => { Goods.drop(kind, [id]); both(); toast(`เอา “${name}” ออกแล้ว`, ['เลิกทำ', () => { Goods.get(kind, [id]); both(); }]); }));
}

// ---------- the large picture ----------
const see = { color: 'white', land: false };
const seg = (name, l, on, f) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, l.map(([v, t, x]) => h('button', { type: 'button', 'aria-pressed': String(on === v), onclick: () => f(v) }, x, t)));
// The window itself: the picture on a stage, and beside it what it is and what can be done with it. step(1) and step(-1): an arrow, an arrow key or a swipe.
function frame(cls, label, step) {
  const stage = h('div', { class: 'stage' }), side = h('div', { class: 'about' }), d = h('dialog', { class: ('peek ' + cls).trim(), 'aria-label': label }, stage, side), end = () => { peeking = null; leave(d); };
  let from = null; stage.onpointerdown = e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; }; stage.onpointerup = e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1); }; stage.onpointercancel = () => { from = null; };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('pointerdown', e => { if (e.target === d) end(); }); d.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  return { d, stage, side, end, arrows: () => [btn('back', 'ก่อนหน้า', () => step(-1), { class: 'ib prev' }), btn('next', 'ถัดไป', () => step(1), { class: 'ib nxt' })], show(draw, again = draw) { Looks.dress(d); peeking = again; document.body.append(d); d.showModal(); draw(); if (touchy()) document.activeElement?.blur(); } };
}
const slide = (el, n) => play(el, [{ opacity: 0, transform: `translateX(${n * 26}px)` }, { opacity: 1, transform: 'none' }], 180);
// kind: stickers or papers. l: the ids to go through. id, i: which one first, and for a pack which sticker of it
function peek(kind, l, id, i = 0) {
  const stk = kind === 'stickers', all = stk ? l.flatMap(p => pack(p).items.map((s, n) => [p, n])) : l.map(p => [p, 0]); let size = '', at = Math.max(0, all.findIndex(x => x[0] === id && x[1] === i));
  const { d, stage, side, end, arrows, show } = frame('', 'ดูตัวอย่าง', n => { at = (at + n + all.length) % all.length; draw(); slide(stage.querySelector('canvas'), n); });
  // Drawn at the very size it is shown: a larger picture made smaller by the browser loses thin lines.
  const room = () => { const s = getComputedStyle(stage); return [stage.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), stage.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)].map(v => Math.max(60, v)); };
  function big(p) { const [w, t] = room(), k = Math.min(w / p.w, t / p.h), cv = K.pageCanvas(p, k * Math.min(3, devicePixelRatio || 1)); cv.style.width = p.w * k + 'px'; cv.style.height = p.h * k + 'px'; return cv; }
  const paper = () => big({ w: see.land ? 1414 : 1000, h: see.land ? 1000 : 1414, paper: { kind: all[at][0], color: see.color }, items: [] });
  function sticker() { const e = Stickers.piece(pack(all[at][0]).items[all[at][1]]), [rw, rt] = room(), w = 520, t = w / Math.min(1.3, Math.max(.85, rw / rt)), k = Math.min(w * .7 / e.w, t * .7 / e.h); return big({ w, h: t, paper: { kind: 'dots', color: see.color }, items: [{ ...e.items[0], w: e.w * k, h: e.h * k, x: (w - e.w * k) / 2, y: (t - e.h * k) / 2 }] }); }
  function draw() {
    const [p, n] = all[at], own = stk && pack(p).items;
    side.replaceChildren(h('header', null, h('h2', null, stk ? own[n].name : Goods.nameOf(kind, p)), btn('x', 'ปิด', end)), h('small', null, stk ? `ชุด ${pack(p).name} · ${n + 1} จาก ${own.length}` : `${groupOf(p)} · ${at + 1} จาก ${all.length}`),
      stk ? h('div', { class: 'few' }, own.map((s, j) => h('button', { type: 'button', 'aria-label': s.name, 'aria-pressed': String(j === n), onclick: () => { at += j - n; draw(); } }, stickerPic(s)))) : seg('แนวกระดาษ', [[false, 'แนวตั้ง', icon('tall', 20)], [true, 'แนวนอน', icon('flat', 20)]], see.land, v => { see.land = v; draw(); }),
      seg('สีกระดาษ', [['white', 'ขาว'], ['yellow', 'เหลือง'], ['dark', 'ดำ']].map(([v, t]) => [v, t, h('i', { class: 'chip', style: `--c:${K.PAPER_COLORS[v]}` })]), see.color, v => { see.color = v; draw(); }), stk ? h('small', null, 'โหลดครั้งเดียวได้ทั้งชุด') : '', acts(kind, p));
    size = room().join(); stage.replaceChildren(stk ? sticker() : paper(), ...arrows());
  }
  show(draw); new ResizeObserver(() => { if (d.open && size !== room().join()) draw(); }).observe(stage);
}

// ---------- all the themes that the person has ----------
// Opened from the settings. A tap shows the library in that theme; nothing changes until ใช้ธีมนี้. sample(box) draws the library in small, shade is light or dark, after() runs when something was changed.
export const myThemes = () => Looks.THEMES.filter(t => Goods.has('themes', t.id) || t.id === Looks.now().style);
export function themes(sample, shade, after) {
  let l = myThemes(), at = Math.max(0, l.findIndex(t => t.id === Looks.now().style)); const look = h('div', { class: 'look', inert: true, 'aria-hidden': 'true' }), few = h('div', { class: 'tiles' }), top = h('div', { class: 'said' }), foot = h('div', { class: 'foot' });
  const { d, stage, side, end, arrows, show } = frame('pickth', 'ธีมทั้งหมด', n => { at = (at + n + l.length) % l.length; draw(); slide(look, n); });
  function draw() {
    const was = l[at].id, y = few.scrollTop, x = few.scrollLeft, now = Looks.now().style; l = myThemes(); const i = l.findIndex(t => t.id === was); at = i < 0 ? Math.min(at, l.length - 1) : i; const t = l[at];
    Looks.dress(d); t.id === now ? Looks.dress(look) : Looks.dress(look, t.id); look.style.colorScheme = few.style.colorScheme = shade; // the theme in use is shown with the person's own changes
    top.replaceChildren(h('header', null, h('h2', null, t.name), btn('x', 'ปิด', end)), h('small', null, `ธีมของฉัน · ${at + 1} จาก ${l.length}`));
    few.replaceChildren(...l.map((o, j) => h('button', { type: 'button', 'aria-label': o.id === now ? `${o.name} ใช้อยู่` : o.name, 'aria-pressed': String(j === at), onclick: () => { at = j; draw(); } }, styleTile(o), o.id === now ? h('i', { class: 'inuse' }, icon('done', 16)) : '')));
    foot.replaceChildren(seg('ดูแบบ', [['light', 'สว่าง'], ['dark', 'มืด']], shade, v => { shade = v; draw(); }), acts('themes', t.id, 'pri'));
    few.scrollTop = y; few.scrollLeft = x; const a = few.children[at].getBoundingClientRect(), b = few.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) few.scrollTop += a.top - b.top - (b.height - a.height) / 2; if (a.left < b.left || a.right > b.right) few.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  }
  side.append(top, few, foot); stage.append(look, ...arrows()); show(() => { draw(); sample(look); }, () => { draw(); after(); });
}

// ---------- the page ----------
export function open(first) {
  if (first in Goods.KINDS) tab = first; if (document.querySelector('.sheet.shop[open]')) { redraw?.(); return Promise.resolve(); }
  const pane = h('div', { class: 'pane' }), nav = h('nav', { 'aria-label': 'หมวดของร้าน' }), room = h('main', null, pane);
  const part = (kind, title, l, every) => l.length ? h('section', { class: 'shelfof' }, h('h3', null, title), h('div', { class: 'goods ' + kind }, l.map(([id, name]) => h('article', { class: 'good', 'data-id': id }, ART[kind](id, (p, i) => peek(kind, every, p, i)), h('b', null, name), acts(kind, id))))) : '';
  function draw() {
    const y = room.scrollTop, l = Goods.list(tab), every = (tab === 'stickers' ? Stickers.GROUPS.flatMap(g => l.filter(([id]) => pack(id).group === g)) : l).map(x => x[0]);
    nav.replaceChildren(...Object.entries(Goods.KINDS).map(([k, t]) => h('button', { type: 'button', class: 'nav', 'data-k': k, 'aria-current': k === tab ? 'true' : null, onclick: () => { tab = k; draw(); room.scrollTop = 0; play(pane, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); } }, icon(TABS[k][0], 22), h('span', null, t), Goods.taken(k).length ? h('small', null, Goods.taken(k).length) : null)));
    const box = h('div', { class: 'shelves' }), fill = () => {
      forget(); const q = plain(asked), some = tab === 'stickers' && q ? l.filter(([id]) => hits(id, q)) : l;
      box.replaceChildren(...(tab === 'papers' ? Papers.GROUPS.map(([g, x]) => part(tab, g, l.filter(([id]) => id in x), every)) : tab === 'stickers' ? some.length ? Stickers.GROUPS.map(g => part(tab, g, some.filter(([id]) => pack(id).group === g), every)) : [h('small', null, `ไม่มีสติกเกอร์ชื่อ “${asked}” ลองคำอื่น หรือบอก AI ให้ทำจากรูปได้`)] : [part(tab, `ทั้งหมด ${l.length} แบบ`, l, every)]));
    };
    fill(); pane.replaceChildren(h('div', { class: 'shophead' }, h('h3', null, Goods.KINDS[tab]), h('small', null, TABS[tab][1])), tab === 'stickers' ? h('input', { type: 'search', id: 'find-sticker', value: asked, placeholder: `ค้นใน ${l.length} ชุด เช่น แมว สีน้ำ นีออน`, 'aria-label': 'ค้นหาสติกเกอร์', autocomplete: 'off', oninput: e => { asked = e.target.value; fill(); } }) : '', box); room.scrollTop = y;
  }
  return sheet('prefs shop', 'ร้านค้า', (d, close) => { Looks.dress(d); redraw = draw; d.redraw = () => { Looks.dress(d); draw(); }; draw(); return [h('aside', null, h('header', null, btn('back', 'กลับ', close), h('h2', null, 'ร้านค้า')), nav, h('small', { class: 'free' }, 'ฟรีทุกอย่าง และตามไปทุกเครื่องที่ล็อกอิน')), room]; }).then(() => { redraw = null; asked = ''; forget(); });
}
