// The page of chats in the library: every chat with the AI, by notebook, the latest first. The chat itself is the AI panel (claude.js), which stands beside this list.
import * as Lang from './lang.js';
import { S, on } from './store.js';
import * as Talks from './talks.js';
import { h, btn, icon, menu, popover, closePop, askText } from './ui.js';

const FEW = 3; // chats of one notebook that are shown before "ดูอีก"
const when = t => { const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString(Lang.locale(), { hour: '2-digit', minute: '2-digit' }) + ' น.' : d.toLocaleDateString(Lang.locale(), { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: '2-digit' }) }); };

// api: now() { id, busy } the chat on screen and the one being answered; open(id); start(nb) a new chat, '' for a general one; rename(id, title); remove(chat); trouble() a line about Drive, or null.
export function page(api) {
  let box, list, query = '', found = null, round = 0; const wide = new Set();
  const name = nb => nb ? S.notebooks.get(nb)?.name || 'สมุดที่ลบแล้ว' : 'แชตทั่วไป', dot = nb => { const n = S.notebooks.get(nb); return h('i', { class: 'bk', style: n ? `--c:${n.cover.c}` : null, 'aria-hidden': 'true' }, n ? '' : icon('claude', 18)); };
  const more = (at, t) => menu(at, [['text', 'เปลี่ยนชื่อ', async () => { const v = await askText('เปลี่ยนชื่อแชต', t.title); if (v) api.rename(t.id, v); }], ['trash', 'ลบแชต', () => api.remove(t), true]]);
  const row = (t, now) => h('div', { class: 'talk' }, h('button', { type: 'button', 'aria-current': String(t.id === now.id), onclick: () => api.open(t.id) }, h('span', null, t.title), found?.get(t.id) ? h('small', { class: 'said' }, found.get(t.id)) : null, h('small', null, t.id === now.busy ? 'AI กำลังทำงาน…' : when(t.at) + (t.waits ? ' · รอขึ้น Drive' : ''))), btn('more', 'ตัวเลือกของแชต ' + t.title, e => more(e.currentTarget, t)));
  // A new chat: about no notebook, or about one that is picked.
  const begin = at => {
    const l = [...S.notebooks.values()].filter(n => !n.trashed).sort((a, b) => b.updated - a.updated), b = (nb, sub) => h('button', { type: 'button', onclick: () => { closePop(); api.start(nb); } }, dot(nb), h('span', null, h('b', null, name(nb)), sub && h('small', null, sub)));
    popover(at, h('div', { class: 'menu begin' }, b('', 'สั่งงานทั้งคลัง ไม่ผูกกับสมุด'), l.length ? h('small', null, 'หรือเลือกสมุดที่จะคุย') : null, l.map(n => b(n.id))));
  };
  async function draw() {
    if (!list) return; const mine = ++round, all = await Talks.list().catch(() => []); if (query) { const f = await Talks.find(query).catch(() => new Map()); if (mine !== round) return; found = f; } else found = null; if (mine !== round) return;
    const low = query.toLowerCase(), now = api.now(), groups = new Map(query ? [] : [['', []]]); for (const t of all) if (!query || found.has(t.id) || name(t.nb).toLowerCase().includes(low)) groups.set(t.nb, [...groups.get(t.nb) || [], t]);
    const y = box.parentElement.scrollTop, trouble = api.trouble();
    list.replaceChildren(...(trouble ? [trouble] : []), ...[...groups].map(([nb, l]) => { const whole = query || wide.has(nb), n = S.notebooks.get(nb), show = whole ? l : l.slice(0, FEW);
      return h('section', null, h('header', null, dot(nb), h('h3', null, name(nb), n?.trashed ? ' (ในถังขยะ)' : ''), !nb || n && !n.trashed ? btn('plus', 'เริ่มแชตใหม่ใน ' + name(nb), () => api.start(nb)) : ''),
        l.length ? show.map(t => row(t, now)) : h('p', null, 'ยังไม่มีแชต กด + เพื่อสั่งงานทั้งคลัง'), l.length > show.length || !query && whole && l.length > FEW ? h('button', { type: 'button', class: 'word', onclick: () => { wide.has(nb) ? wide.delete(nb) : wide.add(nb); draw(); } }, whole ? 'ย่อ' : `ดูอีก ${l.length - show.length} แชต`) : null); }), ...(groups.size ? [] : [h('p', null, 'ไม่พบแชตที่ตรงกัน')]));
    box.parentElement.scrollTop = y;
  }
  let q = 0; const soon = () => { if (box?.offsetParent && !q) q = setTimeout(() => { q = 0; draw(); }, 60); }; on('talks', soon); on('talk', soon);
  return el => { // called when the library is drawn; the search box stays, so that typing goes on
    if (!box) { let st; box = el; list = h('div', { class: 'chatlist' });
      el.replaceChildren(h('header', null, h('h2', null, 'แชตกับ AI'), h('button', { type: 'button', class: 'pri end', id: 'newchat', onclick: e => begin(e.currentTarget) }, icon('plus', 20), 'แชตใหม่')), h('input', { type: 'search', id: 'findchat', placeholder: 'ค้นในแชต', 'aria-label': 'ค้นในแชต', autocomplete: 'off', oninput: e => { query = e.target.value.trim(); clearTimeout(st); st = setTimeout(draw, 250); } }), list); }
    draw();
  };
}
