// Imported PDFs are kept as the files they were. A page names its background "<file id>#<page number>",
// and that page of the PDF is drawn from the file when it is seen. Nothing drawn here is stored.
export const isPdf = ref => typeof ref === 'string' && ref.includes('#');
export const fileOf = ref => ref.split('#')[0];
// A phone gives a web page little memory for pictures. Past it, Safari hands out canvases that stay black, so less is kept there.
export const phone = Math.min(screen.width, screen.height) < 500;
export const SIZES = { s: 400, m: 1250, l: 1e4 }; // how wide a page is drawn at most: for the page list, for a page seen whole on a phone, and for reading close up
const WIDE = 1.7, KEEP = phone ? 1 : 2; // pixels for each page unit; files held open at once, because one can be 50 MB

let lib = null, spare = null;
const library = () => lib ||= import('../vendor/pdf.js').catch(e => { lib = null; throw e; }), engine = () => new Worker(new URL('../vendor/pdf.worker.js', import.meta.url), { type: 'module' });
export const warm = () => { library().catch(() => {}); spare ||= engine(); }; // the reader takes seconds to arrive on a phone, so it starts before the file is here
// src: the file, or { size, read, whole, again } to read it piece by piece: then the pages asked for come first and the rest follows. broke fails when the pieces stop coming.
export async function openPdf(src) { // each file gets its own worker, so that closing it gives all of its memory back
  warm(); const w = spare; spare = null; let L, data; try { [L, data] = await Promise.all([library(), src.read ? null : src.arrayBuffer().then(b => new Uint8Array(b))]); } catch (e) { w.terminate(); throw e; }
  let lost, over = false; const broke = new Promise((_, no) => { lost = no; }); broke.catch(() => {});
  if (src.read) { data = new L.PDFDataRangeTransport(src.size, null); data.abort = () => { over = true; }; data.requestDataRange = async (from, to) => {
    for (let n = 0; !over; n++) try { const b = await src.read(from, to); if (!over) data.onDataRange(from, b); return; } catch (e) { if (n >= 2 || e.code !== 'offline') { if (!over) lost(e); return; } await new Promise(r => setTimeout(r, 1000 * (n + 1))); } // a short gap in the connection
  }; }
  const worker = new L.PDFWorker({ port: w }), task = L.getDocument({ ...(src.read ? { range: data, rangeChunkSize: 524288, disableStream: true, disableAutoFetch: true } : { data }), worker, isEvalSupported: false });
  const close = async () => { over = true; await task.destroy().catch(() => {}); worker.destroy(); w.terminate(); };
  try { return { doc: await Promise.race([task.promise, broke]), close, broke }; } catch (e) { task.promise.catch(() => {}); await close(); throw e; }
}
// The size of a page in the app: A4 portrait is 1000 wide.
export function sizeOf(pg) { const v = pg.getViewport({ scale: 1 }), w = v.width > v.height ? 1414 : 1000; return { w, h: Math.round(w * v.height / v.width) }; }

async function fetched(src, gone) { // piece by piece: when that way fails, the whole file is fetched as before
  if (!src.read) return openPdf(src); let f; try { f = await openPdf(src); } catch (e) { if (e?.name === 'PasswordException') throw e; console.warn('pdf in parts', e); return openPdf(await src.again()); }
  f.broke.catch(e => { console.warn('pdf in parts', e); gone(); f.close(); });
  setTimeout(() => f.doc.getData().then(d => src.whole(new Blob([d], { type: 'application/pdf' }))).catch(() => {}), 1500); return f;
}
const files = new Map(); // file id -> {p, busy}, the one used last at the end
function file(id, load) {
  let f = files.get(id); if (f) { files.delete(id); files.set(id, f); return f; }
  warm(); f = { busy: 0, p: load(id).then(src => fetched(src, () => files.get(id) === f && files.delete(id))) }; files.set(id, f); f.p.catch(() => files.get(id) === f && files.delete(id)); return f;
}
function tidy() { for (const [id, f] of files) { if (files.size <= KEEP) return; if (f.busy) continue; files.delete(id); f.p.then(d => d.close(), () => {}); } }

// The text of a page in pieces, each with its box in page units. w: how wide the page is in the app.
const texts = new Map();
export async function textOf(ref, load, w) {
  const was = texts.get(ref); if (was) return was; const [id, n] = ref.split('#'), f = file(id, load), o = []; f.busy++;
  try {
    const { doc, broke } = await f.p, pg = await Promise.race([doc.getPage(+n), broke]), vp = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width }), [a, b, c, d, e, g] = vp.transform;
    for (const { str, transform: t, width } of (await Promise.race([pg.getTextContent(), broke])).items) {
      if (!str?.trim()) continue; const L = Math.hypot(t[0], t[1]) || 1, H = Math.hypot(t[2], t[3]) || L, ux = t[0] / L, uy = t[1] / L, vx = t[2] / H, vy = t[3] / H, X = [], Y = [];
      for (const [i, j] of [[0, -.22], [width, -.22], [0, .85], [width, .85]]) { const x = t[4] + ux * i + vx * H * j, y = t[5] + uy * i + vy * H * j; X.push(a * x + c * y + e); Y.push(b * x + d * y + g); }
      const x = Math.min(...X), y = Math.min(...Y); o.push({ s: str, x, y, w: Math.max(...X) - x, h: Math.max(...Y) - y });
    }
  } finally { f.busy--; tidy(); }
  if (texts.size > 30) texts.delete(texts.keys().next().value); texts.set(ref, o); return o;
}

// One page is drawn at a time, the page asked for last first: while the person scrolls fast, that is the page in view.
const line = []; let drawing = false;
export const pace = { busy: () => false }; // while the person scrolls, a page is drawn in pieces with pauses between them, so that the screen can follow the finger
export const dropped = Symbol('dropped');
export function drawPdf(ref, size, load, must) { // must: someone waits for the result, so it is never skipped
  return new Promise((ok, no) => { line.push({ ref, size, load, must, ok, no }); const old = line.filter(x => !x.must); if (old.length > 24) { line.splice(line.indexOf(old[0]), 1); old[0].no(dropped); } next(); });
}
async function next() {
  if (drawing) return; drawing = true;
  for (let x; (x = line.pop());) {
    const [id, n] = x.ref.split('#'), f = file(id, x.load); f.busy++;
    try {
      const { doc, broke } = await f.p, pg = await Promise.race([doc.getPage(+n), broke]), { w } = sizeOf(pg), vp = pg.getViewport({ scale: Math.min(SIZES[x.size], w * WIDE) / pg.getViewport({ scale: 1 }).width }), cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const c = cv.getContext('2d'); if (!c) { cv.width = 0; throw Object.assign(new Error('no memory for a PDF page'), { memory: true }); }
      const task = pg.render({ canvas: cv, canvasContext: c, viewport: vp, background: '#fff' }); if (!x.must) task.onContinue = on => pace.busy() ? setTimeout(on, 40) : on();
      task.promise.catch(() => {}); await Promise.race([task.promise, broke]).catch(e => { cv.width = 0; throw e; }); pg.cleanup(); x.ok(cv);
    } catch (e) { x.no(e); }
    f.busy--; tidy();
  }
  drawing = false;
}
