// Movement on screen: short, never on what the pen draws, and off when the person or the device asks for less of it. The rest of it is in app.css.
import { S } from './store.js';

const less = matchMedia('(prefers-reduced-motion:reduce)'), EASE = 'cubic-bezier(.2,.8,.25,1)';
export const moving = () => S.settings.motion !== 'off' && !less.matches;
export const play = (el, frames, ms = 220, o) => el?.animate && moving() ? el.animate(frames, { duration: ms, easing: EASE, ...o }) : null;

// Runs change(), which draws the children of box anew. Those that were there glide to their new places, and new ones come in one after another. key: the data attribute that names a child.
export function flip(box, change, key = 'id') {
  if (!moving()) return change(); const was = new Map(); for (const e of box.children) { const r = e.getBoundingClientRect(); if (r.width) was.set(e.dataset[key], r); } change();
  const now = [...box.children].map(e => [e, e.getBoundingClientRect()]), k = box.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth || 1 : 1; let n = 0; // all places are read before anything moves
  for (const [e, r] of now) {
    if (!r.width || r.top > innerHeight + 200 || r.bottom < -200) continue; const o = was.get(e.dataset[key]);
    if (!o) play(e, [{ opacity: 0, transform: 'translateY(14px) scale(.97)' }, { opacity: 1, transform: 'none' }], 240, { delay: Math.min(n++, 12) * 18, fill: 'backwards' });
    else if (Math.abs(o.left - r.left) + Math.abs(o.top - r.top) > 1.5) play(e, [{ transform: `translate(${(o.left - r.left) / k}px,${(o.top - r.top) / k}px)` }, { transform: 'none' }], 260);
  }
}
// A copy of a cover that grows into the open notebook. Taken before the notebook is opened, played after.
export function lift(el) {
  if (!el || !moving()) return () => {}; const r = el.getBoundingClientRect(), g = el.cloneNode(true); if (!r.width) return () => {};
  return to => { const t = to.getBoundingClientRect(), k = Math.min(t.width / r.width, t.height / r.height) * .92; g.className += ' flying'; g.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(g);
    const a = play(g, [{ transform: 'none', opacity: 1 }, { opacity: .9, offset: .55 }, { transform: `translate(${t.left + t.width / 2 - r.left - r.width / 2}px,${t.top + t.height / 2 - r.top - r.height / 2}px) scale(${k})`, opacity: 0 }], 300); if (a) a.onfinish = a.oncancel = () => g.remove(); else g.remove(); };
}
// The whole screen fades from one look to the next.
let fading = null;
export function fade(change) { if (!moving() || !document.startViewTransition || document.hidden) return change(); fading?.skipTransition(); const t = fading = document.startViewTransition(change); for (const p of [t.ready, t.finished]) p.catch(() => {}); t.finished.finally(() => { if (fading === t) fading = null; }); }
