// Choosing paper: size, upright or on its side, colour, and a template. Used for new pages, new notebooks and the paper of a page.
import * as K from './ink.js';
import * as Papers from './papers.js';
import * as Goods from './goods.js';
import { S, on } from './store.js';
import { toShop } from './go.js';
import { h, icon } from './ui.js';

let open; on('settings', () => { if (open?.box.isConnected) open.draw(); }); // a paper was loaded meanwhile
const last = { size: '', land: null, color: null }; // kept while the app is open, so that adding several pages does not start over
export const pic = (kind, color, w, t) => K.pageCanvas({ w, h: t, paper: { kind, color }, items: [], pic: true }, 116 / Math.max(w, t * .74));
// like: a page whose size can be taken over. value: with it, tapping a template only marks it; without it, tapping calls done at once. plain: only templates and colour.
export function papers({ like, value, plain, color, done }) {
  const o = { size: like && !last.size ? 'same' : last.size || 'a4', land: last.land ?? (like ? like.w > like.h : false), color: color || last.color || like?.paper?.color || 'white', kind: value }; if (!like && o.size === 'same') o.size = 'a4';
  const used = new Set([value, like?.paper?.kind, ...[...S.pages.values()].map(p => p.paper?.kind)]), mine = k => Goods.has('papers', k) || used.has(k); // what is written on already stays here, loaded or not
  const box = h('div', { class: 'choose' }), dims = () => o.size === 'same' ? (o.land === like.w > like.h ? { w: like.w, h: like.h } : { w: like.h, h: like.w }) : Papers.sizeOf(o.size, o.land);
  const answer = () => ({ paper: o.kind, paper_color: o.color, ...(!plain && { ...(o.size === 'same' ? { like: true } : { page_size: o.size }), landscape: o.land }) }), set = v => { Object.assign(o, v); if (!plain) Object.assign(last, { size: o.size, land: o.land, color: o.color }); const y = box.querySelector('.kinds')?.scrollTop; draw(); if (y) box.querySelector('.kinds').scrollTop = y; };
  const seg = (name, l, on, f) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, l.map(([v, t, ic]) => h('button', { type: 'button', 'aria-pressed': String(on === v), onclick: () => f(v) }, ic, t)));
  function draw() {
    const { w, h: t } = plain && like ? like : dims();
    box.replaceChildren(plain ? '' : h('div', { class: 'psize' }, h('label', null, 'ขนาด', h('select', { id: 'paper-size', onchange: e => set({ size: e.target.value }) }, [...(like ? [['same', 'เท่าหน้านี้']] : []), ...Object.entries(Papers.SIZES).map(([k, x]) => [k, x[0]])].map(([v, x]) => h('option', { value: v, selected: v === o.size }, x)))),
      seg('แนวกระดาษ', [[false, 'แนวตั้ง', icon('tall', 20)], [true, 'แนวนอน', icon('flat', 20)]], o.land, land => set({ land }))),
    seg('สีกระดาษ', [['white', 'ขาว'], ['yellow', 'เหลือง'], ['dark', 'ดำ']].map(([v, x]) => [v, x, h('i', { class: 'chip', style: `--c:${K.PAPER_COLORS[v]}` })]), o.color, color => { set({ color }); if (plain) done({ paper_color: color }, true); }),
    h('div', { class: 'kinds' }, Papers.GROUPS.map(([name, l]) => [name, Object.entries(l).filter(([k]) => mine(k))]).filter(x => x[1].length).map(([name, l]) => h('section', null, h('h4', null, name), h('div', { class: 'papers' + (w > t ? ' land' : '') }, l.map(([k, x]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': value || plain ? String(o.kind === k) : null, onclick: () => { o.kind = k; value && !plain ? set({}) : done(answer()); } }, pic(k, o.color, w, t), x)))))), toShop('papers', 'กระดาษแบบอื่นในร้านค้า'));
  }
  draw(); box.answer = answer; open = { box, draw }; return box;
}
