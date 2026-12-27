// The library: notebooks and folders, in the person's own look and order.
import { S, app, emit, on, saving, saveSettings } from './store.js';
import { run, library, importFiles, inOrder, parentOf, COVER_COLORS } from './commands.js';
import * as AI from './claude.js';
import * as Covers from './covers.js';
import * as Sync from './sync.js';
import * as Drive from './drive.js';
import * as Looks from './looks.js';
import { go } from './go.js';
import { papers } from './paperpick.js';
import { sortable, beside, whenDone } from './drag.js';
import { $, h, icon, btn, toast, menu, dialog, askText, pick } from './ui.js';

let query = '', hits = null;
const ROOT = 'สมุดของฉัน', TITLES = { recent: 'ล่าสุด', fav: 'รายการโปรด', trash: 'ถังขยะ' };
const filterOf = () => app.filter.kind === 'folder' && S.folders.has(app.filter.id) ? app.filter.id : undefined;
const imp = async folder => { const f = await pick('application/pdf,image/*,.json,application/json,.notemate,application/octet-stream', true); if (!f.length) return; toast('กำลังนำเข้า…'); try { await importFiles(f, { folder, progress: (a, b) => toast(`กำลังนำเข้าหน้า ${a} จาก ${b}`) }); toast('นำเข้าแล้ว'); } catch (e) { console.error(e); toast('นำเข้าไม่สำเร็จ: ' + e.message); } };

export const syncText = () => ({ busy: Sync.status.left ? `กำลังซิงก์ เหลือ ${Sync.status.left} รายการ` : 'กำลังซิงก์', ok: 'ซิงก์แล้ว', offline: 'ออฟไลน์ จะซิงก์เมื่อมีเน็ต', error: 'ซิงก์ไม่สำเร็จ จะลองใหม่', signin: 'ต้องล็อกอินใหม่เพื่อซิงก์' })[Sync.status.state] + (Sync.status.files ? ` · อีก ${Sync.status.files} ไฟล์รอส่งเข้า Drive` : '') + (Sync.status.old ? ' แต่ฐานข้อมูลยังเป็นรุ่นเก่า การตั้งค่ากับคีย์จึงยังไม่ตามไปเครื่องอื่น' : '');
export const savedText = () => saving.temp ? 'บันทึกบนเครื่องนี้ไม่ได้ ข้อมูลจะหายเมื่อปิดหน้า' : ({ saved: 'บันทึกแล้ว', dirty: 'กำลังบันทึก…', error: 'บันทึกไม่สำเร็จ กำลังลองใหม่' })[saving.state] + ' · ' + saving.where + (Sync.account() ? ' · ' + syncText() : '');

// ---------- the side ----------
function drawSide() {
  const f = app.filter, all = [...S.notebooks.values()], live = all.filter(n => !n.trashed), leave = () => { query = ''; hits = null; $('#find').value = ''; };
  const to = (ic, t, kind, n) => h('button', { type: 'button', class: 'nav', 'aria-current': !query && (f.kind === kind || kind === 'all' && f.kind === 'folder') ? 'page' : null, onclick: () => { leave(); library({ kind }); } }, icon(ic, 22), h('span', null, t), n ? h('small', null, n) : null);
  const open = (ic, t, f, p) => h('button', { type: 'button', class: 'nav', onclick: f, ...p }, icon(ic, 22), h('span', null, t));
  $('#side').replaceChildren(h('h1', null, 'NoteMate'), h('nav', { 'aria-label': 'คลังสมุด' }, to('all', ROOT, 'all', live.length), to('clock', TITLES.recent, 'recent'), to('star', TITLES.fav, 'fav', live.filter(n => n.fav).length), to('trash', TITLES.trash, 'trash', all.length - live.length)),
    h('div', { class: 'foot' }, open('cloud', 'เชื่อม Drive ใหม่', () => emit('linkdrive'), { id: 'redrive', hidden: Drive.status.state !== 'expired' }), AI.hosted ? null : open('chart', 'โทเคนที่ใช้ไป', () => emit('usagepage')), open('gear', 'ตั้งค่า', () => emit('prefs', Sync.enabled ? 'me' : 'ai')), h('p', { id: 'saved' }, savedText())));
}

// ---------- covers ----------
const lum = c => { const v = c.length < 7 ? [...c.slice(1, 4)].map(x => parseInt(x + x, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (v[0] * .299 + v[1] * .587 + v[2] * .114) / 255; };
const own = n => `--c:${n.cover.c};--t:${lum(n.cover.c) > .55 ? '#16181f' : '#fff'}`;
const plainCover = n => h('div', { class: 'cover k-' + n.cover.k, 'data-nb': n.id, style: own(n) }, h('b', null, n.name));
const cover = n => { const c = S.settings.covers !== 'cover' && Covers.get(n.id); return c?.url ? h('div', { class: 'cover page' + (c.land ? ' land' : ''), 'data-nb': n.id, style: own(n) }, h('img', { src: c.url, alt: '', draggable: false }), c.land ? h('b', null, n.name) : null) : plainCover(n); }; // the first page of the file; a coloured cover when that page is empty or not here yet
const ago = t => { const d = (Date.now() - t) / 6e4; return d < 1 ? 'เมื่อสักครู่' : d < 60 ? `${d | 0} นาทีก่อน` : d < 1440 ? `${d / 60 | 0} ชม.ก่อน` : new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); };

// ---------- the shelf ----------
// A folder with its tab, in the main colour of the style. As tall as a cover, so that everything in a row stands on one line.
const folderPic = () => { const d = h('div', { class: 'folder', 'aria-hidden': 'true' }); d.innerHTML = '<svg viewBox="0 0 120 98"><path class="fb" d="M0 12a10 10 0 0 1 10-10h29a10 10 0 0 1 7.500 3.400l5.800 6.600a7 7 0 0 0 5.200 2.400H110a10 10 0 0 1 10 10V50H0z"/><path class="fp" d="M8 22h104v30H8z"/><path class="ff" d="M0 38a10 10 0 0 1 10-10h100a10 10 0 0 1 10 10v50a10 10 0 0 1-10 10H10A10 10 0 0 1 0 88z"/><path class="fl" d="M10 29h100"/></svg>'; return d; };
const canSort = () => !query && ['all', 'folder'].includes(app.filter.kind);
export function draw() {
  if (whenDone(draw)) return; drawSide(); const f = app.filter; if (f.kind === 'folder' && !S.folders.has(f.id) || f.kind === 'decks') app.filter = { kind: 'all' };
  const at = filterOf(), folder = S.folders.get(at), look = Looks.now(), free = canSort(), up = folder && !query, sort = S.settings.sort || 'updated';
  let l = [...S.notebooks.values()].filter(n => query ? !n.trashed && n.name.toLowerCase().includes(query.toLowerCase()) : f.kind === 'trash' ? n.trashed : !n.trashed && (f.kind === 'fav' ? n.fav : f.kind === 'recent' || parentOf(n) === (at || null)));
  l = inOrder('notebooks', l, f.kind === 'recent' && !query ? 'updated' : !free && sort === 'manual' ? 'updated' : sort); const subs = free ? inOrder('folders', [...S.folders.values()].filter(x => parentOf(x) === (at || null)), sort) : [];
  $('#shelf-title').textContent = query ? `ผลค้นหา “${query}”` : folder?.name || TITLES[f.kind] || ROOT; $('#folder-more').hidden = !up; $('#empty-trash').hidden = query || f.kind !== 'trash' || !l.length;
  $('#out').hidden = !up; if (up) { const t = S.folders.get(parentOf(folder))?.name || ROOT; $('#out span').textContent = t; $('#out').setAttribute('aria-label', 'กลับไป ' + t); }
  $('#sort').value = sort; $('#sort').disabled = f.kind === 'recent' && !query; $('#as-list').replaceChildren(icon(look.view === 'list' ? 'pages' : 'list')); $('#as-list').title = look.view === 'list' ? 'ดูแบบปก' : 'ดูแบบรายการ'; $('#as-list').setAttribute('aria-label', $('#as-list').title);
  const when = n => `${n.pages.length} หน้า · ${ago(n.updated)}`, where = n => !free && S.folders.get(n.folder)?.name;
  $('#grid').className = look.view; $('#grid').replaceChildren(
    ...subs.map(x => h('div', { class: 'book fold drag', 'data-id': x.id }, h('button', { type: 'button', class: 'open', 'aria-label': 'เปิดโฟลเดอร์ ' + x.name, onclick: () => library({ kind: 'folder', id: x.id }) }, folderPic()), h('div', { class: 'cap' }, h('div', null, h('span', { class: 'nm' }, x.name)), btn('more', 'ตัวเลือกของ ' + x.name, e => folderMenu(e.currentTarget, x.id))))),
    ...l.map(n => h('div', { class: 'book' + (free ? ' drag' : ''), 'data-id': n.id }, h('button', { type: 'button', class: 'open', 'aria-label': 'เปิด ' + n.name, onclick: () => n.trashed ? toast('กู้คืนก่อนถึงจะเปิดได้') : go('open_notebook', { notebook_id: n.id }) }, cover(n)), h('div', { class: 'cap' }, h('div', null, h('span', { class: 'nm' }, n.name), h('small', null, when(n) + (where(n) ? ' · ' + where(n) : ''))), n.fav && !n.trashed ? h('i', { class: 'fav', title: 'รายการโปรด' }, icon('star', 18)) : null, btn('more', 'ตัวเลือกของ ' + n.name, e => bookMenu(e.currentTarget, n))))));
  Covers.watch(S.settings.covers === 'cover' ? [] : document.querySelectorAll('#grid [data-nb]'), id => { const n = S.notebooks.get(id); if (n) document.querySelectorAll(`#grid [data-nb="${id}"]`).forEach(x => x.replaceWith(cover(n))); });
  const none = !l.length && !subs.length, b = (t, f, c) => h('button', { type: 'button', class: c, onclick: f }, t); $('#none').hidden = !none; if (none) $('#none').replaceChildren(...(query ? [h('p', null, 'ไม่พบชื่อสมุดที่ตรงกัน')] : f.kind === 'trash' ? [h('p', null, 'ถังขยะว่าง')] : f.kind === 'fav' ? [h('p', null, 'กดปุ่มใต้สมุด แล้วเลือก “ใส่รายการโปรด”')] : folder ? [h('p', null, 'โฟลเดอร์นี้ยังว่าง สร้างสมุดที่นี่ หรือกลับออกไปแล้วลากสมุดมาวางบนโฟลเดอร์'), h('div', { class: 'row' }, b('สร้างสมุด', newBook, 'pri'))] : [h('div', { class: 'cover k-plain', style: '--c:var(--fill);--t:var(--on-fill)' }, h('b', null, 'เล่มแรก')), h('p', null, 'ยังไม่มีสมุด เริ่มเล่มแรก หรือนำเข้า PDF'), h('div', { class: 'row' }, b('สร้างสมุด', newBook, 'pri'), b('นำเข้าไฟล์', () => imp(filterOf()), 'sec'))]));
  const R = $('#results'); R.hidden = !query; if (query) R.replaceChildren(...(hits ? hits.filter(x => x.page).map(x => h('button', { type: 'button', class: 'hit', onclick: () => go('open_notebook', { notebook_id: x.notebook_id, page: x.page }) }, h('b', null, `${x.notebook} หน้า ${x.page}`), h('span', null, x.excerpt))) : [h('p', null, 'กำลังค้นในหน้า…')]));
}
// Dragging: onto a folder puts it in, onto the back button takes it out, between two others puts it there.
function drags() {
  const grid = $('#grid'), out = $('#out'), main = $('#library main'), marks = () => document.querySelectorAll('.into,#grid .before,#grid .after').forEach(x => x.classList.remove('into', 'before', 'after'));
  sortable(grid, { item: '.drag', skip: '.ib', scroller: main, clear: marks,
    lift: el => { const g = el.querySelector('.cover,.folder').cloneNode(true); return h('div', { class: 'held' }, el.matches('.fold') ? el.querySelector('.folder').cloneNode(true) : g); },
    over: (el, x, y) => {
      const o = out.getBoundingClientRect(); if (!out.hidden && x > o.left - 30 && x < o.right + 40 && y > o.top - 30 && y < o.bottom + 14) { out.classList.add('into'); return { out: true }; }
      const fold = el.matches('.fold'), rows = grid.className === 'list', tile = document.elementFromPoint(x, y)?.closest('#grid .fold');
      if (tile && tile !== el) { const r = tile.getBoundingClientRect(), k = rows ? (y - r.top) / r.height : (x - r.left) / r.width; if (!fold || k > .25 && k < .75) { tile.classList.add('into'); return { into: tile.dataset.id }; } }
      const p = beside([...grid.children].filter(e => e.matches('.fold') === fold), x, y, rows); if (!p || p.el === el) return null; p.el.classList.add(p.after ? 'after' : 'before'); return { id: p.el.dataset.id, after: p.after };
    },
    drop: async (el, p) => {
      const id = el.dataset.id, fold = S.folders.has(id), name = (S.folders.get(id) || S.notebooks.get(id))?.name, move = async (to, t) => { if (await go(fold ? 'update_folder' : 'update_notebook', fold ? { folder_id: id, parent: to || '' } : { notebook_id: id, folder_id: to || '' })) toast(`ย้าย “${name}” ไป${t}แล้ว`, ['เลิกทำ', () => go('undo')]); };
      if (p.out) { const to = parentOf(S.folders.get(filterOf())); return move(to, to ? S.folders.get(to).name : ROOT); } if (p.into) return move(p.into, S.folders.get(p.into).name);
      const l = [...grid.children].filter(e => e.matches('.fold') === fold && e !== el).map(e => e.dataset.id), i = l.indexOf(p.id) + (p.after ? 1 : 0); if (i === [...grid.children].filter(e => e.matches('.fold') === fold).indexOf(el)) return; // it is there already
      const was = S.settings.sort; if (await go('arrange', { id, after: l[i - 1] || '' }) && was !== 'manual') toast('เปลี่ยนเป็นเรียงแบบ “จัดเอง” แล้ว');
    } });
}
function folderMenu(at, id) {
  const f = S.folders.get(id); menu(at, [['text', 'เปลี่ยนชื่อ', async () => { const n = await askText('เปลี่ยนชื่อโฟลเดอร์', f.name); if (n) go('update_folder', { folder_id: id, name: n }); }], ['folder', 'ย้ายไปโฟลเดอร์', () => moveTo(f)], ['trash', 'ลบโฟลเดอร์ (สมุดไม่หาย)', async () => { if (await go('delete_folder', { folder_id: id })) toast('ลบโฟลเดอร์แล้ว สมุดย้ายออกมาข้างนอก', ['เลิกทำ', () => go('undo')]); }, true]]);
}
function bookMenu(at, n) {
  const id = { notebook_id: n.id }; if (n.trashed) return menu(at, [['undo', 'กู้คืน', () => go('trash_notebook', { ...id, restore: true })], ['trash', 'ลบถาวร', () => go('delete_forever', { notebook_ids: [n.id] }), true]]);
  menu(at, [['star', n.fav ? 'เอาออกจากรายการโปรด' : 'ใส่รายการโปรด', () => go('update_notebook', { ...id, favorite: !n.fav })], ['text', 'แก้ชื่อและปก', () => bookDialog(n)], ['folder', 'ย้ายไปโฟลเดอร์', () => moveTo(n)], ['copy', 'ทำสำเนา', () => go('duplicate_notebook', id)], ['share', 'ส่งออก PDF', () => go('export', { format: 'pdf', ...id })], ['down', 'ไฟล์สำรอง', () => go('export', { format: 'backup', ...id })], ['trash', 'ย้ายไปถังขยะ', async () => { if (await go('trash_notebook', id)) toast('ย้ายไปถังขยะแล้ว', ['เลิกทำ', () => go('trash_notebook', { ...id, restore: true })]); }, true]]);
}
async function moveTo(x) {
  const fold = S.folders.has(x.id), here = parentOf(x), within = id => { for (let p = id; p; p = S.folders.get(p)?.parent) if (p === x.id) return true; return false; }, list = (up, d) => inOrder('folders', [...S.folders.values()].filter(f => parentOf(f) === up && !(fold && within(f.id)))).flatMap(f => [[f.id, '\u2003'.repeat(d) + f.name], ...list(f.id, d + 1)]);
  const s = h('select', { id: 'move-to' }, [['', 'ไม่อยู่ในโฟลเดอร์'], ...list(null, 0)].map(([v, t]) => h('option', { value: v, selected: v === (here || '') }, t))); if (await dialog('ย้าย ' + x.name, h('label', null, 'โฟลเดอร์', s), [['ยกเลิก', null], ['ย้าย', true]])) go(fold ? 'update_folder' : 'update_notebook', fold ? { folder_id: x.id, parent: s.value } : { notebook_id: x.id, folder_id: s.value });
}

// ---------- making things ----------
export const radios = (name, list, val, draw) => h('div', { class: 'opts', role: 'radiogroup' }, list.map(([v, t]) => h('label', { class: 'opt', title: t }, h('input', { type: 'radio', name, value: v, checked: v === val, 'aria-label': t }), draw(v, t))));
export async function bookDialog(n) {
  const name = h('input', { id: 'book-name', value: n?.name || '', placeholder: 'สมุดใหม่', maxlength: 120, autocomplete: 'off' }), paper = n ? null : papers({ value: 'ruled' });
  const f = h('div', { class: 'bookform' }, h('label', null, 'ชื่อสมุด', name), h('p', null, 'สีปก'), radios('cc', COVER_COLORS.map(c => [c, c]), n?.cover.c || COVER_COLORS[S.notebooks.size % 8], c => h('i', { class: 'dot', style: `--c:${c}` })), h('p', null, 'ลายปก'), radios('ck', [['plain', 'เรียบ'], ['band', 'คาด'], ['stripes', 'ริ้ว'], ['dots', 'จุด'], ['arc', 'โค้ง'], ['grid', 'ตาราง']], n?.cover.k || 'band', k => h('i', { class: 'mini cover k-' + k, style: '--c:#7a7f8c' })), n ? null : [h('p', null, 'กระดาษ'), paper]);
  if (!await dialog(n ? 'แก้ชื่อและปก' : 'สมุดใหม่', f, [['ยกเลิก', null], [n ? 'บันทึก' : 'สร้างและเปิด', true]])) return;
  const v = k => f.querySelector(`[name=${k}]:checked`).value, a = { name: name.value.trim() || n?.name || 'สมุดใหม่', cover_color: v('cc'), cover: v('ck') };
  return n ? go('update_notebook', { notebook_id: n.id, ...a }) : go('create_notebook', { ...a, folder_id: filterOf(), ...paper.answer() });
}
const newBook = () => bookDialog();
const quick = () => go('create_notebook', { name: 'โน้ตด่วน ' + new Date().toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), folder_id: filterOf(), paper: 'dots' });
const newFolder = async () => { const n = await askText('โฟลเดอร์ใหม่'); if (n) { if (!canSort()) library({ kind: 'all' }); go('create_folder', { name: n, parent: filterOf() }); } };
const newMenu = at => menu(at, [['all', 'สมุด', newBook], ['ball', 'โน้ตด่วน', quick], ['addfold', 'โฟลเดอร์', newFolder], ['down', 'นำเข้า PDF รูป หรือไฟล์สำรอง', () => imp(filterOf())]]);

export function wire() {
  $('#new').onclick = e => newMenu(e.currentTarget); $('#empty-trash').onclick = () => go('delete_forever', {}); $('#sort').onchange = e => { saveSettings({ sort: e.target.value }); if (e.target.value === 'manual' && canSort()) toast(matchMedia('(pointer:coarse)').matches ? 'กดสมุดค้างไว้แล้วลากเพื่อจัดลำดับ' : 'ลากสมุดเพื่อจัดลำดับ'); };
  $('#folder-more').onclick = e => folderMenu(e.currentTarget, filterOf()); $('#out').onclick = () => { const to = parentOf(S.folders.get(filterOf())); library(to ? { kind: 'folder', id: to } : { kind: 'all' }); }; $('#as-list').onclick = () => go('update_settings', { library_view: Looks.now().view === 'list' ? 'grid' : 'list' });
  let st; $('#find').oninput = e => { query = e.target.value.trim(); hits = null; draw(); clearTimeout(st); const q = query; if (q) st = setTimeout(async () => { const r = await go('search', { query: q }); if (q === query) { hits = r?.results || []; draw(); } }, 350); };
  drags(); on('saving', () => { const e = $('#saved'); if (e) e.textContent = savedText(); });
}
