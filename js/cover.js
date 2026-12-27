// The draft of a summary, held against the pages it was made from, before anything is drawn: which pages are hardly in it, and what is in it that no page says.
// Only what can be compared letter by letter is looked at (names, terms in Latin letters, numbers, and the longer Thai words), so the result is a hint for the AI, not a verdict.
const seg = window.Intl?.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const COMMON = new Set(`the and for are was were with from that this these those there their they have has had not but can may will which when where what who how why into than then its our you your his her she him one two three also such some any all each both more most many much other only over under between about after before because been being does did done used using use see figure fig table page pages http https www com org html pdf example examples note notes remark let define defined given following follows below above first second third new show shows shown here just like make made than very well while within without per via etc chapter section lecture class activity final summary slide slides`.split(' '));
const clean = s => String(s ?? '').normalize('NFKC').replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/g, '$1\u0e33').replace(/(?:figure|fig\.?|รูปที่|รูป|ภาพที่)\s*\d+(?:\.\d+)*/gi, ' ').replace(/https?:\/\/\S+|www\.\S+/g, ' ').replace(/[\u200b\u00ad]/g, '').replace(/(\d),(?=\d{3})/g, '$1').replace(/[‐‑–—−]/g, '-').replace(/[’‘]/g, "'");
const flat = s => clean(s).toLowerCase().replace(/[\s\-_'"().,:;/]+/g, '');
function terms(s) { // [as written, compared as]
  const t = clean(s), out = new Map(), add = w => { const k = flat(w); if (k.length > 1 && !out.has(k)) out.set(k, w.trim()); };
  for (const m of t.matchAll(/(?<![A-Za-z0-9])[A-Za-z][A-Za-z0-9]*(?:[-'][A-Za-z0-9]+)*/g)) { const w = m[0], first = /(^|[\n.!?•●:])\s*$/.test(t.slice(Math.max(0, m.index - 3), m.index)); if (COMMON.has(w.toLowerCase()) || w.length < 3 && !/[A-Z].*[A-Z0-9]/.test(w)) continue; if (/[A-Z0-9]/.test(first ? w.slice(1) : w) || /^\s*[(:]/.test(t.slice(m.index + w.length, m.index + w.length + 2)) || /\(\s*$/.test(t.slice(Math.max(0, m.index - 2), m.index))) add(w); }
  for (const m of t.matchAll(/(?<![\w.])\d+(?:\.\d+)?%?(?![\w])/g)) if (m[0].replace(/\D/g, '').length > 1) add(m[0]);
  return out;
}
const thai = s => { const n = new Map(); if (seg) for (const { segment: w, isWordLike } of seg.segment(clean(s))) if (isWordLike && w.length > 4 && /^[\u0e00-\u0e7f]+$/.test(w)) n.set(w, (n.get(w) || 0) + 1); return n; };
export const words = blocks => blocks.map(b => [b.title, b.text, ...(b.items || []), ...(b.header || []), ...(b.rows || []).flat(), ...(b.values || []), ...(b.cards || []).flatMap(c => [c.title, c.text, ...(c.items || [])])].filter(v => v != null).join('\n')).join('\n');

// pages: [{ number, text }]. Gives { thin: [{ page, missing }], new_numbers }, or null when the draft holds up.
export function check(pages, blocks, title = '') {
  const draft = title + '\n' + words(blocks), D = flat(draft), all = pages.map(p => p.text).join('\n'), A = flat(all), many = pages.length, seen = new Map(), T = pages.map(p => [terms(p.text), thai(p.text)]);
  for (const [a, b] of T) for (const k of new Set([...a.keys(), ...b.keys()])) seen.set(k, (seen.get(k) || 0) + 1);
  const rare = k => seen.get(k) <= Math.max(2, many / 5), thin = [];
  pages.forEach((p, i) => { const [a, b] = T[i], l = [...a].filter(([k]) => rare(k)).map(([k, w]) => [w, D.includes(k), 1]), th = [...b].filter(([k, n]) => rare(k) && (n > 1 || k.length > 6)).sort((q, r) => r[1] - q[1]).slice(0, 14).map(([k]) => [k, D.includes(flat(k)), .5]), s = [...l, ...th], sum = s.reduce((v, x) => v + x[2], 0); if (sum < 3) return; const got = s.reduce((v, x) => v + (x[1] ? x[2] : 0), 0) / sum; if (got < .45) thin.push({ page: p.number, in_draft: Math.round(got * 100) + '%', missing: [...l, ...th].filter(x => !x[1]).slice(0, 12).map(x => x[0]).join(', ') }); });
  const odd = [...terms(draft)].filter(([k]) => /\d{2}/.test(k) && !A.includes(k)).map(([, w]) => w).slice(0, 12);
  return thin.length || odd.length ? { thin: thin.slice(0, 16), ...(odd.length ? { not_on_any_page: odd } : {}) } : null;
}
