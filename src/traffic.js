// Cars on the lanes of build/traffic.json (left-hand traffic), signals, people on the pavements. The cars live inside the tile.
const rnd = Math.random, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
class Path {
  constructor(p) { this.p = p; this.d = [0]; for (let i = 1; i < p.length; i++) this.d.push(this.d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.d.at(-1); }
  at(s) { const d = this.d, p = this.p; let a = 0, b = d.length - 1; if (s <= 0) { const k = s / (d[1] || 1); return [p[0][0] + (p[1][0] - p[0][0]) * k, p[0][1] + (p[1][1] - p[0][1]) * k]; }
    while (b - a > 1) { const m = (a + b) >> 1; if (d[m] <= s) a = m; else b = m; } const k = (s - d[a]) / ((d[b] - d[a]) || 1); return [p[a][0] + (p[b][0] - p[a][0]) * k, p[a][1] + (p[b][1] - p[a][1]) * k]; }
}
const PAINT = [[.75, .75, .73], [.70, .70, .70], [.62, .60, .56], [.03, .03, .035], [.30, .31, .33], [.42, .02, .02], [.02, .07, .28], [.55, .42, .05], [.10, .16, .12]];

export class Traffic {
  constructor(meta, edge, rim = edge) {
    this.edge = edge; this.rim = rim; this.m = meta; this.t = 0; this.lanes = new Map();       // edge(x, z): metres to the border of the piece, + inside; rim: the same for the cars
    for (const l of meta.lanes) { const q = new Path(l.p); q.id = l.id; q.cls = l.cls; q.j = l.j; q.next = l.next; q.v = l.v / 3.6; q.cars = [];
      q.a = 1e9; q.b = -1; for (let s = 0; s <= q.len; s += 1) { const c = q.at(s); if (rim(c[0], c[1]) > -1) { q.a = Math.min(q.a, s); q.b = Math.max(q.b, s); } } this.lanes.set(l.id, q); }
    const fed = new Set(); for (const l of this.lanes.values()) if (l.b > 0) for (const n of l.next) fed.add(n);
    this.entries = [...this.lanes.values()].filter(l => l.b > 3 && l.cls !== 'service' && l.j < 0 && (l.a > 1 || !fed.has(l.id)));
    this.J = new Map(meta.junctions.map((j, i) => [j.id, { ...j, i }])); this.approach = new Map();
    for (const j of this.J.values()) for (const [e, ls] of Object.entries(j.appr)) for (const id of ls) this.approach.set(id, { j, g: j.groups.findIndex(g => g.includes(e)) });
    this.cars = []; this.models = meta.cars; this.people = [];
  }
  phase(j, g) { const S = this.m.signal, one = S.green_s + S.amber_s + S.all_red_s, n = Math.max(j.groups.length, 1), t = (this.t + j.i * 7) % (one * n) - g * one; return t < 0 || t >= S.green_s + S.amber_s ? 0 : t < S.green_s ? 2 : 1; }
  spawn(lane, s) {
    const main = lane.cls === 'primary', r = rnd(); const w = main ? [['sedan', 3], ['hatch', 4], ['small', 3], ['suv', 3], ['auto', 6], ['bus', 1.6], ['van', 1.6], ['truck', 1.2]] : [['auto', 6], ['small', 2], ['hatch', 2]];
    let k = r * w.reduce((a, x) => a + x[1], 0), name = w[0][0]; for (const [n, q] of w) { if ((k -= q) <= 0) { name = n; break; } }
    const mi = this.models.findIndex(m => m.name === name), M = this.models[mi]; const own = name === 'bus';
    const c = { mi, len: M.len, lane, s, v: lane.v * .7, k: .8 + rnd() * .35, paint: name === 'auto' ? [1, 1, 1] : name === 'truck' ? [.56, .56, .55] : own ? M.color : PAINT[(rnd() * PAINT.length) | 0], next: null, brake: 0, x: 0, z: 0, yaw: 0, fade: 0 };
    this.pick(c); lane.cars.push(c); this.cars.push(c); return c;
  }
  pick(c) { const n = c.lane.next.map(i => this.lanes.get(i)).filter(Boolean); if (!n.length) { c.next = null; return; }
    const w = n.map(l => { const e = l.j >= 0 ? this.lanes.get(l.next[0]) : l; if (!e) return .001; return e.cls === 'primary' ? (c.lane.cls === 'primary' ? 9 : 3) : e.cls === 'service' ? 0 : c.len > 6 ? 0 : 1; });
    let k = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < n.length; i++) if ((k -= w[i]) <= 0) { c.next = n[i]; return; } c.next = n[0]; }
  fill(n) { this.want = n; for (let i = 0; i < 400 && this.cars.length < n; i++) { const ls = this.pool ??= [...this.lanes.values()].filter(l => l.j < 0 && l.b > 12 && l.cls !== 'service').map(l => [l, (l.b - l.a) * ({ primary: 1, secondary: .8, trunk: 1, tertiary: .35 }[l.cls] ?? .10)]), all = ls.reduce((a, q) => a + q[1], 0); let k = rnd() * all; const l = (ls.find(q => (k -= q[1]) <= 0) ?? ls[0])[0], s = l.a + 3 + rnd() * Math.max(l.b - l.a - 10, 0); if (l.cars.every(c => Math.abs(c.s - s) > 14)) this.spawn(l, s); } }
  step(dt) {
    this.t += dt; if (this.cars.length < this.want && rnd() < dt * 1.2) { const l = this.entries[(rnd() * this.entries.length) | 0]; if (l && (l.cls === 'primary' || rnd() < (this.rim === this.edge ? .25 : .4))) { const s = Math.max(l.a - 2, 0); if (l.cars.every(c => c.s - s > 16)) this.spawn(l, s); } }
    for (const l of this.lanes.values()) if (l.cars.length > 1) l.cars.sort((a, b) => b.s - a.s);
    for (const c of this.cars) {
      const l = c.lane, i = l.cars.indexOf(c); let gap = 1e3, lv = 0;
      if (i > 0) { const f = l.cars[i - 1]; gap = f.s - c.s - (f.len + c.len) / 2; lv = f.v; }
      else { let q = c.next, off = l.len - c.s; for (let k = 0; k < 2 && q; k++) { const f = q.cars.at(-1); if (f) { gap = off + f.s - (f.len + c.len) / 2; lv = f.v; break; } off += q.len; q = q.next.length === 1 ? this.lanes.get(q.next[0]) : null; } }
      const stop = l.len - c.s - c.len / 2 - 1.2, ap = this.approach.get(l.id);
      if (ap && stop > -1.5 && l.b > l.len - 2) {
        let hold = false; if (ap.j.signal) { const p = this.phase(ap.j, ap.g); hold = p === 0 || p === 1 && stop > c.v * 1.2; }
        const turn = c.next && (() => { const e = this.lanes.get(c.next.next[0]); return e && (e.cls !== l.cls || l.cls !== 'primary'); })();
        if (!hold && turn && stop < 14) for (const o of this.cars) if (o !== c && o.lane !== l && o.lane.cls === 'primary' && o.v > .8) { const dx = ap.j.p[0] - o.x, dz = ap.j.p[1] - o.z, d = Math.hypot(dx, dz); if (d < 9 || d < 30 && dx * Math.cos(o.yaw) - dz * Math.sin(o.yaw) > 0) { hold = true; break; } }
        if (hold && stop < gap) { gap = Math.max(stop, .1); lv = 0; } }
      let v0 = l.v * c.k; if (l.j >= 0 && c.next && c.lane.cls !== 'primary') v0 = 3.5; if (l.j >= 0) { const a = l.p[0], b = l.p[1], y = l.p.at(-2), z = l.p.at(-1); const tn = Math.abs(((Math.atan2(z[1] - y[1], z[0] - y[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]) + 9.4248) % 6.2832) - 3.1416); if (tn > .5) v0 = Math.min(v0, 4.2); }
      const s0 = 2, want = s0 + Math.max(0, c.v * 1.3 + c.v * (c.v - lv) / (2 * Math.sqrt(1.6 * 2.6))); const a = 1.6 * (1 - (c.v / v0) ** 4 - (want / Math.max(gap, .15)) ** 2); c.a = clamp(a, -7, 1.6);
    }
    for (const c of this.cars) { c.v = Math.max(0, c.v + c.a * dt); c.s += c.v * dt; c.brake += ((c.a < -.7 || c.v < .15 ? 1 : 0) - c.brake) * Math.min(dt * 8, 1);
      while (c.s > c.lane.len && c.next) { c.s -= c.lane.len; c.lane.cars.splice(c.lane.cars.indexOf(c), 1); c.lane = c.next; c.lane.cars.push(c); this.pick(c); }
      const o = c.len * .3, f = this.pose(c, o), b = this.pose(c, -o); c.x = (f[0] + b[0]) / 2; c.z = (f[1] + b[1]) / 2; c.yaw = Math.atan2(-(f[1] - b[1]), f[0] - b[0]);
      c.fade = clamp((this.rim(c.x, c.z) - c.len * .45) / 2.5, 0, 1); if (!c.next && c.s > c.lane.len - 4) c.fade = Math.min(c.fade, clamp((c.lane.len - c.s) / 4, 0, 1));
      if (c.s >= c.lane.b && (c.fade <= 0 || c.s > c.lane.len) || !c.next && c.s >= c.lane.len - .2) c.dead = true; }
    if (this.cars.some(c => c.dead)) { for (const c of this.cars) if (c.dead) c.lane.cars.splice(c.lane.cars.indexOf(c), 1); this.cars = this.cars.filter(c => !c.dead); }
    for (const p of this.people) { p.s += p.dir * p.v * dt; if (p.s < 1 || p.s > p.w.len - 1) { p.dir *= -1; p.s = clamp(p.s, 1, p.w.len - 1); } if (p.stand) { const a = p.w.at(p.s), b = p.w.at(p.s + .6); p.x = a[0] - (b[1] - a[1]) / .6 * p.off; p.z = a[1] + (b[0] - a[0]) / .6 * p.off; continue; } const a = p.w.at(p.s), b = p.w.at(p.s + p.dir * .6), dx = (b[0] - a[0]) / .6, dz = (b[1] - a[1]) / .6; const yaw = Math.atan2(-dz, dx); let d = yaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(dt * 5, 1); p.x = a[0] - dz * p.off * p.dir; p.z = a[1] + dx * p.off * p.dir; }
  }
  pose(c, o) { const s = c.s + o; if (s > c.lane.len && c.next) return c.next.at(Math.min(s - c.lane.len, c.next.len)); if (s < 0 && c.prev) return c.prev; return c.lane.at(s); }
  // people at the towers (yard.js): ways of points, some walk, some stand and talk
  guests(ways, y) { for (const q of ways) { const w = new Path(q.p), man = o => this.people.push({ w, s: 0, dir: 1, stand: false, v: 1, off: 0, r: Math.random(), h: Math.random(), yaw: 0, x: 0, z: 0, y, ...o }); for (let i = 0; i < (q.n ?? 0); i++) man({ s: (i + .5) / q.n * w.len, dir: i & 1 ? -1 : 1, off: .1 + Math.random() * .25 }); for (const [s, off, yaw] of q.stand ?? []) man({ s: Math.min(Math.max(s * w.len, 1.01), w.len - 1.01), off, yaw, stand: true }); } }
  crowd(n) { const W = []; for (const w of this.m.walks) { const main = w.cls === 'primary', o = main ? w.w / 2 + Math.max(w.side, 1) / 2 + .15 : w.w / 2 - .35; for (const sd of [-1, 1]) { let run = []; const P = new Path(w.p); for (let s = 0; s < P.len; s += 1.5) { const a = P.at(s), b = P.at(Math.min(s + .5, P.len)), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const q = [a[0] - dz / l * o * sd, a[1] + dx / l * o * sd]; if (this.edge(q[0], q[1]) > 1.2) run.push(q); else { if (run.length > 12) W.push([run, main]); run = []; } } if (run.length > 12) W.push([run, main]); } }
    const list = W.map(([p, m]) => { const q = new Path(p); q.main = m; return q; }); const tot = list.reduce((a, w) => a + w.len * (w.main ? 1.6 : 1), 0);
    for (let i = 0; i < n && list.length; i++) { let k = rnd() * tot, w = list[0]; for (const q of list) if ((k -= q.len * (q.main ? 1.6 : 1)) <= 0) { w = q; break; } this.people.push({ w, s: rnd() * w.len, dir: rnd() < .5 ? -1 : 1, stand: w.main && rnd() < .16, v: 1, off: (rnd() - .35) * (w.main ? .8 : .5), r: rnd(), h: rnd(), yaw: rnd() * 6.28, x: 0, z: 0, y: w.main ? .15 : .01 }); } }
}
