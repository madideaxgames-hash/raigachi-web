// Low planting, grown here: clipped balls, loose bushes, flowering bushes and plants of long arching leaves. All of them wear the pictures
// painted below and the shader of the trees. Close by: a dark dome under many sprigs; further: fewer, larger sprigs; far away the dome alone.
import * as T from '../vendor/three.module.js';
const { sin, cos, PI, max, min, hypot, floor, round, pow, sqrt } = Math, mix = (a, b, t) => a + (b - a) * t, sat = x => min(max(x, 0), 1);
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const GREEN = 3, BLOOM = 15, STRAP = 16;                            // layers of trees.webp that only the replaced palms used

// lobes: x, y, z of the middle, half width, half height (metres); bloom: share of the sprigs with flowers, which of the two; out: how far the sprigs stand out
const ROUND = [[0, .40, 0, .50, .42]], LOOSE = [[0, .46, 0, .46, .46], [.40, .32, .12, .34, .33], [-.30, .34, .28, .36, .35], [-.12, .30, -.40, .33, .31]];
export const SHRUBS = {
  round: { seed: 3, lobes: ROUND, bloom: 0, out: .04, lean: .45, size: .25 },
  loose: { seed: 8, lobes: LOOSE, bloom: 0, out: .10, lean: .85, size: .32 },
  pink: { seed: 15, lobes: LOOSE, bloom: .55, which: 0, out: .10, lean: .8, size: .30 },
  orange: { seed: 21, lobes: ROUND, bloom: .42, which: 1, out: .05, lean: .5, size: .25 },
  strap: { seed: 34, leaves: 26, len: .95 } };

export function shrubGeo(kind, lod, lite) {
  const o = SHRUBS[kind], R = random(o.seed), pos = [], nor = [], uv = [], aux = [], idx = [];
  const V = (p, n, layer, u, v, ao, id, whole) => { const l = hypot(...n) || 1; pos.push(...p); nor.push(round(n[0] / l * 127), round(n[1] / l * 127), round(n[2] / l * 127), layer); uv.push(u, v); aux.push(round(sat(ao) * 255), round(id * 255), whole ? 200 : 255, 0); return pos.length / 3 - 1; };
  if (o.leaves) {
    const n = [lite ? 20 : o.leaves, 14, 8][lod], k = [lite ? 3 : 4, 2, 1][lod], wide = [1, 1.3, 2.2][lod];
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n, az = i * 2.39996 + (R() - .5) * .5, len = o.len * mix(.78, 1.05, R()) * mix(.85, 1, a), up = mix(1.42, .72, a) + (R() - .5) * .16, bend = mix(.7, 1.75, a) * mix(.8, 1.2, R()), W = .052 * wide * mix(.8, 1.15, R()), id = R(), half = R() < .5 ? 0 : .5, rows = [];
      let p = [cos(az) * .05, 0, sin(az) * .05]; const side = [-sin(az), 0, cos(az)];
      for (let j = 0; j <= k; j++) { const s = j / k, th = up - bend * s * s, t = [cos(az) * cos(th), sin(th), sin(az) * cos(th)], q = [-cos(az) * sin(th), cos(th), -sin(az) * sin(th)], w = W * (s < .35 ? mix(.6, 1, s / .35) : sqrt(max(1 - pow((s - .35) / .66, 2.2), 0))), ao = mix(.42, 1, sat(s * 1.7)), nn = [q[0] * .7, q[1] * .7 + .45, q[2] * .7];
        rows.push(j === k ? [V(p, nn, STRAP, half + .25, .99, ao, id)] : [-1, 1].map(h => V(p.map((x, c) => x + side[c] * h * w), nn, STRAP, half + .25 + h * .22, s, ao, id))); p = p.map((x, c) => x + t[c] * len / k); }
      for (let j = 0; j < k; j++) { const [a0, b0] = rows[j], [a1, b1] = rows[j + 1]; idx.push(a0, a1, b0); if (b1 !== undefined) idx.push(b0, a1, b1); } }
  } else {
    const L = o.lobes, inside = (p, m) => L.some((l, i) => i !== m && hypot((p[0] - l[0]) / l[3], (p[1] - l[1]) / l[4], (p[2] - l[2]) / l[3]) < .86), shade = (y, n) => mix(.38, 1, sat(y / .62)) * mix(.80, 1, sat(n * .5 + .5));
    // the dome: closes the bush, so few sprigs are enough
    const flat = lod === 2, m = [lite ? 8 : 12, 8, 7][lod], k = [lite ? 4 : 6, 4, 3][lod], K = flat ? 1.08 : .84;
    for (const l of L) { const g = []; for (let j = 0; j <= k; j++) { const f = mix(-.42, PI / 2, j / k), row = []; for (let i = 0; i <= m; i++) { const a = i / m * 2 * PI, n = [cos(a) * cos(f), sin(f), sin(a) * cos(f)], p = [l[0] + n[0] * l[3] * K, max(l[1] + n[1] * l[4] * K, -.02), l[2] + n[2] * l[3] * K];
          row.push(V(p, [n[0] + (R() - .5) * .5 * flat, n[1] + .25 + (R() - .5) * .5 * flat, n[2] + (R() - .5) * .5 * flat], flat && o.bloom ? BLOOM : GREEN, i / m * 2, flat && o.bloom ? .51 + o.which * .25 + .22 * j / k : .53 + .44 * j / k, shade(p[1], n[1]) * (flat ? mix(.45, .95, R()) : .55), flat ? .15 + .55 * R() : .45, true)); } g.push(row); }
      for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) idx.push(g[j][i], g[j + 1][i], g[j][i + 1], g[j][i + 1], g[j + 1][i], g[j + 1][i + 1]); }
    // sprigs
    if (!flat) { const N = [lite ? 105 : 190, 34][lod], big = [lite ? 1.18 : 1, 1.75][lod], area = L.reduce((s, l) => s + l[3] * l[3], 0);
      L.forEach((l, q) => { const n = round(N * (L.length > 1 ? 1.35 : 1) * l[3] * l[3] / area); for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.45, r = sqrt(max(1 - y * y, 0)), a = i * 2.39996 + R() * .4, d = [cos(a) * r, y, sin(a) * r], e = 1 + o.out * (R() - .35) * 2, p = [l[0] + d[0] * l[3] * e, l[1] + d[1] * l[4] * e, l[2] + d[2] * l[3] * e]; if (p[1] < .06 || inside(p, q)) continue;
          const z = [d[0] + (R() - .5) * o.lean * 2, d[1] + (R() - .5) * o.lean * 2 + .15, d[2] + (R() - .5) * o.lean * 2], zl = hypot(...z), Z = z.map(x => x / zl), h = Math.abs(Z[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x0 = [h[1] * Z[2] - h[2] * Z[1], h[2] * Z[0] - h[0] * Z[2], h[0] * Z[1] - h[1] * Z[0]], xl = hypot(...x0), X = x0.map(x => x / xl), Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
          const t = R() * 6.283, s = o.size * big * mix(.8, 1.2, R()) * .5, id = R() * .88, fl = R() < o.bloom && p[1] > .16, u0 = fl ? o.which * .5 : R() < .5 ? 0 : .5, ao = shade(p[1], d[1]) * mix(.82, 1.05, R()), nn = [d[0] + Z[0] * .25, d[1] + .3 + Z[1] * .25, d[2] + Z[2] * .25];
          const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => V(p.map((x, j) => x + (X[j] * (a * cos(t) - b * sin(t)) + Y[j] * (a * sin(t) + b * cos(t))) * s), nn, fl ? BLOOM : GREEN, u0 + .25 + a * .245, .25 + b * .245, ao, id)); idx.push(c[0], c[1], c[2], c[0], c[2], c[3]); } }); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(nor), 4)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aA', new T.BufferAttribute(new Uint8Array(aux), 4, true)); g.setIndex(idx); return g;
}

// the pictures. Upper half: two sprigs with holes between the leaves; lower half: a closed mass of the same leaves for the domes
export function shrubPaint(data, w) {
  const L = w * w * 4, enc = x => round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * pow(x, 1 / 2.4) - .055)), css = c => `rgb(${c.map(x => enc(sat(x))).join()})`, lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t)), H = w / 2;
  const canvas = () => new OffscreenCanvas(w, w).getContext('2d', { willReadFrequently: true });
  const store = (layer, col, hole) => { const a = col.getImageData(0, 0, w, w).data, h = hole?.getImageData(0, 0, w, w).data; for (let i = 0; i < L; i += 4) { const o = L * layer + i; data[o] = a[i]; data[o + 1] = a[i + 1]; data[o + 2] = a[i + 2]; data[o + 3] = h ? h[i + 3] : 255; } };
  // a leaf from (x, y) along the angle a
  const leaf = (g, x, y, a, l, b, c, vein) => { g.save(); g.translate(x, y); g.rotate(a); const p = g.createLinearGradient(0, 0, l, 0); if (c) { p.addColorStop(0, css(c.map(v => v * .55))); p.addColorStop(.45, css(c)); p.addColorStop(1, css(c.map(v => v * 1.18))); g.fillStyle = p; } else g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -b, l * .75, -b * .9, l, 0); g.bezierCurveTo(l * .75, b * .9, l * .25, b, 0, 0); g.fill(); if (vein) { g.strokeStyle = css(vein); g.lineWidth = max(w / 420, 1); g.beginPath(); g.moveTo(l * .06, 0); g.lineTo(l * .92, 0); g.stroke(); } g.restore(); };
  const blossom = (g, x, y, r, c, eye, R, n) => { const a0 = R() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * PI / n, k = c && c.map(v => v * mix(.78, 1.15, R())); leaf(g, x, y, a, r, r * .52, k); } if (c) { g.fillStyle = css(eye); g.beginPath(); g.arc(x, y, r * .16, 0, 6.29); g.fill(); } };
  const DARK = [.050, .088, .016], LIGHT = [.150, .215, .040], green = R => lerp(DARK, LIGHT, pow(R(), 1.2)), petals = [[[.62, .035, .30], [.80, .10, .48], [.75, .68, .42]], [[.78, .10, .015], [.90, .26, .03], [.85, .60, .10]]];
  const draw = (layer, flowers) => {
    const R = random(70 + layer), col = canvas(), hole = canvas(); col.fillStyle = css([.060, .098, .020]); col.fillRect(0, 0, w, w); hole.fillStyle = '#fff'; hole.fillRect(0, H, w, H);
    for (const half of [0, 1]) { const cx = H * (half + .5), cy = H * .5, both = (f, c) => { for (const [g, k] of [[col, c], [hole, null]]) { g.save(); g.beginPath(); g.rect(half * H + 2, 2, H - 4, H - 4); g.clip(); f(g, k); g.restore(); } };
      for (let i = 0; i < 46; i++) { const e = 1 - i / 46, a = i * 2.39996 + R() * .6, r = H * .27 * sqrt(e), l = H * mix(.15, .22, R()), c = lerp(green(R), LIGHT, .35 * (1 - e)), x = cx + cos(a) * r, y = cy + sin(a) * r, t = a + (R() - .5) * 1.1, b = l * mix(.26, .36, R()); both((g, k) => leaf(g, x, y, t, l, b, k, k && lerp(c, [.30, .36, .11], .5)), c); }
      if (flowers) for (let i = 0; i < 15; i++) { const a = R() * 6.283, r = H * .36 * sqrt(R()), x = cx + cos(a) * r, y = cy + sin(a) * r, s = H * mix(.055, .085, R()), p = petals[half], c = lerp(p[0], p[1], R()), seed = floor(R() * 1e6); both((g, k) => blossom(g, x, y, s, k, p[2], random(seed), half ? 4 : 5), c); } }
    // the mass repeats from side to side
    const wrap = (x, f) => { for (const d of [-w, 0, w]) if (x + d > -H * .3 && x + d < w + H * .3) f(x + d); };
    for (let i = 0; i < 1500; i++) { const e = i / 1500, x = R() * w, y = H + R() * H, a = R() * 6.283, l = H * mix(.11, .17, R()), c = lerp(green(R), DARK, .75 * (1 - e)); col.save(); col.beginPath(); col.rect(0, H, w, H); col.clip(); wrap(x, q => leaf(col, q, y, a, l, l * .32, c, lerp(c, [.30, .36, .11], .35))); col.restore(); }
    if (flowers) for (const half of [0, 1]) for (let i = 0; i < 62; i++) { const x = R() * w, y0 = H * (1 + half * .5), y = y0 + R() * H * .5, s = H * mix(.05, .08, R()), p = petals[half], c = lerp(p[0], p[1], R()), seed = floor(R() * 1e6); col.save(); col.beginPath(); col.rect(0, y0, w, H * .5); col.clip(); wrap(x, q => blossom(col, q, y, s, c, p[2], random(seed), half ? 4 : 5)); col.restore(); }
    store(layer, col, hole); };
  draw(GREEN, false); draw(BLOOM, true);
  // long leaves: green ones, and ones with a pale edge
  { const R = random(5), g = canvas(); for (let x = 0; x < w; x++) { const half = x < H ? 0 : 1, t = Math.abs((x % H) / H - .5) * 2 / .88, rib = Math.exp(-pow(t / .10, 2)), line = .93 + .14 * R(), q = g.createLinearGradient(0, 0, 0, w);
      for (let k = 0; k <= 6; k++) { const v = k / 6; let c = lerp([.075, .130, .028], [.135, .205, .045], v); c = lerp(c, [.24, .30, .09], rib * .55); if (half && t > .62) c = lerp(c, [.42, .43, .13], .85); q.addColorStop(v, css(c.map(z => z * line))); } g.fillStyle = q; g.fillRect(x, 0, 1, w); } store(STRAP, g); }
}

// planting of the beds: rows of balls along the kerb, flowers and long leaves in groups, a ring round every tree.
// beds: [x, y, half width, half length], trees: [x, y, ..]; returns { kind: [x, y, scale, height, ...] }
export function plant(beds, trees, rand) {
  const out = {}, all = [], put = (k, x, y, s, h = s) => { for (const q of all) if (hypot(q[0] - x, q[1] - y) < (q[2] + s) * .40) return; all.push([x, y, s]); (out[k] ??= []).push(x, y, s, h); };
  beds.forEach((b, n) => {
    const r = min(b[2], b[3], 3), d = .62, hx = b[2] - d, hy = b[3] - d, q = max(r - d, .1), sx = 2 * (hx - q), sy = 2 * (hy - q), arc = PI / 2 * q, P = 2 * (sx + sy) + 4 * arc;
    const at = s => { s = (s % P + P) % P; for (const [cx, cy, a, l] of [[hx - q, -hy + q, 0, sy], [hx - q, hy - q, PI / 2, sx], [-hx + q, hy - q, PI, sy], [-hx + q, -hy + q, PI * 1.5, sx]]) { const n = [cos(a), sin(a)], t = [-sin(a), cos(a)]; if (s < l) return [b[0] + cx + n[0] * q + t[0] * s, b[1] + cy + n[1] * q + t[1] * s]; s -= l; if (s < arc) { const f = a + s / q; const e = [hx - q, hy - q], c = [[e[0], e[1]], [-e[0], e[1]], [-e[0], -e[1]], [e[0], -e[1]]][round(a / (PI / 2))]; return [b[0] + c[0] + cos(f) * q, b[1] + c[1] + sin(f) * q]; } s -= arc; } return [b[0] + hx, b[1]]; };
    for (const t of trees) if (Math.abs(t[0] - b[0]) < b[2] && Math.abs(t[1] - b[1]) < b[3]) for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + n; put(i % 7 < 4 ? 'strap' : 'orange', t[0] + cos(a) * .95, t[1] + sin(a) * .95, mix(.62, .85, rand(i, n + 2.5))); }
    const part = P / max(round(P / 11), 1); for (let s = 0, i = 0; s < P; s += .60, i++) { const f = (s % part) / part; if (f > .60) continue; const [x, y] = at(s + n * 1.7), e = rand(i, n + .3); if (f < .42) put('round', x, y, mix(.60, .68, e), mix(.62, .70, e)); else if (i % 2) put(floor(s / part) % 2 ? 'pink' : 'strap', x, y, mix(.62, .80, e)); }
    for (let i = 0, m = max(round(b[2] * b[3] / 5), 2); i < m; i++) { const x = b[0] + (rand(i, n * 3 + 1.1) * 2 - 1) * (hx - .9), y = b[1] + (rand(i, n * 5 + 7.7) * 2 - 1) * (hy - .9), k = floor(rand(i, n + 11) * 4), a0 = rand(i, 4) * 6.28; for (let j = 0; j < [3, 4, 3, 1][k]; j++) { const a = a0 + j * 2.2, e = rand(i * 7 + j, n); put(['pink', 'strap', 'round', 'loose'][k], x + cos(a) * .55 * (j > 0 || k < 3), y + sin(a) * .55 * (j > 0 || k < 3), mix([.75, .75, .6, 1.1][k], [1.05, 1, 1, 1.35][k], e)); } }
  });
  return out;
}
