// A keyboard drawn by the app, for when iPadOS focuses a field but does not raise its own.
import { $, h, icon, btn } from './ui.js';

const LAY = {
  th: [['ๅ/-ภถุึคตจขช', '+๑๒๓๔ู฿๕๖๗๘๙'], ['ๆไำพะัีรนยบลฃ', '๐"ฎฑธํ๊ณฯญฐ,ฅ'], ['ฟหกดเ้่าสวง', 'ฤฆฏโฌ็๋ษศซ.'], ['ผปแอิืทมใฝ', '()ฉฮฺ์?ฒฬฦ']],
  en: [['1234567890', '!@#$%^&*()'], ['qwertyuiop', 'QWERTYUIOP'], ["asdfghjkl'", 'ASDFGHJKL"'], ['zxcvbnm,./', 'ZXCVBNM?!:']],
  no: [['1234567890', '1234567890'], ['+-×÷=/%().', '+-×÷=/%().'], ['<>[]{}^_|~', '<>[]{}^_|~'], ['@#&*฿$"\':;,?!', '@#&*฿$"\':;,?!']],
};
const FIELD = 'textarea,input:not([type=radio],[type=checkbox],[type=range],[type=color],[type=file])';
const store = v => { try { if (v === undefined) return localStorage.cn_keys === '1'; localStorage.cn_keys = v ? '1' : '0'; } catch { return false; } };
let on = store(), pad = null, field = null, lang = 'th', letters = 'th', shift = false, rep = 0;
export const active = () => on;
export function use(v, at) { // at: the field to type into
  on = v; store(v); if (at) field = at; if (v) { if (field?.isConnected) { field.inputMode = 'none'; field.focus({ preventScroll: true }); show(); } } else { hide(); document.querySelectorAll('[inputmode=none]').forEach(e => e.removeAttribute('inputmode')); }
}
function hide() { clearInterval(rep); pad?.remove(); pad = null; size(0); }
function size(n) { document.documentElement.style.setProperty('--kb', n + 'px'); scrollTo(0, 0); }
function show() { // a modal dialog makes everything outside it dead, so the keys go inside
  const home = field.closest('dialog') || document.body; if (!pad) { pad = h('div', { id: 'keys', role: 'group', 'aria-label': 'แป้นพิมพ์ในแอป' }); pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); pad.addEventListener('mousedown', e => e.preventDefault()); draw(); }
  if (pad.parentNode !== home) home.append(pad); size(pad.offsetHeight); requestAnimationFrame(() => field?.scrollIntoView({ block: 'nearest' }));
}
function type(s, back = 0) {
  if (!field?.isConnected) return hide(); if (document.activeElement !== field) field.focus({ preventScroll: true });
  let a = field.selectionStart ?? field.value.length, b = field.selectionEnd ?? a; if (back && a === b) a -= [...field.value.slice(0, a)].at(-1)?.length || 0;
  if (field.maxLength > 0 && s && field.value.length - (b - a) + s.length > field.maxLength) return;
  field.setRangeText(s, a, b, 'end'); field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: back ? 'deleteContentBackward' : 'insertText', data: s || null })); field.scrollTop = field.selectionEnd === field.value.length ? 1e6 : field.scrollTop;
}
const step = d => { const p = Math.max(0, Math.min(field.value.length, (field.selectionEnd ?? 0) + d)); field.setSelectionRange(p, p); };
const enter = () => field.tagName === 'TEXTAREA' ? type('\n') : field.form ? field.form.requestSubmit() : hide();
function key(face, label, f, cls = '', hold) {
  const b = h('button', { type: 'button', class: 'k ' + cls, 'aria-label': label, tabindex: -1, onpointerdown: e => { e.preventDefault(); e.stopPropagation(); clearInterval(rep); b.classList.add('dn'); f(); if (hold) { const t = Date.now(); rep = setInterval(() => Date.now() - t > 400 && f(), 60); } }, onclick: e => e.detail === 0 && f() }, face);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { b.classList.remove('dn'); clearInterval(rep); }); return b;
}
function draw() {
  const go = l => { lang = l; if (l !== 'no') letters = l; shift = false; draw(); };
  pad.replaceChildren(...LAY[lang].map((r, i) => h('div', { class: 'kr' }, i === 3 && lang !== 'no' ? key('⇧', 'ยกแคร่', () => { shift = !shift; draw(); }, 'fn' + (shift ? ' hot' : '')) : null,
    [...r[shift ? 1 : 0]].map(c => key(/\p{M}/u.test(c) ? '◌' + c : c, c, () => { type(c); if (shift) { shift = false; draw(); } })), i === 3 ? key('⌫', 'ลบ', () => type('', 1), 'fn', true) : null)),
    h('div', { class: 'kr' }, key(lang === 'no' ? (letters === 'th' ? 'กขค' : 'ABC') : '123', 'ตัวเลขและสัญลักษณ์', () => go(lang === 'no' ? letters : 'no'), 'fn'), key(letters === 'th' ? 'EN' : 'ไทย', 'เปลี่ยนภาษา', () => go(letters === 'th' ? 'en' : 'th'), 'fn'), key(letters === 'th' ? 'เว้นวรรค' : 'space', 'เว้นวรรค', () => type(' '), 'sp', true), key('←', 'เลื่อนซ้าย', () => step(-1), 'fn', true), key('→', 'เลื่อนขวา', () => step(1), 'fn', true), key('⏎', 'ขึ้นบรรทัดหรือตกลง', enter, 'fn'), key('ซ่อน', 'ปิดแป้นพิมพ์ในแอป', () => use(false), 'fn')));
}
document.addEventListener('pointerdown', e => { if (on && e.target.matches?.(FIELD)) e.target.inputMode = 'none'; }, true);
document.addEventListener('focusin', e => { if (!e.target.matches?.(FIELD)) return; field = e.target; if (on) { field.inputMode = 'none'; show(); } });
document.addEventListener('focusout', () => setTimeout(() => { if (pad && !document.activeElement?.matches?.(FIELD)) hide(); }, 200));
addEventListener('resize', () => pad && size(pad.offsetHeight));
export const keysButton = get => btn('kbd', 'แป้นพิมพ์ในแอป', () => use(!on || !pad, get()), { class: 'ib kbtn' });
