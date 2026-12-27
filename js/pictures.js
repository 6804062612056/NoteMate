// Pictures that the AI sends in the chat: drawings it writes itself as SVG, and generated ones from an image model with the person's own key.
import { uid } from './store.js';

// Prices are what each service lists for one picture of about 1024 x 1024 (checked 2026-12-26). The prompt itself adds a little.
export const MAKERS = {
  gemini: { name: 'Gemini', model: 'gemini-3.1-flash-lite-image', price: '$0.034' },
  openai: { name: 'OpenAI', model: 'gpt-image-2.6-flare', price: '$0.025' },
};
const made = new Map(); // pictures of this visit, so that one can be put on a page later
export const picture = id => made.get(id);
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
