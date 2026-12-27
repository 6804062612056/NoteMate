// The AI does not always send exactly what a command asks for: a number as text, one thing where a list belongs, "green" for a colour.
// What it means is plain in such cases, so it is put right here. Sending it back as an error would cost the person tokens and time.
const HUES = { red: '#e0312f', green: '#0c8a5b', blue: '#2447f9', sky: '#3fb3cf', yellow: '#f5c518', orange: '#f08a00', purple: '#8a3ffc', violet: '#8a3ffc', pink: '#ec5fa8', black: '#16181f', white: '#ffffff', gray: '#9a9ea8', grey: '#9a9ea8', brown: '#8a5230' };
const THAI = { แดง: 'red', เขียว: 'green', น้ำเงิน: 'blue', ฟ้า: 'sky', เหลือง: 'yellow', ส้ม: 'orange', ม่วง: 'purple', ชมพู: 'pink', ดำ: 'black', ขาว: 'white', เทา: 'gray', น้ำตาล: 'brown' };
let cx = null;
// Any way of writing a colour as #rrggbb (or #rrggbbaa), or null when it is none.
export function colour(v) {
  if (typeof v !== 'string') return null; let s = v.trim().toLowerCase().replace(/^สี\s*/, ''); s = HUES[THAI[s] || s] || s;
  if (/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) s = '#' + s; if (/^#[0-9a-f]{3}$/.test(s)) s = '#' + [...s.slice(1)].map(c => c + c).join(''); if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  if (!/^[a-z]+$|^(rgb|hsl)a?\([\d\s.,%/a-z]+\)$/.test(s)) return null; cx ||= document.createElement('canvas').getContext('2d'); const read = start => { cx.fillStyle = start; cx.fillStyle = s; return cx.fillStyle; }, a = read('#010203');
  if (a !== read('#040506')) return null; if (a[0] === '#') return a; const m = a.match(/[\d.]+/g).map(Number); return '#' + m.map((x, i) => Math.round(i === 3 ? x * 255 : x).toString(16).padStart(2, '0')).join('');
}
const hsl = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; return { s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, h: !d ? 0 : 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) }; };
// Would a person call both by the same name? Yellow is yellow, whichever yellow it is.
export function alike(a, b) { a = colour(a)?.slice(0, 7); b = colour(b)?.slice(0, 7); if (!a || !b) return false; if (a === b) return true; const x = hsl(a), y = hsl(b), plain = c => c.s < .15 || c.l < .12 || c.l > .97; if (plain(x) || plain(y)) return plain(x) && plain(y) && Math.abs(x.l - y.l) < .2; const d = Math.abs(x.h - y.h); return Math.min(d, 360 - d) <= 13; }

const OTHER = { notebook: 'notebook_id', notebooks: 'notebook_ids', page: 'page_id', page_number: 'page_id', pages: 'page_ids', folder: 'folder_id', colour: 'color', colors_list: 'colors', content: 'text' }; // names that are used for a field by mistake
// s: the schema, lost: gets the names of fields that the command does not have. keep: such fields stay in, so that the check refuses them; for what deletes, where leaving one out could delete more than was meant.
export function tidy(s, v, lost = [], keep = false, at = '') {
  if (v == null) return undefined; if ((s.type === 'array' || s.type === 'object') && typeof v === 'string' && /^\s*[[{]/.test(v)) try { v = JSON.parse(v); } catch { /* it is a plain text after all */ }
  if (s.type === 'array') return (Array.isArray(v) ? v : [v]).map((x, i) => tidy(s.items, x, lost, keep, `${at}[${i}]`)).filter(x => x !== undefined);
  if (s.type === 'object') {
    if (typeof v !== 'object' || Array.isArray(v) || !s.properties) return v; const out = {};
    for (let [k, x] of Object.entries(v)) { if (!Object.hasOwn(s.properties, k)) { const o = OTHER[k.toLowerCase()] || k.toLowerCase(); if (Object.hasOwn(s.properties, o) && v[o] == null) k = o; } if (!Object.hasOwn(s.properties, k)) { if (x == null) continue; lost.push(at + k); if (keep) out[k] = x; continue; } const y = tidy(s.properties[k], x, lost, keep, `${at}${k}.`); if (y !== undefined) out[k] = y; }
    return out;
  }
  if (s.type === 'number' && typeof v === 'string' && v.trim() && isFinite(v)) return Number(v); if (s.type === 'boolean') return typeof v === 'number' ? !!v : /^(true|yes|on)$/i.test(v) ? true : /^(false|no|off)$/i.test(v) ? false : v;
  if (s.type === 'string') { if (typeof v === 'number' || typeof v === 'boolean') v = String(v); if (s.enum && typeof v === 'string' && !s.enum.includes(v)) { const w = v.trim().toLowerCase(); return w ? s.enum.find(e => e.toLowerCase() === w) ?? v : undefined; } }
  return v;
}
