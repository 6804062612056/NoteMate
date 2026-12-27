// The store: a page of its own with stickers, papers, sets of colours, themes and fonts. All free, taken with one tap.
import { saveSettings, S } from './store.js';
import * as E from './editor.js';
import * as Goods from './goods.js';
import * as Fonts from './fonts.js';
import * as Papers from './papers.js';
import * as Looks from './looks.js';
import * as Stickers from './stickers.js';
import { pic } from './paperpick.js';
import { play } from './anim.js';
import { go } from './go.js';
import { h, icon, btn, sheet, toast } from './ui.js';

export function styleTile(t) { const d = h('span', { class: 'tile' }, h('i', { class: 'ts' }, h('u'), h('u'), h('u')), h('i', { class: 'tm' }, h('b', null, t.name), h('span', { class: 'tb' }, h('u'), h('u'), h('u')), h('em'))); return Looks.dress(d, t.id); }
export function stickerPic(s, px = 72) { const cv = h('canvas', { width: px * 2, height: px * 2 }), c = cv.getContext('2d'), k = px * 1.84 / Math.max(s.w, s.h); c.translate(px - s.w * k / 2, px - s.h * k / 2); Stickers.paint(c, s.id, s.w * k, s.h * k); return cv; }

const TABS = { stickers: ['sticker', 'โหลดแล้วอยู่ที่ปุ่มสติกเกอร์บนแถบเครื่องมือ'], papers: ['pages', 'โหลดแล้วอยู่ในตัวเลือกกระดาษ ตอนสร้างสมุด เพิ่มหน้า หรือเปลี่ยนกระดาษ'], colors: ['drop', 'โหลดแล้วอยู่ในชุดสี ตอนแตะสีที่ใช้อยู่บนแถบเครื่องมือ'], themes: ['shape', 'โหลดแล้วอยู่ในตั้งค่า หัวข้อธีมและหน้าตา'], fonts: ['text', 'โหลดแล้วอยู่ในตัวเลือกฟอนต์ของข้อความและของธีม'] };
const dots = l => h('span', { class: 'dotrow' }, l.map(c => h('i', { style: `--c:${c}` })));
// What a thing looks like on its card
const ART = {
  stickers: id => h('span', { class: 'stks' }, Stickers.PACKS.find(p => p.id === id).items.map(s => stickerPic(s))),
  papers: id => pic(id, 'white', 1000, 1414),
  colors: id => { const p = Goods.COLORS.find(c => c.id === id); return h('span', { class: 'pal' }, dots(p.main), dots(p.marker)); },
  themes: id => styleTile(Looks.THEMES.find(t => t.id === id)),
};
const useColors = p => { // on the bar, for the pens and the highlighter. Taking it back brings everything back
  const T = E.T, was = { set: { colors_pen: S.settings.colors_pen ?? null, colors_marker: S.settings.colors_marker ?? null }, tools: structuredClone(Object.fromEntries([...E.PENS, 'marker'].map(n => [n, T[n]]))) };
  saveSettings({ colors_pen: p.main, colors_marker: p.marker }); E.tune(T.pen, { c: p.main[0] }); E.tune('marker', { c: p.marker[0] });
  toast(`ใช้ “${p.name}” บนแถบสีแล้ว`, ['เลิกทำ', () => { saveSettings(was.set); E.putTools({ tools: was.tools }); }]);
};
const USE = { // what can be put to use from here
  colors: ['ใช้บนแถบสี', id => useColors(Goods.COLORS.find(c => c.id === id))],
  themes: ['ใช้ธีมนี้', id => go('update_settings', { style: id }).then(() => toast('เปลี่ยนธีมแล้ว')), id => Looks.now().style === id && 'ใช้อยู่'],
};
let tab = 'stickers'; const busy = new Set();
export function open(first) {
  if (first in Goods.KINDS) tab = first; if (document.querySelector('.sheet.shop[open]')) return Promise.resolve();
  const pane = h('div', { class: 'pane' }), nav = h('nav', { 'aria-label': 'หมวดของร้าน' }), room = h('main', null, pane); let d, seen;
  const load = async (kind, ids) => { ids = ids.filter(id => !Goods.has(kind, id)); if (!ids.length) return; ids.forEach(id => busy.add(kind + id)); draw(); try { await Goods.get(kind, ids); toast(ids.length > 1 ? `โหลดแล้ว ${ids.length} อย่าง` : `โหลด “${Goods.nameOf(kind, ids[0])}” แล้ว`); } catch (e) { toast(e.message); } finally { ids.forEach(id => busy.delete(kind + id)); draw(); } };
  const acts = (kind, id, name) => {
    if (busy.has(kind + id)) return h('div', { class: 'do' }, h('button', { type: 'button', class: 'sec', disabled: true }, 'กำลังโหลด…')); if (!Goods.has(kind, id)) return h('div', { class: 'do' }, h('button', { type: 'button', class: 'pri', 'aria-label': 'โหลด ' + name, onclick: () => load(kind, [id]) }, icon('down', 20), 'โหลด'));
    const u = USE[kind], on = u?.[2]?.(id); return h('div', { class: 'do' }, u && !on ? h('button', { type: 'button', class: 'sec', onclick: () => Promise.resolve(u[1](id)).then(draw) }, u[0]) : h('span', { class: 'got' }, icon('done', 18), on || 'มีแล้ว'), btn('trash', 'เอาออก ' + name, () => { Goods.drop(kind, [id]); draw(); toast(`เอา “${name}” ออกแล้ว`, ['เลิกทำ', () => Goods.get(kind, [id]).then(draw)]); }));
  };
  const all = (kind, ids) => { const left = ids.filter(id => !Goods.has(kind, id)); return left.length > 1 ? h('button', { type: 'button', class: 'word', onclick: () => load(kind, left) }, `โหลดทั้งหมด (${left.length})`) : ''; };
  const card = kind => ([id, name]) => h('article', { class: 'good', 'data-id': id }, ART[kind](id), h('b', null, name), acts(kind, id, name));
  const part = (kind, title, l) => l.length ? h('section', { class: 'shelfof' }, h('header', null, h('h3', null, title), all(kind, l.map(x => x[0]))), h('div', { class: 'goods ' + kind }, l.map(card(kind)))) : '';
  const body = {
    papers: l => Papers.GROUPS.map(([g, x]) => part('papers', g, l.filter(([id]) => id in x))),
    fonts: l => Fonts.GROUPS.map(([g, x]) => { const mine = l.filter(([id]) => x.includes(id)); return mine.length ? h('section', { class: 'shelfof' }, h('header', null, h('h3', null, g)), h('div', { class: 'goods fonts-of' }, mine.map(([id]) => { const th = Fonts.THAI.has(id), t = h('span', { class: 'say', 'data-f': id }, th ? 'สวัสดี Aa 123' : 'Hello Aa 123'); seen.observe(t); return h('article', { class: 'good', 'data-id': id }, t, h('b', null, id), acts('fonts', id, id)); }))) : ''; }),
  };
  function draw() {
    if (!d) return; const y = room.scrollTop; seen?.disconnect(); seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); e.target.style.fontFamily = Fonts.css(e.target.dataset.f); } }), { root: room, rootMargin: '150px' });
    nav.replaceChildren(...Object.entries(Goods.KINDS).map(([k, t]) => h('button', { type: 'button', class: 'nav', 'data-k': k, 'aria-current': k === tab ? 'true' : null, onclick: () => { tab = k; draw(); room.scrollTop = 0; play(pane, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); } }, icon(TABS[k][0], 22), h('span', null, t), Goods.taken(k).length ? h('small', null, Goods.taken(k).length) : null)));
    const l = Goods.list(tab); pane.replaceChildren(h('div', { class: 'shophead' }, h('h3', null, Goods.KINDS[tab]), h('small', null, TABS[tab][1])), ...(body[tab]?.(l) || [part(tab, `ทั้งหมด ${l.length} ชุด`, l)])); room.scrollTop = y;
  }
  return sheet('prefs shop', 'ร้านค้า', (dialog, close) => { d = dialog; Looks.dress(d); d.redraw = () => { Looks.dress(d); draw(); }; draw(); return [h('aside', null, h('header', null, btn('back', 'กลับ', close), h('h2', null, 'ร้านค้า')), nav, h('small', { class: 'free' }, 'ฟรีทุกอย่าง และตามไปทุกเครื่องที่ล็อกอิน')), room]; }).then(() => { seen?.disconnect(); d = null; });
}
