// Small DOM helpers shared by every screen.
import { moving } from './anim.js';
export const $ = s => document.querySelector(s);
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
}
const P = {
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', bold: 'M7 5h6a3.500 3.500 0 010 7H7zM7 12h7a3.500 3.500 0 010 7H7zM7 5v14', under: 'M7 4v7a5 5 0 0010 0V4M5 20h14', check: 'M4 6l2 2 3-4M4 15l2 2 3-4M13 6h7M13 16h7', cols: 'M4 5h7v14H4zM13 5h7v14h-7z', minus: 'M5 12h14', addfold: 'M3 6h6l2 2.500h10V19H3zM12 11.500v5M9.500 14h5', move: 'M12 4v16M4 12h16M12 4L9.500 6.500M12 4l2.500 2.500M12 20l-2.500-2.500M12 20l2.500-2.500M4 12l2.500-2.500M4 12l2.500 2.500M20 12l-2.500-2.500M20 12l-2.500 2.500', tall: 'M7 3.500h10v17H7z', flat: 'M3.500 7h17v10h-17z',
  chart: 'M4 20h16M7 16.500v-5M12 16.500V5M17 16.500V9',
  rect: 'M4 6h16v12H4z', ellipse: 'M12 18.5c4.700 0 8.500-2.900 8.500-6.500S16.700 5.500 12 5.500 3.500 8.400 3.500 12s3.800 6.500 8.500 6.500z', triangle: 'M12 5l8.500 14h-17z', line: 'M5 19L19 5', arrow: 'M5 19L19 5M10.500 5H19v8.500',
  solid: 'M3 12h18', dashed: 'M3 12h3.500M10.200 12h3.500M17.500 12H21', hollow: 'M5 5h14v14H5z', filled: 'M5 5h14v14H5zM5 11l6-6M5 17L17 5M7.500 19L19 7.500M13.500 19l5.500-5.500',
  clock: 'M12 20a8 8 0 100-16 8 8 0 000 16zM12 7.500V12l3 2',
  crop: 'M7 3v14h14M3 7h14v14',
  cloud: 'M7 18.500a4.500 4.500 0 01-.6-8.960A6 6 0 0118 9.200a4.700 4.700 0 01-.8 9.300z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.500 20c.8-3.800 3.700-5.500 7.500-5.500s6.700 1.700 7.500 5.500',
  back: 'M15 5l-7 7 7 7', chev: 'M6 9l6 6 6-6', plus: 'M12 5v14M5 12h14', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-3', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 000 10h3', more: 'M5 11.6v.8M12 11.6v.8M19 11.6v.8',
  ball: 'M4 20l1.5-5L16 4.5l3.5 3.5L9 18.5 4 20zM14 6.5l3.5 3.5', fountain: 'M12 21L6.5 11 9 3h6l2.5 8L12 21zM12 21v-8M12 13a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8z', brush: 'M20 4c-5 2-9 6-10.5 9.5l2 2C15 14 18.5 9 20 4zM9 14c-3 0-3 3-5 5.5 4 .5 7-.5 7.5-3.5', marker: 'M8 13l7.5-8.5 4 4L11 16l-4 .5L8 13zM4 20h9',
  eraser: 'M9 19L4 14l9-9 6.5 6.5L12 19H9zM8.5 9.5l6.5 6.5M12 19h8', lasso: 'M12 5c4.5 0 8 2 8 5s-3.5 5-8 5-8-2-8-5 3.5-5 8-5zM8 14.5c-2 1-1.5 3.5.5 3.5s2 3-1 3.5', shape: 'M4 4h9v9H4zM15.5 20a4.5 4.5 0 100-9 4.5 4.5 0 000 9z',
  text: 'M5 7V5h14v2M12 5v14M9 19h6', note: 'M5 4h14v10l-5 6H5zM14 20v-6h5', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01', tape: 'M3 9h18v6H3zM7 9v6M12 9v6M17 9v6', laser: 'M12 12h.01M12 5v2M12 17v2M5 12h2M17 12h2M7 7l1.5 1.5M15.5 15.5L17 17M7 17l1.5-1.5M15.5 8.5L17 7',
  hand: 'M8 12V6.5a1.5 1.5 0 013 0V11M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6.5a1.5 1.5 0 013 0V14c0 4-2 6.5-5.5 6.5S7 18.5 4.5 14c-.8-1.600 1-2.600 2-1.5L8 14', pages: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', claude: 'M5 5h14v11h-7l-5 4v-4H5zM9 10.5h.01M12 10.5h.01M15 10.5h.01', share: 'M12 15V4M8 7.5L12 4l4 3.5M5 12v8h14v-8',
  shop: 'M5 9h14l1 11.500H4zM8.500 11.500V7.500a3.500 3.500 0 017 0v4', sticker: 'M6 4h12a2 2 0 012 2v8l-6 6H6a2 2 0 01-2-2V6a2 2 0 012-2zM14 20v-4a2 2 0 012-2h4M9 9v.8M15 9v.8M8.500 13q1.500 1.800 3.500 1.600',   star: 'M12 4l2.5 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z', folder: 'M3 6h6l2 2.5h10V19H3z', trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13', all: 'M5 4h12v16H5zM5 8h12M19 6v14', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z', search: 'M11 17a6 6 0 100-12 6 6 0 000 12zM15.5 15.5L20 20', mark: 'M7 4h10v16l-5-4-5 4z', copy: 'M8 8h11v12H8zM5 16V4h11', cut: 'M6 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM18 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 16L17 4M16 16L7 4', front: 'M4 4h10v10H4zM17 10h3v10H10v-3', send: 'M5 12h13M13 6l6 6-6 6', stop: 'M7 7h10v10H7z', x: 'M6 6l12 12M18 6L6 18', paste: 'M7 5h10v16H7zM10 3h4v4h-4z', ask: 'M12 4.5c4.7 0 8.5 2.7 8.5 6.5s-3.8 6.5-8.5 6.5c-.9 0-1.8-.1-2.6-.3L5 20l.8-4.3C4.4 14.5 3.5 12.9 3.5 11c0-3.8 3.8-6.5 8.5-6.5zM12 8v6M9 11h6', addpage: 'M6 3.5h8l4 4V20H6zM12 10v6M9 13h6', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', done: 'M5 12.5l4.5 4.5L19 7.5', elems: 'M4 13h7v7H4zM17 3.5l3.5 6h-7zM17 20a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM7.500 4v6M4.500 7h6', cards: 'M4 8h12v12H4zM8 8V4h12v12h-4', swap: 'M4 5h16v14H4zM14 5v14M10.500 9.500L8 12l2.500 2.500', next: 'M9 5l7 7-7 7', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', down: 'M12 4v11M8 11.5l4 3.5 4-3.5M5 20h14',
};
export const icon = (n, s = 24) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('width', s); v.setAttribute('height', s); v.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(v.namespaceURI, 'path'); p.setAttribute('d', P[n] || P.more); v.append(p); return v; };
export const btn = (ic, label, onclick, props) => h('button', { type: 'button', class: 'ib', 'aria-label': label, title: label, onclick, ...props }, icon(ic));

export const touchy = () => matchMedia('(pointer:coarse)').matches;
const onTop = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body; // what is outside an open window cannot be seen or tapped
let tt; export function toast(m, act) { // act: [label, function], as for taking a deletion back
  let t = $('#toast'); if (!t) t = h('div', { id: 'toast', role: 'status' }); if (t.parentNode !== onTop()) onTop().append(t);
  t.replaceChildren(m, act ? h('button', { type: 'button', onclick: () => { t.classList.remove('on'); act[1](); } }, act[0]) : ''); t.classList.toggle('acts', !!act); t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), act ? 6000 : 2600);
}
let pop = null;
export function closePop() { const p = pop; pop = null; if (!p) return; if (!moving()) return p.remove(); p.classList.add('bye'); p.inert = true; setTimeout(() => p.remove(), 130); }
export const popKey = () => pop?.key; // which button of the bar the open panel belongs to. The bar is drawn anew often, so the button itself may be another one by now
export function popover(at, ...kids) {
  const again = pop?.at === at; closePop(); if (again) return;
  pop = h('div', { class: 'pop', role: 'dialog' }, kids); pop.at = at; pop.key = at.dataset?.p; (at.closest?.('dialog') || document.body).append(pop);
  const p = pop, r = at.getBoundingClientRect(), rail = at.closest('#rail'), side = document.documentElement.dataset.bar !== 'top' && rail, y = side ? r.top - 10 : r.bottom + 8;
  // Placed again whenever its size changes, as the colour panel does between its tabs, so that it never runs off the screen. The button may be gone by then: r is where it was.
  p.place = () => { const w = p.offsetWidth, x = side ? (S_right() ? r.left - w - 10 : r.right + 10) : rail ? r.left + r.width / 2 - w / 2 : r.right - w; p.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; p.style.top = Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, y)) + 'px'; };
  p.place(); new ResizeObserver(p.place).observe(p); pop.style.transformOrigin = `${r.left + r.width / 2 - parseFloat(pop.style.left)}px ${side ? '20px' : parseFloat(pop.style.top) < r.top ? '100%' : '0px'}`; return pop;
}
const S_right = () => document.documentElement.dataset.bar === 'right';
addEventListener('resize', () => pop?.place());
document.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && !pop.at.contains(e.target) && !(pop.key && e.target.closest('[data-p]')?.dataset.p === pop.key)) closePop(); }, true);
export const menu = (at, list) => popover(at, h('div', { class: 'menu' }, list.filter(Boolean).map(([ic, t, f, bad]) => h('button', { type: 'button', class: bad ? 'bad' : '', onclick: () => { closePop(); f(); } }, icon(ic, 20), t))));
// A window that is closed fades away (app.css) before it is taken out.
export function leave(d) { d.close(); if (moving()) setTimeout(() => d.remove(), 240); else d.remove(); }
export function dialog(title, body, actions) {
  return new Promise(ok => {
    const d = h('dialog', { 'aria-label': title }, h('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); done(actions.at(-1)[1]); } }, h('h2', null, title), body, h('div', { class: 'acts' }, actions.map(([t, v, c], i) => h('button', { type: i === actions.length - 1 ? 'submit' : 'button', class: c || (i === actions.length - 1 ? 'pri' : 'sec'), onclick: i === actions.length - 1 ? null : () => done(v) }, t)))));
    let over = false; const done = v => { if (over) return; over = true; leave(d); ok(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); done(null); }); d.addEventListener('pointerdown', e => { if (e.target === d) done(null); });
    document.body.append(d); d.showModal(); if (touchy()) document.activeElement?.blur();
  });
}
// Settings rows: a name and a hint on one side, the control on the other.
export const line = (name, hint, control, cls = '') => h('label', { class: 'line ' + cls }, h('span', { class: 'what' }, name, hint && h('small', null, hint)), control);
export const group = (title, ...lines) => h('section', { class: 'group' }, title && h('h3', null, title), h('div', { class: 'lines' }, lines));
// A page of its own over the whole screen, as the settings are. fill gets the window and what closes it.
export function sheet(cls, title, fill) {
  return new Promise(ok => {
    const d = h('dialog', { class: 'sheet ' + cls, 'aria-label': title }), done = () => { closePop(); leave(d); ok(); };
    d.append(...[fill(d, done)].flat().filter(Boolean)); d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); pop ? closePop() : done(); }); document.body.append(d); d.showModal(); if (touchy()) document.activeElement?.blur();
  });
}
export async function askText(title, value = '', label = 'ชื่อ') { const i = h('input', { id: 'ask-text', value, maxlength: '120', autocomplete: 'off' }); if (!touchy()) setTimeout(() => i.select(), 50); return await dialog(title, h('label', null, label, i), [['ยกเลิก', null], ['ตกลง', true]]) ? i.value.trim() : null; }
export const confirmBox = (title, text, yes = 'ลบถาวร') => dialog(title, h('p', null, text), [['ยกเลิก', false], [yes, true, 'danger']]);
// An iPad puts its menu of photos, camera and files where the finger was, and drops it again when the keyboard is on its way out: the page slides down and the menu goes with it. So the keyboard goes first, and the menu waits until all is still. The iPad says "gone" when the keyboard starts to leave, hence the pause after it.
let choosing = false, wrote = -1e9; const field = n => n?.matches?.('input:not([type=file]),textarea,[contenteditable]'), v = window.visualViewport, keysUp = () => !!v && document.documentElement.clientHeight - v.height * v.scale > 40;
document.addEventListener('focusout', e => { if (field(e.target)) wrote = performance.now(); }, true);
export const pick = (accept, multiple) => new Promise(ok => {
  if (choosing) return ok([]); const i = h('input', { type: 'file', accept, multiple, style: 'display:none' }), done = l => { ok(l); i.remove(); }; let wait = false, at = 0; document.body.append(i);
  const show = () => { choosing = false; at = performance.now(); try { i.showPicker(); } catch { i.click(); } }; // showPicker may come up to five seconds after the tap, click() only one
  i.onchange = () => done([...i.files]);
  i.oncancel = async () => { if (!wait || performance.now() - at > 600) return done([]); wait = false; const what = accept === 'image/*' ? 'เลือกรูป' : 'เลือกไฟล์'; await dialog(what, h('p', null, 'แตะปุ่มด้านล่างเพื่อเปิดรายการ'), [['ยกเลิก', null], [what, true]]) ? show() : done([]); }; // nobody is that fast: the iPad closed it
  const f = document.activeElement; wait = keysUp() || touchy() && (field(f) || performance.now() - wrote < 1000); if (!wait) return show();
  choosing = true; if (field(f)) f.blur(); const from = performance.now(); let still = from;
  const look = () => { const now = performance.now(); if (keysUp()) still = now; if (now - still >= 600 || now - from > 2500) show(); else setTimeout(look, 50); }; look();
});
// A browser opens the list of files only after a tap, so the AI asks for one with this window.
export const askFiles = pages => new Promise(ok => { const d = dialog(pages ? 'เพิ่มหน้าจากไฟล์' : 'นำเข้าไฟล์', h('div', { class: 'askfiles' }, h('p', null, pages ? 'เลือกรูปหรือ PDF ที่จะเพิ่มเป็นหน้าของสมุดนี้' : 'เลือก PDF รูป หรือไฟล์สำรอง'), h('input', { type: 'file', multiple: true, accept: pages ? 'image/*,application/pdf,.pdf' : 'application/pdf,image/*,.json,application/json,.notemate,application/octet-stream', 'aria-label': 'เลือกไฟล์' })), [['ยกเลิก', null], ['นำเข้า', true]]), i = [...document.querySelectorAll('.askfiles input')].at(-1); d.then(v => ok(v ? [...i.files] : [])); });
export async function saveFile(blob, filename) {
  if (window.NM_NATIVE) return window.NM_NATIVE.save(blob, filename); // the Android/iPad app cannot download, so it shares the file
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('มุมมองนี้ดาวน์โหลดไฟล์ไม่ได้'); return d.save({ filename, data: blob }); }
  const f = new File([blob], filename, { type: blob.type });
  if (navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(blob), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
