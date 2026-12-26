// Every action in the app is a command here. Buttons and Claude both go through run().
import { S, app, tx, put, uid, undo, redo, ensure, markLoaded, emit, saveSettings, putAsset, flush } from './store.js';
import * as Sync from './sync.js';
import * as K from './ink.js';
import * as E from './editor.js';
import * as F from './files.js';
import { confirmBox, saveFile } from './ui.js';
import * as A from './audio.js';
import * as D from './study.js';

const str = d => ({ type: 'string', description: d }), num = d => ({ type: 'number', description: d }), bool = d => ({ type: 'boolean', description: d });
const en = (v, d) => ({ type: 'string', enum: v, description: d }), arr = (items, d) => ({ type: 'array', items, description: d });
const ob = (properties, required = []) => ({ type: 'object', properties, required });
const PG = str('Page id. Default: the page on screen.'), NB = str('Notebook id. Default: the open notebook.');
const COVERS = ['plain', 'band', 'stripes', 'dots', 'arc', 'grid'], paper = en(Object.keys(K.PAPERS), 'Paper pattern'), pcol = en(['white', 'yellow', 'dark'], 'Paper colour'), hex = d => str(d + ' (#rrggbb)');
export const COVER_COLORS = ['#ffd43b', '#2447f9', '#e0312f', '#12a870', '#16181f', '#ff8fb8', '#8a3ffc', '#ff8a1f'];

const ITEM = ob({
  type: en(['text', 'sticky', 'stroke', 'highlight', 'line', 'arrow', 'rect', 'triangle', 'ellipse', 'polygon', 'tape', 'svg'], 'What to add'),
  x: num('Left'), y: num('Top'), w: num('Width'), h: num('Height'), x2: num('End x of line, arrow, highlight or tape'), y2: num('End y'),
  points: arr(arr({ type: 'number' }), '[[x,y],...] for stroke and polygon'), text: str('Text; \\n starts a new line'), size: num('Font size, default 26; headings 40-54'),
  font: en(['sans', 'hand', 'serif', 'mono'], 'hand looks handwritten'), bold: bool('Bold'), align: en(['left', 'center', 'right'], 'Alignment'),
  color: hex('Ink or text colour'), fill: hex('Shape fill or sticky colour'), width: num('Line thickness, or band height of highlight and tape'), pen: en(['ball', 'fountain', 'brush'], 'Pen for stroke'), dash: bool('Dashed shape line'), svg: str('Complete <svg> markup with viewBox, for illustrations and diagrams'),
}, ['type']);

const nbk = id => { const n = S.notebooks.get(id || app.nb); if (!n) throw new Error(id ? `No notebook ${id}` : 'No notebook is open; pass notebook_id'); return n; };
const pgOf = async id => { if (!id) { const p = app.view === 'editor' && E.curPage(); if (!p) throw new Error('No page is open; pass page_id'); return p; } if (!S.pages.has(id)) for (const n of S.notebooks.values()) if (n.pages.includes(id)) await ensure(n.id); const p = S.pages.get(id); if (!p) throw new Error(`No page ${id}`); return p; };
const col = (c, d) => { if (c == null) return d; if (!/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c)) throw new Error(`Bad colour ${c}, use #rrggbb`); return c; };
const lim = (v, a, b, d) => v == null || !isFinite(v) ? d : Math.max(a, Math.min(b, v));
const newPage = (nb, o = {}) => ({ id: uid('pg'), nb, w: 1000, h: 1414, paper: { kind: 'ruled', color: 'white' }, bg: null, items: [], mark: false, title: '', ocr: '', ...o });
const savePages = (n, pages) => put('notebooks', n.id, { ...S.notebooks.get(n.id), pages, updated: Date.now() });
const touch = id => { const n = S.notebooks.get(id); if (n && Date.now() - n.updated > 30000) put('notebooks', id, { ...n, updated: Date.now() }); };
export const pageText = p => [p.title, ...p.items.map(i => i.text), p.ocr].filter(Boolean).join('\n');
const r1 = v => Math.round(v);
const brief = i => { const b = K.bounds(i); return { id: i.id, type: { note: 'sticky', img: 'image', stroke: i.pen === 'marker' ? 'highlight' : 'stroke', shape: i.k === 'poly' ? 'polygon' : i.k }[i.t] || i.t, x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), ...(i.text != null ? { text: i.text, size: r1(i.size) } : {}), color: i.c, ...(i.t === 'tape' ? { open: !!i.open } : {}) }; };

async function make(o, p) {
  const id = uid('i'), c = col(o.color, K.isDark(p) ? '#ffffff' : '#16181f'), W = lim(o.width, .5, 200, 3), x = lim(o.x, -200, 3000, 60), y = lim(o.y, -200, 3000, 60), w = lim(o.w, 4, 3000, 200), hh = lim(o.h, 4, 3000, 120), x2 = lim(o.x2, -200, 3000, x + w), y2 = lim(o.y2, -200, 3000, y);
  const P = n => { const q = (o.points || []).filter(v => Array.isArray(v) && isFinite(v[0]) && isFinite(v[1])); if (q.length < n) throw new Error(`${o.type} needs at least ${n} points`); return q; };
  const shape = (k, p2) => ({ id, t: 'shape', k, c, w: W, fill: col(o.fill, null), dash: !!o.dash, p: p2 });
  switch (o.type) {
    case 'text': return { id, t: 'text', x, y, w: lim(o.w, 40, 3000, p.w - x - 60), text: String(o.text ?? ''), size: lim(o.size, 8, 200, 26), c, font: K.FONTS[o.font] ? o.font : 'sans', b: !!o.bold, align: o.align || 'left' };
    case 'sticky': return { id, t: 'note', x, y, w: lim(o.w, 80, 1400, 260), h: lim(o.h, 60, 1400, 160), text: String(o.text ?? ''), size: lim(o.size, 8, 120, 24), c: col(o.color, '#16181f'), font: K.FONTS[o.font] ? o.font : 'hand', b: !!o.bold, align: o.align || 'left', bg: col(o.fill, '#ffe066') };
    case 'stroke': return { id, t: 'stroke', pen: ['ball', 'brush'].includes(o.pen) ? o.pen : 'fountain', c, w: lim(o.width, .5, 60, 4), p: smooth(P(2)) };
    case 'highlight': return { id, t: 'stroke', pen: 'marker', c: col(o.color, '#ffe44d'), w: lim(o.width, 6, 120, 28), p: o.points ? P(2).flatMap(q => [q[0], q[1], .5]) : [x, y, .5, x2, y2, .5] };
    case 'line': case 'arrow': return shape(o.type, o.points ? P(2).flat() : [x, y, x2, y2]);
    case 'rect': case 'triangle': return shape('poly', E.shapePts(o.type, x, y, x + w, y + hh));
    case 'ellipse': return shape('ellipse', E.shapePts('ellipse', x, y, x + w, y + hh));
    case 'polygon': return shape('poly', P(3).flatMap(q => [q[0], q[1]]));
    case 'tape': return { id, t: 'tape', c: col(o.color, '#f2a900'), w: lim(o.width, 10, 300, 40), p: [x, y, x2, y2] };
    case 'svg': {
      const d = new DOMParser().parseFromString(String(o.svg || ''), 'image/svg+xml'), s = d.documentElement; if (d.querySelector('parsererror') || s.nodeName !== 'svg') throw new Error('svg markup does not parse');
      s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', w * 2); s.setAttribute('height', hh * 2);
      const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); await im.decode();
      const cv = document.createElement('canvas'); cv.width = Math.min(2400, w * 2); cv.height = cv.width * hh / w; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      return { id, t: 'img', x, y, w, h: hh, src: await putAsset(await new Promise(r => cv.toBlob(r, 'image/png'))) };
    }
  }
  throw new Error('Unknown type ' + o.type);
}
function smooth(q) { // round corners between sparse points so drawn strokes flow
  if (q.length > 40 || q.length < 3) return q.flatMap(v => [v[0], v[1], v[2] ?? .5]); const o = [];
  for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push(f(0), f(1), .5); } }
  return [...o, q.at(-1)[0], q.at(-1)[1], .4];
}

export const C = {
  get_state: ['ดูสถานะแอป', 'What is on screen: view, open notebook, page, selection, tool, zoom, settings.', ob({}), () => ({ view: app.view, notebook: app.nb && { id: app.nb, name: S.notebooks.get(app.nb)?.name }, page: app.view === 'editor' ? { number: app.page + 1, of: S.notebooks.get(app.nb).pages.length, id: E.curPage()?.id, w: E.curPage()?.w, h: E.curPage()?.h, paper: E.curPage()?.paper } : null, selected_item_ids: E.selected().map(i => i.id), tool: E.T.tool, open_tabs: app.tabs.map(id => ({ id, name: S.notebooks.get(id)?.name })), zoom: +E.view.z.toFixed(2), settings: (({ ai, ...s }) => s)(S.settings) })],
  list_library: ['ดูคลังสมุด', 'All folders and notebooks, including trashed ones.', ob({}), () => ({ folders: [...S.folders.values()].map(({ id, name, parent }) => ({ id, name, parent })), notebooks: [...S.notebooks.values()].map(n => ({ id: n.id, name: n.name, folder: n.folder, pages: n.pages.length, favorite: !!n.fav, trashed: !!n.trashed, updated: new Date(n.updated).toISOString().slice(0, 16) })) })],
  search: ['ค้นหา', 'Search notebook names, typed text, PDF text and page transcripts. Handwriting is found only on pages that have a transcript.', ob({ query: str('Words to find') }, ['query']), async ({ query }) => {
    const q = query.trim().toLowerCase(), out = []; if (!q) return { results: out };
    for (const n of S.notebooks.values()) { if (n.trashed) continue; if (n.name.toLowerCase().includes(q)) out.push({ notebook_id: n.id, notebook: n.name }); await ensure(n.id); n.pages.forEach((id, i) => { const t = S.pages.get(id) && pageText(S.pages.get(id)), k = t ? t.toLowerCase().indexOf(q) : -1; if (k >= 0) out.push({ notebook_id: n.id, notebook: n.name, page_id: id, page: i + 1, excerpt: t.slice(Math.max(0, k - 30), k + 60).replace(/\s+/g, ' ') }); }); if (out.length > 60) break; }
    return { results: out };
  }],
  create_folder: ['สร้างโฟลเดอร์', 'Create a folder.', ob({ name: str('Name'), parent: str('Parent folder id') }, ['name']), ({ name, parent }, { tx }) => { const id = uid('fd'); if (parent && !S.folders.has(parent)) throw new Error('No such parent'); tx(() => put('folders', id, { id, name: name.slice(0, 120), parent: parent || null })); return { folder_id: id }; }],
  update_folder: ['แก้โฟลเดอร์', 'Rename a folder or move it into another (parent "" = top level).', ob({ folder_id: str('Folder'), name: str('New name'), parent: str('New parent id') }, ['folder_id']), ({ folder_id, name, parent }, { tx }) => {
    const f = S.folders.get(folder_id); if (!f) throw new Error('No such folder'); for (let p = parent; p; p = S.folders.get(p)?.parent) if (p === folder_id) throw new Error('A folder cannot go inside itself');
    if (parent && !S.folders.has(parent)) throw new Error('No such parent'); tx(() => put('folders', f.id, { ...f, name: name || f.name, parent: parent == null ? f.parent : parent || null })); return { ok: true };
  }],
  delete_folder: ['ลบโฟลเดอร์', 'Delete a folder. Its notebooks and subfolders move up one level. Undoable.', ob({ folder_id: str('Folder') }, ['folder_id']), ({ folder_id }, { tx }) => { const f = S.folders.get(folder_id); if (!f) throw new Error('No such folder'); tx(() => { for (const n of S.notebooks.values()) if (n.folder === f.id) put('notebooks', n.id, { ...n, folder: f.parent }); for (const x of S.folders.values()) if (x.parent === f.id) put('folders', x.id, { ...x, parent: f.parent }); put('folders', f.id, null); }); if (app.filter.id === f.id) app.filter = { kind: 'all' }; emit('nav'); return { ok: true }; }],
  create_notebook: ['สร้างสมุด', 'Create a notebook, and open it unless open is false. Returns its page ids.', ob({ name: str('Name'), folder_id: str('Folder'), cover_color: hex('Cover colour'), cover: en(COVERS, 'Cover pattern'), paper, paper_color: pcol, landscape: bool('Landscape pages'), pages: num('Number of pages, default 1'), open: bool('Open it now, default true') }, ['name']), async (a, { tx }) => {
    if (a.folder_id && !S.folders.has(a.folder_id)) throw new Error('No such folder');
    const id = uid('nb'), size = a.landscape ? { w: 1414, h: 1000 } : {}, ps = Array.from({ length: lim(a.pages, 1, 100, 1) }, () => newPage(id, { ...size, paper: { kind: a.paper || 'ruled', color: a.paper_color || 'white' } })); markLoaded(id);
    tx(() => { ps.forEach(p => put('pages', p.id, p)); put('notebooks', id, { id, name: a.name.slice(0, 120) || 'สมุดใหม่', folder: a.folder_id || null, cover: { c: col(a.cover_color, COVER_COLORS[S.notebooks.size % 8]), k: a.cover || COVERS[S.notebooks.size % 6] }, pages: ps.map(p => p.id), fav: false, created: Date.now(), updated: Date.now(), trashed: null }); });
    if (a.open !== false) await open(id); return { notebook_id: id, page_ids: ps.map(p => p.id) };
  }],
  update_notebook: ['แก้สมุด', 'Rename, move (folder_id "" = no folder), favourite, or change the cover.', ob({ notebook_id: NB, name: str('Name'), folder_id: str('Folder'), favorite: bool('Favourite'), cover_color: hex('Cover colour'), cover: en(COVERS, 'Cover pattern') }), (a, { tx }) => { const n = nbk(a.notebook_id); if (a.folder_id && !S.folders.has(a.folder_id)) throw new Error('No such folder'); tx(() => put('notebooks', n.id, { ...n, name: a.name?.slice(0, 120) || n.name, folder: a.folder_id == null ? n.folder : a.folder_id || null, fav: a.favorite ?? n.fav, cover: { c: col(a.cover_color, n.cover.c), k: a.cover || n.cover.k } })); return { ok: true }; }],
  duplicate_notebook: ['ทำสำเนาสมุด', 'Copy a notebook with all pages.', ob({ notebook_id: NB }), async (a, { tx }) => { const n = nbk(a.notebook_id), id = uid('nb'); await ensure(n.id); markLoaded(id); tx(() => { const ps = n.pages.map(p => { const q = { ...S.pages.get(p), id: uid('pg'), nb: id }; put('pages', q.id, q); return q.id; }); put('notebooks', id, { ...n, id, name: n.name + ' (สำเนา)', pages: ps, created: Date.now(), updated: Date.now() }); }); return { notebook_id: id }; }],
  trash_notebook: ['ย้ายสมุดไปถังขยะ', 'Move a notebook to the trash, or take it out with restore: true.', ob({ notebook_id: NB, restore: bool('Restore from trash') }), (a, { tx }) => { const n = nbk(a.notebook_id); tx(() => put('notebooks', n.id, { ...n, trashed: a.restore ? null : Date.now() })); if (app.nb === n.id && !a.restore) library(); return { ok: true }; }],
  delete_forever: ['ลบสมุดถาวร', 'Permanently delete trashed notebooks. The person must confirm on screen. Omit notebook_ids to empty the trash.', ob({ notebook_ids: arr({ type: 'string' }, 'Trashed notebooks') }), async (a, { tx }) => {
    const l = [...S.notebooks.values()].filter(n => n.trashed && (!a.notebook_ids || a.notebook_ids.includes(n.id))); if (!l.length) throw new Error('Nothing in the trash matches');
    if (!await confirmBox('ลบถาวร?', `${l.map(n => n.name).join(', ')} และหน้าทั้งหมดจะหายไป`)) return { ok: false, reason: 'The person said no' };
    for (const n of l) await ensure(n.id); tx(() => l.forEach(n => { n.pages.forEach(p => put('pages', p, null)); put('notebooks', n.id, null); })); for (const r of [...S.recs.values()]) if (l.some(n => n.id === r.nb)) put('recs', r.id, null); return { ok: true, deleted: l.length };
  }],
  open_notebook: ['เปิดสมุด', 'Open a notebook, optionally at a page number (from 1).', ob({ notebook_id: str('Notebook'), page: num('Page number') }, ['notebook_id']), async a => { await open(nbk(a.notebook_id).id, lim(a.page, 1, 1e4, 0) - 1); return { ok: true, page_id: E.curPage()?.id }; }],
  close_tab: ['ปิดแท็บ', 'Close a notebook tab. Closing the open one shows the next tab, or the library.', ob({ notebook_id: NB }), async a => { const n = nbk(a.notebook_id), i = app.tabs.indexOf(n.id); setTabs(app.tabs.filter(x => x !== n.id)); if (app.nb === n.id) { const t = app.tabs[Math.min(i, app.tabs.length - 1)]; if (t) await open(t); else library(); } else emit('nav'); return { ok: true }; }],
  show_library: ['กลับไปคลังสมุด', 'Go to the library: all, favourites, trash, or one folder.', ob({ show: en(['all', 'fav', 'decks', 'trash'], 'Section; decks is the flashcards'), folder_id: str('Folder') }), a => { library(a.folder_id ? { kind: 'folder', id: a.folder_id } : { kind: a.show || 'all' }); return { ok: true }; }],
  list_pages: ['ดูรายการหน้า', 'Pages of a notebook with paper, title, bookmark and the start of their text.', ob({ notebook_id: NB }), async a => { const n = nbk(a.notebook_id); await ensure(n.id); return { notebook: n.name, pages: n.pages.map((id, i) => { const p = S.pages.get(id); return p ? { number: i + 1, id, paper: p.paper, title: p.title || undefined, bookmark: p.mark || undefined, items: p.items.length, has_ink: p.items.some(x => x.t === 'stroke') || undefined, has_transcript: !!p.ocr || undefined, text: pageText(p).slice(0, 120) || undefined } : { number: i + 1, id, missing: true }; }) }; }],
  go_to_page: ['ไปที่หน้า', 'Scroll to a page number (from 1).', ob({ page: num('Page number') }, ['page']), a => { nbk(); E.goTo(lim(a.page, 1, 1e4, 1) - 1); return { ok: true, page_id: E.curPage()?.id }; }],
  add_pages: ['เพิ่มหน้า', 'Add blank pages after a page number (0 = at the front). Default: after the current page, with its paper.', ob({ notebook_id: NB, count: num('How many, default 1'), after: num('Page number'), paper, paper_color: pcol, landscape: bool('Landscape') }), async (a, { tx }) => {
    const n = nbk(a.notebook_id); await ensure(n.id); const at = lim(a.after, 0, n.pages.length, n.id === app.nb && app.view === 'editor' ? app.page + 1 : n.pages.length), s = S.pages.get(n.pages[Math.max(0, at - 1)]), land = a.landscape ?? s?.w > s?.h;
    const ps = Array.from({ length: lim(a.count, 1, 100, 1) }, () => newPage(n.id, { ...(s && !s.bg && a.landscape == null ? { w: s.w, h: s.h } : land ? { w: 1414, h: 1000 } : {}), paper: { kind: a.paper || (s && !s.bg ? s.paper.kind : 'ruled'), color: a.paper_color || s?.paper.color || 'white' } }));
    tx(() => { ps.forEach(p => put('pages', p.id, p)); savePages(n, n.pages.toSpliced(at, 0, ...ps.map(p => p.id))); }); if (n.id === app.nb && app.view === 'editor') E.goTo(at); return { page_ids: ps.map(p => p.id) };
  }],
  duplicate_page: ['ทำสำเนาหน้า', 'Copy a page and put the copy right after it.', ob({ page_id: PG }), async (a, { tx }) => { const p = await pgOf(a.page_id), n = nbk(p.nb), id = uid('pg'); tx(() => { put('pages', id, { ...p, id, items: p.items.map(i => ({ ...i, id: uid('i') })) }); savePages(n, n.pages.toSpliced(n.pages.indexOf(p.id) + 1, 0, id)); }); return { page_id: id }; }],
  delete_pages: ['ลบหน้า', 'Delete pages. Undoable. A notebook keeps at least one page.', ob({ page_ids: arr({ type: 'string' }, 'Pages') }, ['page_ids']), async (a, { tx }) => { const ps = []; for (const i of a.page_ids) ps.push(await pgOf(i)); tx(() => { for (const p of ps) { const n = nbk(p.nb), l = n.pages.filter(x => x !== p.id); if (!l.length) { const b = newPage(n.id, { w: p.w, h: p.h }); put('pages', b.id, b); l.push(b.id); } savePages(n, l); put('pages', p.id, null); } }); return { ok: true }; }],
  move_page: ['ย้ายหน้า', 'Move a page to another position in its notebook (from 1).', ob({ page_id: PG, to: num('New page number') }, ['to']), async (a, { tx }) => { const p = await pgOf(a.page_id), n = nbk(p.nb), l = n.pages.filter(x => x !== p.id); l.splice(lim(a.to, 1, n.pages.length, 1) - 1, 0, p.id); tx(() => savePages(n, l)); return { ok: true }; }],
  update_page: ['ตั้งค่าหน้า', 'Change paper, title or bookmark, or save a transcript: the text of the handwriting, which makes it searchable.', ob({ page_id: PG, paper, paper_color: pcol, title: str('Title'), bookmark: bool('Bookmark'), transcript: str('Full text of the handwriting on the page') }), async (a, { tx }) => { const p = await pgOf(a.page_id); tx(() => put('pages', p.id, { ...p, paper: { kind: a.paper || p.paper.kind, color: a.paper_color || p.paper.color }, title: a.title ?? p.title, mark: a.bookmark ?? p.mark, ocr: a.transcript ?? p.ocr })); return { ok: true }; }],
  read_page: ['อ่านหน้า', 'Items on a page with ids, positions and text, plus its transcript. Consecutive handwriting strokes are grouped; use view_page to read them.', ob({ page_id: PG, all_strokes: bool('List each stroke with its id') }), async a => {
    const p = await pgOf(a.page_id), items = []; let run = null; const end = () => { if (run) { const b = K.union(run); items.push({ type: 'handwriting', strokes: run.length, x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h) }); run = null; } };
    for (const i of p.items) if (i.t === 'stroke' && i.pen !== 'marker' && !a.all_strokes) (run ||= []).push(i); else { end(); items.push(brief(i)); } end();
    return { page_id: p.id, w: p.w, h: p.h, paper: p.paper, title: p.title, imported_pdf_or_image: !!p.bg, transcript: p.ocr.slice(0, 8000), items: items.slice(0, 250), more: Math.max(0, items.length - 250) || undefined };
  }],
  view_page: ['ดูภาพหน้า', 'See a page as an image, handwriting and drawings included.', ob({ page_id: PG }), async a => { const p = await pgOf(a.page_id); return { page_id: p.id, w: p.w, h: p.h, _image: await F.pageBlob(p, 1.1, 'image/jpeg') }; }],
  add_items: ['เขียนลงหน้า', 'Write or draw on a page: text, stickies, freehand strokes, highlights, shapes, study tape that hides an answer, or an SVG picture. Returns ids and final positions; text height depends on wrapping, so use the returned y + h to place what follows.', ob({ page_id: PG, items: arr(ITEM, 'Items, back to front') }, ['items']), async (a, { tx }) => { const p = await pgOf(a.page_id), add = []; for (const o of a.items) add.push(await make(o, p)); await document.fonts?.ready; tx(() => { E.setItems(p.id, [...S.pages.get(p.id).items, ...add]); touch(p.nb); }); return { items: add.map(i => { const { id, type, x, y, w, h } = brief(i); return { id, type, x, y, w, h }; }), page_h: p.h }; }],
  update_items: ['แก้สิ่งที่อยู่บนหน้า', 'Change items by id: text, color, fill, size, width; move by dx, dy; resize by scale; turn by rotate degrees; layer front or back; open tape.', ob({ page_id: PG, updates: arr(ob({ id: str('Item id'), text: str('Text'), color: hex('Colour'), fill: hex('Fill'), size: num('Font size'), w: num('Text box width'), width: num('Line thickness'), bold: bool('Bold'), font: en(['sans', 'hand', 'serif', 'mono'], 'Font'), dx: num('Move right'), dy: num('Move down'), scale: num('Scale factor'), rotate: num('Degrees clockwise'), layer: en(['front', 'back'], 'Layer'), open: bool('Tape open') }, ['id']), 'Changes') }, ['updates']), async (a, { tx }) => {
    const p = await pgOf(a.page_id); let items = p.items; for (const u of a.updates) {
      const i = items.find(x => x.id === u.id); if (!i) throw new Error('No item ' + u.id); let o = { ...i, c: i.c && col(u.color, i.c) }; const text = i.t === 'text' || i.t === 'note';
      if (text) Object.assign(o, { text: u.text ?? i.text, size: lim(u.size, 8, 200, i.size), w: lim(u.w, 40, 3000, i.w), b: u.bold ?? i.b, font: u.font || i.font }); else if (i.t !== 'img') o.w = lim(u.width, .5, 300, i.w);
      if (u.fill) { if (i.t === 'note') o.bg = col(u.fill); if (i.t === 'shape') o.fill = col(u.fill); } if (i.t === 'tape' && u.open != null) o.open = u.open;
      if (u.dx || u.dy || u.scale || u.rotate) { const b = K.bounds(o); o = K.transform(o, { dx: u.dx || 0, dy: u.dy || 0, k: lim(u.scale, .05, 20, 1), a: (u.rotate || 0) * Math.PI / 180, ox: u.rotate ? b.x + b.w / 2 : b.x, oy: u.rotate ? b.y + b.h / 2 : b.y }); }
      items = u.layer ? items.filter(x => x !== i) : items.map(x => x === i ? o : x); if (u.layer) items = u.layer === 'front' ? [...items, o] : [o, ...items];
    } tx(() => { E.setItems(p.id, items); touch(p.nb); }); return { items: a.updates.map(u => { const { id, x, y, w, h } = brief(items.find(i => i.id === u.id)); return { id, x, y, w, h }; }) };
  }],
  delete_items: ['ลบสิ่งที่อยู่บนหน้า', 'Delete items by id, all handwriting (kind "ink"), or everything (kind "all"). Undoable.', ob({ page_id: PG, ids: arr({ type: 'string' }, 'Item ids'), kind: en(['ink', 'all'], 'Delete by kind') }), async (a, { tx }) => { const p = await pgOf(a.page_id), s = new Set(a.ids), l = p.items.filter(i => !(s.has(i.id) || a.kind === 'all' || a.kind === 'ink' && i.t === 'stroke')); tx(() => E.setItems(p.id, l)); return { deleted: p.items.length - l.length }; }],
  copy_items: ['คัดลอกไปอีกหน้า', 'Copy items to another page, or move them with move: true.', ob({ page_id: PG, ids: arr({ type: 'string' }, 'Item ids'), to_page_id: str('Target page'), move: bool('Remove from the first page') }, ['ids', 'to_page_id']), async (a, { tx }) => { const p = await pgOf(a.page_id), t = await pgOf(a.to_page_id), s = new Set(a.ids), c = p.items.filter(i => s.has(i.id)).map(i => ({ ...i, id: uid('i') })); tx(() => { if (a.move) E.setItems(p.id, p.items.filter(i => !s.has(i.id))); E.setItems(t.id, [...S.pages.get(t.id).items, ...c]); }); return { ids: c.map(i => i.id) }; }],
  select_items: ['เลือกสิ่งที่อยู่บนหน้า', 'Select items on the open page so the person sees them; an empty list clears the selection.', ob({ ids: arr({ type: 'string' }, 'Item ids') }, ['ids']), a => { const p = E.curPage(); if (!p) throw new Error('No page is open'); const l = a.ids.filter(i => p.items.some(x => x.id === i)); if (l.length) E.setTool('lasso'); E.select(l, p.id); return { selected: l.length }; }],
  set_tool: ['เปลี่ยนเครื่องมือ', 'Give the person a drawing tool with colour and size.', ob({ tool: en(Object.keys(E.TOOLS), 'Tool'), color: hex('Colour'), width: num('Thickness; text size for text'), shape: en(['rect', 'ellipse', 'triangle', 'line', 'arrow'], 'For the shape tool'), eraser: en(['stroke', 'part'], 'Erase whole strokes or parts'), ask_now: bool('For the ask tool, which circles something to show you without leaving ink: send at once, or (default) wait for a typed question') }, ['tool']), a => { const o = {}; if (a.color) o[a.tool === 'note' ? 'bg' : 'c'] = col(a.color); if (a.width) o.w = lim(a.width, 1, 200); if (a.shape) o.k = a.shape; if (a.eraser) o.mode = a.eraser; if (a.ask_now != null) o.auto = a.ask_now; E.setTool(a.tool, o); return { ok: true }; }],
  set_zoom: ['ซูม', 'Zoom the page; 0 fits the page width.', ob({ zoom: num('0.2 to 6, or 0') }, ['zoom']), a => { nbk(); a.zoom ? E.zoomAt(a.zoom) : E.fit(); return { ok: true }; }],
  undo: ['ย้อนกลับ', 'Undo the last change.', ob({}), () => ({ undone: undo() })],
  redo: ['ทำซ้ำ', 'Redo the last undone change.', ob({}), () => ({ redone: redo() })],
  export: ['ส่งออก', 'Save a notebook as PDF or a backup file, or a page as PNG. The person confirms the download.', ob({ format: en(['pdf', 'png', 'backup'], 'Format'), notebook_id: NB, page_id: PG, all: bool('Backup of every notebook') }, ['format']), async (a, x) => {
    if (a.format === 'png') { const p = await pgOf(a.page_id); await saveFile(await F.pageBlob(p, 2), (nbk(p.nb).name || 'page') + '.png'); return { ok: true }; }
    if (a.format === 'backup') { const ids = a.all ? [...S.notebooks.keys()] : [nbk(a.notebook_id).id]; await saveFile(await F.backup(ids, a.all), a.all ? 'notemate-backup.json' : S.notebooks.get(ids[0]).name + '.json'); return { ok: true }; }
    const n = nbk(a.notebook_id); await ensure(n.id); await saveFile(await F.exportPdf(n.pages.map(i => S.pages.get(i)).filter(Boolean), x.progress), n.name + '.pdf'); return { ok: true };
  }],
  sync_now: ['ซิงก์สมุด', 'Send and fetch changes between this device and the signed-in account. Only the person can sign in or out, in settings.', ob({}), async () => { if (!Sync.account()) throw new Error('The person is not signed in, so notebooks stay on this device'); await flush(); return { state: await Sync.now(), waiting: Sync.status.left }; }],
  update_settings: ['ตั้งค่าแอป', 'finger: draw, scroll, or auto (draws until a pencil is used). bar: where the tool bar sits. scroll: pages in a column, or side by side and turned with a sideways swipe. ai_side and ai_width: your own panel. scribble: scratching out ink with the pen erases it.', ob({ finger: en(['auto', 'draw', 'scroll'], 'Finger'), bar: en(['top', 'left', 'right'], 'Tool bar place'), theme: en(['auto', 'light', 'dark'], 'Theme'), scroll: en(['vertical', 'horizontal'], 'Page direction'), ai_side: en(['left', 'right'], 'Side of the AI panel'), ai_width: num('AI panel width in px, 280 to 900'), scribble: en(['on', 'off'], 'Scratch out to erase') }), a => { if (a.ai_width) a.ai_width = Math.round(lim(a.ai_width, 280, 900)); saveSettings(a); return { ok: true }; }],
  record_audio: ['อัดเสียง', 'Start or stop recording sound into the open notebook. The person confirms a start that you ask for. You cannot hear recordings.', ob({ action: en(['start', 'stop'], 'Action') }, ['action']), async (a, x) => { if (a.action === 'stop') return { stopped: A.stop() }; nbk(); if (x.group && !await confirmBox('เริ่มอัดเสียง?', 'AI ขอเปิดไมโครโฟนเพื่ออัดเสียงลงสมุดเล่มนี้', 'เริ่มอัด')) return { ok: false, reason: 'The person said no' }; await A.start(); return { ok: true }; }],
  list_recordings: ['ดูเสียงที่อัดไว้', 'Sound recordings of a notebook.', ob({ notebook_id: NB }), a => ({ recordings: A.of(nbk(a.notebook_id).id).map(r => ({ id: r.id, name: r.name, seconds: Math.round(r.dur / 1000), recorded: new Date(r.start).toISOString() })) })],
  play_recording: ['เล่นเสียง', 'Play a recording, optionally from a second. Ink written during it reappears as it plays.', ob({ recording_id: str('Recording'), from: num('Seconds from its start') }, ['recording_id']), async a => { const r = rec(a.recording_id); if (app.nb !== r.nb) await open(r.nb); await A.play(r, (a.from || 0) * 1000); return { ok: true }; }],
  update_recording: ['แก้ชื่อเสียง', 'Rename a recording.', ob({ recording_id: str('Recording'), name: str('Name') }, ['recording_id', 'name']), a => { const r = rec(a.recording_id); put('recs', r.id, { ...r, name: a.name.slice(0, 120) || r.name }); return { ok: true }; }],
  delete_recording: ['ลบเสียง', 'Permanently delete a recording. The person must confirm on screen.', ob({ recording_id: str('Recording') }, ['recording_id']), async a => { const r = rec(a.recording_id); if (!await confirmBox('ลบเสียงนี้?', r.name + ' จะหายไปและเอากลับไม่ได้')) return { ok: false, reason: 'The person said no' }; A.close(r.id); put('recs', r.id, null); return { ok: true }; }],
  list_elements: ['ดูชิ้นส่วน', 'Reusable elements the person saved, and built-in ones.', ob({}), () => ({ elements: D.elements().map(e => ({ id: e.id, name: e.name, w: r1(e.w), h: r1(e.h) })) })],
  save_element: ['เก็บเป็นชิ้นส่วน', 'Save items from a page as a reusable element.', ob({ page_id: PG, ids: arr({ type: 'string' }, 'Item ids'), name: str('Name') }, ['ids', 'name']), async (a, { tx }) => { const p = await pgOf(a.page_id), items = p.items.filter(i => a.ids.includes(i.id)); if (!items.length) throw new Error('No such items'); const id = uid('el'), b = K.union(items), e = { id, name: a.name.slice(0, 60), w: b.w, h: b.h, items: items.map(({ at, ...i }) => K.transform(i, { dx: -b.x, dy: -b.y })) }; if (JSON.stringify(e).length > 200000) throw new Error('ส่วนที่เลือกใหญ่เกินไป เลือกให้น้อยลง'); tx(() => put('elems', id, e)); return { element_id: id }; }],
  insert_element: ['วางชิ้นส่วน', 'Put an element on a page.', ob({ element_id: str('Element'), page_id: PG, x: num('Left; default: middle of the view'), y: num('Top'), scale: num('Size factor, default 1') }, ['element_id']), async (a, { tx }) => {
    const e = D.elements().find(e => e.id === a.element_id); if (!e) throw new Error('No such element'); const p = await pgOf(a.page_id), k = lim(a.scale, .05, 20, 1), c = E.middle(p), add = e.items.map(i => ({ ...K.transform(i, { k, dx: a.x ?? c.x - e.w * k / 2, dy: a.y ?? c.y - e.h * k / 2 }), id: uid('i') }));
    tx(() => { E.setItems(p.id, [...p.items, ...add]); touch(p.nb); }); if (E.curPage()?.id === p.id) { E.setTool('lasso'); E.select(add.map(i => i.id), p.id); } return { ids: add.map(i => i.id) };
  }],
  delete_element: ['ลบชิ้นส่วน', 'Delete a saved element. Undoable.', ob({ element_id: str('Element') }, ['element_id']), (a, { tx }) => { if (!S.elems.has(a.element_id)) throw new Error('No such saved element'); tx(() => put('elems', a.element_id, null)); return { ok: true }; }],
  list_decks: ['ดูชุดการ์ด', 'Flashcard decks, with how many cards are due.', ob({}), () => ({ decks: [...S.decks.values()].map(d => ({ id: d.id, name: d.name, cards: d.cards.length, due: D.due(d).length })) })],
  read_deck: ['อ่านชุดการ์ด', 'Cards of a deck. level 0 is new or forgotten, 5 is well known.', ob({ deck_id: str('Deck') }, ['deck_id']), a => { const d = deck(a.deck_id); return { name: d.name, cards: d.cards.map(c => ({ id: c.id, front: c.q, back: c.a, level: c.n || 0 })) }; }],
  save_deck: ['เขียนชุดการ์ด', 'Create a flashcard deck, or add cards to one by deck_id. Good for turning notes into review questions.', ob({ deck_id: str('Existing deck'), name: str('Deck name'), cards: arr(ob({ front: str('Question'), back: str('Answer') }, ['front', 'back']), 'Cards to add') }), (a, { tx }) => { const old = a.deck_id && deck(a.deck_id), id = old?.id || uid('dk'), d = { id, name: a.name?.slice(0, 120) || old?.name || 'การ์ดใหม่', created: old?.created || Date.now(), cards: [...old?.cards || [], ...(a.cards || []).map(c => ({ id: uid('c'), q: c.front, a: c.back, n: 0, due: 0 }))] }; tx(() => putDeck(d)); return { deck_id: id, cards: d.cards.length }; }],
  edit_cards: ['แก้การ์ด', 'Change or remove cards in a deck.', ob({ deck_id: str('Deck'), updates: arr(ob({ id: str('Card'), front: str('Question'), back: str('Answer') }, ['id']), 'Changes'), remove: arr({ type: 'string' }, 'Card ids to remove') }, ['deck_id']), (a, { tx }) => { const d = deck(a.deck_id), u = new Map((a.updates || []).map(x => [x.id, x])); tx(() => putDeck({ ...d, cards: d.cards.filter(c => !a.remove?.includes(c.id)).map(c => { const x = u.get(c.id); return x ? { ...c, q: x.front ?? c.q, a: x.back ?? c.a } : c; }) })); return { ok: true }; }],
  delete_deck: ['ลบชุดการ์ด', 'Delete a deck. Undoable.', ob({ deck_id: str('Deck') }, ['deck_id']), (a, { tx }) => { const d = deck(a.deck_id); tx(() => put('decks', d.id, null)); return { ok: true }; }],
  study_deck: ['ทบทวนการ์ด', 'Open a deck on screen so the person can review it.', ob({ deck_id: str('Deck') }, ['deck_id']), a => { D.study(deck(a.deck_id).id); return { ok: true }; }],
};
const rec = id => { const r = S.recs.get(id); if (!r) throw new Error('No such recording'); return r; };
const deck = id => { const d = S.decks.get(id); if (!d) throw new Error('No such deck'); return d; };
const putDeck = d => { if (JSON.stringify(d).length > 200000) throw new Error('ชุดการ์ดนี้เต็มแล้ว สร้างชุดใหม่ต่อได้เลย'); put('decks', d.id, d); };

export function check(s, v, at = 'input') { // just enough JSON Schema for the commands above
  const t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v; if (t !== s.type) throw new Error(`${at} must be ${s.type}, got ${t}`);
  if (t === 'number' && !isFinite(v)) throw new Error(`${at} is not a number`); if (s.enum && !s.enum.includes(v)) throw new Error(`${at} must be one of ${s.enum.join(', ')}`);
  if (t === 'array') v.forEach((x, i) => check(s.items, x, `${at}[${i}]`));
  if (t === 'object' && s.properties) { for (const k of s.required) if (v[k] === undefined) throw new Error(`${at}.${k} is required`); for (const k in v) { if (!Object.hasOwn(s.properties, k)) throw new Error(`${at}.${k} is not a known field`); check(s.properties[k], v[k], `${at}.${k}`); } }
}
export async function run(name, input = {}, ctx = {}) {
  if (!Object.hasOwn(C, name)) throw new Error('No command ' + name); const [label, , schema, f] = C[name];
  input = Object.fromEntries(Object.entries(input || {}).filter(([, v]) => v != null)); check(schema, input); E.commitText();
  return f(input, { ...ctx, tx: g => tx(ctx.group ? 'AI: ' + label : label, g, ctx.group) });
}
async function open(id, page = -1) { await ensure(id); E.commitText(); const same = app.nb === id && app.view === 'editor'; if (!same) keepPlace(); app.view = 'editor'; app.nb = id; if (!app.tabs.includes(id)) setTabs([...app.tabs, id].slice(-8)); if (!same || page >= 0) E.openView(page >= 0 ? page : places.get(id) || 0); emit('nav'); }
const places = new Map(), keepPlace = () => app.view === 'editor' && places.set(app.nb, app.page);
export function setTabs(l) { app.tabs = l; try { localStorage.cn_tabs = JSON.stringify(l); } catch { } }
export function loadTabs() { try { app.tabs = JSON.parse(localStorage.cn_tabs || '[]').filter(i => S.notebooks.get(i) && !S.notebooks.get(i).trashed); } catch { } }
export function library(filter) { E.commitText(); keepPlace(); E.select(null); app.view = 'library'; app.nb = null; if (filter) app.filter = filter; emit('nav'); }

export async function importFiles(files, { folder, progress } = {}) { // files chosen by the person
  const pics = files.filter(f => f.type.startsWith('image/')); let last;
  for (const f of files) {
    if (/\.json$/i.test(f.name) || f.type === 'application/json') { await F.restore(f); continue; }
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) { if (!pics.includes(f)) throw new Error('เปิดไฟล์ ' + f.name + ' ไม่ได้ ใช้ PDF รูปภาพ หรือไฟล์สำรอง'); continue; }
    const ps = await F.importPdf(f, progress); last = addBook(f.name.replace(/\.pdf$/i, ''), folder, ps);
  }
  if (pics.length) { const id = addBook('รูปภาพ', folder, pics.map(() => ({}))); await open(id); for (let i = 0; i < pics.length; i++) await E.insertImage(pics[i], S.pages.get(S.notebooks.get(id).pages[i])); return; }
  if (last) await open(last);
}
function addBook(name, folder, ps) { const id = uid('nb'); markLoaded(id); const pages = ps.map(p => newPage(id, { paper: { kind: 'blank', color: 'white' }, ...p })); tx('นำเข้า', () => { pages.forEach(p => put('pages', p.id, p)); put('notebooks', id, { id, name, folder: folder || null, cover: { c: COVER_COLORS[S.notebooks.size % 8], k: 'band' }, pages: pages.map(p => p.id), fav: false, created: Date.now(), updated: Date.now(), trashed: null }); }); return id; }
