// What the store has, and what of it the person has taken. Everything is free. A list of ids for each kind is kept in the settings (shop_fonts and so on), so it follows the account to other devices.
// Taking something puts it among the choices of the app; what is in use already stays in use, taken or not.
import { S, saveSettings } from './store.js';
import * as Fonts from './fonts.js';
import * as Papers from './papers.js';
import * as Looks from './looks.js';
import * as Stickers from './stickers.js';
import { shift } from './tidy.js';

// Sets of colours. main: the five for the bar; the colour panel shows them with a darker and a lighter one of each. marker: five that text can be read through
const P = (id, name, main, marker) => ({ id, name, main, marker, pen: [...main, ...[-.17, .17].flatMap(by => main.map(c => shift(c, by)))] });
export const COLORS = [
  P('lecture', 'จดเลกเชอร์', ['#1d2433', '#1f4fd8', '#c62828', '#00796b', '#b45309'], ['#fff176', '#b3e5fc', '#ffcdd2', '#c8e6c9', '#ffe0b2']),
  P('pastel', 'พาสเทล', ['#5a7fd6', '#d9688f', '#3f9c82', '#d98436', '#8e6fcf'], ['#cfe0ff', '#ffd6e4', '#c9f2e3', '#ffe3c2', '#e5d9ff']),
  P('candy', 'ลูกกวาด', ['#d42a80', '#7b3fe4', '#0d8bd9', '#e0562b', '#1b9e77'], ['#ffb3dd', '#d9c2ff', '#b0e5ff', '#ffd0b5', '#baf5d9']),
  P('ocean', 'ท้องทะเล', ['#0b3c7d', '#0077b6', '#008c95', '#2a9d8f', '#e07a5f'], ['#b9e3ff', '#a8f0ee', '#c8f7dc', '#ffe0cc', '#d6dcff']),
  P('sunset', 'พระอาทิตย์ตก', ['#6a1b5d', '#b5305f', '#d94f30', '#d97a0b', '#3d2c6e'], ['#ffd0b0', '#ffc2cf', '#ffe08a', '#f0c6f2', '#ffb8a0']),
  P('forest', 'ป่าฝน', ['#1f4d2e', '#3c7a3f', '#6b7f1c', '#8a5a2b', '#1d6a6a'], ['#cdeeb0', '#e3f29b', '#b8ecd0', '#f0e2b0', '#c2e8e8']),
  P('earth', 'เอิร์ธโทน', ['#7a4a2b', '#a65e2e', '#5e6b35', '#8a6f2a', '#4f5d63'], ['#ecd9bf', '#f3cfae', '#d8dfb3', '#f0e0a0', '#d3dde0']),
  P('retro', 'เรโทร', ['#264653', '#2a9d8f', '#b8860b', '#d9682b', '#c8402b'], ['#ffe39a', '#ffc9a3', '#b4e5dc', '#f7b5a8', '#cfd8dc']),
  P('neon', 'นีออน', ['#0a47ff', '#e6007e', '#00a651', '#ff5a00', '#8f00ff'], ['#e6ff00', '#00f5d4', '#ff7ae0', '#ffb300', '#7df9ff']),
  P('mono', 'ขาวดำ', ['#111111', '#3d3d3d', '#6b6b6b', '#8f8f8f', '#1f3a5f'], ['#e8e8e8', '#d4d4d4', '#f3efe2', '#dfe6ee', '#c6c6c6']),
];
export const KINDS = { stickers: 'สติกเกอร์', papers: 'กระดาษ', colors: 'ชุดสี', themes: 'ธีม', fonts: 'ฟอนต์' };
// What comes with the app
const WITH = { stickers: [], papers: Object.keys(Papers.GROUPS[0][1]), colors: [], themes: ['classic', 'ink', 'sakura', 'mint', 'ocean', 'night'], fonts: ['Anuphan', 'Sarabun', 'Noto Serif Thai', 'Mali', 'Inter', 'Caveat', 'JetBrains Mono'] };
const EVERY = { stickers: Stickers.PACKS.map(p => [p.id, p.name]), papers: Object.entries(Papers.PAPERS), colors: COLORS.map(c => [c.id, c.name]), themes: Looks.THEMES.map(t => [t.id, t.name]), fonts: Fonts.NAMES.map(n => [n, n]) };
const NAMES = Object.fromEntries(Object.entries(EVERY).map(([k, l]) => [k, new Map(l)])), key = kind => 'shop_' + kind;
export const list = kind => EVERY[kind].filter(([id]) => !WITH[kind].includes(id)), nameOf = (kind, id) => NAMES[kind].get(id);
export const taken = kind => { const l = S.settings[key(kind)]; return Array.isArray(l) ? l.filter(id => NAMES[kind].has(id) && !WITH[kind].includes(id)) : []; };
export const has = (kind, id) => WITH[kind].includes(id) || taken(kind).includes(id);
// By id, or by the name on the screen
export const find = (kind, v) => { const s = String(v ?? '').trim().toLowerCase(); return EVERY[kind].find(([id, name]) => id.toLowerCase() === s || name.toLowerCase() === s)?.[0] || null; };
export async function get(kind, ids) { // a font is really fetched; the rest is drawn by the app
  const bad = []; if (kind === 'fonts') await Promise.all(ids.map(async f => { if (!await Fonts.fetched(f)) bad.push(f); }));
  const good = ids.filter(id => !bad.includes(id) && NAMES[kind].has(id)); if (good.length) saveSettings({ [key(kind)]: [...new Set([...taken(kind), ...good])] }); if (bad.length) throw new Error(`โหลดฟอนต์ ${bad.join(', ')} ไม่ได้ ลองใหม่เมื่อมีเน็ต`); return good;
}
export function drop(kind, ids) { saveSettings({ [key(kind)]: taken(kind).filter(id => !ids.includes(id)) }); }
export const packs = () => { const l = taken('stickers'); return Stickers.PACKS.filter(p => l.includes(p.id)); };
export const colors = () => { const l = taken('colors'); return COLORS.filter(p => l.includes(p.id)); };
