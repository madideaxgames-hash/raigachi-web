// The flats of the two towers: numbers, sides, sizes, the plan of the balcony and what is sold.
// Used by the city (towers.js, card.js) and by the table (crm.html), so nothing of the 3D is imported here.
export const R = 6.5, AX = 4.5, AZ = 2, PER = 4 * AX + 4 * AZ + 2 * Math.PI * R;          // a storey: a rounded 22 x 17 m rectangle, the length of its edge
export const FLOORS = [25, 20];                                                          // the ground floor is the lobby
export const STATUS = { available: 'Available', reserved: 'Reserved', sold: 'Sold' };
// Four mirror copies of one flat (flat.js): 0: x+ z+, 1: x- z+, 2: x+ z-, 3: x- z-; x looks east, z south. Doors are numbered clockwise from the north-east
export const DOORS = [2, 0, 1, 3], SIDE = ['South-east', 'South-west', 'North-east', 'North-west'], SIGN = [[1, 1], [-1, 1], [1, -1], [-1, -1]], TURN = [0, 1, 3, 2];
export const number = (f, q) => (f + 1) * 100 + DOORS.indexOf(q) + 1, idOf = p => `${p.t + 1}-${number(p.f, p.q)}`;
export function parse(id) { const m = /^([12])-(\d{3,4})$/.exec(id ?? ''); if (!m) return null; const t = m[1] - 1, f = Math.floor(m[2] / 100) - 1, d = m[2] % 100; return f > 0 && f < FLOORS[t] && d > 0 && d < 5 ? { t, f, q: DOORS[d - 1] } : null; }
export const ALL = FLOORS.flatMap((n, t) => Array.from({ length: (n - 1) * 4 }, (_, i) => ({ t, f: 1 + (i >> 2), q: DOORS[i & 3] })));

// a point of the edge by its share of the length: x, z and the direction outwards
export function outline(s) {
  let l = ((s % 1) + 1) % 1 * PER; const arc = Math.PI * R / 2, a = (cx, cz, f) => [cx + R * Math.cos(f), cz + R * Math.sin(f), Math.cos(f), Math.sin(f)];
  if (l < 2 * AZ) return [AX + R, -AZ + l, 1, 0]; l -= 2 * AZ; if (l < arc) return a(AX, AZ, l / R); l -= arc;
  if (l < 2 * AX) return [AX - l, AZ + R, 0, 1]; l -= 2 * AX; if (l < arc) return a(-AX, AZ, Math.PI / 2 + l / R); l -= arc;
  if (l < 2 * AZ) return [-AX - R, AZ - l, -1, 0]; l -= 2 * AZ; if (l < arc) return a(-AX, -AZ, Math.PI + l / R); l -= arc;
  if (l < 2 * AX) return [-AX + l, -AZ - R, 0, -1]; l -= 2 * AX; return a(AX, -AZ, Math.PI * 1.5 + l / R);
}
// the wave of the balconies, the same as in the shader of towers.js: the width in metres is 1.85 + wave, wooden battens stand where the wave is over .28
export const S0 = AZ / PER, wave = (s, f) => Math.sin(2 * Math.PI * (2 * s + f * .052)), from = q => S0 + TURN[q] / 4;
export function balcony(f, q, n = 48) {
  const inner = [], outer = [], battens = []; for (let i = 0; i <= n; i++) { const s = from(q) + i / n / 4, [x, z, a, b] = outline(s), w = 1.85 + wave(s, f); inner.push([x, z]); outer.push([x + a * w, z + b * w]); }
  const N = 168; for (let i = Math.ceil(from(q) * N); i < (from(q) + .25) * N; i++) { const s = (i + .5) / N, k = wave(s, f); if (k > .28) { const [x, z, a, b] = outline(s); battens.push([x + a * (1.60 + k), z + b * (1.60 + k), x + a * (1.80 + k), z + b * (1.80 + k)]); } }
  const p = [...inner, ...outer.slice().reverse()]; let m = 0; p.forEach(([x, z], i) => { const [a, b] = p[(i + 1) % p.length]; m += x * b - a * z; }); return { inner, outer, battens, area: Math.abs(m) / 2 };
}
// the best place to stand on the balcony: wide and with no battens in front; bad(s): what else speaks against it; s: share of the edge
export function stand(f, q, bad = () => 0) {
  let best = null; for (let i = 0; i <= 60; i++) { const s = from(q) + .006 + i / 60 * .238; let near = 1; for (let k = -10; k <= 10; k++) if (wave(s + k * .003, f) > .27) near = Math.min(near, Math.abs(k) / 10); const w = 1.85 + wave(s, f), mark = near * 3.4 + Math.min(w, 1.9) - Math.abs(i / 60 - .5) * .5 - bad(s); if (!best || mark > best.mark) best = { s, w, mark }; } return best;
}

const base = new URL('../assets/', import.meta.url), list = (a, e = 'and') => a.length > 1 ? `${a.slice(0, -1).join(', ')} ${e} ${a.at(-1)}` : a[0];
export const loadPlan = () => fetch(new URL('plan.json', base), { cache: 'no-cache' }).then(r => r.json());        // rooms and their areas: tools/web_plan.py
export const loadTable = () => fetch(new URL('flats.json', base), { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });     // status and price: the table, crm.html
export const planPicture = new URL('plan.webp', base).href;
// what is said about a flat; only what the model really has
export function describe({ t, f, q }, high) {
  const south = q < 2, east = !(q & 1), other = t === 0 ? east : !east;
  const see = south ? ['the garden', 'the city'] : ['the main road', high > 15 ? 'the lake' : 'the houses across it']; if (other) see.push(`Tower ${2 - t}`);
  return `Two bedrooms and a living room with an open kitchen. The windows face ${south ? 'south' : 'north'} and ${east ? 'east, so the sun comes in the morning' : 'west, so the sun comes in the evening'}. From ${Math.round(high)} m above the ground the balcony looks at ${list(see)}.`;
}
