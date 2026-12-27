// The shelf of reusable elements. (Flashcards were taken out in 14.0; decks made before stay in the data, in sync and in backups.)
import { S } from './store.js';
import * as K from './ink.js';
import * as E from './editor.js';
import { h, btn, popover, closePop, toast, askText } from './ui.js';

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
export const elements = () => [...S.elems.values(), ...BUILT];
function pic(e) { const s = 88, cv = h('canvas', { width: s * 2, height: s * 2 }), c = cv.getContext('2d'), k = Math.min(s * 1.8 / e.w, s * 1.8 / e.h); c.translate(s - e.w * k / 2, s - e.h * k / 2); c.scale(k, k); e.items.forEach(i => K.drawItem(c, i, false)); return cv; }
export function shelf(at, go) {
  const mine = [...S.elems.values()], cell = e => h('div', { class: 'el' }, h('button', { type: 'button', onclick: () => { closePop(); go('insert_element', { element_id: e.id }); } }, pic(e), h('span', null, e.name)), e.built ? null : btn('x', 'ลบ ' + e.name, () => { closePop(); go('delete_element', { element_id: e.id }); }));
  popover(at, h('div', { class: 'optsbox els' }, h('b', null, 'ชิ้นส่วนของฉัน'), mine.length ? h('div', null, mine.map(cell)) : h('small', null, 'วงเลือกสิ่งที่วาดไว้ แล้วกดเพิ่มเติม → เก็บเป็นชิ้นส่วน'), h('b', null, 'มีให้พร้อมใช้'), h('div', null, BUILT.map(cell))));
}
export async function keep(go) { const ids = E.selected().map(i => i.id), page = E.sel?.pid; if (!ids.length) return; const name = await askText('เก็บเป็นชิ้นส่วน', 'ชิ้นส่วนใหม่'); if (name && await go('save_element', { page_id: page, ids, name })) toast('เก็บแล้ว อยู่ที่ปุ่มชิ้นส่วนบนแถบเครื่องมือ'); }
