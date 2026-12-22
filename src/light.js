// Time of day -> sun or moon, sky, ambient light, exposure. Colours are linear.
const lerp = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// by the height of the sun: [height, zenith, horizon at the sun, glow at the sun, below the horizon, bounce from the ground, exposure, horizon opposite to the sun]
const K = [
  [-.22, [.0120, .0215, .058], [.040, .058, .118], [0, 0, 0], [.0085, .0130, .0300], [.0095, .0105, .0140], 2.05, [.040, .058, .118]],
  [-.10, [.036, .070, .215], [.360, .190, .205], [.42, .15, .06], [.075, .072, .130], [.018, .018, .024], 1.62, [.085, .100, .215]],
  [-.01, [.110, .190, .500], [1.02, .430, .200], [1.5, .50, .13], [.195, .160, .225], [.070, .056, .050], 1.30, [.300, .290, .470]],
  [.14, [.190, .350, .790], [1.24, .690, .330], [1.7, .72, .20], [.36, .285, .310], [.150, .115, .082], 1.30, [.58, .53, .66]],
  [.42, [.225, .550, 1.32], [1.12, 1.30, 1.52], [.45, .36, .24], [1.10, 1.44, 2.45], [.170, .150, .105], .77, [1.12, 1.30, 1.52]],
  [1.0, [.195, .520, 1.36], [1.10, 1.32, 1.62], [.32, .30, .25], [1.14, 1.52, 2.60], [.190, .170, .120], .75, [1.10, 1.32, 1.62]],
];
const SUN = [[-.05, [0, 0, 0]], [.0, [1.2, .36, .10]], [.08, [3.4, 1.42, .48]], [.16, [4.2, 2.15, 1.00]], [.24, [4.3, 2.80, 1.62]], [.5, [4.3, 3.55, 2.65]], [1, [4.4, 3.85, 3.10]]];
const pick = (T, e, i) => { let k = 0; while (k < T.length - 2 && e > T[k + 1][0]) k++; const a = T[k], b = T[k + 1], t = Math.min(Math.max((e - a[0]) / (b[0] - a[0]), 0), 1); return Array.isArray(a[i]) ? a[i].map((v, j) => lerp(v, b[i][j], t)) : lerp(a[i], b[i], t); };

// s: how much of autumn and of winter there is (season.js): the sun stays lower
export function setTime(t, u, look, rain = 0, s = { fall: 0, snow: 0 }) {
  const h = (t - 6) / 12 * Math.PI, low = 1 - .36 * s.fall - .58 * s.snow, d = [Math.cos(h), Math.sin(h) * .86 * low, Math.sin(h) * .51 + .12], n = Math.hypot(...d), e = d[1] / n;
  const v = i => pick(K, e, i), night = sm(.0, -.16, e);
  u.uZenith.value.set(...v(1)); u.uHorizon.value.set(...v(2)); u.uGlow.value.set(...v(3)); u.uVoid.value.set(...v(4)); u.uBounce.value.set(...v(5)); u.uAway.value.set(...v(7)); u.uSunAt.value.set(...d).divideScalar(n); u.uClouds.value = .74 * sm(.10, .34, e) * (1 - rain);
  if (e > -.05) { u.uSunDir.value.set(d[0] / n, Math.max(e, .035), d[2] / n).normalize(); u.uSunCol.value.set(...pick(SUN, e, 1)); }
  else { const k = sm(-.05, -.17, e); u.uSunDir.value.copy(u.uMoonDir.value); u.uSunCol.value.set(.165 * k, .235 * k, .400 * k); }
  u.uDisc.value = e > -.05 ? 1 : 0; u.uNight.value = night; u.uLampOn.value = sm(.10, -.02, e);
  u.uFog.value = lerp(.00009, .00022, sm(.5, .1, e)); u.uHaze.value = lerp(2500, 1900, sm(.5, .1, e)) * (1 - .62 * rain);
  if (s.fall > 0) { const k = s.fall * (1 - night), c = u.uSunCol.value, z = u.uZenith.value, a = u.uHorizon.value; c.set(c.x * (1 + .05 * k), c.y * (1 - .035 * k), c.z * (1 - .17 * k)); a.set(a.x * (1 + .06 * k), a.y, a.z * (1 - .07 * k)); z.multiplyScalar(1 - .06 * k); }
  if (s.snow > 0) { const k = s.snow * (1 - night), z = u.uZenith.value, a = u.uHorizon.value; z.set(z.x * (1 + .10 * k), z.y * (1 + .02 * k), z.z * (1 - .06 * k)); a.set(a.x * (1 + .02 * k), a.y * (1 + .02 * k), a.z * (1 + .04 * k)); }
  if (rain > .001) {                                                 // low grey clouds: no sun, an even light
    const day = 1 - night, grey = (q, c, m) => { const l = q.x * .25 + q.y * .6 + q.z * .15; q.lerp(q.clone().set(c[0] * l * m, c[1] * l * m, c[2] * l * m), rain * .88); };
    const nc = (d, n) => d.map((x, i) => lerp(n[i], x, day)); grey(u.uZenith.value, nc([.86, 1, 1.13], [.80, 1, 1.50]), lerp(4.4, .92, day)); grey(u.uHorizon.value, nc([.90, 1, 1.09], [.92, 1, 1.38]), lerp(2.1, .62, day)); grey(u.uAway.value, nc([.90, 1, 1.09], [.92, 1, 1.38]), lerp(2.1, .62, day)); grey(u.uVoid.value, nc([.90, 1, 1.08], [.95, 1, 1.35]), lerp(1.5, .62, day)); grey(u.uBounce.value, [.95, 1, 1], lerp(1.9, .9, day));
    u.uSunCol.value.multiplyScalar(1 - rain * .94); u.uGlow.value.multiplyScalar(1 - rain * .95); u.uFog.value *= 1 + rain * lerp(1.6, 3.2, day); }
  u.uCarOn.value = Math.max(u.uLampOn.value, rain * .75);
  look.exposure = v(6) * (1 + rain * .10) * (1 - s.snow * lerp(.20, .06, night)) * (1 + rain * s.snow * (1 - night) * .42); look.bloom = lerp(.035, .10, night); look.threshold = lerp(3.4, .75, night); look.ao = lerp(1, .85, night); look.saturation = lerp(1.04, 1.12, night); look.contrast = lerp(.10, .10, night); look.sharp = lerp(.35, .15, night); look.saturation *= 1 - .08 * rain;
}
