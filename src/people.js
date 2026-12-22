// People from the skinned models: who walks how, level of detail, umbrellas in the rain.
import * as T from '../vendor/three.module.js';

function umbrella() {                                            // eight ribs, a stick; the head of its owner is at 1.7 m
  const pos = [], nor = [], N = 8, R = .56, rings = [[0, 2.13], [.30, 2.07], [.50, 1.96], [1, 1.80]].map(([r, y]) => [r * R, y]);
  const P = (r, k) => { const a = k / N * Math.PI * 2; return [r[0] * Math.cos(a), r[1], r[0] * Math.sin(a)]; }, n = (k, u) => { const a = k / N * Math.PI * 2, l = Math.hypot(1, u); return [Math.cos(a) / l, u / l, Math.sin(a) / l]; };
  for (let i = 0; i < 3; i++) for (let k = 0; k < N; k++) { const q = [P(rings[i], k), P(rings[i], k + 1), P(rings[i + 1], k + 1), P(rings[i + 1], k)], m = n(k + .5, [6, 2.6, 1.5][i]); for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(...q[j]); nor.push(...m); } }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 2, w = .009, q = [[a, 1.12], [b, 1.12], [b, 2.18], [a, 2.18]].map(([t, y]) => [Math.cos(t) * w, y, Math.sin(t) * w]); for (const j of [0, 2, 1, 0, 3, 2]) { pos.push(...q[j]); nor.push(Math.cos(a + .78), 0, Math.sin(a + .78)); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g;
}

const SKIP = ['India_woman_04'];                                // her texture does not fit the model: a blue face, patches on the clothes

export class People {
  constructor({ city, M, mat, inst, add, upload, scenes: { main, refl, shDy }, list, lite }) {
    this.list = list; this.lite = lite; this.M = M; this.upload = upload; const n = list.length, IA = [['iA', 4, 0], ['iB', 4, 4]], map = { position: 'p', aN: 'n', uv: 'u', aJ: 'j', aW: 'w' };
    const t = new T.DataTexture(city.arr('bones'), M.bones[0], M.bones[1], T.RGBAFormat, T.HalfFloatType); t.needsUpdate = true;
    const u = { uBones: { value: t }, uTex: { value: city.tex.people } }, m = mat.man(u), d = mat.depth.man(u);
    this.g = M.people.map((_, i) => [0, 1, 2].map(l => { const g = inst(city.geo(`h.${i}.${l}`, map), new Float32Array(n * 8), 8, IA, true); g.instanceCount = 0; add(g, m, main); return g; }));
    this.s = M.people.map((_, i) => { const g = inst(city.geo(`h.${i}.${lite ? 2 : 1}`, map), new Float32Array(n * 8), 8, IA, true); g.instanceCount = 0; add(g, d, shDy); add(g, m, refl); return g; });
    this.open = { value: 0 }; this.umb = inst(umbrella(), new Float32Array(n * 8), 8, IA, true); const um = mat.umbrella({ uOpen: this.open }); add(this.umb, um, [main, refl]); this.umb.instanceCount = 0;
    const cast = M.people.map((_, i) => i).filter(i => !SKIP.includes(M.people[i].name));
    list.forEach((p, i) => {                                      // a random person with a random clip
      const w = p.who = cast[i < cast.length ? i : Math.random() * cast.length | 0], C = M.people[w].clips, r = Math.random(), walk = C.filter(c => c.name.startsWith('Walk'));
      const c = p.stand ? C.find(c => c.name === (r < .5 ? 'Standing_04' : 'Standing_06')) : r < .14 ? C.find(c => c.name === 'Texting_01') : walk[Math.random() * walk.length | 0];
      p.clip = c; p.size = .95 + Math.random() * .08; p.f = Math.random() * c.n; p.rate = p.stand ? 1 : .92 + Math.random() * .16; p.v = p.stand ? 0 : c.slide[1] * p.size * p.rate; p.brolly = c.name !== 'Texting_01' && Math.random() < .72; });
  }
  step(dt, cam, rain) {
    const c = this.g.map(() => [0, 0, 0]), s = this.g.map(() => 0); let b = 0; this.open.value = rain * 1.5;
    for (const p of this.list) {
      p.f = (p.f + dt * 24 * p.rate) % p.clip.n; const r = Math.floor(p.f), v = [p.x, p.y, p.z, p.yaw + Math.PI / 2, p.clip.row + r, p.f - r, p.size, p.r];
      const d = Math.hypot(cam.position.x - p.x, cam.position.y - 1, cam.position.z - p.z), l = d < (this.lite ? 7 : 16) ? 0 : d < (this.lite ? 28 : 75) ? 1 : 2, a = this.g[p.who][l]; a.userData.b.array.set(v, c[p.who][l]++ * 8);
      if (d < 260) this.s[p.who].userData.b.array.set(v, s[p.who]++ * 8);
      if (rain > .01 && p.brolly) { v[4] = p.h; v[5] = p.h; this.umb.userData.b.array.set(v, b++ * 8); }
    }
    this.g.forEach((q, i) => q.forEach((g, l) => this.upload(g, c[i][l]))); this.s.forEach((g, i) => this.upload(g, s[i])); this.upload(this.umb, b);
  }
}
