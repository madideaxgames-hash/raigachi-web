// The aerials on the roofs of the two towers: a mast of straight rods that cross on a twisted ring (after Shukhov's towers, the same twist as the battens of the facade),
// a white needle with rings and a red light, dishes, a clump of whips and a fishbone. One small mesh for both roofs; it rises with the roof when a storey is opened.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT } from './glsl.js?v=1bc64950';

const METAL = 0, WHITE = 1, BEACON = 2, RING = 3, STONE = 4, DISH = 5, TAU = Math.PI * 2;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const frame = d => { const u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); return [u, cross(u, d)]; };

// a corner: a point of the axis, the direction out of it and the radius, so that a thin rod can be kept a pixel wide from afar; radius 0: an ordinary face
class Shape {
  constructor(tower) { this.p = []; this.n = []; this.r = []; this.i = []; this.t = tower; }
  v(p, n, r, k) { this.p.push(...p); this.n.push(...n); this.r.push(r, k, p[1], this.t); return this.p.length / 3 - 1; }
  tube(pts, frames, radii, k, sides, closed) { const at = pts.map((p, i) => Array.from({ length: sides }, (_, j) => { const a = j / sides * TAU, [u, w] = frames[i]; return this.v(p, add(u.map(x => x * Math.cos(a)), w, Math.sin(a)), radii[i], k); }));
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) for (let j = 0; j < sides; j++) { const a = at[i], b = at[(i + 1) % pts.length], q = (j + 1) % sides; this.i.push(a[j], b[j], a[q], a[q], b[j], b[q]); } }
  rod(a, b, r0, r1 = r0, k = METAL, sides = 5) { const f = frame(unit(sub(b, a))); this.tube([a, b], [f, f], [r0, r1], k, sides); }
  ring(c, d, R, r, k = METAL, n = 24) { const [u, w] = frame(d), o = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return add(u.map(x => x * Math.cos(a)), w, Math.sin(a)); }); this.tube(o.map(q => add(c, q, R)), o.map(q => [q, d]), o.map(() => r), k, 4, true); }
  ball(c, r, k, n = 8) { const at = []; for (let i = 0; i <= n / 2; i++) { const f = i / n * TAU; at.push(Array.from({ length: n }, (_, j) => this.v(c, [Math.sin(f) * Math.cos(j / n * TAU), Math.cos(f), Math.sin(f) * Math.sin(j / n * TAU)], r, k))); } for (let i = 0; i < n / 2; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n; this.i.push(at[i][j], at[i + 1][j], at[i][q], at[i][q], at[i + 1][j], at[i + 1][q]); } }
  drum(x, z, R, h, k = STONE, n = 28) { const c = this.v([x, h, z], [0, 1, 0], 0, k); let l; for (let i = 0; i <= n; i++) { const a = i / n * TAU, d = [Math.cos(a), 0, Math.sin(a)], p = [x + d[0] * R, 0, z + d[2] * R], q = [p[0], h, p[2]], e = [this.v(p, d, 0, k), this.v(q, d, 0, k), this.v(q, [0, 1, 0], 0, k)]; if (l) this.i.push(l[0], l[1], e[0], e[0], l[1], e[1], c, e[2], l[2]); l = e; } }
  // f: where it looks; H: height of the post
  dish(x, z, H, R, az, el) {
    const f = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], [u, w] = frame(f), top = [x, H, z], c = add(top, f, .16 * R + .10), D = .30 * R, focus = add(c, f, .92 * R); this.drum(x, z, .26, .12, STONE, 12); this.rod([x, .1, z], top, .06, .05); this.rod(top, c, .09, .06);
    const rows = [0, .35, .7, 1].map(t => Array.from({ length: 28 }, (_, j) => { const a = j / 28 * TAU, o = add(u.map(q => q * Math.cos(a)), w, Math.sin(a)); return this.v(add(add(c, o, R * t), f, D * t * t), unit(add(f, o, -2 * D * t / R)), 0, DISH); })); for (let i = 0; i < 3; i++) for (let j = 0; j < 28; j++) { const q = (j + 1) % 28; this.i.push(rows[i][j], rows[i + 1][j], rows[i][q], rows[i][q], rows[i + 1][j], rows[i + 1][q]); }
    this.ring(add(c, f, D), f, R, .022, DISH, 28); for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + .5; this.rod(add(add(c, f, D), add(u.map(q => q * Math.cos(a)), w, Math.sin(a)), R), focus, .014, .014, METAL, 3); } this.ball(focus, .07 + .03 * R, METAL, 6);
  }
  whip(x, z, H) { this.rod([x, 0, z], [x, .5, z], .07, .06); this.rod([x, .5, z], [x, H, z], .028, .010, WHITE, 4); this.ball([x, H, z], .035, WHITE, 6); }
  fishbone(x, z, H, az) { const d = [Math.cos(az), 0, Math.sin(az)], s = [-d[2], 0, d[0]], a = [x, H, z]; this.drum(x, z, .2, .1, STONE, 12); this.rod([x, 0, z], [x, H + .25, z], .045, .035); this.rod(add(a, d, -1.1), add(a, d, 1.5), .026); for (let i = 0; i < 8; i++) { const c = add(a, d, -1.05 + i * .36), l = .82 - i * .065; this.rod(add(c, s, -l), add(c, s, l), .016, .016, WHITE, 4); } }
  // a tier of the mast: straight rods from the ring a below to the ring b above, half of them turned one way, half the other
  tier(x, z, y, h, a, b, turn, n, r, rings) {
    const at = (R, f, yy) => [x + R * Math.cos(f), yy, z + R * Math.sin(f)]; for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const f = i / n * TAU; this.rod(at(a, f, y), at(b, f + q * turn, y + h), r, r * .8, METAL, 4); }
    for (const [t, k] of rings) this.ring([x, y + h * t, z], [0, 1, 0], Math.sqrt((a * (1 - t)) ** 2 + (b * t) ** 2 + 2 * a * b * t * (1 - t) * Math.cos(turn)), k === RING ? .055 : .032, k, 28);
  }
  mast(x, z, h1, h2, tip, s) {
    this.drum(x, z, 1.95 * s, .22); this.tier(x, z, .22, h1, 1.65 * s, .92 * s, 2.15, 10, .052, [[0, METAL], [.3, METAL], [.62, METAL], [1, RING]]); this.tier(x, z, .22 + h1, h2, .92 * s, .46 * s, 2.15, 7, .040, [[.45, METAL], [1, RING]]);
    const y = .22 + h1 + h2; this.rod([x, .2, z], [x, y, z], .085, .070, WHITE, 6); this.rod([x, y, z], [x, tip, z], .070, .024, WHITE, 6); for (let i = 0; i < 4; i++) { const c = [x, y + (tip - y) * (.24 + i * .17), z], R = (.42 - i * .075) * s; this.ring(c, [0, 1, 0], R, .026, i % 2 ? METAL : RING, 18); for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + i; this.rod(c, add(c, [Math.cos(a), 0, Math.sin(a)], R), .014, .014, METAL, 3); } }
    this.ball([x, tip + .08, z], .12, BEACON, 8); this.light = [x, tip + .08, z];
  }
}

const PLACE = `
uniform vec4 uAx, uEnvC, uRoof[2]; uniform vec2 uHide; in vec3 position, aN; in vec4 aR;       // uRoof: middle of the roof of a tower; metres back to where the shadow map saw it
vec3 place(float least, out float r){ int t=int(aR.w+.5); vec3 q=position, b=uRoof[t].xyz; vec3 P=b+vec3(q.x*uAx.x+q.z*uAx.z,q.y,q.x*uAx.y+q.z*uAx.w); r=aR.x>0.?max(aR.x,least):0.; if(least<0.) r=aR.x>0.?max(aR.x,length(P-cameraPosition)*uEnvC.w*.62):0.; return P+vec3(aN.x*uAx.x+aN.z*uAx.z,aN.y,aN.x*uAx.y+aN.z*uAx.w)*r; }
`;
const V = HEAD + PLACE + `out vec3 vP, vN; flat out vec4 vR; out float vH; flat out float vLag; void main(){ float r; vP=place(-1.,r); vN=vec3(aN.x*uAx.x+aN.z*uAx.z,aN.y,aN.x*uAx.y+aN.z*uAx.w); vR=aR; vH=aR.z; vLag=uRoof[int(aR.w+.5)].w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(uHide.y>.999&&abs(aR.w-uHide.x)<.5) gl_Position=vec4(0.,0.,2.,1.); }`;
const PULSE = `float pulse(float t){ float a=fract(uTime*.42+t*.37); return smoothstep(0.,.10,a)*(1.-smoothstep(.22,.62,a)); }`;
const F = HEAD + LIGHT + PULSE + `in vec3 vP, vN; flat in vec4 vR; in float vH; flat in float vLag; out vec4 o; uniform vec2 uHide; float melt(){ return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); }
void main(){ if(uHide.y>0.&&abs(vR.w-uHide.x)<.5&&melt()<uHide.y) discard; gLag=vLag; int k=int(vR.y+.5); vec3 N=normalize(vN), c=vec3(.21,.105,.048), e=vec3(0.); if(dot(N,vP-cameraPosition)>0.) N=-N; float rough=.38, spec=.9;
  if(k==1||k==5){ c=vec3(.78,.77,.74); rough=.45; spec=.5; } else if(k==2){ c=vec3(.40,.02,.015); rough=.2; } else if(k==4){ c=vec3(.46,.44,.41); rough=.85; spec=.1; }
  // at night lamps at the foot light it from below, two kinds of rings shine themselves
  float up=uLampOn*(k==4?.10:exp(-vH*(k==1?.20:.13))); e=c*vec3(1.,.62,.32)*up*(k==5?.10+.30*max(-N.y,0.):k==1?1.3:4.6); if(k==0||k==3) e+=c*skyCol(reflect(normalize(vP-cameraPosition),N))*.55; if(k==3) e+=vec3(1.,.64,.34)*uLampOn*1.4; if(k==2) e=vec3(1.,.045,.03)*(.12+.5*pulse(vR.w)+uLampOn*7.*pulse(vR.w));
  o=vec4(lit(vP,Surf(c,N,rough,spec,1.,0.,e)),1.); }`;
const D = HEAD + PLACE + `void main(){ float r; gl_Position=projectionMatrix*viewMatrix*vec4(place(.05,r),1.); }`;
const GV = HEAD + PULSE + `uniform vec4 uAx, uRoof[2]; uniform vec2 uHide; in vec3 position; in vec4 aL; out vec2 vQ; flat out float vA; void main(){ int t=int(aL.w+.5); vec3 P=uRoof[t].xyz+vec3(aL.x*uAx.x+aL.z*uAx.z,aL.y,aL.x*uAx.y+aL.z*uAx.w); vec4 v=viewMatrix*vec4(P,1.); float s=1.1*(1.+.004*length(v.xyz))*(1.+.6*uRain); v.xy+=position.xy*s; v.z+=.3; vQ=position.xy; vA=pulse(aL.w)*(abs(aL.w-uHide.x)<.5?1.-uHide.y:1.); gl_Position=projectionMatrix*v; }`;
const GF = HEAD + `in vec2 vQ; flat in float vA; out vec4 o; void main(){ float f=pow(max(1.-length(vQ),0.),3.); o=vec4(vec3(1.,.07,.045)*f*vA*uLampOn*1.6,1.); }`;

// where: uniform with the two roofs, ax: the axes of the site and the size of a pixel
export function buildAntennas({ mat, ax, main, refl, shadow, ball }) {
  const roof = { value: [new T.Vector4(), new T.Vector4()] }, all = [new Shape(0), new Shape(1)], [a, b] = all, u = { uAx: ax.uAx, uEnvC: ax.uEnvC, uHide: ax.uHide, uRoof: roof };
  a.mast(-2.5, .1, 6.4, 4.0, 17.2, 1); a.dish(2.6, -1.5, 1.15, 1.15, -.7, .62); a.dish(4.7, 1.3, .95, .72, .9, .5); a.dish(.8, 2.3, .8, .5, 2.2, .7); a.whip(1.0, -.2, 5.6); a.whip(1.45, .35, 4.3); a.whip(.75, .5, 3.4); a.fishbone(-5.4, -1.6, 2.5, 3.6); a.whip(5.5, -.9, 3.1);
  b.mast(2.4, .1, 4.8, 3.0, 12.6, .86); b.dish(-2.5, 1.4, 1.1, 1.0, 1.9, .6); b.dish(-4.6, -1.2, .9, .66, 3.7, .5); b.whip(-1.1, -.9, 4.4); b.whip(-.7, -.3, 3.3); b.fishbone(5.4, 1.5, 2.2, .4); b.whip(-5.4, 1.0, 2.8);
  const g = new T.BufferGeometry(), I = []; let n = 0; for (const s of all) { for (const i of s.i) I.push(i + n); n += s.p.length / 3; } for (const [k, f, w] of [['position', 'p', 3], ['aN', 'n', 3], ['aR', 'r', 4]]) g.setAttribute(k, new T.Float32BufferAttribute(all.flatMap(s => s[f]), w)); g.setIndex(I); g.boundingSphere = ball;
  const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aL', new T.InstancedBufferAttribute(new Float32Array(all.flatMap((s, i) => [...s.light, i])), 4)); q.instanceCount = 2; q.boundingSphere = ball;
  const two = { side: T.DoubleSide }, M = mat.mk(V, F, u, two), G = mat.mk(GV, GF, u, { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation }), put = (geo, m, s, order = 0) => { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.renderOrder = order; s.add(o); return o; };
  put(g, M, main); put(g, mat.mk(D, HEAD + 'out vec4 o; void main(){ o=vec4(1.); }', u, two), shadow); put(q, G, main, 20);
  return { mirrored: [put(g, M, refl), put(q, G, refl, 20)], triangles: I.length / 3, at: (i, x, y, z, lag) => roof.value[i].set(x, y, z, lag) };
}
