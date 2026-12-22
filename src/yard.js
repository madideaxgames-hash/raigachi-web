// The ground at the towers: a drive with canopies at the doors, a pool with a fountain, a garden path, benches, lamps, a few people and cars.
// Everything is in the site's own metres: a along the main road, b away from it.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT, WATER } from './glsl.js?v=1bc64950';
import { plant } from './shrub.js?v=1bc64950';

export const Y = .16;
// beds: middle, half size. The first is the green strip between the drive and the pavement, the last the garden behind the towers
export const BEDS = [[-1.5, 5.5, 28.6, .95], [-1, 30, 4.3, 9], [-34.5, 25.6, 2.6, 12.4], [31.8, 26.6, 2.4, 12.4], [-20, 40.5, 11, 3.2], [16, 41.6, 11, 2.4], [15, 51.5, 21, 6.6]];
export const PALMS = [-28.5, -25.6, -12.4, -8, -2.4, 3.2, 9.4, 24, 26.4].map(a => [a, 5.5]);
export const TREES = [[-1, 26, .95], [-2, 34, 1.1], [-34.5, 18, .8], [-34.5, 30, .9], [-27, 40.5, .8], [-14, 41, .75], [32, 21, .8], [31.8, 33, .9], [7.6, 48.3, .9], [22.6, 48.4, .95], [33.4, 53, .85], [1.4, 55.6, .9], [27.6, 56, .8]];
const POOL = [-1, 15, 4.3, 2.5], CANOPY = [[-19, 10.0, 5.6, 4.6], [17, 13.7, 4.4, 5.0]], ARC = [15, 44.9, 15.5, 8.2], NOOK = [15, 53.1, 2.7];
const onPath = (a, b, m = 0) => { const q = Math.hypot((a - ARC[0]) / ARC[2], (b - ARC[1]) / ARC[3]); return b > 44 && (Math.abs(q - 1) * 9 < .85 + m || Math.hypot(a - NOOK[0], b - NOOK[1]) < NOOK[2] + m); };
export const planting = rand => { const s = plant(BEDS, TREES, rand); for (const k in s) { const q = s[k], o = []; for (let i = 0; i < q.length; i += 4) if (!onPath(q[i], q[i + 1], .45)) o.push(q[i], q[i + 1], q[i + 2], q[i + 3], Y); s[k] = o; }
  for (const [a, b] of [[-26.2, 12.6], [-11.9, 12.6], [11.2, 12.7], [22.8, 12.7]]) for (const [x, y, k] of [[0, 0, 1.15], [.38, .2, .8], [-.3, .32, .8]]) (s.round ??= []).push(a + x, b + y, k, k * .9, Y + .5); return s; };
/** lamps under the canopies and in the garden: [a, b, height, reach, strength] */
export const LAMPS = [[-19, 8.6, 4.05, 12, 34], [17, 11.6, 4.05, 12, 34], [15, 53, 2.6, 9, 9]];
/** small lights in the grass that shine up into the crowns: [a, b] */
export const UPLIGHTS = [[-1, 27.6], [-2, 32.6], [-27, 39.2], [-14, 39.8], [7.6, 49.6], [22.6, 49.7], [33.4, 51.8], [1.4, 54.3], [27.6, 54.8], [-33, 18], [30.6, 21], [30.4, 33]];
export const CARS = [{ name: 'sedan', a: -18.2, b: 9.1, paint: [.03, .03, .035] }, { name: 'suv', a: 6.4, b: 9.2, paint: [.72, .72, .70] }];
/** walks: the points of a way and who walks there; stand: [part of the way, aside, turn] */
const arc = Array.from({ length: 15 }, (_, i) => { const t = Math.PI - i / 14 * Math.PI; return [ARC[0] + Math.cos(t) * ARC[2], ARC[1] + Math.sin(t) * ARC[3]]; });
export const WALKS = [{ p: [[-30, 11.2], [25.5, 11.2]], n: 4 }, { p: [[-6.6, 12], [-6.25, 21], [-6.25, 40], [-5.6, 44.4], [-.4, 45]], n: 3 }, { p: [[4.5, 12], [4.3, 19], [4.3, 40.4], [6, 44.5], [29, 44.5]], n: 3 }, { p: arc, n: 4 },
  { p: [[-14, 12.4], [-10, 12.4]], stand: [[.1, -.45, 1.4], [.1, .45, -1.7]] }, { p: [[4.6, 12], [4.6, 18]], stand: [[.35, 0, 3.0], [.55, .3, 2.2]] }, { p: [[12.6, 51.6], [17.4, 51.6]], stand: [[.3, 0, .2], [.5, .35, 2.9]] }];

const YARD_V = HEAD + `uniform vec4 uAx; in vec3 position; out vec3 vP; out vec2 vQ; void main(){ vQ=position.xz; vP=vec3(position.x*uAx.x+position.z*uAx.z,position.y,position.x*uAx.y+position.z*uAx.w); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const N3 = q => q.map(x => x.toFixed(2)).join(',');
const YARD_F = HEAD + LIGHT + WATER + `in vec3 vP; in vec2 vQ; uniform vec4 uBeds[7], uAx; out vec4 o;
float rbox(vec2 p, vec2 h, float r){ vec2 e=abs(p)-h+r; return length(max(e,0.))+min(max(e.x,e.y),0.)-r; }
void main(){ float px=length(fwidth(vP.xz)), d=1e3; vec2 pq=vQ-vec2(${N3(POOL.slice(0, 2))}), ph=vec2(${N3(POOL.slice(2))});
  if(all(lessThan(abs(pq),ph))){ o=vec4(pool(pq,ph,vP,uAx),1.); return; }
  for(int i=0;i<7;i++){ vec4 b=uBeds[i]; d=min(d,rbox(vQ-b.xy,b.zw,min(min(b.z,b.w),3.))); }
  if(vQ.y>44.){ vec2 q=(vQ-vec2(${N3(ARC.slice(0, 2))}))/vec2(${N3(ARC.slice(2))}); d=max(d,.85-min(abs(length(q)-1.)*9.,length(vQ-vec2(${N3(NOOK.slice(0, 2))}))-${(NOOK[2] - .85).toFixed(2)})); }
  // the drive: a lane in front of the doors and two ways to the road
  float dl=min(rbox(vQ-vec2(-1.5,8.6),vec2(35.,2.05),1.9),min(rbox(vQ-vec2(-34.,5.4),vec2(2.5,5.2),1.),rbox(vQ-vec2(31.,5.4),vec2(2.5,5.2),1.)));
  vec3 c, e=vec3(0); float rough=.75; bool lane=dl<0.; vec2 sz=lane?vec2(.42,.21):vec2(1.8,.6), q=(lane?vQ.yx:vQ)/sz; q.x+=(lane?.5:.37)*floor(q.y); vec2 j=(.5-abs(fract(q)-.5))*sz; float joint=1.-smoothstep(.008,.008+max(px,.012),min(j.x,j.y)), id=mix(h1(floor(q)),.5,clamp(px*(lane?4.:1.),0.,1.));
  c=(lane?vec3(.150,.143,.138):vec3(.40,.375,.34))*(.88+.22*id)*(.9+.2*fbm3(vP.xz*.5))*(1.-.45*joint*(1.-clamp(px*6.,0.,1.)));
  if(!lane&&d>0.){ vec2 g=vQ-vec2(${N3(NOOK.slice(0, 2))}); float r=length(g); if(r<${(NOOK[2] + .1).toFixed(1)}&&vQ.y>44.){ float w=fract(g.x*6.5); c=vec3(.36,.25,.16)*(.92+.16*h1(vec2(floor(g.x*6.5),floor(g.y/1.8))))*mix(1.,.75+.25*smoothstep(0.,.12,w),1.-smoothstep(.02,.2,px*6.5)); } }      // a wooden deck in the garden
  c=mix(c,vec3(.62,.60,.56),1.-smoothstep(.10,.10+px,abs(dl)));
  float kerb=1.-smoothstep(.16,.16+px,abs(d)); if(d<0.){ float n=fbm(vP.xz*.35), h=vn(vP.xz*9.); c=mix(vec3(.085,.135,.028),vec3(.15,.185,.050),n)*(.75+.5*mix(.5,h,clamp(1.-px*5.,0.,1.))); rough=.95; } c=mix(c,vec3(.55,.52,.48),kerb);
  if(uLampOn>.004){ float k=max(abs(pq.x)-ph.x,abs(pq.y)-ph.y)-.5; e=c*uLampOn*(vec3(1.,.60,.28)*(exp(-abs(d)*(d<0.?2.4:1.15))*1.5+exp(-abs(dl)*2.2)*.35)+vec3(.45,.85,1.)*exp(-max(k,0.)*.9)*.55); }      // light lines under the kerbs
  vec3 l=lit(vP,Surf(c,vec3(0,1,0),rough,.2,1.,0.,e)); if(uWet>.004&&d>0.&&uReflOn>.5){ vec3 V=normalize(cameraPosition-vP); float f=.08+.8*pow(1.-max(V.y,0.),4.); l=mix(l,mirror(vP,vec2(vn(vP.xz*3.)-.5)*.02,1.6),clamp(f*uWet,0.,.75)); } o=vec4(l,1.); }`;

// things that stand there. aN.w: 0 stone, 1 metal, 2 wood, 3 a lamp, 4 a low green roof, 5 glass of the doors; aC.a: light of its own at night
const THING_V = HEAD + `uniform vec4 uAx; in vec3 position; in vec4 aN, aC; out vec3 vP, vN, vL; flat out vec4 vC; flat out int vK; void main(){ vL=position; vP=vec3(position.x*uAx.x+position.z*uAx.z,position.y,position.x*uAx.y+position.z*uAx.w); vec3 n=aN.xyz/127.; vN=vec3(n.x*uAx.x+n.z*uAx.z,n.y,n.x*uAx.y+n.z*uAx.w); vC=vec4(aC.rgb*aC.rgb,aC.a); vK=int(aN.w+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const THING_F = HEAD + LIGHT + `in vec3 vP, vN, vL; flat in vec4 vC; flat in int vK; out vec4 o;
void main(){ vec3 N=normalize(vN), c=vC.rgb; if(dot(N,cameraPosition-vP)<0.) N=-N; float rough=.8, spec=.2, px=length(fwidth(vL.xz)); if(vK==1){ rough=.4; spec=.7; } else if(vK==0) c*=.92+.14*fbm3(vL.xz*.8+vL.y);
  else if(vK==2){ float w=fract(vL.x*7.); c*=(.88+.22*h1(vec2(floor(vL.x*7.),3.)))*mix(1.,.72+.28*smoothstep(0.,.14,w),1.-smoothstep(.02,.2,px*7.)); } else if(vK==4) c=mix(vec3(.10,.15,.035),vec3(.20,.22,.06),vn(vL.xz*2.3))*(.75+.5*vn(vL.xz*11.));
  if(vK==5){ vec3 V=normalize(cameraPosition-vP), R=reflect(-V,N); float f=.16+.7*pow(1.-max(dot(N,V),0.),4.), y=clamp((vL.y-.2)/3.,0.,1.); vec3 hall=mix(vec3(.62,.30,.11),vec3(1.,.60,.27),smoothstep(.02,.9,y))*uLampOn*.26+(uHorizon+uZenith)*.032*(1.2-y*.6); vec3 sky=mix(uZenith,uHorizon*.75,smoothstep(.9,.55,y+R.y*.5)); sky=mix(sky,sky*vec3(.30,.31,.30),smoothstep(.62,.40,y+R.y*.4)); o=vec4(hall+sky*f,1.); return; }
  vec3 e=vC.rgb*vC.a*uLampOn*(vK==3?vec3(16.,10.5,5.6):vec3(1.5,.95,.52)); if(vK==3) c=vec3(.7,.68,.62); o=vec4(lit(vP,Surf(c,N,rough,spec,1.,0.,e)),1.); }`;
// the water of the fountain: a flat plume that turns to the camera. aW: middle (x, z), height, half width
const JET_V = HEAD + `uniform vec4 uAx; in vec2 position; in vec4 iA; out vec2 vU; out vec3 vP; flat out float vS; void main(){ vec3 p=vec3(iA.x*uAx.x+iA.y*uAx.z,${(Y - .13).toFixed(2)},iA.x*uAx.y+iA.y*uAx.w), r=normalize(vec3(cameraPosition.z-p.z,0.,p.x-cameraPosition.x)); vU=vec2(position.x,position.y*.5+.5); vS=iA.x*1.7; p+=r*position.x*iA.w; p.y+=vU.y*iA.z; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const JET_F = HEAD + LIGHT + `in vec2 vU; in vec3 vP; flat in float vS; out vec4 o; void main(){ float x=abs(vU.x), y=vU.y, t=uTime; float up=vn(vec2(vU.x*9.+vS*7.,y*5.-t*7.)), dn=vn(vec2(vU.x*13.+vS*3.,y*4.+t*5.));
  float core=smoothstep(.13+.10*y,.03,x)*(.55+.65*up)*smoothstep(1.,.86,y), top=.93-x*x*1.15, fall=smoothstep(.02,.22,x)*smoothstep(1.,.55,x)*smoothstep(top,top-.12,y)*smoothstep(-.05,.5,y+.25)*pow(dn,1.6)*1.1, foot=smoothstep(.16,.0,y)*smoothstep(1.,.2,x)*(.4+.6*up);
  float a=clamp(core*.85+fall*.62+foot*.5,0.,.92); if(a<.01) discard; float sh=sunShadow(vP,vec3(0.,1.,0.)); vec3 c=mix(uHorizon,uZenith,.4)*uAmb.x*.62+uSunCol*sh*.36+vec3(.62,.92,1.)*uLampOn*(1.25*exp(-y*1.5)+.25); o=vec4(c*a,a); }`;

export function buildYard({ mat, ax, main, ground, refl, shSt, ball, inst, lite }) {
  const v = x => ({ value: x }), two = { side: T.DoubleSide }, put = (g, m, scenes, order = 0) => { g.boundingSphere = ball; for (const s of [scenes].flat()) { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; s.add(o); } };
  { const p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d); for (const [a, c, d, e, y] of [[-38, 35, 4.45, 45, Y], [-6, 36, 45, 58, .10]]) { quad([a, y, d], [a, y, e], [c, y, e], [c, y, d]); for (const [x0, z0, x1, z1] of [[a, d, c, d], [c, d, c, e], [c, e, a, e], [a, e, a, d]]) quad([x0, y, z0], [x1, y, z1], [x1, -.5, z1], [x0, -.5, z0]); }
    for (const a of [-34, 31]) { quad([a - 2.5, Y + .012, 2.86], [a - 2.5, Y + .012, 4.6], [a + 2.5, Y + .012, 4.6], [a + 2.5, Y + .012, 2.86]); quad([a - 2.5, .006, 2.1], [a - 2.5, Y + .012, 2.86], [a + 2.5, Y + .012, 2.86], [a + 2.5, .006, 2.1]); }      // over the kerb of the road
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); put(g, mat.mk(YARD_V, YARD_F, { ...ax, uBeds: v(BEDS.map(q => new T.Vector4(...q))) }, two), [main, ground]); }

  const P = [], N = [], C = [], I = [], vert = (x, y, z, n, k, c, e) => { P.push(x, y, z); N.push(n[0] * 127, n[1] * 127, n[2] * 127, k); C.push(...c.map(q => Math.round(Math.sqrt(q) * 255)), Math.round(e * 255)); return P.length / 3 - 1; };
  const face = (q, n, k, c, e = 0) => { const i = q.map(s => vert(...s, n, k, c, e)); for (let j = 2; j < i.length; j++) I.push(i[0], i[j - 1], i[j]); };
  // a prism over an outline; top and bottom may be of something else
  const prism = (o, y0, y1, k, c, e = 0, top = [k, c, e], low = null) => { o.forEach((a, i) => { const b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]; face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], n, k, c, e); }); if (top) face(o.map(a => [a[0], y1, a[1]]), [0, 1, 0], ...top); if (low) face(o.map(a => [a[0], y0, a[1]]), [0, -1, 0], ...low); };
  const box = (a, b, w, h, y0, y1, k, c, e, turn = 0, ...m) => prism([[-w, -h], [w, -h], [w, h], [-w, h]].map(([i, j]) => [a + i * Math.cos(turn) - j * Math.sin(turn), b + i * Math.sin(turn) + j * Math.cos(turn)]), y0, y1, k, c, e, ...m);
  const round = (a, b, r, n = 8) => Array.from({ length: n }, (_, i) => [a + Math.cos(i / n * 6.2832) * r, b + Math.sin(i / n * 6.2832) * r]), plate = (a, b, w, h, r, n = 11) => [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].flatMap(([i, j, s]) => Array.from({ length: n }, (_, k) => { const t = (s + k / (n - 1) * 90) * Math.PI / 180; return [a + i * (w - r) + Math.cos(t) * r, b + j * (h - r) + Math.sin(t) * r]; }));
  const WHITE = [.72, .69, .64], BRONZE = [.20, .125, .07], WOOD = [.42, .27, .15], STONE = [.50, .47, .43], DARK = [.05, .045, .04], LAMP = [1, 1, 1];
  CANOPY.forEach(([a, b, w, h], i) => { const y0 = 4.25, y1 = 4.62; prism(plate(a, b, w, h, 2.6), y0, y1, 0, WHITE, .10, [0, WHITE, 0], [2, WOOD, .5]); prism(plate(a, b, w - .35, h - .35, 2.3), y1, y1 + .05, 4, WOOD); for (const x of [-1, 1]) for (const z of i ? [12.1, 16.6] : [5.75, 12.9]) prism(round(a + x * (w - .9), z, .11), i || z > 6 ? Y : Y, y0, 1, BRONZE, 0, null); for (const x of [-.55, 0, .55]) box(a + x * w, b, .04, h - .8, y0 - .035, y0 - .005, 3, LAMP, 1, 0, null, [3, LAMP, 1]); });
  // the doors: a bronze portal, two glass leaves with long handles; the name of the house over them
  for (const [a, b] of [[-19, 13.7], [17, 17.7]]) { const y = Y + 3.05; for (const s of [-1, 1]) { box(a + s * 1.9, b + .95, .09, .95, Y, y + .3, 1, BRONZE); box(a + s * .93, b + .14, .86, .015, Y + .04, y - .06, 5, WHITE); for (const x of [.05, 1.78]) box(a + s * x, b + .12, .03, .035, Y, y, 1, DARK); box(a + s * .17, b + .05, .022, .022, Y + .75, Y + 1.95, 1, [.75, .62, .42], .3); }
    box(a, b + .95, 1.99, 1.05, y, y + .3, 1, BRONZE); box(a, b + .42, 1.7, .03, y - .03, y - .005, 3, LAMP, 1); box(a, b - .85, 1.7, .62, Y, Y + .012, 1, [.06, .055, .05]); }
  { const S = { A: [[0, 0, .5, 1], [.5, 1, 1, 0], [.2, .36, .8, .36]], P: [[0, 0, 0, 1], [0, 1, .7, 1], [.7, 1, .9, .76], [.9, .76, .7, .48], [.7, .48, 0, .48]], H: [[0, 0, 0, 1], [.9, 0, .9, 1], [0, .5, .9, .5]], E: [[0, 0, 0, 1], [0, 1, .8, 1], [0, .5, .7, .5], [0, 0, .8, 0]], L: [[0, 1, 0, 0], [0, 0, .8, 0]], I: [[.1, 0, .1, 1]], O: [[.3, 0, .8, 0], [.8, 0, 1.1, .3], [1.1, .3, 1.1, .7], [1.1, .7, .8, 1], [.8, 1, .3, 1], [.3, 1, 0, .7], [0, .7, 0, .3], [0, .3, .3, 0]], N: [[0, 0, 0, 1], [0, 1, .9, 0], [.9, 0, .9, 1]] }, W = { A: 1, P: .9, H: .9, E: .8, L: .8, I: .2, O: 1.1, N: .9 }, word = [...'APHELION'], full = word.reduce((s, c) => s + W[c] * .72 + .34, -.34);
    CANOPY.forEach(([a, b, , h], i) => { const k = i ? .44 : .66, y = 4.70, z = b - h + .34; let x = -full / 2; for (const c of word) { for (const [x0, y0, x1, y1] of S[c]) { const p = [(x + x0 * .72) * k, y0 * k], q = [(x + x1 * .72) * k, y1 * k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = .055 * k, d = [(q[0] - p[0]) / l * t, (q[1] - p[1]) / l * t], m = [[p[0] - d[0] - d[1], p[1] - d[1] + d[0]], [q[0] + d[0] - d[1], q[1] + d[1] + d[0]], [q[0] + d[0] + d[1], q[1] + d[1] - d[0]], [p[0] - d[0] + d[1], p[1] - d[1] - d[0]]].map(([u, v]) => [a - u, y + v]), on = [1, [.93, .90, .84], 1];
          face(m.map(([u, v]) => [u, v, z]), [0, 0, -1], ...on); face(m.map(([u, v]) => [u, v, z + .07]), [0, 0, 1], ...on); m.forEach((e, j) => { const f = m[(j + 1) % 4], r = Math.hypot(f[0] - e[0], f[1] - e[1]); face([[...e, z], [...f, z], [...f, z + .07], [...e, z + .07]], [(f[1] - e[1]) / r, -(f[0] - e[0]) / r, 0], ...on); }); } x += W[c] * .72 + .34; }
      box(a, z + .035, full / 2 * k + .1, .03, 4.62, y - .055 * k, 1, BRONZE); }); }
  { const [a, b, w, h] = POOL, t = .24; for (const [x, z, i, j] of [[0, -h - t, w + 2 * t, t], [0, h + t, w + 2 * t, t], [-w - t, 0, t, h], [w + t, 0, t, h]]) box(a + x, b + z, i, j, Y, Y + .40, 0, STONE, .08); }
  for (const [a, b, t] of [[-3.4, 19.4, 0], [1.4, 19.4, 0], [8.4, 14.4, 1.571], [26.6, 13.6, .2], [-29.2, 13.4, -.2], [12.9, 54.2, .9], [15, 55.2, 0], [17.1, 54.2, -.9], [-4.5, 43.2, 1.571]]) { const c = Math.cos(t), s = Math.sin(t); for (const x of [-.75, .75]) box(a + x * c, b + x * s, .16, .2, Y, Y + .38, 0, STONE, 0, t); box(a, b, 1.05, .24, Y + .38, Y + .45, 2, WOOD, 0, t); }
  for (const [a, b] of [[-26.2, 12.6], [-11.9, 12.6], [11.2, 12.7], [22.8, 12.7]]) prism(round(a, b, .82, 20), Y, Y + .56, 0, WHITE, .06, [0, [.10, .075, .05], 0]);
  const posts = [[-29.4, 10.8], [-7.6, 10.8], [-3.4, 10.8], [1.4, 10.8], [5.8, 10.8], [27.4, 10.8]]; for (let i = 1; i < 14; i += 2) { const q = arc[i], n = [q[0] - ARC[0], (q[1] - ARC[1]) * 2.6], l = Math.hypot(...n); posts.push([q[0] + n[0] / l * 1.3, q[1] + n[1] / l * 1.3]); } for (const [a, b] of posts) { if (Math.hypot(a - NOOK[0], b - NOOK[1]) < NOOK[2] + .4) continue;  prism(round(a, b, .06, 6), Y - .06, Y + .66, 1, DARK, 0, null); prism(round(a, b, .062, 6), Y + .66, Y + .76, 3, LAMP, 1, null); prism(round(a, b, .10, 6), Y + .76, Y + .80, 1, DARK); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(N), 4)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(C), 4, true)); g.setIndex(I);
  put(g, mat.mk(THING_V, THING_F, ax, two), [main, refl]); put(g, mat.mk(THING_V, HEAD + 'out vec4 o; void main(){ o=vec4(1.); }', ax, two), shSt);
  const qg = new T.BufferGeometry(); qg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], 2)); const [a, b] = POOL, jets = inst(qg, new Float32Array([-2.5, 1.7, .55, 0, 2.7, .8, 2.5, 1.7, .55].reduce((o, x, i, q) => i % 3 ? o : [...o, a + x, b, q[i + 1], q[i + 2]], [])), 4, [['iA', 4, 0]]);
  put(jets, mat.mk(JET_V, JET_F, ax, { ...two, transparent: true, depthWrite: false, premultipliedAlpha: true }), main, 11);
  return { triangles: I.length / 3 };
}
