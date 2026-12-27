// The stickers of the store, drawn here in lines and colours, so they are sharp at any size and need no picture files.
// On a page a sticker is a picture item whose src is stk:pack/name. What was put on a page is drawn whether or not its pack is still loaded.
// A sticker: [id, name, layers, more]. A layer: [path, fill, line colour, line width]. more: { w, h (100 by 100), edge: false (no white rim), say: [words, x, y, size, colour, tilt] }.
const K = '#3a3150', N = null;
const ci = (x, y, r) => el(x, y, r, r), el = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const two = (x, y, r) => ci(x, y, r) + ci(100 - x, y, r), spin = (n, r, x = 50, y = 50, from = -90) => Array.from({ length: n }, (_, i) => { const a = (from + i * 360 / n) * Math.PI / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
const ring = (x, y, a, b, deg, part) => { const t = deg * Math.PI / 180, dx = a * Math.cos(t), dy = a * Math.sin(t), go = (s, X, Y) => `A${a} ${b} ${deg} 0 ${s} ${X} ${Y}`; return `M${x - dx} ${y - dy}${go(0, x + dx, y + dy)}${part ? '' : go(0, x - dx, y - dy)}`; };
const line = (d, c = K, w = 2.6) => [d, N, c, w], body = (d, fill, w = 2.6) => [d, fill, K, w];
const eyes = (y, x = 37, r = 3.6) => [[two(x, y, r), K], [ci(x + 1.2, y - 1.3, 1.2) + ci(101.2 - x, y - 1.3, 1.2), '#fff']], blush = (y, c = '#ff9aa8') => [el(26, y, 5, 3.2) + el(74, y, 5, 3.2), c], smile = y => line(`M44 ${y}q3 4.500 6 0q3 4.500 6 0`, K, 2.4);
const FACE = body(ci(50, 50, 38), '#ffd23f'), HEART = (x, y, k) => `M${x} ${y + 9 * k}C${x - 13 * k} ${y} ${x - 9 * k} ${y - 9 * k} ${x} ${y - 3 * k}C${x + 9 * k} ${y - 9 * k} ${x + 13 * k} ${y} ${x} ${y + 9 * k}Z`;
const wide = { w: 150, h: 64 }, zig = (w, h) => { let d = 'M4 4'; d += `H${w - 4}`; for (let y = 4; y < h - 4; y += 9) d += `l${y % 2 ? 4 : -4} 4.500l${y % 2 ? -4 : 4} 4.500`; d += `H4`; for (let y = h - 4; y > 8; y -= 9) d += 'l4-4.500l-4-4.500'; return d + 'Z'; };

const star = (x, y, R, r, n = 5) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (-90 + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z', rays = (n, a, b) => spin(n, a).map(([x, y], i) => { const [X, Y] = spin(n, b)[i]; return `M${x} ${y}L${X} ${Y}`; }).join('');
const BONE = ci(19, 39, 12) + ci(19, 61, 12) + ci(81, 39, 12) + ci(81, 61, 12) + 'M19 40v20h62v-20Z', tape = { w: 170, h: 44, edge: false }, long = { w: 320, h: 28, edge: false }, many = (n, step, f, from = 8) => Array.from({ length: n }, (_, i) => f(from + i * step, i)).join('');
const memo = (c, fold) => [['M9 11H97V84L80 97H9Z', '#0000001f'], ['M6 6H94V78L76 94H6Z', c], ['M94 78H76V94Z', fold]];
// group: the shelf that a pack stands on in the store
export const GROUPS = ['ตกแต่งหน้าสรุป', 'วิชาเรียน', 'เรียนและแพลน', 'น่ารัก'];
export const PACKS = [
  { id: 'pets', name: 'เพื่อนสัตว์', group: 'น่ารัก', items: [
    ['cat', 'แมว', [body('M20 47L22 15Q23 12 26 14L46 31ZM80 47L78 15Q77 12 74 14L54 31Z', '#f7b267'), ['M26 34L27 22L36 30ZM74 34L73 22L64 30Z', '#ffc9c9'], body(el(50, 58, 35, 29), '#f7b267'), line('M50 30v9M42 31l1.500 7M58 31l-1.500 7', '#d98534', 3), ...eyes(56), blush(66), ['M47 61.500h6l-3 3.500Z', K], smile(65.5), line('M10 61l10 1.500M10 69l10-1.500M90 61l-10 1.500M90 69l-10-1.500', K, 2)]],
    ['bear', 'หมี', [body(two(24, 32, 12), '#b57f55'), [two(24, 32, 6), '#e8bf98'], body(el(50, 57, 35, 30), '#b57f55'), [el(50, 67, 14, 11), '#f5e0c6'], ...eyes(53, 35), blush(64, '#e58c77'), [el(50, 62.5, 4.6, 3.4), K], smile(68)]],
    ['rabbit', 'กระต่าย', [body('M35 40C21 24 23 5 31 6C40 7 43 24 43 38ZM65 40C79 24 77 5 69 6C60 7 57 24 57 38Z', '#fff'), ['M35 32C29 22 29 13 32 13C36 14 38 23 38 32ZM65 32C71 22 71 13 68 13C64 14 62 23 62 32Z', '#ffc2d1'], body(el(50, 62, 33, 27), '#fff'), ...eyes(60), blush(69), ['M47 65h6l-3 3.500Z', '#ff7d94'], smile(69)]],
    ['dog', 'หมา', [body(el(50, 55, 33, 31), '#fff4e3'), ['M60 26Q82 32 81 55Q69 64 58 54Q53 40 60 26Z', '#d79b6b'], body('M27 32C9 30 4 64 15 70C27 71 29 50 33 38ZM73 32C91 30 96 64 85 70C73 71 71 50 67 38Z', '#a4673c'), ...eyes(53), blush(64), body('M46 72h8v5a4 4 0 0 1-8 0Z', '#ff7d8c', 2), [el(50, 62.5, 5.4, 4), K], line('M42 69q4 5 8 0q4 5 8 0', K, 2.4)]],
    ['frog', 'กบ', [body(two(28, 31, 14), '#7fcf6b'), body(el(50, 60, 38, 28), '#7fcf6b'), body(two(28, 31, 8.5), '#fff', 2), [two(29.5, 32, 4.4), K], [ci(31, 30.4, 1.4) + ci(72, 30.4, 1.4), '#fff'], [ci(46, 53, 1.4) + ci(54, 53, 1.4), K], line('M29 62Q50 82 71 62'), [el(21, 65, 5, 3.2) + el(79, 65, 5, 3.2), '#ff9aa8']]],
    ['chick', 'ลูกเจี๊ยบ', [line('M41 86v7M59 86v7', '#f08c2e', 4), body('M50 27q-9-11 0-17q0 8 8 8q-6 3-8 9Z', '#ffd84d'), body('M19 54q-12 5-5 17q8 0 12-8ZM81 54q12 5 5 17q-8 0-12-8Z', '#ffc52e'), body(ci(50, 57, 32), '#ffd84d'), ...eyes(53), blush(62), body('M43 59h14l-7 8.500Z', '#ff9a3c', 2.2)]],
    ['panda', 'แพนด้า', [body(two(23, 31, 12), K), body(el(50, 57, 36, 31), '#fff'), [el(34, 55, 9.5, 11.5) + el(66, 55, 9.5, 11.5), K], [two(35.5, 54, 4), '#fff'], [two(36, 54.6, 2.4), K], blush(69), [el(50, 65, 4.4, 3.2), K], smile(69)]],
    ['pig', 'หมู', [body('M20 46L20 18Q35 19 43 32ZM80 46L80 18Q65 19 57 32Z', '#ff9db0'), body(el(50, 57, 36, 31), '#ffc4cf'), ...eyes(50, 33), blush(61), body(el(50, 63, 12.5, 9), '#ff9db0', 2.4), [el(45.5, 63, 1.9, 3.3) + el(54.5, 63, 1.9, 3.3), K], line('M44 78q6 5 12 0', K, 2.4)]],
  ] },
  { id: 'study', name: 'ป้ายเรียน', group: 'เรียนและแพลน', items: [
    ['important', 'สำคัญ!', [['M8 10H142L128 32L142 54H8Z', '#e5383b']], { ...wide, say: ['สำคัญ!', 68, 33, 29, '#fff'] }],
    ['exam', 'ออกสอบ', [[rr(8, 10, 134, 44, 22), '#ffd60a']], { ...wide, say: ['ออกสอบ', 75, 33, 28, K] }],
    ['remember', 'จำให้ได้', [['M22 8H128a14 14 0 0 1 14 14V34a14 14 0 0 1-14 14H52L38 59V48H22a14 14 0 0 1-14-14V22a14 14 0 0 1 14-14Z', '#3a86ff']], { ...wide, say: ['จำให้ได้', 75, 29, 27, '#fff'] }],
    ['summary', 'สรุป', [['M34 9H136a6 6 0 0 1 6 6V49a6 6 0 0 1-6 6H34L8 32Z', '#2a9d8f'], [ci(31, 32, 5), '#fff']], { ...wide, say: ['สรุป', 88, 33, 30, '#fff'] }],
    ['ask', 'สงสัย?', [['M22 8H128a14 14 0 0 1 14 14V34a14 14 0 0 1-14 14H112V59L98 48H22a14 14 0 0 1-14-14V22a14 14 0 0 1 14-14Z', '#9d4edd']], { ...wide, say: ['สงสัย?', 75, 29, 28, '#fff'] }],
    ['often-wrong', 'ผิดบ่อย', [['M8 16l10-7 10 6 11-6 11 6 11-6 11 6 11-6 11 6 11-6 11 6 11-6 10 7 5 13-5 13 5 0-15 9-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6-10-7Z', '#ff7b00']], { ...wide, say: ['ผิดบ่อย', 75, 32, 27, '#fff'] }],
    ['understood', 'เข้าใจแล้ว', [[rr(8, 10, 134, 44, 12), '#c7f5d3', '#1b7f4b', 2.6], ['M20 33l7 8 13-17', N, '#1b7f4b', 5]], { ...wide, say: ['เข้าใจแล้ว', 90, 33, 18.5, '#14613a'] }],
    ['again', 'ทบทวนอีกที', [['M12 8H138V42L124 56H12Z', '#ffc8dd'], ['M138 42H124V56Z', '#ff9ebf']], { ...wide, say: ['ทบทวนอีกที', 75, 32, 19.5, '#9d174d'] }],
  ] },
  { id: 'plan', name: 'แพลนเนอร์', group: 'เรียนและแพลน', items: [
    ['calendar', 'ปฏิทิน', [body(rr(13, 20, 74, 68, 9), '#fff'), body('M13 42V29a9 9 0 0 1 9-9h56a9 9 0 0 1 9 9V42Z', '#ef476f'), line('M33 12v15M67 12v15', K, 5), [[29, 43, 57, 71].flatMap(x => [54, 66, 78].map(y => rr(x - 4, y - 3.5, 8, 7, 2))).join(''), '#cdd3e6'], [ci(57, 66, 7), '#ef476f']]],
    ['alarm', 'นาฬิกาปลุก', [line('M29 80l-6 9M71 80l6 9', K, 5), body('M15 38a15 15 0 0 1 24-17ZM85 38a15 15 0 0 0-24-17Z', '#ffd166'), body(ci(50, 55, 31), '#4cc9f0'), body(ci(50, 55, 22), '#fff', 2.2), line('M50 41v14l9 7', K, 4), [ci(50, 55, 3), '#ef476f']]],
    ['bell', 'กระดิ่ง', [body('M39 74a11 11 0 0 0 22 0Z', '#e09f1f'), body(ci(50, 14, 5), '#ffca3a'), body('M50 17c-17 0-25 13-25 28c0 14-5 20-10 28h70c-5-8-10-14-10-28c0-15-8-28-25-28Z', '#ffca3a'), line('M35 46c0-10 3-16 9-19', '#fff', 4)]],
    ['books', 'หนังสือ', [body(rr(12, 66, 74, 18, 4), '#3a86ff'), ['M24 71h58v8H24Z', '#fff'], body(rr(20, 47, 66, 18, 4), '#ff6b6b'), ['M24 52h52v8H24Z', '#fff'], body(rr(15, 28, 62, 18, 4), '#2ec4b6'), ['M27 33h46v8H27Z', '#fff'], body('M56 28v17l5-4 5 4V28Z', '#ffd166', 2)]],
    ['coffee', 'กาแฟ', [line('M34 32q-6-7 0-13M47 32q-6-7 0-13M60 32q-6-7 0-13', '#b08968', 3.4), line('M71 47h6q10 0 10 9.500t-10 9.500h-8', K, 4.500), body('M20 40h54v20q0 24-22 24h-10q-22 0-22-24Z', '#fff'), ['M22 42h50v7H22Z', '#8a5a3b'], [HEART(47, 64, .95), '#ff7d94']]],
    ['cake', 'เค้กวันเกิด', [body(rr(47, 26, 7, 20, 2), '#4cc9f0', 2.2), body('M50.500 9q8 9 0 15q-8-6 0-15Z', '#ffb703', 2), body(rr(17, 52, 67, 34, 6), '#ffb3c6'), body('M17 60v-7q0-10 10-10h47q10 0 10 10v7q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0Z', '#fff'), [ci(30, 76, 2.6) + ci(50, 77, 2.6) + ci(70, 76, 2.6), '#ef476f']]],
    ['sleep', 'นอนได้แล้ว', [body('M56 13A38 38 0 1 0 88 64A33 33 0 0 1 56 13Z', '#ffd166'), line('M30 54q5 5 10 0M46 60q4 4 8 1', K, 2.8), line('M66 24h13l-13 14h13M84 44h8l-8 9h8', '#5a67d8', 3.6)]],
    ['target', 'เป้าหมาย', [body(ci(46, 55, 35), '#ef476f'), [ci(46, 55, 25), '#fff'], [ci(46, 55, 15), '#ef476f'], [ci(46, 55, 5.5), '#fff'], line('M46 55L78 23', K, 4), body('M72 18l1 10 10 1 9-10-9-1-1-9Z', '#ffd166', 2.4)]],
  ] },
  { id: 'science', name: 'วิทย์และคณิต', group: 'วิชาเรียน', items: [
    ['flask', 'ขวดทดลอง', [['M42 13v24L18 77q-5 11 7 11h50q12 0 7-11L58 37V13Z', '#eef6ff'], ['M31 56L18 77q-5 11 7 11h50q12 0 7-11L69 56q-10 6-19 0t-19 0Z', '#5fdcd3'], [ci(40, 72, 4) + ci(56, 78, 3) + ci(60, 67, 2.4), '#ffffffb0'], line('M42 13v24L18 77q-5 11 7 11h50q12 0 7-11L58 37V13M37 13h26')]],
    ['atom', 'อะตอม', [[ring(50, 50, 40, 15, 0), N, '#3a86ff', 4], [ring(50, 50, 40, 15, 60), N, '#2ec4b6', 4], [ring(50, 50, 40, 15, 120), N, '#9d4edd', 4], body(ci(50, 50, 8), '#ef476f'), body(ci(90, 50, 4.5) + ci(30, 15.4, 4.5) + ci(30, 84.6, 4.5), '#ffd166', 2)]],
    ['magnet', 'แม่เหล็ก', [body('M16 32h22v24a12 12 0 0 0 24 0V32h22v24a34 34 0 0 1-68 0Z', '#ef476f'), body('M16 18h22v15H16ZM62 18h22v15H62Z', '#eef1f8'), line('M27 12V7M73 12V7M14 12l-4-4M86 12l4-4', '#ffb703', 3)]],
    ['bulb', 'ไอเดีย', [body('M50 9a29 29 0 0 0-18 52q6 5 7 13h22q1-8 7-13A29 29 0 0 0 50 9Z', '#ffe066'), line('M40 43l5 7 5-7 5 7 5-7M45 50v23M55 50v23', '#c77d0a', 2.6), body(rr(38, 74, 24, 8, 3), '#c3cadb'), body(rr(42, 83, 16, 7, 3), '#8e97b0'), line('M31 36q2-10 11-13', '#fff', 4)]],
    ['calculator', 'เครื่องคิดเลข', [body(rr(21, 8, 58, 84, 10), '#5a67d8'), body(rr(29, 17, 42, 17, 4), '#d8f3dc', 2.2), line('M62 21v9M56 21v9', K, 2.4), [[29, 44, 59].flatMap(x => [41, 57, 73].map(y => rr(x, y, 12, 11, 3))).join(''), '#fff'], [rr(59, 73, 12, 11, 3), '#ff9f1c']]],
    ['setsquare', 'ไม้ฉาก', [body('M13 87V17L87 87Z', '#8be8a0'), body('M30 72V53L50 72Z', '#fff', 2.4), line('M13 30h6M13 42h9M13 54h6M13 66h9M28 87v-6M41 87v-8M54 87v-6M67 87v-8', K, 2.2)]],
    ['planet', 'ดาวเคราะห์', [[ring(50, 50, 44, 13, -20), N, K, 9], [ring(50, 50, 44, 13, -20), N, '#ffd166', 5], body(ci(50, 50, 25), '#ff9ec4'), ['M28 41q20 8 44-2l2 7q-22 9-48 1Z', '#ffc4dc'], [ring(50, 50, 44, 13, -20, true), N, K, 9], [ring(50, 50, 44, 13, -20, true), N, '#ffd166', 5]]],
    ['pencil', 'ดินสอ', [body('M66 21l7-7q4-4 8 0l5 5q4 4 0 8l-7 7Z', '#ff8fa3'), body('M26 61L66 21L79 34L39 74Z', '#ffc93c'), line('M33 67L72 28', '#e09f1f', 3), body('M15 85L26 61L39 74Z', '#ffe8cc'), ['M15 85l4-9.500 5.500 5.500Z', K]]],
  ] },
  { id: 'mood', name: 'อารมณ์', group: 'น่ารัก', items: [
    ['happy', 'ดีใจ', [FACE, line('M27 46q6-8 12 0M61 46q6-8 12 0', K, 3.6), blush(58), body('M31 57h38q-2 19-19 19t-19-19Z', '#fff')]],
    ['laugh', 'ขำ', [FACE, line('M27 38l11 6-11 6M73 38l-11 6 11 6', K, 3.6), body('M31 56h38q-2 22-19 22t-19-22Z', '#a4243b'), ['M39 73q11-10 22 0q-5 5-11 5t-11-5Z', '#ff8fa3'], body('M21 53q-9 9-3 13q8 1 3-13ZM79 53q9 9 3 13q-8 1-3-13Z', '#7ad3ff', 2)]],
    ['sad', 'เศร้า', [FACE, ...eyes(48, 35, 4.4), line('M27 38l10-4M73 38l-10-4', K, 3), line('M37 71q13-13 26 0', K, 3.4), body('M66 54q-8 11 0 15q8-4 0-15Z', '#7ad3ff', 2)]],
    ['sleepy', 'ง่วง', [FACE, line('M27 49q6 6 12 0M57 49q6 6 12 0', K, 3.4), blush(59), body(el(49, 67, 5.5, 6.5), '#a4243b', 2.2), line('M70 14h13L70 29h13', '#5a67d8', 4)]],
    ['angry', 'โกรธ', [body(ci(50, 50, 38), '#ff7b54'), ...eyes(51, 35, 4.2), line('M25 37l16 7M75 37l-16 7', K, 4.4), line('M35 71q15-11 30 0', K, 3.6), line('M73 14q4 6-2 9M84 20q-6 3-2 9', '#e5383b', 3.4)]],
    ['love', 'รักเลย', [FACE, body(HEART(33, 46, 1.05) + HEART(67, 46, 1.05), '#ef476f', 2.2), body('M33 61h34q-2 16-17 16t-17-16Z', '#fff')]],
    ['shocked', 'ตกใจ', [FACE, body(two(35, 45, 8), '#fff', 2.4), [two(35, 45, 3), K], line('M25 30q5-5 12-3M75 30q-5-5-12-3', K, 3), body(el(50, 69, 8, 10), '#a4243b')]],
    ['cool', 'เท่', [FACE, body('M17 39h66l-3 11q-2 9-13 9t-13-10l-1-3h-6l-1 3q-2 10-13 10t-13-9Z', K), line('M28 44l-4 8M66 44l-4 8', '#fff', 3), line('M38 70q14 9 25-3', K, 3.6)]],
  ] },
  { id: 'deco', name: 'ตกแต่ง', group: 'ตกแต่งหน้าสรุป', items: [
    ['heart', 'หัวใจ', [body('M50 88C16 64 7 47 12 32C17 15 39 12 50 31C61 12 83 15 88 32C93 47 84 64 50 88Z', '#ff5d8f'), line('M23 42q-1-14 11-17', '#fff', 4.6)]],
    ['sparkle', 'ประกาย', [body('M44 14Q48 50 82 56Q48 62 44 94Q40 62 8 56Q40 50 44 14Z', '#ffd60a'), body('M78 8Q80 22 93 25Q80 28 78 42Q76 28 63 25Q76 22 78 8Z', '#ffe978', 2.4)]],
    ['flower', 'ดอกไม้', [body(spin(6, 22).map(([x, y]) => ci(x, y, 14)).join(''), '#cdb4f6'), [ci(50, 50, 20), '#cdb4f6'], body(ci(50, 50, 12), '#ffd166'), ...[line('M45 49v1.500M55 49v1.500', K, 3), line('M46 54q4 3.500 8 0', K, 2)]]],
    ['cloud', 'เมฆ', [body('M28 77a18 18 0 0 1-3-36a25 25 0 0 1 47-7a21.500 21.500 0 0 1 3 43Z', '#cfe8ff'), ...eyes(56, 40, 3), [el(31, 63, 4.4, 2.8) + el(69, 63, 4.4, 2.8), '#ff9aa8'], smile(61)]],
    ['rainbow', 'สายรุ้ง', [...[['#ff6b6b', 38], ['#ffa94d', 31], ['#ffe066', 24], ['#69db7c', 17], ['#74c0fc', 10]].map(([c, r]) => [`M${50 - r} 70a${r} ${r} 0 0 1 ${2 * r} 0`, N, c, 7.4]), ['M11 80a8 8 0 0 1 0-16a10 10 0 0 1 19-1a8.500 8.500 0 0 1 1 17ZM69 80a8 8 0 0 1 0-16a10 10 0 0 1 19-1a8.500 8.500 0 0 1 1 17Z', '#fff', '#b9c6dd', 2]]],
    ['pin', 'หมุดปัก', [line('M50 56v36', K, 4), body('M36 12h28q3 0 3 4t-3 4h-1l2 18q12 5 12 18H23q0-13 12-18l2-18h-1q-3 0-3-4t3-4Z', '#ef476f'), line('M43 24l-1.500 15', '#fff', 4)]],
    ['tape-stripe', 'เทปลายทาง', [[zig(170, 44), '#ffadc4cc'], ['M24 4h14L24 40H10ZM52 4h14L52 40H38ZM80 4h14L80 40H66ZM108 4h14l-14 36H94ZM136 4h14l-14 36h-14Z', '#ffffff80']], { w: 170, h: 44, edge: false }],
    ['tape-dot', 'เทปลายจุด', [[zig(170, 44), '#9bd3ffcc'], [[20, 46, 72, 98, 124, 150].map((x, i) => ci(x, i % 2 ? 14 : 30, 4.6)).join(''), '#ffffffb0']], { w: 170, h: 44, edge: false }],
  ] },
  { id: 'marks', name: 'ลูกศรและกรอบ', group: 'ตกแต่งหน้าสรุป', items: [
    ['curve', 'ลูกศรโค้ง', [line('M10 76C22 28 58 18 88 38M70 24l19 14-15 18', '#e0312f', 5)], { edge: false }],
    ['loop', 'ลูกศรวน', [line('M8 62C34 76 66 60 60 38C54 20 34 32 44 50C54 68 78 62 92 44M76 42l16 1 1 17', '#2447f9', 5)], { edge: false }],
    ['circle', 'วงเน้น', [line('M30 14C62 2 140 4 142 32C144 62 40 68 14 48C-6 28 34 6 96 9', '#e0312f', 4.4)], { w: 150, h: 64, edge: false }],
    ['underline', 'ขีดเส้นใต้', [line('M6 12Q80 2 164 9Q90 11 30 24Q90 17 142 22', '#f08a00', 5)], { w: 170, h: 30, edge: false }],
    ['shout', 'เส้นเน้น', [line(spin(8, 24).map(([x, y], i) => { const [a, b] = spin(8, i % 2 ? 36 : 44)[i]; return `M${x} ${y}L${a} ${b}`; }).join(''), '#f08a00', 6)], { edge: false }],
    ['brace', 'ปีกกา', [line('M34 6Q18 6 18 24V58Q18 74 6 75Q18 76 18 92V126Q18 144 34 144', '#2447f9', 5)], { w: 40, h: 150, edge: false }],
    ['frame', 'กรอบมน', [line(rr(5, 5, 190, 110, 18), '#0c8a5b', 4), line(rr(12, 12, 176, 96, 12), '#0c8a5b', 1.8)], { w: 200, h: 120, edge: false }],
    ['ribbon', 'ริบบิ้นหัวเรื่อง', [['M6 20H40V58H6L18 39ZM194 20H160V58H194L182 39Z', '#c9184a'], ['M30 10H170V48H30Z', '#ff4d6d'], ['M30 48L40 58V48ZM170 48L160 58V48Z', '#800f2f']], { w: 200, h: 66, edge: false }],
  ] },
  { id: 'nature', name: 'ธรรมชาติ', group: 'น่ารัก', items: [
    ['sun', 'พระอาทิตย์', [line(rays(8, 32, 43), '#ff9f1c', 6), body(ci(50, 50, 25), '#ffd23f'), ...eyes(48, 42, 3), [el(35, 55, 3.6, 2.4) + el(65, 55, 3.6, 2.4), '#ff9f7a'], smile(54)]],
    ['star', 'ดาว', [body(star(50, 53, 44, 21), '#ffd23f'), ...eyes(52, 42, 3), [el(35, 59, 3.6, 2.4) + el(65, 59, 3.6, 2.4), '#ff9f7a'], smile(58)]],
    ['leaf', 'ใบไม้', [body('M16 84C10 40 40 12 88 12C90 58 64 92 22 80Z', '#7ddf88'), line('M13 89C30 62 50 42 74 26M38 58l-2-20M38 58l22 2M54 43l-1-15M54 43l17 1', '#2f9e44', 3)]],
    ['tree', 'ต้นไม้', [body('M43 60h14v26q0 5-7 5t-7-5Z', '#a4673c'), body('M50 8a20 20 0 0 1 20 15a18 18 0 0 1 9 33a16 16 0 0 1-15 12H36a16 16 0 0 1-15-12a18 18 0 0 1 9-33a20 20 0 0 1 20-15Z', '#69c779'), [ci(36, 38, 4.4) + ci(60, 30, 4.4) + ci(64, 52, 4.4) + ci(44, 57, 4.4), '#ef476f']]],
    ['plant', 'ต้นกล้า', [line('M50 54V32', '#2f9e44', 4.4), body('M50 40C28 42 20 30 20 14C40 12 50 24 50 40ZM50 33C52 14 64 8 82 10C84 27 70 37 50 33Z', '#7ddf88'), body('M28 60h44l-5 28h-34Z', '#e07a5f'), body(rr(24, 52, 52, 12, 3), '#f2946f')]],
    ['mushroom', 'เห็ด', [body('M37 52h26q2 20 6 32q-19 8-38 0q4-12 6-32Z', '#fff4e3'), body('M10 54C10 26 28 11 50 11S90 26 90 54Q50 66 10 54Z', '#ef476f'), [ci(32, 34, 6) + ci(56, 25, 7) + ci(73, 43, 5) + ci(47, 47, 4.6), '#fff'], ...eyes(69, 43, 2.6), smile(74)]],
    ['drop', 'หยดน้ำ', [body('M50 8C66 32 80 46 80 62a30 30 0 0 1-60 0C20 46 34 32 50 8Z', '#7ad3ff'), line('M28 60q0 9 5 15', '#fff', 4.4), ...eyes(60, 42, 3), smile(66)]],
    ['fire', 'ไฟ', [body('M52 6C56 26 80 36 80 62a30 30 0 0 1-60 0C20 46 30 40 32 26C40 30 44 34 46 40C52 30 54 20 52 6Z', '#ff7b2e'), ['M51 46C53 58 66 60 64 74a14 14 0 0 1-28 0C36 64 47 60 51 46Z', '#ffd23f']]],
  ] },
  { id: 'bio', name: 'ชีวะและร่างกาย', group: 'วิชาเรียน', items: [
    ['dna', 'ดีเอ็นเอ', [line('M31 13h38M37 21h26M37 38h26M31 46h38M31 54h38M37 62h26M37 80h26M31 88h38', '#8e97b0', 3.6), line('M30 7C30 29 70 29 70 50S30 71 30 93M70 7C70 29 30 29 30 50S70 71 70 93', K, 9), line('M30 7C30 29 70 29 70 50S30 71 30 93', '#3a86ff', 5), line('M70 7C70 29 30 29 30 50S70 71 70 93', '#ef476f', 5)]],
    ['cell', 'เซลล์', [body(el(50, 52, 42, 36), '#ffe3ec'), line(el(50, 52, 36, 30), '#ff9ebf', 2), body(ci(44, 50, 14), '#b388eb'), [ci(44, 50, 5.5), '#7b4fc9'], body(el(73, 40, 9, 5.5) + el(30, 74, 8, 5), '#ffb36b', 2), line('M67 41l3-3 3 3 3-3 3 3', '#c8641b', 1.8), [ci(64, 66, 4) + ci(74, 60, 3) + ci(55, 77, 3) + ci(26, 38, 3.4), '#7ddf88']]],
    ['brain', 'สมอง', [body('M50 20C38 8 24 14 24 27C12 28 9 44 17 51C10 59 16 74 28 75C31 87 45 88 50 80C55 88 69 87 72 75C84 74 90 59 83 51C91 44 88 28 76 27C76 14 62 8 50 20Z', '#ffadc6'), line('M50 22V80M30 35q9 0 9 9M25 56q11-2 13 7M70 35q-9 0-9 9M75 56q-11-2-13 7M36 72q3-8 9-6M64 72q-3-8-9-6', '#d6567f', 3)]],
    ['eye', 'ดวงตา', [line('M20 27l-7-8M50 17V7M80 27l7-8M34 19l-4-9M66 19l4-9', K, 3.4), body('M6 53Q50 10 94 53Q50 94 6 53Z', '#fff'), body(ci(50, 52, 19), '#4cc9f0'), [ci(50, 52, 9.5), K], [ci(56, 45, 4.5), '#fff']]],
    ['microscope', 'กล้องจุลทรรศน์', [line('M56 26C88 34 86 72 54 84', K, 12), line('M56 26C88 34 86 72 54 84', '#8ea2ff', 7), body(rr(16, 82, 68, 11, 5), '#5a67d8'), body('M32 17l16-7 16 35-16 7Z', '#e4e8f3'), body('M28 11l17-8 4 9-17 8Z', '#5a67d8'), body('M48 52l13-6 4 9-13 6Z', '#ffd166'), body(rr(28, 66, 40, 7, 3), '#c3cadb')]],
    ['virus', 'ไวรัส', [line(rays(8, 26, 42), '#2f9e44', 5), body(spin(8, 42).map(([x, y]) => ci(x, y, 5)).join(''), '#4fbf67', 2), body(ci(50, 50, 28), '#8be8a0'), [ci(36, 36, 3.6) + ci(66, 64, 4) + ci(60, 31, 3), '#4fbf67'], ...eyes(48, 41, 3.4), line('M41 61q9-6 18 0', K, 2.8)]],
    ['bone', 'กระดูก', [[BONE, '#fff8ea', K, 5.4], [BONE, '#fff8ea'], line('M36 43h22', '#e6d3ae', 3)]],
    ['pill', 'ยา', [body('M17 55L51 21a16.500 16.500 0 0 1 23 23L40 78a16.500 16.500 0 0 1-23-23Z', '#fff'), body('M17 55L34 38L57 61L40 78a16.500 16.500 0 0 1-23-23Z', '#ef476f'), line('M24 58l10-10', '#fff', 4), body(ci(77, 76, 13), '#ffd166'), line('M69 76h16', K, 2.4)]],
  ] },
  { id: 'tech', name: 'คอมพิวเตอร์', group: 'วิชาเรียน', items: [
    ['laptop', 'โน้ตบุ๊ก', [body(rr(18, 18, 64, 48, 6), '#5a67d8'), [rr(24, 24, 52, 36, 3), '#dff3ff'], line('M32 34h16M32 42h28M32 50h12', '#3a86ff', 3.6), body('M7 68h86l-5 13a4 4 0 0 1-4 3H16a4 4 0 0 1-4-3Z', '#c3cadb'), line('M42 75h16', K, 3)]],
    ['server', 'เซิร์ฟเวอร์', [body(rr(17, 9, 66, 25, 6) + rr(17, 38, 66, 25, 6) + rr(17, 67, 66, 25, 6), '#8ea2ff'), [ci(29, 21.5, 3.6) + ci(29, 50.5, 3.6) + ci(29, 79.5, 3.6), '#c7f5d3'], [ci(40, 21.5, 3.6) + ci(40, 50.5, 3.6) + ci(40, 79.5, 3.6), '#ffd166'], line('M54 21.500h19M54 50.500h19M54 79.500h19', K, 3.4)]],
    ['router', 'เราเตอร์', [line('M27 54L18 18M73 54L82 18', K, 5.4), line('M35 34a21 21 0 0 1 30 0M42 42a11 11 0 0 1 16 0', '#3a86ff', 4.4), body(rr(11, 52, 78, 28, 8), '#fff'), [ci(25, 66, 4), '#2ec4b6'], [ci(38, 66, 4), '#ffb703'], [ci(51, 66, 4), '#ef476f'], line('M64 66h14', K, 3), line('M24 82v5M76 82v5', K, 5)]],
    ['cable', 'สายแลน', [body('M40 70h20v24H40Z', '#3a86ff'), body('M24 26h52v40a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6Z', '#dff3ff'), line('M32 28v15M39.200 28v15M46.400 28v15M53.600 28v15M60.800 28v15M68 28v15', '#e0a100', 3.6), body(rr(39, 51, 22, 21, 3), '#fff')]],
    ['database', 'ฐานข้อมูล', [body('M18 24v52c0 8 14 14 32 14s32-6 32-14V24Z', '#8ea2ff'), line('M18 41c0 8 14 14 32 14s32-6 32-14M18 59c0 8 14 14 32 14s32-6 32-14'), body(el(50, 24, 32, 13), '#d5dcff'), [ci(28, 51, 2.6) + ci(28, 69, 2.6) + ci(28, 84, 2.4), '#fff']]],
    ['lock', 'แม่กุญแจ', [line('M32 48V32a18 18 0 0 1 36 0v16', K, 12), line('M32 48V32a18 18 0 0 1 36 0v16', '#d6dbe8', 6.6), body(rr(19, 44, 62, 46, 9), '#ffd166'), [ci(50, 62, 6.4), K], line('M50 64v12', K, 5)]],
    ['code', 'โค้ด', [body(rr(9, 16, 82, 68, 8), '#2f3350'), body('M9 32v-8a8 8 0 0 1 8-8h66a8 8 0 0 1 8 8v8Z', '#8ea2ff'), [ci(19, 24, 2.8), '#ff6b6b'], [ci(28, 24, 2.8), '#ffd166'], [ci(37, 24, 2.8), '#7ddf88'], line('M35 46L23 57l12 11M65 46l12 11-12 11', '#5fdcd3', 5), line('M55 43l-10 29', '#ffd166', 5)]],
    ['chip', 'ชิป', [line('M34 8v14M50 8v14M66 8v14M34 78v14M50 78v14M66 78v14M8 34h14M8 50h14M8 66h14M78 34h14M78 50h14M78 66h14', '#8e97b0', 5), body(rr(20, 20, 60, 60, 8), '#2a9d8f'), body(rr(34, 34, 32, 32, 5), '#ffd166', 2.4), ...eyes(48, 43, 2.8), smile(54)]],
  ] },
  { id: 'math', name: 'เลขและกราฟ', group: 'วิชาเรียน', items: [
    ['pi', 'พาย', [body(ci(50, 50, 41), '#ffd166'), line('M25 38q4-6 10-5h40M41 34c0 17-1 28-8 36M60 34c-1 20-3 38 11 34', K, 6.4)]],
    ['graph', 'กราฟ', [body(rr(8, 8, 84, 84, 9), '#fff'), line('M36 18v62M52 18v62M68 18v62M20 34h64M20 50h64M20 66h64', '#dfe5f3', 2), line('M20 17v64h65', K, 4), line('M24 75C44 75 44 26 82 22', '#ef476f', 5.4)]],
    ['compass', 'วงเวียน', [line('M22 72q28 26 56-1', '#3a86ff', 3.6), line('M50 24L31 84M50 24L68 76', K, 9.6), line('M50 26L32 82M50 26L67 74', '#d6dbe8', 4.6), body('M62 72l10-4 4 18-5 5Z', '#ffc93c', 2.4), body(ci(50, 20, 9), '#ef476f'), line('M50 11V5', K, 5)]],
    ['dice', 'ลูกเต๋า', [body(rr(14, 14, 72, 72, 15), '#fff'), [two(32, 32, 6.4) + two(32, 68, 6.4), K], [ci(50, 50, 7.4), '#ef476f']]],
    ['cube', 'ลูกบาศก์', [body('M50 8L86 28V71L50 92L14 71V28Z', '#69c779'), body('M50 8L86 28L50 49L14 28Z', '#c7f5d3'), body('M50 49L86 28V71L50 92Z', '#46a85a')]],
    ['pie', 'แผนภูมิวงกลม', [body(ci(48, 53, 38), '#8ea2ff'), body('M48 53L75 80A38 38 0 0 0 86 53Z', '#2ec4b6'), body('M54 46V9A37 37 0 0 1 91 46Z', '#ffd166')]],
    ['bars', 'แผนภูมิแท่ง', [body(rr(13, 52, 19, 36, 4), '#3a86ff'), body(rr(40.5, 32, 19, 56, 4), '#2ec4b6'), body(rr(68, 13, 19, 75, 4), '#ffb703'), line('M6 90h88', K, 4.4)]],
    ['signs', 'บวกลบคูณหาร', [body(rr(9, 9, 38, 38, 9), '#ef476f'), body(rr(53, 9, 38, 38, 9), '#3a86ff'), body(rr(9, 53, 38, 38, 9), '#2ec4b6'), body(rr(53, 53, 38, 38, 9), '#ffb703'), line('M28 19v18M19 28h18M63 28h18M21.500 65.500l13 13M34.500 65.500l-13 13M63 72h18', '#fff', 5), [ci(72, 63, 3.2) + ci(72, 81, 3.2), '#fff']]],
  ] },
  { id: 'world', name: 'สังคมและภาษา', group: 'วิชาเรียน', items: [
    ['globe', 'ลูกโลก', [line('M50 80v8', K, 6), body(rr(30, 87, 40, 7, 3), '#c77d0a'), line('M80 18A40 40 0 0 1 22 74', '#c77d0a', 4.4), body(ci(50, 44, 33), '#7ad3ff'), ['M28 24q12-10 22-5q4 9-6 13q-3 13-13 9q-10-7-3-17ZM56 42q14-8 24 0q-1 18-14 26q-8-3-6-12q-8-6-4-14Z', '#7ddf88', K, 2]]],
    ['map', 'แผนที่', [body('M7 25l29-10 28 10 29-10v61L64 86 36 76 7 86Z', '#fff4d6'), ['M36 15l28 10v61L36 76Z', '#f6e3b0'], line('M7 25l29-10 28 10 29-10v61L64 86 36 76 7 86ZM36 15v61M64 25v61'), line('M17 68q9-16 22-9t24-8', '#3a86ff', 3.6), body('M75 28a9 9 0 0 1 9 9q0 8-9 18q-9-10-9-18a9 9 0 0 1 9-9Z', '#ef476f', 2.4), [ci(75, 37, 3), '#fff']]],
    ['temple', 'วัด', [body('M25 56h50v27H25Z', '#fff4d6'), body('M43 63h14v20H43Z', '#c9184a', 2.2), line('M34 60v22M66 60v22', '#e0a100', 4), body('M50 6q2 12 10 18l16 12H24l16-12q8-6 10-18Z', '#e5383b'), body('M28 36h44q4 10 16 18v5H12v-5q12-8 16-18Z', '#f0632e'), line('M13 57h74', '#ffd166', 4), body('M13 83h74v8H13Z', '#ffd166')]],
    ['scroll', 'ม้วนกระดาษ', [body('M25 20h50v58H25Z', '#fff4d6'), line('M35 36h30M35 46h30M35 56h20', '#b08968', 3.4), body(rr(15, 10, 70, 14, 7), '#e9c98b'), body(rr(15, 76, 70, 14, 7), '#e9c98b')]],
    ['crown', 'มงกุฎ', [body('M14 80L8 32L31 49L50 17L69 49L92 32L86 80Z', '#ffd23f'), line('M15 69h70', '#e09f1f', 3.4), body(ci(50, 15, 5) + ci(8, 30, 4.4) + ci(92, 30, 4.4), '#ef476f', 2), body(ci(50, 59, 5), '#3a86ff', 2), [ci(32, 60, 3) + ci(68, 60, 3), '#ef476f']]],
    ['coin', 'เหรียญ', [body(ci(50, 50, 40), '#ffd23f'), line(ci(50, 50, 30), '#e09f1f', 3), line('M50 26v48M40 33h12a8 8 0 0 1 0 16h-12ZM40 49h14a9 9 0 0 1 0 18h-14Z', '#9a6200', 4.6)]],
    ['abc', 'เอบีซี', [body(rr(7, 51, 39, 39, 7), '#ff8fa3'), body(rr(54, 51, 39, 39, 7), '#8ea2ff'), body(rr(30.5, 9, 39, 39, 7), '#ffd166'), line('M17 81l9.500-21 9.500 21M20.500 74h12M66 60v21h10a5.800 5.800 0 0 0 0-11.500h-10h8.500a4.800 4.800 0 0 0 0-9.500ZM58 22a11 11 0 1 0 0 13', K, 4)]],
    ['speech', 'บทสนทนา', [body('M14 11h48a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H34L22 61V49H14a8 8 0 0 1-8-8V19a8 8 0 0 1 8-8Z', '#fff'), line('M18 24h38M18 35h24', '#b9c0d8', 4), body('M44 42h42a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-3v13L69 78H44a8 8 0 0 1-8-8V50a8 8 0 0 1 8-8Z', '#7ad3ff'), [ci(53, 60, 3.6) + ci(65, 60, 3.6) + ci(77, 60, 3.6), K]]],
  ] },
  { id: 'tape', name: 'เทปวาชิ', group: 'ตกแต่งหน้าสรุป', items: [
    ['tape-yellow', 'เทปเหลือง', [[zig(170, 44), '#ffe27acc']], tape],
    ['tape-grid', 'เทปตาราง', [[zig(170, 44), '#ffffffd9', '#cdd6ea', 1.4], line('M18 4v36M34 4v36M50 4v36M66 4v36M82 4v36M98 4v36M114 4v36M130 4v36M146 4v36M8 16h154M8 28h154', '#9fb4e8', 1.6)], tape],
    ['tape-heart', 'เทปหัวใจ', [[zig(170, 44), '#ffd6e4d9'], [[24, 54, 84, 114, 144].map((x, i) => HEART(x, i % 2 ? 17 : 26, .72)).join(''), '#ff5d8f']], tape],
    ['tape-leaf', 'เทปใบไม้', [[zig(170, 44), '#dff3dfd9'], [[22, 52, 82, 112, 142].map((x, i) => i % 2 ? `M${x} 32q-3-14 13-19q3 15-13 19Z` : `M${x + 13} 32q3-14-13-19q-3 15 13 19Z`).join(''), '#5aa86a']], tape],
    ['tape-plaid', 'เทปลายสก็อต', [[zig(170, 44), '#ffd9c2d9'], ['M22 4h9v36h-9ZM54 4h9v36h-9ZM86 4h9v36h-9ZM118 4h9v36h-9ZM146 4h9v36h-9Z', '#f0885b80'], ['M5 12h160v5H5ZM5 28h160v5H5Z', '#e0564f70']], tape],
    ['tape-wave', 'เทปคลื่น', [[zig(170, 44), '#d4ecffd9'], line([14, 24, 34].map(y => `M10 ${y}` + 'q6-7 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0').join(''), '#4a9be0', 2.4)], tape],
    ['tape-kraft', 'เทปกระดาษน้ำตาล', [[zig(170, 44), '#d9b88fd9'], line('M20 11h34M70 17h52M30 25h28M96 29h50M16 34h40M120 10h30', '#b98f5e80', 1.8)], tape],
    ['tape-star', 'เทปดาว', [[zig(170, 44), '#4a4e8cd9'], [[24, 54, 84, 114, 144].map((x, i) => star(x, i % 2 ? 16 : 27, 8, 3.8)).join('') + ci(40, 32, 1.6) + ci(70, 12, 1.6) + ci(100, 33, 1.6) + ci(130, 13, 1.6), '#ffe27a']], tape],
  ] },
  { id: 'memo', name: 'กระดาษโน้ต', group: 'ตกแต่งหน้าสรุป', items: [
    ['note-yellow', 'โน้ตเหลือง', memo('#ffeb91', '#e6c94e'), { edge: false }],
    ['note-pink', 'โน้ตชมพู', memo('#ffd0df', '#f09cba'), { edge: false }],
    ['note-blue', 'โน้ตฟ้า', memo('#cbe8ff', '#8cc3ec'), { edge: false }],
    ['lined', 'กระดาษเส้น', [[rr(8, 5, 104, 134, 5), '#ffffff', '#c6cedf', 2], line('M18 36h84M18 52h84M18 68h84M18 84h84M18 100h84M18 116h84', '#cfdcf5', 2), line('M30 7v130', '#f4a9b4', 2), [ci(19, 28, 3.6) + ci(19, 72, 3.6) + ci(19, 116, 3.6), '#d9deea']], { w: 120, h: 144, edge: false }],
    ['torn', 'กระดาษฉีก', [['M6 8L20 5L38 9L60 5L84 8L108 5L130 9L154 6V84L144 90L133 84L121 91L108 85L95 91L82 85L69 91L56 84L43 91L30 85L18 91L6 86Z', '#fffaf0', '#d9cdb5', 2]], { w: 160, h: 96, edge: false }],
    ['clipboard', 'คลิปบอร์ด', [body(rr(10, 14, 80, 100, 8), '#c98f5a'), [rr(18, 24, 64, 82, 3), '#fff'], line('M28 48h44M28 62h44M28 76h30', '#cdd6ea', 3.4), body(rr(32, 7, 36, 18, 5), '#c3cadb')], { w: 100, h: 120 }],
    ['polaroid', 'โพลารอยด์', [['M5 5H105V125H5ZM14 14V96H96V14Z', '#ffffff', '#cbd1de', 2]], { w: 110, h: 130, edge: false }],
    ['clip', 'คลิปหนีบ', [line('M16 38V88a16 16 0 0 0 32 0V26a11 11 0 0 0-22 0V84a5.500 5.500 0 0 0 11 0V40', '#5a67d8', 5)], { w: 62, h: 112, edge: false }],
  ] },
  { id: 'divider', name: 'เส้นคั่น', group: 'ตกแต่งหน้าสรุป', items: [
    ['line-wave', 'เส้นคลื่น', [line('M6 14' + 'q9-13 18 0t18 0'.repeat(8) + 'q9-13 18 0', '#3a86ff', 3.4)], long],
    ['line-dot', 'เส้นจุดสี', [[many(20, 16, (x, i) => i % 3 ? '' : ci(x, 14, 4.6)), '#ef476f'], [many(20, 16, (x, i) => i % 3 === 1 ? ci(x, 14, 4.6) : ''), '#ffb703'], [many(20, 16, (x, i) => i % 3 === 2 ? ci(x, 14, 4.6) : ''), '#2ec4b6']], long],
    ['line-heart', 'เส้นหัวใจ', [line('M6 14h128M186 14h128', '#ff8fb0', 2.6), [HEART(160, 14, 1.05) + HEART(143, 14, .55) + HEART(177, 14, .55), '#ff5d8f']], long],
    ['line-leaf', 'เส้นใบไม้', [line('M6 15C60 6 110 24 160 14S260 6 314 14', '#5aa86a', 2.6), [many(9, 34, (x, i) => i % 2 ? `M${x} 14q3-12 15-11q0 11-15 11Z` : `M${x} 14q3 12 15 11q0-11-15-11Z`, 18), '#7ddf88', '#5aa86a', 1.6]], long],
    ['line-star', 'เส้นดาว', [line('M6 14h122M192 14h122', '#f0b429', 2.6), [star(160, 14, 11, 5) + star(140, 14, 6.5, 3) + star(180, 14, 6.5, 3), '#ffca3a', '#e09f1f', 1.4]], long],
    ['line-zigzag', 'เส้นซิกแซก', [line('M6 20' + 'l9-12 9 12'.repeat(17), '#9d4edd', 3.4)], long],
    ['line-brush', 'เส้นพู่กัน', [['M6 15Q70 5 160 10T314 12Q240 15 160 18T10 21Q30 17 6 15Z', '#ffd23f']], long],
    ['line-flower', 'เส้นดอกไม้', [line('M6 14h120M194 14h120', '#b388eb', 2.6), [[160, 137, 183].map((x, i) => spin(5, i ? 4.4 : 6.6, x, 14).map(([a, b]) => ci(a, b, i ? 3.4 : 5)).join('')).join(''), '#cdb4f6'], [ci(160, 14, 4.4) + ci(137, 14, 2.6) + ci(183, 14, 2.6), '#ffd166']], long],
  ] },
].map(p => ({ ...p, items: p.items.map(([id, name, layers, o]) => ({ id: `stk:${p.id}/${id}`, name, layers, w: 100, h: 100, ...o })) }));

const ALL = new Map(PACKS.flatMap(p => p.items.map(s => [s.id, s]))), ways = new Map(), way = d => { let p = ways.get(d); if (!p) ways.set(d, p = new Path2D(d)); return p; };
export const isSticker = src => typeof src === 'string' && src.startsWith('stk:'), get = id => ALL.get(id);
// By id, or by what it shows, in the English of the ids or the Thai of the names: 'cat', 'pets/cat', 'แมว'. Null when nothing fits.
const ALSO = { wifi: 'router', network: 'router', internet: 'globe', world: 'globe', earth: 'globe', computer: 'laptop', cpu: 'chip', security: 'lock', password: 'lock', data: 'database', light: 'bulb', idea: 'bulb', lamp: 'bulb', book: 'books', read: 'books', clock: 'alarm', time: 'alarm', money: 'coin', baht: 'coin', history: 'scroll', king: 'crown', language: 'abc', english: 'abc', chat: 'speech', talk: 'speech', chemistry: 'flask', lab: 'flask', experiment: 'flask', physics: 'atom', space: 'planet', math: 'signs', percent: 'pie', chart: 'bars', water: 'drop', rain: 'cloud', weather: 'cloud', hot: 'fire', energy: 'fire', bacteria: 'virus', disease: 'virus', medicine: 'pill', drug: 'pill', gene: 'dna', genetics: 'dna', skeleton: 'bone', goal: 'target', write: 'pencil', pen: 'pencil', warning: 'often-wrong', wrong: 'often-wrong', key: 'important', test: 'exam', question: 'ask', thailand: 'temple', buddhism: 'temple', religion: 'temple', location: 'map', ruler: 'setsquare', geometry: 'setsquare', arrow: 'curve', stars: 'sparkle', seedling: 'plant', forest: 'tree', programming: 'code', python: 'code', lan: 'cable', ethernet: 'cable', host: 'server', tape: 'tape-yellow', 'sticky-note': 'note-yellow', note: 'note-yellow', wave: 'line-wave' };
export function match(v) {
  const s = String(v ?? '').trim().toLowerCase().replace(/^stk:/, '').replace(/[\s_]+/g, '-'); if (!s) return null; const l = [...ALL.values()], tail = x => x.id.slice(4), last = x => tail(x).split('/')[1], also = ALSO[s] || ALSO[s.replace(/s$/, '')] || s.split('-').map(w => ALSO[w]).find(Boolean);
  return (l.find(x => tail(x) === s) || l.find(x => last(x) === s || x.name.toLowerCase() === s) || l.find(x => last(x).replace(/-/g, '') === s.replace(/-|s$/g, '')) || (s.length > 2 && l.find(x => x.name.includes(s) || last(x).split('-').some(w => w.length > 2 && s.split('-').includes(w)))) || also && l.find(x => last(x) === also)) || null;
}
export const FONT = 'Mali, "Noto Sans Thai", cursive';
// These reach the side of their box with their white rim, so they are drawn a little smaller: a page and a picture cut off what is outside the box.
const SNUG = { 'stk:deco/rainbow': .95, 'stk:bio/virus': .95, 'stk:bio/microscope': .95, 'stk:bio/dna': .96, 'stk:math/compass': .96, 'stk:world/crown': .96, 'stk:science/planet': .98, 'stk:deco/cloud': .98, 'stk:math/bars': .98, 'stk:tape/tape-grid': .98 };
// Draws a sticker into the box 0 0 w h.
export function paint(c, id, w, h) {
  const s = ALL.get(id); c.save(); if (!s) { c.fillStyle = 'rgba(128,128,128,.18)'; c.fillRect(0, 0, w, h); return c.restore(); } // from a later version of the app
  c.scale(w / s.w, h / s.h); const k = SNUG[id]; if (k) { c.translate(s.w * (1 - k) / 2, s.h * (1 - k) / 2); c.scale(k, k); } c.lineJoin = c.lineCap = 'round';
  if (s.edge !== false) for (const [more, col] of [[8.4, '#c5cad8'], [6.8, '#ffffff']]) { c.strokeStyle = c.fillStyle = col; for (const [d, fill, , lw = 0] of s.layers) { c.lineWidth = lw + more; c.stroke(way(d)); if (fill) c.fill(way(d)); } } // the rim of something cut out, with a thin line round it
  for (const [d, fill, col, lw] of s.layers) { if (fill) { c.fillStyle = fill; c.fill(way(d)); } if (col) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(way(d)); } }
  if (s.say) { const [t, x, y, size, col] = s.say; c.font = `700 ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); }
  c.restore();
}
// The sticker as a picture, for whatever needs one. Kept, since the same few are asked for again and again.
const pics = new Map();
export function canvas(id) { let cv = pics.get(id); if (cv) return cv; const s = ALL.get(id) || { w: 100, h: 100 }, k = 400 / Math.max(s.w, s.h); cv = document.createElement('canvas'); cv.width = Math.round(s.w * k); cv.height = Math.round(s.h * k); paint(cv.getContext('2d'), id, cv.width, cv.height); pics.set(id, cv); return cv; }
globalThis.document?.fonts?.addEventListener?.('loadingdone', () => pics.clear()); // the words may have waited for their font
// The same shape that a saved piece has, so that both are put on a page in one way.
export const piece = s => ({ id: s.id, name: s.name, built: true, w: s.w * 1.5, h: s.h * 1.5, items: [{ id: s.id, t: 'img', x: 0, y: 0, w: s.w * 1.5, h: s.h * 1.5, src: s.id }] });
export const pieceOf = id => ALL.has(id) ? piece(ALL.get(id)) : null;
