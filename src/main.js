// Raigachi in the browser: a small city engine over three.js (WebGL 2). Data: tools/web_pack.py.
import * as T from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { loadCity } from './data.js?v=e77e175a';
import { makeMaterials } from './materials.js?v=e77e175a';
import { Pipeline } from './pipeline.js?v=e77e175a';
import { Traffic } from './traffic.js?v=e77e175a';
import { setTime } from './light.js?v=e77e175a';
import { People } from './people.js?v=e77e175a';
import { bakeSky } from './skylight.js?v=e77e175a';
import { isLite, bakeNoise, parts, breath } from './lite.js?v=e77e175a';
import { PAINTS, coat, loadRing, buildRing, ORBIT, SWAPS } from './ring.js?v=e77e175a';
import { dressRoofs, pieceRoofs } from './roofs.js?v=e77e175a';
import { clearSite, buildTowers, AREA } from './towers.js?v=e77e175a';
import { Around } from './around.js?v=e77e175a';
import { SHRUBS, shrubGeo } from './shrub.js?v=e77e175a';
import { makeCard } from './card.js?v=e77e175a';
import { countStats } from './stats.js?v=e77e175a';
import { PALMS } from './palm.js?v=e77e175a';
import { firGeo, FIR } from './fir.js?v=e77e175a';
import { Season, NAMES, makeAir } from './season.js?v=e77e175a';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), v = x => ({ value: x }), V3 = (...a) => new T.Vector3(...a);
const canvas = $('c'), renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0, 0); renderer.sortObjects = true;
const lite = isLite(renderer); document.documentElement.classList.toggle('lite', lite);      // tablets: see lite.js
const t0 = performance.now(), ringData = Q.get('ring') === '0' ? null : loadRing('raigachi'), city = await loadCity('raigachi', k => { $('pro').style.width = k * 100 + '%'; }, lite), M = city.meta, [W, H] = M.size;

// shared uniforms ----------------------------------------------------------------------------------------------------
const E = M.east, S = M.south, nw = [-(E[0] * W + S[0] * H) / 2, -(E[1] * W + S[1] * H) / 2];
const u = {
  uTime: v(0), uNight: v(0), uLampOn: v(0), uOrigin: v(V3(M.origin_m[0], M.origin_m[1], 0)), uSunDir: v(V3(0, 1, 0)), uSunCol: v(V3()), uZenith: v(V3()), uHorizon: v(V3()), uBounce: v(V3()), uAway: v(V3()), uSunAt: v(V3(0, 1, 0)), uClouds: v(0), uVoid: v(V3()), uGlow: v(V3()),
  uTile: v(new T.Vector4(nw[0], nw[1], W, H)), uTileAxis: v(new T.Vector4(E[0], E[1], S[0], S[1])), uShadow: v(null), uShadowDyn: v(null), uShadowMat: v(new T.Matrix4()), uShadowPx: v(new T.Vector2()),
  uMask: v(city.tex.mask), uLampGrid: v(null), uLampData: v(null), uGrid: v(V3()), uFog: v(.0005), uHaze: v(2400), uWinGlow: v(1.9), uLit: v(.42), uWind: v(1), uMoonDir: v(V3(-.52, .60, .48).normalize()), uDisc: v(1), uInvVP: v(new T.Matrix4()),
  uSkyA: v(null), uSkyB: v(null), uAmb: v(V3(1.42, 1.05, .65)), uRefl: v(null), uReflMat: v(null), uReflOn: v(1), uRain: v(0), uWet: v(0), uSnow: v(0), uFall: v(0), uBare: v(0), uPile: v(0), uCarOn: v(0), uNoise: v(null), uFbm: v(null), uShadowFar: v(null), uFarMat: v(new T.Matrix4()), uPool: v(null), uRing: v(0), uLampTop: v(100), uSiteAx: v(new T.Vector4(1, 0, 0, 1)), uSiteR: v([new T.Vector4(0, 1e5, 0, 0), new T.Vector4(0, 1e5, 0, 0)]),
};
const town = await ringData; if (town) { u.uRing.value = town.meta.r; Object.assign(M, { lanes: town.meta.lanes, junctions: town.meta.junctions }); }
const pipe = new Pipeline(renderer, u, lite), mat = makeMaterials(u, lite), look = {}; if (lite) bakeNoise(renderer, u);
u.uRefl.value = pipe.refl.texture; u.uReflMat.value = pipe.reflMat;
const edge = (x, z) => { const a = (x - nw[0]) * E[0] + (z - nw[1]) * E[1], b = (x - nw[0]) * S[0] + (z - nw[1]) * S[1]; return Math.min(a, W - a, b, H - b); };
const main = new T.Scene(), refl = new T.Scene(), shSt = new T.Scene(), shDy = new T.Scene(), shFar = new T.Scene(), around = Q.get('towers') === '0' ? null : new Around(renderer, lite), under = around?.ground;       // under: the ground for the mirror of the towers' glass
for (const s of [main, refl, shSt, shDy, shFar]) s.matrixWorldAutoUpdate = false;
const add = (g, m, scenes, order = 0) => { for (const s of [scenes].flat()) { if (!s) continue; const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; s.add(o); (g.userData.objs ??= []).push(o); } return g; };

// instances: one interleaved buffer; attributes by [name, size, offset]
function inst(geo, data, stride, attrs, dynamic) {
  const g = new T.InstancedBufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); if (geo.index) g.setIndex(geo.index);
  const b = new T.InstancedInterleavedBuffer(data, stride, 1); if (dynamic) b.setUsage(T.DynamicDrawUsage);
  for (const [n, s, o] of attrs) g.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); g.instanceCount = data.length / stride; g.userData.b = b; return g;
}
const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
const ring = town && await buildRing(town, { u, renderer, city, M, main, refl, ground: under ?? new T.Scene(), shSt, shFar, lite, inst, quad, mat });        // everything around the piece
const upload = (g, n) => { const b = g.userData.b; g.instanceCount = n; g.userData.parts?.forEach(p => { if (p) p.instanceCount = n; }); b.clearUpdateRanges(); if (n) { b.addUpdateRange(0, n * b.stride); b.needsUpdate = true; } };

// houses -------------------------------------------------------------------------------------------------------------
let NSCroofs = null; const HA = [['iPos', 3, 0], ['iQuat', 4, 3], ['iScale', 3, 7], ['iPaint', 3, 10], ['iTrim', 3, 13], ['iMisc', 2, 16]], HI = city.arr('houses.inst');
const rand = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
// every house its own coat of paint: the many white ones get different tints, the others a little lighter or darker
{ const total = PAINTS.reduce((a, q) => a + q[0], 0), own = M.houses.map((h, i) => { let r = rand(i, 4.7) * total, c = PAINTS[0][1]; for (const [w, q] of PAINTS) if ((r -= w) <= 0) { c = q; break; } return c; });
  for (const [, h, s, c] of M.ranges) for (let i = s; i < s + c; i++) { const o = i * 18 + 10; let q = [HI[o], HI[o + 1], HI[o + 2]]; if (q[0] > .87 && q[2] > .8) q = own[h]; q = coat(q, rand(h, 1.3), rand(h, 8.1)); HI[o] = q[0]; HI[o + 1] = q[1]; HI[o + 2] = q[2]; } }
const site = Q.get('towers') === '0' ? null : clearSite(M, city, rand, u);        // the place for the client's towers
const mods = M.modules.map((name, i) => {
  const r = M.ranges.filter(q => q[0] === i), n = r.reduce((a, q) => a + q[3], 0), all = new Float32Array(n * 18); let o = 0;
  for (const q of r) { all.set(HI.subarray(q[2] * 18, (q[2] + q[3]) * 18), o); o += q[3] * 18; }
  let m2 = null; const g0 = city.geo(`m.${name}.0`), g1 = city.geo(`m.${name}.1`), far = inst(g1, all, 18, HA);
  if (g1.index?.count) { if (lite) add(m2 = inst(g1, all.slice(), 18, HA, true), mat.facadeFar, refl); else add(far, mat.facade, refl); add(far, mat.depth.facade, shSt); }
  return { r, m2, g: [inst(g0, new Float32Array(n * 18), 18, HA, true), inst(g1, new Float32Array(n * 18), 18, HA, true)] };
});
for (const m of mods) for (const g of m.g) if (g.index?.count) { if (!lite) add(g, mat.facade, main); else { g.userData.parts = parts(g); g.userData.parts.forEach((p, i) => { if (p) add(p, mat.parts[i], main, i === 2 ? 1 : 0); }); } }
const body = site ? site.body : city.geo('body', { position: 'p', aN: 'n', aC: 'c' }); add(body, mat.body, [main, refl]); add(body, mat.depth.body, [shSt, shFar]);
if (Q.get('roofs') !== '0') NSCroofs = dressRoofs([...pieceRoofs(M, body, HI), ...(ring?.deck ?? [])], { u, main, shadow: shSt, put: Object.assign((g, m, s) => add(g, m, s), { lite }) });
const hs = M.houses.map(h => ({ c: V3(h[0], h[1] + 6, h[2]), r: h[3] + 7, lod: -2 })), fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere();
let nearHouse = lite ? 45 : 95;
function houseLod(cam) {
  let ch = false; fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  for (const h of hs) { const d = cam.position.distanceTo(h.c) - h.r; sph.set(h.c, h.r + 4); const l = !fr.intersectsSphere(sph) ? -1 : d < nearHouse * (h.lod === 0 ? 1.12 : 1) ? 0 : 1; if (l !== h.lod) { h.lod = l; ch = true; } }
  if (!ch) return;
  for (const m of mods) { const n = [0, 0]; for (const [, h, s, c] of m.r) { const l = hs[h].lod; if (l < 0) continue; m.g[l].userData.b.array.set(HI.subarray(s * 18, (s + c) * 18), n[l] * 18); n[l] += c; } upload(m.g[0], n[0]); upload(m.g[1], n[1]); }
}

// ground, roads, pond ------------------------------------------------------------------------------------------------
const up = g => { g = g.index ? g : g; g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < -.01) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
const ground = mat.ground({ uGroundTex: v(city.tex.ground) });
for (const k of ['land', 'bank']) add(up(city.geo(k, { position: 'p' })), ground, [main, under]);
if (!ring) { const D = 7.2, c = [[0, 0], [W, 0], [W, H], [0, H]].map(([a, b]) => [nw[0] + E[0] * a + S[0] * b, nw[1] + E[1] * a + S[1] * b]), p = [];   // the cut sides and the bottom
  for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], N = 60; for (let k = 0; k < N; k++) { const f = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], q = f(k / N), r = f((k + 1) / N); p.push(q[0], -.02, q[1], r[0], -.02, r[1], q[0], -D, q[1], r[0], -.02, r[1], r[0], -D, r[1], q[0], -D, q[1]); } }
  for (const i of [0, 1, 2, 0, 2, 3]) p.push(c[i][0], -D, c[i][1]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  const P = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getX(i) * P.getX(i) + n.getZ(i) * P.getZ(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  add(g, ground, main); }
{ const g = city.geo('road', { position: 'p', aN: 'n', uv: 'u', aR: 'r' }); add(g, mat.road, [main, under]);
  // the road pieces meet without shared points; slightly larger copies just below close the hairlines between them
  const I = g.index.array, P = g.attributes.position, N = g.attributes.aN, U = g.attributes.uv, R = g.attributes.aR, p = [], n = [], uv = [], r = [];
  for (let i = 0; i < I.length; i += 3) { const k = N.getW(I[i]); if (k !== 0 && k !== 4 && k !== 5 && k !== 6) continue; let x = 0, z = 0; for (let j = 0; j < 3; j++) { x += P.getX(I[i + j]) / 3; z += P.getZ(I[i + j]) / 3; }
    for (let j = 0; j < 3; j++) { const q = I[i + j], a = P.getX(q) - x, b = P.getZ(q) - z, l = Math.hypot(a, b) || 1, s = 1 + .04 / l; p.push(x + a * s, P.getY(q) - .012, z + b * s); n.push(0, 127, 0, k); uv.push(U.getX(q), U.getY(q)); r.push(R.getX(q), R.getY(q)); } }
  const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(p, 3)); f.setAttribute('aN', new T.BufferAttribute(new Int8Array(n), 4)); f.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); f.setAttribute('aR', new T.Float32BufferAttribute(r, 2)); add(f, mat.road, [main, under]); }
add(city.geo('water', { position: 'p' }), mat.water({}), [main, under]);

// trees --------------------------------------------------------------------------------------------------------------
const treeU = { uTex: v(city.tex.trees), uGrow: v(1) }, treeM = mat.tree(treeU), treeD = mat.depth.tree(treeU), growU = [1, 0, 0].map(x => v(x)), growM = growU.map((uGrow, i) => { const q = { ...treeU, uGrow, ...i === 2 && { uWind: v(.22) } }; return [mat.tree(q), mat.depth.tree(q)]; }), TA = [['iA', 4, 0], ['iB', 4, 4]], GM = { position: 'p', aN: 'n', uv: 'u', aA: 'a' };
// low growth where the satellite picture is green and nothing else stands; the pond is green on it too, so its water and banks are left out by their shape
const pond = ['water', 'bank'].flatMap(k => { const g = city.geo(k, { position: 'p' }), P = g.attributes.position, I = g.index?.array ?? Array.from({ length: P.count }, (_, i) => i), o = []; for (let i = 0; i < I.length; i += 3) o.push([0, 1, 2].flatMap(j => [P.getX(I[i + j]), P.getZ(I[i + j])])); return o; });
const wet = (x, z) => pond.some(([a, b, c, d, e, f]) => { const p = (c - a) * (z - b) - (d - b) * (x - a), q = (e - c) * (z - d) - (f - d) * (x - c), r = (a - e) * (z - f) - (b - f) * (x - e); return p >= 0 && q >= 0 && r >= 0 || p <= 0 && q <= 0 && r <= 0; }), nearPond = (x, z, m) => wet(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some(i => wet(x + Math.cos(i * .785) * m, z + Math.sin(i * .785) * m));
const bushes = {}; { const px = city.maskPx, gp = city.groundPx; let left = 520;
  const at = (im, a, b) => { const i = (Math.min(b / H * im.height | 0, im.height - 1) * im.width + Math.min(a / W * im.width | 0, im.width - 1)) * 4; return im.data.subarray(i, i + 4); };
  for (let i = 0; i < 6000 && left > 0; i++) { const a = rand(i, 1.7) * (W - 4) + 2, b = rand(i, 9.1) * (H - 4) + 2, q = at(px, a, b), g = at(gp, a, b); const gr = g[1] - Math.max(g[0], g[2]) * .96; if (q[0] > 26 || q[2] > 20 || q[3] > 4 || gr < 4 + rand(i, 5) * 22) continue;
    const cl = Math.sin(a * .11) * Math.cos(b * .13) + rand(i, 3) * .9; if (cl < .25 || nearPond(nw[0] + E[0] * a + S[0] * b, nw[1] + E[1] * a + S[1] * b, 1.6)) continue; const q4 = rand(i, 4), k = q4 < .62 ? 'loose' : q4 < .78 ? 'pink' : q4 < .86 ? 'orange' : 'strap', s = (k === 'loose' ? .75 : .65) + .75 * rand(i, 6) ** 2; (bushes[k] ??= []).push(nw[0] + E[0] * a + S[0] * b, -.04, nw[1] + E[1] * a + S[1] * b, rand(i, 7) * 6.28, s * 1.15, s, rand(i, 8), 0); left--; } }
if (site) for (const k in bushes) { const q = bushes[k], o = []; for (let i = 0; i < q.length; i += 8) if (!site.off(q[i], q[i + 2])) o.push(...q.slice(i, i + 8)); bushes[k] = o; }
if (site) for (const k in site.shrubs) (bushes[k] ??= []).push(...site.shrubs[k]);
await breath(renderer);
// geo: the levels, d0: the trees of the piece, d: with those just outside; season: a set that is there only in that season
function plant(name, height, geo, d0, d, season = -1) {
  const [m, dm] = season < 0 ? [treeM, treeD] : growM[season], n = d.length / 8, all = [], put = (...a) => { const g = add(...a); all.push(g); return g; };
  let mir = null; if (lite) { put(inst(geo[2], d0, 8, TA), dm, shSt); mir = put(inst(geo[3], d.slice(), 8, TA, true), m, refl); }
  else { put(inst(geo[1], d, 8, TA), dm, shSt); put(inst(geo[2], d, 8, TA), m, refl); }
  const g = geo.map(q => put(inst(q, new Float32Array(d.length), 8, TA, true), m, main, lite ? 2 : 0)); return { name, d, n, g, geo, mir, all, on: true, season, lod: new Int8Array(n).fill(-2), h: height, r: Math.max(height, 6) }; }
const trees = M.trees.map(t => { const a0 = city.arr(`t.${t.name}.inst`), d0 = site ? site.trees(t.name, a0) : a0, d = new Float32Array([...d0, ...(ring?.near[t.name] ?? [])]); return plant(t.name, t.height, (lite ? [0, 1, 2, 3] : [0, 1, 2]).map(l => city.geo(`t.${t.name}.${l}`, GM)), d0, d, PALMS[t.name] ? 0 : -1); });
ring?.own(trees);
// in autumn and in winter other trees stand in the places of the palms; near a wall they are narrower
{ const px = city.maskPx, wall = (x, z) => { const a = ((x - nw[0]) * E[0] + (z - nw[1]) * E[1]) / W, b = ((x - nw[0]) * S[0] + (z - nw[1]) * S[1]) / H; return a > 0 && b > 0 && a < 1 && b < 1 && px.data[((b * px.height | 0) * px.width + (a * px.width | 0)) * 4] > 110; }, room = (x, z) => { for (let r = .5; r < 3.4; r += .4) for (let k = 0; k < 12; k++) if (wall(x + Math.cos(k * .5236) * r, z + Math.sin(k * .5236) * r)) return r; return 3.4; };
  const firs = (lite ? [0, 1, 2, 3] : [0, 1, 2]).map(firGeo);
  for (const t of trees.filter(t => t.season === 0)) { const [name, ax, ay, fx, fy] = SWAPS[t.name], o = trees.find(q => q.name === name), k0 = t.all[0].instanceCount * (lite ? 8 : 0) || t.n * 8, c = M.trees.find(q => q.name === name).crown[3], free = Array.from({ length: t.n }, (_, i) => room(t.d[i * 8], t.d[i * 8 + 2]));
    [[1, name, o.geo, o.h, ax, ay, c], [2, 'fir', firs, FIR.height, fx, fy, 2.35]].forEach(([s, , geo, h, sx, sy, r]) => { const d = t.d.slice(); for (let i = 0; i < t.n; i++) { const j = i * 8, f = Math.min((free[i] + .7) / (r * sx * d[j + 4]), 1), v = .86 + .28 * rand(d[j], d[j + 2]); d[j + 4] *= sx * Math.max(f, .62) * (.94 + .12 * rand(d[j + 2], 3.1)); d[j + 5] *= sy * v * (.72 + .28 * f); d[j + 7] = 0; }
      const p = plant(t.name, h, geo, d.subarray(0, k0), d, s); p.src = t.d; p.on = false; for (const g of p.all) g.userData.objs.forEach(o => { o.visible = false; }); trees.push(p); }); } }
let nearTree = lite ? [20, 100, ring ? 170 : 330, 230] : [60, 420, 1e9];
// Which level every plant is drawn with. When the level of a plant in view changes, for a moment both are drawn: the leaves of the new one come one by one
// and then the old ones go (gone() of the shader); so the crown is never bald and nothing jumps. old: the level that goes, at: when it began (1/32 s)
const SWAP = 1.0;
function pack(t, i, l, leave, n) { const a = t.g[l].userData.b.array, o = n[l]++ * 8; a.set(t.d.subarray(i * 8, i * 8 + 8), o); if (t.at[i]) a[o + 7] += (leave ? 2 : 0) + 4 * t.at[i]; }
function levels(t, pick, top) {
  const now = u.uTime.value, T0 = Math.max(Math.round(now * 32), 1); let ch = false; t.at ??= new Int32Array(t.n); t.old ??= new Int8Array(t.n).fill(-1);
  for (let i = 0; i < t.n; i++) { const l = pick(i), was = t.lod[i]; if (t.at[i] && (now - t.at[i] / 32 > SWAP || l < 0)) { t.at[i] = 0; t.old[i] = -1; ch = true; } if (l === was) continue;
    ch = true; t.lod[i] = l; if (was >= 0 && l >= 0 && !jump) { t.old[i] = was; t.at[i] = T0; } else { t.old[i] = -1; t.at[i] = 0; } }
  if (!ch) return false; const n = t.g.map(() => 0); for (let i = 0; i < t.n; i++) { const l = t.lod[i], o = t.old[i]; if (l >= 0 && l <= top) pack(t, i, l, false, n); if (o >= 0 && o <= top) pack(t, i, o, true, n); }
  t.g.forEach((g, l) => upload(g, n[l])); return true; }
let swapped = false, jump = false;         // true: no soft change (the first picture, a camera that was put elsewhere)
const camWas = V3(1e9, 0, 0);
function treeLod(cam) { jump = camWas.distanceTo(cam.position) > 25; camWas.copy(cam.position);
  let any = swapped; swapped = false; const flat = lite && ring, k3 = flat ? nearTree[3] : 1e9;
  for (const t of trees) any = t.on && levels(t, i => { const o = i * 8, r = t.r * t.d[o + 5]; sph.center.set(t.d[o], t.d[o + 1] + r * .5, t.d[o + 2]); sph.radius = r * .75 + 3; const k = Math.min(r / 9, 1.4), d = cam.position.distanceTo(sph.center) - sph.radius, m = d / k;
    if (!fr.intersectsSphere(sph)) return -1; const at = m < nearTree[0] ? 0 : m < nearTree[1] ? 1 : m < nearTree[2] ? 2 : m < k3 ? 3 : 4, w = t.lod[i]; if (w >= 0 && at !== w && Math.abs(at - w) === 1) { const edge = [...nearTree.slice(0, 3), k3][Math.min(at, w)]; if (Math.abs(m / edge - 1) < .04) return w; } return at; }, 3) || any;       // 4 % of slack: no flutter at the border
  if (flat && any) { let n = 0; const a = ring.mine.userData.b.array; for (const t of trees) if (t.on) for (let i = 0; i < t.n; i++) if ((t.lod[i] === 4 || t.old[i] === 4) && n < 2048) a.set(ring.row(t, i * 8), n++ * 6); upload(ring.mine, n); }
}

// low planting: three shapes by the distance, the simplest one in the mirrors
const shrubs = Object.keys(SHRUBS).filter(k => bushes[k]?.length).map(k => { const d = new Float32Array(bushes[k]), n = d.length / 8, geo = [0, 1, 2].map(l => shrubGeo(k, l, lite)); add(inst(geo[lite ? 2 : 1], d, 8, TA), treeD, shSt); add(inst(geo[2], d, 8, TA), treeM, refl);
  return { k, d, n, g: geo.map(q => add(inst(q, new Float32Array(d.length), 8, TA, true), treeM, main, lite ? 2 : 0)), lod: new Int8Array(n).fill(-2) }; });
let nearShrub = lite ? [16, 95, 420] : [38, 170, 900];
function shrubLod(cam) {
  for (const t of shrubs) levels(t, i => { const o = i * 8, r = t.d[o + 4] * 1.1; sph.center.set(t.d[o], t.d[o + 1] + r * .4, t.d[o + 2]); sph.radius = r; const d = cam.position.distanceTo(sph.center); return d > nearShrub[2] || !fr.intersectsSphere(sph) ? -1 : d < nearShrub[0] ? 0 : d < nearShrub[1] ? 1 : 2; }, 2);
}

// grass: 11 blades a tuft
const tufts = lite ? 128 * 128 : 220 * 220, reach = lite ? 20 : 34, gu = { uGrassAt: v(new T.Vector2()), uGroundTex: v(city.tex.ground) }, grass = new T.InstancedBufferGeometry(), grassM = mat.grass(gu); { const p = []; for (let i = 0; i < (lite ? 7 : 11); i++) { const a = i * 2.4, r = .05 + .16 * ((i * .618) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r, h = .55 + .45 * ((i * .381) % 1), w = lite ? .015 : .011, c = Math.cos(a + 1.3), s = Math.sin(a + 1.3); p.push(x - c * w, 0, z - s * w, x + c * w, 0, z + s * w, x * 1.9, h, z * 1.9); }
  grass.setAttribute('position', new T.Float32BufferAttribute(p, 3)); grass.instanceCount = tufts; add(grass, grassM, main); }
const fwd = V3(); function grassPlace(cam) { cam.getWorldDirection(fwd); const y = cam.position.y, on = y < 42; grass.instanceCount = on ? tufts : 0; if (!on) return; const t = Math.min(fwd.y < -.05 ? y / -fwd.y : 60, reach), l = Math.hypot(fwd.x, fwd.z) || 1, k = Math.min(t * l, reach); gu.uGrassAt.value.set(cam.position.x + fwd.x / l * k, cam.position.z + fwd.z / l * k); }

// tower --------------------------------------------------------------------------------------------------------------
{ const tu = { uAt: v(V3(...M.tower.p)), uAtlas: v(city.tex.tower) }, m = mat.tower(tu), d = mat.depth.tower(tu), b0 = city.geo('tower.0', { position: 'p', aN: 'n', uv: 'u' }), b1 = city.geo('tower.1', { position: 'p', aN: 'n', uv: 'u' }), b2 = lite ? city.geo('tower.2', { position: 'p', aN: 'n', uv: 'u' }) : b0;
  add(b2, m, main); add(b1, m, refl); add(b1, d, [shSt, shFar]); const G = { position: 'p', aN: 'n', aC: 'c' }; add(city.geo('tower.glass', G), mat.tglass(tu), [main, refl]); add(city.geo('tower.pool', G), mat.pool(tu), main); }

// the client's towers ---------------------------------------------------------------------------------------------------
await breath(renderer); const towers = site && buildTowers({ u, mat, main, refl, ground: under, around, shSt, shFar, lite, inst }), tops = towers ? towers.towers.map(t => V3(t.x, t.top + 22, t.z)) : [];

// street lamps, lights over doors ------------------------------------------------------------------------------------
await breath(renderer);
const lights = [], PA = [['iA', 4, 0], ['iS', 3, 4], ['iId', 1, 7], ['iC', 4, 8]];
for (const l of M.lamps) { const d = city.arr(`l.${l.name}.inst`), g = inst(city.geo(`l.${l.name}`), site ? site.lamps(l.name, d) : d, 12, PA); add(g, mat.lamp, [main, refl]); add(g, mat.depth.prop, shSt);
  const hi = l.head[1] > 8; for (let i = 0; i < l.n; i++) { const o = i * 12, c = Math.cos(d[o + 3]), s = Math.sin(d[o + 3]), x = l.head[0] * d[o + 4], z = l.head[2] * d[o + 6]; if (d[o + 11] < .5) continue;
    lights.push({ p: [d[o] + c * x + s * z, d[o + 1] + l.head[1] * d[o + 5], d[o + 2] - s * x + c * z], r: hi ? 34 : 24, c: [d[o + 8], d[o + 9], d[o + 10]].map(q => q * (hi ? 125 : 52)), cone: 1, glow: hi ? 1.5 : 1.0 }); } }
if (site) lights.push(...site.lights); if (ring) lights.push(...ring.spill); { const dq = new T.Quaternion(), n = V3(), names = ['SM_Fac_DOOR', 'SM_Fac_DOORM', 'SM_Fac_HDOOR', 'SM_Fac_SHOP', 'SM_Fac_SHOPO', 'SM_Fac_GATE', 'SM_Fac_GATEG'];
  for (const [m, h, s, c] of M.ranges) { const k = names.indexOf(M.modules[m]); if (k < 0) continue; const shop = k === 3 || k === 4;
    for (let i = s; i < s + c && lights.length < 250; i++) { const o = i * 18; if (rand(HI[o], HI[o + 2]) > (shop ? .8 : k > 4 ? .35 : .6)) continue; dq.set(HI[o + 3], HI[o + 4], HI[o + 5], HI[o + 6]); n.set(0, 0, 1).applyQuaternion(dq);
      const cx = hs[h].c.x - HI[o], cz = hs[h].c.z - HI[o + 2]; if (n.x * cx + n.z * cz > 0 && k < 5) n.negate(); const w = rand(HI[o + 2], HI[o]) < .7 ? [1, .60, .28] : [.80, .95, 1], b = shop ? 9 : 4.5;
      lights.push({ p: [HI[o] + n.x * .55, HI[o + 1] + 2.45, HI[o + 2] + n.z * .55], r: shop ? 12 : 9, c: w.map(q => q * b), cone: 0, glow: .34 }); } } }
{ const n = lights.length, a = new Float32Array(n * 8), gd = new Float32Array(n * 8); lights.forEach((l, i) => { a.set([...l.p, l.r], i * 4); a.set([...l.c, l.cone], (n + i) * 4); const m = Math.max(...l.c); gd.set([...l.p, l.glow, ...l.c.map(q => q / m * (l.cone ? 2.4 : 1.6)), 1], i * 8); });
  const t = new T.DataTexture(a, n, 2, T.RGBAFormat, T.FloatType); t.needsUpdate = true; u.uLampData.value = t; u.uLampTop.value = lights.reduce((m, l) => Math.max(m, l.p[1] + l.r * (l.cone ? .053 : 1)), 0);        // a street lamp shines only down
  const cs = 4, gx = Math.ceil(W / cs), gy = Math.ceil(H / cs), b = new Uint8Array(gx * 2 * gy * 4).fill(255); u.uGrid.value.set(gx, gy, 0);
  for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) { const px = nw[0] + E[0] * (x + .5) * W / gx + S[0] * (y + .5) * H / gy, pz = nw[1] + E[1] * (x + .5) * W / gx + S[1] * (y + .5) * H / gy, near = [];
    lights.forEach((l, i) => { const d = Math.hypot(l.p[0] - px, l.p[2] - pz); if (d < l.r + cs * .75) near.push([Math.max(...l.c) * (1 - d / (l.r + cs)) ** 2 / (d * d + 9), i]); }); near.sort((p, q) => q[0] - p[0]);
    near.slice(0, 8).forEach((q, k) => { b[((y * gx * 2) + x * 2 + (k >> 2)) * 4 + (k & 3)] = q[1]; }); }
  const g = new T.DataTexture(b, gx * 2, gy, T.RGBAFormat, T.UnsignedByteType); g.needsUpdate = true; u.uLampGrid.value = g;
  add(inst(quad, gd, 8, [['iA', 4, 0], ['iC', 4, 4]]), mat.glow, [main, refl], 20); }

// signals, cars, people ----------------------------------------------------------------------------------------------
const tr = new Traffic(M, edge, ring ? (x, z) => 915 - Math.hypot(x, z) : edge), phases = new Float32Array(32), sigM = mat.signal({ uPhase: v(phases) }), sigId = (j, g) => { const q = tr.J.get(j); return q ? Math.min(q.i * 3 + Math.max(g, 0), 31) : 31; };
for (const s of M.signals) { const src = city.arr(`s.${s.name}.inst`), d = new Float32Array(s.n * 12); for (let i = 0; i < s.n; i++) { d.set(src.subarray(i * 11, i * 11 + 11), i * 12); d[i * 12 + 7] = sigId(...s.who[i]); } const g = inst(city.geo(`s.${s.name}`), d, 12, PA); add(g, sigM, [main, refl]); add(g, mat.depth.prop, shSt); }
const still = refl.children.length, MAXC = ring ? 44 : 26, farCar = 220, KIND = { bus: 1, van: 2, truck: 3, suv: 4, auto: 5 }, CA = [['iA', 4, 0], ['iC', 4, 4]], carTex = v(city.tex.cars), cars = M.cars.map((c, i) => { const g = inst(city.geo(`c.${c.name}${lite ? '.1' : ''}`, { position: 'p', aN: 'n', uv: 'u' }), new Float32Array(MAXC * 8), 8, CA, true); add(g, mat.car({ ...around?.u, uTex: carTex, uBox: v(new T.Vector4(c.x[0], c.x[1], c.w / 2, c.h)) }), [main, refl]); add(g, mat.depth.car, shDy); return g; });
const bq = new T.BufferGeometry(); bq.setAttribute('position', new T.Float32BufferAttribute([0, 0, -1, 0, 0, 1, 1, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1], 3)); const beams = inst(bq, new Float32Array(140 * 8), 8, CA, true); add(beams, mat.beam, main, 15);
tr.fill(Q.has('cars') ? +Q.get('cars') : ring ? 52 : 18); tr.crowd(Q.has('people') ? +Q.get('people') : 110); if (site && Q.get('people') !== '0') tr.guests(site.walks, site.y);
const parked = (site?.cars ?? []).map(q => ({ ...q, mi: M.cars.findIndex(c => c.name === q.name) })).filter(q => q.mi >= 0);
const folk = new People({ city, M, mat, inst, add, upload, scenes: { main, refl, shDy }, list: tr.people, lite });
const movers = refl.children.slice(still).map(o => o.geometry); if (ring) movers.push(ring.cars);        // the photographs for the glass are taken without them
function moveAll(dt) {
  const n = Math.min(Math.ceil(dt / .05), 4); for (let i = 0; i < n; i++) tr.step(dt / n);
  for (const j of tr.J.values()) j.groups.forEach((_, g) => { const k = sigId(j.id, g); if (k < 31) phases[k] = tr.phase(j, g); });
  const c = new Array(cars.length).fill(0); let b = 0, w = 0; for (const list of [parked, tr.cars]) for (const q of list) { if (q.fade <= .01 || c[q.mi] >= MAXC) continue; const hyp = Math.hypot(q.x - cam.position.x, cam.position.y, q.z - cam.position.z);
    if (ring && hyp > farCar && w < ring.max) { const m = M.cars[q.mi]; ring.cars.userData.b.array.set([q.x, 0, q.z, q.yaw, ...q.paint, q.fade * (q.brake > .5 ? -1 : 1), m.len, m.w, m.h, KIND[m.name] ?? 0], w++ * 12); if (q.name === undefined && m.name === 'auto') ring.cars.userData.b.array.set([.62, .40, .01], w * 12 - 8); }
    else { const a = cars[q.mi].userData.b.array, o = c[q.mi]++ * 8; a[o] = q.x; a[o + 1] = q.y ?? .01; a[o + 2] = q.z; a[o + 3] = q.yaw; a[o + 4] = q.paint[0]; a[o + 5] = q.paint[1]; a[o + 6] = q.paint[2]; a[o + 7] = q.fade * (q.brake > .5 ? -1 : 1); }
    if (b < 140 && hyp < 700 && !q.still) { const e = beams.userData.b.array, k = b++ * 8; e[k] = q.x; e[k + 1] = 0; e[k + 2] = q.z; e[k + 3] = q.yaw; e[k + 4] = M.cars[q.mi].x[1] - .2; e[k + 7] = q.fade * Math.min(Math.max(tr.rim(q.x + Math.cos(q.yaw) * 12, q.z - Math.sin(q.yaw) * 12) / 4, 0), 1); } }
  cars.forEach((g, i) => upload(g, c[i])); upload(beams, b); if (ring) upload(ring.cars, w);
  folk.step(dt, cam, u.uRain.value * (1 - Math.min(season.light.snow * 2, 1)));
}

// rain: drops in the air and splashes near the camera -------------------------------------------------------------------
const ru = { uBoxR: v(new T.Vector4(0, 0, 0, 30)), uPxl: v(.001) }, su = { uBoxR: v(new T.Vector4(0, 0, 0, 30)), uPxl: ru.uPxl }, card = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.instanceCount = 0; return g; };
const drops = add(card(), mat.rain(ru), main, 30), splash = add(card(), mat.splash(su), main, 25); let rainOn = Q.has('rain'), rainK = rainOn ? 1 : 0, wetK = rainK; const season = new Season(u, 0), air = makeAir({ mat, card, add, main, lite });
function rainStep(dt) {
  const a = rainK; rainK = Math.min(Math.max(rainK + (rainOn ? dt / 2.5 : -dt / 2.5), 0), 1); wetK = Math.min(Math.max(wetK + (rainOn ? dt / 5 : rainK > 0 ? 0 : -dt / 22), 0), 1); u.uRain.value = rainK * rainK * (3 - 2 * rainK); const cold = season.light.snow, w = wetK * wetK * (3 - 2 * wetK), warm = Math.min(Math.max(1 - cold * 1.6, 0), 1); u.uWet.value = w * warm; u.uPile.value = w * cold; if (a !== rainK) applyTime(time);
  const f = fwd, d = cam.position.distanceTo(ctl.target); cam.getWorldDirection(f); air(season, rainK * Math.min(Math.max(cold * 1.6 - .6, 0), 1), cam, f, d, 2 * Math.tan(cam.fov * Math.PI / 360) / pipe.size.y);      // in winter the button brings snow
  drops.instanceCount = rainK > 0 ? Math.round((lite ? 7000 : 12000) * rainK * warm) : 0; splash.instanceCount = 0; if (!drops.instanceCount) return; const S = Math.min(Math.max(d * .75, 26), 190);
  ru.uBoxR.value.set(cam.position.x + f.x * S * .5, Math.max(cam.position.y + f.y * S * .5, S * .42), cam.position.z + f.z * S * .5, S); ru.uPxl.value = 2 * Math.tan(cam.fov * Math.PI / 360) / pipe.size.y;
  if (cam.position.y < 30 && warm > .9) { splash.instanceCount = 2600; const t = Math.min(f.y < -.05 ? cam.position.y / -f.y : 22, 22), l = Math.hypot(f.x, f.z) || 1, k = Math.min(t * l, 22); su.uBoxR.value.set(cam.position.x + f.x / l * k, 0, cam.position.z + f.z / l * k, 34); }
}

// sky, camera, time --------------------------------------------------------------------------------------------------
const skyM = mat.sky({ uSkyPic: v(city.tex.sky) }); add(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), skyM, [main, refl], 10);
pipe.onCamera = c => { u.uInvVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); skyM.uniformsNeedUpdate = true; };
const cam = new T.PerspectiveCamera(32, 1, .8, 8000); cam.position.set(-150, 175, 330); const ctl = new OrbitControls(cam, canvas);
Object.assign(ctl, { enableDamping: true, dampingFactor: .07, minDistance: 9, maxDistance: 900, maxPolarAngle: 1.53, zoomToCursor: true, rotateSpeed: .55, autoRotate: true, autoRotateSpeed: .35 }); ctl.target.set(-20, 6, 8); const whole = () => { const tall = innerWidth < innerHeight; return [V3(-2, tall ? 42 : 46, 24), tall ? 237 : 233, .1134]; };      // both towers with the tips of the masts: the target, the distance, the angle
if (towers) { const [p, r, e] = whole(), h = 2.3629; ctl.target.copy(p); cam.position.set(Math.cos(h) * Math.cos(e), Math.sin(e), Math.sin(h) * Math.cos(e)).multiplyScalar(r).add(p); }
const stopSpin = () => { ctl.autoRotate = false; }; canvas.addEventListener('pointerdown', stopSpin); canvas.addEventListener('wheel', stopSpin, { passive: true });
if (matchMedia('(prefers-reduced-motion: reduce)').matches) stopSpin();
const lastSun = V3(); let time = +(Q.get('t') ?? 16.4), play = false, sunKey = V3(), region = null; const clock = $('clock'), slider = $('time');
function applyTime(t) { time = ((t % 24) + 24) % 24; setTime(time, u, look, u.uRain.value, season.light); const m = Math.round(time * 60) % 1440; clock.textContent = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (document.activeElement !== slider || play) slider.value = time; }
slider.oninput = () => { applyTime(+slider.value); };
let glide = null; clock.onclick = () => { const now = glide ? glide.a + glide.d : time, to = [11, 17.4, 20.5].find(t => t > now + .1) ?? 11; setPlay(false); let d = to - time; if (d > 12) d -= 24; if (d < -12) d += 24; glide = { a: time, d, k: 0 }; };      // day, sunset, night in turn
const setPlay = p => { play = p; $('ico').setAttribute('d', p ? 'M4 2h4v14H4zM10 2h4v14h-4z' : 'M4 2l12 7-12 7z'); }; const rb = $('rain'), setRain = r => { rainOn = r; rb.setAttribute('aria-pressed', r); }; rb.onclick = () => setRain(!rainOn); setRain(rainOn);
const ICON = ['M9 5.600a3.400 3.400 0 1 0 0 6.800a3.400 3.400 0 0 0 0-6.800zM9 1v1.800M9 15.200V17M1 9h1.800M15.200 9H17M3.340 3.340l1.300 1.300M13.360 13.360l1.300 1.300M3.340 14.660l1.300-1.300M13.360 4.640l1.300-1.300', 'M3 15.200C3.600 7 8 3 15.500 2.500 15.700 10 11.500 14.300 5 13.200M3 15.200C5.500 11.200 8 8.600 11.500 6.500', 'M9 1.200v15.600M2.240 5.100l13.520 7.800M15.760 5.100L2.240 12.900M6.900 2.700L9 4.600l2.100-1.900M6.900 15.300L9 13.400l2.100 1.900M2.300 7.900l2.700-.85-.65-2.750M15.700 7.900L13 7.050l.65-2.750M2.300 10.100l2.700.85-.65 2.750M15.700 10.100l-2.700.85.65 2.750'], DROP = $('rico').getAttribute('d'), sb = $('season');
function seasonIcon() { const n = NAMES[season.to], t = 'Season: ' + n, r = n === 'winter' ? 'Snowfall' : 'Rain'; $('sico').setAttribute('d', ICON[season.to]); sb.title = t; sb.setAttribute('aria-label', t); rb.title = r; rb.setAttribute('aria-label', r); $('rico').setAttribute('d', n === 'winter' ? 'M5 3.200a.5.5 0 1 0 .01 0M12.500 2.200a.5.5 0 1 0 .01 0M9 7.200a.5.5 0 1 0 .01 0M3.500 10.200a.5.5 0 1 0 .01 0M14.500 9.200a.5.5 0 1 0 .01 0M7 14.200a.5.5 0 1 0 .01 0M12.500 14.700a.5.5 0 1 0 .01 0' : DROP); }
sb.onclick = () => { season.next(); seasonIcon(); }; seasonIcon();
// one step of the change; true while something still changes
function seasonStep(dt) {
  const on = season.step(dt); if (on) { growU.forEach((g, i) => { g.value = season.grow(i); for (const t of trees) if (t.season === i && t.on !== g.value > .001) { t.on = !t.on; swapped = true; t.lod.fill(-2); t.old?.fill(-1); t.at?.fill(0); for (const q of t.all) q.userData.objs.forEach(o => { o.visible = t.on; }); } }); applyTime(time); }
  return !!ring?.season(season, on) || on; } $('play').onclick = () => { glide = null; setPlay(!play); };

// a storey of the towers under the finger ------------------------------------------------------------------------------
const tag = $('tag'), ray = new T.Raycaster(), m2 = new T.Vector2(); let tagOn = false, tagK = 0, barK = 1, fly = null, down = null, fingers = 0, mouse = null;
function choose(p, move = true) {
  home.close();   const was = towers.pick; towers.set(p); tagOn = !!p; tag.inert = !p; if (!p) { if (was && move && cam.position.distanceTo(ctl.target) < 50) flyTo(ctl.target.clone(), 62, .42); return; } tag.classList.remove('hint'); const t = towers.towers[p.t], w = towers.where(p); $('floor').textContent = `Floor ${p.f + 1}`;
  $('facts').textContent = `Tower ${p.t + 1} · ` + (p.f ? `${Math.round(w.y)} m high · ${AREA} m²` : 'entrance and lobby'); $('up').disabled = p.f >= t.n - 1; $('dn').disabled = p.f <= 0; if (!move) return; stopSpin();
  // fly nearer; look a little from above, not through the other tower
  const o = towers.towers[1 - p.t], d = V3().subVectors(cam.position, ctl.target), l = d.length(), fit = p.f ? cam.aspect < 1 ? 47 : 37 : cam.aspect < 1 ? 84 : 60; let h = Math.atan2(d.z, d.x); const q = Math.atan2(o.z - w.z, o.x - w.x), s = Math.atan2(Math.sin(h - q), Math.cos(h - q)); if (Math.abs(s) < .85) h = q + (s < 0 ? -.85 : .85);
  flyTo(V3(w.x, w.y + (p.f ? -1.5 : 3), w.z), p.f ? Math.min(Math.max(l, 24), fit) : Math.min(Math.max(l, 50), fit), p.f ? Math.min(Math.max(Math.asin(d.y / l), .58), .70) : Math.min(Math.max(Math.asin(d.y / l), .30), .56), h);
}
function away() {        // the storey is closed and the whole of the towers is seen, from the side we are on; the tower we leave is not behind the other one
  const p = towers.pick; if (!p) return; const w = towers.towers[p.t], o = towers.towers[1 - p.t], d = V3().subVectors(cam.position, ctl.target), q = Math.atan2(o.z - w.z, o.x - w.x); let h = Math.atan2(d.z, d.x); const s = Math.atan2(Math.sin(h - q), Math.cos(h - q)); if (Math.abs(s) < .85) h = q + (s < 0 ? -.85 : .85);
  choose(null, false); stopSpin(); flyTo(...whole(), h, 2.2);
}
function flyTo(to, r, e, h, time = 1.5) {        // a long way (away): first round the other tower, then back
  const a = cam.position, b = ctl.target, d = V3().subVectors(a, b); h ??= Math.atan2(d.z, d.x);
  fly = { a: a.clone(), b: b.clone(), h0: Math.atan2(d.z, d.x), e0: Math.asin(d.y / d.length()), r0: d.length(), h, e, r, to, time, k: 0 }; fly.h = fly.h0 + Math.atan2(Math.sin(h - fly.h0), Math.cos(h - fly.h0));
}
function flyStep(dt) { if (!fly) return; const f = fly; f.k = Math.min(f.k + dt / f.time, 1); const far = f.time > 2, k = far ? f.k * f.k * (3 - 2 * f.k) : 1 - (1 - f.k) ** 3, g = (a, b) => a + (b - a) * k, h = far ? f.h0 + (f.h - f.h0) * (1 - (1 - Math.min(f.k * 2, 1)) ** 3) : g(f.h0, f.h), e = g(f.e0, f.e), r = g(f.r0, f.r); ctl.target.lerpVectors(f.b, f.to, k); cam.position.set(Math.cos(h) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(h) * Math.cos(e) * r).add(ctl.target); if (f.k >= 1) fly = null; }
const home = towers && makeCard({ canvas, cam, ctl, towers, flyTo, stopFly: () => { fly = null; }, stopSpin, storey: p => choose(p), hint: on => { tagOn = on; tag.inert = !on; if (on) tag.classList.remove('hint'); }, glass: () => glass() });
if (towers) {
  const at = e => [e.clientX / innerWidth, 1 - e.clientY / innerHeight], bump = n => { const p = towers.pick; if (p) choose({ t: p.t, f: Math.min(Math.max(p.f + n, 0), towers.towers[p.t].n - 1) }); };
  canvas.addEventListener('pointerdown', e => { fly = null; fingers++; down = fingers === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
  const end = e => { fingers = Math.max(fingers - 1, 0); if (e.type === 'pointerup' && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9 && e.timeStamp - down.t < 600 && home.outside && !home.busy) { const q = pipe.point(...at(e), cam); if (!q || !home.tap(q)) choose(q && towers.hit(q)); } down = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });        // else the browser sends a click after the touch, and it hits what has just appeared under the finger
  canvas.addEventListener('wheel', () => { fly = null; }, { passive: true });
  canvas.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' && !e.buttons ? at(e) : null; }); canvas.addEventListener('pointerleave', () => { mouse = null; towers.over(null); });
  $('up').onclick = () => home.on ? home.bump(1) : bump(1); $('dn').onclick = () => home.on ? home.bump(-1) : bump(-1); $('shut').onclick = () => home.on ? home.leave() : away();
  addEventListener('keydown', e => { if (!towers.pick || e.target === slider) return; const b = home.on ? home.bump : bump; if (e.key === 'ArrowUp') b(1); else if (e.key === 'ArrowDown') b(-1); else if (e.key === 'Escape') { const { t, f } = towers.pick; if (!home.on) away(); else if (home.mode === 'view') home.leave(); else choose({ t, f }); } });
  const first = home.parse(Q.get('flat')); if (first) setTimeout(() => home.open(first), 500); else if (!Q.has('cam')) { tagOn = true; setTimeout(() => { if (!towers.pick) tagOn = false; }, 9000); } else tag.classList.remove('hint'); tag.hidden = false; tag.inert = true;
}
function tagStep(dt) {
  if (!towers) return; if (mouse && !home.outside) { towers.over(null); canvas.style.cursor = ''; mouse = null; } if (mouse) { ray.setFromCamera(m2.set(mouse[0] * 2 - 1, mouse[1] * 2 - 1), cam); const p = towers.ray(ray.ray.origin, ray.ray.direction); towers.over(p); canvas.style.cursor = p ? 'pointer' : ''; mouse = null; }
  const w = tagOn ? 1 : 0, g = pipe.pOut.u.uGa.value; if (tagK !== w) { tagK = Math.min(Math.max(tagK + (w ? dt : -dt) / .28, 0), 1); tag.style.opacity = g.y = tagK * tagK * (3 - 2 * tagK); }
  if (g.z !== home.k) { g.z = home.k; $('bar').style.setProperty('--k', g.z.toFixed(4)); glass(); } if (g.x !== home.bar) $('bar').style.opacity = g.x = home.bar; home.place();
}

// the sun's shadow map covers the tile, or the part of it near the camera when it is close
function shadowRegion() { if (home && !home.outside) return { x: 0, z: 0, h: 0 }; const d = cam.position.distanceTo(ctl.target); if (d > 230) return { x: 0, z: 0, h: 0 }; const h = Math.max(d * 1.35, 60); return { x: ctl.target.x, z: ctl.target.z, h }; }
let farKey = V3(); const disc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * 1000, b * 1000]);
function shadows(force) {
  if (ring && farKey.dot(sunKey.copy(u.uSunDir.value).normalize()) < .9999985 && (tick % 3 === 0 || farKey.dot(sunKey) < .999)) { farKey.copy(sunKey); pipe.fitLight(farKey, disc, towers ? 92 : 52, pipe.farCam, u.uFarMat.value); pipe.drawShadow(shFar, pipe.shadowFar, pipe.farCam); } sunKey.copy(lastSun);
  const w = shadowRegion(), moved = !region || (w.h > 0) !== (region.h > 0) || w.h > 0 && (Math.hypot(w.x - region.x, w.z - region.z) > region.h * .22 || w.h > region.h * 1.15 || w.h < region.h * .6);
  if (!force && !moved && sunKey.dot(u.uSunDir.value) > .9999985) return false; sunKey.copy(u.uSunDir.value).normalize(); lastSun.copy(sunKey); if (moved) region = { ...w, h: w.h * 1.15 };
  const c = region.h ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [region.x + a * region.h, region.z + b * region.h]) : [[0, 0], [W, 0], [W, H], [0, H]].map(([a, b]) => [nw[0] + E[0] * a + S[0] * b, nw[1] + E[1] * a + S[1] * b]);
  const tall = towers?.towers.some(t => !region.h || Math.abs(t.x - region.x) < region.h + 8 && Math.abs(t.z - region.z) < region.h + 8); pipe.fitLight(sunKey, c, tall ? 98 : 30, undefined, undefined, tops); pipe.drawShadow(shSt, pipe.shadow); return true;
}

// tablets: the mirror gets only what it can show; a dry one is the pond, and low things far from it stay below the edge
let tick = 0, shMoved = false, mirrored = null; const fr2 = new T.Frustum(), pondC = V3(-19, 0, -91), pondP = lite ? city.arr('water.p') : null, pv = new T.Vector4();
function mirrorFill(seen) {
  const on = hs.map(h => seen(h.c.x, h.c.z, h.r, 18));
  for (const m of mods) { if (!m.m2) continue; let n = 0; for (const [, h, s, k] of m.r) if (on[h]) { m.m2.userData.b.array.set(HI.subarray(s * 18, (s + k) * 18), n * 18); n += k; } upload(m.m2, n); }
  for (const t of trees) { if (!t.on) continue; let n = 0; for (let i = 0; i < t.n; i++) { const o = i * 8, r = t.r * t.d[o + 5]; if (seen(t.d[o], t.d[o + 2], r * .6, r)) t.mir.userData.b.array.set(t.d.subarray(o, o + 8), n++ * 8); } upload(t.mir, n); }
}
function mirrorAll(c) { fr2.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); mirrorFill((x, z, r, h) => { sph.center.set(x, h * .5, z); sph.radius = r + h * .5; return fr2.intersectsSphere(sph); }); }
function mirrorOnly(c, wet) {
  fr2.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const far = Math.hypot(cam.position.x - pondC.x, cam.position.z - pondC.z) + 52, low = wet ? 0 : cam.position.y / far;
  const seen = (x, z, r, h) => { sph.center.set(x, h * .5, z); sph.radius = r + h * .5; return fr2.intersectsSphere(sph) && h > (Math.hypot(x - pondC.x, z - pondC.z) - 52 - r) * low; };
  mirrorFill(seen);
  const R = pipe.refl, W2 = R.width, H2 = R.height; let a = 1, b = 1, x = 0, y = 0; if (wet) a = b = 0, x = y = 1;
  else for (let i = 0; i < pondP.length; i += 3) { pv.set(pondP[i], pondP[i + 1], pondP[i + 2], 1).applyMatrix4(pipe.reflMat); if (pv.w < .5) { a = b = 0; x = y = 1; break; } const p = pv.x / pv.w, q = pv.y / pv.w; a = Math.min(a, p); x = Math.max(x, p); b = Math.min(b, q); y = Math.max(y, q); }
  a = Math.max(Math.floor((a - .05) * W2), 0); b = Math.max(Math.floor((b - .08) * H2), 0); R.scissorTest = true; R.scissor.set(a, b, Math.max(Math.min(Math.ceil((x + .05) * W2), W2) - a, 1), Math.max(Math.min(Math.ceil((y + .08) * H2), H2) - b, 1));
}

// frame --------------------------------------------------------------------------------------------------------------
let scale = Math.min(devicePixelRatio, +(Q.get('dpr') ?? 1.5)), last = performance.now(), acc = 0, frames = 0, fps = 0, slow = 0; const stat = $('stat'), pondBox = new T.Sphere(V3(-19, -.5, -91), 52); stat.hidden = !Q.has('stat');
function size() { const w = Math.max(innerWidth, 2), h = Math.max(innerHeight, 2); renderer.setPixelRatio(scale); renderer.setSize(w, h, false); cam.aspect = w / h; if (home) home.lens(0, true); else { cam.fov = w < h ? 46 : 32; cam.updateProjectionMatrix(); } pipe.resize(Math.floor(w * scale), Math.floor(h * scale)); glass(); }
function glass() { const k = pipe.size.x / Math.max(innerWidth, 2), g = pipe.pOut.u; ['bar', 'tag', 'card'].forEach((id, i) => { const r = $(id).getBoundingClientRect(); g.uG.value[i].set((r.left + r.width / 2) * k, pipe.size.y - (r.top + r.height / 2) * k, r.width / 2 * k, r.height / 2 * k); }); g.uGk.value = k; const s = slider.getBoundingClientRect(); g.uGt.value.set((s.left + 2) * k, (s.right - 2) * k, pipe.size.y - (s.top + s.height / 2) * k); }      // the panels are drawn by the engine, see pipeline.js
addEventListener('resize', size); { const o = new ResizeObserver(glass); for (const e of [$('bar'), tag, $('card')]) o.observe(e); } size(); applyTime(time);
if (around) around.bind({ refl, u, movers, towers: towers.mirrored, onCamera: c => pipe.onCamera(c), fill: lite ? mirrorAll : null });
let rose = false; function glassStep() { const s = u.uSunDir.value, done = rose && !towers.moving; rose = towers.moving; around.step([s.x, s.y, s.z, u.uNight.value, u.uRain.value * .2, u.uLampOn.value, ...season.v, ...growU.map(g => g.value), u.uPile.value * .3], done, 2 * Math.tan(cam.fov * Math.PI / 360) / pipe.size.y); }
function frame(dt) {
  u.uTime.value += dt; if (play) applyTime(time + dt * .55); if (glide) { glide.k = Math.min(glide.k + dt / 2.6, 1); const k = glide.k, s = k * k * (3 - 2 * k); applyTime(glide.a + glide.d * s); if (k >= 1) glide = null; }
  flyStep(dt); tagStep(dt); const t = ctl.target; t.x = Math.min(Math.max(t.x, -200), 200); t.z = Math.min(Math.max(t.z, -160), 160); t.y = Math.min(Math.max(t.y, 0), towers ? 90 : 40); if (ring) ctl.maxDistance = ORBIT - Math.hypot(t.x, t.z); if (!home?.drive(dt)) ctl.update(dt); home?.lens(dt); if (cam.position.y < 1.2) cam.position.y = 1.2; cam.updateMatrixWorld();
  renderer.info.reset(); moveAll(dt); rainStep(dt); const change = seasonStep(dt); houseLod(cam); treeLod(cam); shrubLod(cam); grassPlace(cam); towers?.step(dt); towers?.clear(cam.position, dt, !!fly); if (change) farKey.multiplyScalar(tick % (lite ? 9 : 4) ? 1 : 0); const fresh = shadows((change || towers && (towers.moving || shMoved)) && (!lite || tick % 3 === 0) && (shMoved = !!towers?.moving || change, true)); towers?.shaded(fresh); if (towers?.moving) shMoved = true; tick++; if (!lite || tick & 1) pipe.drawShadow(shDy, pipe.shadowDyn);      // tablets: moving shadows and the mirror take turns
  if (around) glassStep();
  const wet = u.uWet.value > .004, pond = pipe.reflect && (wet || fr.intersectsSphere(pondBox)); u.uReflOn.value = pond ? 1 : 0; if (pond && !(lite && mirrored === wet && (tick & 1 || ring && wet && cam.position.y > 80 && tick & 2))) { mirrored = wet; pipe.drawReflection(refl, cam, wet ? 0 : -.55, lite && (c => mirrorOnly(c, wet))); }     // on a wet day the mirror is the ground
  pipe.render(main, cam, look);
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min((now - last) / 1000, .1); last = now; frame(dt); frames++; acc += dt;
  if (acc > .5) { fps = frames / acc; frames = 0; acc = 0; if (!stat.hidden) stat.textContent = `${fps.toFixed(0)} fps · ${(renderer.info.render.triangles / 1e6).toFixed(1)} M triangles · ${renderer.info.render.calls} draw calls · x${scale.toFixed(2)}`;
    slow = fps < 38 ? slow + 1 : 0; if (slow > 4 && scale > .7 && !document.hidden && !Q.has('dpr')) { scale *= .85; slow = 0; size(); } }     // a weak card gets fewer pixels
}
const jobs = [], view = (p, t) => { stopSpin(); cam.position.set(...p); ctl.target.set(...t); ctl.update(); };
if (Q.get('cam')) { const a = Q.get('cam').split(',').map(Number); view(a.slice(0, 3), a.slice(3, 6)); }
// The first frame sends all shapes and pictures to the card at once, and the screen stands still meanwhile. So the main scene goes there before it, in portions, drawn into a picture of 8 x 8 points
async function warm(s, like) {
  const rt = like.clone(), all = []; rt.setSize(8, 8); s.traverse(o => { if (o !== s && o.visible && o.geometry) all.push(o); }); for (const o of all) o.visible = false;
  try { for (const o of all) { o.visible = true; renderer.setRenderTarget(rt); renderer.render(s, cam); o.visible = false; await breath(renderer); } } finally { for (const o of all) o.visible = true; rt.dispose(); rt.depthTexture?.dispose(); renderer.setRenderTarget(null); }
}
await breath(renderer); const t1 = performance.now(); u.uReflOn.value = 1; bakeSky(renderer, { scene: shSt, isTree: o => o.material === treeD || growM.some(q => q[1] === o.material), nw, E, S, W, H, picture: city.tex.ground, u });
{ const i = NAMES.indexOf(Q.get('season')); if (i > 0) { season.go(i, 1); season.busy = 9; seasonIcon(); } }
await breath(renderer);
for (const [s, rt] of [[main, pipe.main], [refl, pipe.refl], [shSt, pipe.shadow], [shDy, pipe.shadowDyn], [shFar, pipe.shadowFar], ...around ? [[around.scene, around.twin], [around.ground, around.tmp]] : []]) renderer.setRenderTarget(rt), jobs.push(renderer.compileAsync(s, cam));     // the driver builds the shaders side by side
await Promise.all(jobs); $('pro').style.width = '94%'; if (!Q.has('cold')) await warm(main, pipe.main); const t2 = performance.now(); frame(.016); const t3 = performance.now(); $('pro').style.width = '100%'; $('load').classList.add('off'); setTimeout(() => $('load').remove(), 1000); requestAnimationFrame(loop);
if (towers) towers.flat.load().then(() => { renderer.setRenderTarget(pipe.main); const j = renderer.compileAsync(towers.flat, cam, main); renderer.setRenderTarget(null); return j; }).catch(e => console.error(e));          // the furniture comes when the city is already on the screen
// for checks from the console: NSC.time(20), NSC.view([x,y,z],[x,y,z]), await NSC.bench()
const stats = home && countStats(home);
window.NSC = { roofs: NSCroofs, ring, towers, stats, card: home, flat: (id, m, move) => home.open(home.parse(id), m, move), around, site, choose: (t, f, m) => choose(t ? { t: t - 1, f: f - 1 } : null, m), set tree(x) { nearTree = x; for (const t of trees) t.lod.fill(-2); }, trees, load: { data: t1 - t0 | 0, shaders: t2 - t1 | 0, first: t3 - t2 | 0 }, season, turn(i, now) { season.go(i, now ? 1 : 0); if (now) season.busy = 9; seasonIcon(); }, rain(r, now) { setRain(!!r); if (now) { rainK = wetK = r ? .999 : .001; } }, u, scene: main, mat, cam, ctl, pipe, look, tr, renderer, lights, M, frame, time: applyTime, view, set near(x) { nearHouse = x; }, get fps() { return fps; }, lite, bench(n = 40) { const gl = renderer.getContext(), px = new Uint8Array(4), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; frame(.016); done(); const a = performance.now(); for (let i = 0; i < n; i++) frame(.016); done(); return { ms: +((performance.now() - a) / n).toFixed(2), tris: renderer.info.render.triangles, calls: renderer.info.render.calls, size: [pipe.size.x, pipe.size.y] }; } };
