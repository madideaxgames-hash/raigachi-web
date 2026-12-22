// Coconut palms, grown here: a leaning ringed trunk, arching fronds with a yellow rib, narrow leaflets that hang from it like a comb,
// old fronds low and orange, nuts. Near: every leaflet is a blade of its own; further: a ribbon with the picture of a comb on each side of the rib.
import * as T from '../vendor/three.module.js';
const { sin, cos, PI, max, min, abs, hypot, floor, round, pow, sqrt } = Math, mix = (a, b, t) => a + (b - a) * t, sat = x => min(max(x, 0), 1), step = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// lean: how far the top stands from the foot, sway: bend of the trunk; high: where the leaves start; n: fronds; len: of a frond; all in metres
export const PALMS = {
  SM_Cocos_nucifera_01: { seed: 11, high: 12.6, lean: 2.7, sway: .35, n: 23, len: 5.2 },
  SM_Cocos_nucifera_02: { seed: 29, high: 11.2, lean: 1.3, sway: -.45, n: 21, len: 4.9 },
  MT_PM_V97_Roystonea_regia_01_01: { seed: 47, high: 11.6, lean: .75, sway: .22, n: 20, len: 4.7 } };
const TILE = 32;                                                    // leaflets on the picture of the comb

// one frond: at(s) the rib, leaf(s, side, r) a leaflet: its points for u 0..1
function frond(o, i, R, top) {
  const a = i / (o.n - 1), az = i * 2.39996 + (R() - .5) * .5, old = step(.66, 1, a), p0 = mix(1.38, -.62, pow(a, .92)) + (R() - .5) * .22, bend = mix(.95, 1.38, sin(a * PI)) * mix(1, .62, old) * mix(.85, 1.15, R());
  const len = o.len * mix(.8, 1, step(0, .25, a)) * mix(1, .9, old) * mix(.92, 1.06, R()), curl = (R() - .5) * .5, roll0 = (R() - .5) * .35, roll1 = (R() - .5) * .9, K = 24, P = [], Q = [];
  let p = [top[0] + cos(az) * .13, top[1] + .5 * (1 - a) - .05, top[2] + sin(az) * .13];
  for (let k = 0; k <= K; k++) { const s = k / K, z = az + curl * s * s, th = max(p0 - bend * pow(s, 1.35), -1.5), t = [cos(z) * cos(th), sin(th), sin(z) * cos(th)], b = [-sin(z), 0, cos(z)], n = [-cos(z) * sin(th), cos(th), -sin(z) * sin(th)], r = roll0 * s + roll1 * s * s, c = cos(r), d = sin(r);
    P.push(p); Q.push({ t, b: b.map((x, j) => x * c + n[j] * d), n: n.map((x, j) => x * c - b[j] * d) }); p = p.map((x, j) => x + t[j] * len / K); }
  const at = s => { const x = sat(s) * K, k = min(floor(x), K - 1), f = x - k, m = (u, v) => u.map((q, j) => mix(q, v[j], f)); return { p: m(P[k], P[k + 1]), t: m(Q[k].t, Q[k + 1].t), b: m(Q[k].b, Q[k + 1].b), n: m(Q[k].n, Q[k + 1].n) }; };
  const droop = mix(.42, .8, a), lift = mix(.42, .05, a);
  const leaf = (s, side, us, j = null) => { const q = at(s), x = sat((s - .15) / .85), l = .98 * o.len / 5 * min(1, .5 + 2.6 * x) * (1 - .70 * pow(x, 2.4)) * (j ? j.l : 1), be = mix(.42, 1.12, x) + (j ? j.a : 0), dr = droop * (j ? j.d : 1), d = q.t.map((v, k) => v * sin(be) + q.b[k] * side * cos(be) + q.n[k] * lift * cos(be));
    const dl = hypot(...d); const pts = us.map(u => { const g = dr * u * u, h = [d[0] / dl * u, d[1] / dl * u - g, d[2] / dl * u], k = u / max(hypot(...h), 1e-3) * mix(1, .5, g / (1 + g)) + mix(0, .5, g / (1 + g)); return h.map((v, m) => q.p[m] + v * l * min(k, 1.02)); });
    return { q, l, d: d.map(v => v / dl), pts }; };
  return { a, old, az, len, at, leaf, id: R() };
}

// lod 0 near .. 3 far; returns the geometry in the layout of the packed trees
export function palmGeo(name, lod, lite) {
  const o = PALMS[name], R = random(o.seed), pos = [], nor = [], uv = [], aux = [], idx = [], H = o.high, top = trunk(1), C = [top[0], top[1] + .3, top[2]];
  function trunk(h) { return [o.lean * (1 - pow(1 - h, 1.7)) + o.sway * sin(h * PI * 1.6) * h, H * h, o.sway * .6 * sin(h * PI * 1.1)]; }
  const V = (p, n, layer, u, v, ao, id, z, w) => { const l = hypot(...n) || 1; pos.push(...p); nor.push(round(n[0] / l * 127), round(n[1] / l * 127), round(n[2] / l * 127), layer); uv.push(u, v); aux.push(round(sat(ao) * 255), round(id * 255), round(z * 255), round(sat(w) * 255)); return pos.length / 3 - 1; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(x => x / l); };
  // trunk: a swollen foot, rings from the picture
  { const m = [12, 8, 5, 4][lod], k = [18, 9, 5, 4][lod], g = []; for (let j = 0; j <= k; j++) { const h = pow(j / k, 1.25), c = trunk(h), y = h * H, r = .128 + .035 * (1 - h) + .16 * Math.exp(-y / .42) + .05 * Math.exp(-y / 1.6), row = [];
      for (let i = 0; i <= m; i++) { const a = i / m * 2 * PI, q = r * (1 + .10 * Math.exp(-y / .5) * sin(a * 3 + 1)); row.push(V([c[0] + cos(a) * q, y, c[2] + sin(a) * q], [cos(a), .05, sin(a)], 0, i / m, y / 1.7, mix(1, .55, step(.93, 1, h)) * mix(.6, 1, step(0, .5, y)), 0, 0, 0)); } g.push(row); }
    for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) idx.push(g[j][i], g[j + 1][i], g[j][i + 1], g[j][i + 1], g[j + 1][i], g[j + 1][i + 1]); }
  const F = []; for (let i = 0; i < o.n; i++) F.push(frond(o, i, R, top));
  // the brown fibre the fronds grow from, nuts
  if (lod < 3) { const m = lod ? 5 : 9, ring = [[-.45, .135], [-.05, .20], [.35, .17], [.8, .03]].map(([y, r]) => Array.from({ length: m + 1 }, (_, i) => { const a = i / m * 2 * PI; return V([top[0] + cos(a) * r, top[1] + y, top[2] + sin(a) * r], [cos(a), .2, sin(a)], 2, .80 + .06 * abs((i % 2) - .5), sat(y + .45) * .8 + .1, .55, 0, 0, 0); }));
    for (let j = 0; j < 3; j++) for (let i = 0; i < m; i++) idx.push(ring[j][i], ring[j + 1][i], ring[j][i + 1], ring[j][i + 1], ring[j + 1][i], ring[j + 1][i + 1]); }
  if (lod < 2) { const ico = new T.IcosahedronGeometry(1, lod ? 0 : 1).attributes.position, m = lod ? 6 : 11; for (let i = 0; i < m; i++) { const a = i * 2.4 + R(), r = .25 + .13 * R(), c = [top[0] + cos(a) * r, top[1] - .12 - .34 * R(), top[2] + sin(a) * r], s = .105 + .03 * R(), v = .08 + .84 * R(), b = pos.length / 3;
      for (let j = 0; j < ico.count; j++) { const n = [ico.getX(j), ico.getY(j), ico.getZ(j)]; V([c[0] + n[0] * s, c[1] + n[1] * s * 1.22, c[2] + n[2] * s], n, 2, .94, v, .62 + .25 * n[1], 0, 0, 0); idx.push(b + j); } } }
  const LS = [lite ? 52 : 68, 0, 0, 0][lod], S = [0, 9, 5, 3][lod], us = lod === 0 ? (lite ? [0, .5, 1] : [0, .3, .66, 1]) : lod < 3 ? [0, .5, 1] : [0, 1], wide = [lite ? .035 : .030, 0, 0, 0][lod];
  for (const f of F) {
    const age = mix(.02, .98, f.old), dark = (p, k) => (.34 + .66 * sat(hypot(...sub(p, C)) / 2.3)) * mix(1, .8, f.old) * k;
    // the rib: wide at the trunk, thin at the end
    { const k = [9, 6, 3, 2][lod], m = lod === 0 ? 5 : lod === 1 ? 3 : 0, rows = []; for (let j = 0; j <= k; j++) { const s = pow(j / k, 1.15) * .985, q = f.at(s), w = (.075 * Math.exp(-s / .035) + .034 * (1 - s) + .005) * [1, 1.15, 1.6, 2.4][lod], h = w * .62, row = [];
        if (m) for (let i = 0; i <= m; i++) { const a = i / m * 2 * PI - PI / 2, n = q.b.map((x, c) => x * cos(a) + q.n[c] * sin(a)); row.push(V(q.p.map((x, c) => x + q.b[c] * cos(a) * w + q.n[c] * sin(a) * h), n, 2, .54 + .17 * abs(sin(a * .5 + PI / 4)), s, mix(.72, 1, dark(q.p, 1)), f.id, age * .49, s * .9)); }
        else for (const e of [-1, 1]) row.push(V(q.p.map((x, c) => x + q.b[c] * e * w + q.n[c] * .01), q.n, 2, .625 + .05 * e, s, mix(.72, 1, dark(q.p, 1)), f.id, age * .49, s * .9)); rows.push(row); }
      for (let j = 0; j < k; j++) for (let i = 0; i + 1 < rows[0].length; i++) idx.push(rows[j][i], rows[j + 1][i], rows[j][i + 1], rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]); }
    const face = (d, w, p) => { let n = unit(cross(d, w)); if (n[1] + .2 * (n[0] * (p[0] - C[0]) + n[2] * (p[2] - C[2])) < 0) n = n.map(x => -x); const e = unit(sub(p, C)); return n.map((x, c) => x * .85 + e[c] * .38 + (c === 1 ? .18 : 0)); };
    for (const side of [-1, 1]) {
      if (lod === 0) for (let j = 0; j < LS; j++) {                 // blades
        if (R() < .035 + .07 * f.old) continue; const s = .15 + .85 * pow((j + .5 + (R() - .5) * .7) / LS, .96), g = f.leaf(s, side, us, { l: mix(.86, 1.08, R()), a: (R() - .5) * .2, d: mix(.65, 1.5, R()) }), tw = (R() - .5) * 1.1, v0 = floor(R() * 8), rows = [];
        g.pts.forEach((p, e) => { const u = us[e], d = unit(sub(g.pts[min(e + 1, us.length - 1)], g.pts[max(e - 1, 0)])), tt = g.q.t, k = tt[0] * d[0] + tt[1] * d[1] + tt[2] * d[2]; let w = unit(tt.map((x, c) => x - d[c] * k)); const m = cross(d, w); w = w.map((x, c) => x * cos(tw * u) + m[c] * sin(tw * u));
          const ww = wide * mix(.62, 1, step(.35, .9, 1 - s)) * (u < .3 ? mix(.55, 1, u / .3) : 1 - step(.45, 1.05, u) * .8), n = face(d, w, p), ao = dark(p, mix(.78, 1, u)), z = .51 + .49 * age, q = s * .9 + .1 * u;
          rows.push(e === us.length - 1 ? [V(p, n, 2, (v0 + .5) / 16, 1, ao, f.id, z, q)] : [-1, 1].map(h => V(p.map((x, c) => x + w[c] * h * ww), n, 2, (v0 + .5 + h * .40) / 16, u, ao, f.id, z, q))); });
        for (let e = 0; e + 1 < rows.length; e++) { const [a, b] = rows[e], [c, d] = rows[e + 1]; idx.push(a, c, b); if (d !== undefined) idx.push(b, c, d); } }
      else { const g = []; for (let j = 0; j <= S; j++) { const s = .15 + .85 * j / S, q = f.leaf(s, side, us, { l: 1.03, a: 0, d: 1 }), row = us.map((u, e) => { const p = q.pts[e], d = unit(sub(q.pts[min(e + 1, us.length - 1)], q.pts[max(e - 1, 0)])); return V(p, face(d, q.q.t, p), 1, j / S * 62 / TILE + f.id * 3 + side * .13, mix(.01, .985, u), dark(p, mix(.78, 1, u)), f.id, .51 + .49 * age, s * .9 + .1 * u); }); g.push(row); }
        for (let j = 0; j < S; j++) for (let e = 0; e + 1 < us.length; e++) idx.push(g[j][e], g[j + 1][e], g[j][e + 1], g[j][e + 1], g[j + 1][e], g[j + 1][e + 1]); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(nor), 4)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aA', new T.BufferAttribute(new Uint8Array(aux), 4, true));
  g.setIndex(new T.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); return g;
}
// height and crown (middle, half size) as the packed trees have them
export function palmSize(name) { const P = palmGeo(name, 1, true).attributes, p = P.position, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.count; i++) if (P.aA.getZ(i) > .5) [p.getX(i), p.getY(i), p.getZ(i)].forEach((x, c) => { a[c] = min(a[c], x); b[c] = max(b[c], x); }); return { height: b[1], crown: [...a.map((x, c) => (x + b[c]) / 2), ...a.map((x, c) => (b[c] - x) / 2)] }; }

// the pictures: layers 0 bark, 1 comb of leaflets, 2 blades | rib | fibre | nuts; data: RGBA of all the layers, w: side of one
export function palmPaint(data, w) {
  const R = random(5), L = w * w * 4, enc = x => round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * pow(x, 1 / 2.4) - .055)), css = c => `rgb(${c.map(x => enc(sat(x))).join()})`, K = w / 512, lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
  // bark
  { const n = 32, N = Array.from({ length: n * n }, () => R()), noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, q = (a, b) => N[(b & n - 1) * n + (a & n - 1)], u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); };
    const m = 20, edge = Array.from({ length: m }, (_, i) => i + (R() - .5) * .42), tone = edge.map(() => mix(.82, 1.1, R()));
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = x / w, Y = y / w, wave = (noise(X * 8, Y * 8) - .5) * .30 + .12 * sin(X * 2 * PI + 1) + .04 * sin(X * 6 * PI), r = (Y * m + wave + m) % m; let i = m - 1; while (i >= 0 && edge[i] > r) i--; const lo = i < 0 ? edge[m - 1] - m : edge[i], hi = i === m - 1 ? edge[0] + m : edge[i + 1], t = (r - lo) / (hi - lo), k = tone[(i + m) % m];
      const fine = noise(X * 32, Y * 128) * .5 + noise(X * 128, Y * 32) * .5, crack = step(.80, .93, noise(X * 96, Y * 8)) * .35, scar = Math.exp(-pow((t - .04) * (hi - lo) / .10, 2)), lip = Math.exp(-pow((t - .24) * (hi - lo) / .13, 2)), moss = step(.60, .85, noise(X * 6 + 3, Y * 4 + 9)); let v = k * (.80 + .42 * fine) * (1 - .46 * scar) * (1 + .20 * lip) * (1 - crack) * mix(1.03, .84, t); const c = lerp([.34, .295, .235], [.225, .225, .195], moss), o = (y * w + x) * 4; for (let q = 0; q < 3; q++) data[o + q] = enc(sat(c[q] * v)); data[o + 3] = 255; } }
  // comb: drawn on a leaf-coloured ground for the colour (so the small mip levels do not turn black) and on nothing for the holes
  const canvas = () => { const c = new OffscreenCanvas(w, w); return c.getContext('2d', { willReadFrequently: true }); }, col = canvas(), hole = canvas(); col.fillStyle = css([.075, .125, .025]); col.fillRect(0, 0, w, w);
  const blades = []; for (let i = 0; i < TILE; i++) { if (R() < .05) continue; blades.push({ x: (i + .5 + (R() - .5) * .55) * 512 / TILE, w: mix(4.4, 6.1, R()), l: mix(420, 505, pow(R(), .6)), t: (R() - .5) * 34, c: R(), q: R(), z: R() }); } blades.sort((a, b) => a.z - b.z);
  const shape = (g, b, x) => { g.beginPath(); g.moveTo((x - b.w * .55) * K, -2); g.bezierCurveTo((x - b.w * 1.15) * K, b.l * .25 * K, (x - b.w * .95 + b.t * .3) * K, b.l * .6 * K, (x + b.t) * K, b.l * K); g.bezierCurveTo((x + b.w * .95 + b.t * .3) * K, b.l * .6 * K, (x + b.w * 1.15) * K, b.l * .25 * K, (x + b.w * .55) * K, -2); g.fill(); };
  for (const b of blades) for (const o of [-512, 0, 512]) { const x = b.x + o; if (x < -60 || x > 572) continue; const base = lerp([.052, .100, .020], [.112, .172, .032], b.c), g = col.createLinearGradient(0, 0, 0, b.l * K); g.addColorStop(0, css(lerp(base, [.26, .27, .06], .45))); g.addColorStop(.22, css(base)); g.addColorStop(.72, css(base.map(v => v * .92))); g.addColorStop(.9, css(lerp(base, [.22, .20, .045], .45 * b.q))); g.addColorStop(1, css(lerp(base, [.30, .20, .06], .8 * b.q)));
    col.fillStyle = g; shape(col, b, x); hole.fillStyle = '#fff'; shape(hole, b, x); col.strokeStyle = css(lerp(base, [.26, .30, .08], .5)); col.lineWidth = 1.3 * K; col.beginPath(); col.moveTo(x * K, 0); col.quadraticCurveTo((x + b.t * .2) * K, b.l * .5 * K, (x + b.t) * K, b.l * .97 * K); col.stroke(); }
  { const a = col.getImageData(0, 0, w, w).data, h = hole.getImageData(0, 0, w, w).data; for (let i = 0; i < L; i += 4) { data[L + i] = a[i]; data[L + i + 1] = a[i + 1]; data[L + i + 2] = a[i + 2]; data[L + i + 3] = h[i + 3]; } }
  // blades | rib | fibre | nuts
  { const g = canvas(), band = (x0, x1, f) => { for (let x = floor(x0 * w); x < floor(x1 * w); x++) { const q = g.createLinearGradient(0, 0, 0, w), t = (x / w - x0) / (x1 - x0); for (let k = 0; k <= 8; k++) q.addColorStop(k / 8, css(f(t, k / 8))); g.fillStyle = q; g.fillRect(x, 0, 1, w); } };
    for (let i = 0; i < 8; i++) { const c = R(), y = R(), base = lerp([.046, .092, .018], [.112, .172, .032], c); band(i / 16, (i + 1) / 16, (t, v) => { const d = abs(t - .5) * 2, k = mix(1.08, .80, d * d) * (d < .16 ? 1.25 : 1); let q = lerp(base, [.26, .27, .06], .42 * (1 - step(0, .3, v))); q = lerp(q, [.26, .19, .05], step(.72, 1, v) * mix(.1, .8, y)); return q.map(x => x * k); }); }
    band(.5, .75, (t, v) => { const k = mix(.62, 1.12, sin(t * PI)), q = lerp(lerp([.36, .25, .09], [.50, .44, .085], step(0, .05, v)), [.24, .28, .055], step(.35, 1, v)); return q.map(x => x * k); });
    band(.75, .875, (t, v) => [.20, .125, .06].map(x => x * mix(.45, 1.25, R()) * mix(.8, 1.1, v))); band(.875, 1, (t, v) => lerp([.20, .27, .045], [.52, .30, .05], v).map(x => x * mix(.85, 1.1, R())));
    const a = g.getImageData(0, 0, w, w).data; for (let i = 0; i < L; i++) data[L * 2 + i] = i % 4 === 3 ? 255 : a[i]; }
}
