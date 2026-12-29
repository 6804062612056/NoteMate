// Pictures of the PDF pages seen last on this device, so that a notebook shows something at once while the PDF itself is being opened.
// The files are kept by js/store.js. Anything here may be gone at any time, and nothing waits long for it.
const NAME = 'notemate_keep', MOST = 60;
let opened = null, tidying = 0;
const open = () => opened ||= new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore('pics'); r.result.createObjectStore('used'); }; // used: page -> when it was seen, so that the oldest can be found without reading the pictures
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = r.onblocked = () => no(r.error);
}).catch(e => { console.warn('no pictures of pages on this device', e); return null; });
const ask = async (mode, f) => { const db = await open(); if (!db) return; return new Promise((ok, no) => { const t = db.transaction(['pics', 'used'], mode), r = f(t.objectStore('pics'), t.objectStore('used')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

export async function pic(ref) {
  const buf = await Promise.race([ask('readonly', p => p.get(ref)).catch(() => null), new Promise(r => setTimeout(r, 1500))]); if (!buf) return null;
  ask('readwrite', (p, u) => { u.put(Date.now(), ref); }).catch(() => {}); return new Blob([buf], { type: 'image/jpeg' });
}
export async function putPic(ref, b) {
  try { const buf = await b.arrayBuffer(); await ask('readwrite', (p, u) => { p.put(buf, ref); u.put(Date.now(), ref); }); clearTimeout(tidying); tidying = setTimeout(() => tidy().catch(() => {}), 3000); } catch (e) { console.warn('page not kept', e); }
}
async function tidy() { // what was not seen for longest goes first
  const l = []; await ask('readonly', (p, u) => { u.openCursor().onsuccess = e => { const c = e.target.result; if (c) { l.push([c.key, c.value]); c.continue(); } }; });
  const out = l.sort((a, b) => b[1] - a[1]).slice(MOST); if (out.length) await ask('readwrite', (p, u) => { for (const [k] of out) { p.delete(k); u.delete(k); } });
}
export async function destroy() { clearTimeout(tidying); (await opened)?.close(); opened = null; await new Promise(ok => { const r = indexedDB.deleteDatabase(NAME); r.onsuccess = r.onerror = r.onblocked = ok; }); }
