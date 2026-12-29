// What the AI may do on its own and what the person is asked about first, how things were before a change, and how much one order may do.
// commands.js asks need() before every command of the AI, so this holds whatever the AI was told or read on a page.
import { S, on, uid, saveSettings, ensure, madeIn } from './store.js';
import * as E from './editor.js';
import * as Looks from './looks.js';
import * as Fonts from './fonts.js';
import * as Sync from './sync.js';
import { presets } from './colors.js';
import * as Goods from './goods.js';
import { LOOKS } from './design.js';

export const MODES = { all: 'ถามทุกครั้ง', key: 'เรื่องสำคัญ', none: 'ไม่ต้องถาม' };
export const mode = () => S.settings.ai_ask in MODES ? S.settings.ai_ask : 'key';

// ---------- which commands need a yes ----------
export const LOOK = new Set(['update_settings', 'set_tool', 'set_colors']); // these are gathered on one card at the end of the answer
const FREE = new Set(['get_state', 'get_settings', 'list_library', 'search', 'list_pages', 'read_page', 'read_pages', 'view_page', 'count_things', 'get_usage', 'check_update', 'list_fonts', 'list_elements', 'open_notebook', 'close_tab', 'show_library', 'go_to_page', 'select_items', 'set_zoom', 'show_panel', 'undo', 'redo', 'put_back', 'send_drawing', 'create_picture', 'find_pictures', 'show_pictures', 'export', 'import_files', 'sync_now', 'save_to_drive']); // reading and showing, and what has a window of its own
const MANY = { books: 5, pages: 20 }; // from here on it is asked about even when the person wants no questions
// Null: go on. 'look': show it on the card at the end. 'ask': wait for the person. group: the order it belongs to, whose own work the AI may mend.
export function need(name, a, group) {
  const m = mode(); if (LOOK.has(name)) return m === 'none' || name === 'set_tool' && !Object.keys(a).some(k => k !== 'tool' && k !== 'pick') ? null : 'look';
  let mine; const own = l => l.length > 0 && l.every(id => (mine ||= madeIn(group)).has(id)), books = a.notebook_ids || [a.notebook_id]; let key = false, grave = false; // grave: whatever the setting is
  switch (name) {
    case 'delete_forever': grave = true; break;
    case 'chats': grave = a.do === 'delete'; break;
    case 'set_ai': key = true; grave = a.ask_before_pictures === false; break;
    case 'trash_notebook': key = !a.restore && !own(books); grave = key && books.length >= MANY.books; break;
    case 'delete_folder': key = !!a.contents || !own([a.folder_id]); grave = !!a.contents && within(a.folder_id).length >= MANY.books; break;
    case 'delete_pages': key = !own(a.page_ids); grave = key && a.page_ids.length >= MANY.pages; break;
    case 'delete_items': key = !own(a.kind ? (S.pages.get(a.page_id)?.items || [{}]).filter(i => a.kind === 'all' || i.t === 'stroke').map(i => i.id) : a.ids || []); break;
    case 'delete_element': key = true; break;
    case 'change_items': key = a.do === 'delete' || a.do === 'change' && (a.where === 'notebook' || a.where === 'everywhere' || a.page_ids?.length > 3); grave = a.do === 'delete' && a.where === 'everywhere'; break;
    case 'replace_text': key = true; break;
    case 'update_items': { const p = S.pages.get(a.page_id); key = a.updates.some(u => { const i = u.text != null && p?.items.find(i => i.id === u.id); return i && i.by !== 'ai' && i.text?.trim(); }); break; } // the person's own words
    case 'update_many': key = a.changes.length > 3; break;
    case 'add_pages': key = a.count > 30; break;
    case 'create_notebook': key = a.pages > 30; break;
    case 'undo': key = a.times > 5; break;
  }
  return grave || m !== 'none' && key || m === 'all' && !FREE.has(name) && !(name === 'chats' && ['list', 'search', 'read'].includes(a.do)) && !(name === 'store' && a.do === 'list') ? 'ask' : null;
}
const within = id => { const all = new Set([id]); for (let n = 0; n !== all.size;) { n = all.size; for (const x of S.folders.values()) if (all.has(x.parent)) all.add(x.id); } return [...S.notebooks.values()].filter(n => all.has(n.folder) && !n.trashed); };

// ---------- how much one order may do ----------
const TIMES = { sync_now: 3, save_to_drive: 3, check_update: 3, create_picture: 5, find_pictures: 6, export: 10, import_files: 3, chats: 30 }, MOST = { pages: 300, books: 40 };
export function limit(name, a, at) {
  const u = at.used ||= { pages: 0, books: 0 }, no = what => { throw new Error(`Limit for one order reached (${what}). Stop here, and tell the person what is done and what is left`); };
  if ((u[name] = (u[name] || 0) + 1) > (TIMES[name] || 400)) no(name); if (JSON.stringify(a).length > 1.5e6) throw new Error('That is too much for one command');
  const pages = { add_pages: a.count || 1, create_notebook: a.pages || 1, make_pages: 1, duplicate_page: a.page_ids?.length || 1, copy_pages: a.page_ids?.length || 1 }[name] || 0, books = name === 'create_notebook' || name === 'duplicate_notebook' || a.new_notebook ? 1 : 0;
  if (u.pages + pages > MOST.pages) no(`${MOST.pages} new pages`); if (u.books + books > MOST.books) no(`${MOST.books} new notebooks`); u.pages += pages; u.books += books;
}

// ---------- changes of settings, tools and colours, and how it was before ----------
// A draft holds such a change until it is made: { settings, tools: { name: options }, pick }. The log keeps what every change replaced, on this device.
export const draft = () => ({ settings: {}, tools: {}, sizes: {}, pick: null }), copy = d => d ? { settings: { ...d.settings }, tools: { ...d.tools }, sizes: { ...d.sizes }, pick: d.pick } : draft();
const shared = d => Object.assign({}, ...E.PENS.map(p => d?.tools[p]).filter(Boolean).map(({ c, w }) => ({ ...(c && { c }), ...(w && { w }) }))); // the three pens have one colour and one size
export const toolOf = (n, d) => ({ ...E.T[n], ...d?.tools[n], ...(E.PENS.includes(n) && shared(d)) }), settingOf = (k, d) => d && k in d.settings ? d.settings[k] : S.settings[k];
const LOG = 'cn_before', KEPT = /^(home|theme|colors_|presets_|bar$|scroll$|finger$|covers$|sort$|motion$|ai_side$)/, PENS = E.PENS; let hold = false;
const load = () => { try { const o = JSON.parse(localStorage[LOG] || 'null'); return o && o.who === (Sync.account()?.id || '') && Array.isArray(o.log) ? o.log : []; } catch { return []; } };
const store = log => { try { localStorage[LOG] = JSON.stringify({ who: Sync.account()?.id || '', log: log.slice(-40) }); } catch { /* storage is blocked or full */ } };
const some = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k] ?? null])), toolNow = ns => structuredClone(some(E.T, ns));
export function apply(d, { ai = false, id = uid('lk'), label = 'ตั้งค่า' } = {}) {
  const names = Object.keys(d.tools), ks = Object.keys(d.settings), three = Object.keys(d.sizes), wide = three.length > 0 || names.some(n => d.tools[n].w), touched = [...new Set([...names, ...(three.includes('pen') || names.some(n => PENS.includes(n) && (d.tools[n].w || d.tools[n].c)) ? PENS : []), ...three.filter(k => k !== 'pen')])];
  const was = { settings: some(S.settings, ks), tools: toolNow(touched), ...(wide && { sizes: structuredClone(E.T.sizes) }), ...(d.pick && { pick: E.T.tool }) };
  hold = ai; try { for (const k of three) E.putSizes(k, d.sizes[k]); for (const n of names) if (n !== d.pick) E.tune(n, d.tools[n]); if (d.pick) E.setTool(d.pick, d.tools[d.pick]); if (ks.length) saveSettings(d.settings); } finally { hold = false; }
  if (!ai || !ks.length && !three.length && names.every(n => !Object.keys(d.tools[n]).length)) return null; // the person's own changes are noted below; which pen is in hand is not worth it
  const now = { settings: some(S.settings, ks), tools: toolNow(touched), ...(wide && { sizes: structuredClone(E.T.sizes) }), ...(d.pick && { pick: d.pick }) };
  const log = load(), old = log.at(-1)?.id === id && log.at(-1); // several changes of one order are one entry
  if (old) { old.was = { ...old.was, ...was, settings: { ...was.settings, ...old.was.settings }, tools: { ...was.tools, ...old.was.tools }, sizes: old.was.sizes || was.sizes, pick: old.was.pick || was.pick }; old.now = { ...old.now, ...now, settings: { ...old.now.settings, ...now.settings }, tools: { ...old.now.tools, ...now.tools } }; } else log.push({ id, at: Date.now(), ai, label, was, now });
  store(log); return id;
}
// What the person changes themself, in the settings or on the colour panel. A finger moving over the colour wheel is one change.
on('setting', ({ before, patch }) => {
  const ks = Object.keys(patch).filter(k => KEPT.test(k) && !Sync.same(before[k] ?? null, patch[k] ?? null)); if (hold || !ks.length) return; const log = load(), l = log.at(-1), now = some(patch, ks);
  if (l && !l.ai && Date.now() - l.at < 60000 && Sync.same(Object.keys(l.now.settings).sort(), [...ks].sort())) { l.now.settings = now; l.at = Date.now(); } else log.push({ id: uid('lk'), at: Date.now(), ai: false, label: 'ผู้ใช้ปรับเอง', was: { settings: some(before, ks), tools: {} }, now: { settings: now, tools: {} } }); store(log);
});
const SCOPES = { colors: k => /^(colors|presets)_/.test(k), style: k => k === 'home' || k === 'theme', settings: k => !/^(colors|presets)_/.test(k) && k !== 'home' };
// Puts back what entry e replaced. force: also what was changed again since.
function restore(e, { force, only } = {}) {
  const same = (a, b) => Sync.same(a ?? null, b ?? null), set = {}, tools = {}; let n = 0;
  for (const [k, v] of Object.entries(e.was.settings)) if (!(only && !(SCOPES[only]?.(k))) && (force || same(S.settings[k], e.now.settings[k])) && !same(S.settings[k], v)) { set[k] = v; n++; }
  if (!only || only === 'tools' || only === 'colors') for (const [t, was] of Object.entries(e.was.tools)) { const cur = E.T[t], out = { ...cur }, now = e.now.tools[t] || {}; for (const f of new Set([...Object.keys(was), ...Object.keys(now)])) if ((only !== 'colors' || f === 'c' || f === 'fill') && (force || same(cur[f], now[f])) && !same(cur[f], was[f])) { out[f] = was[f] ?? null; n++; } if (!same(out, cur)) tools[t] = out; }
  const all = !only || only === 'tools', sizes = all && e.was.sizes && (force || same(E.T.sizes, e.now.sizes)) && !same(E.T.sizes, e.was.sizes) ? e.was.sizes : null, pick = all && e.was.pick && E.T.tool === e.now.pick ? e.was.pick : null;
  hold = true; try { if (Object.keys(tools).length || sizes || pick) E.putTools({ tools, sizes, pick }); if (Object.keys(set).length) saveSettings(set); } finally { hold = false; } return n + (sizes ? 1 : 0);
}
export const canRevert = id => load().some(e => e.id === id && !e.back);
export function revert(id) { const log = load(), e = log.find(e => e.id === id && !e.back); if (!e) return 0; const n = restore(e); e.back = true; store(log); return n; } // the button beside it in the chat
export const history = () => load().filter(e => !e.back).slice(-6).reverse().map(e => ({ id: e.id, at: new Date(e.at).toISOString().slice(0, 16), by: e.again ? 'you, with put_back' : e.ai ? 'you' : 'the person', changed: Object.keys(e.now.settings).concat(Object.keys(e.now.tools)) }));
// For the command: the last change of the AI (or several, or a certain one) is taken back to what was really there, not to what the app came with.
export function putBack({ id, times = 1, only } = {}) {
  const log = load(), open = log.filter(e => !e.back), l = id ? open.filter(e => e.id === id) : (open.some(e => e.ai && !e.again) ? open.filter(e => e.ai && !e.again) : open.filter(e => !e.again)).slice(-times).reverse(); if (!l.length) throw new Error('Nothing is remembered from before' + (id ? ' under that id; see get_settings' : ''));
  const ks = [...new Set(l.flatMap(e => Object.keys(e.was.settings)))], ts = [...new Set(l.flatMap(e => Object.keys(e.was.tools)))], was = { settings: some(S.settings, ks), tools: toolNow(ts), sizes: structuredClone(E.T.sizes) };
  let n = 0; for (const e of l) { n += restore(e, { force: true, only }); if (!only) e.back = true; } if (n) log.push({ id: uid('lk'), at: Date.now(), ai: true, again: true, label: 'คืนค่าเดิม', was, now: { settings: some(S.settings, ks), tools: toolNow(ts), sizes: structuredClone(E.T.sizes) } }); store(log);
  return { put_back: n, settings: some(S.settings, ks), tools: Object.fromEntries(ts.map(t => [t, { color: E.T[t].c, width: E.T[t].w }])) };
}

// ---------- in words, for the card ----------
const cut = (s, n = 90) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }, names = (l, f, n = 6) => l.slice(0, n).map(f).join(', ') + (l.length > n ? ` และอีก ${l.length - n}` : '');
const bookOf = id => [...S.notebooks.values()].find(n => n.pages.includes(id)), book = id => `“${cut(S.notebooks.get(id)?.name || 'สมุด', 50)}”`;
export const pagesIn = ids => { const by = new Map(); for (const i of ids) { const n = bookOf(i); if (n) by.set(n, [...by.get(n) || [], n.pages.indexOf(i) + 1]); } return [...by].map(([n, l]) => `หน้า ${names(l.sort((a, b) => a - b), String, 12)} ของ “${cut(n.name, 50)}”`).join(' และ ') || 'หน้า'; };
const SHOW = { th: 'ไทย', en: 'English', light: 'สว่าง', dark: 'มืด', auto: 'อัตโนมัติ', draw: 'เขียน', scroll: 'เลื่อนหน้า', top: 'บน', left: 'ซ้าย', right: 'ขวา', center: 'กลาง', vertical: 'ขึ้นลง', horizontal: 'ซ้ายขวา', on: 'เปิด', off: 'ปิด', true: 'เปิด', false: 'ปิด', updated: 'แก้ล่าสุด', created: 'สร้างล่าสุด', name: 'ชื่อ', manual: 'จัดเอง', page: 'หน้าแรกของไฟล์', cover: 'ปกสี', grid: 'ปก', list: 'รายการ', stroke: 'ทั้งเส้น', part: 'เฉพาะส่วน', rect: 'สี่เหลี่ยม', ellipse: 'วงรี', triangle: 'สามเหลี่ยม', line: 'เส้นตรง', arrow: 'ลูกศร', short: 'สั้น', normal: 'พอดี', full: 'ละเอียด' }, show = v => SHOW[v] ?? (typeof v === 'number' ? String(Math.round(v * 10) / 10) : String(v ?? 'ไม่มี'));
const SET = { theme: 'ความสว่าง', finger: 'นิ้วบนหน้ากระดาษ', bar: 'แถบเครื่องมือ', scroll: 'ทิศการเลื่อนหน้า', ai_side: 'แผง AI', ai_width: 'ความกว้างแผง AI', language: 'ภาษา', motion: 'แอนิเมชัน', sort: 'ลำดับในคลัง', covers: 'ปกสมุด', summary_look: 'หน้าตาสรุป', summary_length: 'ความยาวสรุป', summary_stickers: 'สติกเกอร์ในสรุป', summary_web: 'หารูปจากเน็ต', summary_rules: 'กฎการทำสรุป' }, HOME = { accent: 'สีหลัก', side: 'สีแถบข้าง', page: 'สีพื้นหลัง', bg: 'ลายพื้นหลัง', font: 'ฟอนต์', round: 'ความมน', card: 'ขนาดปก', view: 'แสดงสมุดเป็น' }, KINDS = { pen: 'ปากกา', marker: 'ไฮไลต์', tape: 'เทป', theme: 'ธีม' };
const style = h => Looks.THEMES.find(t => t.id === h?.theme) || Looks.THEMES[0], homeSays = (k, v, h) => { v ??= { bg: style(h).bg, font: style(h).font, round: style(h).round, card: 'm', view: 'grid' }[k]; return (k === 'bg' ? Looks.PATTERNS : k === 'round' ? Looks.CORNERS : k === 'card' ? Looks.CARDS : SHOW)[v] || v || 'ตามธีม'; };
// Rows of a card for a draft: { what, was, now }, each a word or a list of colours. Only what really changes.
export function rows(d) {
  const out = [], add = (what, was, now, sub) => { if (!Sync.same(was, now)) out.push({ what, was, now, ...(sub && { sub }) }); };
  for (const [k, v] of Object.entries(d.settings)) {
    const old = S.settings[k]; if (k.startsWith('colors_')) { const kind = k.slice(7), before = E.colorsOf(kind); add('แถบสี' + KINDS[kind], before, Array.isArray(v) && v.length ? v : { pen: E.COLORS.slice(0, 5), marker: E.MARKS, tape: E.TAPES }[kind], 'จุดสีบนแถบเครื่องมือ ข้างความหนาเส้น'); }
    else if (k.startsWith('presets_')) { const kind = k.slice(8); add('ชุดสี' + KINDS[kind], presets(kind), presets(kind, v), 'สีในหน้าต่างที่เปิดเมื่อแตะสีที่ใช้อยู่'); }
    else if (k === 'home') { const a = old || {}, b = v || {}, x = style(a), y = style(b); if (x !== y) out.push({ what: 'ธีม', was: x.name, now: y.name, wasColors: [x.l[1], x.l[4], x.l[0]], nowColors: [y.l[1], y.l[4], y.l[0]] }); for (const f of Object.keys(HOME)) if (['accent', 'side', 'page'].includes(f)) { if ((a[f] || '') !== (b[f] || '') && (x === y || b[f])) add(HOME[f], a[f] ? [a[f]] : 'ตามธีม', b[f] ? [b[f]] : 'ตามธีม'); } else if (x === y || b[f]) add(HOME[f], homeSays(f, a[f], a), homeSays(f, b[f], b)); }
    else if (k === 'summary_look') add(SET[k], LOOKS[old]?.name || 'ให้ AI เลือก', LOOKS[v]?.name || 'ให้ AI เลือก'); else if (k === 'summary_rules') { const says = x => x ? x.replace(/\s*\n\s*/g, ' · ').slice(0, 160) : 'ไม่มี'; add(SET[k], says(old), says(v)); }
    else if (SET[k]) add(SET[k], show(old), show(v));
  }
  for (const [k, l] of Object.entries(d.sizes)) add(`ความหนา 3 ขนาดของ${k === 'pen' ? 'ปากกา' : E.TOOLS[k]}`, E.T.sizes[k].l.map(show).join(', '), l.map(show).join(', '));
  for (const [t, o] of Object.entries(d.tools)) { const cur = E.T[t], name = E.TOOLS[t]; for (const [f, v] of Object.entries(o)) if (f === 'c') add('สี' + (PENS.includes(t) ? 'ปากกา' : name), [cur.c], [v]); else if (f === 'w') add(`ขนาด${PENS.includes(t) ? 'ปากกา' : name}`, show(cur.w), show(v)); else if (f === 'fill') add('สีพื้นของรูปทรง', cur.fill ? [cur.fill] : 'ไม่มี', v ? [v] : 'ไม่มี'); else if (f === 'font') add('ฟอนต์ข้อความ', Fonts.label(cur.font), Fonts.label(v)); else add({ k: 'รูปทรง', mode: 'ยางลบ', b: 'ตัวหนา', u: 'ขีดเส้นใต้', dash: 'เส้นประ', align: 'จัดข้อความ', auto: 'วงแล้วส่งเลย', straight: 'ไฮไลต์เส้นตรงเสมอ' }[f] || name, show(cur[f] ?? false), show(v)); }
  if (d.pick && d.pick !== E.T.tool) out.push({ what: 'หยิบเครื่องมือ', was: E.TOOLS[E.T.tool], now: E.TOOLS[d.pick] });
  const seen = new Set(); return out.filter(r => { const k = JSON.stringify(r); return !seen.has(k) && seen.add(k); }); // the three pens share one size and one colour
}
const ITEMS = { stroke: 'เส้นลายมือ', marker: 'ไฮไลต์', text: 'ข้อความ', note: 'ข้อความ', img: 'รูป', shape: 'รูปทรง', tape: 'เทป' };
export const tally = l => { const m = new Map(); for (const i of l) { const k = ITEMS[i.pen === 'marker' ? 'marker' : i.t] || 'อื่น ๆ'; m.set(k, (m.get(k) || 0) + 1); } return [...m].map(([k, n]) => `${k} ${n}`).join(', '); };
// One line of the card for a command that waits: { t, sub, was, now, bad }. n: how many places it touches, when that was counted.
export async function describe(name, a, label, n) {
  const ids = a.page_ids || (a.page_id ? [a.page_id] : []); for (const i of ids) if (!S.pages.has(i)) { const b = bookOf(i); if (b) await ensure(b.id); } const p = S.pages.get(a.page_id);
  switch (name) {
    case 'delete_forever': { const l = [...S.notebooks.values()].filter(n => n.trashed && (!a.notebook_ids || a.notebook_ids.includes(n.id))); return { bad: true, t: `ลบถาวร ${l.length} เล่ม กู้คืนไม่ได้`, sub: names(l, n => cut(n.name, 40)) }; }
    case 'trash_notebook': { const l = a.notebook_ids || [a.notebook_id]; return a.restore ? { t: `เอาออกจากถังขยะ ${l.length} เล่ม`, sub: names(l, book) } : { bad: true, t: l.length > 1 ? `ย้ายสมุด ${l.length} เล่มไปถังขยะ` : `ย้ายสมุด ${book(l[0])} ไปถังขยะ`, sub: l.length > 1 ? names(l, book) : 'กู้คืนได้จากถังขยะ' }; }
    case 'delete_folder': { const l = a.contents ? within(a.folder_id) : []; return { bad: true, t: `ลบโฟลเดอร์ “${cut(S.folders.get(a.folder_id)?.name, 50)}”`, sub: a.contents ? `สมุดข้างใน ${l.length} เล่มไปถังขยะด้วย` : 'สมุดข้างในยังอยู่' }; }
    case 'delete_pages': return { bad: true, t: `ลบ${ids.length > 1 ? ` ${ids.length} หน้า` : 'หน้า'}`, sub: pagesIn(ids) };
    case 'delete_items': { const l = (p?.items || []).filter(i => a.kind === 'all' || a.kind === 'ink' && i.t === 'stroke' || a.ids?.includes(i.id)); return { bad: true, t: `ลบของบนหน้า ${l.length} ชิ้น`, sub: [tally(l), pagesIn(ids)].filter(Boolean).join(' · ') }; }
    case 'change_items': return { bad: a.do === 'delete', t: `${a.do === 'delete' ? 'ลบ' : 'แก้'} ${n?.n ?? 0} ชิ้น ใน ${n?.pages ?? 0} หน้า`, sub: [n?.what, a.where === 'everywhere' ? 'ทุกสมุด' : a.where === 'notebook' ? book(a.notebook_id) : pagesIn(ids)].filter(Boolean).join(' · '), ...(a.do === 'change' && a.to_color && { was: a.color ? [a.color] : 'สีเดิม', now: [a.to_color] }) };
    case 'replace_text': return { t: `แทนที่คำ ${n?.n ?? 0} แห่ง ใน ${n?.pages ?? 0} หน้า`, was: cut(a.find, 40), now: a.replace ? cut(a.replace, 40) : 'เอาออก' };
    case 'update_items': { const u = a.updates.filter(u => u.text != null), i = p?.items.find(i => i.id === u[0]?.id); return { t: u.length > 1 ? `แก้ข้อความ ${u.length} กล่อง` : u.length ? 'แก้ข้อความบนหน้า' : `แก้ของบนหน้า ${a.updates.length} ชิ้น`, ...(u.length ? { was: cut(i?.text, 60), now: cut(u[0].text, 60) } : { sub: pagesIn(ids) }) }; }
    case 'update_many': return { t: `แก้สมุดและโฟลเดอร์ ${a.changes.length} รายการ`, sub: names(a.changes, c => { const o = S.notebooks.get(c.id) || S.folders.get(c.id), f = c.folder_id != null ? ` → ${S.folders.get(c.folder_id)?.name || 'นอกโฟลเดอร์'}` : ''; return `${cut(o?.name, 28)}${c.name ? ` → ${cut(c.name, 28)}` : ''}${f}`; }) };
    case 'delete_element': return { bad: true, t: `ลบสติกเกอร์ “${cut(S.elems.get(a.element_id)?.name, 40)}”` };
    case 'chats': return a.do === 'delete' ? { bad: true, t: 'ลบแชต', sub: `“${cut(n?.title, 60)}” จะหายจากทุกเครื่อง` } : { t: { copy: 'ส่งสำเนาแชต', move: 'ย้ายแชต', rename: 'เปลี่ยนชื่อแชต', new: 'เริ่มแชตใหม่', open: 'เปิดแชต' }[a.do] || label, sub: [n?.title && `“${cut(n.title, 50)}”`, a.to_notebook_id && 'ไป ' + book(a.to_notebook_id), a.title && 'เป็น ' + cut(a.title, 50)].filter(Boolean).join(' ') };
    case 'set_ai': return { t: 'ตั้งค่า AI', sub: [a.service && 'บริการ ' + a.service, a.model && 'โมเดล ' + a.model, a.pictures && 'สร้างรูปด้วย ' + a.pictures, a.ask_before_pictures === false && 'สร้างรูปโดยไม่ถามราคาก่อน', a.ask_before_pictures && 'ถามราคาก่อนสร้างรูป'].filter(Boolean).join(' · ') };
    case 'store': return { t: `${a.do === 'remove' ? 'เอาออกจากที่โหลดไว้' : 'โหลดจากร้านค้า'} ${a.ids?.length || 0} อย่าง`, sub: names(a.ids || [], v => Goods.nameOf(a.kind, Goods.find(a.kind, v)) || v) };
    case 'undo': return { t: `ย้อนกลับ ${a.times} ขั้น` };
  }
  return { t: label, sub: [a.name || a.new_notebook || a.title, a.text && cut(a.text), a.count && `${a.count} หน้า`, a.pages && !Array.isArray(a.pages) && `${a.pages} หน้า`, ids.length ? pagesIn(ids) : a.notebook_id && book(a.notebook_id)].filter(v => v && typeof v === 'string').map(v => cut(v)).join(' · ') };
}
