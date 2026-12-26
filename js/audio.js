// Sound recordings: kept per notebook, and tied to the ink written while recording.
import { S, app, on, emit, uid, put, flush, putAudio, getAudio } from './store.js';
import { $, h, icon, btn, toast, popover, closePop, askText } from './ui.js';

const PART = 15 * 60e3; // a long lecture is saved in parts, so a closed page loses little
export const of = nb => [...S.recs.values()].filter(r => r.nb === nb).sort((a, b) => a.start - b.start);
export const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)), p = n => String(n).padStart(2, '0'); return s >= 3600 ? `${s / 3600 | 0}:${p((s / 60 | 0) % 60)}:${p(s % 60)}` : `${s / 60 | 0}:${p(s % 60)}`; };
const when = t => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
let live = null, tick = 0; // live: {nb, stream, mr, start, name, part}

export async function start() {
  if (live) return; if (!app.nb) throw new Error('เปิดสมุดก่อนแล้วค่อยอัดเสียง'); close();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('เบราว์เซอร์นี้อัดเสียงไม่ได้ ลองเปิดลิงก์ใน Safari');
  const nb = app.nb; flush(); let stream; // allowing the microphone can reload the page
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { throw new Error(e.name === 'NotFoundError' ? 'ไม่พบไมโครโฟน ถ้าเปิดในแอป Claude ให้เปิดลิงก์นี้ใน Safari แทน' : 'ยังใช้ไมโครโฟนไม่ได้ อนุญาตไมโครโฟน หรือเปิดลิงก์นี้ใน Safari แทนแอป Claude'); }
  live = { nb, stream, name: 'เสียง ' + when(Date.now()), part: 1, first: Date.now() }; app.rec = true;
  stream.getAudioTracks()[0].onended = stop; segment(); tick = setInterval(draw, 500); draw(); emit('rec');
}
function segment() {
  const l = live, type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)), mr = l.mr = new MediaRecorder(l.stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 }), got = [], t0 = Date.now(), name = l.part > 1 ? `${l.name} (${l.part})` : l.name;
  mr.ondataavailable = e => e.data.size && got.push(e.data); mr.onstop = () => save(new Blob(got, { type: (mr.mimeType || 'audio/mp4').split(';')[0] }), { nb: l.nb, name, start: t0, dur: Date.now() - t0 }); mr.start();
  l.cut = setTimeout(() => { if (live !== l) return; l.part++; mr.stop(); segment(); }, PART);
}
export function stop() {
  const l = live; if (!l) return false; live = null; app.rec = false; clearTimeout(l.cut); clearInterval(tick);
  if (l.mr.state !== 'inactive') l.mr.stop(); l.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); draw(); emit('rec'); return true;
}
const unsaved = new Set();
async function save(blob, r) {
  if (!blob.size) return toast('ไม่มีเสียงในไฟล์ที่อัด'); const job = { blob, r }; unsaved.add(job);
  try { const src = await putAudio(blob), id = uid('rc'); put('recs', id, { id, ...r, src }); unsaved.delete(job); toast('เก็บเสียงแล้ว ' + clock(r.dur)); emit('rec'); }
  catch (e) { console.error(e); toast('เก็บเสียงไม่สำเร็จ กดปุ่มไมค์เพื่อลองอีกครั้ง'); emit('rec'); }
}
addEventListener('beforeunload', e => { if (live || unsaved.size) e.preventDefault(); });

// ---------- playing ----------
let now = null, el = null; // now: the recording being played
export async function play(r, from = 0) {
  if (live) throw new Error('หยุดอัดก่อนถึงจะเล่นได้');
  if (now?.id !== r.id) {
    close(); now = r; const a = el = new Audio(); a.preload = 'auto'; draw(); // made inside the tap, which iPad needs
    const url = URL.createObjectURL(await getAudio(r.src).catch(() => { close(); throw new Error('โหลดเสียงนี้ไม่ได้'); })); if (el !== a) return URL.revokeObjectURL(url);
    a.src = url; a.ontimeupdate = sync; a.onplay = a.onpause = sync; a.onended = () => { a.currentTime = 0; app.replay = null; emit('replay'); draw(); }; a.onerror = () => a.src && toast('เล่นเสียงนี้ไม่ได้');
    if (from) await new Promise(ok => { if (a.readyState) ok(); else { a.onloadedmetadata = ok; setTimeout(ok, 3000); } });
  }
  if (from) el.currentTime = Math.min(from, r.dur - 200) / 1000; await el.play().catch(() => draw());
}
function sync() { if (!now || !el) return; app.replay = el.paused ? null : { t: now.start + el.currentTime * 1000, end: now.start + now.dur }; emit('replay'); draw(); }
export function close(id) { if (!now || (id && now.id !== id)) return; const a = el; now = el = null; a.onerror = null; a.pause(); if (a.src) { URL.revokeObjectURL(a.src); a.removeAttribute('src'); } app.replay = null; emit('replay'); draw(); }
on('hear', at => { const r = [...S.recs.values()].find(r => r.nb === app.nb && at >= r.start - 500 && at <= r.start + r.dur); if (!r) return toast('ไม่พบเสียงที่อัดไว้ตอนเขียนส่วนนี้'); play(r, Math.max(1, at - r.start - 2000)).catch(e => toast(e.message)); });
on('nav', () => { if (now && app.nb !== now.nb) close(); draw(); });

function draw() {
  let b = $('#sound'); if (!b) $('#desk').append(b = h('div', { id: 'sound', role: 'group', 'aria-label': 'เสียง' }));
  b.hidden = !live && !now; const kind = live ? 'rec' : now?.id; if (b.hidden) { b.dataset.k = ''; return; }
  if (b.dataset.k !== kind) {
    b.dataset.k = kind; b.classList.toggle('on', !!live);
    b.replaceChildren(...(live ? [h('i'), h('span'), btn('stop', 'หยุดอัด', stop)] : [btn('play', 'เล่น', () => el.paused ? el.play().catch(() => toast('ยังโหลดเสียงไม่เสร็จ')) : el.pause()), h('input', { type: 'range', id: 'sound-at', min: 0, max: now.dur, step: 100, value: 0, 'aria-label': 'ตำแหน่งในเสียง', oninput: e => { el.currentTime = e.target.value / 1000; sync(); } }), h('span'), btn('x', 'ปิดเสียง', () => close())]));
  }
  if (live) b.querySelector('span').textContent = 'กำลังอัด ' + clock(Date.now() - live.first);
  else { const t = (el?.currentTime || 0) * 1000, p = b.querySelector('button'), on = el && !el.paused; if (p.dataset.on !== String(on)) { p.dataset.on = on; p.replaceChildren(icon(on ? 'pause' : 'play')); p.setAttribute('aria-label', on ? 'หยุดชั่วคราว' : 'เล่น'); } b.querySelector('input').value = t; b.querySelector('span').textContent = `${clock(t)} / ${clock(now.dur)}`; }
}
export function panel(at, go) {
  const l = of(app.nb); popover(at, h('div', { class: 'optsbox' }, h('b', null, 'เสียงในสมุดนี้'),
    h('button', { type: 'button', class: live ? 'danger' : 'pri', onclick: () => { closePop(); go('record_audio', { action: live ? 'stop' : 'start' }); } }, live ? 'หยุดอัด' : 'เริ่มอัดเสียง'),
    unsaved.size ? h('button', { type: 'button', class: 'sec', onclick: () => { closePop(); for (const j of [...unsaved]) { unsaved.delete(j); save(j.blob, j.r); } } }, 'ลองเก็บเสียงที่ค้างอยู่อีกครั้ง') : null,
    l.length ? h('div', { class: 'recs' }, l.map(r => h('div', null, btn('play', 'เล่น ' + r.name, () => { closePop(); go('play_recording', { recording_id: r.id }); }), h('button', { type: 'button', class: 'rn', title: 'แก้ชื่อ', onclick: async () => { closePop(); const n = await askText('ชื่อเสียง', r.name); if (n) go('update_recording', { recording_id: r.id, name: n }); } }, h('span', null, r.name), h('small', null, clock(r.dur))), btn('trash', 'ลบ ' + r.name, () => { closePop(); go('delete_recording', { recording_id: r.id }); })))) : h('small', null, 'สิ่งที่เขียนระหว่างอัดจะผูกกับเสียง เล่นย้อนแล้วเส้นจะค่อย ๆ ขึ้นตาม'))); 
}
