// Google Drive: pictures, imported PDFs, AI chats, and a backup file of every notebook, in the person's own Drive.
// No PDF with the handwriting in it is made here: the person exports one when they want it. Ones that older versions sent are left alone.
// The scope is drive.file, so the app sees only the files it made. Handwriting, text and settings still travel through js/sync.js.
// Google's pass lasts about an hour. supabase/functions/drive-pass gives a new one while it holds the person's permission. When it does not,
// the person has to link Drive again, so everything here must cope with not having a pass.
export const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const QUIET = 30000; // a whole file is sent every time, so wait until the writing has stopped
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', DIR = 'application/vnd.google-apps.folder', PASS = 'nm_drive_pass';
export const status = { state: 'off', left: 0, at: 0 }; // off, wait, busy, ok, expired, scope, noapi, quota, offline, error
let me = null, hooks = null, timer = 0, running = null, last = 0, slow = QUIET, next = new Map(), folders = {};

// ---------- what this device remembers ----------
const get = k => { try { return JSON.parse(localStorage[k] || 'null'); } catch { return null; } }, set = (k, v) => { try { if (v) localStorage[k] = JSON.stringify(v); else delete localStorage[k]; } catch { /* storage is blocked */ } };
const slot = id => 'nm_drive_' + id, mine = () => me && get(slot(me)), keep = f => { const o = mine(); if (o) { f(o); set(slot(me), o); } };
export const use = id => { me = id; };
export const on = () => !!mine();
const pass = () => { const p = get(PASS); return p && p.id === me && p.until > Date.now() + 60000 ? p.t : null; };
let renewer = null, hold = 0, asking = null; // renewer: asks for a new pass. hold: not to be asked before this time, because the last answer was no
export const renewWith = f => { renewer = f; };
const can = () => !!pass() || !!renewer && Date.now() >= hold;
export const ready = () => on() && can();
async function fresh() { // a pass that works, asked for once however many calls need it
  const t = pass(); if (t) return t; if (!can()) throw fail('expired');
  await (asking ||= (async () => {
    const id = me; let r; try { r = await renewer(id); } catch (e) { if (navigator.onLine === false) throw fail('offline'); console.warn('drive pass', e.message); hold = Date.now() + 60000; throw fail('expired'); }
    if (!r?.token) { hold = Date.now() + 600000; throw fail('expired'); } // another device may link Drive meanwhile, so it asks again later
    if (renewer) set(PASS, { id, t: r.token, until: Date.now() + (r.expires_in || 3600) * 1000 - 100000 });
  })().finally(() => { asking = null; }));
  return pass() || (() => { throw fail('expired'); })();
}
export function grant(id, t) { hold = 0; set(PASS, { id, t, until: Date.now() + 3500000 }); if (!get(slot(id))) set(slot(id), { all: true, todo: {} }); }
// The person must have let the app use Drive once. Google lets them untick that box while signing in, so it is tried out before it counts.
export const linked = () => !!mine()?.ok;
export async function check() { try { await root(); keep(o => { o.ok = true; }); return ''; } catch (e) { if (e.code === 'scope') status.state = 'scope'; return e.code || 'error'; } }
export const dropPass = () => set(PASS, null);
export function forget(id) { dropPass(); set(slot(id), null); }
export const trouble = code => { if (on()) say(['expired', 'scope', 'noapi', 'quota', 'offline'].includes(code) ? code : 'error'); };
const say = s => { status.state = s; status.left = Object.keys(mine()?.todo || {}).length; hooks?.status(); };

// ---------- talking to Drive ----------
const fail = (code, m) => Object.assign(new Error(m || code), { code });
async function call(url, o = {}, again) {
  const t = await fresh(); let r;
  try { r = await fetch(url, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + t } }); } catch { throw fail('offline'); }
  if (r.ok) return r; const said = await r.text().catch(() => '');
  if (r.status === 401) { if (pass() === t) dropPass(); if (!again && can()) return call(url, o, true); throw fail('expired'); }
  if (r.status === 403) { if (/accessNotConfigured|SERVICE_DISABLED/.test(said)) throw fail('noapi'); if (/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions/.test(said)) { dropPass(); hold = Infinity; throw fail('scope'); } if (/storageQuotaExceeded/.test(said)) throw fail('quota'); }
  throw fail(r.status === 404 ? 'gone' : 'error', 'Drive ' + r.status);
}
const has = (k, v) => `appProperties has { key='${k}' and value='${v}' }`;
const list = (props, fields = 'id,name,appProperties') => find([...Object.entries(props).map(p => has(...p)), 'trashed = false'].join(' and '), fields);
const find = async (q, fields) => {
  const out = []; let page = '';
  do { const r = await (await call(`${API}?${new URLSearchParams({ q, fields: `nextPageToken,files(${fields})`, orderBy: 'modifiedTime desc', pageSize: '200', ...(page && { pageToken: page }) })}`)).json(); out.push(...r.files); page = r.nextPageToken; } while (page); return out;
};
const tidy = n => n.replace(/[\/\\\u0000-\u001f]/g, '-').trim() || 'สมุด';
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body) });
const makeDir = async (name, parent, props) => (await (await call(API + '?fields=id', json('POST', { name, mimeType: DIR, appProperties: props, ...(parent && { parents: [parent] }) }))).json()).id;
const folder = (kind, name, parent) => folders[kind] ||= (async () => (await list({ nmKind: kind }))[0]?.id || makeDir(name, await parent?.(), { nmKind: kind }))().catch(e => { delete folders[kind]; throw e; });
const root = () => folder('root', 'NoteMate'), attached = () => folder('files', 'ไฟล์แนบ', root);
async function send(id, meta, blob) { // a new file, or a new version of file `id`
  const url = (id ? `${UP}/${id}` : UP) + '?fields=id,trashed&uploadType=', method = id ? 'PATCH' : 'POST';
  if (blob.size > 4.5e6) {
    const to = (await call(url + 'resumable', json(method, meta))).headers.get('Location'); if (!to) throw fail('error', 'no upload address');
    return (await call(to, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob })).json();
  }
  const cut = 'nm' + Math.random().toString(36).slice(2) + Date.now().toString(36), body = new Blob([`--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${cut}\r\nContent-Type: ${blob.type}\r\n\r\n`, blob, `\r\n--${cut}--`]);
  return (await call(url + 'multipart', { method, headers: { 'Content-Type': 'multipart/related; boundary=' + cut }, body })).json();
}

// ---------- pictures ----------
const EXT = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg', 'audio/mp4': '.m4a', 'audio/webm': '.webm' };
export async function putAsset(id, blob) {
  const type = (blob.type || 'application/octet-stream').split(';')[0], go = async () => send(null, { name: blob.name ? tidy(blob.name) : id + (EXT[type] || ''), mimeType: type, parents: [await attached()], appProperties: { nmAsset: id } }, blob.type ? blob : new Blob([blob], { type }));
  if ((await list({ nmAsset: id }, 'id')).length) return; // it got there, only the answer was lost
  // Drive takes a file for a folder that is in its trash without a word, and the file is then in the trash too. So the folder is looked at first, and the answer afterwards.
  const at = folders.files && await attached(); if (at && await call(`${API}/${at}?fields=id,trashed`).then(r => r.json()).then(f => f.trashed, e => { if (e.code !== 'gone') throw e; return true; })) folders = {};
  for (let again = 0; ; again++) try { if (!(await go()).trashed) return; if (again) throw fail('error', 'the folder is in the trash'); folders = {}; } catch (e) { if (e.code !== 'gone' || again) throw e; folders = {}; }
}
// A large file to be read piece by piece: how long it is, and a way to read from one byte up to another. Null when it is not in Drive.
export async function parts(id) {
  const [f] = await list({ nmAsset: id }, 'id,size'); if (!f) return null;
  return { size: +f.size, read: async (from, to) => { const r = await call(`${API}/${f.id}?alt=media`, { headers: { Range: `bytes=${from}-${to - 1}` } }); if (r.status !== 206) { r.body?.cancel().catch(() => {}); throw fail('error', 'no parts'); } return new Uint8Array(await r.arrayBuffer()); } };
}
export async function getAsset(id) { const [f] = await list({ nmAsset: id }); return f ? (await call(`${API}/${f.id}?alt=media`)).blob() : null; }

// ---------- notebooks ----------
export function begin(h) {
  hooks = h; if (!on()) return say('off');
  // form 2: the copies no longer hold the pictures, so all of them are made once more
  keep(o => { delete o.binned; if (o.form !== 2) { o.form = 2; o.all = true; } }); if (mine().all) keep(o => { for (const b of h.books()) o.todo[b] ||= 1; delete o.all; });
  if (!can()) return say('expired'); say('wait'); plan(4000);
}
export const rescan = () => keep(o => { o.all = true; }); // look at every notebook when the app opens next
export function touched(nb) { if (!nb || !on()) return; last = Date.now(); keep(o => { o.todo[nb] = (o.todo[nb] || 0) + 1; }); if (running) return; if (!can()) return status.state === 'scope' || say('expired'); if (['ok', 'wait'].includes(status.state)) say('wait'); plan(hooks && hooks.state(nb) !== 'live' ? 2000 : QUIET); }
export function dropped(nb, files) { // deleted for good in the app. This is written down, because a notebook that is merely missing on this device must not cost anything in Drive.
  if (!on()) return; keep(o => { (o.gone ||= {})[nb] = 1; if (files?.length) (o.unused ||= {})[nb] = files; }); touched(nb);
}
const plan = ms => { clearTimeout(timer); timer = setTimeout(() => now(), ms); };
export function back() { if (on() && can() && !running) plan(Object.keys(mine().todo).length ? Math.max(2000, QUIET - (Date.now() - last)) : 1500); } // with nothing to send, it still looks for folders thrown away in Drive
export function now(asked) {
  if (!on() || !hooks) return Promise.resolve(status.state); clearTimeout(timer); if (running) return running;
  if (!can()) { if (status.state !== 'scope') say('expired'); return Promise.resolve(status.state); }
  const job = () => round(asked).then(() => { slow = QUIET; }, e => { if (e.code === 'paused') return say('wait'); console.warn('drive', e.code, e.message); say(['expired', 'scope', 'noapi', 'quota', 'offline'].includes(e.code) ? e.code : 'error'); slow = Math.min(slow * 2, 900000); });
  return running = (navigator.locks ? navigator.locks.request('nm-drive', { ifAvailable: true }, l => l && job()) : job()).then(() => status.state).finally(() => { running = null; if (on() && can() && Object.keys(mine().todo).length) plan(['wait', 'busy'].includes(status.state) ? QUIET : slow); });
}
async function round(asked) {
  const from = Date.now(), still = () => { if (!asked && last > from) throw fail('paused'); }; say('busy'); await hooks.before(); await mend(await thrown()); let bad = null;
  for (const [nb, n] of Object.entries(mine()?.todo || {})) {
    still(); if (!asked && next.get(nb) > Date.now() && hooks.state(nb) === 'live') continue;
    try { await save(nb, still); } catch (e) { if (['paused', 'expired', 'scope', 'noapi', 'quota', 'offline'].includes(e.code)) throw e; bad = e; continue; }
    keep(o => { if (o.todo[nb] === n) delete o.todo[nb]; }); say('busy');
  }
  if (bad) throw bad; if (!on()) return; status.at = Date.now(); say(Object.keys(mine().todo).length ? 'wait' : 'ok');
}
// A notebook whose folder the person threw away in Drive goes to the app's own trash. A folder that cannot be found at all counts only
// while the NoteMate folder this device knew is still there: otherwise everything may just be out of reach, for example after the permission was taken away and given again.
async function thrown() {
  const l = await find('(' + ['dir', 'root', 'files'].map(k => has('nmKind', k)).join(' or ') + ')', 'id,trashed,appProperties'), out = new Set(l.filter(f => f.trashed).map(f => f.id)), live = new Set(l.filter(f => !f.trashed || f.appProperties.nmBy).map(f => f.appProperties.nmBook)), lost = new Map();
  for (const k of ['root', 'files']) if (folders[k] && out.has(await folders[k].catch(() => 0))) delete folders[k]; // nothing new may go into a folder that is in the trash
  for (const f of l) { const nb = f.appProperties.nmBook; if (f.trashed && nb && !live.has(nb)) lost.set(nb, [...lost.get(nb) || [], f.id]); }
  const was = mine()?.seen || {}, root = l.find(f => f.id === was.root && !f.trashed), all = new Set(l.map(f => f.id)), seen = { root: (root || l.find(f => !f.trashed && f.appProperties.nmKind === 'root'))?.id, dirs: {} };
  if (root) for (const [nb, id] of Object.entries(was.dirs)) if (!live.has(nb) && !lost.has(nb) && !all.has(id) && hooks.name(nb) != null) try { seen.dirs[nb] = id; await call(`${API}/${id}?fields=id`); } catch (e) { if (e.code !== 'gone') throw e; lost.set(nb, [id]); }
  for (const f of l) if (!f.trashed && f.appProperties.nmBook) seen.dirs[f.appProperties.nmBook] = f.id;
  if (lost.size) hooks.lost(lost); keep(o => { o.seen = seen; });
  return l.filter(f => !f.trashed && f.appProperties.nmKind === 'files').map(f => f.id);
}
// Sends pictures and PDFs again that a notebook needs, that are not in Drive, and that this device still has or can get from where older versions kept them. Every notebook is looked at once, then whenever it
// changed, and all of them again when the folder is another one than before, because the old one was thrown away.
async function mend(dirs) {
  const key = dirs.sort().join(), was = mine()?.whole, done = was?.key === key ? was.done : {}, todo = mine()?.todo || {}, books = hooks.books().filter(b => !done[b] || todo[b]); if (!books.length) return;
  const have = new Set(dirs.length ? (await find(`(${dirs.map(d => `'${d}' in parents`).join(' or ')}) and trashed = false`, 'id,appProperties')).map(f => f.appProperties?.nmAsset) : []);
  for (const b of books) { const need = await hooks.files(b); if (!need) continue; const gone = need.filter(id => !have.has(id)); if (gone.length) await hooks.resend(gone); done[b] = 1; }
  keep(o => { o.whole = { key, done }; });
}
const digest = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
async function save(nb, still) {
  const state = hooks.state(nb); if (state === 'gone' && !mine().gone?.[nb]) return;
  if (state !== 'gone') { keep(o => { delete o.gone?.[nb]; delete o.unused?.[nb]; }); for (const id of mine().binned?.[nb] || []) await unbin(id); keep(o => { delete o.binned?.[nb]; }); } // it is back: the deletion was undone
  if (state !== 'live') return bin(nb, state === 'gone');
  const name = tidy(hooks.name(nb));
  const note = new Blob([await hooks.note(nb)], { type: 'application/json' }), hash = await digest(note); still();
  for (let again = 0; ; again++) try {
    const have = Object.fromEntries((await list({ nmBook: nb })).reverse().map(f => [f.appProperties.nmKind, f])); let dir = have.dir?.id; // another device may have sent this already
    if (!dir && !again && await bringBack(nb)) return await save(nb, still);
    if (!dir) { const top = await root(); dir = await makeDir(name, top, { nmKind: 'dir', nmBook: nb }); keep(o => { if (o.seen) { o.seen.root ||= top; o.seen.dirs[nb] = dir; } }); } else if (have.dir.name !== name) await call(`${API}/${dir}`, json('PATCH', { name }));
    const f = have.note, file = name + '.notemate'; if (f && f.appProperties.nmHash === hash && f.name === file) return; still();
    await send(f?.id, { name: file, mimeType: note.type, appProperties: { nmKind: 'note', nmBook: nb, nmHash: hash }, ...(!f && { parents: [dir] }) }, note); next.set(nb, Date.now() + note.size / 100); // 10 more seconds of rest for each MB
    return;
  } catch (e) { if (e.code !== 'gone' || again) throw e; folders = {}; }
}
// Files go to Drive's trash, never further. nmBy marks the ones the app put there, so that they are not taken for something the person deleted in Drive.
const patch = async (id, meta) => (await call(`${API}/${id}?fields=id,trashed`, json('PATCH', meta))).json();
const toBin = id => patch(id, { trashed: true, appProperties: { nmBy: 'app' } }).catch(e => { if (e.code !== 'gone') throw e; });
async function unbin(id) { // false: it is not there any more, or the folder around it is in the trash as well
  try { if ((await patch(id, { trashed: false })).trashed) return false; await patch(id, { appProperties: { nmBy: null } }); return true; } catch (e) { if (!['gone', 'error'].includes(e.code)) throw e; return false; }
}
async function bringBack(nb) {
  const l = (await find([has('nmBook', nb), has('nmKind', 'dir'), has('nmBy', 'app')].join(' and '), 'id,trashed')).filter(f => f.trashed); let ok = false;
  for (const f of l) if (ok) await patch(f.id, { appProperties: { nmBy: null } }); else ok = await unbin(f.id);
  return ok;
}
async function bin(nb, gone) {
  for (const f of await list({ nmBook: nb, nmKind: 'dir' })) await toBin(f.id);
  keep(o => { delete o.seen?.dirs[nb]; }); if (!gone) return;
  const files = mine().unused?.[nb] || [], used = files.length && await hooks.used(); // not known for sure: the files stay
  if (used) for (const id of files) if (!used.has(id)) for (const f of await list({ nmAsset: id })) { keep(o => { ((o.binned ||= {})[nb] ||= []).push(f.id); }); await toBin(f.id); }
  keep(o => { delete o.unused?.[nb]; if (hooks.state(nb) === 'gone') delete o.gone?.[nb]; });
}
// ---------- AI chats: js/talks.js decides what goes where ----------
const CHAT = 'แชต AI - ';
export const chatName = n => (n.startsWith(CHAT) ? n.slice(CHAT.length) : n).replace(/\.json$/, '');
export const chats = {
  list: () => find('(' + ['chat', 'chats', 'dir'].map(k => has('nmKind', k)).join(' or ') + ')', 'id,name,trashed,parents,appProperties'), // with the folders of the notebooks, and the ones in the trash too
  get: async id => (await call(`${API}/${id}?alt=media`)).json(), bin: toBin,
  // nb: the notebook it belongs to, whose folder is `home`. Null: that folder is not there yet, so the notebook is sent first.
  async put(fid, { id, name, rev, at, nb, home }, text) {
    if (nb && !home) { if (hooks?.state(nb) === 'live' && !mine()?.todo[nb]) touched(nb); return null; }
    const meta = { name: CHAT + tidy(name) + '.json', mimeType: 'application/json', appProperties: { nmKind: 'chat', nmChat: id, nmRev: rev, nmAt: String(at), ...(nb && { nmIn: nb }) } }, blob = new Blob([text], { type: 'application/json' });
    for (let again = 0; ; again++) try { const dir = nb ? home : await folder('chats', 'แชต AI', root), f = await send(fid, fid ? meta : { ...meta, parents: [dir] }, blob); if (!f.trashed) return { fid: f.id, dir }; if (nb && !fid) return null; if (again) throw fail('error', 'the folder is in the trash'); fid = null; folders = {}; }
    catch (e) { if (e.code !== 'gone' || again) throw e; if (nb && !fid) return null; fid = null; folders = {}; }
  },
};
export const copies = async () => (await list({ nmKind: 'note' }, 'id,name,modifiedTime,size')).map(f => ({ id: f.id, name: f.name.replace(/\.notemate$/, ''), at: Date.parse(f.modifiedTime), size: +f.size }));
export const fetchCopy = async id => (await call(`${API}/${id}?alt=media`)).blob();
