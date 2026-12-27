// The panel with all pages of the open notebook: to turn to a page, to put pages in order by dragging, and to do something with several at once.
import { S, app, image } from './store.js';
import * as E from './editor.js';
import { go } from './go.js';
import { papers } from './paperpick.js';
import { filePages } from './commands.js';
import { sortable, beside, dragging, whenDone } from './drag.js';
import { $, h, icon, btn, toast, menu, popover, closePop, askText, pick } from './ui.js';

const thumbs = new Map(), picked = new Set(); let io, epoch = 0, onlyMarked = false, picking = false, el, list, acts, count, parts = {}, book = null;
const keep = v => { try { if (v) localStorage.nm_pages = v; return +localStorage.nm_pages || 0; } catch { return 0; } };
const wide = w => { w = Math.round(Math.max(168, Math.min(720, innerWidth - 320, w))); el.style.width = w + 'px'; parts.cols?.setAttribute('aria-pressed', String(w >= 302)); el.classList.toggle('one', w < 302); return w; };
export const fontsChanged = () => { epoch++; draw(); };

export function mount(box) {
  el = box; count = h('small'); const b = (k, ic, label, f) => parts[k] = btn(ic, label, f, k === 'mark' || k === 'pick' || k === 'cols' ? { 'aria-pressed': 'false' } : {});
  const jump = h('input', { id: 'page-jump', type: 'text', inputmode: 'numeric', placeholder: 'ไปหน้า…', 'aria-label': 'พิมพ์เลขหน้าที่จะไป', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }, onchange: e => { const n = parseInt(e.target.value); e.target.value = ''; if (n) { go('go_to_page', { page: n }); show(Math.min(n, S.notebooks.get(app.nb).pages.length) - 1); } } });
  list = h('ol'); const scroll = h('div', { class: 'plist' }, h('small', { class: 'none', hidden: true }, 'ยังไม่มีหน้าที่คั่นไว้ แตะที่คั่นบนหัวหน้ากระดาษเพื่อคั่นหน้า'), list); acts = h('div', { class: 'pacts', hidden: true });
  el.append(h('header', null, h('div', null, h('b', null, 'หน้า'), count, b('add', 'addpage', 'เพิ่มหน้า', e => addMenu(e.currentTarget)), b('cols', 'cols', 'สองคอลัมน์', () => { keep(wide(el.getBoundingClientRect().width >= 302 ? 200 : 340)); }), b('x', 'x', 'ปิด', () => toggle(false))),
    h('div', null, jump, b('mark', 'mark', 'ดูเฉพาะหน้าที่คั่นไว้', () => { onlyMarked = !onlyMarked; draw(); }), b('pick', 'check', 'เลือกหลายหน้า', () => pickMode(!picking)))), scroll, acts, edge());
  parts.scroll = scroll; parts.none = scroll.firstChild; wide(keep() || 200); addEventListener('resize', () => wide(keep() || 200));
  io = new IntersectionObserver(es => es.forEach(e => { const t = e.target; t.seen = e.isIntersecting; if (t.seen) paint(t); }), { root: scroll, rootMargin: '300px' });
  sortable(list, { item: 'li', skip: '.ib', scroller: scroll, clear: () => list.querySelectorAll('.before,.after').forEach(x => x.classList.remove('before', 'after')),
    lift: li => { const n = picked.has(li.dataset.id) ? picked.size : 1, g = h('div', { class: 'pg' }, li.querySelector('canvas')?.cloneNode() || '', n > 1 ? h('b', null, String(n)) : ''); return g; },
    over: (li, x, y) => { const r = parts.scroll.getBoundingClientRect(); if (x < r.left - 30 || x > r.right + 60) return null; const p = beside(list.children, x, y, getComputedStyle(list).gridTemplateColumns.split(' ').length < 2); if (!p) return null; p.el.classList.add(p.after ? 'after' : 'before'); return { id: p.el.dataset.id, after: p.after }; },
    drop: (li, p) => { const n = S.notebooks.get(app.nb), ids = picked.has(li.dataset.id) ? n.pages.filter(i => picked.has(i)) : [li.dataset.id], rest = n.pages.filter(i => !ids.includes(i)); let at; if (ids.includes(p.id)) at = n.pages.slice(0, n.pages.indexOf(p.id)).filter(i => !ids.includes(i)).length; else at = rest.indexOf(p.id) + (p.after ? 1 : 0); go('move_page', { page_ids: ids, to: at + 1 }); } });
}
function edge() { // dragging the edge makes the panel wider, and the pages stand in as many columns as fit
  const g = h('div', { class: 'edge', role: 'separator', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': 'ปรับความกว้างแถบหน้า' }); let from = null;
  g.onpointerdown = e => { e.preventDefault(); g.setPointerCapture(e.pointerId); from = { x: e.clientX, w: el.getBoundingClientRect().width }; g.classList.add('on'); }; g.onpointermove = e => { if (from) wide(from.w + e.clientX - from.x); };
  g.onpointerup = g.onpointercancel = () => { if (from) keep(el.getBoundingClientRect().width); from = null; g.classList.remove('on'); }; g.onkeydown = e => { const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (d) { e.preventDefault(); keep(wide(el.getBoundingClientRect().width + d)); } }; return g;
}
const srcs = p => [p.bg, ...p.items.map(i => i.src)].filter(Boolean);
function paint(t) { const p = S.pages.get(t.dataset.id); if (!p) return; let x = thumbs.get(p.id); if (x?.p !== p || x.e !== epoch || !x.ok) thumbs.set(p.id, x = { p, e: epoch, cv: E.thumb(p, 300), ok: srcs(p).every(s => image(s, 300)) }); if (t.firstChild !== x.cv) t.replaceChildren(x.cv); }
export function gotImage(id) { for (const t of el.querySelectorAll('.th')) { const p = t.seen && S.pages.get(t.dataset.id); if (p && srcs(p).includes(id) && !thumbs.get(p.id)?.ok) paint(t); } } // a page with a picture that was not there yet

export function draw() {
  if (el.hidden || whenDone(draw)) return; const n = S.notebooks.get(app.nb); if (!n) return; if (book !== n.id) { book = n.id; picked.clear(); picking = onlyMarked = false; thumbs.clear(); }
  for (const i of picked) if (!n.pages.includes(i)) picked.delete(i); const y = parts.scroll.scrollTop, had = new Map([...list.children].map(x => [x.dataset.id, x])), cur = n.pages[app.page], rows = [];
  n.pages.forEach((id, i) => {
    const p = S.pages.get(id); if (onlyMarked && !p?.mark) return; const key = [i, p?.w, p?.h, p?.title, p?.mark, picking].join('|'); let li = had.get(id);
    if (li?.key !== key || li.p !== p) {
      if (li?.key !== key) { if (li) io.unobserve(li.querySelector('.th')); li = h('li', { 'data-id': id }, h('button', { type: 'button', class: 'th', 'data-id': id, style: `aspect-ratio:${p?.w || 1}/${p?.h || 1.414}`, 'aria-label': (picking ? 'เลือกหน้า ' : 'ไปหน้า ') + (i + 1), onclick: e => tap(id, i, e) }), picking ? h('i', { class: 'tickbox', 'aria-hidden': 'true' }) : '', p?.mark ? h('span', { class: 'flag', title: 'คั่นไว้' }, icon('mark', 20)) : '', h('div', null, h('span', null, h('b', null, i + 1), p?.title ? ' ' + p.title : ''), btn('more', 'ตัวเลือกหน้า ' + (i + 1), e => pageMenu(e.currentTarget, id)))); li.key = key; io.observe(li.firstChild); }
      li.p = p; if (li.firstChild.seen) paint(li.firstChild);
    }
    li.classList.toggle('sel', picked.has(id)); const t = li.firstChild; id === cur ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); rows.push(li);
  });
  if (rows.length !== list.children.length || rows.some((x, i) => x !== list.children[i])) list.replaceChildren(...rows); parts.scroll.scrollTop = y;
  count.textContent = n.pages.length; parts.none.hidden = rows.length > 0; parts.mark.setAttribute('aria-pressed', String(onlyMarked)); parts.pick.setAttribute('aria-pressed', String(picking)); drawActs(n);
}
export function current() { const n = S.notebooks.get(app.nb), cur = n?.pages[app.page]; for (const t of list.querySelectorAll('.th')) t.dataset.id === cur ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); if (!el.hidden && !dragging() && !el.matches(':hover,:focus-within')) list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); } // the list follows while the person turns pages, not while they look through the list
const show = i => list.querySelector(`[data-id="${S.notebooks.get(app.nb)?.pages[i]}"]`)?.scrollIntoView({ block: 'center' });
export function toggle(v) { el.hidden = v == null ? !el.hidden : !v; if (el.hidden) { picking = false; picked.clear(); } draw(); if (!el.hidden) show(app.page); }
const pickMode = on => { picking = on; if (!on) picked.clear(); draw(); };
function tap(id, i, e) {
  if (e.ctrlKey || e.metaKey) picking = true; if (!picking) return go('go_to_page', { page: i + 1 }); const l = S.notebooks.get(app.nb).pages;
  if (e.shiftKey && picked.size) { const from = l.indexOf([...picked].at(-1)); for (let k = Math.min(from, i); k <= Math.max(from, i); k++) picked.add(l[k]); } else picked.has(id) ? picked.delete(id) : picked.add(id); draw();
}
function drawActs(n) {
  acts.hidden = !picking; if (!picking) return; const ids = n.pages.filter(i => picked.has(i)), none = !ids.length, shown = n.pages.filter(i => !onlyMarked || S.pages.get(i)?.mark), every = shown.every(i => picked.has(i)), b = (ic, t, f, bad) => h('button', { type: 'button', class: bad ? 'bad' : '', disabled: none, onclick: f }, icon(ic, 22), t);
  acts.replaceChildren(h('div', null, h('span', null, none ? 'แตะหน้าที่ต้องการ' : `เลือก ${ids.length} หน้า`), h('button', { type: 'button', class: 'word', onclick: () => { every ? picked.clear() : shown.forEach(i => picked.add(i)); draw(); } }, every ? 'ไม่เลือก' : 'ทั้งหมด')),
    h('div', null, b('move', 'ย้าย', async () => { const v = await askText(`ย้าย ${ids.length} หน้าไปเริ่มที่หน้า`, '', `เลขหน้า 1 ถึง ${n.pages.length - ids.length + 1}`), to = parseInt(v); if (to) { await go('move_page', { page_ids: ids, to }); show(to - 1); } }), b('copy', 'ทำสำเนา', async () => { if (await go('duplicate_page', { page_ids: ids })) { pickMode(false); toast(`ทำสำเนา ${ids.length} หน้าแล้ว`, ['เลิกทำ', () => go('undo')]); } }), b('share', 'ส่งออก', () => go('export', { format: 'pdf', page_ids: ids })), b('trash', 'ลบ', () => remove(ids), true)));
}
async function remove(ids) { if (await go('delete_pages', { page_ids: ids })) { pickMode(false); toast(ids.length > 1 ? `ลบ ${ids.length} หน้าแล้ว` : 'ลบหน้าแล้ว', ['เลิกทำ', () => go('undo')]); } }
function pageMenu(at, id) {
  const p = S.pages.get(id), l = S.notebooks.get(app.nb).pages, i = l.indexOf(id), n = l.length; if (!p) return;
  menu(at, [['mark', p.mark ? 'เอาที่คั่นออก' : 'คั่นหน้านี้', () => go('update_page', { page_id: id, bookmark: !p.mark })], ['text', 'ตั้งชื่อหน้า', async () => { const t = await askText('ชื่อหน้า', p.title); if (t != null) go('update_page', { page_id: id, title: t }); }], ['copy', 'ทำสำเนา', () => go('duplicate_page', { page_id: id })], ['check', 'เลือกหลายหน้า', () => { picking = true; picked.add(id); draw(); }], ['share', 'ส่งออกหน้านี้เป็น PDF', () => go('export', { format: 'pdf', page_ids: [id] })], i > 0 && ['undo', 'เลื่อนขึ้น', () => go('move_page', { page_id: id, to: i })], i < n - 1 && ['redo', 'เลื่อนลง', () => go('move_page', { page_id: id, to: i + 2 })], ['trash', 'ลบหน้า', () => remove([id]), true]]);
}

// ---------- adding pages ----------
export const addMenu = at => popover(at, h('div', { class: 'optsbox adds' }, h('b', null, 'เพิ่มหน้าหลังหน้านี้'), papers({ like: E.curPage(), done: a => { closePop(); go('add_pages', a); } }), h('button', { type: 'button', class: 'sec wide', onclick: () => { closePop(); addFiles(); } }, icon('img', 20), 'แทรกจากรูปหรือ PDF')));
async function addFiles() {
  const l = await pick('image/*,application/pdf,.pdf', true); if (!l.length) return; E.commitText();
  try { const { added, bad } = await filePages(l, (a, b) => toast(`กำลังเพิ่ม ${a} จาก ${b}`)); toast(bad.length ? `เพิ่ม ${added} หน้า เปิดไม่ได้ ${bad.length} ไฟล์` : `เพิ่ม ${added} หน้าแล้ว`); } catch (e) { console.error(e); toast(e.message); }
}
