// Ways of drawing a sticker. Each takes the canvas c, already scaled to the sticker's own units, the sticker s, way(path) and k, how many pixels of the canvas one unit is (shadows are measured in pixels).
// Nothing here uses canvas filters, which Safari on the iPad does not have, and nothing rubs out: the sticker may be drawn straight on a page.
const INK = '#3a3150', T = Math.PI * 2;
const mix = (hex, to, n) => { const v = i => parseInt(hex.slice(i, i + 2), 16), w = i => parseInt(to.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(v(i) + (w(i) - v(i)) * n).toString(16).padStart(2, '0')).join(''); };
const dark = (c, n = .3) => c.length === 7 ? mix(c, '#1c1430', n) : c, light = (c, n = .4) => c.length === 7 ? mix(c, '#ffffff', n) : c;
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, kept = {}, once = (key, f) => kept[key] ||= f(); // the same dots each time, so a sticker looks the same wherever it is drawn
const hatch = () => once('hatch', () => { seed = 7; const p = new Path2D(); for (let i = -100; i < 170; i += 3.3) { const a = rnd() * 2, b = rnd() * 2; p.moveTo(i + a, 104); p.quadraticCurveTo(i + 52 + b, 50, i + 104 - a, -4); } return p; });
const dots = () => once('dots', () => { const p = new Path2D(); for (let y = 0, r = 0; y < 104; y += 4.6, r++) for (let x = r % 2 ? 2.300 : 0; x < 156; x += 4.6) { const n = Math.max(0, Math.min(1.9, (x * .5 + y - 45) / 40)); if (n > .3) { p.moveTo(x + n, y); p.arc(x, y, n, 0, T); } } return p; });
const holes = n => once('holes' + n, () => { seed = 11; const p = new Path2D(); p.rect(-10, -10, 180, 130); for (let i = 0; i < n; i++) { const x = rnd() * 150, y = rnd() * 100, r = .3 + rnd() * .9; p.moveTo(x + r, y); p.arc(x, y, r, 0, T); } return p; });
const box = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const stroke = (c, p, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(p); }, within = (c, p, f) => { c.save(); c.clip(p); f(); c.restore(); }, fill = (c, p, col) => { c.fillStyle = col; c.fill(p); };
const rainbow = (c, s) => { const g = c.createLinearGradient(0, 0, s.w, s.h); [['#ffc4e1', 0], ['#d9c8ff', .22], ['#b5e3ff', .42], ['#bff7dc', .6], ['#fff3b8', .78], ['#ffc8d8', 1]].forEach(([v, a]) => g.addColorStop(a, v)); return g; };
const each = (c, s, way, f, l) => s.layers.forEach(y => { const [d, a, b, w] = y.l || y; if (y.dash) c.setLineDash([4.5, 5]); const p = way(d); if (a) f(c, p, a, y); if (b) l(c, p, b, w); c.setLineDash([]); });
const soft = (c, k, blur, col, x = 0, y = 0) => { c.shadowBlur = blur * k; c.shadowColor = col; c.shadowOffsetX = x * k; c.shadowOffsetY = y * k; }, off = c => { c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetX = c.shadowOffsetY = 0; };
const words = (c, s, font, col = s.say[4], dx = 0, dy = 0) => { const [t, x, y, size] = s.say; c.font = `700 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x + dx, y + dy); };

export const RIM = { water: 1, crayon: 1, flat: 1, gloss: 1, stitch: 4, paper: 0, retro: 2, holo: 1, pixel: 0 }; // which ways have the white rim of something cut out, and how much wider than the drawing
export const WAYS = {
  // No outlines, the right half a little in the shade
  flat(c, s, way) { each(c, s, way, (c, p, a) => { fill(c, p, a); within(c, p, () => { c.fillStyle = 'rgba(30,20,60,.09)'; c.fillRect(s.w / 2, 0, s.w, s.h); }); }, stroke); },
  water(c, s, way) {
    each(c, s, way, (c, p, a) => { c.globalAlpha = .42; fill(c, p, light(a, .1)); within(c, p, () => { seed = 5; for (let i = 0; i < 9; i++) { const x = rnd() * s.w, y = rnd() * s.h, r = 14 + rnd() * 20, g = c.createRadialGradient(x, y, 0, x, y, r), v = i % 3 ? a : light(a, .75); g.addColorStop(0, v); g.addColorStop(.75, v + '99'); g.addColorStop(1, v + '00'); c.globalAlpha = i % 3 ? .5 : .55; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } c.globalAlpha = .3; stroke(c, p, dark(a, .25), 6); c.globalAlpha = .45; stroke(c, p, dark(a, .3), 2.4); }); c.globalAlpha = 1; }, (c, p, b, w) => { c.globalAlpha = .75; stroke(c, p, b, w); c.globalAlpha = 1; });
  },
  crayon(c, s, way) {
    const twice = (p, col, w) => { c.globalAlpha = .8; stroke(c, p, col, w); c.save(); c.translate(s.w / 2, s.h / 2); c.rotate(.018); c.translate(-s.w / 2 + .5, -s.h / 2 - .4); c.globalAlpha = .45; stroke(c, p, col, w * .8); c.restore(); c.globalAlpha = 1; };
    each(c, s, way, (c, p, a) => { fill(c, p, light(a, .5)); within(c, p, () => { c.globalAlpha = .8; stroke(c, hatch(), a, 2.1); c.globalAlpha = 1; }); twice(p, dark(a, .28), 1.9); }, (c, p, b, w) => twice(p, b, w));
  },
  doodle(c, s, way) { each(c, s, way, (c, p, a, y) => { c.save(); if ((y.l || y)[2]) c.translate(1.6, 1.4); c.fillStyle = a; c.fill(p); c.restore(); }, (c, p, b, w) => { stroke(c, p, b, w * .82); c.save(); c.translate(s.w / 2, s.h / 2); c.rotate(-.014); c.translate(-s.w / 2 + .3, -s.h / 2 + .5); c.globalAlpha = .55; stroke(c, p, b, w * .5); c.restore(); }); },
  pixel(c, s, way) { each(c, s, way, fill, stroke); },
  gloss(c, s, way, k, font) {
    if (s.big) { const [t, x, y, size, col] = s.say; each(c, s, way, fill, stroke); words(c, s, font, dark(col, .25), 0, 2); const g = c.createLinearGradient(0, 14, 0, 84); g.addColorStop(0, light(col, .45)); g.addColorStop(.45, col); g.addColorStop(1, dark(col, .16)); c.lineWidth = 5; c.strokeStyle = g; c.font = `700 ${size}px ${font}`; c.strokeText(t, x, y); words(c, s, font, g); c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,255,255,.75)'; c.save(); c.beginPath(); c.rect(0, 0, 100, 36); c.clip(); c.strokeText(t, x - 1.2, y + 1.5); c.restore(); return; }
    each(c, s, way, (c, p, a) => { fill(c, p, a); within(c, p, () => { const g = c.createLinearGradient(0, s.h * .08, 0, s.h * .94); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.42, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(40,10,70,0)'); g.addColorStop(1, 'rgba(40,10,70,.3)'); c.fillStyle = g; c.fillRect(0, 0, s.w, s.h); c.translate(1.5, 2); stroke(c, p, 'rgba(255,255,255,.55)', 2.2); c.translate(-3, -4); stroke(c, p, dark(a, .35) + '66', 2.4); }); }, stroke);
  },
  // Felt sewn on: a border all round with stitches on it
  stitch(c, s, way, k, font) { each(c, s, way, (c, p, a) => { stroke(c, p, dark(a, .22), 5.4); fill(c, p, a); c.lineCap = 'butt'; c.setLineDash([4, 2.6]); stroke(c, p, light(a, .72), 1.7); c.setLineDash([]); c.lineCap = 'round'; }, (c, p, b, w) => { stroke(c, p, dark(b, .2), w); c.setLineDash([3.4, 3.8]); stroke(c, p, light(b, .7), w * .36); c.setLineDash([]); }); if (s.say) words(c, s, font); },
  // Sheets of paper on top of one another
  paper(c, s, way, k) { each(c, s, way, (c, p, a) => { soft(c, k, 3, 'rgba(35,25,60,.42)', .5, 1.5); fill(c, p, a); off(c); within(c, p, () => { c.save(); c.translate(.9, 1); stroke(c, p, light(a, .5), 1.2); c.restore(); }); }, (c, p, b, w) => { soft(c, k, 3, 'rgba(35,25,60,.42)', .5, 1.5); stroke(c, p, b, w); off(c); }); },
  neon(c, s, way, k, font) {
    box(c, 2, 2, s.w - 4, s.h - 4, 13); c.fillStyle = '#17132e'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#3a3266'; c.stroke();
    const glow = (col, f) => { soft(c, k, 7, col); f(col); soft(c, k, 3, col); f(col); off(c); }; each(c, s, way, fill, (c, p, b, w) => { glow(b, col => stroke(c, p, col, w)); stroke(c, p, 'rgba(255,255,255,.85)', w * .38); });
    if (s.say) { glow(s.say[4], col => words(c, s, font, col)); words(c, s, font, light(s.say[4], .78)); }
  },
  // Ink that did not take everywhere
  stamp(c, s, way, k, font) { c.translate(s.w / 2, s.h / 2); c.rotate(-.05); c.scale(.95, .95); c.translate(-s.w / 2, -s.h / 2); c.clip(holes(420), 'evenodd'); c.globalAlpha = .88; each(c, s, way, fill, stroke); if (s.say) words(c, s, font); },
  chalk(c, s, way, k, font) { box(c, 2, 2, s.w - 4, s.h - 4, 6); c.fillStyle = '#b5834f'; c.fill(); box(c, 6, 6, s.w - 12, s.h - 12, 3); c.fillStyle = '#2d5a4c'; c.fill(); c.save(); c.clip(holes(700), 'evenodd'); c.globalAlpha = .92; each(c, s, way, fill, stroke); if (s.say) words(c, s, font); c.restore(); },
  // A postage stamp round a small picture
  postage(c, s, way) {
    const p = once('perf', () => { const p = new Path2D(), n = 11, q = 92 / n; p.moveTo(4, 4); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { let X = x > 0 ? 4 : x < 0 ? 96 : y > 0 ? 96 : 4, Y = y > 0 ? 4 : y < 0 ? 96 : x > 0 ? 4 : 96; for (let i = 0; i < n; i++) { const A = X + x * q, B = Y + y * q; p.lineTo(X + x * q * .25, Y + y * q * .25); p.quadraticCurveTo(X + x * q / 2 - y * 3.4, Y + y * q / 2 + x * 3.4, X + x * q * .75, Y + y * q * .75); p.lineTo(A, B); X = A; Y = B; } } p.closePath(); return p; });
    fill(c, p, '#fffdf6'); stroke(c, p, '#b9bfce', .9); c.save(); c.translate(13, 13); c.scale(.74, .74); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); each(c, s, way, (c, p, a) => { c.fillStyle = a; c.fill(p); }, stroke); c.restore();
  },
  // Pop art: a black shadow, dots of print, thick lines
  retro(c, s, way, k, font) { each(c, s, way, (c, p, a, y) => { if (y === s.layers[0]) { c.save(); c.translate(2.6, 2.6); fill(c, p, INK); stroke(c, p, INK, 3); c.restore(); } fill(c, p, a); within(c, p, () => { c.fillStyle = a === '#fff' ? '#c9d6ff' : dark(a, .24); c.fill(dots()); }); stroke(c, p, INK, 3); }, stroke); if (s.say) { c.lineWidth = 5; c.strokeStyle = s.say[4] === '#fff' ? INK : '#fff'; const [t, x, y, size] = s.say; c.font = `700 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(t, x, y); words(c, s, font); } },
  holo(c, s, way, k, font) { each(c, s, way, (c, p, a) => { fill(c, p, a === '#fff' ? rainbow(c, s) : a); if (a !== '#fff') return; within(c, p, () => { c.globalAlpha = .55; c.fillStyle = '#fff'; for (const x of [.16, .3, .72]) { c.beginPath(); const w = s.w * (x === .3 ? .03 : .08); c.moveTo(s.w * x + 14, 0); c.lineTo(s.w * x + 14 + w, 0); c.lineTo(s.w * x - 14 + w, s.h); c.lineTo(s.w * x - 14, s.h); c.fill(); } c.globalAlpha = 1; }); stroke(c, p, '#a98fe0', 1.6); }, stroke); if (s.say) words(c, s, font); },
};
