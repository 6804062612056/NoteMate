// PDF and image import, PDF/PNG export, backup files.
import { S, putAsset, getAsset, hasAsset, putAudio, getAudio, loadImage, ensure, uid, tx, put, markLoaded, packPage, unpackPage } from './store.js';
import * as K from './ink.js';
import * as Fonts from './fonts.js';
import { isPdf, fileOf, openPdf, sizeOf } from './pdfs.js';
import { isSticker } from './stickers.js';
const toBlob = (cv, t = 'image/jpeg', q = .85) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('สร้างรูปไม่ได้')), t, q));

// The PDF itself is stored, whole and unchanged. A page only says which page of the file lies behind it.
export async function importPdf(file, onProgress) {
  let pdf; try { pdf = await openPdf(file); } catch (e) { console.error(e); throw new Error(e?.name === 'PasswordException' ? 'PDF นี้มีรหัสผ่าน ปลดรหัสก่อนแล้วนำเข้าใหม่' : 'เปิด PDF นี้ไม่ได้ ไฟล์อาจเสีย'); }
  const { doc } = pdf, out = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      onProgress?.(n, doc.numPages); const pg = await doc.getPage(n), text = (await pg.getTextContent().catch(() => ({ items: [] }))).items.map(i => (i.str || '') + (i.hasEOL ? '\n' : '')).join('').slice(0, 20000);
      out.push({ ...sizeOf(pg), bg: '#' + n, ocr: text }); pg.cleanup();
    }
  } finally { await pdf.close(); }
  let id; try { id = await putAsset(file.type === 'application/pdf' ? file : new File([file], file.name, { type: 'application/pdf' })); } catch (e) { console.error(e); throw new Error(e?.name === 'QuotaExceededError' ? 'พื้นที่ในเครื่องไม่พอสำหรับไฟล์นี้' : 'เก็บไฟล์นี้ในเครื่องไม่ได้ ลองอีกครั้ง'); }
  return out.map(p => ({ ...p, bg: id + p.bg }));
}
export async function ready(p, whole) { // whole: stop rather than give out a page whose background is missing
  await Promise.all(p.items.map(i => i.src).filter(Boolean).map(i => loadImage(i).catch(() => 0))); await Fonts.ready(p.items); await document.fonts?.ready;
  if (p.bg) await loadImage(p.bg).catch(e => { if (whole) throw new Error('ยังเปิดไฟล์ของบางหน้าไม่ได้ เชื่อม Google Drive แล้วลองอีกครั้ง', { cause: e }); }); // last: a PDF page is not kept for long
}
// Part of a page as a picture, sharp enough to print. b: its place in page units.
export async function pagePart(p, b) { await ready(p, true); const k = Math.min(2.5, 2400 / Math.max(b.w, b.h)), all = K.pageCanvas(p, k), cv = document.createElement('canvas'); cv.width = Math.round(b.w * k); cv.height = Math.round(b.h * k); cv.getContext('2d').drawImage(all, -b.x * k, -b.y * k); all.width = 0; return { blob: await toBlob(cv, 'image/jpeg', .9), w: b.w, h: b.h }; }
export async function pageBlob(p, scale = 2, type = 'image/png', only, whole) { await ready(p, whole); return toBlob(K.pageCanvas(p, scale, only), type, .9); }

// A page as the AI sees it: one pixel is one page unit, so a place read from the picture can be used as it is.
// Services shrink pictures above 2576 pixels or 4784 squares of 28 pixels, which would move every place, so a very long page is shrunk here and the scale is told.
export async function pageShot(p) {
  let k = 1; while (k > .1 && (Math.max(p.w, p.h) * k > 2570 || Math.ceil(p.w * k / 28) * Math.ceil(p.h * k / 28) > 4784)) k -= .02; k = Math.round(k * 100) / 100;
  return { blob: await pageBlob(p, k, 'image/jpeg'), note: k === 1 ? `${p.w} x ${p.h} pixels; one pixel is one page unit, so pixel positions are page coordinates` : `shrunk; page coordinates are pixel positions divided by ${k}` };
}

// A small PDF writer: one JPEG per page keeps handwriting and Thai text exactly as seen.
export async function exportPdf(pages, onProgress) {
  const enc = new TextEncoder(), parts = [], at = []; let len = 0, n = 0;
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (id, ...x) => { at[id] = len; add(`${id} 0 obj\n`); x.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  for (const p of pages) {
    onProgress?.(n + 1, pages.length); await ready(p, true); const cv = K.pageCanvas(p, 1.8), c = { w: cv.width, h: cv.height, b: await toBlob(cv, 'image/jpeg', .9) }; cv.width = 0;
    const j = new Uint8Array(await c.b.arrayBuffer()), i = 3 + n * 3, W = (p.w * .595).toFixed(2), H = (p.h * .595).toFixed(2), s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(i, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${i + 1} 0 R>>>>/Contents ${i + 2} 0 R>>`);
    obj(i + 1, `<</Type/XObject/Subtype/Image/Width ${c.w}/Height ${c.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`, j, '\nendstream');
    obj(i + 2, `<</Length ${s.length}>>\nstream\n${s}\nendstream`); n++;
  }
  obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${n}/Kids[${pages.map((_, k) => `${3 + k * 3} 0 R`).join(' ')}]>>`);
  const x = len, c = 3 + n * 3; add(`xref\n0 ${c}\n0000000000 65535 f \n`); for (let i = 1; i < c; i++) add(String(at[i]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<</Size ${c}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}

const b64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
const unb64 = s => { const k = s.indexOf(','), m = s.slice(0, k), d = s.slice(k + 1), a = atob(d), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new Blob([u], { type: m.slice(5).replace(/;base64$/, '') }); };
// Pictures, PDFs and recordings that notebooks need, by id. Stickers of the store are drawn by the app and are no files.
const fileSrc = l => l.filter(a => a && !isSticker(a)), pagePics = p => fileSrc([p.bg, ...p.items.map(i => i.src)]), moved = (l, as) => l.map(i => i.src && !isSticker(i.src) ? { ...i, src: as[i.src] } : i);
const filesOf = (n, out) => { for (const id of n.pages) { const p = S.pages.get(id); if (!p) return false; for (const a of pagePics(p)) out.add(fileOf(a)); } for (const r of S.recs.values()) if (r.nb === n.id && r.src) out.add(r.src); return true; };
export const filesIn = n => { const out = new Set(); filesOf(n, out); return [...out]; };
export const filesOfBook = async id => { const n = S.notebooks.get(id), out = new Set(); if (!n) return null; await ensure(id); return filesOf(n, out) ? [...out] : null; };
export async function usedFiles() { // null when a page is missing here, so that nothing is taken for unused by mistake
  const out = new Set(); for (const n of [...S.notebooks.values()]) { await ensure(n.id); if (!filesOf(n, out)) return null; }
  for (const e of S.elems.values()) for (const a of fileSrc(e.items.map(i => i.src))) out.add(fileOf(a)); return out;
}
// light: for the copy in Drive. Pictures and PDFs are there already as files of their own, so the copy names them instead of holding them.
// A picture that is nowhere to be found stops the copy: the one in Drive now may be from an older version and hold the only picture left.
export async function backup(ids, all, light) {
  const nbs = ids.map(i => S.notebooks.get(i)), out = { app: 'notemate', v: 1, folders: [...S.folders.values()], notebooks: nbs, pages: [], assets: {}, names: {}, files: [], recs: [], decks: all ? [...S.decks.values()] : [], elems: all ? [...S.elems.values()] : [] };
  for (const r of S.recs.values()) if (ids.includes(r.nb)) { const b = await getAudio(r.src).catch(() => null); if (b) out.recs.push({ ...r, audio: await b64(b) }); }
  for (const e of out.elems) for (const a of fileSrc(e.items.map(i => i.src))) if (!out.assets[a]) out.assets[a] = await b64(await getAsset(a));
  for (const n of nbs) { await ensure(n.id); for (const id of n.pages) { const p = S.pages.get(id); if (!p) continue; out.pages.push(packPage(p)); for (const a of pagePics(p)) { const f = fileOf(a); if (out.assets[f] || out.files.includes(f)) continue; if (light) { if (!isPdf(a) && !await hasAsset(f)) await getAsset(f); out.files.push(f); continue; } const b = await getAsset(f); if (b.name) out.names[f] = b.name; out.assets[f] = await b64(b); } } }
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
export async function restore(file) {
  const d = JSON.parse(await file.text()); if (!['notemate', 'claudenote'].includes(d.app)) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ NoteMate');
  const as = {}, pid = {}, fid = {}, nid = {}; for (const [k, v] of Object.entries(d.assets)) { const b = unb64(v), name = d.names?.[k]; as[k] = await putAsset(name ? new File([b], name, { type: b.type }) : b); }
  for (const f of d.files || []) as[f] ||= f; const bg = r => r && (isPdf(r) ? as[fileOf(r)] && r.replace(fileOf(r), as[fileOf(r)]) : as[r]);
  const pages = new Map(d.pages.map(s => { const p = unpackPage(s); return [p.id, p]; }));
  tx('กู้คืนไฟล์สำรอง', () => {
    for (const f of d.folders) fid[f.id] = S.folders.has(f.id) ? f.id : uid('fd');
    for (const f of d.folders) if (!S.folders.has(f.id)) put('folders', fid[f.id], { ...f, id: fid[f.id], parent: fid[f.parent] || null });
    for (const n of d.notebooks) { const id = nid[n.id] = uid('nb'); markLoaded(id); const ps = n.pages.filter(p => pages.has(p)).map(o => { const p = pages.get(o), np = pid[o] = uid('pg'); put('pages', np, { ...p, id: np, nb: id, bg: bg(p.bg), items: moved(p.items, as) }); return np; }); put('notebooks', id, { ...n, id, pages: ps, folder: fid[n.folder] || null }); }
  });
  for (const { audio, ...r } of d.recs || []) if (nid[r.nb]) { const id = uid('rc'); put('recs', id, { ...r, id, nb: nid[r.nb], src: await putAudio(unb64(audio)) }); }
  for (const k of ['decks', 'elems']) for (const x of d[k] || []) if (!S[k].has(x.id)) put(k, x.id, k === 'elems' ? { ...x, items: moved(x.items, as) } : x);
  return d.notebooks.length;
}
