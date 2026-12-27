// The app is used signed in with Google, with Google Drive linked, and online. Until then this screen covers everything.
// It only covers: what was written stays on the device and is sent later, so a lost connection never loses anything.
import { S, on, flush } from './store.js';
import * as Sync from './sync.js';
import * as Drive from './drive.js';
import { commitText } from './editor.js';
import * as Lang from './lang.js';
import { h } from './ui.js';
import { NEWS } from './news.js';

const WHY = {
  login: ['ล็อกอินเพื่อเริ่มใช้ NoteMate', 'ลายมือและข้อความเก็บในบัญชีของคุณ ส่วนรูปและ PDF เก็บใน Google Drive ของคุณ แอปเห็นเฉพาะไฟล์ที่แอปสร้าง', 'ล็อกอินด้วย Google'],
  again: ['ล็อกอินอีกครั้ง', 'การล็อกอินหมดอายุ สิ่งที่เขียนไว้ยังอยู่ในเครื่องนี้และจะซิงก์หลังล็อกอิน', 'ล็อกอินด้วย Google'],
  drive: ['เชื่อม Google Drive เพื่อใช้ต่อ', 'NoteMate เก็บรูปและ PDF ใน Drive ของคุณ แอปเห็นเฉพาะไฟล์ที่แอปสร้าง ไม่เห็นไฟล์อื่น', 'เชื่อม Google Drive'],
  noapi: ['ยังเชื่อม Google Drive ไม่ได้', 'ผู้ดูแลแอปยังไม่ได้เปิด Google Drive API สมุดของคุณยังอยู่ครบ', 'ลองอีกครั้ง'],
  error: ['ติดต่อ Google Drive ไม่ได้', 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง สมุดของคุณยังอยู่ครบ', 'ลองอีกครั้ง'],
  checking: ['กำลังเชื่อม Google Drive', 'รอสักครู่', null],
  offline: ['ต้องต่ออินเทอร์เน็ต', 'สิ่งที่เขียนไว้เก็บในเครื่องแล้ว หน้านี้จะหายไปเองเมื่อกลับมาออนไลน์', null],
};
let box = null, shown = '', said = '', trouble = '', testing = false, pens = 0, passed = null;
export const closed = () => !!box;

function why() {
  if (!Sync.enabled) return ''; if (navigator.onLine === false) return 'offline';
  const me = Sync.account(); if (!me) return 'login'; if (Sync.status.state === 'signin') return 'again';
  Drive.use(me.id); if (Drive.linked()) return ''; if (testing) return 'checking'; if (trouble) return trouble;
  if (!Drive.ready()) return 'drive'; test(); return 'checking';
}
async function test() { // Google lets people sign in without ticking the Drive box, so try it
  testing = true; const code = await Drive.check(); testing = false; trouble = !code ? '' : ['scope', 'expired'].includes(code) ? 'drive' : code === 'noapi' ? code : 'error'; if (code === 'scope') said = 'ยังไม่ได้อนุญาต Google Drive กดเชื่อมแล้วติ๊กช่อง Google Drive'; look();
}
async function press(e) {
  const b = e.currentTarget; if (['noapi', 'error'].includes(shown)) { trouble = ''; return look(); }
  b.disabled = true; try { await Sync.signIn(shown === 'drive', flush()); setTimeout(() => { b.disabled = false; }, 3000); } catch (x) { said = x.message; shown = ''; look(); }
}
function look() {
  const w = why(); if (w === shown && !!w === !!box) return;
  if (!w) { shown = ''; box?.close(); box?.remove(); box = null; const f = passed; passed = null; f?.(); return; }
  if (!box) { // finish the stroke and the text box first
    if (pens) return void setTimeout(look, 300); commitText(); flush();
    box = h('dialog', { id: 'gate', oncancel: e => e.preventDefault(), onkeydown: e => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation(); }, onpaste: e => e.stopPropagation() });
    document.body.append(box); box.showModal();
  }
  shown = w; const [title, text, go] = WHY[w], note = h('p', { role: 'status' }, said); said = '';
  box.setAttribute('aria-label', title);
  const other = () => Lang.now === 'en' ? 'ไทย' : 'English', lang = h('button', { type: 'button', class: 'other lang', 'data-asis': '', onclick: async () => { await Lang.set(Lang.now === 'en' ? 'th' : 'en'); lang.textContent = other(); } }, other());
  box.replaceChildren(h('div', null, h('h1', null, 'NoteMate'), h('h2', null, title), h('p', null, text), note, go && h('button', { type: 'button', class: 'pri', onclick: press }, go),
    ['login', 'drive'].includes(w) && h('small', null, 'ในหน้าของ Google ให้ติ๊กช่อง Google Drive ด้วย'), w === 'drive' && h('button', { type: 'button', class: 'other', onclick: () => Sync.signIn().catch(x => { note.textContent = x.message; }) }, 'ใช้บัญชีอื่น')));
  box.firstChild.append(lang, h('small', null, 'เวอร์ชัน ' + NEWS[0].v));
  const n = w === 'login' ? S.notebooks.size : 0; if (n) note.after(h('p', null, `สมุด ${n} เล่มในเครื่องนี้ยังอยู่ครบ ล็อกอินแล้วย้ายเข้าบัญชีได้`));
}
// first: runs once, when the person gets in. message: what came of the sign-in they just returned from.
export function guard(message, first) {
  said = message || ''; passed = first; let wait = 0;
  addEventListener('pointerdown', () => { pens++; }, true); for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { pens = Math.max(0, pens - 1); }, true);
  Sync.onSigned(async here => { if (!here && !box) return; commitText(); await flush().catch(() => {}); location.reload(); }); // signed in in a window on top of this one
  addEventListener('pageshow', e => { if (e.persisted && box) location.reload(); }); // back from Google's page without signing in: the browser shows this page as it was left, with the button off
  addEventListener('offline', () => { clearTimeout(wait); wait = setTimeout(look, 4000); }); // a short gap does not interrupt the writing
  addEventListener('online', () => { clearTimeout(wait); look(); }); on('saving', () => { if (Sync.status.state === 'signin' || shown === 'again') look(); }); look();
}
