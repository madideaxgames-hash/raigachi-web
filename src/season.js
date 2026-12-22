// Summer, autumn, winter: how far each one has come (uFall colours, uBare fallen leaves, uSnow snow), which trees stand in the places of the palms,
// leaves in the air, falling snow. The materials read the uniforms, see glsl.js.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT } from './glsl.js?v=1fbf8ffc';
const sat = x => Math.min(Math.max(x, 0), 1), soft = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NAMES = ['summer', 'autumn', 'winter'], TIME = 5.5;
//             colours, leaves down, snow
const STATE = [[0, 0, 0], [1, .24, 0], [1, 1, 1]];
// when each of the three moves on the way to a season (parts of the way)
const WHEN = [[[0, .3], [.40, 1], [0, .55]], [[0, .85], [.35, 1], [0, .55]], [[0, .4], [0, .55], [.28, 1]]];

export class Season {
  constructor(u, at) { this.u = u; this.now = this.to = Math.max(at, 0); this.x = 1; this.w = [0, 1, 2].map(i => +(i === this.now)); this.v = [...STATE[this.now]]; this.from = { v: this.v, w: this.w, g: this.w }; this.gust = 0; this.write(); }
  get moving() { return this.x < 1; }
  next() { this.go((this.to + 1) % 3); }
  go(i, at = 0) { if (i === this.to && !at) return; this.from = { v: [...this.v], w: [...this.w], g: [0, 1, 2].map(k => this.grow(k)) }; this.to = i; this.x = at; if (at >= 1) { this.x = 1; this.v = [...STATE[i]]; this.w = [0, 1, 2].map(k => +(k === i)); this.write(); } }
  write() { this.u.uFall.value = this.v[0]; this.u.uBare.value = this.v[1]; this.u.uSnow.value = this.v[2]; }
  // the light: how much of autumn, of winter; grow(i): the height of the trees of season i in the places of the palms
  get light() { return { fall: this.w[1], snow: this.w[2] }; }
  grow(i) { return this.x >= 1 ? +(i === this.to) : i === this.to ? mix(this.from.g[i], 1, soft(.46, 1, this.x)) : this.from.g[i] * (1 - soft(0, .42, this.x)); }
  // true while something changes
  step(dt) {
    const was = this.v[1]; if (this.x < 1) { this.x = Math.min(this.x + dt / TIME, 1); const s = STATE[this.to], W = WHEN[this.to]; this.v = s.map((q, i) => mix(this.from.v[i], q, soft(...W[i], this.x))); this.w = [0, 1, 2].map(i => mix(this.from.w[i], +(i === this.to), soft(0, 1, this.x))); this.write(); this.busy = 3; } else if (this.busy) this.busy--;
    this.gust = Math.max(this.gust - dt * .35, Math.min(Math.max(this.v[1] - was, 0) / Math.max(dt, .001) * 3.2, 1)); return this.x < 1 || this.busy > 0;
  }
}

// things in the air: thin cards in a box that follows the camera (uBoxR: middle, size)
const AIR = HEAD + '#define VERT\n' + LIGHT + `
in vec3 position; uniform vec4 uBoxR; uniform float uPxl, uMany; out vec2 vQ; out vec4 vC; flat out float vR;
vec3 near(vec3 P){ vec2 uv=clamp(tileUV(P),vec2(0),vec2(.9999)); ivec2 c=ivec2(uv*uGrid.xy); vec4 id=texelFetch(uLampGrid,ivec2(c.x*2,c.y),0)*255.; vec3 s=vec3(0); for(int j=0;j<3;j++){ int i=int(id[j]+.5); if(i==255) break; vec4 A=texelFetch(uLampData,ivec2(i,0),0),B=texelFetch(uLampData,ivec2(i,1),0); vec3 L=A.xyz-P; float d2=dot(L,L); float w=clamp(1.-d2/(A.w*A.w),0.,1.); s+=B.rgb*w*w*mix(1.,smoothstep(-.05,.62,L.y/sqrt(d2)),B.w)/(d2+3.); } return s*uLampOn; }
`;
const FLAKE_V = AIR + `void main(){ float i=float(gl_InstanceID); vec3 s=vec3(h1(vec2(i,1.3)),h1(vec2(i,7.1)),h1(vec2(i,3.9))); float S=uBoxR.w, z=S/30.; vec3 vel=vec3(.55,-1.15-.5*s.x,.25)*(.65+.35*z), b=uBoxR.xyz-S*.5, q=s*S+vel*uTime; float a=uTime*(.8+s.y)+i; q.xz+=vec2(sin(a),cos(a*.83))*.35*(.6+.4*z);
  vec3 P=b+mod(q-b,vec3(S)); float d=length(P-cameraPosition), r0=.021*sqrt(z)*(.6+.8*s.z), w=max(r0,d*uPxl*.95), al=min(r0*1.6/w,1.); vec3 e=min(P-b,b+S-P); al*=smoothstep(0.,S*.12,min(min(e.x,e.z),e.y))*smoothstep(1.2,4.,d)*step(0.,P.y); if(uRing>0.) al*=step(length(P.xz),uRing-120.); else { vec2 ed=tileUV(P); al*=step(0.,min(min(ed.x,ed.y),min(1.-ed.x,1.-ed.y))); }
  vec4 v=viewMatrix*vec4(P,1.); v.xy+=position.xy*w; vQ=position.xy; vR=0.; vC=vec4((uHorizon*.55+uZenith*.42)*mix(1.45,2.2,uNight)+uSunCol*.22+near(P)*.55+.010,al*uRain); gl_Position=al<.01?vec4(2.,2.,2.,1.):projectionMatrix*v; }`;
const FLAKE_F = HEAD + `in vec2 vQ; in vec4 vC; flat in float vR; out vec4 o; void main(){ float a=vC.a*smoothstep(1.,.35,length(vQ)); o=vec4(vC.rgb*a,a); }`;
// leaves: they fall slowly, swing and turn over; most of them under the crowns
const LEAF_V = AIR.replace('#define VERT', '#define VERT\n#define VLIT') + `void main(){ float i=float(gl_InstanceID); vec3 s=vec3(h1(vec2(i,2.3)),h1(vec2(i,5.1)),h1(vec2(i,8.9))); float S=uBoxR.w; vec3 vel=vec3(.75,-.62-.38*s.x,.35), b=uBoxR.xyz-S*.5, q=s*vec3(S)+vel*uTime; float t=uTime*(1.3+s.y)+i*2.1; q.xz+=vec2(sin(t),cos(t*.77))*.55; q.y+=.22*sin(t*2.+1.);
  vec3 P=b+mod(q-b,vec3(S)); float d=length(P-cameraPosition); vec2 uv=tileUV(P); float in_=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))), g=in_*textureLod(uMask,clamp(uv,0.,1.),3.).g; vec3 e=min(P-b,b+S-P);
  float k=step(fract(s.x*7.7+s.z),(.10+1.2*g)*uMany)*step(.03,P.y)*step(P.y,9.5)*smoothstep(0.,1.5,min(e.x,min(e.y,e.z)))*smoothstep(1.,2.5,d), w=.042*(.75+.6*s.z)*k; w*=clamp(w/max(d*uPxl*.55,1e-5),.0,1.)>.35?1.:0.;
  vec3 r1=normalize(vec3(cos(t*1.7),.6*sin(t*2.3),sin(t*1.7))), r2=normalize(cross(r1,vec3(sin(t*.9),1.,cos(t*1.1)))); vec3 N=cross(r1,r2); vec4 v=viewMatrix*vec4(P+r1*position.x*w+r2*position.y*w*1.35,1.); vQ=position.xy; vR=s.y;
  vec3 c=s.y<.42?mix(vec3(.62,.36,.035),vec3(.80,.57,.09),s.y*2.4):s.y<.8?vec3(.62,.22,.03):vec3(.38,.085,.03); float sh=sunShadow(P,vec3(0,1,0)); vC=vec4(c*(mix(uHorizon,uZenith,.5)*uAmb.x*.62+uSunCol*sh*(.25+.75*abs(dot(N,uSunDir)))+near(P)*.8+.01),1.); gl_Position=w<=0.?vec4(2.,2.,2.,1.):projectionMatrix*v; }`;
const LEAF_F = HEAD + `in vec2 vQ; in vec4 vC; flat in float vR; out vec4 o; void main(){ float y=vQ.y*.5+.5, w=.92*pow(max(sin(y*3.1416),0.),.75)*(1.-.25*y); if(abs(vQ.x)>w) discard; o=vec4(vC.rgb*(1.-.35*smoothstep(.10,.0,abs(vQ.x))),1.); }`;

export function makeAir({ mat, card, add, main, lite }) {
  const v = x => ({ value: x }), box = () => ({ uBoxR: v(new T.Vector4(0, 0, 0, 30)), uPxl: v(.001), uMany: v(1) }), a = box(), b = box(), two = { side: T.DoubleSide };
  const flakes = add(card(), mat.mk(FLAKE_V, FLAKE_F, a, { ...two, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), main, 30), leaves = add(card(), mat.mk(LEAF_V, LEAF_F, b, two), main, 5);
  // s: the season, snowing 0..1; f: the way the camera looks; d: how far the thing it looks at is
  return (s, snowing, cam, f, d, px) => {
    const near = d < 95 && cam.position.y < 70, put = (q, S, low) => { q.uBoxR.value.set(cam.position.x + f.x * S * .5, Math.max(cam.position.y + f.y * S * .5, low), cam.position.z + f.z * S * .5, S); q.uPxl.value = px; };
    flakes.instanceCount = snowing > .01 ? Math.round((lite ? 9000 : 16000) * snowing) : 0; if (flakes.instanceCount) { const S = Math.min(Math.max(d * .5, 18), 85); put(a, S, S * .42); }
    const m = Math.min(s.w[1] * .34 + s.gust * .9, 1); leaves.instanceCount = near && m > .01 ? (lite ? 1500 : 3200) : 0; if (leaves.instanceCount) { put(b, Math.min(Math.max(d * .8, 24), 52), 9); b.uMany.value = m; }
  };
}
