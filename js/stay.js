// A hand that brushes the screen must not close the app. What a page can do: a swipe that scrolls nothing here goes nowhere, so that it does not pull the window it is shown in,
// going back takes two swipes while a notebook is open, and a notebook that was closed by accident is open again when the app comes back soon.
import { S, app, on } from './store.js';
import { toast } from './ui.js';
const KEY = 'cn_here', SOON = 15 * 60000;

// Can something under the finger still scroll the way it moves? v: up and down
function room(el, v, d) {
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const most = v ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth; if (most < 2 || !/auto|scroll/.test(getComputedStyle(el)[v ? 'overflowY' : 'overflowX'])) continue;
    const at = v ? el.scrollTop : el.scrollLeft; if (d > 0 ? at > 0 : at < most - 1) return true;
  }
  return false;
}
function swipes() {
  let from = null, free = false; const own = t => t.closest?.('input,select,[role=slider],audio,video'); // these are dragged by the browser itself
  // The Pencil is left alone: it trembles on every tap, and nobody swipes the app away with it.
  document.addEventListener('touchstart', e => { const t = e.touches[0]; from = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, el: e.target } : null; free = !from || t.touchType === 'stylus' || !!own(e.target) || !getSelection()?.isCollapsed; }, { passive: true, capture: true });
  document.addEventListener('touchmove', e => {
    if (free || !from || !e.cancelable) return; if (e.touches.length > 1) { free = true; return; } const t = e.touches[0], dx = t.clientX - from.x, dy = t.clientY - from.y; if (Math.hypot(dx, dy) < 8) return; // a tap that trembles is still a tap: held back, it would press nothing
    const v = Math.abs(dy) >= Math.abs(dx); if (room(from.el, v, v ? dy : dx)) free = true; else e.preventDefault(); // once it scrolls it is left alone
  }, { passive: false });
}
function back() {
  let held = !!history.state?.nm; const hold = () => { if (held || app.view !== 'editor') return; try { history.pushState({ nm: 1 }, ''); held = true; } catch { /* not allowed here */ } };
  addEventListener('popstate', () => { held = !!history.state?.nm; if (held || app.view !== 'editor') return; toast('ย้อนกลับอีกครั้งเพื่อออกจากแอป'); setTimeout(hold, 2500); });
  on('nav', hold); hold();
}
export function start(open) {
  swipes();
  try { const o = JSON.parse(localStorage[KEY] || 'null'), n = o && S.notebooks.get(o.nb); if (n && !n.trashed && Date.now() - o.at < SOON && app.view === 'library') open(o.nb); } catch { /* no storage */ }
  const note = () => { try { if (app.view === 'editor') localStorage[KEY] = JSON.stringify({ nb: app.nb, at: Date.now() }); else delete localStorage[KEY]; } catch { /* no storage */ } };
  on('nav', note); addEventListener('pagehide', note); document.addEventListener('visibilitychange', note); setInterval(() => document.hidden || note(), 30000); back();
}
