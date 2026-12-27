// Settings of how the AI makes a summary: the look, how long, stickers, pictures from the internet, and rules in the person's own words.
import { S, saveSettings } from './store.js';
import { h, group } from './ui.js';
import * as K from './ink.js';
import * as Fonts from './fonts.js';
import * as Design from './design.js';
import * as Stickers from './stickers.js';

const SAMPLE = { title: 'การสังเคราะห์แสง', stks: ['sun'], blocks: [{ type: 'text', text: 'พืชใช้ **แสง** เปลี่ยนน้ำกับอากาศให้เป็นอาหาร' }, { type: 'heading', text: 'เกิดที่ใบ', sticker: 'leaf' }, { type: 'box', kind: 'key', title: 'จำง่าย ๆ', text: 'รับแสง ได้น้ำตาล คายออกซิเจน' }, { type: 'points', items: ['น้ำขึ้นมาจากราก', 'คาร์บอนไดออกไซด์เข้าทางปากใบ'] }] }, W = 1000, H = 650, kept = new Map();
async function page(look) { // the sample, laid out by the same code that makes the real pages
  if (kept.has(look)) return kept.get(look); const M = Design.maker(look), L = M.L; await Fonts.ready([{ font: L.font }, { font: L.big || L.font }]); await document.fonts?.ready;
  const items = M.lay({ ...SAMPLE, stks: SAMPLE.stks.map(Stickers.match), blocks: SAMPLE.blocks.map(b => ({ ...b, stk: b.sticker && L.draw ? Stickers.match(b.sticker) : null })) }, { w: W, h: 1414 })[0], p = { id: 'look', w: W, h: 1414, paper: { kind: L.paper, color: L.color }, items }; kept.set(look, p); return p;
}
export function shot(v) {
  const cv = h('canvas', { class: 'shot', width: 640, height: 416 }), c = cv.getContext('2d'), k = cv.width / W;
  Promise.all((v === 'auto' ? ['notes', 'scrapbook', 'magazine'] : [v]).map(page)).then(l => l.forEach((p, i) => { c.save(); const n = l.length, s = 110; if (i) { c.beginPath(); c.moveTo(cv.width * i / n + s / 2, 0); c.lineTo(cv.width, 0); c.lineTo(cv.width, cv.height); c.lineTo(cv.width * i / n - s / 2, cv.height); c.clip(); } c.scale(k, k); K.drawPage(c, p); c.restore(); })).catch(e => console.warn('look', v, e));
  return cv;
}
// What the AI keeps to by itself. The same is in the rules it is sent (claude.js); these are the words for people.
const KEPT = ['หัวข้อบอกใจความเลย ไม่มี “บทนำ” “ภาพรวม” หรือย่อหน้าปิดท้าย', 'เขียนสั้นเหมือนจดเอง ไม่ใส่อีโมจิ', 'ครบทุกเรื่องตามลำดับในต้นฉบับ ใช้ศัพท์ ตัวเลข และตัวอย่างเดิม ไม่แต่งเพิ่ม', 'วางตามเนื้อหา เช่น เทียบกันใช้ตาราง ขั้นตอนใช้ลำดับ ไม่ทำทุกหัวข้อหน้าตาเดียวกัน', 'ไฮไลต์เฉพาะคำที่ต้องจำ', 'สติกเกอร์เลือกให้ตรงกับเรื่อง ใส่ได้ไม่จำกัดจำนวน', 'ใส่รูปเมื่อช่วยให้เข้าใจ และบอกที่มาใต้รูปจากเน็ต'];
const IDEAS = ['ไม่เกิน 1 หน้า', 'ใช้ภาษาพูดง่าย ๆ', 'เน้นสูตรและวิธีทำ', 'กำกับศัพท์ภาษาอังกฤษ', 'ท้ายหน้ามีคำถามทบทวน 3 ข้อ'];
export function form({ one, wide, pickOne, scene }) {
  const now = S.settings, sw = (name, title, hint) => h('label', { class: 'line' }, h('span', { class: 'what' }, title, h('small', null, hint)), h('input', { type: 'checkbox', role: 'switch', class: 'switch', name, checked: now[name] !== 'off' }));
  let t; const keep = () => { clearTimeout(t); const v = area.value.trim().slice(0, 1500); if (v !== (S.settings.summary_rules || '')) saveSettings({ summary_rules: v }); }, area = h('textarea', { rows: 4, maxlength: 1500, 'aria-label': 'กฎของฉัน', placeholder: 'เช่น ทำธีมสีเขียว ลายมือน่ารัก ไม่เกิน 2 หน้า', oninput: () => { clearTimeout(t); t = setTimeout(keep, 500); }, onblur: keep }); area.value = now.summary_rules || '';
  const add = v => { const l = area.value.split('\n').map(x => x.trim()).filter(Boolean); if (!l.includes(v)) l.push(v); area.value = l.join('\n'); keep(); };
  requestAnimationFrame(() => { const row = area.closest('.group')?.querySelector('.looksrow'), on = row?.querySelector(':checked')?.parentElement; if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; }); // the chosen one is in sight
  return group('การทำสรุป', wide('หน้าตา', 'ใช้เมื่อไม่ได้บอก AI ตอนสั่ง ถ้าอยากได้ธีมอื่นพิมพ์บอกได้เลย เช่น “สรุปหน้านี้ ธีมทะเล สีฟ้า”', h('div', { class: 'looksrow' }, pickOne('summary_look', [['auto', 'ให้ AI เลือก'], ...Object.entries(Design.LOOKS).map(([k, L]) => [k, L.name])], now.summary_look || 'notes', scene(shot)))),
    one('ความยาว', null, pickOne('summary_length', [['short', 'สั้น'], ['normal', 'พอดี'], ['full', 'ละเอียด']], now.summary_length || 'normal')),
    sw('summary_stickers', 'ใส่สติกเกอร์', 'ใช้ได้ทุกชุด ไม่ต้องโหลดจากร้านค้าก่อน'), sw('summary_web', 'หารูปจากเน็ต', 'จาก Wikimedia Commons และ Openverse ส่งไปแค่คำค้น'),
    wide('กฎของฉัน', 'AI ทำตามทุกครั้งที่ทำสรุป และมาก่อนกฎอื่น', h('div', { class: 'myrules' }, area, h('div', { class: 'ideas' }, IDEAS.map(v => h('button', { type: 'button', class: 'sec', onclick: () => add(v) }, '+ ' + v))))),
    h('details', { class: 'fold' }, h('summary', null, 'กฎที่ AI ทำอยู่แล้ว'), h('ul', { class: 'kept' }, KEPT.map(v => h('li', null, v)))));
}
