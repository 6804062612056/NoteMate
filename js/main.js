// Screens: library, editor chrome, wiring.
import { S, app, on, emit, put, boot, flush, saving, undo, redo, canUndo, canRedo, saveSettings, localBooks, moveLocal, image, resend } from './store.js';
import * as E from './editor.js';
import * as K from './ink.js';
import { colorPanel } from './colors.js';
import { C, ext, run, library, importFiles, filePages, loadTabs, COVER_COLORS } from './commands.js';
import * as AI from './claude.js';
import * as Talks from './talks.js';
import * as Covers from './covers.js';
import * as Sync from './sync.js';
import * as Drive from './drive.js';
import * as F from './files.js';
import { guard, closed } from './gate.js';
import * as D from './study.js';
import * as Keys from './keys.js';
import * as Shot from './preview.js';
import { NEWS } from './news.js';
import { $, h, icon, btn, toast, menu, popover, popKey, closePop, dialog, askText, pick, line, group } from './ui.js';

const go = (n, i) => run(n, i, { progress: (a, b) => toast(`กำลังทำหน้า ${a} จาก ${b}`) }).catch(e => { if (e?.code === 'declined' || e?.name === 'AbortError') return; console.error(e); toast(/^[\x00-\x7f]*$/.test(e.message || '') ? 'ทำไม่สำเร็จ ลองอีกครั้ง' : e.message); });
const imp = async folder => { const f = await pick('application/pdf,image/*,.json,application/json,.notemate,application/octet-stream', true); if (!f.length) return; toast('กำลังนำเข้า…'); try { await importFiles(f, { folder, progress: (a, b) => toast(`กำลังนำเข้าหน้า ${a} จาก ${b}`) }); toast('นำเข้าแล้ว'); } catch (e) { console.error(e); toast('นำเข้าไม่สำเร็จ: ' + e.message); } };
window.notemate = { run, commands: () => Object.entries(C).map(([name, [, description, input_schema]]) => ({ name, description, input_schema })) };

// ---------- library ----------
let query = '', hits = null, sort = 'updated';
const filterOf = () => app.filter.kind === 'folder' ? app.filter.id : undefined;
function drawSide() {
  const f = app.filter, item = (ic, t, flt, n, depth = 0) => h('button', { type: 'button', class: 'nav', 'aria-current': f.kind === flt.kind && f.id === flt.id ? 'page' : null, style: `padding-left:${14 + depth * 18}px`, onclick: () => { query = ''; hits = null; library(flt); } }, icon(ic, 22), h('span', null, t), n ? h('small', null, n) : null);
  const nb = [...S.notebooks.values()], live = nb.filter(n => !n.trashed), kids = (p, d) => [...S.folders.values()].filter(x => x.parent === p).sort((a, b) => a.name.localeCompare(b.name, 'th')).flatMap(x => [item('folder', x.name, { kind: 'folder', id: x.id }, live.filter(n => n.folder === x.id).length, d), ...kids(x.id, d + 1)]);
  $('#side').replaceChildren(h('h1', null, 'NoteMate'), h('nav', null, item('all', 'สมุดทั้งหมด', { kind: 'all' }, live.length), item('star', 'รายการโปรด', { kind: 'fav' }, live.filter(n => n.fav).length), item('cards', 'การ์ดทบทวน', { kind: 'decks' }, S.decks.size), kids(null, 0),
    h('button', { type: 'button', class: 'nav', onclick: async () => { const n = await askText('โฟลเดอร์ใหม่'); if (n) go('create_folder', { name: n, parent: filterOf() }); } }, icon('plus', 22), h('span', null, 'โฟลเดอร์ใหม่')), item('trash', 'ถังขยะ', { kind: 'trash' }, nb.length - live.length)),
    h('div', { class: 'foot' }, h('p', { id: 'saved' }, savedText()), h('button', { type: 'button', class: 'nav', onclick: () => prefs(Sync.enabled ? 'me' : 'ai') }, icon('gear', 22), h('span', null, 'ตั้งค่า')),
      AI.hosted ? null : h('button', { type: 'button', class: 'nav', onclick: () => prefs('usage') }, icon('chart', 22), h('span', null, 'โทเคนที่ใช้ไป')),
      h('button', { type: 'button', class: 'nav', id: 'redrive', hidden: Drive.status.state !== 'expired', onclick: linkDrive }, icon('cloud', 22), h('span', null, 'เชื่อม Drive ใหม่'))));
}
const savedText = () => saving.temp ? 'บันทึกบนเครื่องนี้ไม่ได้ ข้อมูลจะหายเมื่อปิดหน้า' : ({ saved: 'บันทึกแล้ว', dirty: 'กำลังบันทึก…', error: 'บันทึกไม่สำเร็จ กำลังลองใหม่' })[saving.state] + ' · ' + saving.where + (Sync.account() ? ' · ' + syncText() : '');
const syncText = () => ({ busy: Sync.status.left ? `กำลังซิงก์ เหลือ ${Sync.status.left} รายการ` : 'กำลังซิงก์', ok: 'ซิงก์แล้ว', offline: 'ออฟไลน์ จะซิงก์เมื่อมีเน็ต', error: 'ซิงก์ไม่สำเร็จ จะลองใหม่', signin: 'ต้องล็อกอินใหม่เพื่อซิงก์' })[Sync.status.state] + (Sync.status.files ? ` · อีก ${Sync.status.files} ไฟล์รอส่งเข้า Drive` : '') + (Sync.status.old ? ' แต่ฐานข้อมูลยังเป็นรุ่นเก่า การตั้งค่ากับคีย์จึงยังไม่ตามไปเครื่องอื่น' : '');
const cover = n => { const c = S.settings.covers !== 'cover' && Covers.get(n.id), own = `--c:${n.cover.c};--t:${lum(n.cover.c) > .55 ? '#16181f' : '#fff'}`; return c?.url ? h('div', { class: 'cover page' + (c.land ? ' land' : ''), 'data-nb': n.id, style: own }, h('img', { src: c.url, alt: '', draggable: false }), c.land ? h('b', null, n.name) : null) : plainCover(n); }; // the first page of the file; a coloured cover when that page is empty or not here yet
let coversNow; // what the library shows at the moment: first pages or coloured covers
const plainCover = n => h('div', { class: 'cover k-' + n.cover.k, 'data-nb': n.id, style: `--c:${n.cover.c};--t:${lum(n.cover.c) > .55 ? '#16181f' : '#fff'}` }, h('b', null, n.name));
const lum = c => { const v = c.length < 7 ? [...c.slice(1, 4)].map(x => parseInt(x + x, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (v[0] * .299 + v[1] * .587 + v[2] * .114) / 255; };
const ago = t => { const d = (Date.now() - t) / 6e4; return d < 1 ? 'เมื่อสักครู่' : d < 60 ? `${d | 0} นาทีก่อน` : d < 1440 ? `${d / 60 | 0} ชม.ก่อน` : new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); };
function drawLibrary() {
  drawSide(); const f = app.filter, folder = S.folders.get(f.id), title = query ? `ผลค้นหา “${query}”` : f.kind === 'fav' ? 'รายการโปรด' : f.kind === 'decks' ? 'การ์ดทบทวน' : f.kind === 'trash' ? 'ถังขยะ' : folder?.name || 'สมุดทั้งหมด';
  let l = [...S.notebooks.values()].filter(n => query ? !n.trashed && n.name.toLowerCase().includes(query.toLowerCase()) : f.kind === 'trash' ? n.trashed : !n.trashed && (f.kind === 'fav' ? n.fav : f.kind === 'folder' ? n.folder === f.id : true));
  l.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, 'th') : b[sort] - a[sort]);
  $('#shelf-title').textContent = title; $('#folder-more').hidden = !folder || !!query; $('#empty-trash').hidden = f.kind !== 'trash' || !l.length;
  if (f.kind === 'decks' && !query) return drawDecks();
  const subs = query || f.kind === 'fav' || f.kind === 'trash' ? [] : [...S.folders.values()].filter(x => x.parent === (f.id || null));
  $('#grid').replaceChildren(...(query || f.kind === 'fav' || f.kind === 'trash' ? [] : [h('button', { type: 'button', class: 'book newtile', onclick: e => newMenu(e.currentTarget) }, h('div', null, icon('plus', 38)), h('span', { class: 'nm' }, 'สร้างใหม่'))]), ...subs.map(x => h('button', { type: 'button', class: 'book fold', onclick: () => library({ kind: 'folder', id: x.id }) }, h('div', { class: 'folder' }), h('span', { class: 'nm' }, x.name), h('small', null, [...S.notebooks.values()].filter(n => n.folder === x.id && !n.trashed).length + ' เล่ม'))),
    ...l.map(n => h('div', { class: 'book' }, h('button', { type: 'button', class: 'open', 'aria-label': 'เปิด ' + n.name, onclick: () => n.trashed ? toast('กู้คืนก่อนถึงจะเปิดได้') : go('open_notebook', { notebook_id: n.id }) }, cover(n)), h('div', { class: 'cap' }, h('div', null, h('span', { class: 'nm' }, n.name), h('small', null, `${n.pages.length} หน้า · ${ago(n.updated)}`)), btn(n.fav ? 'star' : 'more', 'ตัวเลือกของ ' + n.name, e => bookMenu(e.currentTarget, n), { class: 'ib' + (n.fav ? ' fav' : '') })))));
  coversNow = S.settings.covers; Covers.watch(coversNow === 'cover' ? [] : document.querySelectorAll('#grid [data-nb]'), id => { const n = S.notebooks.get(id), old = $(`#grid [data-nb="${id}"]`); if (n && old) old.replaceWith(cover(n)); });
  const none = !l.length && !subs.length; $('#none').hidden = !none; if (none) $('#none').replaceChildren(...(query ? [h('p', null, 'ไม่พบชื่อสมุดที่ตรงกัน')] : f.kind === 'trash' ? [h('p', null, 'ถังขยะว่าง')] : f.kind === 'fav' ? [h('p', null, 'กดปุ่มใต้สมุด แล้วเลือก “ใส่รายการโปรด”')] : [h('div', { class: 'cover k-plain', style: '--c:#ffd43b;--t:#16181f' }, h('b', null, 'เล่มแรก')), h('p', null, 'ยังไม่มีสมุด เริ่มเล่มแรก หรือนำเข้า PDF'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'pri', onclick: newBook }, 'สร้างสมุด'), h('button', { type: 'button', class: 'sec', onclick: () => imp(filterOf()) }, 'นำเข้าไฟล์'))]));
  const R = $('#results'); R.hidden = !query; if (query) R.replaceChildren(...(hits ? hits.filter(x => x.page).map(x => h('button', { type: 'button', class: 'hit', onclick: () => go('open_notebook', { notebook_id: x.notebook_id, page: x.page }) }, h('b', null, `${x.notebook} หน้า ${x.page}`), h('span', null, x.excerpt))) : [h('p', null, 'กำลังค้นในหน้า…')]));
}
function drawDecks() {
  $('#results').hidden = true; $('#none').hidden = true;
  $('#grid').replaceChildren(h('button', { type: 'button', class: 'book newtile', onclick: () => D.edit(null, go) }, h('div', null, icon('plus', 38)), h('span', { class: 'nm' }, 'ชุดการ์ดใหม่')), ...[...S.decks.values()].sort((a, b) => b.created - a.created).map(d => { const n = D.due(d).length; return h('div', { class: 'book' }, h('button', { type: 'button', class: 'open deck', 'aria-label': 'ทบทวน ' + d.name, onclick: () => go('study_deck', { deck_id: d.id }) }, h('b', null, d.cards[0]?.q || 'ยังไม่มีการ์ด')), h('div', { class: 'cap' }, h('div', null, h('span', { class: 'nm' }, d.name), h('small', null, `${d.cards.length} ใบ · ${n ? `ถึงเวลา ${n}` : 'ทบทวนครบ'}`)), btn('more', 'ตัวเลือกของ ' + d.name, e => menu(e.currentTarget, [['cards', 'ทบทวน', () => go('study_deck', { deck_id: d.id })], ['text', 'แก้การ์ด', () => D.edit(d.id, go)], ['trash', 'ลบชุดนี้', async () => { if (await go('delete_deck', { deck_id: d.id })) toast('ลบแล้ว'); }, true]])))); }));
}
function bookMenu(at, n) {
  const id = { notebook_id: n.id }; if (n.trashed) return menu(at, [['undo', 'กู้คืน', () => go('trash_notebook', { ...id, restore: true })], ['trash', 'ลบถาวร', () => go('delete_forever', { notebook_ids: [n.id] }), true]]);
  menu(at, [['star', n.fav ? 'เอาออกจากรายการโปรด' : 'ใส่รายการโปรด', () => go('update_notebook', { ...id, favorite: !n.fav })], ['text', 'แก้ชื่อและปก', () => bookDialog(n)], ['folder', 'ย้ายไปโฟลเดอร์', () => moveTo(n)], ['copy', 'ทำสำเนา', () => go('duplicate_notebook', id)], ['share', 'ส่งออก PDF', () => go('export', { format: 'pdf', ...id })], ['down', 'ไฟล์สำรอง', () => go('export', { format: 'backup', ...id })], ['trash', 'ย้ายไปถังขยะ', () => go('trash_notebook', id), true]]);
}
async function moveTo(n) { const s = h('select', { id: 'move-to' }, h('option', { value: '' }, 'ไม่อยู่ในโฟลเดอร์'), [...S.folders.values()].map(f => h('option', { value: f.id, selected: f.id === n.folder }, f.name))); if (await dialog('ย้าย ' + n.name, h('label', null, 'โฟลเดอร์', s), [['ยกเลิก', null], ['ย้าย', true]])) go('update_notebook', { notebook_id: n.id, folder_id: s.value }); }
const radios = (name, list, val, draw) => h('div', { class: 'opts', role: 'radiogroup' }, list.map(([v, t]) => h('label', { class: 'opt', title: t }, h('input', { type: 'radio', name, value: v, checked: v === val, 'aria-label': t }), draw(v, t))));
const paperPic = (kind, color = 'white') => { const cv = K.pageCanvas({ w: 480, h: 680, paper: { kind, color }, items: [] }, .25); return cv; };
async function bookDialog(n) {
  const name = h('input', { id: 'book-name', value: n?.name || '', placeholder: 'สมุดใหม่', maxlength: 120, autocomplete: 'off' }), land = h('input', { type: 'checkbox', id: 'book-land' });
  const f = h('div', { class: 'bookform' }, h('label', null, 'ชื่อสมุด', name), h('p', null, 'สีปก'), radios('cc', COVER_COLORS.map(c => [c, c]), n?.cover.c || COVER_COLORS[S.notebooks.size % 8], c => h('i', { class: 'dot', style: `--c:${c}` })), h('p', null, 'ลายปก'), radios('ck', [['plain', 'เรียบ'], ['band', 'คาด'], ['stripes', 'ริ้ว'], ['dots', 'จุด'], ['arc', 'โค้ง'], ['grid', 'ตาราง']], n?.cover.k || 'band', k => h('i', { class: 'mini cover k-' + k, style: '--c:#7a7f8c' })),
    n ? null : [h('p', null, 'กระดาษ'), radios('pk', Object.entries(K.PAPERS), 'ruled', (k, t) => h('i', { class: 'pp' }, paperPic(k), t)), h('p', null, 'สีกระดาษ'), radios('pc', [['white', 'ขาว'], ['yellow', 'เหลือง'], ['dark', 'ดำ']], 'white', c => h('i', { class: 'dot', style: `--c:${K.PAPER_COLORS[c]}` })), h('label', { class: 'chk' }, land, 'แนวนอน')]);
  if (!await dialog(n ? 'แก้ชื่อและปก' : 'สมุดใหม่', f, [['ยกเลิก', null], [n ? 'บันทึก' : 'สร้างและเปิด', true]])) return;
  const v = k => f.querySelector(`[name=${k}]:checked`).value, a = { name: name.value.trim() || n?.name || 'สมุดใหม่', cover_color: v('cc'), cover: v('ck') };
  return n ? go('update_notebook', { notebook_id: n.id, ...a }) : go('create_notebook', { ...a, folder_id: filterOf(), paper: v('pk'), paper_color: v('pc'), landscape: land.checked });
}
const newBook = () => bookDialog();
const quick = () => go('create_notebook', { name: 'โน้ตด่วน ' + new Date().toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), folder_id: filterOf(), paper: 'dots' });
const newMenu = at => menu(at, [['all', 'สมุด', newBook], ['ball', 'โน้ตด่วน', quick], ['cards', 'ชุดการ์ดทบทวน', () => { library({ kind: 'decks' }); D.edit(null, go); }], ['folder', 'โฟลเดอร์', async () => { const n = await askText('โฟลเดอร์ใหม่'); if (n) go('create_folder', { name: n, parent: filterOf() }); }], ['down', 'นำเข้า PDF รูป หรือไฟล์สำรอง', () => imp(filterOf())]]);
function accountForm() {
  const me = Sync.account(), b = (t, f, c = 'sec') => h('button', { type: 'button', class: c, onclick: f }, t), say = h('small', { role: 'status', id: 'sync-say' }, me ? syncText() : 'เก็บสมุดไว้ในบัญชีและเปิดต่อได้จากเครื่องอื่น'), log = () => Sync.signIn().catch(e => toast(e.message));
  return [group(null, h('div', { class: 'line who' }, h('i', { class: 'face', 'aria-hidden': 'true' }, me ? (me.email[0] || '?').toUpperCase() : icon('user', 26)), h('span', { class: 'what' }, me ? me.email : 'ยังไม่ได้ล็อกอิน', say), me ? null : b('ล็อกอินด้วย Google', async () => { await flush(); log(); }, 'pri')),
    me && h('div', { class: 'line' }, h('span', { class: 'what' }, 'สมุดและการตั้งค่า', h('small', null, 'ซิงก์เองทุกเครื่องที่ล็อกอินบัญชีนี้')), Sync.status.state === 'signin' ? b('ล็อกอินใหม่', log) : b('ซิงก์ตอนนี้', async () => { say.textContent = 'กำลังซิงก์'; await flush(); Sync.retryFiles(); await Sync.now(); say.textContent = syncText(); })), me && h('div', { class: 'line' }, h('span', { class: 'what' }, 'เลิกใช้บัญชีบนเครื่องนี้'), b('ออกจากระบบ', leave))),
    me && driveForm()];
}
const driveText = () => { const n = Drive.status.left, k = Sync.status.files, w = [k && `เหลือ ${k} ไฟล์`, n && `เหลือ ${n} เล่ม`].filter(Boolean).join(' '); return ({ off: 'เก็บรูป PDF และไฟล์สำรองของทุกสมุดไว้ใน Drive ของคุณเอง', wait: `จะส่งหลังหยุดเขียน 30 วินาที ${w}`, busy: `กำลังส่ง ${w}`, ok: k ? `กำลังส่ง ${w}` : 'ทุกสมุดอยู่ใน Drive แล้ว', expired: `Google ให้สิทธิ์ครั้งละราว 1 ชั่วโมง กดเชื่อมใหม่เพื่อส่งต่อ ${w}`, scope: 'ยังไม่ได้รับอนุญาต กดเชื่อมใหม่แล้วติ๊กช่อง Google Drive', noapi: 'โปรเจกต์ Google Cloud ยังไม่ได้เปิด Google Drive API', quota: 'พื้นที่ใน Google Drive เต็ม', offline: 'ออฟไลน์ จะส่งเมื่อมีเน็ต', error: 'ส่งไม่สำเร็จ จะลองใหม่เอง' })[Drive.status.state].trim(); };
const linkDrive = async () => { E.commitText(); await flush(); Sync.signIn(true).catch(e => toast(e.message)); };
on('linkdrive', linkDrive);
function driveForm() {
  const b = (t, f, c = 'sec') => h('button', { type: 'button', class: c, onclick: f }, t), l = (t, hint, c) => h('div', { class: 'line' }, h('span', { class: 'what' }, t, hint), c), off = !Drive.on(), stale = ['expired', 'scope'].includes(Drive.status.state);
  return group('Google Drive', l(off ? 'เก็บลง Google Drive' : 'โฟลเดอร์ NoteMate', h('small', { role: 'status', id: 'drive-say' }, driveText()), off ? b('เชื่อม Drive', linkDrive, 'pri') : stale ? b('เชื่อมใหม่', linkDrive, 'pri') : b('ส่งตอนนี้', () => { Sync.retryFiles(); Talks.now(); Drive.now(true); })),
    !off && !stale && l('นำสมุดกลับจาก Drive', h('small', null, 'ได้เป็นสมุดเล่มใหม่ เล่มเดิมไม่ถูกทับ'), b('เลือกสมุด', fromDrive)));
}
async function fromDrive() {
  toast('กำลังดูใน Drive…'); let l; try { l = await Drive.copies(); } catch (e) { console.warn(e); return toast('เปิด Drive ไม่ได้ ลองอีกครั้ง'); } if (!l.length) return toast('ยังไม่มีไฟล์สมุดใน Drive');
  const f = h('div', { class: 'lines' }, l.map((x, i) => h('label', { class: 'line' }, h('span', { class: 'what' }, x.name, h('small', null, `${new Date(x.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} · ${(x.size / 1e6).toFixed(1)} MB`)), h('input', { type: 'checkbox', class: 'switch', role: 'switch', value: String(i) }))));
  if (!await dialog('นำสมุดกลับจาก Drive', f, [['ยกเลิก', null], ['นำกลับ', true]])) return; const pickd = [...f.querySelectorAll(':checked')].map(i => l[i.value]); let n = 0;
  for (const x of pickd) try { toast(`กำลังนำกลับ ${x.name}`); n += await F.restore(await Drive.fetchCopy(x.id)); } catch (e) { console.error(e); toast(`นำ ${x.name} กลับไม่สำเร็จ`); return; } if (n) toast(`นำกลับแล้ว ${n} เล่ม`);
}
function lost(dirs) { // notebook -> its folders that are in Drive's trash. n.bin remembers them, so that a notebook taken out of the trash here stays out.
  const l = [...dirs].map(([id, d]) => [S.notebooks.get(id), d]).filter(([n, d]) => n && !n.trashed && !(app.view === 'editor' && app.nb === n.id) && d.some(x => !n.bin?.includes(x))); if (!l.length) return;
  for (const [n, d] of l) put('notebooks', n.id, { ...n, trashed: Date.now(), bin: d });
  toast(l.length > 1 ? `ย้ายสมุด ${l.length} เล่มไปถังขยะ เพราะถูกลบใน Google Drive` : `ย้าย "${l[0][0].name}" ไปถังขยะ เพราะถูกลบใน Google Drive`);
}
function startDrive() {
  if (!Sync.account() || saving.temp) return;
  on('change', ({ kind, id }) => { if (kind === 'notebooks') { if (S.notebooks.has(id)) Drive.touched(id); else { Drive.dropped(id); Talks.dropBook(id); } } else if (kind === 'pages') Drive.touched(S.pages.get(id)?.nb); else if (kind === 'recs') Drive.touched(S.recs.get(id)?.nb); });
  Drive.begin({
    books: () => [...S.notebooks.values()].filter(n => !n.trashed).map(n => n.id), name: id => { const n = S.notebooks.get(id); return n && !n.trashed ? n.name : null; }, state: id => { const n = S.notebooks.get(id); return !n ? 'gone' : n.trashed ? 'trash' : 'live'; }, used: F.usedFiles, files: F.filesOfBook, resend: async ids => { await resend(ids); Sync.retryFiles(); }, lost, before: async () => { await flush(); await Sync.now(); }, note: id => F.backup([id], false, true),
    status: () => { const e = $('#drive-say'), r = $('#redrive'); if (e) e.textContent = driveText(); if (r) r.hidden = Drive.status.state !== 'expired'; },
  });
  addEventListener('online', Drive.back); document.addEventListener('visibilitychange', () => document.hidden || Drive.back()); on('nav', () => app.view === 'library' && Drive.back());
  let told = 0; on('indrive', () => { if (Date.now() - told > 60000) { told = Date.now(); toast('รูปหรือ PDF นี้อยู่ใน Google Drive กดเชื่อม Drive ใหม่ในคลังสมุดหรือตั้งค่าเพื่อเปิด'); } });
}
async function leave() {
  await flush(); await Promise.all([Sync.now(), Talks.now()]); const n = Sync.status.left, c = await Talks.waiting();
  const v = await dialog('ออกจากระบบ?', h('div', null, h('p', null, n ? `ยังมี ${n} รายการที่ไม่ได้ส่งขึ้นบัญชี ถ้าลบสำเนาในเครื่องตอนนี้ รายการเหล่านั้นจะหาย` : 'สมุดทั้งหมดอยู่ในบัญชีแล้ว ถ้าใช้เครื่องร่วมกับคนอื่น ให้ลบสำเนาในเครื่องนี้ด้วย'), c > 0 && h('p', null, `แชต AI ${c} เรื่องยังไม่ได้ขึ้น Google Drive ถ้าลบสำเนา แชตเหล่านั้นจะหาย`), Sync.keysKept() && h('p', null, 'คีย์ AI ยังเก็บอยู่ในบัญชี ถ้าจะลบออกด้วย ให้ปิด "จำคีย์ไว้ในบัญชี" ในหน้าตั้งค่าก่อน')), [['ยกเลิก', null], ...(n ? [] : [['ออกและลบสำเนา', 'forget']]), ['ออก เก็บสำเนาไว้', 'keep']]);
  if (v) await Sync.signOut(v === 'forget', () => Promise.all([AI.wipe(), Covers.destroy()])).catch(e => toast(e.message));
}
async function offerMove() {
  const n = await localBooks().catch(() => 0); if (!n) return;
  if (await dialog('ย้ายสมุดเข้าบัญชี?', h('p', null, `เครื่องนี้มีสมุด ${n} เล่มที่ทำไว้ก่อนล็อกอิน ย้ายเข้าบัญชีแล้วจะเปิดได้จากทุกเครื่อง ถ้ายังไม่ย้าย สมุดจะอยู่ในเครื่องนี้และแอปจะถามอีกครั้งเมื่อเปิดครั้งหน้า`), [['ยังไม่ย้าย', null], ['ย้าย', true]])) { toast('กำลังย้าย…'); if (Drive.on()) Drive.rescan(); await moveLocal().catch(e => { console.error(e); toast('ย้ายไม่ครบ ของเดิมยังอยู่ในเครื่อง ลองอีกครั้ง'); }); }
}
const scene = shot => (v, t) => h('span', { class: 'scene' }, shot(v), h('b', null, t)); // a small drawing of what the choice does
const shade = () => S.settings.theme === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' : S.settings.theme;
let tab = 'write';
async function prefs(first) {
  const s = S.settings, seg = (v, t) => h('i', { class: 'tx' }, t), pickOne = (name, list, val = s[name], draw = seg) => radios(name, list, val, draw), wide = (name, hint, c) => h('div', { class: 'line tall' }, h('span', { class: 'what' }, name, hint && h('small', null, hint)), c), one = (name, hint, c) => h('div', { class: 'line' }, h('span', { class: 'what' }, name, hint && h('small', null, hint)), c);
  const parts = {
    ...(Sync.enabled ? { me: ['user', 'บัญชี', () => accountForm()] } : {}),
    ai: ['claude', 'AI', () => [AI.keyForm(), group('แผงแชต', wide('ตำแหน่ง', 'ลากขอบแผงเพื่อปรับความกว้าง', pickOne('ai_side', [['left', 'ซ้าย'], ['right', 'ขวา']], undefined, scene(v => Shot.chatShot(v, shade(), S.settings.bar)))))]],
    ...(AI.hosted ? {} : { usage: ['chart', 'โทเคนที่ใช้ไป', () => [AI.usagePage()]] }),
    write: ['ball', 'การเขียน', () => [group('นิ้วและปากกา', one('นิ้วบนหน้ากระดาษ', 'อัตโนมัติ คือเขียนได้จนกว่าจะใช้ Apple Pencil', pickOne('finger', [['auto', 'อัตโนมัติ'], ['draw', 'เขียน'], ['scroll', 'เลื่อนหน้า']])), line('ขีดฆ่าเพื่อลบ', 'ใช้ปากกาขีดทับลายมือไปมาเพื่อลบ', h('input', { type: 'checkbox', role: 'switch', class: 'switch', name: 'scribble', checked: s.scribble === 'on' }))),
      group('หน้าและแป้นพิมพ์', one('เลื่อนหน้า', null, pickOne('scroll', [['vertical', 'ขึ้นลง'], ['horizontal', 'ซ้ายขวา']])), one('แป้นพิมพ์', 'เลือกในแอปเมื่อแป้นพิมพ์ของ iPad ไม่ขึ้น', pickOne('keys', [['ipad', 'ของ iPad'], ['app', 'ในแอป']], Keys.active() ? 'app' : 'ipad')))]],
    look: ['shape', 'หน้าตา', () => [group(null, wide('สีของแอป', null, pickOne('theme', [['auto', 'ตามเครื่อง'], ['light', 'สว่าง'], ['dark', 'มืด']], undefined, scene(Shot.themeShot))), wide('แถบเครื่องมือ', null, pickOne('bar', [['top', 'บน'], ['left', 'ซ้าย'], ['right', 'ขวา']], undefined, scene(v => Shot.barShot(v, shade())))), wide('ปกสมุด', 'ใช้กับทุกเล่มในหน้ารวมสมุด', pickOne('covers', [['page', 'หน้าแรกของไฟล์'], ['cover', 'ปกสี']], undefined, scene(v => Shot.coverShot(v, shade())))))]],
    data: ['down', 'ข้อมูล', () => [group(null, one('ที่เก็บสมุด', saving.where || 'หน้านี้เท่านั้น'), one('สำรองทุกเล่ม', 'ได้ไฟล์เดียวที่นำกลับเข้ามาได้ ไม่มี API key อยู่ในไฟล์', h('button', { type: 'button', class: 'sec', onclick: () => go('export', { format: 'backup', all: true }) }, 'บันทึกไฟล์')), one('รุ่นของแอป', VERSION, versionRow()))]],
    news: ['star', 'มีอะไรใหม่', () => NEWS.map((x, i) => h('details', { class: 'news', open: !i }, h('summary', null, h('b', null, 'รุ่น ' + x.v), h('small', null, new Date(x.d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }))), [['add', 'ใหม่'], ['fix', 'แก้บั๊ก']].map(([k, t]) => x[k] && [h('h4', { class: k }, t), h('ul', null, x[k].map(s => h('li', null, s)))])))],
  };
  if (typeof first === 'string') tab = first; if (!parts[tab]) tab = 'write'; const pane = h('div', { class: 'pane' }), nav = h('nav', { 'aria-label': 'หมวดการตั้งค่า' });
  const draw = () => { nav.replaceChildren(...Object.entries(parts).map(([k, [ic, t]]) => h('button', { type: 'button', class: 'nav', 'data-k': k, 'aria-current': k === tab ? 'true' : null, onclick: () => { tab = k; draw(); } }, icon(ic, 22), h('span', null, t)))); pane.replaceChildren(h('h3', { class: 'top' }, parts[tab][1]), ...parts[tab][2]()); pane.scrollTop = 0; };
  draw(); const f = h('div', { class: 'prefs' }, nav, pane);
  f.addEventListener('change', e => { const { name, value, type, checked } = e.target; if (name === 'keys') Keys.use(value === 'app'); else if (name) { go('update_settings', { [name]: type === 'checkbox' ? checked ? 'on' : 'off' : value }); s[name] = type === 'checkbox' ? checked ? 'on' : 'off' : value; if (name === 'theme') setTimeout(() => { const at = pane.scrollTop; draw(); pane.scrollTop = at; pane.querySelector('[name=theme]:checked')?.focus({ preventScroll: true }); }); } }); await dialog('ตั้งค่า', f, [['เสร็จ', true]]);
}

// ---------- editor chrome ----------
const order = ['hand', 'pen', 'marker', 'eraser', 'lasso', 'shape', 'ask', 'text', 'note', 'tape', 'laser'];
function drawRail() {
  // Sizes and colours are always there. A tool without its own shows those of the pen or marker used last, and tapping one takes that pen in hand.
  const T = E.T, now = T.tool, n = E.sizesOf(now) ? now : T.last, ink = now !== 'laser' && (T[now].c || T[now].bg) ? now : T.last, W = E.sizesOf(n), big = E.WIDTHS[E.kindOf(n)][2], look = n === 'text' ? 'letter' : n === 'eraser' ? 'round' : '', mine = n === now;
  const most = Math.max(...order.map(x => x === 'pen' ? E.PENS : x).flat().filter(x => x !== 'laser' && (T[x].c || T[x].bg)).map(x => barColors(x).length)), was = ['.tools', '.quick'].map(s => { const e = $('#rail ' + s); return e && [s, e.scrollLeft, e.scrollTop]; }), slid = $('#rail').scrollLeft; // room for the longest row of colours, so that no button moves when the tool changes
  $('#rail').replaceChildren(h('div', { class: 'tools' }, order.map(n => n === 'pen' ? T.pen : n).map(n => btn(n, E.TOOLS[n], e => T.tool === n ? toggle(e, at => options(at, n)) : go('set_tool', { tool: n }), { 'aria-pressed': String(T.tool === n), 'data-t': n, 'data-p': 'tool-' + n })), btn('img', 'แทรกรูป', async () => { const [f] = await pick('image/*'); if (f) E.insertImage(f).catch(e => toast(e.message)); }), btn('elems', 'ชิ้นส่วน', e => D.shelf(e.currentTarget, go))),
    h('div', { class: 'quick', style: `--n:${most + 1}` }, W.l.map((w, i) => h('button', { type: 'button', class: 'wd ' + look, 'data-i': i, 'aria-label': 'ขนาด ' + w, title: mine && W.i === i ? 'แตะเพื่อปรับขนาด' : 'ขนาด ' + w, 'aria-pressed': String(mine && W.i === i), 'data-p': mine && W.i === i ? 'size' : null, onclick: e => mine && W.i === i ? toggle(e, at => sizePanel(at, n, i)) : (E.resize(n, i, w), mine || go('set_tool', { tool: n })) }, h('i', { style: `--w:${Math.max(1.5, Math.min(look ? 24 : 14, w / big * (look ? 20 : 8)))}px` }, look === 'letter' ? 'ก' : ''))),
      barColors(ink).map(c => dot(c, ink)), btn('plus', 'เพิ่มสีบนแถบ', e => toggle(e, at => colors(at, ink, true)), { class: 'dot more', 'data-p': 'plus' })));
  for (const x of was) if (x) { const e = $('#rail ' + x[0]); e.scrollLeft = x[1]; e.scrollTop = x[2]; } $('#rail').scrollLeft = slid;
}
// Tapping the same button again closes what it opened.
const toggle = (e, open) => { const at = e.currentTarget, same = popKey() === at.dataset.p; closePop(); if (!same) open(at); };
// The three sizes on the bar belong to the bar. Tapping the one in use changes it.
function sizePanel(at, n, i) {
  const [a, , b] = E.WIDTHS[E.kindOf(n)], pen = E.kindOf(n) === 'pen', say = h('output', null, String(E.T[n].w)), now = h('i', { class: 'line', style: `--w:${Math.min(40, E.T[n].w)}px` });
  popover(at, h('div', { class: 'optsbox' }, h('b', null, pen ? 'ขนาดปากกา' : n === 'text' ? 'ขนาดตัวอักษร' : 'ขนาด' + E.TOOLS[n]), n === 'text' ? null : h('div', { class: 'sample' }, now), h('label', { class: 'slide' }, h('input', { type: 'range', id: 'tool-width', 'aria-label': 'ขนาด', min: pen ? .5 : a / 2, max: pen ? 20 : b * 2, step: .5, value: E.T[n].w, oninput: e => { const w = +e.target.value; say.textContent = w; now.style.setProperty('--w', Math.min(40, w) + 'px'); E.resize(n, i, w); } }), say), pen ? h('small', null, 'ใช้ขนาดเดียวกันทุกปากกา') : null));
}
const paint = n => ['marker', 'note', 'tape'].includes(n) ? n : 'pen', colorNow = n => (E.T[n].c || E.T[n].bg).toLowerCase();
const barColors = n => { const l = E.colorsOf(paint(n)), c = colorNow(n); return l.includes(c) ? l : [c, ...l]; };
function colors(at, n, add) { // choosing in the panel changes the colour in use and its place on the bar
  const kind = paint(n), key = 'colors_' + kind; let old = add ? null : colorNow(n);
  if (add && E.colorsOf(kind).length >= 12) return toast('แถบสีเต็มแล้ว เอาสีที่ไม่ใช้ออกก่อน');
  colorPanel(at, { kind, title: kind === 'pen' ? 'สีของ' + (E.kindOf(n) === 'pen' ? 'ปากกา' : E.TOOLS[n]) : 'สี' + E.TOOLS[n], value: old,
    pick: c => { const l = E.colorsOf(kind); if (!l.includes(c) && (!old || l.includes(old))) saveSettings({ [key]: old ? l.map(x => x === old ? c : x) : [...l, c] }); old = c; go('set_tool', { tool: n, color: c }); },
    drop: !add && E.colorsOf(kind).includes(old) && E.colorsOf(kind).length > 1 ? () => { const l = E.colorsOf(kind).filter(x => x !== old); closePop(); saveSettings({ [key]: l }); go('set_tool', { tool: n, color: l[0] }); } : null });
}
const dot = (c, n) => h('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'สี ' + c, 'aria-pressed': String(E.T.tool === n && colorNow(n) === c), 'data-p': E.T.tool === n && colorNow(n) === c ? 'color' : null, onclick: e => E.T.tool === n && colorNow(n) === c ? toggle(e, at => colors(at, n)) : go('set_tool', { tool: n, color: c }) });
// The pens share one button on the bar. Tapping it again shows them, each with a line in its own ink and colour.
function pens(at, now) {
  popover(at, h('div', { class: 'optsbox pens' }, h('b', null, 'เครื่องมือเขียน'), E.PENS.map(n => h('button', { type: 'button', 'aria-pressed': String(n === now), onclick: () => { closePop(); go('set_tool', { tool: n }); } }, icon(n, 26), h('span', null, E.TOOLS[n]), penLine(n)))));
}
function penLine(n) {
  const cv = h('canvas', { width: 180, height: 56, 'aria-hidden': 'true' }), c = cv.getContext('2d'), p = []; for (let i = 0; i <= 40; i++) p.push(5 + i * 2, 14 - Math.sin(i / 40 * Math.PI * 2) * 7, .25 + .6 * Math.sin(i / 40 * Math.PI));
  c.scale(2, 2); c.fillStyle = E.T[n].c; K.fillStroke(c, { t: 'stroke', ink: 2, pen: n, c: E.T[n].c, w: 4 / K.widen(n), p }); return cv;
}
function options(at, n) {
  const t = E.T[n], set = (k, v) => { E.setTool(n, { [k]: v }); closePop(); options($(`#rail [data-t=${n}]`), n); }, seg = (k, l) => h('div', { class: 'seg' }, l.map(([v, x]) => h('button', { type: 'button', 'aria-pressed': String(t[k] === v), onclick: () => set(k, v) }, x)));
  const pics = (l, on, f) => h('div', { class: 'seg pics' }, l.map(([v, x, ic]) => h('button', { type: 'button', title: x, 'aria-label': x, 'aria-pressed': String(on(v)), onclick: () => f(v) }, icon(ic || v, 28))));
  if (['hand', 'lasso', 'laser', 'marker'].includes(n)) return; if (E.kindOf(n) === 'pen') return pens(at, n); if (['note', 'tape'].includes(n)) return colors(at, n);
  if (n === 'ask') return popover(at, h('div', { class: 'optsbox' }, h('b', null, 'วงถาม AI'), seg('auto', [[false, 'แนบรูป รอพิมพ์แล้วกดส่ง'], [true, 'วงแล้วส่งเลย']]), h('small', null, 'วงรอบโจทย์หรือรูป ส่วนที่วงจะไปเป็นรูปแนบในช่องข้อความของ AI และไม่มีเส้นติดบนหน้า')));
  popover(at, h('div', { class: 'optsbox' }, h('b', null, E.TOOLS[n]),
    n === 'shape' ? [pics([['rect', 'สี่เหลี่ยม'], ['ellipse', 'วงรี'], ['triangle', 'สามเหลี่ยม'], ['line', 'เส้น'], ['arrow', 'ลูกศร']], v => t.k === v, v => set('k', v)), h('div', { class: 'pair' }, pics([[false, 'เส้นทึบ', 'solid'], [true, 'เส้นประ', 'dashed']], v => !!t.dash === v, v => set('dash', v)), pics([[null, 'ไม่เติมสี', 'hollow'], [t.c + '33', 'เติมสี', 'filled']], v => !!t.fill === !!v, v => set('fill', v))), h('small', null, 'เคล็ดลับ: วาดด้วยปากกาแล้วค้างไว้ เส้นจะกลายเป็นรูปทรง')] : null,
    n === 'eraser' ? seg('mode', [['stroke', 'ลบทั้งเส้น'], ['part', 'ลบเฉพาะที่ถู']]) : null,
    n === 'text' ? [seg('font', [['sans', 'ปกติ'], ['hand', 'ลายมือ'], ['serif', 'มีหัว'], ['mono', 'โค้ด']]), seg('b', [[false, 'บาง'], [true, 'หนา']]), seg('align', [['left', 'ซ้าย'], ['center', 'กลาง'], ['right', 'ขวา']])] : null));
}
function drawTop() {
  const n = S.notebooks.get(app.nb); if (!n) return library(); drawTabs(); $('#pos').textContent = `${app.page + 1} / ${n.pages.length}`; $('#prev').disabled = !app.page; $('#next').disabled = app.page >= n.pages.length - 1; $('#undo').disabled = !canUndo(); $('#redo').disabled = !canRedo(); $('#mark').setAttribute('aria-pressed', String(!!E.curPage()?.mark)); $('#zoom').textContent = Math.round(E.view.z * 100) + '%';
}
let tabKey = '';
function drawTabs() {
  app.tabs = app.tabs.filter(i => S.notebooks.get(i) && !S.notebooks.get(i).trashed); const k = app.nb + app.tabs.map(i => i + S.notebooks.get(i).name + S.notebooks.get(i).cover.c).join(); if (k === tabKey) return; tabKey = k;
  $('#tabs').replaceChildren(...app.tabs.map(i => { const n = S.notebooks.get(i), cur = i === app.nb; return h('div', { class: 'tab' + (cur ? ' cur' : '') }, h('button', { type: 'button', class: 'tn', 'aria-current': cur ? 'page' : null, title: cur ? 'แก้ชื่อและปก' : n.name, onclick: () => cur ? bookDialog(S.notebooks.get(i)) : go('open_notebook', { notebook_id: i }) }, h('i', { style: `background:${n.cover.c}` }), h('span', null, n.name)), h('button', { type: 'button', class: 'tx', 'aria-label': 'ปิดแท็บ ' + n.name, onclick: () => go('close_tab', { notebook_id: i }) }, icon('x', 16))); }));
  $('#tabs .cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function findIn(at) {
  const out = h('div', { class: 'hits' }), i = h('input', { type: 'search', id: 'find-in-book', placeholder: 'ค้นในสมุดนี้', 'aria-label': 'ค้นในสมุดนี้', autocomplete: 'off' }); let t;
  i.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const q = i.value.trim(), r = q ? (await go('search', { query: q }))?.results.filter(x => x.page && x.notebook_id === app.nb) || [] : []; if (q === i.value.trim()) out.replaceChildren(...r.map(x => h('button', { type: 'button', class: 'hit', onclick: () => { closePop(); go('go_to_page', { page: x.page }); } }, h('b', null, 'หน้า ' + x.page), h('span', null, x.excerpt))), q && !r.length ? h('small', null, 'ไม่พบ ถ้าเป็นลายมือ ให้ AI อ่านหน้านั้นก่อน') : ''); }, 250); };
  popover(at, h('div', { class: 'optsbox' }, i, out)); i.focus();
}
let thumbs = new Map(), io, onlyMarked = false;
function drawPages() {
  const el = $('#pages'); if (el.hidden) return; const n = S.notebooks.get(app.nb); if (!n) return;
  io?.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { e.target.seen = false; if (!e.isIntersecting) return; const p = S.pages.get(e.target.dataset.id); if (!p) return; let t = thumbs.get(p.id); if (t?.p !== p || t.e !== epoch || !t.ok) thumbs.set(p.id, t = { p, e: epoch, cv: E.thumb(p, 260), ok: !p.bg || !!image(p.bg, 260) }); e.target.seen = true; e.target.replaceChildren(t.cv); }), { root: el, rootMargin: '300px' });
  const y = el.scrollTop; el.replaceChildren(h('header', null, h('b', null, 'หน้า'), btn('mark', 'ดูเฉพาะหน้าที่คั่นไว้', () => { onlyMarked = !onlyMarked; drawPages(); }, { class: 'ib', 'aria-pressed': String(onlyMarked) }), btn('plus', 'เพิ่มหน้า', e => addMenu(e.currentTarget)), btn('x', 'ปิด', () => togglePages(false))), onlyMarked && !n.pages.some(i => S.pages.get(i)?.mark) ? h('small', null, 'ยังไม่มีหน้าที่คั่นไว้') : '', h('ol', null, n.pages.map((id, i) => { const p = S.pages.get(id); if (onlyMarked && !p?.mark) return null; const t = h('button', { type: 'button', class: 'th', 'data-id': id, style: `aspect-ratio:${p?.w || 1}/${p?.h || 1.414}`, 'aria-label': 'ไปหน้า ' + (i + 1), 'aria-current': i === app.page ? 'page' : null, onclick: () => go('go_to_page', { page: i + 1 }) }); io.observe(t); return h('li', null, t, h('div', null, h('span', null, (p?.mark ? '★ ' : '') + (i + 1) + (p?.title ? ' ' + p.title : '')), btn('more', 'ตัวเลือกหน้า ' + (i + 1), e => pageMenu(e.currentTarget, id, i)))); }))); el.scrollTop = y;
}
let epoch = 0; const togglePages = v => { const el = $('#pages'); el.hidden = v == null ? !el.hidden : !v; drawPages(); el.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); };
function pageMenu(at, id, i) { const p = S.pages.get(id), n = S.notebooks.get(app.nb).pages.length; if (!p) return; menu(at, [['mark', p.mark ? 'เอาที่คั่นออก' : 'คั่นหน้านี้', () => go('update_page', { page_id: id, bookmark: !p.mark })], ['text', 'ตั้งชื่อหน้า', async () => { const t = await askText('ชื่อหน้า', p.title); if (t != null) go('update_page', { page_id: id, title: t }); }], ['copy', 'ทำสำเนา', () => go('duplicate_page', { page_id: id })], i > 0 && ['undo', 'เลื่อนขึ้น', () => go('move_page', { page_id: id, to: i })], i < n - 1 && ['redo', 'เลื่อนลง', () => go('move_page', { page_id: id, to: i + 2 })], ['trash', 'ลบหน้า', () => go('delete_pages', { page_ids: [id] }), true]]); }
const paperGrid = f => h('div', { class: 'papers' }, Object.entries(K.PAPERS).map(([k, t]) => h('button', { type: 'button', onclick: () => { closePop(); f(k); } }, paperPic(k, E.curPage()?.paper.color), t)));
const addMenu = at => popover(at, h('div', { class: 'optsbox' }, h('b', null, 'เพิ่มหน้าหลังหน้านี้'), paperGrid(k => go('add_pages', { paper: k })), h('button', { type: 'button', class: 'sec wide', onclick: () => { closePop(); addFiles(); } }, icon('img', 20), 'แทรกจากรูปหรือ PDF')));
async function addFiles() {
  const l = await pick('image/*,application/pdf,.pdf', true); if (!l.length) return; E.commitText();
  try { const { added, bad } = await filePages(l, (a, b) => toast(`กำลังเพิ่ม ${a} จาก ${b}`)); toast(bad.length ? `เพิ่ม ${added} หน้า เปิดไม่ได้ ${bad.length} ไฟล์` : `เพิ่ม ${added} หน้าแล้ว`); } catch (e) { console.error(e); toast(e.message); }
}
function moreMenu(at) {
  menu(at, [['fit', 'พอดีความกว้าง', () => go('set_zoom', { zoom: 0 })], ['all', 'เปลี่ยนกระดาษหน้านี้', () => popover($('#more'), h('div', { class: 'optsbox' }, h('b', null, 'กระดาษของหน้านี้'), paperGrid(k => go('update_page', { paper: k })), h('div', { class: 'seg' }, [['white', 'ขาว'], ['yellow', 'เหลือง'], ['dark', 'ดำ']].map(([v, t]) => h('button', { type: 'button', onclick: () => { closePop(); go('update_page', { paper_color: v }); } }, t)))))], E.hasClip() && ['paste', 'วาง', () => E.paste()], ['share', 'ส่งออกทั้งเล่มเป็น PDF', () => go('export', { format: 'pdf' })], ['img', 'ส่งออกหน้านี้เป็นรูป', () => go('export', { format: 'png' })], ['down', 'ไฟล์สำรองของเล่มนี้', () => go('export', { format: 'backup' })], ['gear', 'ตั้งค่า', prefs], ['trash', 'ลบทุกอย่างบนหน้านี้', () => go('delete_items', { kind: 'all' }), true]]);
}
function drawAll() { document.body.dataset.view = app.view; if (app.view === 'library') drawLibrary(); else { drawTop(); drawRail(); drawPages(); } }
function look() { const s = S.settings, r = document.documentElement; if (s.theme === 'auto') { if (r.dataset.own) { delete r.dataset.theme; delete r.dataset.own; } } else { r.dataset.theme = s.theme; r.dataset.own = 1; } r.dataset.bar = s.bar; r.dataset.ai = s.ai_side; r.dataset.scroll = s.scroll; r.style.setProperty('--aiw', s.ai_width + 'px'); requestAnimationFrame(() => E.setDesk(getComputedStyle($('#desk')).backgroundColor)); }

async function start() {
  $('#new').onclick = e => newMenu(e.currentTarget); $('#empty-trash').onclick = () => go('delete_forever', {}); $('#sort').onchange = e => { sort = e.target.value; drawLibrary(); };
  $('#folder-more').onclick = e => { const f = S.folders.get(app.filter.id); menu(e.currentTarget, [['text', 'เปลี่ยนชื่อ', async () => { const n = await askText('เปลี่ยนชื่อโฟลเดอร์', f.name); if (n) go('update_folder', { folder_id: f.id, name: n }); }], ['trash', 'ลบโฟลเดอร์ (สมุดไม่หาย)', () => go('delete_folder', { folder_id: f.id }), true]]); };
  let st; $('#find').oninput = e => { query = e.target.value.trim(); hits = null; drawLibrary(); clearTimeout(st); const q = query; if (q) st = setTimeout(async () => { const r = await go('search', { query: q }); if (q === query) { hits = r?.results || []; drawLibrary(); } }, 350); };
  const act = { back: () => library(), 'tab-add': () => library(), search: e => findIn(e.currentTarget), undo: () => go('undo'), redo: () => go('redo'), add: e => addMenu(e.currentTarget), mark: () => go('update_page', { bookmark: !E.curPage().mark }), more: e => moreMenu(e.currentTarget), list: () => togglePages(), zoom: () => go('set_zoom', { zoom: 0 }), prev: () => go('go_to_page', { page: Math.max(1, app.page) }), next: () => go('go_to_page', { page: app.page + 2 }) };
  for (const k in act) $('#' + k).onclick = act[k]; for (const b of document.querySelectorAll('.ask-claude')) b.onclick = () => AI.toggle();
  try { const was = localStorage.cn_seen; localStorage.cn_seen = VERSION; if (was !== VERSION && (was || localStorage.cn_tools)) setTimeout(() => toast(`อัปเดตเป็นรุ่น ${VERSION} แล้ว ดู "มีอะไรใหม่" ได้ในตั้งค่า`), 1500); } catch { }
  ext.version = VERSION; ext.update = async () => { if (swap) return true; if (!seek) throw new Error('Updates cannot be checked here'); return !!await seek(); };
  ext.sort = by => { if (by) { sort = by; $('#sort').value = by; if (app.view === 'library') drawLibrary(); } return sort; };
  ext.panel = (panel, t, open) => { if (panel === 'pages') togglePages(open); else if (panel === 'chat') { if (app.view !== 'editor') throw new Error('The chat panel is only beside an open notebook'); AI.toggle(open); } else if (!document.querySelector('dialog')) prefs({ account: 'me', ai: 'ai', usage: 'usage', writing: 'write', look: 'look', data: 'data' }[t] || 'write'); };
  E.mount($('#desk')); AI.mount($('#claude')); look();
  let came = null; try { came = await boot(); } catch (e) { console.error(e); $('#loading').replaceChildren(h('p', null, 'เปิดข้อมูลสมุดไม่ได้ ตรวจอินเทอร์เน็ตแล้วโหลดหน้าใหม่'), h('button', { type: 'button', class: 'pri', onclick: () => location.reload() }, 'โหลดใหม่')); return; }
  $('#loading').remove(); loadTabs(); look(); drawAll(); AI.adopt(); startDrive(); AI.restore(); Covers.start(Sync.account()?.id).catch(e => console.warn('covers', e)).then(() => app.view === 'library' && drawLibrary());
  on('change', ({ kind, id }) => { if (kind === 'notebooks' && !S.notebooks.has(id)) Covers.drop(id); else if (kind === 'pages') { const nb = S.pages.get(id)?.nb; if (nb && S.notebooks.get(nb)?.pages[0] === id) Covers.stale(nb); } });
  guard(came === 'new' ? '' : came, () => { if (came && came !== 'new') toast(came); if (Sync.account()) offerMove(); });
  on('image', id => { for (const t of document.querySelectorAll('#pages .th')) { const p = t.seen && S.pages.get(t.dataset.id); if (p?.bg === id && !thumbs.get(p.id)?.ok) { io.unobserve(t); io.observe(t); } } }); // a page of the list whose background was not there yet
  let q = 0; const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; if (app.view === 'library') drawLibrary(); else { drawTop(); drawPages(); } }); };
  on('nav', () => { closePop(); drawAll(); }); on('change', soon); on('change', ({ kind }) => { if (kind === 'notebooks' && app.view === 'editor' && !S.notebooks.has(app.nb)) library(); }); on('history', () => app.view === 'editor' && drawTop()); on('tool', () => app.view === 'editor' && drawRail()); on('settings', look); on('settings', () => app.view === 'library' && S.settings.covers !== coversNow && drawLibrary()); on('recolor', at => { const s = E.selected(), kind = s.every(i => i.pen === 'marker') ? 'marker' : 'pen'; colorPanel(at, { kind, title: 'สีของที่เลือก', value: s.find(i => i.c)?.c || null, pick: E.recolor }); }); on('settings', () => app.view === 'editor' && drawRail()); on('prefs', k => { if (!document.querySelector('.prefs')) prefs(k); }); on('keep', () => D.keep(go)); on('saving', () => { const e = $('#saved'); if (e) e.textContent = savedText(); $('#warn').hidden = saving.state !== 'error'; });
  let pg = -1; const n0 = () => E.curPage()?.id; on('view', () => { drawTop(); if (pg !== app.page) { pg = app.page; $('#pages').querySelectorAll('.th').forEach(t => t.dataset.id === n0() ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')); } });
  on('pen', () => S.settings.finger === 'auto' && toast('พบ Apple Pencil แล้ว จากนี้นิ้วใช้เลื่อนหน้า'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look); document.fonts?.addEventListener?.('loadingdone', () => { epoch++; });
  Promise.all(['26px Anuphan', '700 26px Anuphan', '24px Mali', '700 24px Mali', '24px "Noto Serif Thai"'].map(f => document.fonts.load(f, 'กa').catch(() => 0)));
}
addEventListener('keydown', e => {
  if (app.view !== 'editor' || e.target.matches('input,textarea,select') || document.querySelector('dialog')) return; const m = e.metaKey || e.ctrlKey, typed = e.key.toLowerCase(), k = !/^[a-z]$/.test(typed) && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : typed; // by its place when the keyboard is set to Thai
  if (m && k === 'z') { e.preventDefault(); go(e.shiftKey ? 'redo' : 'undo'); } else if (m && k === 'y') { e.preventDefault(); go('redo'); } else if (m && k === 'c') E.copySel(); else if (m && k === 'x') E.copySel(true); else if (m && k === 'd') { e.preventDefault(); if (E.sel) E.paste(E.selected(), 24); } else if (m && k === 'a') { e.preventDefault(); go('select_items', { ids: E.curPage().items.map(i => i.id) }); }
  else if (k === 'delete' || k === 'backspace') E.removeSel(); else if (k === 'escape') E.select(null); else if (k === 'pagedown' || k === 'arrowright') E.goTo(app.page + 1); else if (k === 'pageup' || k === 'arrowleft') E.goTo(app.page - 1);
  else if (!m) { const t = { p: E.T.last, h: 'marker', e: 'eraser', l: 'lasso', s: 'shape', t: 'text', v: 'hand', q: 'ask' }[k]; if (t) go('set_tool', { tool: t }); }
});
addEventListener('beforeunload', () => { flush(); });
const VERSION = NEWS[0].v; // the version that is running, shown in the settings. V in sw.js must be the same number
let swap = null, seek = null; // swap: opens the new version that is ready. seek: asks the site for one
function versionRow() {
  const b = h('button', { type: 'button', class: 'sec', onclick: async () => {
    if (swap) return swap(); if (!seek) return location.reload(); b.disabled = true; b.textContent = 'กำลังเช็ก';
    let found = null; try { found = await seek(); } catch { } b.disabled = false; b.textContent = swap ? 'เปิดรุ่นใหม่' : 'เช็กรุ่นใหม่'; if (!swap) toast(found === null ? 'เช็กไม่ได้ ลองใหม่เมื่อมีอินเทอร์เน็ต' : found ? 'กำลังโหลดรุ่นใหม่ ลองกดอีกครั้ง' : 'เป็นรุ่นล่าสุดแล้ว');
  } }, swap ? 'เปิดรุ่นใหม่' : 'เช็กรุ่นใหม่'); return b;
}
// Only after start(): a reload while a sign-in is being finished would lose it. (#sw turns this on for tests on localhost.)
start().finally(() => { if (!window.claude?.use && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hash === '#sw')) installed(); });
// Opens fast from a stored copy, and moves to a new version by itself: at once in the library just after opening, otherwise when the person taps the note.
async function installed() {
  let had = !!navigator.serviceWorker.controller; const t0 = performance.now();
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!had) { had = true; return; } if (swap) return; swap = async () => { await flush(); location.reload(); }; if (closed()) return swap();
    if (performance.now() - t0 < 10000 && app.view === 'library' && !document.querySelector('dialog') && $('#claude').hidden) return swap();
    document.body.append(h('button', { type: 'button', id: 'newver', onclick: swap }, 'มีเวอร์ชันใหม่ แตะเพื่อเปิด'));
  });
  try { const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); let last = Date.now();
    // true: a new version was found, and it has had time to get ready
    seek = async () => { last = Date.now(); await r.update(); const w = r.installing || r.waiting; if (!w) return !!swap; for (let i = 0; i < 100 && !swap; i++) await new Promise(q => setTimeout(q, 200)); return true; };
    const check = gap => { if (!document.hidden && !swap && Date.now() - last > gap) seek().catch(() => {}); }; // on coming back to the app, and now and then while it stays open
    document.addEventListener('visibilitychange', () => check(60000)); addEventListener('focus', () => check(60000)); setInterval(() => check(300000), 60000);
  } catch (e) { console.warn(e); }
}
