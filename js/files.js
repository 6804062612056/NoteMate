// PDF and image import, PDF/PNG export, backup files.
import { S, putAsset, getAsset, putAudio, getAudio, loadImage, ensure, uid, tx, put, markLoaded, packPage, unpackPage } from './store.js';
import * as K from './ink.js';
const toBlob = (cv, t = 'image/jpeg', q = .85) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('สร้างรูปไม่ได้')), t, q));

export async function importPdf(file, onProgress) {
  const L = await import('../vendor/pdf.js'), src = new URL('../vendor/pdf.worker.js', import.meta.url);
  try { L.GlobalWorkerOptions.workerPort = new Worker(src, { type: 'module' }); } catch { L.GlobalWorkerOptions.workerSrc = src.href; }
  const task = L.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }), doc = await task.promise, out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress?.(n, doc.numPages); const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 }), land = v1.width > v1.height, w = land ? 1414 : 1000, h = Math.round(w * v1.height / v1.width);
    const vp = pg.getViewport({ scale: w * 1.7 / v1.width }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await pg.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp, background: '#fff' }).promise;
    const text = (await pg.getTextContent()).items.map(i => (i.str || '') + (i.hasEOL ? '\n' : '')).join('').slice(0, 20000);
    out.push({ w, h, bg: await putAsset(await toBlob(cv)), ocr: text }); cv.width = 0; pg.cleanup();
  }
  await task.destroy(); return out;
}
export async function ready(p) { const ids = [p.bg, ...p.items.map(i => i.src)].filter(Boolean); await Promise.all(ids.map(i => loadImage(i).catch(() => 0))); await document.fonts?.ready; }
export async function pageBlob(p, scale = 2, type = 'image/png', only) { await ready(p); return toBlob(K.pageCanvas(p, scale, only), type, .9); }

// A small PDF writer: one JPEG per page keeps handwriting and Thai text exactly as seen.
export async function exportPdf(pages, onProgress) {
  const enc = new TextEncoder(), parts = [], at = []; let len = 0, n = 0;
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (id, ...x) => { at[id] = len; add(`${id} 0 obj\n`); x.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  for (const p of pages) {
    onProgress?.(n + 1, pages.length); await ready(p); const cv = K.pageCanvas(p, 1.8), j = new Uint8Array(await (await toBlob(cv, 'image/jpeg', .9)).arrayBuffer()), i = 3 + n * 3, W = (p.w * .595).toFixed(2), H = (p.h * .595).toFixed(2), s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(i, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${i + 1} 0 R>>>>/Contents ${i + 2} 0 R>>`);
    obj(i + 1, `<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`, j, '\nendstream');
    obj(i + 2, `<</Length ${s.length}>>\nstream\n${s}\nendstream`); cv.width = 0; n++;
  }
  obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${n}/Kids[${pages.map((_, k) => `${3 + k * 3} 0 R`).join(' ')}]>>`);
  const x = len, c = 3 + n * 3; add(`xref\n0 ${c}\n0000000000 65535 f \n`); for (let i = 1; i < c; i++) add(String(at[i]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<</Size ${c}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}

const b64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
const unb64 = s => { const k = s.indexOf(','), m = s.slice(0, k), d = s.slice(k + 1), a = atob(d), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new Blob([u], { type: m.slice(5).replace(/;base64$/, '') }); };
export async function backup(ids, all) {
  const nbs = ids.map(i => S.notebooks.get(i)), out = { app: 'notemate', v: 1, folders: [...S.folders.values()], notebooks: nbs, pages: [], assets: {}, recs: [], decks: all ? [...S.decks.values()] : [], elems: all ? [...S.elems.values()] : [] };
  for (const r of S.recs.values()) if (ids.includes(r.nb)) { const b = await getAudio(r.src).catch(() => null); if (b) out.recs.push({ ...r, audio: await b64(b) }); }
  for (const e of out.elems) for (const i of e.items) if (i.src && !out.assets[i.src]) out.assets[i.src] = await b64(await getAsset(i.src));
  for (const n of nbs) { await ensure(n.id); for (const id of n.pages) { const p = S.pages.get(id); if (!p) continue; out.pages.push(packPage(p)); for (const a of [p.bg, ...p.items.map(i => i.src)]) if (a && !out.assets[a]) out.assets[a] = await b64(await getAsset(a)); } }
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
export async function restore(file) {
  const d = JSON.parse(await file.text()); if (!['notemate', 'claudenote'].includes(d.app)) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ NoteMate');
  const as = {}, pid = {}, fid = {}, nid = {}; for (const [k, v] of Object.entries(d.assets)) as[k] = await putAsset(unb64(v));
  const pages = new Map(d.pages.map(s => { const p = unpackPage(s); return [p.id, p]; }));
  tx('กู้คืนไฟล์สำรอง', () => {
    for (const f of d.folders) fid[f.id] = S.folders.has(f.id) ? f.id : uid('fd');
    for (const f of d.folders) if (!S.folders.has(f.id)) put('folders', fid[f.id], { ...f, id: fid[f.id], parent: fid[f.parent] || null });
    for (const n of d.notebooks) { const id = nid[n.id] = uid('nb'); markLoaded(id); const ps = n.pages.filter(p => pages.has(p)).map(o => { const p = pages.get(o), np = pid[o] = uid('pg'); put('pages', np, { ...p, id: np, nb: id, bg: p.bg && as[p.bg], items: p.items.map(i => i.src ? { ...i, src: as[i.src] } : i) }); return np; }); put('notebooks', id, { ...n, id, pages: ps, folder: fid[n.folder] || null }); }
  });
  for (const { audio, ...r } of d.recs || []) if (nid[r.nb]) { const id = uid('rc'); put('recs', id, { ...r, id, nb: nid[r.nb], src: await putAudio(unb64(audio)) }); }
  for (const k of ['decks', 'elems']) for (const x of d[k] || []) if (!S[k].has(x.id)) put(k, x.id, k === 'elems' ? { ...x, items: x.items.map(i => i.src ? { ...i, src: as[i.src] } : i) } : x);
  return d.notebooks.length;
}
