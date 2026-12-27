// Pictures that the AI sends in the chat: drawings it writes itself as SVG, and generated ones from an image model with the person's own key.
import { uid, getAsset } from './store.js';

// Prices are what each service lists for one picture of about 1024 x 1024 (checked 2026-12-26). The prompt itself adds a little.
export const MAKERS = {
  gemini: { name: 'Gemini', model: 'gemini-3.1-flash-lite-image', price: '$0.034' },
  openai: { name: 'OpenAI', model: 'gpt-image-2.6-flare', price: '$0.025' },
};
const made = new Map(); // pictures of this visit, so that one can be put on a page later
export const older = new Map(); // of pictures in chats from before: their stored id → { title, credit }
let sheet = []; // ids of the last search, in the order of their numbers
// A picture by its id, by its number on the last sheet, or one that an older chat shows, which is fetched. Null when there is none.
export async function find(id) {
  id = String(id ?? '').trim().replace(/^#/, ''); const p = made.get(id) || made.get(/^\d{1,2}$/.test(id) ? sheet[id - 1] : ''); if (p || !id || /^\d+$/.test(id)) return p || null;
  try { const b = await getAsset(id), im = await load(b), o = older.get(id), q = Object.assign(keep(b, im.naturalWidth, im.naturalHeight, o?.title), o?.credit && { credit: o.credit }); made.set(id, q); return q; } catch { return null; }
}
function keep(blob, w, h, title) { const p = { id: uid('pic'), blob, w, h, title: String(title || 'รูป').slice(0, 80), url: URL.createObjectURL(blob) }; made.set(p.id, p); return p; }
// A picture the person sent in the chat, so that it can be put on a page.
export async function attached(blob, title) { const im = await load(blob); return keep(blob, im.naturalWidth, im.naturalHeight, title).id; }
const load = async blob => { const url = URL.createObjectURL(blob), im = new Image(); try { im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); } };

// The AI often leaves out the names of the formats, without which it is not drawn.
export const named = svg => svg.replace(/<svg(?=[\s>])[^>]*/, t => t + (/\sxmlns=/.test(t) ? '' : ' xmlns="http://www.w3.org/2000/svg"') + (/xlink:/.test(svg) && !/xmlns:xlink=/.test(t) ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ''));
// The SVG is only ever loaded as an image, where scripts and outside files do not run, and what is kept is a PNG of it.
export async function drawing(svg, title) {
  if (svg.length > 300000) throw new Error('The SVG is too long');
  const at = svg.indexOf('<svg'); svg = named(svg); const doc = new DOMParser().parseFromString(at > 0 ? svg.slice(at) : svg, 'image/svg+xml'), root = doc.documentElement; if (root.nodeName !== 'svg' || doc.querySelector('parsererror')) throw new Error('Not valid SVG: ' + (doc.querySelector('parsererror')?.textContent || 'no svg element').slice(0, 200));
  root.querySelectorAll('script,foreignObject,iframe,audio,video').forEach(e => e.remove());
  for (const e of [root, ...root.querySelectorAll('*')]) for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /href$/i.test(a.name) && !/^(#|data:image\/(png|jpe?g|webp|gif))/i.test(a.value.trim())) e.removeAttribute(a.name);
  const box = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), w = box[2] > 0 ? box[2] : parseFloat(root.getAttribute('width')) || 800, h = box[3] > 0 ? box[3] : parseFloat(root.getAttribute('height')) || 600, k = 1600 / Math.max(w, h);
  if (!(box[2] > 0)) root.setAttribute('viewBox', `0 0 ${w} ${h}`); const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); root.setAttribute('width', cv.width); root.setAttribute('height', cv.height);
  let im; try { im = await load(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' })); } catch { throw new Error('The SVG could not be drawn'); }
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
  return keep(await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('The SVG could not be drawn')), 'image/png')), cv.width, cv.height, title);
}

const ask = async (url, headers, body, signal) => {
  let r; try { r = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Could not reach the image service'); }
  const j = await r.json().catch(() => null); if (!r.ok) throw new Error(`The image service refused (${r.status}): ${String(j?.error?.message || '').slice(0, 300)}`); return j;
};
export async function generate(id, key, prompt, shape, title, signal, onUsage) {
  let data, type = 'image/png';
  if (id === 'gemini') {
    const j = await ask(`https://generativelanguage.googleapis.com/v1beta/models/${MAKERS.gemini.model}:generateContent`, { 'x-goog-api-key': key }, { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: { wide: '4:3', tall: '3:4' }[shape] || '1:1' } } }, signal); const u = j?.usageMetadata; if (u) onUsage?.({ input: u.promptTokenCount, cached: u.cachedContentTokenCount, output: (u.totalTokenCount || 0) - (u.promptTokenCount || 0) });
    const c = j?.candidates?.[0], got = c?.content?.parts?.findLast(p => p.inlineData?.data && !p.thought)?.inlineData; if (!got) throw new Error('No picture came back: ' + (j?.promptFeedback?.blockReason || c?.finishReason || 'no reason given')); data = got.data; type = got.mimeType || type;
  } else {
    const j = await ask('https://api.openai.com/v1/images/generations', { Authorization: 'Bearer ' + key }, { model: MAKERS.openai.model, prompt, quality: 'low', size: { wide: '1536x1024', tall: '1024x1536' }[shape] || '1024x1024', n: 1 }, signal); if (j?.usage) onUsage?.({ input: j.usage.input_tokens, cached: 0, output: j.usage.output_tokens });
    data = j?.data?.[0]?.b64_json; if (!data) throw new Error('No picture came back');
  }
  if (!/^image\/(png|jpeg|webp)$/.test(type)) throw new Error('Unknown picture type'); const blob = new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type }), im = await load(blob); return keep(blob, im.naturalWidth, im.naturalHeight, title);
}

// ---------- pictures from the internet ----------
// Only from two collections of free pictures, Wikimedia Commons and Openverse, which let any page ask them. All that is sent is the search words. Only licences under which a picture may be used again are taken. Who made it is kept with the picture (credit), to be read in its menu, and is not written on the page.
const FREE = /^(cc0|cc by(-sa)?( |$)|public domain|pdm|no restrictions)/i, bare = s => new DOMParser().parseFromString(String(s || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim(), short = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
async function within(url, signal, how, ms = 12000) { const c = new AbortController(), stop = () => c.abort(), t = setTimeout(stop, ms); signal?.addEventListener('abort', stop); try { const r = await fetch(url, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('status ' + r.status); return await r[how](); } finally { clearTimeout(t); signal?.removeEventListener('abort', stop); } }
const by = (who, licence, where) => `ภาพ: ${short(bare(who) || 'ไม่ระบุชื่อ', 40)} · ${/^(public domain|pdm|no restrictions)/i.test(licence) ? 'สาธารณสมบัติ' : licence} · ${where}`;
async function commons(q, signal) {
  const j = await within('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: '14', gsrsearch: q + ' filetype:bitmap|drawing', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'LicenseShortName|Artist|ObjectName' }), signal, 'json'); if (j.error) throw new Error(j.error.code);
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map(p => { const i = p.imageinfo?.[0], m = i?.extmetadata || {}, licence = bare(m.LicenseShortName?.value); return i && /^image\/(jpeg|png|webp|svg)/.test(i.mime) && FREE.test(licence) && (Math.min(i.width, i.height) >= 240 || /svg/.test(i.mime)) ? { url: i.thumburl || i.url, title: bare(m.ObjectName?.value) || p.title.replace(/^File:|\.\w+$/g, ''), credit: by(m.Artist?.value, licence, 'Wikimedia Commons') } : null; }).filter(Boolean);
}
async function openverse(q, signal) {
  const j = await within('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, page_size: '12', license: 'cc0,pdm,by,by-sa', mature: 'false' }), signal, 'json');
  return (j.results || []).map(p => ({ url: p.thumbnail, title: p.title || q, credit: by(p.creator, p.license === 'pdm' ? 'Public domain' : p.license === 'cc0' ? 'CC0' : `CC ${p.license.toUpperCase()} ${p.license_version || ''}`.trim(), 'Openverse') })).filter(p => p.url);
}
async function fetched(p, signal) { // as a picture of at most 1100 px on white
  const im = await load(await within(p.url, signal, 'blob', 15000)), k = Math.min(1, 1100 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); if (!(cv.width > 40 && cv.height > 40)) throw new Error('too small');
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height); return { ...p, w: cv.width, h: cv.height, blob: await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('not drawn')), 'image/jpeg', .87)) };
}
// Looks for each of the words. Gives the pictures, kept so that they can be placed, and one sheet that shows them all with their numbers.
export async function search(queries, signal, most = 4) {
  const failed = [], found = (await Promise.all(queries.map(async q => {
    const got = []; let l = [], err = null;
    for (const from of [commons, openverse]) { // the second only when the first has too little
      if (got.length >= 2) break; try { l = await from(q.normalize('NFC'), signal); } catch (e) { err = e; l = []; } if (signal?.aborted) throw new DOMException('stopped', 'AbortError');
      for (let k = 0; k < l.length && got.length < most; k += most) got.push(...(await Promise.allSettled(l.slice(k, k + most).map(p => fetched(p, signal)))).filter(r => r.status === 'fulfilled').map(r => r.value).slice(0, most - got.length));
    }
    if (!got.length) failed.push(err ? `${q}: could not be reached` : `${q}: nothing found`); return got.map(p => ({ ...p, q }));
  }))).flat(); if (!found.length) return { pictures: [], failed };
  const cols = Math.min(4, found.length), W = 240, H = 200, cv = document.createElement('canvas'); cv.width = cols * W; cv.height = Math.ceil(found.length / cols) * H; const c = cv.getContext('2d'); c.fillStyle = '#e9ebf0'; c.fillRect(0, 0, cv.width, cv.height); const pictures = [];
  for (const [k, p] of found.entries()) { const kept = Object.assign(keep(p.blob, p.w, p.h, p.title), { credit: p.credit, n: k + 1 }), im = await load(p.blob), f = Math.min((W - 10) / p.w, (H - 10) / p.h), x = k % cols * W, y = Math.floor(k / cols) * H; c.drawImage(im, x + (W - p.w * f) / 2, y + (H - p.h * f) / 2, p.w * f, p.h * f); c.fillStyle = '#16181f'; c.fillRect(x + 5, y + 5, 34, 28); c.fillStyle = '#fff'; c.font = '700 20px sans-serif'; c.textAlign = 'center'; c.fillText(String(k + 1), x + 22, y + 26); pictures.push({ number: k + 1, picture_id: kept.id, for: p.q, title: kept.title, w: p.w, h: p.h }); }
  sheet = pictures.map(p => p.picture_id); return { pictures, failed, sheet: await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .8)) };
}
