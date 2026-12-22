// Loads the packed piece: <name>.json (what is where) and <name>.bin (typed arrays), textures.
import * as T from '../vendor/three.module.js';
import { PALMS, palmGeo, palmSize, palmPaint } from './palm.js?v=17f33670';
import { shrubPaint } from './shrub.js?v=17f33670';
import { coldPaint } from './fir.js?v=17f33670';
const TYPES = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, i16: Int16Array };

// tools/web_site.py packs the .bin files with gzip (the first bytes tell); a server may also have unpacked them already
export const unpack = async a => a[0] === 0x1f && a[1] === 0x8b ? new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : a;

export async function loadCity(name, onProgress, lite) {
  const base = new URL('../assets/', import.meta.url);
  const meta = await (await fetch(new URL(name + '.json', base), { cache: 'no-cache' })).json();
  const res = await fetch(new URL(name + '.bin', base), { cache: 'no-cache' });
  const total = +res.headers.get('content-length') || 1.6e7, rd = res.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(got / total, 1) * .8); }
  const raw = new Uint8Array(got); let o = 0; for (const p of parts) { raw.set(p, o); o += p.length; } const all = await unpack(raw);
  const arr = k => { const v = meta.views[k]; return v && new TYPES[v[0]](all.buffer, v[1], v[2]); };
  const has = k => k in meta.views;
  // geometry from the views <name>.<suffix>; map: attribute name -> suffix
  const grown = {}; for (const t of meta.trees) if (PALMS[t.name]) Object.assign(t, palmSize(t.name));      // the palms are not taken from the file, see palm.js
  const geo = (k, map = { position: 'p', aN: 'n' }, G = T.BufferGeometry) => {
    const pm = /^t\.(.+)\.(\d)$/.exec(k); if (pm && PALMS[pm[1]]) return (grown[k] ??= palmGeo(pm[1], +pm[2], lite)).clone();
    const g = new G();
    for (const [a, s] of Object.entries(map)) { const v = meta.views[`${k}.${s}`]; if (v) g.setAttribute(a, new T.BufferAttribute(arr(`${k}.${s}`), v[3], a === 'aA' || a === 'aW' || a === 'aC' && v[0] === 'u8')); }
    if (has(k + '.i')) g.setIndex(new T.BufferAttribute(arr(k + '.i'), 1));
    return g;
  };
  const bitmap = async f => createImageBitmap(await (await fetch(new URL(f, base), { cache: 'no-cache' })).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const pixels = async f => { const b = await bitmap(f), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
  const texture = async (f, srgb = false, wrap = T.ClampToEdgeWrapping) => {
    const t = new T.Texture(await bitmap(f)); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = wrap; t.anisotropy = lite ? 2 : 8; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  };
  const layers = async (f, paint, more = 0) => {                                   // a tall picture of square layers -> texture array
    const d = await pixels(f), n = d.height / d.width + more; let a = new Uint8Array(d.data.buffer); if (more) { a = new Uint8Array(d.width * d.width * 4 * n); a.set(d.data); } paint?.(a, d.width); const t = new T.DataArrayTexture(a, d.width, d.width, n);
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = lite ? 1 : 4;
    t.generateMipmaps = true; t.needsUpdate = true; return t;
  };
  const clouds = async () => {                                           // four grey pictures one under another -> the four numbers of a point
    const p = await pixels('sky.webp'), w = p.width, h = p.height / 4, d = new Uint8Array(w * h * 4), s = new Uint32Array(p.data.buffer); for (let k = 0; k < 4; k++) for (let i = 0, o = k * w * h; i < w * h; i++) d[i * 4 + k] = s[o + i] & 255;
    const t = new T.DataTexture(d, w, h); t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  };
  const [sky, people, ground, mask, trees, cars, tower, maskPx, groundPx] = await Promise.all([clouds(), layers('people.webp'), texture(name + '_ground.webp'), texture(name + '_mask.webp'), layers('trees.webp', (d, w) => { palmPaint(d, w); shrubPaint(d, w); coldPaint(d, w); }, 2), layers('cars.webp'), texture('tower.webp', true), pixels(name + '_mask.webp'), pixels(name + '_ground.webp')]);
  onProgress(.9);
  return { meta, arr, geo, has, maskPx, groundPx, tex: { sky, people, ground, mask, trees, cars, tower } };
}
