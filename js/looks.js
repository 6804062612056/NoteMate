// The looks of the library, the settings and the page of tokens. The pages written on keep their own plain look.
// A style is five colours for light and five for dark, a font, corners and a background. The person's changes to it are kept in the settings as home, so every device looks the same.
import { S } from './store.js';
import * as Fonts from './fonts.js';

export const PATTERNS = { plain: 'เรียบ', dots: 'จุด', grid: 'ตาราง', lines: 'เส้นบรรทัด', glow: 'ไล่สี', bubbles: 'วงกลม', weave: 'ลายเฉียง' };
export const CORNERS = { square: 'เหลี่ยม', soft: 'มนนิด', round: 'มน', pill: 'กลมมาก' };
export const CARDS = { s: 'เล็ก', m: 'กลาง', l: 'ใหญ่' };
const R = { square: [2, 3, 4], soft: [10, 14, 18], round: [16, 20, 24], pill: [22, 28, 32] }, WIDTH = { s: 112, m: 150, l: 205 }; // R: controls, cards, windows
// l and d: [page, side, words on the side, words, main colour]
const T = (id, name, l, d, font = 'Anuphan', round = 'soft', bg = 'plain') => ({ id, name, l, d, font, round, bg });
export const THEMES = [
  T('classic', 'คลาสสิก', ['#ffffff', '#ffd43b', '#16181f', '#16181f', '#2447f9'], ['#191a1f', '#24252b', '#f1f1ee', '#f1f1ee', '#ffd43b']),
  T('ink', 'มินิมอล', ['#ffffff', '#f5f5f4', '#151515', '#151515', '#151515'], ['#121212', '#1b1b1b', '#efefef', '#efefef', '#f4f4f4'], 'IBM Plex Sans Thai', 'square'),
  T('formal', 'ทางการ', ['#ffffff', '#1f2d4d', '#ffffff', '#1b2233', '#1f4b99'], ['#14171f', '#1b2540', '#e6ebf7', '#e8ebf2', '#8db4ff'], 'Sarabun', 'square'),
  T('sakura', 'ซากุระ', ['#fff6f8', '#ffd0dc', '#5a2036', '#3d1f2a', '#d6336c'], ['#24181d', '#3a222c', '#ffdbe5', '#f8e8ed', '#ff8fb1'], 'Mali', 'pill', 'bubbles'),
  T('candy', 'ลูกกวาด', ['#fffdf3', '#ffe066', '#4a2c5e', '#3c2a4d', '#d42a80'], ['#221a29', '#3b2a4a', '#ffe27a', '#f6ebfa', '#ff86c2'], 'Itim', 'pill', 'dots'),
  T('lavender', 'ลาเวนเดอร์', ['#f9f6ff', '#dccffa', '#35225f', '#2a2140', '#6f42c1'], ['#1b1726', '#2c2342', '#e6dbff', '#ece7f7', '#b79bff'], 'Prompt', 'round', 'glow'),
  T('mint', 'มินต์', ['#f3fbf7', '#bfead6', '#0f3d2e', '#14302a', '#0b7a5b'], ['#12201c', '#1a3029', '#c9f2e1', '#e4f3ed', '#5fd6ac'], 'Anuphan', 'round', 'dots'),
  T('ocean', 'ทะเล', ['#f1f8fd', '#0b4f7d', '#ffffff', '#0f2a3d', '#0069b4'], ['#0d1a26', '#0a2a42', '#d7ecfb', '#e2eef7', '#5cb8ff'], 'Kanit', 'round', 'glow'),
  T('forest', 'ป่าสน', ['#f7f6ef', '#2f4a38', '#f4f1e2', '#24301f', '#3d6b35'], ['#161c16', '#1f2e23', '#dfe8d6', '#e6ebdf', '#93c47d'], 'Noto Serif Thai', 'soft'),
  T('library', 'ห้องสมุดเก่า', ['#fbf5e9', '#6b3f2a', '#fff3df', '#3a2a1f', '#9a4a1c'], ['#211a15', '#3a261b', '#f5e3cc', '#f0e4d4', '#e8a06a'], 'Trirong', 'square', 'lines'),
  T('cocoa', 'โกโก้', ['#fbf6f1', '#d9bfa5', '#3e2616', '#3b2a20', '#8a5230'], ['#1f1814', '#33261d', '#ecd6c0', '#efe4da', '#d9a273'], 'Bai Jamjuree', 'round'),
  T('sunset', 'พระอาทิตย์ตก', ['#fff7f0', '#ff9a62', '#3d1405', '#40241a', '#c8401a'], ['#231613', '#47241b', '#ffd9c4', '#f9e7de', '#ff9466'], 'Prompt', 'round', 'glow'),
  T('night', 'กลางคืน', ['#eef0fb', '#20264d', '#e8ebff', '#1a1f3d', '#4453d6'], ['#0c0e1c', '#14183a', '#dfe3ff', '#e4e7fb', '#8f9dff'], 'Kanit', 'soft', 'dots'),
  T('blueprint', 'พิมพ์เขียว', ['#eef4fb', '#1c56a5', '#ffffff', '#122c4f', '#1c56a5'], ['#0d2344', '#0a1b36', '#cfe2ff', '#dbe8ff', '#8cc0ff'], 'Chakra Petch', 'square', 'grid'),
  T('graph', 'กระดาษกราฟ', ['#fdfdf8', '#dfeee0', '#1f3a2a', '#22302a', '#c93a27'], ['#17191a', '#212826', '#dcebdf', '#e9ece8', '#ff8a73'], 'Niramit', 'soft', 'grid'),
  T('terminal', 'เทอร์มินัล', ['#f4f6f2', '#101810', '#8df58d', '#10200f', '#1c7a2e'], ['#070b07', '#0c140c', '#7dff8a', '#c9f7cc', '#5dff70'], 'Chakra Petch', 'square', 'lines'),
  T('matcha', 'มัทฉะ', ['#f8faf0', '#b7c98b', '#2c3a14', '#2a3018', '#5c7d2a'], ['#181c12', '#2c3620', '#e0eac4', '#e8edda', '#a9cc6a'], 'K2D', 'round', 'bubbles'),
  T('milktea', 'ชานม', ['#fdf7f0', '#e6c7a5', '#45291a', '#3c2a20', '#b0633a'], ['#201915', '#3a2a20', '#f3dcc4', '#f2e7dc', '#e0a27a'], 'Mali', 'pill', 'dots'),
  T('berry', 'สตรอว์เบอร์รี', ['#fff5f5', '#d93a40', '#ffffff', '#3f1a1c', '#c62a3a'], ['#231415', '#4a1c20', '#ffd9da', '#f9e6e6', '#ff8b90'], 'Itim', 'pill', 'bubbles'),
  T('cyber', 'ไซเบอร์', ['#f4f3fb', '#1b1038', '#7df9ff', '#1a1430', '#a0148c'], ['#0d0a1c', '#170f33', '#7df9ff', '#e9e6ff', '#ff5fd2'], 'Chakra Petch', 'square', 'grid'),
];

// ---------- colours ----------
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hex = v => '#' + v.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
const lum = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const best = on => contrast('#15161b', on) >= contrast('#ffffff', on) ? '#15161b' : '#ffffff';
const clear = (c, ...on) => { const to = best(on[0]); for (let k = 0; k <= 1; k += .06) { const v = mix(c, to, k); if (on.every(o => contrast(v, o) >= 4.6)) return v; } return to; }; // the nearest shade of c that can be read there
function shades([page, side, sideInk, ink, main], own, dark) { // every colour that the style sheet uses
  if (own.page) page = dark ? lum(own.page) > .12 ? mix(own.page, '#101116', .86) : own.page : lum(own.page) < .35 ? mix(own.page, '#ffffff', .87) : own.page; /* so that light is light and dark is dark whatever colour is picked */ if (own.side) { side = dark && lum(own.side) > .3 ? mix(own.side, '#101116', .7) : own.side; sideInk = best(side); } if (own.accent) main = own.accent;
  if (contrast(ink, page) < 7) ink = best(page); const deep = lum(page) < .18, card = deep ? mix(page, '#ffffff', .055) : mix(page, lum(page) > .985 ? ink : '#ffffff', lum(page) > .985 ? .035 : .72), field = mix(page, ink, .07), tint = mix(page, main, deep ? .2 : .13), blue = clear(main, page, card, tint);
  let on = mix(side, lum(sideInk) < .18 ? '#ffffff' : sideInk, lum(sideInk) < .18 ? .62 : .17); if (contrast(on, sideInk) < 4.5) on = mix(side, '#000000', .22); // the row in use, still easy to read
  return { bg: page, ink: ink, soft: clear(mix(ink, page, .36), page, card, field), line: mix(page, ink, .15), field, card, tint, blue, 'on-blue': best(blue), fill: main, 'on-fill': best(main), shelf: side, 'shelf-ink': sideInk, 'shelf-on': on, red: deep ? '#ff8a85' : clear('#c8201f', page, card) };
}

// A style by its id, by its Thai name, or by the colour or mood that people call it by.
const CALLED = { green: 'mint', เขียว: 'mint', ป่า: 'forest', blue: 'ocean', น้ำเงิน: 'ocean', ฟ้า: 'ocean', pink: 'sakura', ชมพู: 'sakura', cute: 'candy', น่ารัก: 'candy', pastel: 'lavender', พาสเทล: 'lavender', purple: 'lavender', ม่วง: 'lavender', orange: 'sunset', ส้ม: 'sunset', brown: 'cocoa', น้ำตาล: 'cocoa', minimal: 'ink', black: 'ink', ดำ: 'ink', yellow: 'classic', เหลือง: 'classic', default: 'classic', เดิม: 'classic', vintage: 'library', space: 'night', อวกาศ: 'night', hacker: 'terminal', red: 'berry', แดง: 'berry', neon: 'cyber', นีออน: 'cyber', ชาเขียว: 'matcha' };
export const named = v => { const s = String(v ?? '').trim().toLowerCase().replace(/^(ธีม|สี)\s*/, ''); return s ? THEMES.find(t => t.id === s || t.name === s)?.id || CALLED[s] || null : null; };

// ---------- what is chosen ----------
const KEYS = ['accent', 'side', 'page', 'bg', 'font', 'round'], valid = (k, v) => k === 'bg' ? v in PATTERNS : k === 'round' ? v in CORNERS : k === 'font' ? Fonts.THAI.has(v) : /^#[0-9a-f]{6}$/i.test(v);
const kept = () => S.settings.home || {}, themeOf = id => THEMES.find(t => t.id === id) || THEMES[0];
export function now() { const o = kept(), t = themeOf(o.theme), own = Object.fromEntries(KEYS.filter(k => o[k] && valid(k, o[k])).map(k => [k, o[k]])); return { style: t.id, name: t.name, bg: t.bg, font: t.font, round: t.round, ...own, card: o.card in CARDS ? o.card : 'm', view: o.view === 'list' ? 'list' : 'grid', changed: Object.keys(own).length > 0 }; }
// The settings after a change, or null when there is none. Another style brings everything of its own. '' puts one thing back to that of the style.
export function change(a, from = kept()) {
  const l = Object.entries(a).filter(([, v]) => v !== undefined); if (!l.length) return null; const o = { ...from };
  if (a.style) { for (const k of KEYS) delete o[k]; o.theme = themeOf(a.style).id; } for (const [k, v] of l) if (k !== 'style') { if (v === '') delete o[k]; else o[k] = v; } return o;
}
export function vars(id, own = {}) {
  const t = themeOf(id), l = shades(t.l, own), d = shades(t.d, own, true), r = R[own.round || t.round], v = {}; for (const k in l) v['--' + k] = l[k] === d[k] ? l[k] : `light-dark(${l[k]},${d[k]})`;
  v['--r1'] = r[0] + 'px'; v['--r2'] = r[1] + 'px'; v['--r3'] = r[2] + 'px'; v['--font'] = Fonts.css(Fonts.keyOf(own.font || t.font)); return v;
}
export function dress(el, id, own) { const n = now(); for (const [k, v] of Object.entries(vars(id || n.style, id ? own : n))) el.style.setProperty(k, v); el.style.setProperty('--cardw', WIDTH[n.card] + 'px'); el.dataset.bg = id ? own?.bg || themeOf(id).bg : n.bg; el.classList.add('themed'); return el; }
export function paint(el) { const { '--font': _, ...v } = vars(now().style, now()); for (const k in v) el.style.setProperty(k, v[k]); } // the colours and corners alone
export function undress(el) { for (const k of [...el.style]) if (k.startsWith('--')) el.style.removeProperty(k); el.classList.remove('themed'); delete el.dataset.bg; }
