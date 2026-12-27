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

export const PACKS = [
  { id: 'pets', name: 'เพื่อนสัตว์', items: [
    ['cat', 'แมว', [body('M20 47L22 15Q23 12 26 14L46 31ZM80 47L78 15Q77 12 74 14L54 31Z', '#f7b267'), ['M26 34L27 22L36 30ZM74 34L73 22L64 30Z', '#ffc9c9'], body(el(50, 58, 35, 29), '#f7b267'), line('M50 30v9M42 31l1.500 7M58 31l-1.500 7', '#d98534', 3), ...eyes(56), blush(66), ['M47 61.500h6l-3 3.500Z', K], smile(65.5), line('M10 61l10 1.500M10 69l10-1.500M90 61l-10 1.500M90 69l-10-1.500', K, 2)]],
    ['bear', 'หมี', [body(two(24, 32, 12), '#b57f55'), [two(24, 32, 6), '#e8bf98'], body(el(50, 57, 35, 30), '#b57f55'), [el(50, 67, 14, 11), '#f5e0c6'], ...eyes(53, 35), blush(64, '#e58c77'), [el(50, 62.5, 4.6, 3.4), K], smile(68)]],
    ['rabbit', 'กระต่าย', [body('M35 40C21 24 23 5 31 6C40 7 43 24 43 38ZM65 40C79 24 77 5 69 6C60 7 57 24 57 38Z', '#fff'), ['M35 32C29 22 29 13 32 13C36 14 38 23 38 32ZM65 32C71 22 71 13 68 13C64 14 62 23 62 32Z', '#ffc2d1'], body(el(50, 62, 33, 27), '#fff'), ...eyes(60), blush(69), ['M47 65h6l-3 3.500Z', '#ff7d94'], smile(69)]],
    ['dog', 'หมา', [body(el(50, 55, 33, 31), '#fff4e3'), ['M60 26Q82 32 81 55Q69 64 58 54Q53 40 60 26Z', '#d79b6b'], body('M27 32C9 30 4 64 15 70C27 71 29 50 33 38ZM73 32C91 30 96 64 85 70C73 71 71 50 67 38Z', '#a4673c'), ...eyes(53), blush(64), body('M46 72h8v5a4 4 0 0 1-8 0Z', '#ff7d8c', 2), [el(50, 62.5, 5.4, 4), K], line('M42 69q4 5 8 0q4 5 8 0', K, 2.4)]],
    ['frog', 'กบ', [body(two(28, 31, 14), '#7fcf6b'), body(el(50, 60, 38, 28), '#7fcf6b'), body(two(28, 31, 8.5), '#fff', 2), [two(29.5, 32, 4.4), K], [ci(31, 30.4, 1.4) + ci(72, 30.4, 1.4), '#fff'], [ci(46, 53, 1.4) + ci(54, 53, 1.4), K], line('M29 62Q50 82 71 62'), [el(21, 65, 5, 3.2) + el(79, 65, 5, 3.2), '#ff9aa8']]],
    ['chick', 'ลูกเจี๊ยบ', [line('M41 86v7M59 86v7', '#f08c2e', 4), body('M50 27q-9-11 0-17q0 8 8 8q-6 3-8 9Z', '#ffd84d'), body('M19 54q-12 5-5 17q8 0 12-8ZM81 54q12 5 5 17q-8 0-12-8Z', '#ffc52e'), body(ci(50, 57, 32), '#ffd84d'), ...eyes(53), blush(62), body('M43 59h14l-7 8.500Z', '#ff9a3c', 2.2)]],
    ['panda', 'แพนด้า', [body(two(23, 31, 12), K), body(el(50, 57, 36, 31), '#fff'), [el(34, 55, 9.5, 11.5) + el(66, 55, 9.5, 11.5), K], [two(35.5, 54, 4), '#fff'], [two(36, 54.6, 2.4), K], blush(69), [el(50, 65, 4.4, 3.2), K], smile(69)]],
    ['pig', 'หมู', [body('M20 46L20 18Q35 19 43 32ZM80 46L80 18Q65 19 57 32Z', '#ff9db0'), body(el(50, 57, 36, 31), '#ffc4cf'), ...eyes(50, 33), blush(61), body(el(50, 63, 12.5, 9), '#ff9db0', 2.4), [el(45.5, 63, 1.9, 3.3) + el(54.5, 63, 1.9, 3.3), K], line('M44 78q6 5 12 0', K, 2.4)]],
  ] },
  { id: 'study', name: 'ป้ายเรียน', items: [
    ['important', 'สำคัญ!', [['M8 10H142L128 32L142 54H8Z', '#e5383b']], { ...wide, say: ['สำคัญ!', 68, 33, 29, '#fff'] }],
    ['exam', 'ออกสอบ', [[rr(8, 10, 134, 44, 22), '#ffd60a']], { ...wide, say: ['ออกสอบ', 75, 33, 28, K] }],
    ['remember', 'จำให้ได้', [['M22 8H128a14 14 0 0 1 14 14V34a14 14 0 0 1-14 14H52L38 59V48H22a14 14 0 0 1-14-14V22a14 14 0 0 1 14-14Z', '#3a86ff']], { ...wide, say: ['จำให้ได้', 75, 29, 27, '#fff'] }],
    ['summary', 'สรุป', [['M34 9H136a6 6 0 0 1 6 6V49a6 6 0 0 1-6 6H34L8 32Z', '#2a9d8f'], [ci(31, 32, 5), '#fff']], { ...wide, say: ['สรุป', 88, 33, 30, '#fff'] }],
    ['ask', 'สงสัย?', [['M22 8H128a14 14 0 0 1 14 14V34a14 14 0 0 1-14 14H112V59L98 48H22a14 14 0 0 1-14-14V22a14 14 0 0 1 14-14Z', '#9d4edd']], { ...wide, say: ['สงสัย?', 75, 29, 28, '#fff'] }],
    ['often-wrong', 'ผิดบ่อย', [['M8 16l10-7 10 6 11-6 11 6 11-6 11 6 11-6 11 6 11-6 11 6 11-6 10 7 5 13-5 13 5 0-15 9-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6-10-7Z', '#ff7b00']], { ...wide, say: ['ผิดบ่อย', 75, 32, 27, '#fff'] }],
    ['understood', 'เข้าใจแล้ว', [[rr(8, 10, 134, 44, 12), '#c7f5d3', '#1b7f4b', 2.6], ['M20 33l7 8 13-17', N, '#1b7f4b', 5]], { ...wide, say: ['เข้าใจแล้ว', 90, 33, 18.5, '#14613a'] }],
    ['again', 'ทบทวนอีกที', [['M12 8H138V42L124 56H12Z', '#ffc8dd'], ['M138 42H124V56Z', '#ff9ebf']], { ...wide, say: ['ทบทวนอีกที', 75, 32, 19.5, '#9d174d'] }],
  ] },
  { id: 'plan', name: 'แพลนเนอร์', items: [
    ['calendar', 'ปฏิทิน', [body(rr(13, 20, 74, 68, 9), '#fff'), body('M13 42V29a9 9 0 0 1 9-9h56a9 9 0 0 1 9 9V42Z', '#ef476f'), line('M33 12v15M67 12v15', K, 5), [[29, 43, 57, 71].flatMap(x => [54, 66, 78].map(y => rr(x - 4, y - 3.5, 8, 7, 2))).join(''), '#cdd3e6'], [ci(57, 66, 7), '#ef476f']]],
    ['alarm', 'นาฬิกาปลุก', [line('M29 80l-6 9M71 80l6 9', K, 5), body('M15 38a15 15 0 0 1 24-17ZM85 38a15 15 0 0 0-24-17Z', '#ffd166'), body(ci(50, 55, 31), '#4cc9f0'), body(ci(50, 55, 22), '#fff', 2.2), line('M50 41v14l9 7', K, 4), [ci(50, 55, 3), '#ef476f']]],
    ['bell', 'กระดิ่ง', [body('M39 74a11 11 0 0 0 22 0Z', '#e09f1f'), body(ci(50, 14, 5), '#ffca3a'), body('M50 17c-17 0-25 13-25 28c0 14-5 20-10 28h70c-5-8-10-14-10-28c0-15-8-28-25-28Z', '#ffca3a'), line('M35 46c0-10 3-16 9-19', '#fff', 4)]],
    ['books', 'หนังสือ', [body(rr(12, 66, 74, 18, 4), '#3a86ff'), ['M24 71h58v8H24Z', '#fff'], body(rr(20, 47, 66, 18, 4), '#ff6b6b'), ['M24 52h52v8H24Z', '#fff'], body(rr(15, 28, 62, 18, 4), '#2ec4b6'), ['M27 33h46v8H27Z', '#fff'], body('M56 28v17l5-4 5 4V28Z', '#ffd166', 2)]],
    ['coffee', 'กาแฟ', [line('M34 32q-6-7 0-13M47 32q-6-7 0-13M60 32q-6-7 0-13', '#b08968', 3.4), line('M71 47h6q10 0 10 9.500t-10 9.500h-8', K, 4.500), body('M20 40h54v20q0 24-22 24h-10q-22 0-22-24Z', '#fff'), ['M22 42h50v7H22Z', '#8a5a3b'], [HEART(47, 64, .95), '#ff7d94']]],
    ['cake', 'เค้กวันเกิด', [body(rr(47, 26, 7, 20, 2), '#4cc9f0', 2.2), body('M50.500 9q8 9 0 15q-8-6 0-15Z', '#ffb703', 2), body(rr(17, 52, 67, 34, 6), '#ffb3c6'), body('M17 60v-7q0-10 10-10h47q10 0 10 10v7q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0q-5.600 9-11.200 0Z', '#fff'), [ci(30, 76, 2.6) + ci(50, 77, 2.6) + ci(70, 76, 2.6), '#ef476f']]],
    ['sleep', 'นอนได้แล้ว', [body('M56 13A38 38 0 1 0 88 64A33 33 0 0 1 56 13Z', '#ffd166'), line('M30 54q5 5 10 0M46 60q4 4 8 1', K, 2.8), line('M66 24h13l-13 14h13M84 44h8l-8 9h8', '#5a67d8', 3.6)]],
    ['target', 'เป้าหมาย', [body(ci(46, 55, 35), '#ef476f'), [ci(46, 55, 25), '#fff'], [ci(46, 55, 15), '#ef476f'], [ci(46, 55, 5.5), '#fff'], line('M46 55L78 23', K, 4), body('M72 18l1 10 10 1 9-10-9-1-1-9Z', '#ffd166', 2.4)]],
  ] },
  { id: 'science', name: 'วิทย์และคณิต', items: [
    ['flask', 'ขวดทดลอง', [['M42 13v24L18 77q-5 11 7 11h50q12 0 7-11L58 37V13Z', '#eef6ff'], ['M31 56L18 77q-5 11 7 11h50q12 0 7-11L69 56q-10 6-19 0t-19 0Z', '#5fdcd3'], [ci(40, 72, 4) + ci(56, 78, 3) + ci(60, 67, 2.4), '#ffffffb0'], line('M42 13v24L18 77q-5 11 7 11h50q12 0 7-11L58 37V13M37 13h26')]],
    ['atom', 'อะตอม', [[ring(50, 50, 40, 15, 0), N, '#3a86ff', 4], [ring(50, 50, 40, 15, 60), N, '#2ec4b6', 4], [ring(50, 50, 40, 15, 120), N, '#9d4edd', 4], body(ci(50, 50, 8), '#ef476f'), body(ci(90, 50, 4.5) + ci(30, 15.4, 4.5) + ci(30, 84.6, 4.5), '#ffd166', 2)]],
    ['magnet', 'แม่เหล็ก', [body('M16 32h22v24a12 12 0 0 0 24 0V32h22v24a34 34 0 0 1-68 0Z', '#ef476f'), body('M16 18h22v15H16ZM62 18h22v15H62Z', '#eef1f8'), line('M27 12V7M73 12V7M14 12l-4-4M86 12l4-4', '#ffb703', 3)]],
    ['bulb', 'ไอเดีย', [body('M50 9a29 29 0 0 0-18 52q6 5 7 13h22q1-8 7-13A29 29 0 0 0 50 9Z', '#ffe066'), line('M40 43l5 7 5-7 5 7 5-7M45 50v23M55 50v23', '#c77d0a', 2.6), body(rr(38, 74, 24, 8, 3), '#c3cadb'), body(rr(42, 83, 16, 7, 3), '#8e97b0'), line('M31 36q2-10 11-13', '#fff', 4)]],
    ['calculator', 'เครื่องคิดเลข', [body(rr(21, 8, 58, 84, 10), '#5a67d8'), body(rr(29, 17, 42, 17, 4), '#d8f3dc', 2.2), line('M62 21v9M56 21v9', K, 2.4), [[29, 44, 59].flatMap(x => [41, 57, 73].map(y => rr(x, y, 12, 11, 3))).join(''), '#fff'], [rr(59, 73, 12, 11, 3), '#ff9f1c']]],
    ['setsquare', 'ไม้ฉาก', [body('M13 87V17L87 87Z', '#8be8a0'), body('M30 72V53L50 72Z', '#fff', 2.4), line('M13 30h6M13 42h9M13 54h6M13 66h9M28 87v-6M41 87v-8M54 87v-6M67 87v-8', K, 2.2)]],
    ['planet', 'ดาวเคราะห์', [[ring(50, 50, 44, 13, -20), N, K, 9], [ring(50, 50, 44, 13, -20), N, '#ffd166', 5], body(ci(50, 50, 25), '#ff9ec4'), ['M28 41q20 8 44-2l2 7q-22 9-48 1Z', '#ffc4dc'], [ring(50, 50, 44, 13, -20, true), N, K, 9], [ring(50, 50, 44, 13, -20, true), N, '#ffd166', 5]]],
    ['pencil', 'ดินสอ', [body('M66 21l7-7q4-4 8 0l5 5q4 4 0 8l-7 7Z', '#ff8fa3'), body('M26 61L66 21L79 34L39 74Z', '#ffc93c'), line('M33 67L72 28', '#e09f1f', 3), body('M15 85L26 61L39 74Z', '#ffe8cc'), ['M15 85l4-9.500 5.500 5.500Z', K]]],
  ] },
  { id: 'mood', name: 'อารมณ์', items: [
    ['happy', 'ดีใจ', [FACE, line('M27 46q6-8 12 0M61 46q6-8 12 0', K, 3.6), blush(58), body('M31 57h38q-2 19-19 19t-19-19Z', '#fff')]],
    ['laugh', 'ขำ', [FACE, line('M27 38l11 6-11 6M73 38l-11 6 11 6', K, 3.6), body('M31 56h38q-2 22-19 22t-19-22Z', '#a4243b'), ['M39 73q11-10 22 0q-5 5-11 5t-11-5Z', '#ff8fa3'], body('M21 53q-9 9-3 13q8 1 3-13ZM79 53q9 9 3 13q-8 1-3-13Z', '#7ad3ff', 2)]],
    ['sad', 'เศร้า', [FACE, ...eyes(48, 35, 4.4), line('M27 38l10-4M73 38l-10-4', K, 3), line('M37 71q13-13 26 0', K, 3.4), body('M66 54q-8 11 0 15q8-4 0-15Z', '#7ad3ff', 2)]],
    ['sleepy', 'ง่วง', [FACE, line('M27 49q6 6 12 0M57 49q6 6 12 0', K, 3.4), blush(59), body(el(49, 67, 5.5, 6.5), '#a4243b', 2.2), line('M70 14h13L70 29h13', '#5a67d8', 4)]],
    ['angry', 'โกรธ', [body(ci(50, 50, 38), '#ff7b54'), ...eyes(51, 35, 4.2), line('M25 37l16 7M75 37l-16 7', K, 4.4), line('M35 71q15-11 30 0', K, 3.6), line('M73 14q4 6-2 9M84 20q-6 3-2 9', '#e5383b', 3.4)]],
    ['love', 'รักเลย', [FACE, body(HEART(33, 46, 1.05) + HEART(67, 46, 1.05), '#ef476f', 2.2), body('M33 61h34q-2 16-17 16t-17-16Z', '#fff')]],
    ['shocked', 'ตกใจ', [FACE, body(two(35, 45, 8), '#fff', 2.4), [two(35, 45, 3), K], line('M25 30q5-5 12-3M75 30q-5-5-12-3', K, 3), body(el(50, 69, 8, 10), '#a4243b')]],
    ['cool', 'เท่', [FACE, body('M17 39h66l-3 11q-2 9-13 9t-13-10l-1-3h-6l-1 3q-2 10-13 10t-13-9Z', K), line('M28 44l-4 8M66 44l-4 8', '#fff', 3), line('M38 70q14 9 25-3', K, 3.6)]],
  ] },
  { id: 'deco', name: 'ตกแต่ง', items: [
    ['heart', 'หัวใจ', [body('M50 88C16 64 7 47 12 32C17 15 39 12 50 31C61 12 83 15 88 32C93 47 84 64 50 88Z', '#ff5d8f'), line('M23 42q-1-14 11-17', '#fff', 4.6)]],
    ['sparkle', 'ประกาย', [body('M44 14Q48 50 82 56Q48 62 44 94Q40 62 8 56Q40 50 44 14Z', '#ffd60a'), body('M78 8Q80 22 93 25Q80 28 78 42Q76 28 63 25Q76 22 78 8Z', '#ffe978', 2.4)]],
    ['flower', 'ดอกไม้', [body(spin(6, 22).map(([x, y]) => ci(x, y, 14)).join(''), '#cdb4f6'), [ci(50, 50, 20), '#cdb4f6'], body(ci(50, 50, 12), '#ffd166'), ...[line('M45 49v1.500M55 49v1.500', K, 3), line('M46 54q4 3.500 8 0', K, 2)]]],
    ['cloud', 'เมฆ', [body('M28 77a18 18 0 0 1-3-36a25 25 0 0 1 47-7a21.500 21.500 0 0 1 3 43Z', '#cfe8ff'), ...eyes(56, 40, 3), [el(31, 63, 4.4, 2.8) + el(69, 63, 4.4, 2.8), '#ff9aa8'], smile(61)]],
    ['rainbow', 'สายรุ้ง', [...[['#ff6b6b', 38], ['#ffa94d', 31], ['#ffe066', 24], ['#69db7c', 17], ['#74c0fc', 10]].map(([c, r]) => [`M${50 - r} 70a${r} ${r} 0 0 1 ${2 * r} 0`, N, c, 7.4]), ['M11 80a8 8 0 0 1 0-16a10 10 0 0 1 19-1a8.500 8.500 0 0 1 1 17ZM69 80a8 8 0 0 1 0-16a10 10 0 0 1 19-1a8.500 8.500 0 0 1 1 17Z', '#fff', '#b9c6dd', 2]]],
    ['pin', 'หมุดปัก', [line('M50 56v36', K, 4), body('M36 12h28q3 0 3 4t-3 4h-1l2 18q12 5 12 18H23q0-13 12-18l2-18h-1q-3 0-3-4t3-4Z', '#ef476f'), line('M43 24l-1.500 15', '#fff', 4)]],
    ['tape-stripe', 'เทปลายทาง', [[zig(170, 44), '#ffadc4cc'], ['M24 4h14L24 40H10ZM52 4h14L52 40H38ZM80 4h14L80 40H66ZM108 4h14l-14 36H94ZM136 4h14l-14 36h-14Z', '#ffffff80']], { w: 170, h: 44, edge: false }],
    ['tape-dot', 'เทปลายจุด', [[zig(170, 44), '#9bd3ffcc'], [[20, 46, 72, 98, 124, 150].map((x, i) => ci(x, i % 2 ? 14 : 30, 4.6)).join(''), '#ffffffb0']], { w: 170, h: 44, edge: false }],
  ] },
  { id: 'marks', name: 'ลูกศรและกรอบ', items: [
    ['curve', 'ลูกศรโค้ง', [line('M10 76C22 28 58 18 88 38M70 24l19 14-15 18', '#e0312f', 5)], { edge: false }],
    ['loop', 'ลูกศรวน', [line('M8 62C34 76 66 60 60 38C54 20 34 32 44 50C54 68 78 62 92 44M76 42l16 1 1 17', '#2447f9', 5)], { edge: false }],
    ['circle', 'วงเน้น', [line('M30 14C62 2 140 4 142 32C144 62 40 68 14 48C-6 28 34 6 96 9', '#e0312f', 4.4)], { w: 150, h: 64, edge: false }],
    ['underline', 'ขีดเส้นใต้', [line('M6 12Q80 2 164 9Q90 11 30 24Q90 17 142 22', '#f08a00', 5)], { w: 170, h: 30, edge: false }],
    ['shout', 'เส้นเน้น', [line(spin(8, 24).map(([x, y], i) => { const [a, b] = spin(8, i % 2 ? 36 : 44)[i]; return `M${x} ${y}L${a} ${b}`; }).join(''), '#f08a00', 6)], { edge: false }],
    ['brace', 'ปีกกา', [line('M34 6Q18 6 18 24V58Q18 74 6 75Q18 76 18 92V126Q18 144 34 144', '#2447f9', 5)], { w: 40, h: 150, edge: false }],
    ['frame', 'กรอบมน', [line(rr(5, 5, 190, 110, 18), '#0c8a5b', 4), line(rr(12, 12, 176, 96, 12), '#0c8a5b', 1.8)], { w: 200, h: 120, edge: false }],
    ['ribbon', 'ริบบิ้นหัวเรื่อง', [['M6 20H40V58H6L18 39ZM194 20H160V58H194L182 39Z', '#c9184a'], ['M30 10H170V48H30Z', '#ff4d6d'], ['M30 48L40 58V48ZM170 48L160 58V48Z', '#800f2f']], { w: 200, h: 66, edge: false }],
  ] },
].map(p => ({ ...p, items: p.items.map(([id, name, layers, o]) => ({ id: `stk:${p.id}/${id}`, name, layers, w: 100, h: 100, ...o })) }));

const ALL = new Map(PACKS.flatMap(p => p.items.map(s => [s.id, s]))), ways = new Map(), way = d => { let p = ways.get(d); if (!p) ways.set(d, p = new Path2D(d)); return p; };
export const isSticker = src => typeof src === 'string' && src.startsWith('stk:'), get = id => ALL.get(id);
export const FONT = 'Mali, "Noto Sans Thai", cursive';
// Draws a sticker into the box 0 0 w h.
export function paint(c, id, w, h) {
  const s = ALL.get(id); c.save(); if (!s) { c.fillStyle = 'rgba(128,128,128,.18)'; c.fillRect(0, 0, w, h); return c.restore(); } // from a later version of the app
  c.scale(w / s.w, h / s.h); c.lineJoin = c.lineCap = 'round';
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
