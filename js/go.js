// Runs a command for a button: says how far it is, and says it plainly when it fails.
import { run } from './commands.js';
import { toast } from './ui.js';
export const go = (n, i) => run(n, i, { progress: (a, b) => toast(`กำลังทำหน้า ${a} จาก ${b}`) }).catch(e => { if (e?.code === 'declined' || e?.name === 'AbortError') return; console.error(e); toast(/^[\x00-\x7f]*$/.test(e.message || '') ? 'ทำไม่สำเร็จ ลองอีกครั้ง' : e.message); });
