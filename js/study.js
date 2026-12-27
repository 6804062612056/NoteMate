// Stickers: the person's own, the packs taken from the store, and a few drawn ones that come with the app. In the data and the commands they are called elements. (Flashcards were taken out in 2.0; decks made before stay in the data, in sync and in backups.)
import { S, tx, put, uid, emit, loadImage } from './store.js';
import * as K from './ink.js';
import * as E from './editor.js';
import * as Goods from './goods.js';
import * as Stickers from './stickers.js';
import { h, btn, icon, popover, closePop, toast, askText, pick } from './ui.js';

const ln = (...p) => ({ t: 'shape', k: 'line', c: '#16181f', w: 3, p }), ar = (...p) => ({ ...ln(...p), k: 'arrow' }), poly = (c, fill, ...p) => ({ t: 'shape', k: 'poly', c, w: 3, fill, p });
const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 34 : 80, a = i * Math.PI / 5 - Math.PI / 2; return [80 + r * Math.cos(a), 80 + r * Math.sin(a)]; }).flat();
const BUILT = [
  ['axes', 'แกน x y', [ar(0, 200, 400, 200), ar(200, 400, 200, 0), ...[1, 2, 3, 5, 6, 7].flatMap(i => [ln(i * 50, 193, i * 50, 207), ln(193, i * 50, 207, i * 50)])]],
  ['numbers', 'เส้นจำนวน', [ar(0, 20, 600, 20), ...Array.from({ length: 11 }, (_, i) => ln(40 + i * 50, 8, 40 + i * 50, 32))]],
  ['table', 'ตาราง', [poly('#16181f', null, 0, 0, 540, 0, 540, 240, 0, 240), ...[1, 2, 3].map(i => ln(0, i * 60, 540, i * 60)), ...[1, 2].map(i => ln(i * 180, 0, i * 180, 240))]],
  ['speech', 'กล่องคำพูด', [poly('#16181f', '#ffffff', 0, 0, 300, 0, 300, 140, 110, 140, 60, 190, 66, 140, 0, 140)]],
  ['star', 'ดาว', [poly('#f08a00', '#ffd43b', ...star)]],
  ['check', 'ถูก', [{ ...ln(0, 60, 45, 105), c: '#0c8a5b', w: 14 }, { ...ln(45, 105, 130, 0), c: '#0c8a5b', w: 14 }]],
  ['wrong', 'ผิด', [{ ...ln(0, 0, 100, 100), c: '#e0312f', w: 14 }, { ...ln(100, 0, 0, 100), c: '#e0312f', w: 14 }]],
  ['venn', 'แผนภาพเวนน์', [{ t: 'shape', k: 'ellipse', c: '#2447f9', w: 3, fill: '#2447f922', p: [130, 130, 260, 130, 130, 260] }, { t: 'shape', k: 'ellipse', c: '#e0312f', w: 3, fill: '#e0312f22', p: [270, 130, 400, 130, 270, 260] }]],
].map(([id, name, items]) => { items = items.map((i, n) => ({ id: id + n, ...i })); const b = K.union(items); return { id, name, built: true, w: b.w, h: b.h, items: items.map(i => K.transform(i, { dx: -b.x, dy: -b.y })) }; });
const packs = () => Goods.packs().map(p => ({ ...p, items: p.items.map(Stickers.piece) }));
export const elements = () => [...S.elems.values(), ...BUILT, ...packs().flatMap(p => p.items)];
export const element = id => elements().find(e => e.id === id) || Stickers.pieceOf(id); // one of the store can be used before it is loaded
function pic(e) { const s = 88, cv = h('canvas', { width: s * 2, height: s * 2 }), c = cv.getContext('2d'), k = Math.min(s * 1.8 / e.w, s * 1.8 / e.h), draw = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s * 2, s * 2); c.translate(s - e.w * k / 2, s - e.h * k / 2); c.scale(k, k); e.items.forEach(i => K.drawItem(c, i, false)); }; draw(); const src = [...new Set(e.items.map(i => i.src).filter(Boolean))]; if (src.length) Promise.all(src.map(i => loadImage(i).catch(() => 0))).then(draw); return cv; }

// ---------- the panel of stickers ----------
let tab = 'mine';
export function shelf(at, go) {
  const box = h('div', { class: 'optsbox els' }), sets = [{ id: 'mine', name: 'ของฉัน' }, ...packs(), { id: 'built', name: 'พื้นฐาน', items: BUILT }]; if (!sets.some(s => s.id === tab)) tab = 'mine';
  const cell = e => h('div', { class: 'el' }, h('button', { type: 'button', 'data-id': e.id, onclick: () => { closePop(); go('insert_element', { element_id: e.id }); } }, pic(e), h('span', null, e.name)), e.built ? null : btn('x', 'ลบ ' + e.name, async () => { await go('delete_element', { element_id: e.id }); draw(); }));
  const add = (ic, text, f) => h('div', { class: 'el' }, h('button', { type: 'button', class: 'add', onclick: f }, h('i', null, icon(ic, 30)), h('span', null, text)));
  function draw() {
    const mine = tab === 'mine', items = mine ? [...S.elems.values()].reverse() : sets.find(s => s.id === tab).items, some = E.selected().length > 0;
    box.replaceChildren(h('header', null, h('b', null, 'สติกเกอร์'), h('button', { type: 'button', class: 'sec', onclick: () => emit('shop', 'stickers') }, icon('shop', 20), 'ร้านค้า')),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'ชุดสติกเกอร์' }, sets.map(s => h('button', { type: 'button', 'data-k': s.id, 'aria-pressed': String(s.id === tab), onclick: () => { tab = s.id; draw(); } }, s.name))),
      h('div', { class: 'cells' }, mine ? [some ? add('lasso', 'เก็บที่เลือกอยู่', () => { closePop(); keep(go); }) : null, add('img', 'เพิ่มจากรูป', () => fromPicture(at, go))] : null, items.map(cell)),
      mine ? h('small', null, 'หรือใช้เครื่องมือเลือก วงสิ่งที่วาดไว้ แล้วกดเพิ่มเติม → เก็บเป็นสติกเกอร์') : '');
    box.querySelector('.seg [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  draw(); popover(at, box); box.querySelector('.seg [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const kept = () => { tab = 'mine'; toast('เก็บแล้ว อยู่ที่ปุ่มสติกเกอร์บนแถบเครื่องมือ'); };
export async function keep(go) { const ids = E.selected().map(i => i.id), page = E.sel?.pid; if (!ids.length) return; const name = await askText('เก็บเป็นสติกเกอร์', 'สติกเกอร์ใหม่'); if (name && await go('save_element', { page_id: page, ids, name })) kept(); }
// A sticker of one's own from a picture file. A see-through background stays see-through.
async function fromPicture(at, go) {
  const l = await pick('image/*', true); if (!l.length) return; closePop();
  try { for (const f of l) { const { src, width, height } = await E.keepPicture(f, 900), k = 220 / Math.max(width, height), w = width * k, hh = height * k, id = uid('el'); tx('เพิ่มสติกเกอร์', () => put('elems', id, { id, name: (f.name || '').replace(/\.\w+$/, '').slice(0, 40) || 'สติกเกอร์ของฉัน', w, h: hh, items: [{ id: uid('i'), t: 'img', x: 0, y: 0, w, h: hh, src }] })); } kept(); } catch (e) { console.error(e); toast(e.message); }
}
