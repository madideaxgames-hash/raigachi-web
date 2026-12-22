// A fir, grown here for the winter, and the pictures of the cold seasons: a bare twig (it stands where a leaf has fallen) and a branch with needles.
// Whorls of branches one above another, each branch a drooping roof of two strips and a strip that hangs under it; inside a dark cone that closes the tree.
import * as T from '../vendor/three.module.js';
const { sin, cos, abs, PI, max, min, hypot, floor, round, pow, sqrt, exp } = Math, mix = (a, b, t) => a + (b - a) * t, sat = x => min(max(x, 0), 1);
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const TWIG = 17, NEEDLE = 18, FIR = { height: 10, crown: [0, 5.2, 0, 2.35, 4.8, 2.35] };          // layers after those of trees.webp; metres

// lod 0 near .. 3 far; the layout of the packed trees
export function firGeo(lod) {
  const R = random(71), H = FIR.height, pos = [], nor = [], uv = [], aux = [], idx = [], [rows, segs] = [[23, 3], [17, 2], [12, 1], [9, 1]][lod], wide = [.56, .72, .98, 1.20][lod];
  const V = (p, n, layer, u, v, ao, id, z) => { const l = hypot(...n) || 1; pos.push(...p); nor.push(round(n[0] / l * 127), round(n[1] / l * 127), round(n[2] / l * 127), layer); uv.push(u, v); aux.push(round(sat(ao) * 255), round(id * 255), z, 0); return pos.length / 3 - 1; };
  const reach = h => 2.62 * pow(1 - h, .80) * (h < .06 ? .84 : 1) + .12, lobe = (a, h) => 1 + .10 * sin(a * 2 + 1.1 + h * 4) + .07 * sin(a * 3 - 2 - h * 9), foot = .55;
  { const m = [9, 6, 4, 3][lod], g = [0, .12, 1].map(k => Array.from({ length: m + 1 }, (_, i) => { const a = i / m * 2 * PI, r = mix(.17, .02, k) + .07 * exp(-k * 14); return V([cos(a) * r, k * H * .985, sin(a) * r], [cos(a), .05, sin(a)], 6, i / m, k * H / 1.5, mix(.75, .35, sat(k * 8)), 0, 0); })); for (let j = 0; j < 2; j++) for (let i = 0; i < m; i++) idx.push(g[j][i], g[j + 1][i], g[j][i + 1], g[j][i + 1], g[j + 1][i], g[j + 1][i + 1]); }
  { const m = [9, 7, 6, 5][lod], K = [.30, .38, .46, .54][lod], g = [0, .5, 1].map(k => Array.from({ length: m + 1 }, (_, i) => { const a = i / m * 2 * PI, h = k * .97, r = k === 1 ? .01 : reach(h) * K; return V([cos(a) * r, foot + .30 + h * (H - foot - .3), sin(a) * r], [cos(a), .55, sin(a)], NEEDLE, .30 + .4 * abs(i % 2), .25 + .5 * k, .60, .5, 200); })); for (let j = 0; j < 2; j++) for (let i = 0; i < m; i++) idx.push(g[j][i], g[j + 1][i], g[j][i + 1], g[j][i + 1], g[j + 1][i], g[j + 1][i + 1]); }
  for (let q = 0; q < rows; q++) {
    const h = pow((q + .15) / rows, 1.12), L = reach(h), n = max(round([11, 9, 7, 6][lod] * mix(1, .62, h)), 4), y0 = foot + h * (H - foot) * .985;
    for (let i = 0; i < n; i++) {
      const az = (i + (R() - .5) * .55) / n * 2 * PI + q * 2.4, l = L * lobe(az, h) * mix(.72, 1.12, R()), up = mix(-.12, .42, pow(h, 1.7)) + (R() - .5) * .22, sag = mix(.56, .30, h) * mix(.75, 1.3, R()), W = max(wide * l * .70, .24), id = R(), y = y0 + (R() - .5) * .40, d = [cos(az), sin(az)], s = [-d[1], d[0]], mid = [], lr = [[], []], low = [], hang = lod < 3;
      for (let j = 0; j <= segs; j++) { const u = j / segs, r = u * l, yy = y + r * up - sag * r * (u < .75 ? u : mix(u, .62, (u - .75) * 2)), w = W * (u < .02 ? .55 : sqrt(max(1 - pow(u, 3.2) * .86, 0))), nn = [d[0] * .42, .9, d[1] * .42], ao = mix(.58, 1, pow(u, .7)) * mix(.86, 1, h);
        const P = (e, drop) => [d[0] * r + s[0] * e * w, yy - drop * w, d[1] * r + s[1] * e * w]; mid.push(V(P(0, 0), nn, NEEDLE, .5, u, ao, id, 255)); if (hang) { const q = P(0, 1.05), f = [s[0] * .8 + d[0] * .3, .10, s[1] * .8 + d[1] * .3], t = P(0, .02); low.push([V(t, f, NEEDLE, .5, u, ao * .85, id, 255), V(q, f, NEEDLE, 1, u, ao * .62, id, 255)]); } [-1, 1].forEach((e, k) => lr[k].push(V(P(e, .62), [nn[0] + s[0] * e * .55, nn[1] - .12, nn[2] + s[1] * e * .55], NEEDLE, .5 + e * .5, u, ao * .92, id, 255))); }
      for (let j = 0; j < segs; j++) { idx.push(mid[j], lr[1][j], mid[j + 1], lr[1][j], lr[1][j + 1], mid[j + 1]); idx.push(mid[j], mid[j + 1], lr[0][j], lr[0][j], mid[j + 1], lr[0][j + 1]); if (hang) { const [a, b] = low[j], [c, e] = low[j + 1]; idx.push(a, b, c, b, e, c); } } } }
  { const t = V([0, H * 1.03, 0], [0, 1, 0], NEEDLE, .5, .98, 1, .5, 255); for (let i = 0; i < 3; i++) { const a = i * 2.094, b = a + 1.2; idx.push(t, V([cos(a) * .16, H * .93, sin(a) * .16], [cos(a), .6, sin(a)], NEEDLE, .25, .35, .9, .5, 255), V([cos(b) * .16, H * .93, sin(b) * .16], [cos(b), .6, sin(b)], NEEDLE, .75, .35, .9, .5, 255)); } }      // the tip
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(nor), 4)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aA', new T.BufferAttribute(new Uint8Array(aux), 4, true)); g.setIndex(idx); return g;
}

// data: RGBA of all the layers, w: side of one
export function coldPaint(data, w) {
  const enc = x => round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * pow(x, 1 / 2.4) - .055)), css = c => `rgb(${c.map(x => enc(sat(x))).join()})`, K = w / 512, canvas = c => { const g = new OffscreenCanvas(w, w).getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; if (c) { g.fillStyle = css(c); g.fillRect(0, 0, w, w); } return g; };
  const store = (layer, col, hole) => { const a = col.getImageData(0, 0, w, w).data, h = hole.getImageData(0, 0, w, w).data, o = w * w * 4 * layer; for (let i = 0; i < a.length; i += 4) { data[o + i] = a[i]; data[o + i + 1] = a[i + 1]; data[o + i + 2] = a[i + 2]; data[o + i + 3] = h[i + 3]; } };
  const line = (gs, x, y, X, Y, wd, c) => gs.forEach((g, i) => { g.strokeStyle = i ? '#fff' : css(c); g.lineWidth = wd * K; g.beginPath(); g.moveTo(x * K, y * K); g.lineTo(X * K, Y * K); g.stroke(); });
  // a bare twig: from the lower edge up, it forks three times
  { const R = random(23), col = canvas([.165, .132, .104]), hole = canvas(), gs = [col, hole]; let ends = [];
    const grow = (x, y, a, l, wd, d) => { const n = 5; for (let i = 0; i < n; i++) { const X = x + sin(a) * l / n, Y = y - cos(a) * l / n, k = .75 + .5 * R(); line(gs, x, y, X, Y, wd * (1 - .45 * i / n), [.175 * k, .140 * k, .110 * k]); x = X; y = Y; a += (R() - .5) * .34; if (d > 0 && (i > 0 || d < 3)) { const e = (i & 1 ? 1 : -1) * (R() < .85 ? 1 : -1); grow(x, y, a + e * mix(.45, .95, R()), l * mix(.42, .62, R()) * (1 - .3 * i / n), wd * .60, d - 1); } } if (d > 0) grow(x, y, a, l * .45, wd * .55, d - 1); };
    grow(256, 520, .04, 330, 8.5, 3); grow(170, 500, -.35, 210, 5, 2); grow(340, 500, .42, 220, 5, 2); store(TWIG, col, hole); }
  // a branch of a fir from above: side twigs with needles, shorter towards the tip (v = 1 is the tip, as on the strips)
  { const R = random(41), col = canvas([.040, .076, .036]), hole = canvas(), gs = [col, hole], c0 = [.022, .050, .024], c1 = [.095, .160, .062], bark = [.075, .050, .032];
    const needles = (x, y, a, l, size) => { const n = round(l / 3.1); for (let i = 0; i < n; i++) { const t = i / n, X = x + cos(a) * l * t, Y = y + sin(a) * l * t; for (const e of [-1, 1]) { const b = a + e * mix(1.15, .55, t) + (R() - .5) * .35, s = size * mix(.75, 1.15, R()) * (1 - .35 * t), k = R(), c = c0.map((v, j) => mix(v, c1[j], k * k * .7 + .5 * t)); line(gs, X, Y, X + cos(b) * s, Y + sin(b) * s, 2.2, c); } } };
    const twig = (x, y, a, l) => { line(gs, x, y, x + cos(a) * l, y + sin(a) * l, 3, bark); needles(x, y, a, l, 19); };
    for (let i = 0; i < 14; i++) { const t = (i + .3) / 14, y = t * 470 + 4, l = 236 * pow(1 - t, .62) * mix(.70, 1.06, R()) * min(1, .55 + t * 5); for (const e of [-1, 1]) { const a = PI / 2 - e * mix(1.18, .62, t) + (R() - .5) * .14, x = 256; twig(x, y, a, l); for (const f of [.42, .70]) if (l > 90) { const X = x + cos(a) * l * f, Y = y + sin(a) * l * f; twig(X, Y, a + (R() < .5 ? -1 : 1) * .62, l * (1 - f) * .75); } } }
    twig(256, 0, PI / 2, 500); line(gs, 256, 0, 256, 330, 7, bark); needles(256, 120, PI / 2, 380, 26); store(NEEDLE, col, hole); }
}
