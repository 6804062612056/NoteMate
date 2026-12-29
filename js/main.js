// Screens: library, editor chrome, wiring.
import * as Lang from './lang.js';
import { S, app, on, emit, put, boot, flush, saving, canUndo, canRedo, saveSettings, localBooks, moveLocal, resend, hasAsset, getAsset, ensure } from './store.js';
import * as E from './editor.js';
import * as K from './ink.js';
import * as Fonts from './fonts.js';
import { colorPanel } from './colors.js';
import { C, ext, run, library, loadTabs } from './commands.js';
import * as AI from './claude.js';
import * as Talks from './talks.js';
import * as Stay from './stay.js';
import { warm as warmPdf } from './pdfs.js';
import * as Guard from './guard.js';
import * as Covers from './covers.js';
import * as Sync from './sync.js';
import * as Drive from './drive.js';
import * as F from './files.js';
import * as Home from './home.js';
import * as Looks from './looks.js';
import * as Pages from './pagelist.js';
import { guard, closed } from './gate.js';
import * as D from './study.js';
import { fade, play } from './anim.js';
import * as Shot from './preview.js';
import { go, toShop } from './go.js';
import * as Shop from './shop.js';
import * as Summary from './summary.js';
import { papers } from './paperpick.js';
import { NEWS } from './news.js';
import * as Rows from './rows.js';
import * as Places from './places.js';
import * as Keep from './keep.js';
import { sortable, beside, whenDone } from './drag.js';
import { $, h, icon, btn, toast, menu, popover, popKey, closePop, dialog, sheet, pick, line, group } from './ui.js';

const { radios, bookDialog, syncText } = Home;
window.notemate = { run, commands: () => Object.entries(C).map(([name, [, description, input_schema]]) => ({ name, description, input_schema })) };

// ---------- account and Drive ----------
function accountForm() {
  const me = Sync.account(), b = (t, f, c = 'sec') => h('button', { type: 'button', class: c, onclick: f }, t), say = h('small', { role: 'status', id: 'sync-say' }, me ? syncText() : 'เก็บสมุดไว้ในบัญชีและเปิดต่อได้จากเครื่องอื่น'), log = () => Sync.signIn().catch(e => toast(e.message));
  return [group(null, h('div', { class: 'line who' }, h('i', { class: 'face', 'aria-hidden': 'true' }, me ? (me.email[0] || '?').toUpperCase() : icon('user', 26)), h('span', { class: 'what' }, me ? me.email : 'ยังไม่ได้ล็อกอิน', say), me ? null : b('ล็อกอินด้วย Google', async () => { await flush(); log(); }, 'pri')),
    me && h('div', { class: 'line' }, h('span', { class: 'what' }, 'สมุดและการตั้งค่า', h('small', null, 'ซิงก์เองทุกเครื่องที่ล็อกอินบัญชีนี้')), Sync.status.state === 'signin' ? b('ล็อกอินใหม่', log) : b('ซิงก์ตอนนี้', async () => { say.textContent = 'กำลังซิงก์'; await flush(); Sync.retryFiles(); await Sync.now(); say.textContent = syncText(); })), me && h('div', { class: 'line' }, h('span', { class: 'what' }, 'เลิกใช้บัญชีบนเครื่องนี้'), b('ออกจากระบบ', leave))),
    me && driveForm()];
}
const driveText = () => { const n = Drive.status.left, k = Sync.status.files, w = [k && `เหลือ ${k} ไฟล์`, n && `เหลือ ${n} เล่ม`].filter(Boolean).join(' '); return ({ off: 'เก็บรูป PDF และไฟล์สำรองของทุกสมุดไว้ใน Drive ของคุณเอง', wait: `จะส่งหลังหยุดเขียน 30 วินาที ${w}`, busy: `กำลังส่ง ${w}`, ok: k ? `กำลังส่ง ${w}` : 'ทุกสมุดอยู่ใน Drive แล้ว', expired: `Google ให้สิทธิ์ครั้งละราว 1 ชั่วโมง กดเชื่อมใหม่เพื่อส่งต่อ ${w}`, scope: 'ยังไม่ได้รับอนุญาต กดเชื่อมใหม่แล้วติ๊กช่อง Google Drive', noapi: 'โปรเจกต์ Google Cloud ยังไม่ได้เปิด Google Drive API', quota: 'พื้นที่ใน Google Drive เต็ม', offline: 'ออฟไลน์ จะส่งเมื่อมีเน็ต', error: 'ส่งไม่สำเร็จ จะลองใหม่เอง' })[Drive.status.state].trim(); };
const linkDrive = async () => { E.commitText(); Sync.signIn(true, flush()).catch(e => toast(e.message)); };
on('linkdrive', linkDrive); on('shop', tab => { closePop(); Shop.open(tab).then(() => $('.sheet.prefs[open]')?.redraw?.()); });
function driveForm() {
  const b = (t, f, c = 'sec') => h('button', { type: 'button', class: c, onclick: f }, t), l = (t, hint, c) => h('div', { class: 'line' }, h('span', { class: 'what' }, t, hint), c), off = !Drive.on(), stale = ['expired', 'scope'].includes(Drive.status.state);
  return group('Google Drive', l(off ? 'เก็บลง Google Drive' : 'โฟลเดอร์ NoteMate', h('small', { role: 'status', id: 'drive-say' }, driveText()), off ? b('เชื่อม Drive', linkDrive, 'pri') : stale ? b('เชื่อมใหม่', linkDrive, 'pri') : b('ส่งตอนนี้', () => { Sync.retryFiles(); Talks.now(); Drive.now(true); })),
    !off && !stale && l('นำสมุดกลับจาก Drive', h('small', null, 'ได้เป็นสมุดเล่มใหม่ เล่มเดิมไม่ถูกทับ'), b('เลือกสมุด', fromDrive)));
}
async function fromDrive() {
  toast('กำลังดูใน Drive…'); let l; try { l = await Drive.copies(); } catch (e) { console.warn(e); return toast('เปิด Drive ไม่ได้ ลองอีกครั้ง'); } if (!l.length) return toast('ยังไม่มีไฟล์สมุดใน Drive');
  const f = h('div', { class: 'lines' }, l.map((x, i) => h('label', { class: 'line' }, h('span', { class: 'what' }, x.name, h('small', null, `${new Date(x.at).toLocaleString(Lang.locale(), { dateStyle: 'medium', timeStyle: 'short' })} · ${(x.size / 1e6).toFixed(1)} MB`)), h('input', { type: 'checkbox', class: 'switch', role: 'switch', value: String(i) }))));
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
    books: () => [...S.notebooks.values()].filter(n => !n.trashed).map(n => n.id), name: id => { const n = S.notebooks.get(id); return n && !n.trashed ? n.name : null; }, state: id => { const n = S.notebooks.get(id); return !n ? 'gone' : n.trashed ? 'trash' : 'live'; }, used: F.usedFiles, files: F.filesOfBook, resend: async ids => { for (const id of ids) if (!await hasAsset(id)) await getAsset(id).catch(e => console.warn('file', id, e.message)); await resend(ids); await Sync.retryFiles(); }, lost, before: async () => { await flush(); await Sync.now(); }, note: id => F.backup([id], false, true),
    status: () => { const e = $('#drive-say'), r = $('#redrive'); if (e) e.textContent = driveText(); if (r) r.hidden = Drive.status.state !== 'expired'; },
  });
  addEventListener('online', Drive.back); document.addEventListener('visibilitychange', () => document.hidden || Drive.back()); on('nav', () => app.view === 'library' && Drive.back());
  let told = 0; on('indrive', () => { if (Date.now() - told > 60000) { told = Date.now(); toast('รูปหรือ PDF นี้อยู่ใน Google Drive กดเชื่อม Drive ใหม่ในคลังสมุดหรือตั้งค่าเพื่อเปิด'); } });
}
async function leave() {
  await flush(); await Promise.all([Sync.now(), Talks.now()]); const n = Sync.status.left, c = await Talks.waiting();
  const v = await dialog('ออกจากระบบ?', h('div', null, h('p', null, n ? `ยังมี ${n} รายการที่ไม่ได้ส่งขึ้นบัญชี ถ้าลบสำเนาในเครื่องตอนนี้ รายการเหล่านั้นจะหาย` : 'สมุดทั้งหมดอยู่ในบัญชีแล้ว ถ้าใช้เครื่องร่วมกับคนอื่น ให้ลบสำเนาในเครื่องนี้ด้วย'), c > 0 && h('p', null, `แชต AI ${c} เรื่องยังไม่ได้ขึ้น Google Drive ถ้าลบสำเนา แชตเหล่านั้นจะหาย`), Sync.keysKept() && h('p', null, 'คีย์ AI ยังเก็บอยู่ในบัญชี ถ้าจะลบออกด้วย ให้ปิด "จำคีย์ไว้ในบัญชี" ในหน้าตั้งค่าก่อน')), [['ยกเลิก', null], ...(n ? [] : [['ออกและลบสำเนา', 'forget']]), ['ออก เก็บสำเนาไว้', 'keep']]);
  if (v) await Sync.signOut(v === 'forget', () => Promise.all([AI.wipe(), Covers.destroy(), Keep.destroy()])).catch(e => toast(e.message));
}
async function offerMove() {
  const n = await localBooks().catch(() => 0); if (!n) return;
  if (await dialog('ย้ายสมุดเข้าบัญชี?', h('p', null, `เครื่องนี้มีสมุด ${n} เล่มที่ทำไว้ก่อนล็อกอิน ย้ายเข้าบัญชีแล้วจะเปิดได้จากทุกเครื่อง ถ้ายังไม่ย้าย สมุดจะอยู่ในเครื่องนี้และแอปจะถามอีกครั้งเมื่อเปิดครั้งหน้า`), [['ยังไม่ย้าย', null], ['ย้าย', true]])) { toast('กำลังย้าย…'); if (Drive.on()) Drive.rescan(); await moveLocal().catch(e => { console.error(e); toast('ย้ายไม่ครบ ของเดิมยังอยู่ในเครื่อง ลองอีกครั้ง'); }); }
}
const scene = shot => (v, t) => h('span', { class: 'scene' }, shot(v), h('b', null, t)); // a small drawing of what the choice does
const shade = () => S.settings.theme === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' : S.settings.theme;
let tab = 'write', slid = null; // slid: how far the row of themes was moved
// The row of themes stays where it was when the page is drawn again, but the one in use is always in sight.
function rowOfThemes(pane) { const r = pane.querySelector('.themes.row1'), on = r?.querySelector(':checked')?.parentNode; if (!r) return; r.scrollLeft = slid ?? 0; const a = on?.getBoundingClientRect(), b = r.getBoundingClientRect(); if (a && (a.left < b.left || a.right > b.right)) r.scrollLeft += a.left - b.left - (b.width - a.width) / 2; r.onscroll = () => { slid = r.scrollLeft; }; }
// The versions of the app: the newest open on a card of its own, the older ones folded under it.
function news() {
  const card = (x, i) => { const y = Lang.now === 'en' && x.en || x, day = new Date(x.d + 'T12:00').toLocaleDateString(Lang.locale(), { day: 'numeric', month: 'short', year: 'numeric' });
    return h('details', { class: 'news', open: !i }, h('summary', null, h('b', null, 'เวอร์ชัน ' + x.v), !i && h('span', { class: 'tag' }, 'ใช้อยู่ตอนนี้'), h('small', null, x.with ? `รวม ${x.with} · ` : '', day)), h('div', { class: 'whats' }, [['add', 'ใหม่', 'star'], ['fix', 'แก้บั๊ก', 'done']].map(([k, t, ic]) => y[k] && h('section', { class: k }, h('h4', null, icon(ic, 18), t), h('ul', null, y[k].map(s => { const [a, b] = s.split('|'); return h('li', null, h('b', null, a), b && h('span', null, b)); }))))));
  }; return [card(NEWS[0], 0), h('h3', null, 'เวอร์ชันก่อนหน้า'), ...NEWS.slice(1).map((x, i) => card(x, i + 1))];
}
function prefs(first) {
  slid = null;
  const seg = (v, t) => h('i', { class: 'tx' }, t), pickOne = (name, list, val = S.settings[name], draw = seg) => radios(name, list, val, draw), wide = (name, hint, c) => h('div', { class: 'line tall' }, h('span', { class: 'what' }, name, hint && h('small', null, hint)), c), one = (name, hint, c) => h('div', { class: 'line' }, h('span', { class: 'what' }, name, hint && h('small', null, hint)), c);
  const parts = {
    ...(Sync.enabled ? { me: ['user', 'บัญชี', () => accountForm()] } : {}),
    ai: ['claude', 'AI', () => [AI.keyForm(), group('ก่อน AI เปลี่ยนอะไร', wide('ให้ AI ถามก่อน', { all: 'ถามก่อนทุกอย่างที่ AI จะเขียน แก้ หรือลบ', key: 'ถามก่อนเปลี่ยนการตั้งค่า สี ธีม ลบ หรือแทนที่ของเดิม ส่วนการเขียนและสรุปลงหน้าใหม่ทำได้เลย', none: 'ทำได้เลยทุกอย่าง กดเลิกทำทีหลังได้ ยกเว้นลบถาวรและลบทีละมาก ๆ ที่ยังถามเสมอ' }[Guard.mode()], pickOne('ai_ask', Object.entries(Guard.MODES), Guard.mode()))), Summary.form({ one, wide, pickOne, scene }), group('แผงแชต', wide('ตำแหน่งแผงแชต', 'ลากขอบแผงเพื่อปรับความกว้าง', pickOne('ai_side', [['left', 'ซ้าย'], ['right', 'ขวา']], undefined, scene(v => Shot.chatShot(v, shade(), S.settings.bar)))))]],
    look: ['shape', 'ธีมและหน้าตา', () => lookForm(one, wide, pickOne)],
    write: ['ball', 'การเขียน', () => [group('นิ้วและปากกา', one('นิ้วบนหน้ากระดาษ', 'อัตโนมัติ คือเขียนได้จนกว่าจะใช้ Apple Pencil', pickOne('finger', [['auto', 'อัตโนมัติ'], ['draw', 'เขียน'], ['scroll', 'เลื่อนหน้า']]))), group('ไฮไลต์', straightRow()),
      group('หน้า', wide('แถบเครื่องมือ', null, pickOne('bar', [['top', 'บน'], ['left', 'ซ้าย'], ['right', 'ขวา']], undefined, scene(v => Shot.barShot(v, shade())))), wide('เลื่อนหน้า', null, pickOne('scroll', [['vertical', 'ขึ้นลง'], ['horizontal', 'ซ้ายขวา']], undefined, scene(v => Shot.flowShot(v, shade(), S.settings.bar)))))]],
    data: ['down', 'ข้อมูล', () => [group(null, one('ที่เก็บสมุด', saving.where || 'หน้านี้เท่านั้น'), one('สำรองทุกเล่ม', 'ได้ไฟล์เดียวที่นำกลับเข้ามาได้', h('button', { type: 'button', class: 'sec', onclick: () => go('export', { format: 'backup', all: true }) }, 'บันทึกไฟล์')), one('เวอร์ชันของแอป', VERSION, versionRow()))]],
    news: ['star', 'มีอะไรใหม่', news],
  };
  if (typeof first === 'string') tab = first; if (!parts[tab]) tab = 'write'; const pane = h('div', { class: 'pane' }), nav = h('nav', { 'aria-label': 'หมวดการตั้งค่า' }), live = h('div', { class: 'livehome', inert: true, 'aria-hidden': 'true' }), room = h('main', null, live, pane);
  const show = () => { live.hidden = tab !== 'look'; live.hidden ? live.replaceChildren() : Home.sample(live); }; // the library in small stays in sight while its look is changed
  const draw = () => { nav.replaceChildren(...Object.entries(parts).map(([k, [ic, t]]) => h('button', { type: 'button', class: 'nav', 'data-k': k, 'aria-current': k === tab ? 'true' : null, onclick: () => { tab = k; draw(); show(); room.scrollTop = 0; play(pane, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); } }, icon(ic, 22), h('span', null, t)))); pane.dataset.tab = tab; pane.replaceChildren(h('h3', { class: 'top' }, parts[tab][1]), ...parts[tab][2]()); nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); rowOfThemes(pane); };
  return sheet('prefs', 'ตั้งค่า', (d, close) => {
    Looks.dress(d); draw(); requestAnimationFrame(() => { show(); rowOfThemes(pane); }); d.redraw = () => { const y = room.scrollTop, at = document.activeElement, id = at?.name && `[name="${at.name}"]:checked`; draw(); show(); room.scrollTop = y; if (id && d.contains(document.activeElement) === false || id) pane.querySelector(id)?.focus({ preventScroll: true }); };
    d.addEventListener('change', e => { const { name, value, type, checked } = e.target; if (name === 'ai_ask') { saveSettings({ ai_ask: value }); return d.redraw(); } /* only the person sets that; no command does */ if (!name || !(name in SET)) return; const v = type === 'checkbox' ? checked ? 'on' : 'off' : value; go('update_settings', { [SET[name]]: v }).then(() => { if ((tab === 'look' || name === 'bar') && d.isConnected && type !== 'color') d.redraw(); }); });
    return [h('aside', null, h('header', null, btn('back', 'กลับ', close), h('h2', null, 'ตั้งค่า')), nav), room];
  });
}
const SET = Object.fromEntries(['language', 'finger', 'motion', 'scroll', 'bar', 'theme', 'covers', 'ai_side', 'style', 'background', 'corners', 'card_size', 'library_view', 'summary_look', 'summary_length', 'summary_stickers', 'summary_web'].map(k => [k, k])); // the controls that are settings, by the name of the command's field
// The look of the library and of this page: a style, and everything in it that can be changed.
const SWATCH = ['#2447f9', '#0f766e', '#2f7d32', '#c93a27', '#d9730d', '#c2185b', '#7b3fe4', '#33383f'];
function lookForm(one, wide, pickOne) {
  const now = Looks.now(), v = Looks.vars(now.style, now), shown = k => { const m = /light-dark\((#\w+),(#\w+)\)/.exec(v[k]); return m ? m[shade() === 'dark' ? 2 : 1] : v[k]; };
  const colour = (title, hint, field, key, now1) => h('div', { class: 'line' }, h('span', { class: 'what' }, title, hint && h('small', null, hint)), h('div', { class: 'cols' }, field === 'accent' ? SWATCH.map(c => h('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'สี ' + c, 'aria-pressed': String(now1 === c), onclick: () => apply({ [field]: c }) })) : '', h('button', { type: 'button', class: 'dot ' + (field === 'accent' ? 'pickc' : 'owncol'), style: `--c:${shown(key)}`, title: 'เลือกสีเอง', 'aria-label': 'เลือก' + title + 'เอง', 'data-colour': field, onclick: e => colorPanel(e.currentTarget, { kind: 'theme', title, value: shown(key), live: c => { clearTimeout(colour.t); colour.t = setTimeout(() => go('update_settings', { [field]: c }), 60); }, pick: c => apply({ [field]: c }) }) }), now1 ? h('button', { type: 'button', class: 'word', onclick: () => apply({ [field]: '' }) }, 'ค่าเดิม') : ''));
  const apply = a => { clearTimeout(colour.t); return go('update_settings', a).then(() => $('.sheet.prefs[open]')?.redraw()); };
  const back = h('button', { type: 'button', class: 'sec', disabled: !now.changed, onclick: () => apply({ style: now.style }) }, 'คืนค่าธีม');
  const mine = Shop.myThemes(), many = mine.length > 4;
  return [group('ธีม', h('div', { class: 'line tall' }, h('small', null, 'ใช้กับหน้าแรก หน้าตั้งค่า และหน้าโทเคน หน้ากระดาษที่เขียนไม่เปลี่ยน'), h('div', { class: many ? 'themes row1' : 'themes' }, radios('style', mine.map(t => [t.id, t.name]), now.style, id => Shop.styleTile(Looks.THEMES.find(t => t.id === id)))), h('div', { class: 'duo' }, many ? h('button', { type: 'button', class: 'sec', 'aria-haspopup': 'dialog', onclick: () => Shop.themes(Home.sample, shade(), () => { slid = null; $('.sheet.prefs[open]')?.redraw(); }) }, `ดูทั้งหมด (${mine.length})`) : '', toShop('themes', 'ธีมอื่นในร้านค้า')))),
    group(null, one('ภาษา', 'ภาษาของเมนูและปุ่ม สมุดของคุณไม่เปลี่ยน', pickOne('language', [['th', 'ไทย'], ['en', 'English']], Lang.chosen())), one('ความสว่าง', 'ทุกธีมมีทั้งแบบสว่างและมืด', pickOne('theme', [['auto', 'ตามเครื่อง'], ['light', 'สว่าง'], ['dark', 'มืด']]))),
    group('ปรับธีมนี้เอง', colour('สีหลัก', 'ปุ่มและสิ่งที่เลือกอยู่', 'accent', '--fill', now.accent), colour('สีแถบข้าง', 'แตะช่องสีเพื่อเลือก', 'side_color', '--shelf', now.side), colour('สีพื้นหลัง', 'แบบสว่างใช้สีที่อ่อนลง แบบมืดใช้สีที่เข้มลง', 'page_color', '--bg', now.page),
      wide('ลายพื้นหลัง', null, radios('background', Object.entries(Looks.PATTERNS), now.bg, (k, t) => h('span', { class: 'swatch' }, h('i', { 'data-bg': k }), t))),
      h('div', { class: 'line' }, h('span', { class: 'what' }, 'ฟอนต์'), h('button', { type: 'button', class: 'pickfont', id: 'ui-font', 'aria-haspopup': 'listbox', onclick: e => fontPicker(e.currentTarget, Fonts.keyOf(now.font), Fonts.GROUPS.slice(0, 3), k => apply({ ui_font: Fonts.label(k) })) }, h('span', null, now.font), icon('chev', 20))),
      wide('ความมนของมุม', null, radios('corners', Object.entries(Looks.CORNERS), now.round, (k, t) => h('span', { class: 'swatch' }, h('i', { class: 'corner ' + k }), t))), h('div', { class: 'line' }, h('span', { class: 'what' }, 'กลับไปเป็นแบบของธีม', h('small', null, now.changed ? 'ล้างสี ลาย ฟอนต์ และมุมที่ปรับไว้' : 'ยังไม่ได้ปรับอะไรจากธีม ' + now.name)), back)),
    group('หน้ารวมสมุด', one('แสดงเป็น', null, pickOne('library_view', [['grid', 'ปก'], ['list', 'รายการ']], now.view)), one('ขนาดปก', null, pickOne('card_size', Object.entries(Looks.CARDS), now.card)), wide('ปกสมุด', 'ใช้กับทุกเล่ม', pickOne('covers', [['page', 'หน้าแรกของไฟล์'], ['cover', 'ปกสี']], undefined, scene(Shot.coverShot)))),
    group('การเคลื่อนไหว', line('แอนิเมชัน', 'ปิดเองเมื่อเครื่องตั้งให้ลดการเคลื่อนไหว', h('input', { type: 'checkbox', role: 'switch', class: 'switch', name: 'motion', checked: S.settings.motion !== 'off' })))];
}
const usage = () => sheet('spend', 'โทเคนที่ใช้ไป', (d, close) => { Looks.dress(d); return [h('header', null, btn('back', 'กลับ', close), h('h2', null, 'โทเคนที่ใช้ไป')), h('main', null, AI.usagePage())]; });

// ---------- editor chrome ----------
const order = ['hand', 'pen', 'eraser', 'marker', 'lasso', 'shape', 'ask', 'text', 'tape', 'laser'];
function drawRail() {
  if (whenDone(drawRail)) return;
  // Sizes and colours are always there. A tool without its own shows those of the pen or marker used last, and tapping one takes that pen in hand.
  const T = E.T, now = T.tool, n = E.sizesOf(now) ? now : T.last, ink = now !== 'laser' && T[now].c ? now : T.last, W = E.sizesOf(n), big = E.WIDTHS[E.kindOf(n)][2], thick = w => Math.max(1.5, w <= big ? w / big * 8 : 8 + (w - big) / (E.ends(n)[1] - big) * 10), look = n === 'eraser' ? 'round' : '', mine = n === now;
  const was = ['.tools', '.quick', '.inks'].map(s => { const e = $('#rail ' + s); return e && [s, e.scrollLeft, e.scrollTop]; }), slid = $('#rail').scrollLeft;
  $('#rail').replaceChildren(h('div', { class: 'tools' }, order.map(n => n === 'pen' ? T.pen : n).map(n => btn(n, E.TOOLS[n], e => T.tool === n ? toggle(e, at => options(at, n)) : go('set_tool', { tool: n }), { 'aria-pressed': String(T.tool === n), 'data-t': n, 'data-p': 'tool-' + n })), btn('img', 'แทรกรูป', async () => { const [f] = await pick('image/*'); if (f) E.insertImage(f).catch(e => toast(e.message)); }), btn('sticker', 'สติกเกอร์', e => D.shelf(e.currentTarget, go), { 'data-t': 'sticker' })),
    h('div', { class: 'quick', style: '--n:5' }, now === 'text' || E.editing() ? textKeys() : W.l.map((w, i) => h('button', { type: 'button', class: 'wd ' + look, 'data-i': i, 'aria-label': 'ขนาด ' + w, title: mine && W.i === i ? 'แตะเพื่อปรับขนาด' : 'ขนาด ' + w, 'aria-pressed': String(mine && W.i === i), 'data-p': mine && W.i === i ? 'size' : null, onclick: e => mine && W.i === i ? toggle(e, at => sizePanel(at, n, i)) : (E.resize(n, i, w), mine || go('set_tool', { tool: n })) }, h('i', { style: `--w:${thick(w)}px` }))),
      h('div', { class: 'inks', onscroll: e => inkEdges(e.currentTarget) }, barColors(ink).map(c => dot(c, ink))), ink === 'tape' ? '' : btn('plus', 'เพิ่มสีบนแถบ', e => toggle(e, at => colors(at, ink, true)), { class: 'dot more', 'data-p': 'plus' })));
  for (const x of was) if (x) { const e = $('#rail ' + x[0]); e.scrollLeft = x[1]; e.scrollTop = x[2]; } $('#rail').scrollLeft = slid; const on = $('#rail .inks .dot[aria-pressed=true]'), key = now + on?.dataset.c; if (drawRail.was !== key) on?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); drawRail.was = key; inkEdges($('#rail .inks'));
}
// Four colours show at a time and the rest are scrolled to. A soft edge tells that there are more on that side.
function inkEdges(e) { const side = document.documentElement.dataset.bar !== 'top', at = side ? e.scrollTop : e.scrollLeft, more = side ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth; e.classList.toggle('ahead', at > 3); e.classList.toggle('behind', at < more - 3); }
// Text: its size, underline and bold, for the box being typed in and for the next ones.
const styled = o => { E.styleText(o); drawRail(); E.focusText(); };
function textKeys() {
  const t = E.textStyle(), k = (key, ic, name) => h('button', { type: 'button', class: 'ts', 'aria-label': name, title: name, 'aria-pressed': String(t[key]), onclick: () => styled({ [key]: !t[key] }) }, icon(ic, 21));
  return [h('button', { type: 'button', class: 'ts num', 'data-p': 'size', 'aria-label': `ขนาดตัวอักษร ${t.size}`, title: 'ขนาดตัวอักษร', onclick: e => toggle(e, textSize) }, String(Math.round(t.size))), k('u', 'under', 'ขีดเส้นใต้'), k('b', 'bold', 'ตัวหนา')];
}
function textSize(at) {
  const fit = v => Math.max(8, Math.min(200, Math.round(v))), box = h('input', { type: 'text', inputmode: 'numeric', id: 'text-size', 'aria-label': 'พิมพ์ขนาดตัวอักษร', autocomplete: 'off', onchange: e => { const v = parseFloat(e.target.value); v ? set(v) : show(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); closePop(); E.focusText(); } } }), bar = h('input', { type: 'range', min: 8, max: 120, step: 1, 'aria-label': 'ขนาดตัวอักษร', oninput: e => set(+e.target.value) });
  const quick = h('div', { class: 'seg sizes' }, [16, 20, 24, 28, 36, 48, 64, 96].map(v => h('button', { type: 'button', 'data-v': v, onclick: () => { set(v); closePop(); E.focusText(); } }, String(v)))), show = () => { const v = Math.round(E.textStyle().size); box.value = v; bar.value = v; quick.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === v))); }, set = v => { E.styleText({ size: fit(v) }); show(); const b = $('#rail .num'); if (b) b.textContent = String(fit(v)); };
  const step = d => set(E.textStyle().size + d); popover(at, h('div', { class: 'optsbox' }, h('b', null, 'ขนาดตัวอักษร'), h('div', { class: 'stepper' }, btn('minus', 'เล็กลง', () => step(-1)), box, btn('plus', 'ใหญ่ขึ้น', () => step(1))), bar, quick)); show();
}
// Choosing a font by typing its name or looking through the list. A name is drawn in its own font, which is fetched when the row comes into view.
function fontPicker(at, now = E.textStyle().font, groups = Fonts.GROUPS, choose = k => styled({ font: k })) {
  const find = h('input', { type: 'search', id: 'find-font', placeholder: 'พิมพ์ชื่อฟอนต์', 'aria-label': 'ค้นหาฟอนต์', autocomplete: 'off' }), list = h('div', { class: 'fonts', role: 'listbox', 'aria-label': 'ฟอนต์' });
  const seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); e.target.style.fontFamily = Fonts.css(e.target.dataset.f); } }), { root: list, rootMargin: '120px' });
  const row = f => { const k = Fonts.keyOf(f), b = h('button', { type: 'button', role: 'option', 'data-f': k, 'aria-selected': String(k === now), onclick: () => { closePop(); choose(k); } }, f); seen.observe(b); return b; };
  const draw = () => { const q = find.value.trim().toLowerCase(), l = groups.map(([g, x]) => [g, x.filter(f => !q || f.toLowerCase().includes(q) || g.toLowerCase().includes(q))]).filter(x => x[1].length); list.replaceChildren(...(l.length ? l.flatMap(([g, x]) => [h('h4', null, g), ...x.map(row)]) : [h('small', null, 'ไม่มีฟอนต์ชื่อนี้')])); list.scrollTop = 0; };
  find.oninput = draw; find.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector('button')?.click(); } }; draw(); popover(at, h('div', { class: 'optsbox fontbox' }, h('b', null, 'ฟอนต์'), find, list)); const on = list.querySelector('[aria-selected=true]'); if (on) list.scrollTop = on.offsetTop - list.offsetTop - 90;
}
// Tapping the same button again closes what it opened.
const toggle = (e, open) => { const at = e.currentTarget, same = popKey() === at.dataset.p; closePop(); if (!same) open(at); };
// The three sizes on the bar belong to the bar. Tapping the one in use changes it.
function sizePanel(at, n, i) {
  const [min, max] = E.ends(n), pen = E.kindOf(n) === 'pen', k = Math.min(1, 88 / max), dark = E.curPage()?.paper.color === 'dark', say = h('output', null, String(E.T[n].w)), now = h('i', { class: n, style: `--w:${E.T[n].w * k}px${E.T[n].c ? ';color:' + E.T[n].c : ''}` }); // the largest size just fits, so the sample grows all the way
  popover(at, h('div', { class: 'optsbox' }, h('b', null, pen ? 'ขนาดปากกา' : 'ขนาด' + E.TOOLS[n]), h('div', { class: 'sample' + (dark ? ' dark' : ''), style: `height:${Math.max(48, max * k + 14)}px` }, now), h('label', { class: 'slide' }, h('input', { type: 'range', id: 'tool-width', 'aria-label': 'ขนาด', min, max, step: .5, value: E.T[n].w, oninput: e => { const w = +e.target.value; say.textContent = w; now.style.setProperty('--w', w * k + 'px'); E.resize(n, i, w); } }), say), pen ? h('small', null, 'ปากกาทุกแบบใช้ขนาดและสีเดียวกัน') : null));
}
const paint = n => ['marker', 'tape'].includes(n) ? n : 'pen', colorNow = n => (n === 'text' ? E.textStyle().c : E.T[n].c).toLowerCase(), takeColor = (n, c) => n === 'text' && E.T.tool === n ? styled({ c }) : go('set_tool', { tool: n, color: c });
const barColors = n => { const l = E.colorsOf(paint(n)), c = colorNow(n); return l.includes(c) ? l : [...l, c]; }; // the colours of the bar keep their places whichever tool is in hand
function colors(at, n, add) { // choosing in the panel changes the colour in use and its place on the bar
  const kind = paint(n), key = 'colors_' + kind; let old = add ? null : colorNow(n);
  if (add && E.colorsOf(kind).length >= 12) return toast('แถบสีเต็มแล้ว เอาสีที่ไม่ใช้ออกก่อน');
  colorPanel(at, { kind, title: kind === 'pen' ? 'สีของ' + (E.kindOf(n) === 'pen' ? 'ปากกา' : E.TOOLS[n]) : 'สี' + E.TOOLS[n], value: old,
    pick: c => { const l = E.colorsOf(kind); if (!l.includes(c) && (!old || l.includes(old))) saveSettings({ [key]: old ? l.map(x => x === old ? c : x) : [...l, c] }); old = c; takeColor(n, c); },
    drop: !add && E.colorsOf(kind).includes(old) && E.colorsOf(kind).length > 1 ? () => { const l = E.colorsOf(kind).filter(x => x !== old); closePop(); saveSettings({ [key]: l }); takeColor(n, l[0]); } : null });
}
const dot = (c, n) => { const on = E.T.tool === n && colorNow(n) === c; return h('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'data-c': c, 'data-n': n, 'aria-label': 'สี ' + c, 'aria-pressed': String(on), 'data-p': on ? 'color' : null, onclick: e => !on ? takeColor(n, c) : n !== 'tape' && toggle(e, at => colors(at, n)) }); };
// Holding a colour of the bar and dragging it changes the order. A mouse drags at once.
function sortColors() {
  const rail = $('#rail'), all = () => [...rail.querySelectorAll('.quick .dot[data-c]')], side = () => document.documentElement.dataset.bar !== 'top';
  const edge = (x, y) => { // held at an end of the four, the others come by
    const e = rail.querySelector('.inks'), r = e.getBoundingClientRect(), v = side(), at = v ? y - r.top : x - r.left, size = v ? r.height : r.width, k = v ? 'scrollTop' : 'scrollLeft', was = e[k]; if (at < -60 || at > size + 60) return false;
    e[k] += at < 14 ? -3 : at > size - 14 ? 3 : 0; return e[k] !== was;
  };
  sortable(rail, { edge, item: '.quick .dot[data-c]', clear: () => all().forEach(x => x.classList.remove('before', 'after')),
    over: (el, x, y) => {
      const r = rail.getBoundingClientRect(); if (x < r.left - 40 || x > r.right + 40 || y < r.top - 60 || y > r.bottom + 60) return null; // let go far away: nothing changes
      const p = beside(all(), x, y, side()); if (!p || p.el === el) return null; p.el.classList.add(p.after ? 'after' : 'before'); return { c: p.el.dataset.c, after: p.after };
    },
    drop: (el, p) => {
      const c = el.dataset.c, n = el.dataset.n, kind = paint(n), own = E.colorsOf(kind); if (!own.includes(c) && own.length >= 12) return toast('แถบสีเต็มแล้ว เอาสีที่ไม่ใช้ออกก่อน');
      const l = barColors(n).filter(x => x !== c); l.splice(l.indexOf(p.c) + (p.after ? 1 : 0), 0, c); closePop(); saveSettings({ ['colors_' + kind]: l.filter(x => x === c || own.includes(x)) });
    } });
}
// The pens share one button on the bar. Tapping it again shows them, each with a line in its own ink and colour.
function pens(at, now) {
  popover(at, h('div', { class: 'optsbox pens' }, h('b', null, 'เครื่องมือเขียน'), E.PENS.map(n => h('button', { type: 'button', 'aria-pressed': String(n === now), onclick: () => { closePop(); go('set_tool', { tool: n }); } }, icon(n, 26), h('span', null, E.TOOLS[n]), penLine(n)))));
}
function penLine(n) {
  const cv = h('canvas', { width: 180, height: 56, 'aria-hidden': 'true' }), c = cv.getContext('2d'), p = []; for (let i = 0; i <= 40; i++) p.push(5 + i * 2, 14 - Math.sin(i / 40 * Math.PI * 2) * 7, .25 + .6 * Math.sin(i / 40 * Math.PI));
  c.scale(2, 2); c.fillStyle = E.T[n].c; K.fillStroke(c, { t: 'stroke', ink: 2, pen: n, c: E.T[n].c, w: 4 / K.widen(n), p }); return cv;
}
const straightRow = () => line('เส้นตรงเสมอ', 'ลากตามมือได้เลย พอยกปากกาจะเป็นเส้นตรง ความสูงยึดตามช่วงที่เริ่มลาก', h('input', { type: 'checkbox', role: 'switch', class: 'switch', id: 'marker-straight', checked: !!E.T.marker.straight, onchange: e => E.tune('marker', { straight: e.target.checked }) }));
function options(at, n) {
  const t = E.T[n], set = (k, v) => { E.setTool(n, { [k]: v }); closePop(); options($(`#rail [data-t=${n}]`), n); }, seg = (k, l) => h('div', { class: 'seg' }, l.map(([v, x]) => h('button', { type: 'button', 'aria-pressed': String(t[k] === v), onclick: () => set(k, v) }, x)));
  const pics = (l, on, f) => h('div', { class: 'seg pics' }, l.map(([v, x, ic]) => h('button', { type: 'button', title: x, 'aria-label': x, 'aria-pressed': String(on(v)), onclick: () => f(v) }, icon(ic || v, 28))));
  if (['hand', 'lasso', 'laser', 'tape'].includes(n)) return; if (n === 'marker') return popover(at, h('div', { class: 'optsbox' }, h('b', null, E.TOOLS[n]), straightRow())); if (E.kindOf(n) === 'pen') return pens(at, n); if (n === 'text') return fontPicker(at);
  if (n === 'ask') return popover(at, h('div', { class: 'optsbox' }, h('b', null, 'วงถาม AI'), seg('auto', [[false, 'แนบรูป รอพิมพ์แล้วกดส่ง'], [true, 'วงแล้วส่งเลย']]), h('small', null, 'วงรอบโจทย์หรือรูป ส่วนที่วงจะไปเป็นรูปแนบในช่องข้อความของ AI และไม่มีเส้นติดบนหน้า')));
  popover(at, h('div', { class: 'optsbox' }, h('b', null, E.TOOLS[n]),
    n === 'shape' ? [pics([['rect', 'สี่เหลี่ยม'], ['ellipse', 'วงรี'], ['triangle', 'สามเหลี่ยม'], ['line', 'เส้น'], ['arrow', 'ลูกศร']], v => t.k === v, v => set('k', v)), h('div', { class: 'pair' }, pics([[false, 'เส้นทึบ', 'solid'], [true, 'เส้นประ', 'dashed']], v => !!t.dash === v, v => set('dash', v)), pics([[null, 'ไม่เติมสี', 'hollow'], [t.c + '33', 'เติมสี', 'filled']], v => !!t.fill === !!v, v => set('fill', v))), h('small', null, 'เคล็ดลับ: วาดด้วยปากกาแล้วค้างไว้ เส้นจะกลายเป็นรูปทรง')] : null,
    n === 'eraser' ? seg('mode', [['stroke', 'ลบทั้งเส้น'], ['part', 'ลบเฉพาะที่ถู']]) : null));
}
function drawTop() {
  const n = S.notebooks.get(app.nb); if (!n) return library(); drawTabs(); const at = `${app.page + 1} / ${n.pages.length}`, pos = $('#pos'); if (pos.textContent !== at) pos.textContent = at; $('#prev').disabled = !app.page; $('#next').disabled = app.page >= n.pages.length - 1; $('#undo').disabled = !canUndo(); $('#redo').disabled = !canRedo(); $('#mark').setAttribute('aria-pressed', String(!!E.curPage()?.mark));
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
function moreMenu(at) {
  menu(at, [['fit', 'เห็นทั้งหน้า', () => go('set_zoom', { fit: 'page' })], ['fit', 'พอดีความกว้าง', () => go('set_zoom', { fit: 'width' })], ['all', 'เปลี่ยนกระดาษหน้านี้', () => popover($('#more'), h('div', { class: 'optsbox adds' }, h('b', null, 'กระดาษของหน้านี้'), papers({ plain: true, like: E.curPage(), value: E.curPage().bg ? '' : E.curPage().paper.kind, color: E.curPage().paper.color, done: (a, stay) => { if (!stay) closePop(); go('update_page', a.paper ? a : { paper_color: a.paper_color }); } })))], E.hasClip() && ['paste', 'วาง', () => E.paste()], ['share', 'ส่งออกทั้งเล่มเป็น PDF', () => go('export', { format: 'pdf' })], ['img', 'ส่งออกหน้านี้เป็นรูป', () => go('export', { format: 'png' })], ['down', 'ไฟล์สำรองของเล่มนี้', () => go('export', { format: 'backup' })], ['gear', 'ตั้งค่า', () => prefs()], ['trash', 'ลบทุกอย่างบนหน้านี้', () => go('delete_items', { kind: 'all' }), true]]);
}
function drawAll() { document.body.dataset.view = app.view; dress(); if (app.view === 'library') Home.draw(); else { drawTop(); drawRail(); Pages.draw(); } }
function dress() { app.view === 'library' ? Looks.dress(document.body) : Looks.undress(document.body); for (const el of document.querySelectorAll('#claude,#top .ask-claude')) { if (app.view === 'editor') Looks.paint(el); else el.removeAttribute('style'); } /* the AI wears the theme beside a notebook too */ document.querySelectorAll('.sheet').forEach(d => Looks.dress(d)); $('meta[name=theme-color]').content = getComputedStyle($(app.view === 'library' ? '#side' : '#top')).backgroundColor; }
function look() { const s = S.settings, r = document.documentElement; if (s.theme === 'auto') { if (r.dataset.own) { delete r.dataset.theme; delete r.dataset.own; } } else { r.dataset.theme = s.theme; r.dataset.own = 1; } r.dataset.bar = s.bar; r.dataset.ai = s.ai_side; r.dataset.scroll = s.scroll; r.dataset.motion = s.motion; r.style.setProperty('--aiw', s.ai_width + 'px'); dress(); requestAnimationFrame(() => E.setDesk(getComputedStyle($('#desk')).backgroundColor)); }

async function start() {
  Home.wire(); Pages.mount($('#pages')); for (const ev of ['pointerdown', 'mousedown']) $('#rail').addEventListener(ev, e => { if (E.editing() && e.target.closest('.quick,[data-t=text]')) e.preventDefault(); }); // the box being typed in keeps the keyboard
  const act = { back: () => library(), 'tab-add': () => library(), search: e => findIn(e.currentTarget), undo: () => go('undo'), redo: () => go('redo'), add: e => Pages.addMenu(e.currentTarget), mark: () => go('update_page', { bookmark: !E.curPage().mark }), more: e => moreMenu(e.currentTarget), list: () => Pages.toggle(), prev: () => go('go_to_page', { page: Math.max(1, app.page) }), next: () => go('go_to_page', { page: app.page + 2 }) };
  sortColors(); for (const k in act) $('#' + k).onclick = act[k]; for (const b of document.querySelectorAll('.ask-claude')) b.onclick = () => AI.toggle();
  try { const was = localStorage.cn_seen; localStorage.cn_seen = VERSION; if (was !== VERSION && (was || localStorage.cn_tools)) setTimeout(() => toast(`อัปเดตเป็นเวอร์ชัน ${VERSION} แล้ว ดู "มีอะไรใหม่" ได้ในตั้งค่า`), 1500); } catch { }
  ext.version = VERSION; ext.update = async () => { if (swap) return true; if (!seek) throw new Error('Updates cannot be checked here'); return !!await seek(); };
  ext.panel = (panel, t, open) => { if (panel === 'pages') Pages.toggle(open); else if (panel === 'chat') { if (app.view !== 'editor') throw new Error('The chat panel is only beside an open notebook'); AI.toggle(open); } else if (document.querySelector('dialog[open]')) return; else if (panel === 'store') Shop.open(t); else if (panel === 'usage' && !AI.hosted) usage(); else prefs({ account: 'me', ai: 'ai', writing: 'write', look: 'look', data: 'data', news: 'news' }[t] || 'write'); };
  Rows.start(); await Lang.start(); E.mount($('#desk')); AI.mount($('#claude')); look();
  const early = () => { const id = app.view === 'library' && [...app.tabs].reverse().find(i => S.notebooks.has(i)); if (id) ensure(id).catch(() => {}); try { if (localStorage.cn_pdf) warmPdf(); } catch { /* no storage */ } }; // what is likely to be opened next is made ready while the library is being looked at
  let came = null; try { came = await boot(); } catch (e) { console.error(e); $('#loading').replaceChildren(h('p', null, 'เปิดข้อมูลสมุดไม่ได้ ตรวจอินเทอร์เน็ตแล้วโหลดหน้าใหม่'), h('button', { type: 'button', class: 'pri', onclick: () => location.reload() }, 'โหลดใหม่')); return; }
  $('#loading').remove(); loadTabs(); Places.start(); look(); drawAll(); AI.adopt(); startDrive(); AI.restore(); setTimeout(early, 600); setTimeout(() => Stay.start(id => go('open_notebook', { notebook_id: id })), 0); Covers.start(Sync.account()?.id).catch(e => console.warn('covers', e)).then(() => app.view === 'library' && Home.draw());
  on('change', ({ kind, id }) => { if (kind === 'notebooks' && !S.notebooks.has(id)) Covers.drop(id); else if (kind === 'pages') { const nb = S.pages.get(id)?.nb; if (nb && S.notebooks.get(nb)?.pages[0] === id) Covers.stale(nb); } });
  guard(came === 'new' ? '' : came, () => { if (came && came !== 'new') toast(came); if (Sync.account()) offerMove(); });
  on('image', Pages.gotImage);
  let lookKey = null, q = 0; const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; if (app.view === 'library') Home.draw(); else { drawTop(); Pages.draw(); } }); };
  on('nav', () => { closePop(); drawAll(); }); on('change', soon); on('change', ({ kind }) => { if (kind === 'notebooks' && app.view === 'editor' && !S.notebooks.has(app.nb)) library(); }); on('history', () => app.view === 'editor' && drawTop()); on('tool', () => app.view === 'editor' && drawRail()); on('settings', () => { const h = S.settings.home || {}, k = [S.settings.theme, h.theme, h.bg, h.font, h.round].join(); if (k === lookKey || lookKey == null) look(); else fade(look); lookKey = k; }); let shelf = ''; on('settings', () => { const k = JSON.stringify([S.settings.covers, S.settings.sort, S.settings.home]); if (k !== shelf && app.view === 'library') Home.draw(); shelf = k; }); on('recolor', at => { const s = E.selected(), kind = s.every(i => i.pen === 'marker') ? 'marker' : 'pen'; colorPanel(at, { kind, title: 'สีของที่เลือก', value: s.find(i => i.c)?.c || null, pick: E.recolor }); }); on('settings', () => app.view === 'editor' && drawRail()); on('prefs', k => { if (!$('.prefs[open]')) prefs(k); }); on('usagepage', () => { if (!$('.spend[open]')) usage(); }); on('keep', () => D.keep(go)); on('saving', () => { $('#warn').hidden = saving.state !== 'error'; });
  let pg = -1, bye = 0; const pos = $('#where'), say = () => { pos.classList.add('on'); clearTimeout(bye); bye = setTimeout(() => pos.classList.remove('on'), 1500); }; pos.addEventListener('pointerdown', say); // the page number shows for a moment when the page changes
  on('view', () => { drawTop(); if (pg !== app.page) { pg = app.page; Pages.current(); say(); } });
  on('pen', () => S.settings.finger === 'auto' && toast('พบ Apple Pencil แล้ว จากนี้นิ้วใช้เลื่อนหน้า'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look); document.fonts?.addEventListener?.('loadingdone', Pages.fontsChanged);
  const l = $('#webfonts'), here = !l || l.media !== 'print' ? Promise.resolve() : new Promise(ok => l.addEventListener('load', () => setTimeout(ok, 50), { once: true }));
  here.then(() => ['26px Anuphan', '700 26px Anuphan', '24px Mali', '700 24px Mali', '24px "Noto Serif Thai"'].forEach(f => document.fonts.load(f, 'กa').catch(() => 0)));
}
addEventListener('keydown', e => {
  if (app.view !== 'editor' || e.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return; const m = e.metaKey || e.ctrlKey, typed = e.key.toLowerCase(), k = !/^[a-z]$/.test(typed) && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : typed; // by its place when the keyboard is set to Thai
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
    let found = null; try { found = await seek(); } catch { } b.disabled = false; b.textContent = swap ? 'เปิดเวอร์ชันใหม่' : 'เช็กเวอร์ชันใหม่'; if (!swap) toast(found === null ? 'เช็กไม่ได้ ลองใหม่เมื่อมีอินเทอร์เน็ต' : found ? 'กำลังโหลดเวอร์ชันใหม่ ลองกดอีกครั้ง' : 'เป็นเวอร์ชันล่าสุดแล้ว');
  } }, swap ? 'เปิดเวอร์ชันใหม่' : 'เช็กเวอร์ชันใหม่'); return b;
}
// Only after start(): a reload while a sign-in is being finished would lose it. (#sw turns this on for tests on localhost.)
start().finally(() => { if (!window.claude?.use && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hash === '#sw')) installed(); });
// Opens fast from a stored copy, and moves to a new version by itself: at once in the library just after opening, otherwise when the person taps the note.
async function installed() {
  let had = !!navigator.serviceWorker.controller; const t0 = performance.now();
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!had) { had = true; return; } if (swap) return; swap = async () => { await flush(); location.reload(); }; if (closed()) return swap();
    if (performance.now() - t0 < 10000 && app.view === 'library' && !document.querySelector('dialog[open]') && $('#claude').hidden) return swap();
    document.body.append(h('button', { type: 'button', id: 'newver', onclick: swap }, 'มีเวอร์ชันใหม่ แตะเพื่อเปิด'));
  });
  try { const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); let last = Date.now();
    // true: a new version was found, and it has had time to get ready
    seek = async () => { last = Date.now(); await r.update(); const w = r.installing || r.waiting; if (!w) return !!swap; for (let i = 0; i < 100 && !swap; i++) await new Promise(q => setTimeout(q, 200)); return true; };
    const check = gap => { if (!document.hidden && !swap && Date.now() - last > gap) seek().catch(() => {}); }; // on coming back to the app, and now and then while it stays open
    document.addEventListener('visibilitychange', () => check(60000)); addEventListener('focus', () => check(60000)); setInterval(() => check(300000), 60000);
  } catch (e) { console.warn(e); }
}
