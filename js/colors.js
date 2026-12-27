// The colour panel, the same everywhere: ready-made colours, a wheel, a grid, and the ones used lately.
import { S, emit, saveSettings } from './store.js';
import * as Goods from './goods.js';
import { h, btn, icon, popover, toast } from './ui.js';
import { wheel } from './wheel.js';

const INK = ['#16181f', '#5a5f6b', '#9a9ea8', '#d9dade', '#ffffff', '#e0312f', '#f08a00', '#f5c518', '#4cbf56', '#3fb3cf', '#2447f9', '#53aaff', '#8a3ffc', '#b988ee', '#ec5fa8', '#8f1d1d', '#a54417', '#8a6100', '#0c8a5b', '#0b5d1e', '#00708a', '#1d3f94', '#5b2c91', '#943272', '#5a3a22'];
export const PRESETS = {
  pen: INK, tape: ['#f2a900', '#e0312f', '#2447f9', '#0c8a5b', '#16181f', '#ff8fb8', '#8a3ffc', '#3fb3cf', '#a54417', '#9a9ea8'],
  theme: ['#2447f9', '#0f766e', '#2f7d32', '#c93a27', '#d9730d', '#c2185b', '#7b3fe4', '#33383f', '#dccdf7', '#ffd43b', '#cfe5ff', '#d8f0dc', '#ffe0ea', '#fff3d6', '#ffffff'],
  marker: ['#ffe44d', '#ffd43b', '#ffc27a', '#ffab91', '#ffb0d0', '#f3b6ff', '#d5bcff', '#b8c4ff', '#8fd8ff', '#9ff0e6', '#9cf09a', '#d3f36b', '#e6d5b8', '#d9dade', '#ff8a8a'],
};
export const presets = (kind, l = S.settings['presets_' + kind]) => { return Array.isArray(l) && l.length ? l : PRESETS[kind]; };
const hsl = (H, s, l) => '#' + [0, 8, 4].map(n => { const k = (n + H / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
const HUES = [0, 20, 33, 47, 60, 78, 120, 190, 210, 238, 275, 325], LIGHT = [.13, .22, .32, .42, .5, .58, .68, .78, .87, .95];
const GRID = LIGHT.flatMap((l, r) => [hsl(0, 0, r / 9), ...HUES.map(H => hsl(H, 1, l))]);
const recent = () => { try { const l = JSON.parse(localStorage.cn_colors || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const used = c => { try { localStorage.cn_colors = JSON.stringify([c, ...recent().filter(x => x !== c)].slice(0, 20)); } catch { /* storage is blocked */ } };

let tab = 'set', tabTheme = 'wheel'; const showing = {}; // showing: which set of the store the first tab has, by kind, and how the person's own was then. When that changes, it comes back by itself
// value: the colour now, or null. pick(colour) is called for every choice, and the panel stays open. live(colour): while a finger moves on the wheel. drop: takes the colour off the bar.
export function colorPanel(at, { kind, title, value, pick, live, drop }) {
  let edit = false, tab1 = kind === 'theme' ? tabTheme : tab; const box = h('div', { class: 'optsbox colors' }), go = k => { tab1 = k; kind === 'theme' ? tabTheme = k : tab = k; edit = false; draw(); };
  const take = c => { c = c.toLowerCase(); value = c; used(c); pick(c); }, choose = c => { take(c); draw(); };
  const dot = (c, f = () => choose(c), x) => h('button', { type: 'button', class: 'dot' + (x ? ' gone' : ''), style: `--c:${c}`, 'aria-label': (x ? 'ลบสี ' : 'สี ') + c, 'aria-pressed': String(c === value), onclick: f });
  const save = l => { saveSettings({ ['presets_' + kind]: l }); };
  // Under the wheel and the grid: the colour before and now, its code, and a button that keeps it.
  function own(show) {
    const first = value, chips = h('span', { class: 'waschip', 'aria-hidden': 'true' }, first && h('i'), h('i')), keep = btn('plus', 'เก็บสีนี้เข้าชุดสี', () => { save([...presets(kind), value]); toast('เก็บเข้าชุดสีแล้ว'); now(value); });
    const code = h('input', { type: 'text', id: 'hex', 'aria-label': 'รหัสสี HEX', maxlength: 7, autocomplete: 'off', spellcheck: 'false', onchange: e => { const m = e.target.value.trim().replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, '$1$1$2$2$3$3').match(/^#?([0-9a-f]{6})$/i); if (m) { take('#' + m[1]); show(value); } else toast('รหัสสีต้องเป็นตัวเลขหรือ A-F 6 ตัว'); now(value); } });
    code.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') code.blur(); };
    const past = h('div', { class: 'pastrow' }), now = c => { const v = c || '#2447f9'; if (first) chips.firstChild.style.background = first; chips.lastChild.style.background = v; code.value = v.slice(1, 7).toUpperCase(); keep.disabled = !value || presets(kind).includes(value); };
    const lately = () => { const l = recent().slice(0, 7); past.hidden = !l.length; past.replaceChildren(h('small', null, 'ล่าสุด'), h('div', null, l.map(c => dot(c, () => { take(c); show(c); now(c); lately(); })))); }; now(value); lately();
    return { row: h('div', { class: 'own' }, chips, h('label', null, 'HEX', code), keep), past, now, lately };
  }
  const body = {
    set: () => {
      const s = shown(), own = JSON.stringify(presets(kind)), row = kind === 'pen' || kind === 'marker' ? h('div', { class: 'seg sets', role: 'group', 'aria-label': 'ชุดสีที่มี' }, [{ id: '', name: 'ของฉัน' }, ...Goods.colors()].map(p => h('button', { type: 'button', 'aria-pressed': String((s?.id || '') === p.id), onclick: () => { showing[kind] = { id: p.id, own }; edit = false; draw(); } }, p.name)), h('button', { type: 'button', class: 'toshop', onclick: () => emit('shop', 'colors') }, icon('shop', 18), 'ร้านค้า')) : null;
      if (s) return [row, h('div', { class: 'five' }, s[kind].map(c => dot(c))), drop ? h('button', { type: 'button', class: 'sec', onclick: drop }, 'เอาสีนี้ออกจากแถบ') : null];
      const l = presets(kind); return [row, h('div', { class: 'five' }, l.map(c => dot(c, edit ? () => { if (l.length > 1) { save(l.filter(x => x !== c)); draw(); } } : undefined, edit)), edit ? null : btn('plus', 'เพิ่มสีเอง', () => go('wheel'), { class: 'dot more' })),
      edit ? h('button', { type: 'button', class: 'sec', onclick: () => { edit = false; save(null); draw(); } }, 'คืนชุดสีเดิม') : drop ? h('button', { type: 'button', class: 'sec', onclick: drop }, 'เอาสีนี้ออกจากแถบ') : null]; },
    wheel: () => { const o = own(c => w.set(c)), w = wheel(value || '#2447f9', { move: c => { o.now(c); live?.(c); }, done: c => { take(c); o.now(c); o.lately(); } }); return [w.el, o.row, o.past]; },
    grid: () => { const mark = c => grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c))), o = own(mark), grid = h('div', { class: 'grid' }, GRID.map(c => h('button', { type: 'button', style: `background:${c}`, 'data-c': c, 'aria-label': 'สี ' + c, onclick: () => { take(c); mark(c); o.now(c); o.lately(); } }))); mark(value); return [grid, o.row, o.past]; },
    past: () => { const l = recent(); return l.length ? h('div', { class: 'five' }, l.map(c => dot(c))) : h('small', null, 'ยังไม่มีสีที่เคยเลือก'); },
  };
  const shown = () => (kind === 'pen' || kind === 'marker') && showing[kind]?.own === JSON.stringify(presets(kind)) && Goods.colors().find(p => p.id === showing[kind].id) || null;
  function draw() {
    box.replaceChildren(h('header', null, h('b', null, title), tab1 === 'set' && !shown() ? h('button', { type: 'button', class: 'sec', onclick: () => { edit = !edit; draw(); } }, edit ? 'เสร็จ' : 'แก้ไข') : ''), ...[body[tab1]()].flat().filter(Boolean),
      h('div', { class: 'seg' }, [['set', 'ชุดสี'], ['wheel', 'วงล้อ'], ['grid', 'ตาราง'], ['past', 'ประวัติ']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(tab1 === k), onclick: () => go(k) }, t))));
  }
  draw(); popover(at, box);
}
