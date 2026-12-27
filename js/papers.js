// Page sizes and the patterns that are printed on empty pages. Page units: A4 portrait is 1000 x 1414, so 100 units are 21 mm.
export const SIZES = { a4: ['A4', 1000, 1414], a5: ['A5', 705, 1000], a3: ['A3', 1414, 2000], b5: ['B5', 838, 1190], letter: ['Letter', 1028, 1330], wide: ['สไลด์ 16:9', 795, 1414], square: ['สี่เหลี่ยมจัตุรัส', 1000, 1000] };
export const sizeOf = (id, land) => { const [, w, h] = SIZES[id] || SIZES.a4; return land ? { w: h, h: w } : { w, h }; };
export const sizeName = p => Object.keys(SIZES).find(k => { const [, w, h] = SIZES[k]; return Math.min(p.w, p.h) === w && Math.max(p.w, p.h) === h; }) || null;

export const GROUPS = [
  ['พื้นฐาน', { blank: 'เปล่า', ruled: 'เส้นบรรทัด', narrow: 'บรรทัดแคบ', wide: 'บรรทัดกว้าง', grid: 'ตาราง', smallgrid: 'ตารางเล็ก', dots: 'จุด' }],
  ['เรียน', { cornell: 'คอร์เนลล์', lecture: 'โน้ตเลกเชอร์', axes: 'กราฟมีแกน', isometric: 'ไอโซเมตริก', copybook: 'คัดลายมือ', mindmap: 'แผนผังความคิด', timetable: 'ตารางเรียน', vocab: 'สมุดศัพท์', lab: 'บันทึกการทดลอง', polar: 'กราฟเชิงขั้ว', hexagon: 'หกเหลี่ยม' }],
  ['วางแผน', { todo: 'เช็กลิสต์', daily: 'แพลนรายวัน', week: 'แพลนรายสัปดาห์', month: 'ปฏิทินเดือน', habit: 'ติดตามนิสัย', meeting: 'บันทึกประชุม', money: 'รายรับรายจ่าย' }],
  ['อื่น ๆ', { music: 'บรรทัดห้าเส้น', guitar: 'แท็บกีตาร์', storyboard: 'สตอรี่บอร์ด' }],
];
export const PAPERS = Object.assign({}, ...GROUPS.map(g => g[1]));

const DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
// c: the canvas, already filled with the paper colour. font: the family for the words. pic: a small picture for choosing, drawn stronger.
export function draw(c, { w, h }, k, { dark, font, pic, sheet }) {
  const line = dark ? pic ? '#6a7080' : '#474b57' : pic ? '#9fb0dc' : '#c9d3ee', strong = dark ? '#7d8496' : '#93a1c6', red = dark ? '#8a4a55' : '#f0a5a5', word = dark ? '#c5c9d6' : '#5b678c', thick = pic ? 5 : 1.2;
  const H = (y, a = 0, b = w) => { c.moveTo(a, y); c.lineTo(b, y); }, V = (x, a = 0, b = h) => { c.moveTo(x, a); c.lineTo(x, b); }, box = (x, y, W, T) => c.rect(x, y, W, T);
  const ink = (col, f, lw = thick) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); f(); c.stroke(); };
  const say = (t, x, y, o = {}) => { c.fillStyle = o.c || word; c.font = `600 ${o.s || 20}px ${font}`; c.textAlign = o.a || 'left'; c.textBaseline = 'alphabetic'; c.fillText(t, x, y); };
  const rows = (y, step, end, a, b) => { for (; y < end; y += step) H(y, a, b); };
  const m = 50, R = w - m, B = h - m;
  const kinds = {
    ruled: () => { ink(line, () => rows(130, 40, h - 30)); ink(red, () => V(110)); },
    narrow: () => { ink(line, () => rows(110, 28, h - 24)); ink(red, () => V(110)); },
    wide: () => { ink(line, () => rows(150, 56, h - 30)); ink(red, () => V(110)); },
    grid: () => ink(line, () => { rows(40, 40, h); for (let x = 40; x < w; x += 40) V(x); }),
    smallgrid: () => ink(line, () => { rows(20, 20, h); for (let x = 20; x < w; x += 20) V(x); }, pic ? 2 : .8),
    dots: () => { c.fillStyle = dark ? '#5d6270' : '#aab6d8'; const r = pic ? 5 : 1.5; for (let y = 40; y < h; y += 40) for (let x = 40; x < w; x += 40) c.fillRect(x - r, y - r, r * 2, r * 2); },
    cornell: () => { ink(line, () => rows(170, 40, h - 250, 290, w - 40)); ink(red, () => { V(270, 110, h - 230); H(110, 40, w - 40); H(h - 230, 40, w - 40); }); },
    lecture: () => {
      const side = Math.round(w * .28), x = R - side, foot = h - 250; ink(line, () => { rows(230, 40, foot - 20, m, x - 24); rows(230 + 40, 40, foot - 20, x, R); rows(foot + 90, 40, B + 1, m, R); });
      ink(strong, () => { H(140, m, R); V(x - 12, 164, foot - 16); H(foot, m, R); }, pic ? 6 : 2); say('วิชา', m, 74); say('เรื่อง', m, 118); say('วันที่', x, 74); say('คำสำคัญ', x, 192); say('สรุป', m, foot + 40);
    },
    axes: () => {
      const X = Math.round(w / 80) * 40, Y = Math.round(h / 80) * 40; ink(line, () => { rows(40, 40, h); for (let x = 40; x < w; x += 40) V(x); });
      ink(strong, () => { H(Y, 30, w - 30); V(X, 30, h - 30); for (const [x, y, a, b] of [[w - 30, Y, -14, 8], [w - 30, Y, -14, -8]]) { c.moveTo(x, y); c.lineTo(x + a, y + b); } for (const s of [8, -8]) { c.moveTo(X, 30); c.lineTo(X + s, 44); } }, pic ? 8 : 2.4); say('x', w - 44, Y - 16, { s: 24 }); say('y', X + 16, 50, { s: 24 });
    },
    isometric: () => ink(line, () => { const s = 40, t = Math.tan(Math.PI / 6); for (let x = s; x < w; x += s) V(x); for (let y = -Math.ceil(w * t / (2 * s * t)) * 2 * s * t; y < h + w * t; y += 2 * s * t) { c.moveTo(0, y); c.lineTo(w, y + w * t); c.moveTo(0, y); c.lineTo(w, y - w * t); } }, pic ? 3 : 1),
    copybook: () => { for (let y = 110; y + 90 < h - 40; y += 130) { ink(line, () => { H(y, m, R); H(y + 90, m, R); }); ink(strong, () => H(y + 60, m, R)); c.setLineDash([10, 9]); ink(red, () => H(y + 30, m, R)); c.setLineDash([]); } },
    mindmap: () => {
      const X = w / 2, Y = h / 2, a = w * .15, b = Math.min(w, h) * .075, spots = [-1, 1].flatMap(s => [-1, 0, 1].map(r => [X + s * w * .31, Y + r * h * .28]));
      ink(line, () => { for (const [x, y] of spots) { c.moveTo(X, Y); c.bezierCurveTo(X, y, X, y, x, y); } }, pic ? 7 : 2.5); 
      for (const [x, y, k] of [[X, Y, 1.15], ...spots.map(q => [...q, .9])]) { c.beginPath(); c.ellipse(x, y, a * k, b * k, 0, 0, 7); c.fillStyle = sheet; c.fill(); c.strokeStyle = strong; c.lineWidth = pic ? 7 : 2.4; c.stroke(); }
      say('หัวข้อหลัก', X, Y + 8, { a: 'center', s: 22 });
    },
    timetable: () => {
      const top = 150, head = 130, n = w > h ? 10 : 8, cw = (R - m - head) / n, r = (B - top - 60) / 7; say('ตารางเรียน', m, 90, { s: 34 });
      ink(line, () => { box(m, top, R - m, 60 + r * 7); for (let i = 0; i < 7; i++) H(top + 60 + i * r, m, R); for (let i = 0; i < n; i++) V(m + head + i * cw, top, top + 60 + r * 7); });
      for (let i = 0; i < n; i++) say(`${8 + i}:00`, m + head + i * cw + cw / 2, top + 38, { a: 'center', s: 17 }); DAYS.forEach((d, i) => say(d, m + 14, top + 60 + i * r + r / 2 + 7, { s: 19 }));
    },
    todo: () => ink(line, () => { for (let y = 170; y < h - 40; y += 54) { box(60, y - 32, 24, 24); H(y, 105, w - 60); } }),
    daily: () => {
      const x = Math.round(w * .5), top = 150, n = 17, r = (B - top - 50) / n; say('วันที่', m, 90, { s: 26 }); ink(strong, () => H(100, m + 80, x - 30)); say('ตารางเวลา', m, top + 24); say('3 เรื่องสำคัญ', x, top + 24); say('สิ่งที่ต้องทำ', x, top + 280); say('โน้ต', x, top + 280 + (B - top - 280) * .58);
      ink(line, () => { for (let i = 0; i <= n; i++) H(top + 50 + i * r, m, x - 30); V(m + 86, top + 50, B); for (let i = 0; i < 3; i++) box(x, top + 50 + i * 62, R - x, 48); const a = top + 310, b = top + 250 + (B - top - 280) * .58; for (let y = a; y + 26 < b; y += 46) { box(x, y, 24, 24); H(y + 28, x + 40, R); } rows(b + 90, 40, B + 1, x, R); });
      for (let i = 0; i < n; i++) say(`${String(6 + i).padStart(2, '0')}:00`, m + 6, top + 50 + i * r + Math.min(r - 8, 30), { s: 17 });
    },
    week: () => { const g = (h - 150) / 4; ink(line, () => { for (let r = 0; r < 4; r++) { box(50, 110 + r * g, w / 2 - 60, g - 16); box(w / 2 + 10, 110 + r * g, w / 2 - 60, g - 16); } }); [...DAYS, 'บันทึก'].forEach((d, i) => say(d, i % 2 ? w / 2 + 26 : 66, 142 + (i >> 1) * g)); },
    month: () => {
      const top = 190, cw = (R - m) / 7, r = (B - top) / 6; say('เดือน', m, 100, { s: 30 }); ink(strong, () => H(112, m + 100, m + 420)); DAYS.forEach((d, i) => say(d, m + i * cw + cw / 2, top - 18, { a: 'center', s: 18, c: i > 4 ? dark ? '#e08a96' : '#c65a68' : word }));
      ink(line, () => { box(m, top, R - m, r * 6); for (let i = 1; i < 6; i++) H(top + i * r, m, R); for (let i = 1; i < 7; i++) V(m + i * cw, top, B); });
    },
    habit: () => {
      const top = 180, name = w * .26, cw = (R - m - name) / 31, n = Math.floor((B - top) / 52); say('ติดตามนิสัย', m, 90, { s: 34 }); say('เดือน', R - 260, 90, { s: 22 }); ink(strong, () => H(98, R - 200, R));
      ink(line, () => { for (let i = 0; i <= n; i++) H(top + i * 52, m, R); for (let i = 0; i < 31; i++) V(m + name + i * cw, top, top + n * 52); }); for (let i = 0; i < 31; i++) say(String(i + 1), m + name + i * cw + cw / 2, top - 10, { a: 'center', s: Math.min(15, cw * .62) }); say('สิ่งที่อยากทำ', m, top - 10, { s: 17 });
    },
    meeting: () => {
      const x = w * .62, a = 200, b = h * .62; say('เรื่อง', m, 80); say('วันที่', x, 80); say('ผู้เข้าร่วม', m, 130); ink(strong, () => { H(160, m, R); H(b, m, R); }, pic ? 6 : 2); say('บันทึก', m, a + 10); say('สิ่งที่ต้องทำ', m, b + 40); say('ผู้รับผิดชอบ', x, b + 40);
      ink(line, () => { rows(a + 60, 40, b - 20, m, R); for (let y = b + 100; y < B; y += 54) { box(m, y - 30, 24, 24); H(y, m + 44, x - 24); H(y, x, R); } });
    },
    vocab: () => {
      const top = 150, x = [m, m + (R - m) * .26, m + (R - m) * .44, m + (R - m) * .7]; say('คำศัพท์เรื่อง', m, 90, { s: 26 }); ink(strong, () => { H(100, m + 165, R); H(top + 50, m, R); }, pic ? 6 : 2); ['คำศัพท์', 'คำอ่าน', 'ความหมาย', 'ตัวอย่างประโยค'].forEach((t, i) => say(t, x[i] + 10, top + 34));
      const n = Math.floor((B - top - 50) / 52), end = top + 50 + n * 52; ink(line, () => { for (let i = 1; i <= n; i++) H(top + 50 + i * 52, m, R); for (const v of x.slice(1)) V(v, top, end); box(m, top, R - m, end - top); });
    },
    lab: () => {
      const y = h * .56, r = (B - y - 170) / 5, c1 = (R - m) / 5; say('การทดลองเรื่อง', m, 84, { s: 24 }); say('วันที่', R - 250, 84, { s: 24 }); say('จุดประสงค์', m, 150); say('อุปกรณ์และวิธีทำ', m, 290); say('ผลการทดลอง', m, y - 14); say('สรุปผล', m, B - 112);
      ink(strong, () => { H(94, m + 175, R - 270); H(94, R - 190, R); }); ink(line, () => { rows(190, 40, 260, m, R); rows(330, 40, y - 50, m, R); box(m, y, R - m, r * 5); for (let i = 1; i < 5; i++) { H(y + i * r, m, R); V(m + i * c1, y, y + r * 5); } rows(B - 72, 36, B + 1, m, R); });
    },
    polar: () => { const X = w / 2, Y = h / 2, most = Math.floor((Math.min(w, h) / 2 - 40) / 40) * 40; ink(line, () => { for (let r = 40; r <= most; r += 40) { c.moveTo(X + r, Y); c.arc(X, Y, r, 0, Math.PI * 2); } for (let a = 0; a < 360; a += 15) if (a % 90) { const t = a * Math.PI / 180, i = a % 30 ? 80 : 0; c.moveTo(X + i * Math.cos(t), Y + i * Math.sin(t)); c.lineTo(X + most * Math.cos(t), Y + most * Math.sin(t)); } }, pic ? 4 : 1.2); ink(strong, () => { H(Y, X - most, X + most); V(X, Y - most, Y + most); }, pic ? 7 : 2); for (let a = 0; a < 360; a += 30) { const t = a * Math.PI / 180; say(a + '°', X + (most + 24) * Math.cos(t), Y - (most + 22) * Math.sin(t) + 6, { a: 'center', s: 16 }); } },
    hexagon: () => ink(line, () => { const s = 26, dx = s * Math.sqrt(3), dy = s * 1.5; for (let r = -1, y = 0; y < h + s; r++, y = r * dy) for (let x = r % 2 ? dx / 2 : 0; x < w + dx; x += dx) { c.moveTo(x - dx / 2, y + s / 2); c.lineTo(x - dx / 2, y - s / 2); c.lineTo(x, y - s); c.lineTo(x + dx / 2, y - s / 2); } }, pic ? 3 : 1),
    money: () => {
      const top = 180, W = R - m, x = [m, m + W * .14, m + W * .5, m + W * .66, m + W * .82], n = Math.floor((B - top - 110) / 46), end = top + 50 + n * 46; say('รายรับรายจ่าย', m, 90, { s: 34 }); say('เดือน', R - 300, 90, { s: 22 }); ink(strong, () => { H(98, R - 240, R); H(top + 50, m, R); }, pic ? 6 : 2);
      ['วันที่', 'รายการ', 'รับ', 'จ่าย', 'คงเหลือ'].forEach((t, i) => say(t, x[i] + 10, top + 34)); ink(line, () => { box(m, top, W, end - top); for (let i = 1; i < n; i++) H(top + 50 + i * 46, m, R); for (const v of x.slice(1)) V(v, top, end); }); say('รวม', x[1] + 10, end + 40); ink(strong, () => H(end + 50, x[2], R));
    },
    guitar: () => { for (let y = 130; y + 90 < h - 40; y += 160) { ink(line, () => { for (let i = 0; i < 6; i++) H(y + i * 18, m, R); for (let i = 0; i <= 4; i++) V(m + (R - m) * i / 4, y, y + 90); }); ['T', 'A', 'B'].forEach((t, i) => say(t, m + 12, y + 30 + i * 26, { s: 24 })); } },
    music: () => ink(line, () => { for (let y = 120; y < h - 90; y += 130) for (let n = 0; n < 5; n++) H(y + n * 13, 50, w - 50); }),
    storyboard: () => { const cols = w > h ? 3 : 2, rs = w > h ? 2 : 3, gw = (R - m - 30 * (cols - 1)) / cols, gh = (B - 90 - 30 * (rs - 1)) / rs, f = Math.min(gw * .5625, gh - 100); for (let r = 0; r < rs; r++) for (let q = 0; q < cols; q++) { const x = m + q * (gw + 30), y = 90 + r * (gh + 30); ink(strong, () => box(x, y, gw, f), pic ? 6 : 2); ink(line, () => rows(y + f + 40, 36, y + gh + 1, x, x + gw)); } },
  };
  kinds[k]?.(); c.setLineDash([]);
}
