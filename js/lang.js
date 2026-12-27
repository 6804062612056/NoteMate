// The language of the screen. The app is written in Thai. With English chosen, every Thai text that appears is looked up in en.js and put in its place before it is painted, so no other file has to know about it.
// What the person wrote (names, notes, chats) is never touched. A text missing from en.js stays in Thai.
import { S, on, saveSettings } from './store.js';
const KEY = 'cn_lang', THAI = /[\u0e00-\u0e7f]/, ATTRS = ['aria-label', 'title', 'placeholder'];
const OWN = '.nm,.tn,.md,.me,.cover,.dotx,textarea,script,style,[data-asis]'; // holds words of the person
const kept = () => { try { return localStorage[KEY]; } catch { return ''; } };
export const chosen = () => (S.settings.language || kept()) === 'en' ? 'en' : 'th';
export let now = 'th'; let exact = null, loading = null, forms = [], watch = null, seen = new Map(), was = new WeakMap(), touched = new Set();
export const locale = () => now === 'en' ? 'en-GB' : 'th-TH';

const load = () => loading ||= read().catch(e => { loading = null; throw e; });
async function read() {
  const [{ TEXT }, Stickers] = await Promise.all([import('./en.js'), import('./stickers.js')]); exact = new Map(); const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const p of Stickers.PACKS) for (const s of p.items) { const w = s.id.split('/')[1].replace(/-/g, ' '); exact.set(s.name, w[0].toUpperCase() + w.slice(1)); } // a sticker is called by its id
  for (const l of TEXT.split('\n')) { const i = l.indexOf('=>'); if (i < 1) continue; let k = l.slice(0, i), v = l.slice(i + 2); if (!/\{\d\}/.test(k)) { exact.set(k, v); if (!k.endsWith(' ')) continue; k += '{1}'; v += '{1}'; }
    const order = [], re = esc(k).replace(/\\\{(\d)\\\}/g, (_, n) => { order.push(n); return '([\\s\\S]*?)'; }); forms.push({ re: new RegExp(`^${re}$`), v, order, size: k.replace(/\{\d\}/g, '').replace(/[^\u0e00-\u0e7f]/g, '').length, first: k.startsWith('{'), k }); }
  forms.sort((a, b) => b.size - a.size);
}
// The English of one text, or the text itself. Also for the few names that the app gives to new things.
export function t(s) {
  if (now !== 'en' || !s || !THAI.test(s)) return s; let v = seen.get(s); if (v === undefined) { v = find(s); if (seen.size > 4000) seen.clear(); seen.set(s, v); } return v;
}
function find(s, deep = 0) {
  if (exact.has(s)) return exact.get(s); const bare = s.trim(); if (!bare) return s; if (bare !== s) { const v = find(bare, deep); return v === bare ? s : s.replace(bare, () => v); } if (deep > 3) return s;
  const dots = s.includes(' · '); if (dots && !forms.some(f => f.k.includes(' · ') && f.re.test(s))) { const l = s.split(' · '), o = l.map(x => find(x, deep + 1)); return o.join(' · '); }
  for (const f of forms) {
    if (dots && !f.k.includes(' · ')) continue; const m = f.re.exec(s); if (!m) continue; let loose = false; const got = {};
    f.order.forEach((n, i) => { const c = m[i + 1], quoted = new RegExp(`[“"]\\{${n}\\}[”"]`).test(f.k); got[n] = quoted || !THAI.test(c) ? c : find(c, deep + 1); if (!quoted && THAI.test(got[n])) loose = true; });
    if (loose && (f.first || f.size < 3)) continue; return f.v.replace(/\{(\d)\}/g, (_, n) => got[n] ?? '').trim().replace(/(^|[^\d.,])1 (page|notebook|item|picture|file|place|step|chat|group)s\b/g, '$1' + '1 $2');
  }
  return s;
}
const mine = e => e?.closest?.(OWN) && !e.closest('.mh :is([data-id^=like],[data-id=fold])');
function text(n) { const s = n.data; if (!THAI.test(s) || was.get(n)?.en === s || mine(n.parentElement)) return; const v = t(s); if (v !== s) { was.set(n, { th: s, en: v }); touched.add(new WeakRef(n)); n.data = v; } }
function attr(e, a) { const s = e.getAttribute(a); if (!s || !THAI.test(s)) return; const o = was.get(e) || {}; if (o[a]?.en === s) return; const v = t(s); if (v !== s) { o[a] = { th: s, en: v }; if (!was.has(e)) touched.add(new WeakRef(e)); was.set(e, o); e.setAttribute(a, v); } }
function walk(root) {
  if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return; for (const a of ATTRS) attr(root, a);
  const w = document.createTreeWalker(root, 5); for (let n; (n = w.nextNode());) if (n.nodeType === 3) text(n); else for (const a of ATTRS) attr(n, a);
  if (touched.size > 6000) for (const r of touched) if (!r.deref()?.isConnected) touched.delete(r);
}
function back() { for (const r of touched) { const n = r.deref(), o = n && was.get(n); if (!o) continue; if (n.nodeType === 3) { if (n.data === o.en) n.data = o.th; } else for (const a in o) if (n.getAttribute(a) === o[a].en) n.setAttribute(a, o[a].th); } touched.clear(); was = new WeakMap(); }
export async function use(l = chosen()) {
  try { localStorage[KEY] = l; } catch { /* no storage */ } if (l === now) return; if (l === 'en') { try { await load(); } catch (e) { return console.warn('language', e); } if (chosen() !== l || now === l) return; }
  now = l; document.documentElement.lang = l; watch?.disconnect(); if (l !== 'en') return back(); walk(document.body);
  watch = new MutationObserver(ms => { for (const m of ms) if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') text(m.target); else attr(m.target, m.attributeName); });
  watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export const set = l => { saveSettings({ language: l }); return use(l); };
export const start = () => { on('settings', () => use()); return use(); };
// The names on the screen inside a longer text, as in the instructions of the AI: whole words only.
export function names(s) { if (now !== 'en') return s; const l = [...exact.keys()].filter(k => k.length > 1 && k === k.trim() && THAI.test(k)).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return s.replace(new RegExp(`(?<![\\u0e00-\\u0e7f])(${l.join('|')})(?![\\u0e00-\\u0e7f])`, 'g'), k => exact.get(k)); }
