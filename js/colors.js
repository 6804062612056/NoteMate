// The colour panel: ready-made colours, any colour, and the ones used lately.
import { S, saveSettings } from './store.js';
import { h, btn, popover, toast } from './ui.js';

const INK = ['#16181f', '#5a5f6b', '#9a9ea8', '#d9dade', '#ffffff', '#e0312f', '#f08a00', '#f5c518', '#4cbf56', '#3fb3cf', '#2447f9', '#53aaff', '#8a3ffc', '#b988ee', '#ec5fa8', '#8f1d1d', '#a54417', '#8a6100', '#0c8a5b', '#0b5d1e', '#00708a', '#1d3f94', '#5b2c91', '#943272', '#5a3a22'];
const PRESETS = {
  pen: INK, tape: ['#f2a900', '#e0312f', '#2447f9', '#0c8a5b', '#16181f', '#ff8fb8', '#8a3ffc', '#3fb3cf', '#a54417', '#9a9ea8'],
  marker: ['#ffe44d', '#ffd43b', '#ffc27a', '#ffab91', '#ffb0d0', '#f3b6ff', '#d5bcff', '#b8c4ff', '#8fd8ff', '#9ff0e6', '#9cf09a', '#d3f36b', '#e6d5b8', '#d9dade', '#ff8a8a'],
  note: ['#ffe066', '#fff3b0', '#ffd6a5', '#ffc9dc', '#ffb4a8', '#e5d4ff', '#c9d4ff', '#bfe3ff', '#bff3ee', '#b9f0c8', '#e0f5a9', '#f1e4d0', '#ffffff', '#e8e9ed', '#c4c7cf'],
};
const presets = kind => { const l = S.settings['presets_' + kind]; return Array.isArray(l) && l.length ? l : PRESETS[kind]; };
const hsl = (H, s, l) => '#' + [0, 8, 4].map(n => { const k = (n + H / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
const HUES = [0, 20, 33, 47, 60, 78, 120, 190, 210, 238, 275, 325], LIGHT = [.13, .22, .32, .42, .5, .58, .68, .78, .87, .95];
const GRID = LIGHT.flatMap((l, r) => [hsl(0, 0, r / 9), ...HUES.map(H => hsl(H, 1, l))]);
const recent = () => { try { const l = JSON.parse(localStorage.cn_colors || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const used = c => { try { localStorage.cn_colors = JSON.stringify([c, ...recent().filter(x => x !== c)].slice(0, 20)); } catch { /* storage is blocked */ } };

let tab = 'set';
// value: the colour now, or null. pick(colour) is called for every choice, and the panel stays open. drop: takes the colour off the bar.
export function colorPanel(at, { kind, title, value, pick, drop }) {
  let edit = false; const box = h('div', { class: 'optsbox colors' });
  const choose = c => { c = c.toLowerCase(); value = c; used(c); pick(c); draw(); };
  const dot = (c, f = () => choose(c), x) => h('button', { type: 'button', class: 'dot' + (x ? ' gone' : ''), style: `--c:${c}`, 'aria-label': (x ? 'ลบสี ' : 'สี ') + c, 'aria-pressed': String(c === value), onclick: f });
  const save = l => { saveSettings({ ['presets_' + kind]: l }); draw(); };
  const body = {
    set: () => { const l = presets(kind); return [h('div', { class: 'five' }, l.map(c => dot(c, edit ? () => l.length > 1 && save(l.filter(x => x !== c)) : undefined, edit)), edit ? null : btn('plus', 'เพิ่มสีเอง', () => { tab = 'own'; draw(); }, { class: 'dot more' })),
      edit ? h('button', { type: 'button', class: 'sec', onclick: () => { edit = false; save(null); } }, 'คืนชุดสีเดิม') : drop ? h('button', { type: 'button', class: 'sec', onclick: drop }, 'เอาสีนี้ออกจากแถบ') : null]; },
    own: () => {
      const v = value || '#2447f9', hex = h('input', { type: 'text', id: 'hex', 'aria-label': 'รหัสสี HEX', value: v.slice(1, 7).toUpperCase(), maxlength: 7, autocomplete: 'off', spellcheck: 'false', onchange: e => { const m = e.target.value.trim().replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, '$1$1$2$2$3$3').match(/^#?([0-9a-f]{6})$/i); if (m) choose('#' + m[1]); else { toast('รหัสสีต้องเป็นตัวเลขหรือ A-F 6 ตัว'); draw(); } } });
      hex.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') hex.blur(); };
      return [h('div', { class: 'grid' }, GRID.map(c => h('button', { type: 'button', style: `background:${c}`, 'aria-label': 'สี ' + c, 'aria-pressed': String(c === value), onclick: () => choose(c) }))),
        h('div', { class: 'own' }, h('i', { class: 'dot', style: `--c:${v}` }), h('label', null, 'HEX', hex), h('label', { class: 'dot pickc', title: 'เลือกจากวงล้อสี' }, h('input', { type: 'color', 'aria-label': 'เลือกจากวงล้อสี', value: v.slice(0, 7), onchange: e => choose(e.target.value) }))),
        h('button', { type: 'button', class: 'sec', disabled: presets(kind).includes(v), onclick: () => { save([...presets(kind), v]); toast('เพิ่มเข้าชุดสีแล้ว'); } }, 'เพิ่มเข้าชุดสี')];
    },
    past: () => { const l = recent(); return l.length ? h('div', { class: 'five' }, l.map(c => dot(c))) : h('small', null, 'ยังไม่มีสีที่เคยเลือก'); },
  };
  function draw() {
    box.replaceChildren(h('header', null, h('b', null, title), tab === 'set' ? h('button', { type: 'button', class: 'sec', onclick: () => { edit = !edit; draw(); } }, edit ? 'เสร็จ' : 'แก้ไข') : ''), ...[body[tab]()].flat().filter(Boolean),
      h('div', { class: 'seg' }, [['set', 'ชุดสี'], ['own', 'กำหนดเอง'], ['past', 'ประวัติ']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(tab === k), onclick: () => { tab = k; edit = false; draw(); } }, t))));
  }
  draw(); popover(at, box);
}
