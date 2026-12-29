// The page each notebook was left at. It is kept with the settings of the account, so it is there after closing the app and on other devices, and in this browser too, for when the app is closed before that was saved.
import { S, app, on, places, flush } from './store.js';
const KEY = 'cn_places', known = new Map(), saved = new Map(); // notebook -> { p: page id, i: its place then, at }. saved: the page that the account holds
let timer = 0, late = null;
const take = (id, o) => { if (o?.p && !(known.get(id)?.at >= o.at)) known.set(id, o); };
const keep = () => { try { localStorage[KEY] = JSON.stringify([...known].sort((a, b) => b[1].at - a[1].at).slice(0, 200)); } catch { /* no storage */ } };

// The place in the notebook to open it at. The page may have moved since, or be gone.
export function get(id) { const o = known.get(id), l = S.notebooks.get(id)?.pages; if (!o || !l) return 0; const i = l.indexOf(o.p); return i >= 0 ? i : Math.max(0, Math.min(o.i, l.length - 1)); }
function note() {
  if (app.view !== 'editor') return; const id = app.nb, p = S.notebooks.get(id)?.pages[app.page]; if (!p || known.get(id)?.p === p) return;
  known.set(id, { p, i: app.page, at: Date.now() }); if (late && late !== id) send(); late = id; clearTimeout(timer); timer = setTimeout(send, 1500);
}
function send() { // once the person has stopped turning pages
  clearTimeout(timer); const id = late, o = known.get(id); late = null; if (!id || !o) return; keep(); if (saved.get(id) === o.p) return;
  saved.set(id, o.p); places.put(id, o);
}
const load = () => { for (const [id, o] of places.all()) { take(id, o); saved.set(id, o.p); } };
export function start() {
  try { for (const [id, o] of JSON.parse(localStorage[KEY] || '[]')) take(id, o); } catch { /* no storage */ }
  load(); on('settings', load); on('view', note); on('nav', () => { note(); if (app.view !== 'editor') send(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { send(); flush(); } }); addEventListener('pagehide', () => { send(); flush(); });
  on('change', ({ kind, id }) => { if (kind === 'notebooks' && !S.notebooks.has(id) && known.delete(id)) { if (late === id) late = null; saved.delete(id); keep(); places.del(id); } });
}
