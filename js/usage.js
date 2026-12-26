// How many tokens each AI service has used, by notebook, and the page in the settings that shows it.
// Counts are kept as { month: { service: { model: { notebook: [calls, in, cached, out] } } } }. cached is the part of in that the service read from its cache.
// Each device adds to its own counts only, in localStorage, and puts a copy in the settings, which sync. The total is the sum over devices, so two devices never overwrite each other.
import { S, on, emit, uid, saveSettings } from './store.js';
import * as Sync from './sync.js';
import { h, line, group } from './ui.js';

const slot = () => 'nm_usage_' + (Sync.account()?.id || 'local');
let kept = null; // used only when the browser blocks localStorage
const mine = () => { try { const v = JSON.parse(localStorage[slot()] || 'null'); if (v?.dev && v.m) return v; } catch { /* blocked or damaged */ } return kept ||= { dev: uid('ud'), m: {} }; };
const int = v => Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

export function add(service, model, nb, { input, cached, output }) {
  const n = [1, int(input), int(cached), int(output)]; if (!n[1] && !n[3]) return;
  const v = mine(), d = new Date(), month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, at = ((v.m[month] ||= {})[service] ||= {})[model || '?'] ||= {}, was = at[nb || ''];
  at[nb || ''] = was ? was.map((x, i) => x + n[i]) : n;
  try { localStorage[slot()] = JSON.stringify(v); kept = null; } catch { kept = v; } emit('usage');
}
// Called once an answer is finished, so that a long answer does not send the settings again and again.
export function share() { const v = mine(); if (Object.keys(v.m).length && !Sync.same(S.settings.usage?.[v.dev], v.m)) saveSettings({ usage: { ...S.settings.usage, [v.dev]: v.m } }); }
export const forget = () => { kept = null; try { delete localStorage[slot()]; } catch { /* blocked */ } };

// What each service reports, in one form. in always includes what came from the cache.
export const fromClaude = u => ({ input: int(u.input_tokens) + int(u.cache_creation_input_tokens) + int(u.cache_read_input_tokens), cached: u.cache_read_input_tokens, output: u.output_tokens });
export const fromChat = u => ({ input: u.prompt_tokens, cached: u.prompt_tokens_details?.cached_tokens ?? u.prompt_cache_hit_tokens, output: Math.max(int(u.completion_tokens), int(u.total_tokens) - int(u.prompt_tokens)) }); // Gemini leaves its thinking out of completion_tokens, but not out of the total

// ---------- reading ----------
function rows() { // [{ month, service, model, nb, n }]
  const v = mine(), out = []; for (const m of Object.values({ ...S.settings.usage, [v.dev]: v.m })) for (const [month, a] of Object.entries(m || {})) for (const [service, b] of Object.entries(a)) for (const [model, c] of Object.entries(b)) for (const [nb, n] of Object.entries(c)) if (Array.isArray(n)) out.push({ month, service, model, nb, n });
  return out;
}
const plus = (a, b) => a.map((x, i) => x + b[i]), sum = l => l.reduce((a, r) => plus(a, r.n), [0, 0, 0, 0]), all = n => n[1] + n[3];
const by = (l, key) => { const m = new Map(); for (const r of l) { const k = key(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return [...m].map(([k, l]) => ({ k, l, n: sum(l) })).sort((a, b) => all(b.n) - all(a.n)); };
// A subject is a folder. A notebook outside every folder stands for itself.
const bookOf = r => S.notebooks.has(r.nb) ? r.nb : r.nb ? 'gone' : 'none', placeOf = r => { const b = bookOf(r), f = S.notebooks.get(b)?.folder; return S.folders.has(f) ? f : b; };
const nameOf = k => k === 'gone' ? 'สมุดที่ลบไปแล้ว' : k === 'none' ? 'ไม่ได้อยู่ในสมุดไหน' : S.folders.get(k)?.name || S.notebooks.get(k)?.name || '';
export function report(month) { // for the AI's command
  const l = rows().filter(r => !month || r.month === month), num = n => ({ requests: n[0], input_tokens: n[1], of_which_cached: n[2], output_tokens: n[3], total_tokens: all(n) }), split = x => Object.fromEntries(by(x.l, r => r.service).map(s => [s.k, all(s.n)]));
  return { period: month || 'all', months: [...new Set(rows().map(r => r.month))].sort(), total: num(sum(l)), by_service: by(l, r => r.service).map(s => ({ service: s.k, ...num(s.n), models: by(s.l, r => r.model).map(m => ({ model: m.k, ...num(m.n) })) })), by_subject: by(l, placeOf).map(p => ({ name: nameOf(p.k), kind: S.folders.has(p.k) ? 'folder' : 'notebook', ...num(p.n), by_service: split(p) })), by_notebook: by(l, bookOf).map(p => ({ name: nameOf(p.k), ...num(p.n), by_service: split(p) })) };
}

// ---------- the page ----------
const full = n => n.toLocaleString('th-TH'), short = n => n < 1e6 ? full(n) : (n / 1e6).toLocaleString('th-TH', { maximumFractionDigits: n < 1e7 ? 2 : 1 }) + ' ล้าน';
const monthName = m => new Date(m + '-15T12:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
let redraw = null, period = '', view = 'folder', more = false; const opened = new Set();
for (const ev of ['usage', 'settings']) on(ev, () => redraw?.());

export function page(AIS, label) { // AIS and label: names of the services and their models
  const box = h('div', { class: 'usage', onchange: e => e.stopPropagation() }), order = Object.keys(AIS), name = s => AIS[s]?.name || s, tint = s => `--s:var(--u${(order.indexOf(s) + 1) || order.length})`;
  // onchange: the settings window would take these choices for settings of the app
  const parts = x => by(x.l, r => r.service).sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)); // always in the same order, so that a colour keeps its place
  const cells = (first, n) => h('tr', null, h('th', { scope: 'row' }, first), [n[1], n[2], n[3], n[0]].map(v => h('td', null, full(v))));
  const table = (first, l) => h('div', { class: 'tbl' }, h('table', null, h('thead', null, h('tr', null, [first, 'ส่งเข้า', 'จากแคช', 'ตอบกลับ', 'ครั้ง'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, l)));
  const row = (id, title, x, most, segs, inside) => h('details', { open: opened.has(id), ontoggle: e => { e.target.open ? opened.add(id) : opened.delete(id); } },
    h('summary', null, h('span', { class: 'un' }, title), h('b', { title: full(all(x.n)) + ' โทเคน' }, short(all(x.n))), h('span', { class: 'ub', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.max(.8, all(x.n) / most * 100)}%` }, segs.map(s => h('i', { style: `flex:${all(s.n)} 0 0;${tint(s.k)}`, title: `${name(s.k)} ${full(all(s.n))} โทเคน` }))))), inside);
  const draw = () => {
    if (redraw === draw && box.dataset.on && !box.isConnected) { redraw = null; return; }
    const every = rows(), months = [...new Set(every.map(r => r.month))].sort().reverse(); if (!months.includes(period)) period = '';
    const l = every.filter(r => !period || r.month === period), t = sum(l), services = by(l, r => r.service), places = by(l, view === 'folder' ? placeOf : bookOf), shown = more ? places : places.slice(0, 8);
    if (!l.length) return box.replaceChildren(group(null, h('div', { class: 'line' }, h('span', { class: 'what' }, 'ยังไม่มียอดให้ดู', h('small', null, 'แอปเริ่มนับตั้งแต่รุ่น 13.30 ถาม AI ในสมุดสักครั้ง แล้วยอดจะขึ้นที่นี่')))));
    const at = document.activeElement?.id;
    box.replaceChildren(
      group(null, h('div', { class: 'line tall uh' }, h('div', null, h('strong', { title: full(all(t)) }, short(all(t))), ' โทเคน'), h('small', null, `ส่งเข้า ${short(t[1])} · ตอบกลับ ${short(t[3])} · เรียก AI ${full(t[0])} ครั้ง`)),
        line('ช่วงเวลา', null, h('select', { id: 'usage-month', onchange: e => { period = e.target.value; draw(); } }, [['', 'ทั้งหมด'], ...months.map(m => [m, monthName(m)])].map(([v, x]) => h('option', { value: v, selected: v === period }, x))))),
      group('แยกตามเจ้า', services.map(s => row('s:' + s.k, name(s.k), s, all(services[0].n), [s], table('โมเดล', by(s.l, r => r.model).map(m => cells(label(s.k, m.k), m.n)))))),
      group('แยกตามวิชา', h('div', { class: 'line' }, h('span', { class: 'what' }, 'จัดกลุ่มตาม', h('small', null, view === 'folder' ? 'หนึ่งโฟลเดอร์คือหนึ่งวิชา สมุดนอกโฟลเดอร์แยกเป็นของตัวเอง' : 'นับแยกทีละเล่ม')), h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'จัดกลุ่มตาม' }, [['folder', 'โฟลเดอร์'], ['book', 'สมุด']].map(([v, x]) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'usage-view', id: 'usage-' + v, value: v, checked: v === view, onchange: () => { view = v; more = false; draw(); } }), h('i', { class: 'tx' }, x))))),
        services.length > 1 && h('ul', { class: 'uk' }, order.filter(s => services.some(x => x.k === s)).map(s => h('li', { style: tint(s) }, name(s)))),
        shown.map(p => row('p:' + p.k, nameOf(p.k), p, all(places[0].n), parts(p), table('เจ้า', parts(p).map(s => cells(name(s.k), s.n))))),
        places.length > 8 && h('button', { type: 'button', class: 'umore', onclick: () => { more = !more; draw(); } }, more ? 'ย่อรายการ' : `ดูทั้งหมด ${places.length} รายการ`)),
      h('small', null, 'เริ่มนับตั้งแต่รุ่น 13.30 รวมทุกเครื่องที่ใช้บัญชีนี้ ส่วนที่มาจากแคชรวมอยู่ในยอดส่งเข้าแล้ว และมักคิดราคาถูกกว่า คำตอบที่กดหยุดกลางคันอาจนับไม่ครบ ยอดที่คิดเงินจริงให้ดูที่เว็บของแต่ละเจ้า'));
    if (at?.startsWith('usage-')) box.querySelector('#' + at)?.focus();
  };
  redraw = draw; draw(); requestAnimationFrame(() => { box.dataset.on = 1; }); return box;
}
