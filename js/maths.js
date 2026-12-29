// Formulas in the chat, set as in a book: fractions, roots, sums, matrices. The part that reads LaTeX is fetched when the first formula comes; until then, and when it fails, ordinary symbols stand there.
import { h } from './ui.js';
import { plain, mended } from './tex.js';
let T = null, coming = null; const waiting = [];
const css = href => document.head.append(h('link', { rel: 'stylesheet', href }));
export const warm = () => coming ||= import('../vendor/temml.js').then(m => { T = m.default; css(new URL('../vendor/temml.css', import.meta.url).href); for (const [el, s, big] of waiting.splice(0)) set(el, s, big); }, e => { console.warn('formulas', e); coming = null; });
function set(el, s, big) {
  try { const t = h('span'); T.render(s, t, { displayMode: big, throwOnError: true, trust: false, strict: false, maxSize: [20, 200], maxExpand: 300 }); el.replaceChildren(...t.childNodes); } catch { el.textContent = plain(big ? `$$${s}$$` : `$${s}$`); }
}
const seen = new Map(); // a formula stays the same while the answer around it grows
export function maths(s, big) {
  const k = (big ? 'b' : 'i') + s, was = seen.get(k), el = h('span', { class: big ? 'mathd' : s.length > 40 ? 'mathi far' : 'mathi' }); if (T && was) { el.append(...[...was.childNodes].map(n => n.cloneNode(true))); return el; }
  if (T) { set(el, s, big); if (seen.size > 300) seen.clear(); seen.set(k, el.cloneNode(true)); return el; }
  el.textContent = plain(big ? `$$${s}$$` : `$${s}$`); waiting.push([el, s, big]); if (waiting.length > 400) waiting.shift(); warm(); return el;
}
// Takes the formulas out of a text, so that their signs are not read as Markdown. What is code stays. Gives the text with a mark for each formula, and the formulas. While the answer is still coming, a formula that has only begun is held back.
const CODE = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)/, OUT = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(\\begin\{([a-zA-Z]+\*?)\}[\s\S]*?\\end\{\5\})|(?<![\\$\w])\$(?=[^\s$])([^$\n]*?[^\s$\\])\$(?![\da-zA-Z$])/g;
const MONEY = /^[\d.,]+\s*(?:[-–]\s*[\d.,]+)?$/, thai = s => /[\u0e01-\u0e5b]/.test(s.replace(/\\(?:text|mathrm|textbf|mbox)\s*\{[^{}]*\}/g, ''));
export function take(s, live) {
  if (!/[$\\]/.test(s)) return [s, []]; const l = [], put = (t, big) => `\ue000${l.push([t.trim(), big]) - 1}\ue001`, bits = s.split(CODE);
  return [bits.map((x, i) => {
    if (i % 2) return x; x = mended(x).replace(OUT, (all, a, b, c, env, _, d) => { const big = a ?? b ?? env, t = big ?? c ?? d; return thai(t) || d && MONEY.test(d) ? all : put(t, big !== undefined); });
    return live && i === bits.length - 1 ? x.replace(/(?:\$\$(?![\s\S]*\$\$)|\\\[(?![\s\S]*\\\])|\\\((?![\s\S]*\\\))|\\begin\{(?![\s\S]*\\end\{[a-zA-Z]+\*?\}))[\s\S]*$/, '').replace(/(?<![\\$\w])\$(?=[\\a-zA-Z({])[^$\n]*$/, '') : x;
  }).join(''), l];
}
