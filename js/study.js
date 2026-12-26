// Flashcards with spaced review, and the shelf of reusable elements.
import { S, app, put, emit } from './store.js';
import * as K from './ink.js';
import * as E from './editor.js';
import { h, btn, icon, dialog, popover, closePop, toast, askText } from './ui.js';

const DAY = 864e5, STEPS = [0, 1, 3, 7, 16, 35]; // days until a card returns, by level
export const due = d => d.cards.filter(c => (c.due || 0) <= Date.now());
const grade = (id, card, ok) => { const d = S.decks.get(id); if (d) put('decks', id, { ...d, cards: d.cards.map(c => { if (c.id !== card) return c; const n = ok === 0 ? 0 : ok === 1 ? Math.max(1, c.n || 0) : Math.min(5, (c.n || 0) + 1); return { ...c, n, due: Date.now() + STEPS[n] * DAY }; }) }); };
export function study(id) {
  const d = S.decks.get(id); if (!d.cards.length) return toast('ชุดนี้ยังไม่มีการ์ด');
  const list = due(d), q = (list.length ? list : d.cards).map(c => c.id).sort(() => Math.random() - .5), total = q.length; let done = 0;
  const box = h('dialog', { class: 'study', 'aria-label': 'ทบทวน ' + d.name }), end = () => { box.close(); box.remove(); emit('change', { kind: 'decks', id }); };
  const show = open => {
    const c = S.decks.get(id)?.cards.find(c => c.id === q[0]); if (!c && q.length) { q.shift(); return show(); }
    const head = h('header', null, h('b', null, d.name), h('span', null, `${done} / ${total}`), btn('x', 'ปิด', end));
    if (!c) return box.replaceChildren(head, h('div', { class: 'card' }, h('p', null, 'ทบทวนครบแล้ว')), h('div', { class: 'acts' }, h('button', { type: 'button', class: 'pri', onclick: end }, 'เสร็จ')));
    const say = g => { grade(id, c.id, g); q.shift(); if (g === 0) q.push(c.id); else done++; show(); };
    box.replaceChildren(head, h('div', { class: 'card' }, h('p', null, c.q), open ? h('p', { class: 'back' }, c.a) : null), h('div', { class: 'acts' }, open ? [['จำไม่ได้', 0, 'sec'], ['พอได้', 1, 'sec'], ['จำได้', 2, 'pri']].map(([t, g, k]) => h('button', { type: 'button', class: k, onclick: () => say(g) }, t)) : h('button', { type: 'button', class: 'pri', onclick: () => show(true) }, 'ดูคำตอบ')));
  };
  box.addEventListener('cancel', e => { e.preventDefault(); end(); }); document.body.append(box); show(); box.showModal();
}
export async function edit(id, go) {
  const d = S.decks.get(id), name = h('input', { id: 'deck-name', value: d?.name || '', placeholder: 'ชื่อชุดการ์ด', maxlength: '120', autocomplete: 'off' }), list = h('div', { class: 'cardlist' });
  const row = c => { const r = h('div', { 'data-id': c?.id || '' }, h('textarea', { rows: 2, placeholder: 'คำถาม', 'aria-label': 'คำถาม' }), h('textarea', { rows: 2, placeholder: 'คำตอบ', 'aria-label': 'คำตอบ' }), btn('trash', 'ลบการ์ดนี้', () => r.remove())); const [q, a] = r.querySelectorAll('textarea'); q.value = c?.q || ''; a.value = c?.a || ''; list.append(r); return q; };
  (d?.cards.length ? d.cards : [null, null]).forEach(row);
  if (!await dialog(d ? 'แก้ชุดการ์ด' : 'ชุดการ์ดใหม่', h('div', { class: 'bookform' }, h('label', null, 'ชื่อ', name), list, h('button', { type: 'button', class: 'sec', onclick: () => row().focus() }, 'เพิ่มการ์ด')), [['ยกเลิก', null], ['บันทึก', true]])) return;
  const rows = [...list.children].map(r => { const [q, a] = r.querySelectorAll('textarea'); return { id: r.dataset.id, front: q.value.trim(), back: a.value.trim() }; }).filter(r => r.front || r.back), keep = new Set(rows.map(r => r.id));
  if (d) await go('edit_cards', { deck_id: id, updates: rows.filter(r => r.id), remove: d.cards.filter(c => !keep.has(c.id)).map(c => c.id) });
  await go('save_deck', { ...(d ? { deck_id: id } : {}), name: name.value.trim() || d?.name || 'การ์ดใหม่', cards: rows.filter(r => !r.id).map(({ front, back }) => ({ front, back })) });
}

// ---------- elements ----------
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
