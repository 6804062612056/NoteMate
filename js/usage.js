// How many tokens each AI service has used, by notebook, about what that cost, and the page that shows it.
// Counts are kept as { month: { service: { model: { notebook: [calls, in, cached, out, written, cost] } } } }. cached is the part of in that the service read from its cache, written the part that it put there, cost is in millionths of a dollar.
// Until 1.31 a count had only its first four numbers; whole() works out the rest.
// Each device adds to its own counts only, in localStorage, and puts a copy in the settings, which sync. The total is the sum over devices, so two devices never overwrite each other.
import * as Lang from './lang.js';
import { S, on, emit, uid, saveSettings } from './store.js';
import * as Sync from './sync.js';
import { h, line, group } from './ui.js';

const slot = () => 'nm_usage_' + (Sync.account()?.id || 'local');
let kept = null; // used only when the browser blocks localStorage
const mine = () => { try { const v = JSON.parse(localStorage[slot()] || 'null'); if (v?.dev && v.m) return v; } catch { /* blocked or damaged */ } return kept ||= { dev: uid('ud'), m: {} }; };
const int = v => Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

// List prices in dollars per million tokens: [in, written to the cache, read from it, out], looked up on 2026-12-27. The first name that fits counts. over: the prices of a request with more input than that.
const PRICES = [
  [/haiku-5[.-]5/, [.1, .125, .01, .5], { over: 1e5, then: [.5, .625, .05, 2.5] }], [/sonnet-5[.-]6/, [2, 2.5, .1, 10]], [/opus-5[.-]6/, [4, 5, .2, 20]], [/fable-5[.-]2/, [8, 10, .2, 40]],
  [/gemini-helium/, [1.5, 1.5, .075, 7.5]], [/gemini-3\.5-flash-lite/, [.3, .3, .03, 2.5]],
  [/gpt-6-luna/, [.1, .125, .01, .5], { over: 272e3, then: [.2, .25, .02, .75] }], [/gpt-6\.1-terra/, [1, 1.25, .05, 5], { over: 272e3, then: [2, 2.5, .1, 7.5] }],
  [/deepseek-(v4\.1-)?flash/, [.15, .15, .003, .6], { busy: 2 }],
];
const BAHT = 34; // to the dollar, near the rate of 2026-12-25 (34.08)
const priceOf = model => PRICES.find(([r]) => r.test(model));
const busy = d => d.getUTCDay() % 6 && ((d.getUTCHours() >= 1 && d.getUTCHours() < 4) || (d.getUTCHours() >= 6 && d.getUTCHours() < 10)); // DeepSeek costs double on weekdays, 8 to 11 and 13 to 17 in Thailand
function costOf(model, [calls, input, cached, output, written], at) {
  const p = priceOf(model); if (!p) return 0; const [, usual, o = {}] = p, [i, w, c, out] = o.over && input / (calls || 1) > o.over ? o.then : usual;
  return Math.round((Math.max(0, input - cached - written) * i + written * w + cached * c + output * out) * (o.busy && at && busy(at) ? o.busy : 1));
}
const whole = (n, model) => { if (n.length > 5) return n.map(x => x || 0); const v = [...n.slice(0, 4).map(x => x || 0), /^claude/.test(model) ? Math.max(0, n[1] - n[2]) : 0]; return [...v, costOf(model, v)]; }; // the app asks Claude to keep everything it is sent, so what was not read from the cache was written to it

export function add(service, model, nb, { input, cached, output, written }) {
  const n = [1, int(input), int(cached), int(output), int(written)]; n.push(costOf(model || '', n, new Date())); if (!n[1] && !n[3]) return;
  const v = mine(), d = new Date(), month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, at = ((v.m[month] ||= {})[service] ||= {})[model || '?'] ||= {}, was = at[nb || ''];
  at[nb || ''] = was ? whole(was, model || '').map((x, i) => x + n[i]) : n;
  try { localStorage[slot()] = JSON.stringify(v); kept = null; } catch { kept = v; } emit('usage');
}
// Called once an answer is finished, so that a long answer does not send the settings again and again.
export function share() { const v = mine(); if (Object.keys(v.m).length && !Sync.same(S.settings.usage?.[v.dev], v.m)) saveSettings({ usage: { ...S.settings.usage, [v.dev]: v.m } }); }
export const forget = () => { kept = null; try { delete localStorage[slot()]; } catch { /* blocked */ } };

// What each service reports, in one form. in always includes what came from the cache.
export const fromClaude = u => ({ input: int(u.input_tokens) + int(u.cache_creation_input_tokens) + int(u.cache_read_input_tokens), cached: u.cache_read_input_tokens, written: u.cache_creation_input_tokens, output: u.output_tokens });
export const fromChat = u => ({ input: u.prompt_tokens, cached: u.prompt_tokens_details?.cached_tokens ?? u.prompt_cache_hit_tokens, written: u.prompt_tokens_details?.cache_write_tokens, output: Math.max(int(u.completion_tokens), int(u.total_tokens) - int(u.prompt_tokens)) }); // Gemini leaves its thinking out of completion_tokens, but not out of the total

// ---------- reading ----------
function rows() { // [{ month, service, model, nb, n }]
  const v = mine(), out = []; for (const m of Object.values({ ...S.settings.usage, [v.dev]: v.m })) for (const [month, a] of Object.entries(m || {})) for (const [service, b] of Object.entries(a)) for (const [model, c] of Object.entries(b)) for (const [nb, n] of Object.entries(c)) if (Array.isArray(n)) out.push({ month, service, model, nb, n: whole(n, model), free: !priceOf(model) });
  return out;
}
const plus = (a, b) => a.map((x, i) => x + b[i]), sum = l => l.reduce((a, r) => plus(a, r.n), [0, 0, 0, 0, 0, 0]), all = n => n[1] + n[3];
const by = (l, key) => { const m = new Map(); for (const r of l) { const k = key(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return [...m].map(([k, l]) => ({ k, l, n: sum(l) })).sort((a, b) => all(b.n) - all(a.n)); };
// A subject is a folder. A notebook outside every folder stands for itself.
const bookOf = r => S.notebooks.has(r.nb) ? r.nb : r.nb ? 'gone' : 'none', placeOf = r => { const b = bookOf(r), f = S.notebooks.get(b)?.folder; return S.folders.has(f) ? f : b; };
const nameOf = k => k === 'gone' ? 'สมุดที่ลบไปแล้ว' : k === 'none' ? 'ไม่ได้อยู่ในสมุดไหน' : S.folders.get(k)?.name || S.notebooks.get(k)?.name || '';
export function report(month) { // for the AI's command
  const l = rows().filter(r => !month || r.month === month), num = n => ({ requests: n[0], input_tokens: n[1], of_which_cached: n[2], output_tokens: n[3], total_tokens: all(n), cost_usd: +(n[5] / 1e6).toFixed(4), cost_baht: +(n[5] / 1e6 * BAHT).toFixed(2) }), split = x => Object.fromEntries(by(x.l, r => r.service).map(s => [s.k, all(s.n)]));
  return { note: 'Costs are estimates from list prices; use inside a free tier costs nothing. price_unknown: left out of the cost.', period: month || 'all', months: [...new Set(rows().map(r => r.month))].sort(), total: num(sum(l)), by_service: by(l, r => r.service).map(s => ({ service: s.k, ...num(s.n), models: by(s.l, r => r.model).map(m => ({ model: m.k, ...num(m.n), price_unknown: !priceOf(m.k) || undefined })) })), by_subject: by(l, placeOf).map(p => ({ name: nameOf(p.k), kind: S.folders.has(p.k) ? 'folder' : 'notebook', ...num(p.n), by_service: split(p) })), by_notebook: by(l, bookOf).map(p => ({ name: nameOf(p.k), ...num(p.n), by_service: split(p) })) };
}

// ---------- the page ----------
const full = n => n.toLocaleString(Lang.locale()), short = n => n < 1e6 ? full(n) : (n / 1e6).toLocaleString(Lang.locale(), { maximumFractionDigits: n < 1e7 ? 2 : 1 }) + ' ล้าน';
const monthName = m => new Date(m + '-15T12:00').toLocaleDateString(Lang.locale(), { month: 'long', year: 'numeric' });
// Baht, with more digits the smaller it is. l: the rows behind it, to say when a price is not known.
const baht = c => { const b = c / 1e6 * BAHT; return b > 0 && b < .01 ? 'ไม่ถึง 0.01 บาท' : b.toLocaleString(Lang.locale(), b >= 100 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' บาท'; }, dollars = c => '$' + (c / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: c < 1e5 ? 4 : 2 });
const cost = x => x.l.every(r => r.free) ? 'ไม่ทราบราคา' : '≈ ' + baht(x.n[5]);
// About what one question costs: two calls, one to read the page and one to answer, with the app's list of commands sent both times.
export const perQuestion = model => { if (!priceOf(model)) return ''; const c = costOf(model, [2, 50000, 22000, 1800, /claude|haiku|sonnet|opus|fable|gpt/.test(model) ? 26000 : 0]), b = c / 1e6 * BAHT; return '≈ ' + (b < 1 ? b.toLocaleString(Lang.locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : b.toLocaleString(Lang.locale(), { maximumFractionDigits: 1 })) + ' บาท'; };
let redraw = null, period = '', view = 'folder', more = false; const opened = new Set();
for (const ev of ['usage', 'settings']) on(ev, () => redraw?.());

export function page(AIS, label) { // AIS and label: names of the services and their models
  const box = h('div', { class: 'usage' }), order = Object.keys(AIS), name = s => AIS[s]?.name || s, tint = s => `--s:var(--u${(order.indexOf(s) + 1) || order.length})`;
  const parts = x => by(x.l, r => r.service).sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)); // always in the same order, so that a colour keeps its place
  const cells = (first, x) => h('tr', null, h('th', { scope: 'row' }, first), h('td', { class: 'uc', title: dollars(x.n[5]) }, cost(x)), [x.n[1], x.n[2], x.n[3], x.n[0]].map(v => h('td', null, full(v))));
  const table = (first, l) => h('div', { class: 'tbl' }, h('table', null, h('thead', null, h('tr', null, [first, 'ราคา', 'ส่งเข้า', 'จากแคช', 'ตอบกลับ', 'ครั้ง'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, l)));
  const row = (id, title, x, most, segs, inside) => h('details', { open: opened.has(id), ontoggle: e => { e.target.open ? opened.add(id) : opened.delete(id); } },
    h('summary', null, h('span', { class: 'un' }, title, h('small', { title: dollars(x.n[5]) }, cost(x))), h('b', { title: full(all(x.n)) + ' โทเคน' }, short(all(x.n))), h('span', { class: 'ub', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.max(.8, all(x.n) / most * 100)}%` }, segs.map(s => h('i', { style: `flex:${all(s.n)} 0 0;${tint(s.k)}`, title: `${name(s.k)} ${full(all(s.n))} โทเคน` }))))), inside);
  const draw = () => {
    if (redraw === draw && box.dataset.on && !box.isConnected) { redraw = null; return; }
    const every = rows(), months = [...new Set(every.map(r => r.month))].sort().reverse(); if (!months.includes(period)) period = '';
    const l = every.filter(r => !period || r.month === period), t = sum(l), services = by(l, r => r.service), places = by(l, view === 'folder' ? placeOf : bookOf), shown = more ? places : places.slice(0, 8);
    if (!l.length) return box.replaceChildren(group(null, h('div', { class: 'line' }, h('span', { class: 'what' }, 'ยังไม่มียอดให้ดู', h('small', null, 'แอปเริ่มนับตั้งแต่เวอร์ชัน 1.30 ถาม AI ในสมุดสักครั้ง แล้วยอดจะขึ้นที่นี่')))));
    const at = document.activeElement?.id;
    box.replaceChildren(
      h('div', { class: 'ut' }, h('div', null, h('small', null, 'ค่าใช้จ่ายโดยประมาณ'), h('strong', null, l.every(r => r.free) ? 'ไม่ทราบราคา' : baht(t[5])), h('small', null, l.every(r => r.free) ? '' : dollars(t[5]) + (l.some(r => r.free) ? ' ไม่รวมโมเดลที่ไม่ทราบราคา' : ''))),
        h('div', null, h('small', null, 'โทเคนทั้งหมด'), h('strong', { title: full(all(t)) }, short(all(t))), h('small', null, `ส่งเข้า ${short(t[1])} · ตอบกลับ ${short(t[3])} · เรียก AI ${full(t[0])} ครั้ง`))),
      group(null,
        line('ช่วงเวลา', null, h('select', { id: 'usage-month', onchange: e => { period = e.target.value; draw(); } }, [['', 'ทั้งหมด'], ...months.map(m => [m, monthName(m)])].map(([v, x]) => h('option', { value: v, selected: v === period }, x))))),
      group('แยกตามเจ้า', services.map(s => row('s:' + s.k, name(s.k), s, all(services[0].n), [s], table('โมเดล', by(s.l, r => r.model).map(m => cells(label(s.k, m.k), m)))))),
      group('แยกตามวิชา', h('div', { class: 'line' }, h('span', { class: 'what' }, 'จัดกลุ่มตาม', h('small', null, view === 'folder' ? 'หนึ่งโฟลเดอร์คือหนึ่งวิชา สมุดนอกโฟลเดอร์แยกเป็นของตัวเอง' : 'นับแยกทีละเล่ม')), h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'จัดกลุ่มตาม' }, [['folder', 'โฟลเดอร์'], ['book', 'สมุด']].map(([v, x]) => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'usage-view', id: 'usage-' + v, value: v, checked: v === view, onchange: () => { view = v; more = false; draw(); } }), h('i', { class: 'tx' }, x))))),
        services.length > 1 && h('ul', { class: 'uk' }, order.filter(s => services.some(x => x.k === s)).map(s => h('li', { style: tint(s) }, name(s)))),
        shown.map(p => row('p:' + p.k, nameOf(p.k), p, all(places[0].n), parts(p), table('เจ้า', parts(p).map(s => cells(name(s.k), s))))),
        places.length > 8 && h('button', { type: 'button', class: 'umore', onclick: () => { more = !more; draw(); } }, more ? 'ย่อรายการ' : `ดูทั้งหมด ${places.length} รายการ`)),
      h('details', { class: 'group up', open: opened.has('prices'), ontoggle: e => { e.target.open ? opened.add('prices') : opened.delete('prices'); } }, h('summary', null, 'ราคาที่ใช้คิด'), h('div', { class: 'tbl' }, h('table', null, h('thead', null, h('tr', null, ['ดอลลาร์ต่อล้านโทเคน', 'ส่งเข้า', 'อ่านจากแคช', 'ตอบกลับ'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', null, order.filter(s => s !== 'openrouter').flatMap(s => Object.keys(AIS[s].pick).map(m => [label(s, m), priceOf(m)?.[1]])).filter(x => x[1]).map(([m, p]) => h('tr', null, h('th', { scope: 'row' }, m), [p[0], p[2], p[3]].map(v => h('td', null, String(v))))))))),
      h('small', null, `ราคาคิดคร่าว ๆ จากราคาหน้าเว็บของแต่ละเจ้า ณ 27 ธ.ค. 2569 ที่ ${BAHT} บาทต่อดอลลาร์ โดยคิดส่วนที่อ่านจากแคชในราคาที่ถูกกว่า ยอดก่อนเวอร์ชัน 2.0 ประมาณย้อนหลังให้ ถ้าใช้โควตาฟรีของ Gemini จะไม่เสียเงินจริง ยอดที่คิดเงินจริงให้ดูที่เว็บของแต่ละเจ้า`),
      h('small', null, 'เริ่มนับตั้งแต่เวอร์ชัน 1.30 รวมทุกเครื่องที่ใช้บัญชีนี้ ส่วนที่มาจากแคชรวมอยู่ในยอดส่งเข้าแล้ว คำตอบที่กดหยุดกลางคันอาจนับไม่ครบ'));
    if (at?.startsWith('usage-')) box.querySelector('#' + at)?.focus();
  };
  redraw = draw; draw(); requestAnimationFrame(() => { box.dataset.on = 1; }); return box;
}
