// Rows that go sideways, for people with a mouse: the wheel moves the row under the pointer, and it can be dragged. At its end the wheel moves the page again. Fingers and touch pads do this by themselves.
const SKIP = '#desk,.md,.stage,textarea,select,input[type=range],.knob,.wheel';
function row(e, dx = 0) {
  if (!(e instanceof Element) || e.closest(SKIP)) return null;
  for (let x = e; x && x !== document.body; x = x.parentElement) { if (x.matches('dialog')) return null; if (x.scrollWidth - x.clientWidth < 4) continue; const s = getComputedStyle(x); if (!/auto|scroll/.test(s.overflowX)) continue; if (/auto|scroll/.test(s.overflowY) && x.scrollHeight - x.clientHeight > 4) return null; if (!dx || (dx > 0 ? x.scrollLeft < x.scrollWidth - x.clientWidth - 1 : x.scrollLeft > 0)) return x; }
  return null;
}
export function start() {
  let el = null, to = 0, run = 0; const ease = () => { const d = to - el.scrollLeft; if (Math.abs(d) < 1.5 || !el.isConnected) { el.scrollLeft = to; run = 0; return; } const was = el.scrollLeft; el.scrollLeft += d * .3; if (el.scrollLeft === was) { run = 0; return; } run = requestAnimationFrame(ease); };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return; const r = row(e.target, e.deltaY); if (!r) return; e.preventDefault();
    if (el !== r || !run) { el = r; to = r.scrollLeft; } to = Math.max(0, Math.min(r.scrollWidth - r.clientWidth, to + e.deltaY * (e.deltaMode === 1 ? 32 : 1))); if (!run) run = requestAnimationFrame(ease);
  }, { passive: false });
  let d = null; addEventListener('pointerdown', e => { d = null; if (e.pointerType !== 'mouse' || e.button) return; const r = row(e.target); if (r) d = { r, x: e.clientX, s: r.scrollLeft, on: false }; }, true);
  addEventListener('pointermove', e => { if (!d) return; if (!e.buttons) { d = null; return; } const x = e.clientX - d.x; if (!d.on && Math.abs(x) < 7) return; if (!d.on) { d.on = true; d.r.classList.add('dragged'); getSelection()?.removeAllRanges(); } d.r.scrollLeft = d.s - x; }, true);
  const end = () => { if (!d?.on) { d = null; return; } const r = d.r; d = null; r.classList.remove('dragged'); const no = e => { e.preventDefault(); e.stopPropagation(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 60); }; // letting go is not a tap on what is under it
  addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); addEventListener('dragstart', e => { if (d) e.preventDefault(); }, true);
}
