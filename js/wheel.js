// A colour wheel: a ring of hues, and in it a disc of the shades of the chosen hue, light on the left and full on the right, dark below.
import { h } from './ui.js';

export function hsv(c) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  return [d ? 60 * (v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, v ? d / v : 0, v];
}
const rgb = (H, s, v) => [5, 3, 1].map(n => { const k = (n + H / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); });
export const hex = (...a) => '#' + rgb(...a).map(x => x.toString(16).padStart(2, '0')).join('');
// The square of saturation and brightness, -1 to 1 each way, laid on a disc and back.
const toDisc = (x, y) => [x * Math.sqrt(1 - y * y / 2), y * Math.sqrt(1 - x * x / 2)];
const toSquare = (u, v) => { const k = 2 * Math.SQRT2, f = (a, b) => (Math.sqrt(Math.max(0, 2 + a * a - b * b + k * a)) - Math.sqrt(Math.max(0, 2 + a * a - b * b - k * a))) / 2; return [f(u, v), f(v, u)].map(n => Math.max(-1, Math.min(1, n))); };
const N = 128, MAP = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1; const r = Math.hypot(u, v); if (r > 1) { u /= r; v /= r; } const [x, y] = toSquare(u, v); MAP.push((x + 1) / 2, (1 - y) / 2); }

// move(colour) is called while the finger moves, done(colour) when it is lifted. set(colour) shows another one.
export function wheel(value, { move, done }) {
  let [H, s, v] = hsv(value); const cv = h('canvas', { width: N, height: N }), g = cv.getContext('2d'), px = g.createImageData(N, N), knobs = [h('i', { class: 'knob' }), h('i', { class: 'knob' })];
  const part = (name, label, ...kids) => h('div', { class: name, role: 'slider', tabindex: 0, 'aria-label': label }, kids), disc = part('disc', 'ความอ่อนเข้ม', cv, knobs[1]), ring = part('ring', 'สี', knobs[0]), el = h('div', { class: 'wheel' }, ring, disc); let shown;
  const now = () => hex(H, s, v);
  function draw() {
    if (shown !== H) { shown = H; const [r, gr, b] = rgb(H, 1, 1); for (let i = 0; i < N * N; i++) { const S = MAP[2 * i], V = MAP[2 * i + 1]; px.data[4 * i] = (255 + (r - 255) * S) * V; px.data[4 * i + 1] = (255 + (gr - 255) * S) * V; px.data[4 * i + 2] = (255 + (b - 255) * S) * V; px.data[4 * i + 3] = 255; } g.putImageData(px, 0, 0); }
    const a = H * Math.PI / 180, [u, w] = toDisc(s * 2 - 1, 1 - v * 2), put = (k, x, y, c) => { k.style.left = 50 + 50 * x + '%'; k.style.top = 50 + 50 * y + '%'; k.style.background = c; };
    put(knobs[0], Math.cos(a) * .84, Math.sin(a) * .84, hex(H, 1, 1)); put(knobs[1], u * .93, w * .93, now()); ring.setAttribute('aria-valuenow', Math.round(H)); ring.setAttribute('aria-valuemin', 0); ring.setAttribute('aria-valuemax', 360); disc.setAttribute('aria-valuenow', Math.round(v * 100)); disc.setAttribute('aria-valuetext', now());
  }
  const drag = (el, f) => {
    let on = false; const at = e => { const r = el.getBoundingClientRect(); f((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); draw(); move?.(now()); };
    el.onpointerdown = e => { if (e.button > 0) return; e.preventDefault(); on = true; el.setPointerCapture(e.pointerId); at(e); }; el.onpointermove = e => on && at(e); el.onpointerup = el.onpointercancel = () => { if (on) { on = false; done(now()); } };
  };
  drag(ring, (x, y) => { H = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; if (s < .04 || v < .04) { s = Math.max(s, .8); v = Math.max(v, .8); } }); // from black, white or grey a hue alone would show nothing
  drag(disc, (x, y) => { const k = Math.max(.93, Math.hypot(x, y)), [a, b] = toSquare(x / k, y / k); s = (a + 1) / 2; v = (1 - b) / 2; });
  const step = (el, f) => { el.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); f(...d); draw(); done(now()); }; }, unit = n => Math.max(0, Math.min(1, n));
  step(ring, (x, y) => { H = (H + (x || -y) * 4 + 360) % 360; }); step(disc, (x, y) => { s = unit(s + x * .04); v = unit(v + y * .04); });
  draw(); return { el, set: c => { if (c.slice(0, 7) === now()) return; const [a, b, d] = hsv(c); if (b && d) H = a; s = b; v = d; draw(); } };
}
