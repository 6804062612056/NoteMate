// Runs a command for a button: says how far it is, and says it plainly when it fails.
import { run } from './commands.js';
import { emit } from './store.js';
import { h, icon, toast } from './ui.js';
// The button with which the choices of paper, font, theme and colour lead to the store. tab: a kind of goods.js
export const toShop = (tab, text) => h('button', { type: 'button', class: 'sec wide toshop', onclick: () => emit('shop', tab) }, icon('shop', 20), text);
export const go = (n, i) => run(n, i, { progress: (a, b) => toast(`กำลังทำหน้า ${a} จาก ${b}`) }).catch(e => { if (e?.code === 'declined' || e?.name === 'AbortError') return; console.error(e); toast(/^[\x00-\x7f]*$/.test(e.message || '') ? 'ทำไม่สำเร็จ ลองอีกครั้ง' : e.message); });
