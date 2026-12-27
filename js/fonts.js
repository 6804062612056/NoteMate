// The fonts a person can write with. All are free to use (Google Fonts). One is fetched only when something on screen needs it.
// Items keep a name: sans, hand, serif and mono are the four the app began with, every other font goes by its own name.
export const GROUPS = [
  ['ไทย อ่านง่าย', ['Anuphan', 'Sarabun', 'Noto Sans Thai', 'Noto Sans Thai Looped', 'IBM Plex Sans Thai', 'IBM Plex Sans Thai Looped', 'Prompt', 'Kanit', 'Mitr', 'K2D', 'Krub', 'KoHo', 'Kodchasan', 'Niramit', 'Bai Jamjuree', 'Chakra Petch', 'Athiti', 'Fahkwang', 'Thasadith']],
  ['ไทย ทางการ', ['Noto Serif Thai', 'Trirong', 'Taviraj', 'Pridi', 'Maitree']],
  ['ไทย ลายมือและตกแต่ง', ['Mali', 'Itim', 'Sriracha', 'Playpen Sans Thai', 'Charm', 'Charmonman', 'Srisakdi', 'Chonburi', 'Pattaya']],
  ['อังกฤษ', ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Nunito', 'Raleway', 'Quicksand', 'Merriweather', 'Playfair Display', 'Lora', 'EB Garamond', 'Libre Baskerville', 'Roboto Slab', 'Bebas Neue', 'Lobster']],
  ['อังกฤษ ลายมือ', ['Caveat', 'Patrick Hand', 'Kalam', 'Indie Flower', 'Shadows Into Light', 'Dancing Script', 'Pacifico', 'Comic Neue']],
  ['โค้ด', ['JetBrains Mono', 'Roboto Mono', 'Source Code Pro']],
];
export const NAMES = GROUPS.flatMap(g => g[1]), THAI = new Set(GROUPS.slice(0, 3).flatMap(g => g[1]));
const BASE = { sans: 'Anuphan, "Noto Sans Thai", sans-serif', hand: 'Mali, "Noto Sans Thai", cursive', serif: '"Noto Serif Thai", Georgia, serif', mono: 'ui-monospace, Menlo, monospace' };
const FIRST = { Anuphan: 'sans', Mali: 'hand', 'Noto Serif Thai': 'serif' }, known = new Set(NAMES), low = new Map(NAMES.map(n => [n.toLowerCase(), n]));

// The name to keep on an item, or null when there is no such font.
export const keyOf = v => { if (BASE[v]) return v; const n = low.get(String(v ?? '').trim().toLowerCase()); return n ? FIRST[n] || n : null; };
export const label = k => ({ sans: 'Anuphan', hand: 'Mali', serif: 'Noto Serif Thai', mono: 'โค้ดของเครื่อง' })[k] || (known.has(k) ? k : 'Anuphan');

const asked = new Map(), here = new Set(); // asked: font -> promise that it has arrived
export function use(name) {
  if (!known.has(name)) return Promise.resolve(); if (asked.has(name)) return asked.get(name);
  const load = () => Promise.all([400, 700].map(w => document.fonts.load(`${w} 24px "${name}"`, 'กa'))); let p;
  if (FIRST[name]) p = load(); // these come with the page
  else p = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:wght@400;700&display=swap`; l.onload = ok; l.onerror = () => { l.remove(); no(new Error('font ' + name)); }; document.head.append(l); }).then(load);
  p = p.then(() => { here.add(name); }).catch(e => { console.warn('font not loaded', name, e); setTimeout(() => asked.delete(name), 20000); }); asked.set(name, p); return p; // offline: asked for again later
}
export const fetched = name => use(name).then(() => here.has(name)); // did it really arrive
// The CSS value for an item's font. Asking for it also fetches it; the page is drawn again when it arrives.
export function css(k) { if (BASE[k]) return BASE[k]; if (!known.has(k)) return BASE.sans; use(k); return `"${k}", ${BASE.sans}`; }
export const ready = items => Promise.all([...new Set(items.map(i => i.font).filter(f => known.has(f)))].map(use));
