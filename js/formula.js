// Maths set as in a book, out of text items and lines, so that it stays sharp and can be edited: fractions, roots, powers, indices, sums and integrals with their limits.
// Written as short LaTeX: \frac{a}{b}, \sqrt{x}, x^{2}, x_i, \sum_{i=1}^{n}, \int_a^b, \text{…}. What is not known here goes through tex.js.
import { plain, mended } from './tex.js';

const OVER = new Set(['bar', 'overline', 'hat', 'widehat', 'vec', 'dot', 'ddot', 'tilde']), BIG = { sum: '∑', prod: '∏', bigcup: '⋃', bigcap: '⋂', lim: 'lim', max: 'max', min: 'min' }, INT = { int: '∫', iint: '∬', iiint: '∭', oint: '∮' }, FR = new Set(['frac', 'dfrac', 'tfrac', 'cfrac']), TXT = new Set(['text', 'mathrm', 'mathbf', 'textbf', 'mathit', 'operatorname', 'boldsymbol', 'mathbb', 'mathcal']), SKIP = new Set(['left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'displaystyle', 'limits', 'nolimits', 'textstyle']);
const seg = globalThis.Intl?.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null, bits = s => (seg ? [...seg.segment(s)].map(x => x.segment) : s.split(/(?<=\s)/));
// Whether ordinary signs would not do: a fraction, a sum with limits, an index that Unicode has no small letter for.
export const has = s => { s = mended(String(s ?? '')); if (/\\(?:[dtc]?frac|[dt]?binom|sum|prod|int|i{2,3}nt|oint|bigcup|bigcap|lim|bar|overline)(?![a-zA-Z])|\\sqrt\s*\{[^{}]{2,}|[∑∏∫]\s*[_^]/.test(s)) return true; return /[\p{L}\p{N})\]]\^\(|(?<![\p{L}\p{N}_])[\p{L}]_(?:\(|[A-Z,])|(?<![\p{L}\p{N}_])[\p{L}]_\{/u.test(plain(s)) || /(?<![\p{L}\p{N}_\\])\p{L}_(?:\{[^{}]*[A-Z,][^{}]*\}|[A-Z])/u.test(s) || /(?<![\p{L}\p{N}_\\])[A-Za-zα-ωΑ-Ω]_[a-z0-9](?![\p{L}\p{N}_])/u.test(s); };

function parse(s) {
  s = mended(String(s)).replace(/\*\*/g, '').replace(/\$\$|\\\[|\\\]|\\\(|\\\)/g, '').replace(/\$(?![a-z]{1,2}\d|zero|ra\b|sp\b|gp\b|fp\b|\d)/g, ''); let i = 0;
  const seq = end => {
    const out = [], add = t => { const p = out.at(-1); if (p?.s != null && !p.solid) p.s += t; else out.push({ s: t }); };
    const group = () => { while (s[i] === ' ') i++; if (s[i] === '{') { i++; const g = seq('}'); i++; return g; } if (s[i] === '\\') { const m = /^\\([a-zA-Z]+)/.exec(s.slice(i)); if (m) return one(m[1]); } const m = /^[-−+]?(?:\d+|[A-Z]{2,3}(?![a-z]))/.exec(s.slice(i)); if (m) { i += m[0].length; return [{ s: m[0] }]; } return s[i] ? [{ s: s[i++] }] : []; };
    const paren = () => { let d = 0, k = i; for (; k < s.length; k++) { if (s[k] === '(') d++; else if (s[k] === ')' && !--d) break; } if (k >= s.length) return group(); i++; const g = seq(')'); i++; return g; };
    const one = w => { i += w.length + 1; if (FR.has(w)) { const a = group(), b = group(); return [{ frac: [a, b] }]; } if (w === 'sqrt') { let n = null; if (s[i] === '[') { const e = s.indexOf(']', i); n = s.slice(i + 1, e); i = e + 1; } return [{ root: group(), n }]; } if (INT[w]) return [{ s: INT[w], solid: 1, int: 1 }]; if (BIG[w]) return [{ s: BIG[w], solid: 1, big: 1 }];
      if (TXT.has(w)) { while (s[i] === ' ') i++; if (s[i] !== '{') return []; const e = s.indexOf('}', i), t = s.slice(i + 1, e < 0 ? s.length : e); i = e < 0 ? s.length : e + 1; return [{ s: t }]; } if (w === 'binom' || w === 'dbinom' || w === 'tbinom') { const a = group(), b = group(); return [{ frac: [a, b], binom: 1 }]; } if (w === 'bar' || w === 'overline') return [{ bar: group() }]; if (OVER.has(w)) { while (s[i] === ' ') i++; let t = s[i] || ''; if (t === '{') { const e = s.indexOf('}', i); t = s.slice(i, e < 0 ? s.length : e + 1); } i += t.length; return [{ s: plain(`\\${w}${t[0] === '{' ? t : `{${t}}`}`) }]; } if (SKIP.has(w)) { if (s[i] === '.') i++; return []; } const next = s[i]; const t = plain('\\' + w); if (next === ' ' && /^[^a-zA-Z]$/u.test(t) && /[a-zA-Z0-9\\]/.test(s[i + 1] || '') && /[α-ωΑ-Ω∂∇]/.test(t)) i++; return [{ s: t }]; };
    while (i < s.length && s[i] !== end) {
      const c = s[i];
      if (c === '\\') { const m = /^\\([a-zA-Z]+)/.exec(s.slice(i)); if (m) { for (const n of one(m[1])) n.s != null && !n.solid ? add(n.s) : out.push(n); continue; } const n = s[i + 1]; i += 2; if (n && !'!'.includes(n)) add(',;: '.includes(n) ? ' ' : n); continue; }
      if ('∑∏'.includes(c)) { out.push({ s: c, solid: 1, big: 1 }); i++; continue; } if ('∫∬∭∮'.includes(c)) { out.push({ s: c, solid: 1, int: 1 }); i++; continue; }
      if (c === '{') { i++; const g = seq('}'); i++; out.push({ row: g }); continue; } if (c === '}') { i++; continue; }
      if ((c === '^' || c === '_') && (out.length || c === '^') && s[i + 1] != null && s[i + 1] !== ' ') {
        let p = out.at(-1); if (p && p.s != null && !p.solid) { const m = /(?:log|ln|lim|max|min|sup|inf|Var|Cov|[\s\S])$/u.exec(p.s), q = m ? m[0] : ''; if (!q.trim()) { add(c); i++; continue; } p.s = p.s.slice(0, -q.length); if (!p.s) out.pop(); p = { s: q, solid: 1 }; } else if (p) out.pop();
        const b = p?.base ? p : { base: p || { s: '' } }; i++; const g = c === '^' && s[i] === '(' ? paren() : group(); b[c === '^' ? 'up' : 'low'] = g; out.push(b); continue;
      }
      if (c === '&') { i++; add(' '); continue; } add(c); i++;
    } return out;
  }; return seq('\0');
}

// ctx: { T, wide, line } of the page maker. Gives { items, h, w } for a text with maths in it, wrapped to w. base: how far down the first line the words stand.
export function set(v, x, y, w, o, ctx) {
  const { T, wide, line } = ctx, ink = o.c || ctx.ink, mw = (t, z, x2 = {}) => wide(T(t, 0, 0, 1e5, { ...o, ...x2, size: z, align: 'left' }), t);
  const text = (t, z, x2) => ({ w: mw(t, z, x2), a: z * .86, d: z * .3, put: (X, Y) => t.trim() ? [T(t, X, Y - z * 1.08, mw(t, z, x2) + z, { ...o, ...x2, size: z, align: 'left' })] : [] });
  const row = l => ({ w: l.reduce((s, b) => s + b.w, 0), a: Math.max(0, ...l.map(b => b.a)), d: Math.max(0, ...l.map(b => b.d)), put: (X, Y) => l.flatMap(b => { const r = b.put(X, Y); X += b.w; return r; }) });
  function box(n, z) {
    if (n.row) return row(n.row.map(m => box(m, z)));
    if (n.binom) { const [p, q] = n.frac.map(g => row(g.map(m => box(m, Math.max(z * .8, 12))))), W = Math.max(p.w, q.w), e = z * .3, mid = z * .32, A = p.a + p.d + mid, D = q.a + q.d - mid, arc = (x, k, Y) => line([x + k * e * .75, Y - A, x + k * e * .2, Y - A * .62, x, Y - mid, x + k * e * .2, Y + D - (A - mid) * .38, x + k * e * .75, Y + D], ink, Math.max(1.6, z * .055)); return { w: W + e * 2 + z * .16, a: A, d: D, put: (X, Y) => [arc(X + z * .08, 1, Y), ...p.put(X + z * .08 + e + (W - p.w) / 2, Y - mid - p.d), ...q.put(X + z * .08 + e + (W - q.w) / 2, Y - mid + q.a), arc(X + z * .08 + e * 2 + W, -1, Y)] }; }
    if (n.frac) { const [p, q] = n.frac.map(g => row(g.map(m => box(m, Math.max(z * .82, 13))))), W = Math.max(p.w, q.w) + z * .3, mid = z * .32; return { w: W + z * .16, a: mid + z * .14 + p.d + p.a, d: q.a + q.d + z * .12 - mid, put: (X, Y) => [...p.put(X + z * .08 + (W - p.w) / 2, Y - mid - z * .1 - p.d), line([X + z * .08, Y - mid, X + z * .08 + W, Y - mid], ink, Math.max(1.6, z * .055)), ...q.put(X + z * .08 + (W - q.w) / 2, Y - mid + z * .1 + q.a)] }; }
    if (n.bar) { const g = row(n.bar.map(m => box(m, z))), t = z * (/^[a-zα-ω]*$/.test(n.bar.map(m => m.s ?? 'A').join('').replace(/[bdfhklt]/g, 'A')) ? .66 : .9); return { w: g.w, a: Math.max(g.a, t), d: g.d, put: (X, Y) => [...g.put(X, Y), line([X + z * .04, Y - t, X + g.w - z * .04, Y - t], ink, Math.max(1.6, z * .055))] }; }
    if (n.root) { const g = row(n.root.map(m => box(m, z))), l = z * .62, t = g.a + z * .1; return { w: g.w + l + z * .14, a: t + z * .06, d: g.d, put: (X, Y) => [line([X + z * .06, Y - z * .28, X + z * .2, Y - z * .36], ink, 1.8), line([X + z * .2, Y - z * .36, X + z * .36, Y + g.d * .6], ink, 2.4), line([X + z * .36, Y + g.d * .6, X + l * .94, Y - t], ink, 1.8), line([X + l * .94, Y - t, X + l + g.w + z * .08, Y - t], ink, 1.8), ...(n.n ? text(n.n, z * .5).put(X, Y - z * .5) : []), ...g.put(X + l, Y)] }; }
    if (n.base) {
      const s = z * .68, up = n.up && row(n.up.map(m => box(m, s))), low = n.low && row(n.low.map(m => box(m, s)));
      if (n.base.big) { const word = /[a-z]/.test(n.base.s), Z = word ? z : z * 1.35, B = text(n.base.s, Z, word ? {} : { b: false, font: 'sans' }), W = Math.max(B.w, up?.w || 0, low?.w || 0), dy = word ? 0 : z * .12, A = B.a * (word ? .8 : .94), DD = word ? z * .06 : B.d * .62; return { w: W + z * .22, a: A - dy + (up ? up.a + up.d : 0), d: DD + dy + (low ? low.a + low.d : 0), put: (X, Y) => [...B.put(X + (W - B.w) / 2, Y + dy), ...(up ? up.put(X + (W - up.w) / 2, Y + dy - A - up.d) : []), ...(low ? low.put(X + (W - low.w) / 2, Y + dy + DD + low.a) : [])] }; }
      const int = n.base.int, B = box(n.base, z), ry = int ? B.a - z * .05 : Math.max(z * .42, B.a - z * .42), ly = int ? B.d + z * .1 : Math.max(z * .2, B.d - z * .12); return { w: B.w + Math.max(up?.w || 0, low?.w || 0) + z * .05, a: Math.max(B.a, up ? ry + up.a : 0), d: Math.max(B.d, low ? ly + low.d : 0), put: (X, Y) => [...B.put(X, Y), ...(up ? up.put(X + B.w + z * .03, Y - ry) : []), ...(low ? low.put(X + B.w - (int ? z * .12 : 0), Y + ly) : [])] };
    }
    if (n.int) { const B = text(n.s, z * 1.45, { b: false, font: 'sans' }); return { w: B.w + z * .05, a: B.a * .9, d: B.d * 1.05, put: (X, Y) => B.put(X, Y + z * .16) }; }
    if (n.big) return box({ base: n }, z); return text(n.s, z);
  }
  const Z = o.size, items = [], G = ctx.row || 0; let Y = y, wmax = 0, first = null;
  for (const part of String(v).split('\n')) {
    if (!part.trim()) { Y += G || Z * .7; continue; }
    const atoms = parse(part).flatMap(n => n.s != null && !n.solid ? bits(n.s.replace(/\s*([=≤≥≈≠⇔⇒→]|<|>)\s*/g, ' $1 ')).map(s => ({ s })) : [n]).map(n => ({ n, b: box(n, Z) })), lines = [[]]; let W = 0;
    for (const a of atoms) { const sp = a.n.s != null && !a.n.s.trim(); if (W + a.b.w > w && lines.at(-1).length && !(a.n.s != null && /^[)\],.;:]/.test(a.n.s))) { lines.push([]); W = 0; if (sp) continue; } lines.at(-1).push(a); W += a.b.w; }
    for (const l of lines) { while (l.length && l.at(-1).n.s != null && !l.at(-1).n.s.trim()) l.pop(); if (!l.length) continue; const r = row(l.map(a => a.b)), up = Math.max(Z * 1.08, r.a + 3), base = G ? Z * 1.08 + Math.ceil(Math.max(0, up - Z * 1.08 - 4) / G) * G : up, h = G ? Math.ceil((base + Math.max(r.d - 6, 0)) / G) * G : Math.max(Z * 1.5, base + Math.max(r.d + 3, Z * .42)); first ??= base - Z * 1.08; items.push(...r.put(x + (o.align === 'center' ? Math.max(0, (w - r.w) / 2) : 0), Y + base)); wmax = Math.max(wmax, r.w); Y += h; }
  } return { items, h: Y - y, w: wmax, first: first || 0 }; // first: how much lower than usual the words of the first line stand
}
