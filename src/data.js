// Loads the packed piece: <name>.json (what is where) and <name>.bin (typed arrays), textures.
import * as T from '../vendor/three.module.js';
const TYPES = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, i16: Int16Array };

// tools/web_site.py packs the .bin files with gzip (the first bytes tell); a server may also have unpacked them already
export const unpack = async a => a[0] === 0x1f && a[1] === 0x8b ? new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : a;

// palms: the stalk of a frond was packed as one leaf too, a flat striped sheet 4-8 m long across the crown; the real leaves are all of one length
function noStalks(g) {
  const P = g.attributes.position, A = g.attributes.aA, I = g.index.array, len = [], d = (i, j) => Math.hypot(P.getX(i) - P.getX(j), P.getY(i) - P.getY(j), P.getZ(i) - P.getZ(j));
  for (let t = 0; t < I.length; t += 3) len.push(A.getZ(I[t]) < .5 ? 0 : Math.max(d(I[t], I[t + 1]), d(I[t + 1], I[t + 2]), d(I[t + 2], I[t])));
  const s = len.filter(x => x).sort((a, b) => a - b), top = s[s.length >> 1] * 1.9; len.forEach((l, t) => { if (l > top) I[t * 3 + 1] = I[t * 3 + 2] = I[t * 3]; });
}

export async function loadCity(name, onProgress, lite) {
  const base = new URL('../assets/', import.meta.url);
  const meta = await (await fetch(new URL(name + '.json', base))).json();
  const res = await fetch(new URL(name + '.bin', base));
  const total = +res.headers.get('content-length') || 1.6e7, rd = res.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(got / total, 1) * .8); }
  const raw = new Uint8Array(got); let o = 0; for (const p of parts) { raw.set(p, o); o += p.length; } const all = await unpack(raw);
  const arr = k => { const v = meta.views[k]; return v && new TYPES[v[0]](all.buffer, v[1], v[2]); };
  const has = k => k in meta.views;
  // geometry from the views <name>.<suffix>; map: attribute name -> suffix
  const geo = (k, map = { position: 'p', aN: 'n' }, G = T.BufferGeometry) => {
    const g = new G();
    for (const [a, s] of Object.entries(map)) { const v = meta.views[`${k}.${s}`]; if (v) g.setAttribute(a, new T.BufferAttribute(arr(`${k}.${s}`), v[3], a === 'aA' || a === 'aW' || a === 'aC' && v[0] === 'u8')); }
    if (has(k + '.i')) g.setIndex(new T.BufferAttribute(arr(k + '.i'), 1));
    if (/^t\..*(Cocos|Roystonea)/.test(k)) noStalks(g);
    return g;
  };
  const bitmap = async f => createImageBitmap(await (await fetch(new URL(f, base))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const pixels = async f => { const b = await bitmap(f), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
  const texture = async (f, srgb = false, wrap = T.ClampToEdgeWrapping) => {
    const t = new T.Texture(await bitmap(f)); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = wrap; t.anisotropy = lite ? 2 : 8; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  };
  const layers = async f => {                                   // a tall picture of square layers -> texture array
    const d = await pixels(f), n = d.height / d.width, t = new T.DataArrayTexture(new Uint8Array(d.data.buffer), d.width, d.width, n);
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = lite ? 1 : 4;
    t.generateMipmaps = true; t.needsUpdate = true; return t;
  };
  const [people, ground, mask, trees, cars, tower, maskPx, groundPx] = await Promise.all([layers('people.webp'), texture(name + '_ground.webp'), texture(name + '_mask.webp'), layers('trees.webp'), layers('cars.webp'), texture('tower.webp', true), pixels(name + '_mask.webp'), pixels(name + '_ground.webp')]);
  onProgress(.9);
  return { meta, arr, geo, has, maskPx, groundPx, tex: { people, ground, mask, trees, cars, tower } };
}
