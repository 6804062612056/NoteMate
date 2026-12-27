// What the store has, and what of it the person has taken. Everything is free. A list of ids for each kind is kept in the settings (shop_papers and so on), so it follows the account to other devices.
// Taking something puts it among the choices of the app; what is in use already stays in use, taken or not.
import { S, saveSettings } from './store.js';
import * as Papers from './papers.js';
import * as Looks from './looks.js';
import * as Stickers from './stickers.js';

export const KINDS = { stickers: 'สติกเกอร์', papers: 'กระดาษ', themes: 'ธีม' };
// What comes with the app
const WITH = { stickers: [], papers: Object.keys(Papers.GROUPS[0][1]), themes: ['classic'] };
const EVERY = { stickers: Stickers.PACKS.map(p => [p.id, p.name]), papers: Object.entries(Papers.PAPERS), themes: Looks.THEMES.map(t => [t.id, t.name]) };
const NAMES = Object.fromEntries(Object.entries(EVERY).map(([k, l]) => [k, new Map(l)])), key = kind => 'shop_' + kind;
export const list = kind => EVERY[kind].filter(([id]) => !WITH[kind].includes(id)), nameOf = (kind, id) => NAMES[kind].get(id);
export const taken = kind => { const l = S.settings[key(kind)]; return Array.isArray(l) ? l.filter(id => NAMES[kind].has(id) && !WITH[kind].includes(id)) : []; };
export const own = (kind, id) => WITH[kind].includes(id); // came with the app, so it cannot be taken out
export const has = (kind, id) => WITH[kind].includes(id) || taken(kind).includes(id);
// By id, or by the name on the screen
export const find = (kind, v) => { const s = String(v ?? '').trim().toLowerCase(); return EVERY[kind].find(([id, name]) => id.toLowerCase() === s || name.toLowerCase() === s)?.[0] || null; };
export function get(kind, ids) { const good = ids.filter(id => NAMES[kind].has(id)); if (good.length) saveSettings({ [key(kind)]: [...new Set([...taken(kind), ...good])] }); return good; }
export function drop(kind, ids) { saveSettings({ [key(kind)]: taken(kind).filter(id => !ids.includes(id)) }); }
export const packs = () => { const l = taken('stickers'); return Stickers.PACKS.filter(p => l.includes(p.id)); };
