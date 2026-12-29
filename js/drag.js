// Dragging things in a list or a grid to put them in order. A mouse drags at once; a finger or the pencil holds first, so that it can still scroll.
let on = null; const after = [];
export const dragging = () => !!on;
export const whenDone = f => { if (on) { if (!after.includes(f)) after.push(f); return true; } return false; }; // a list that would be drawn anew waits until the drag is over

// Where in the list a point is: beside which element, and on which side of it. rows: the list runs downwards.
export function beside(els, x, y, rows) {
  let best = null, far = Infinity; for (const el of els) { const r = el.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy * 1.5); if (d < far) { far = d; best = { el, after: rows ? y > r.top + r.height / 2 : x > r.left + r.width / 2 }; } } return best;
}
// item: selector of what can be dragged. over(el, x, y): called on each move, shows and returns the place. drop(el, place). lift(el): what is drawn under the pointer.
export function sortable(box, { item, skip, over, drop, lift, clear, scroller = box, edge }) {
  let from = null, timer = 0;
  const stop = () => { clearTimeout(timer); from = null; removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', cancel, true); removeEventListener('keydown', esc, true); };
  const start = () => {
    clearTimeout(timer); const { el, x, y } = from, r = el.getBoundingClientRect(), g = (lift || (e => e.cloneNode(true)))(el); g.querySelectorAll?.('canvas').forEach((c, i) => { const o = el.querySelectorAll('canvas')[i]; if (o?.width) c.getContext('2d').drawImage(o, 0, 0); });
    g.classList.add('ghost'); g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' }); (box.closest('dialog') || document.body).append(g); el.classList.add('lifted');
    on = { ...from, g, dx: x, dy: y, x, y, place: null }; navigator.vibrate?.(8); getSelection()?.removeAllRanges(); requestAnimationFrame(tick);
  };
  const look = () => { on.g.style.translate = `${on.x - on.dx}px ${on.y - on.dy}px`; clear?.(); on.place = over(on.el, on.x, on.y); };
  function tick() { // holding at the edge scrolls
    if (!on || on.box !== box) return; if (on.moved && edge?.(on.x, on.y)) look(); const r = scroller.getBoundingClientRect(), m = 56, d = on.y < r.top + m ? -(r.top + m - on.y) : on.y > r.bottom - m ? on.y - r.bottom + m : 0; if (d && on.moved) { const was = scroller.scrollTop; scroller.scrollTop += Math.max(-16, Math.min(16, d * .3)); if (scroller.scrollTop !== was) look(); } requestAnimationFrame(tick);
  }
  const finish = place => { const o = on; if (!o) return stop(); on = null; stop(); clear?.(); o.g.remove(); o.el.classList.remove('lifted'); const eat = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60); if (place) drop(o.el, place); after.splice(0).forEach(f => f()); };
  const move = e => {
    if (!from || e.pointerId !== from.id) return; const far = Math.hypot(e.clientX - from.x, e.clientY - from.y);
    if (!on) { if (from.touch) { if (far > 9) stop(); return; } if (far < 6) return; start(); } e.preventDefault(); on.moved ||= far > 6; on.x = e.clientX; on.y = e.clientY; look();
  };
  const up = e => { if (from && e.pointerId === from.id) finish(on?.moved && on.place); }, cancel = e => { if (from && e.pointerId === from.id) finish(null); }, esc = e => { if (on && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); finish(null); } };
  box.addEventListener('pointerdown', e => {
    if (from || on || e.button || !e.isPrimary) return; const el = e.target.closest(item); if (!el || !box.contains(el) || skip && e.target.closest(skip)) return;
    from = { box, el, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }; if (from.touch) timer = setTimeout(start, 380);
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', cancel, true); addEventListener('keydown', esc, true);
  });
  box.addEventListener('touchmove', e => { if (on) e.preventDefault(); }, { passive: false }); box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('contextmenu', e => { if (on || from?.touch) e.preventDefault(); });
}
