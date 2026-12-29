// Shows an AI reply written in Markdown as formatted text. It builds elements and never HTML, so a reply cannot bring in markup, scripts or pictures of its own.
import { h } from './ui.js';
import { plainChat } from './tex.js';
import { maths, take } from './maths.js';
import { code as codeBox } from './code.js';
let sums = []; // the formulas of the text at hand

const RE = /(`+)([\s\S]+?)\1(?!`)|\\([\\`*_{}[\]()#+\-.!|~>$])|!?\[([^\]\n]*)\]\((\S+?)(?:\s+"[^"]*")?\)|\*\*\*(?=\S)([^\n]+?)\*\*\*|\*\*([^\n]+?\*?)\*\*|(?<![\p{L}\p{N}_])__([^\n]+?)__(?![\p{L}\p{N}_])|~~(?=\S)([^\n]+?)~~|\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_\n]+?)_(?![\p{L}\p{N}_])|(https?:\/\/[^\s<>"')\]*]+)|<br\s*\/?>|\n|\ue000(\d+)\ue001|<(sub|sup|kbd|mark|u)>([^<\n]*)<\/\14>|==(?=\S)([^\n=]+?)==/giu;
const link = (url, kids) => /^https?:\/\//i.test(url) ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, kids) : h('span', null, kids);
function inline(s) {
  const out = []; let at = 0;
  for (const m of s.matchAll(RE)) {
    const [all, , code, esc, text, url, both, bold, bold2, gone, it, it2, auto, sum, tag, held, lit] = m; if (m.index > at) out.push(s.slice(at, m.index)); at = m.index + all.length;
    if (code != null) out.push(h('code', null, code.trim() || code)); else if (esc) out.push(esc); else if (url) out.push(link(url, inline(text || url)));
    else if (both) out.push(h('strong', null, h('em', null, inline(both)))); else if ((bold ?? bold2)?.trim()) out.push(h('strong', null, inline((bold ?? bold2).trim())));
    else if (gone) out.push(h('s', null, inline(gone))); else if (it ?? it2) out.push(h('em', null, inline(it ?? it2)));
    else if (sum) { const x = sums[+sum]; if (x) out.push(maths(...x)); } else if (tag) out.push(h(tag.toLowerCase(), null, inline(held))); else if (lit) out.push(h('mark', null, inline(lit)));
    else if (auto) { const end = /[.,;:!?]*$/.exec(auto)[0], u = auto.slice(0, auto.length - end.length); out.push(link(u, u), end); } else if (all === '\n' || all[0] === '<') out.push(h('br')); else out.push(all);
  }
  if (at < s.length) out.push(s.slice(at)); return out;
}
const ITEM = /^(\s*)([-*+•]|\d{1,3}[.)])\s+(.*)$/, wide = s => s.replace(/\t/g, '    '), rule = l => /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);
const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')), split = l => l != null && l.includes('-') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l);
function list(ls) { // lines of one list: deeper indented lines belong to the item above them
  const first = ITEM.exec(ls[0]), depth = first[1].length, num = /\d/.test(first[2]), items = [];
  for (const l of ls) { const m = ITEM.exec(l); if (m && m[1].length <= depth + 1) items.push([m[3]]); else items.at(-1).push(l); }
  return h(num ? 'ol' : 'ul', num && parseInt(first[2]) !== 1 ? { start: String(parseInt(first[2])) } : null, items.map(([t, ...rest]) => {
    const box = /^\[([ xX])\]\s+/.exec(t), cut = Math.min(...rest.filter(l => l.trim()).map(l => /^\s*/.exec(l)[0].length), 99);
    return h('li', box ? { class: 'todo' } : null, box ? (box[1] === ' ' ? '☐ ' : '☑ ') : null, inline(box ? t.slice(box[0].length) : t), rest.length ? blocks(rest.map(l => l.slice(cut))) : null);
  }));
}
function blocks(ls) {
  const out = []; let i = 0;
  const starts = k => { const l = ls[k]; return !l.trim() || /^\s*(```|~~~)/.test(l) || /^\s{0,3}#{1,6}\s/.test(l) || /^\s{0,3}>/.test(l) || rule(l) || ITEM.test(l) || (l.includes('|') && split(ls[k + 1])); };
  while (i < ls.length) {
    const l = ls[i]; let m;
    if (!l.trim()) i++;
    else if (m = /^\s*(```|~~~)/.exec(l)) { const body = []; i++; while (i < ls.length && !ls[i].trim().startsWith(m[1])) body.push(ls[i++]); i++; out.push(codeBox(body.join('\n'), /^\s*(?:```|~~~)\s*([\w+#-]*)/.exec(l)[1])); }
    else if (m = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l)) { out.push(h(['h2', 'h2', 'h3'][m[1].length - 1] || 'h4', null, inline(m[2]))); i++; }
    else if (rule(l)) { out.push(h('hr')); i++; }
    else if (/^\s{0,3}>/.test(l)) { const body = []; while (i < ls.length && /^\s{0,3}>/.test(ls[i])) body.push(ls[i++].replace(/^\s{0,3}>\s?/, '')); out.push(h('blockquote', null, blocks(body))); }
    else if (l.includes('|') && split(ls[i + 1])) { const head = cells(l), rows = [], side = cells(ls[i + 1]).map(c => /^:-+:$/.test(c) ? { style: 'text-align:center' } : /-:$/.test(c) ? { style: 'text-align:right' } : null); i += 2; while (i < ls.length && ls[i].trim() && ls[i].includes('|')) rows.push(cells(ls[i++])); const names = head.map(c => { const e = h('span', null, inline(c)); return e.textContent; }); out.push(h('div', { class: 'tbl' }, h('table', head.length > 3 ? { class: 'many' } : null, h('thead', null, h('tr', null, head.map((c, k) => h('th', side[k], inline(c))))), h('tbody', null, rows.map(r => h('tr', null, head.map((_, k) => h('td', { ...side[k], 'data-h': names[k] || null }, h('div', null, inline(r[k] || ''))))))))));
    } else if (m = ITEM.exec(l)) {
      const body = [l], num = /\d/.test(m[2]); i++;
      for (; i < ls.length; i++) { const n = ITEM.exec(ls[i]), deep = /^\s*/.exec(ls[i])[0].length > m[1].length + 1; if (!ls[i].trim()) { const next = ls[i + 1], k = next && ITEM.exec(next); if (next && (/^\s/.test(next) && /^\s*/.exec(next)[0].length > m[1].length + 1 || k && /\d/.test(k[2]) === num)) { body.push(''); continue; } break; } if (deep || n && /\d/.test(n[2]) === num && !rule(ls[i])) body.push(ls[i]); else break; }
      out.push(list(body));
    } else { const body = [l]; i++; while (i < ls.length && !starts(i)) body.push(ls[i++]); out.push(h('p', null, inline(body.map(x => x.trim()).join('\n')))); }
  }
  return out;
}
export function md(text, live) { // live: more is coming, so a bold run that is still open shows as bold already
  let [s, l] = take(text, live); sums = l; s = wide(plainChat(s).replace(/\r\n?/g, '\n')); if (live) { s = s.replace(/(^|[^*])\*{1,2}$/, '$1'); const last = s.slice(s.lastIndexOf('\n') + 1); if ((last.match(/\*\*/g) || []).length % 2) s += '**'; }
  return blocks(s.split('\n'));
}
