// The surroundings of the piece, as cheap as they can be: houses are boxes merged by blocks of 330 m with a tiled picture of windows,
// trees are flat pictures taken of the real models at the start, the ground is one picture, the light of the street lamps another one.
// Data: tools/web_ring.py. Beyond the edge the city goes on in pictures: far.js.
import * as T from '../vendor/three.module.js';
import { unpack } from './data.js?v=1fbf8ffc';
import { HEAD, LIGHT, WINDOW } from './glsl.js?v=1fbf8ffc';
import { GROUND_C, TREE_V, TREE_F } from './materials.js?v=1fbf8ffc';
import { buildFar } from './far.js?v=1fbf8ffc';
import { breath } from './lite.js?v=1fbf8ffc';
import { firGeo, FIR } from './fir.js?v=1fbf8ffc';

// what stands in the places of the palms: in autumn a tree of the library (scale across, up), in winter a fir (scale across, up); for a palm of size 1
export const SWAPS = { SM_Cocos_nucifera_01: ['SM_Samanea_saman_01', .66, 1.24, 1.10, 1.14], SM_Cocos_nucifera_02: ['SM_Samanea_saman_01', .60, 1.08, 1.02, 1.02], MT_PM_V97_Roystonea_regia_01_01: ['SM_Samanea_saman_01', .52, 1.20, .92, 1.06] };
export const ORBIT = 600;                                          // metres from the middle: the camera goes no further
const TYPES = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, i16: Int16Array }, v = x => ({ value: x });
export async function loadRing(name) {
  const at = f => new URL('../assets/' + name + '_ring' + f, import.meta.url), pic = async (f, flip) => { const t = new T.Texture(await createImageBitmap(await (await fetch(at(f), { cache: 'no-cache' })).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const [meta, bin, ground, mask, light] = await Promise.all([fetch(at('.json'), { cache: 'no-cache' }).then(r => r.json()), fetch(at('.bin'), { cache: 'no-cache' }).then(r => r.arrayBuffer()).then(async b => (await unpack(new Uint8Array(b))).buffer), pic('_ground.webp'), pic('_mask.webp'), pic('_light.webp')]);
  return { meta, ground, mask, light, arr: k => { const q = meta.views[k]; return new TYPES[q[0]](bin, q[1], q[2]); } };
}

// the same light as lit() of glsl.js, but the sky and the neighbours are a number, and the lamps are a picture
const RING = LIGHT + `
vec3 ringLight(vec3 P, vec3 N, float vis, float sh, float wrap){ float nl=dot(N,uSunDir);
  vec3 sky=mix(hzn(N),uZenith,.42+.22*N.y)*mix(vec3(1.04,1.,.88),vec3(1),uNight)+.02*uGlow, sunB=uSunCol*max(uSunDir.y,0.)*.8+mix(uHorizon,uZenith,.6)*.6;
  return uSunCol*sh*cloudShade(P)*max(mix(nl,(nl+.35)/1.35,wrap),0.)+sky*uAmb.x*vis+(vec3(.19,.165,.13)*sunB*uAmb.y+uBounce*.30)*(1.-vis); }
uniform float uHaze;        // metres: how far the air stays clear
// air, not a wall of fog: it grows slowly with the distance and takes the colour of the sky only at the horizon
vec3 veil(vec3 c, vec3 P){ vec3 V=P-cameraPosition; float d=length(V), f=1.-exp(-d*uFog*exp(-max(P.y,0.)*.012)-pow(max(d-250.,0.)/uHaze,1.5)); f=max(f,smoothstep(3000.,4250.,length(P.xz))); return mix(c,mix(mix(hzn(V/d),uVoid,.35),skyCol(V/d),smoothstep(700.,3000.,d)),f); }
`;
const HOUSE_V = HEAD + `
in vec4 position; in vec4 aN, aC; in vec2 aU; out vec3 vP; out vec2 vU; flat out vec3 vN; flat out vec4 vC; flat out ivec2 vK;    // aN.w: storeys; position.w: what it is
void main(){ vP=position.xyz*.05; vN=aN.xyz/127.; vC=vec4(aC.rgb*aC.rgb,aC.a); vU=aU/256.; vK=ivec2(position.w+.5,aN.w+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const HOUSE_F = HEAD + RING + WINDOW + `
uniform sampler2DArray uWin; in vec3 vP; in vec2 vU; flat in vec3 vN; flat in vec4 vC; flat in ivec2 vK; out vec4 o;
void main(){ vec3 N=vN; if(dot(N,cameraPosition-vP)<0.) N=-N; int k=vK.x&15; vec3 c=vC.rgb,e=vec3(0); float seed=vC.a,vis=.46,dirt=N.y>.5?fbm3(vP.xz*.21+seed*31.):fbm3(vec2(dot(vP.xz,vec2(-N.z,N.x))*.62,vP.y*.075)+seed*31.);
  if(k==0){ vec2 id=floor(vU); vec4 t=vec4(.83,0.,0.,0.);
    if(id.y<float(vK.y)){ float r=h1(id+seed*97.), big=float(vK.x>>4&1), L=id.y<.5?((vK.x&32)!=0?4.:3.):r<.10+.22*big?2.:r>.86?5.:seed<.55?0.:1.; t=texture(uWin,vec3(vU,L));
      vec3 frame=mix(vec3(.72,.71,.67),vC.rgb,step(.6,fract(seed*7.3))), door=mix(vec3(.16,.07,.035),vec3(.05,.14,.17),step(.5,fract(r*9.+seed)));
      c=mix(c,frame,t.g); c=mix(c,door,t.b);
      if(uLampOn>.001&&t.a>.02){ float bh=fract(seed*5.77), wh=h1(id*vec2(1.7,3.1)+seed*41.); if(L==4.||wh<uLit*(bh<.12?0.:.4+1.3*bh)) e=roomLight(fract(wh*91.+bh*53.),.5*bh+.25,fract(wh*37.))*uWinGlow*uLampOn*t.a*(L==4.?.75*step(.35,r):.62); } }
    c*=t.r*1.2*(.62+.70*dirt); c=mix(c,vec3(.030,.038,.045)+uZenith*.05,t.a); vis=mix(.30,.50,smoothstep(0.,9.,vP.y)); c*=mix(.72,1.,smoothstep(0.,1.3,vP.y)); }
  else if(k==1){ c*=.62+.70*dirt; vis=.94; }
  else if(k==2) c*=.80+.30*dirt;
  if(N.y>.5) vis=.94; if(uSnow>.002) c=mix(c,SNOW*(.94+.12*dirt),snowOn(vP,N));
  float sh=farShadow(vP,N); c*=1.-uWet*(.16+.22*step(.5,N.y));
  vec3 l=ringLight(vP,N,vis,sh,0.)+poolLight(vP,N);
  o=vec4(veil(c*l+e,vP),1.); }`;
const GROUND_BAKE = HEAD + LIGHT + GROUND_C + `
uniform sampler2D uRingMask; in vec2 vUv; out vec4 o;
void main(){ vec3 P=vec3((vUv.x-.5)*2048.,0.,(vUv.y-.5)*2048.); vec4 q=texture(uRingMask,vUv); float gr; vec3 c=groundCol(ue(P).xy/100.,vUv,vec4(q.rg,0.,q.b),0.,gr); o=vec4(sqrt(c),1.-.62*max(q.r,q.g*.7)); }`;
const GROUND_V = HEAD + `in vec4 position; out vec3 vP; flat out int vK; void main(){ vP=position.xyz*.05; vK=int(position.w+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const GROUND_F = HEAD + RING + `
#ifdef LITE
#define REACH 6e4
#else
#define REACH 1e9
#endif
uniform sampler2D uBaked; in vec3 vP; flat in int vK; out vec4 o;
void main(){ vec3 N=vec3(0,1,0); vec4 t=texture(uBaked,vP.xz/2048.+.5); vec3 c=t.rgb*t.rgb; float vis=t.a;
  if(vK==5){ vec3 V=normalize(cameraPosition-vP); vec2 g=vec2(fbm3(vP.xz*.21+uTime*.06),fbm3(vP.xz*.21+9.-uTime*.05))-.45; N=normalize(vec3(g.x*.10,1.,g.y*.10)); float f=.05+.95*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
    float ic=smoothstep(.4,.8,uSnow); c=mix(vec3(.060,.076,.042),mix(vec3(.22,.32,.37),SNOW,smoothstep(.42,.60,g.x+g.y*.4+.55)),ic)*ringLight(vP,vec3(0,1,0),.95,farShadow(vP,vec3(0,1,0)),0.); c=mix(c,skyCol(R),clamp(f*.85+.06,0.,1.)*(1.-.75*ic))+uSunCol*ggx(N,V,uSunDir,.14,.04); o=vec4(veil(c,vP),1.); return; }
  if(vK>0){
#ifdef LITE
    float n=t.a*.35+.32;
#else
    float n=fbm3(vP.xz*.17);
#endif
    c=vK==1?vec3(.080,.0785,.076)*(.66+.75*n):vK==2?vec3(.285,.235,.195)*(.70+.65*n):vK==3?mix(vec3(.10,.115,.040),vec3(.16,.125,.08),n):vK==4?vec3(.215,.155,.098)*(.7+.65*n):vec3(.115,.085,.052); vis=mix(vis,1.,.5); if(vK==6) vis=.4; }
  if(uFall>.002&&vK!=6){ float g=clamp((c.g-max(c.r,c.b)*.97)*60.,0.,1.); if(vK==0||vK==3) c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.80,1.24,.34),.66*uFall*g); }
  if(uSnow>.002&&vK!=6){ gSnow=vK==0||vK==3?1.:vK==1?.26:vK==2?.50:.75; c=mix(vK==1?c*(1.-.25*uSnow):c,SNOW,snowOn(vP,N)); }
  c*=1.-uWet*(vK>0?.42:.30); vec3 l=ringLight(vP,N,vis,farShadow(vP,N),0.)+poolLight(vP,N); c*=l;
  if(uWet>.004&&vK>0&&vK<3&&uReflOn>.5&&dot(vP-cameraPosition,vP-cameraPosition)<REACH){ vec3 V=normalize(cameraPosition-vP); float f=.10+.75*pow(1.-max(V.y,0.),4.); c=mix(c,mirror(vP,vec2(0),2.5),clamp(f*uWet,0.,.7)); }
  o=vec4(veil(c,vP),1.); }`;
// a tree: a quad that looks at the camera (or at the sun in the shadow pass) and shows the picture taken from the nearest height
const TREE_IV = HEAD + '#define VERT\n#define VLIT\n' + RING + `
in vec2 position; in vec4 iA; in vec2 iB; uniform vec4 uKind[8]; uniform float uFlat, uSun2, uVis; out vec3 vU; out float vW; out vec3 vL, vP;    // iA: x, z, scale, kind; iB: random, height
void main(){ int k=int(iA.w+.5); float s=iA.z, R=uKind[k].x*s; vec3 C=vec3(iA.x,uKind[k].y*s-.05,iA.y); vec3 D=uFlat>.5?normalize(uSunDir):normalize(cameraPosition-C);
  float el=clamp(degrees(asin(clamp(D.y,0.,1.)))/21.5-.14,0.,3.999); vec3 r=vec3(D.z,0.,-D.x); float rl=length(r); r=rl<.001?vec3(1,0,0):r/rl; vec3 u=cross(D,r); vec2 q=position;
  vec3 P=C+(r*q.x+u*q.y)*R; P.xz+=vec2(sin(uTime*.9+iB.x*40.),cos(uTime*.7+iB.x*31.))*max(P.y,0.)*.008*(1.-uFlat); float fl=iB.x<.5?-1.:1.; vU=vec3(q.x*fl*.5+.5,q.y*.5+.5,float(k)*5.+floor(el)); vW=smoothstep(.25,.75,fract(el)); vP=P;
#ifdef FLAT
  vL=vec3(0);        // the shadow pass must not read the map it draws into
#else
  vec3 N=normalize(D*.55+r*q.x*.75+u*q.y*.75+vec3(0,.25,0)); float sh=farShadow(C+uSunDir*R*1.15,vec3(0)); vec3 tr=vec3(.95,1.15,.45)*.24*pow(max(dot(-D,uSunDir)*.5+.5,0.),2.);
  vL=(ringLight(C,N,(.62+.26*N.y)*uVis,sh*uSun2,1.)+uSunCol*sh*cloudShade(C)*tr+poolLight(vec3(C.x,3.,C.z),vec3(0,1,0))*.55)*(.80+.4*fract(iB.x*17.))*(1.-.16*uWet);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
const TREE_IF = HEAD + RING + `
uniform sampler2DArray uImp; uniform vec4 uCal; in vec3 vU; in float vW; in vec3 vL, vP; out vec4 o;
void main(){ float l=floor(vU.z+.5); vec4 t=texture(uImp,vec3(vU.xy,l)); if(vW>.01) t=mix(t,texture(uImp,vec3(vU.xy,l+1.)),vW); vec2 d=fwidth(vU.xy)*256.; float m=max(log2(max(d.x,d.y)),0.), a=t.a*(1.+.20*m); a=clamp((a-.42)/max(fwidth(a),.10)+.5,0.,1.); if(a<.03) discard; vec3 c=t.rgb/max(t.a,.02); c*=c; { float g=pow(max(dot(c,vec3(.3,.6,.1)),.001)*12.,uCal.w); c*=uCal.rgb*mix(g,min(g,1.),max(uFall,uSnow)); } o=vec4(veil(c*vL,vP),a); }`;
const TREE_DF = HEAD + `uniform sampler2DArray uImp; in vec3 vU; out vec4 o; void main(){ if(texture(uImp,vec3(vU.xy,floor(vU.z+.5))).a<.35) discard; o=vec4(1.); }`;
const LAMP_V = HEAD + `in vec3 position; in vec4 aN; in vec4 iA; in vec3 iS; in vec4 iC; out vec3 vP; flat out vec3 vN; flat out vec4 vC;
void main(){ float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vP=R*(position*iS)+iA.xyz; vN=R*(aN.xyz/127.); vC=vec4(iC.rgb,step(.5,aN.w)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const LAMP_F = HEAD + RING + `in vec3 vP; flat in vec3 vN; flat in vec4 vC; out vec4 o; void main(){ vec3 c=mix(vec3(.20,.21,.21),vec3(.75),vC.a); o=vec4(veil(c*ringLight(vP,vN,.6,1.,0.)+vC.rgb*vC.a*uLampOn*14.,vP),1.); }`;
// a car far away: two boxes with lights
const CAR_V = HEAD + `in vec4 position; in vec3 aN; in vec4 iA, iC, iD; out vec3 vP; flat out vec3 vN; flat out vec4 vC; flat out int vK, vT; out float vH, vX;    // iD: length, width, height, kind (0 car, 1 bus, 2 van, 3 truck, 4 pickup, 5 auto rickshaw)
void main(){ vec3 p=position.xyz; int k=int(position.w+.5), t=int(iD.w+.5); bool top=p.y>.9; if(k==1&&t>0) p.x=p.x<0.?(t==4?-.13:t==5?-.40:-.48):t==1?.47:t==2?(top?.24:.42):t==3?.17:t==4?(top?.13:.26):(top?.18:.30); vT=t; vX=p.x; p*=iD.xzy; float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vP=R*p+iA.xyz; vN=R*aN; vC=iC; vK=k; vH=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const CAR_F = HEAD + RING + `in vec3 vP; flat in vec3 vN; flat in vec4 vC; flat in int vK, vT; in float vH, vX; out vec4 o;
void main(){ if(abs(vC.w)<.5) discard; vec3 c=vC.rgb*.8,e=vec3(0); bool side=abs(vN.y)<.5, pane=vK==1&&vH<.93&&side; if(vT==2) pane=pane&&vX>.16&&vH<.86; if(vT==3) pane=vK==0&&side&&vX>.27&&vH>.36; if(vT==5&&vK==0) c=vec3(.012,.12,.035); if(pane) c=vec3(.03,.035,.04)+uZenith*.06; if(vK==2){ c=vec3(.6); e=vec3(1.,.93,.78)*uCarOn*6.; } if(vK==3){ c=vec3(.3,.02,.02); e=vec3(1.,.05,.03)*(uCarOn*2.2+step(vC.w,0.)*3.); }
  vec3 V=normalize(cameraPosition-vP), R=reflect(-V,vN); float F=vK<2?.09+.91*pow(1.-max(dot(vN,V),0.),5.):0.; R.y=abs(R.y);
  o=vec4(veil(c*(ringLight(vP,vN,.75,farShadow(vP,vec3(0,1,0)),0.)+poolLight(vP,vN))+skyCol(R)*F*.8+e,vP),1.); }`;
const PASS_V = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const DEPTH_F = HEAD + `out vec4 o; void main(){ o=vec4(1.); }`;

// one bay of a wall, one storey high, seen from outside: R shade of the wall, G frames, B doors, A glass
function windows() {
  const n = 128, L = 6, d = new Uint8Array(n * n * L * 4), W = 3.2, H = 3.1; for (let i = 0; i < d.length; i += 4) d[i] = 212;
  const box = (l, x, y, w, h, ch, val, k = 1) => { for (let j = Math.max(Math.round(y / H * n), 0); j < Math.min(Math.round((y + h) / H * n), n); j++) for (let i = Math.max(Math.round(x / W * n), 0); i < Math.min(Math.round((x + w) / W * n), n); i++) { const o = ((l * n + j) * n + i) * 4 + ch; d[o] = d[o] * (1 - k) + val * k; } };
  const win = (l, x, y, w, h, shade = true) => { if (shade) { box(l, x - .12, y + h - .62, w + .24, .68, 0, 128, .8); box(l, x - .22, y + h + .06, w + .44, .10, 0, 235); box(l, x - .22, y + h + .06, w + .44, .10, 1, 150); } box(l, x - .08, y - .08, w + .16, h + .14, 1, 220); box(l, x, y, w, h, 1, 0); box(l, x, y, w, h, 3, 235);
    const m = Math.max(Math.round(w / .62), 1); for (let i = 1; i < m; i++) { box(l, x + w * i / m - .03, y, .06, h, 3, 0); box(l, x + w * i / m - .03, y, .06, h, 1, 230); } };
  for (let l = 0; l < L; l++) { box(l, 0, 0, W, .07, 0, 178); box(l, 0, 3.02, W, .08, 0, 226); }
  win(0, .98, .95, 1.24, 1.25); win(1, .55, .9, 2.1, 1.35);
  box(2, .3, .1, 2.6, 2.55, 0, 74); win(2, .75, .35, 1.7, 1.95, false); box(2, .3, .1, 2.6, .92, 3, 0); box(2, .3, .1, 2.6, .92, 0, 225); box(2, .3, .1, 2.6, .92, 1, 120); for (let i = 0; i < 9; i++) box(2, .42 + i * .28, .24, .14, .62, 0, 120);
  box(3, .35, 0, 1.0, 2.15, 2, 255); box(3, .27, 2.15, 1.16, .5, 0, 130, .7); win(3, 1.85, .95, 1.0, 1.2);
  box(4, .2, .1, 2.8, 2.35, 3, 200); box(4, .2, 2.45, 2.8, .45, 2, 200); box(4, .2, .1, 2.8, .5, 3, 60); box(4, .2, .1, 2.8, .5, 2, 160);
  win(5, 1.3, 1.6, .6, .6);
  const t = new T.DataArrayTexture(d, n, n, L); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const PAINTS = [[17, [.87, .87, .84]], [10, [.84, .80, .72]], [7, [.70, .66, .59]], [14, [.86, .79, .62]], [12, [.86, .72, .38]], [8, [.60, .74, .60]], [5, [.52, .70, .68]], [8, [.83, .57, .52]], [7, [.80, .55, .38]], [6, [.55, .71, .82]], [3, [.62, .25, .22]]];
// every house its own coat: the same paint a little lighter or darker, warmer or colder
export const coat = (c, a, b) => [c[0] * (.86 + .16 * a) * (.98 + .05 * b), c[1] * (.86 + .16 * a), c[2] * (.86 + .16 * a) * (1.03 - .08 * b)].map(x => Math.min(x, .9));
const pale = c => { const h = Math.max(...c), s = (h - Math.min(...c)) / h, l = c[0] * .3 + c[1] * .6 + c[2] * .1, x = Math.min(Math.max((s - .40) / .22, 0), 1), k = .22 * (1 - x * x * (3 - 2 * x)); return [1.02, 1, .965].map((q, i) => c[i] + (l * q - c[i]) * k); };
const rand = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

export async function buildRing(ring, { u, renderer, city, M, main, refl, ground, shSt, shFar, lite, inst, quad, mat }) {
  const R = ring.meta, mk = (vs, f, uu = {}, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: lite ? { LITE: 1 } : {}, vertexShader: vs.trim(), fragmentShader: f.trim(), uniforms: { ...u, ...uu }, ...o }), two = { side: T.DoubleSide };
  const put = (g, m, scenes, order = 0, sphere) => { for (const s of [scenes].flat()) { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; if (!sphere) o.frustumCulled = false; g.boundingSphere = sphere ?? new T.Sphere(new T.Vector3(), 1000); s.add(o); } return g; };
  u.uPool.value = ring.light;

  // houses ---------------------------------------------------------------------------------------------------------
  const hp = ring.arr('h.p'), hn = ring.arr('h.n'), hh = ring.arr('h.h'), hf = ring.arr('h.f'), hg = ring.arr('h.flag'), hc = ring.arr('h.c'), hd = ring.arr('h.d'), party = ring.arr('h.party'), blocks = new Map(), casters = { P: [], I: [] }, total = PAINTS.reduce((a, q) => a + q[0], 0);
  const deck = []; let at = 0; for (let i = 0; i < hn.length; i++) {      // deck: the roofs near the piece, for roofs.js
    const n = hn[i], p = hp.subarray(at * 2, (at + n) * 2), F = hf[i], h = hh[i] * 2, flag = hg[i], hut = flag & 2, seed = rand(p[0] * .07, p[1] * .05), plain = hd[i] > 380; let cx = 0, cz = 0; for (let k = 0; k < n; k++) { cx += p[k * 2] / n; cz += p[k * 2 + 1] / n; }
    const key = Math.round(cx / 6600) * 100 + Math.round(cz / 6600); let b = blocks.get(key); if (!b) blocks.set(key, b = { P: [], N: [], C: [], U: [], I: [], x: [1e9, 1e9, -1e9, -1e9] });
    let q = rand(p[1], p[0]) * total, c = PAINTS[0][1]; for (const [w, col] of PAINTS) if ((q -= w) <= 0) { c = col; break; } c = hut && seed < .6 ? (seed < .3 ? [.40, .20, .13] : [.42, .40, .37]) : pale(coat(c, rand(p[0] * .3, 7), rand(p[1] * .3, 5))); const s8 = Math.floor(seed * 255), C = [...c.map(x => Math.round(Math.sqrt(x) * 255)), s8];
    const r = [0, 1, 2].map(k => hc[i * 3 + k] / 255), rg = r[0] * r[0] * .3 + r[1] * r[1] * .6 + r[2] * r[2] * .1, RC = [...r.map(x => Math.round(Math.sqrt(x * x * .74 + rg * .22) * 255)), s8], kind = (flag & 1 ? 32 : 0) + (F > 2 && !(flag & 4) ? 16 : 0), top = h + (hut ? 3 : F < 2 ? 8 : 20);
    const vert = (x, y, z, k, nx, ny, nz, uu, vv, col) => { b.P.push(Math.round(x), Math.round(y), Math.round(z), k); b.N.push(nx * 127, ny * 127, nz * 127, F); b.C.push(...col); b.U.push(uu, vv); return b.P.length / 4 - 1; };
    for (let k = 0; k < n; k++) { const m = (k + 1) % n, x0 = p[k * 2], z0 = p[k * 2 + 1], x1 = p[m * 2], z1 = p[m * 2 + 1], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, blank = party[at + k] || l < 32, nb = Math.max(Math.round(l / 64), 1) * 256, vt = top / h * F * 256, K = blank ? 2 : kind; b.x[0] = Math.min(b.x[0], x0); b.x[1] = Math.min(b.x[1], z0); b.x[2] = Math.max(b.x[2], x0); b.x[3] = Math.max(b.x[3], z0);
      if (x0 * nx + z0 * nz > ORBIT * 20) continue;           // it looks away from every place the camera can reach
      const a = vert(x0, -6, z0, K, nx, 0, nz, 0, 0, C); vert(x1, -6, z1, K, nx, 0, nz, nb, 0, C); vert(x1, top, z1, K, nx, 0, nz, nb, vt, C); vert(x0, top, z0, K, nx, 0, nz, 0, vt, C); b.I.push(a, a + 1, a + 2, a, a + 2, a + 3);
      if (hd[i] < 140) { const s = casters.P.length / 4; casters.P.push(x0, -6, z0, 0, x1, -6, z1, 0, x1, top, z1, 0, x0, top, z0, 0); casters.I.push(s, s + 1, s + 2, s, s + 2, s + 3); } }
    const pts = []; for (let k = 0; k < n; k++) pts.push(new T.Vector2(p[k * 2], p[k * 2 + 1])); const first = b.P.length / 4, cf = casters.P.length / 4; for (let k = 0; k < n; k++) { vert(p[k * 2], h, p[k * 2 + 1], 1, 0, 1, 0, 0, 0, RC); if (hd[i] < 140) casters.P.push(p[k * 2], h, p[k * 2 + 1], 0); }
    for (const t of T.ShapeUtils.triangulateShape(pts, [])) { b.I.push(first + t[0], first + t[1], first + t[2]); if (hd[i] < 140) casters.I.push(cf + t[0], cf + t[1], cf + t[2]); }
    if (!plain && F > 1) {                                    // the stair head and the water tank; further away nobody sees them
      let bl = 0, ax = 1, az = 0; for (let k = 0; k < n; k++) { const m = (k + 1) % n, dx = p[m * 2] - p[k * 2], dz = p[m * 2 + 1] - p[k * 2 + 1], l = Math.hypot(dx, dz); if (l > bl) { bl = l; ax = dx / l; az = dz / l; } }
      const TK = [...[.20, .205, .21].map((x, k) => Math.round(Math.sqrt((x * .8 + c[k] * .2) * (.82 + .36 * (seed * 37 % 1))) * 255)), s8];       // the tank: as tank() in materials.js
      const cube = (ox, oz, a, w, y0, y1, k, col) => { const X = cx + ax * ox - az * oz, Z = cz + az * ox + ax * oz, c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [X + ax * a * i - az * w * j, Z + az * a * i + ax * w * j]);
        for (let j = 0; j < 4; j++) { const q0 = c4[j], q1 = c4[(j + 1) % 4], ex = q1[0] - q0[0], ez = q1[1] - q0[1], l = Math.hypot(ex, ez), s = vert(q0[0], y0, q0[1], k, ez / l, 0, -ex / l, 0, 0, col); vert(q1[0], y0, q1[1], k, ez / l, 0, -ex / l, 0, 0, col); vert(q1[0], y1, q1[1], k, ez / l, 0, -ex / l, 0, 0, col); vert(q0[0], y1, q0[1], k, ez / l, 0, -ex / l, 0, 0, col); b.I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
        const s = vert(...[c4[0][0], y1, c4[0][1]], k, 0, 1, 0, 0, 0, col); for (let j = 1; j < 4; j++) vert(c4[j][0], y1, c4[j][1], k, 0, 1, 0, 0, 0, col); b.I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
      if (bl > 130) { cube((seed - .5) * bl * .4, 0, 32, 26, h, h + 48, 2, C); cube((seed - .5) * bl * .4 + 6, 4, 11, 11, h + 48, h + 74, 2, TK); } else cube(0, 0, 11, 11, h, h + 26, 2, TK);
      if (hd[i] < 260 && !hut) { const Q = [...p].map(x => x * .05), o = bl > 130 ? (seed - .5) * bl * .4 : 0, on = (x, z) => { let c = false; for (let k = 0, j = n - 1; k < n; j = k++) if (Q[k * 2 + 1] > z !== Q[j * 2 + 1] > z && x < (Q[j * 2] - Q[k * 2]) * (z - Q[k * 2 + 1]) / (Q[j * 2 + 1] - Q[k * 2 + 1]) + Q[k * 2]) c = !c; return c; };
        const X = Q.filter((_, k) => !(k & 1)), Z = Q.filter((_, k) => k & 1), a0 = Math.min(...X), a1 = Math.max(...X), b0 = Math.min(...Z), b1 = Math.max(...Z); deck.push({ y: h * .05, dir: [ax, az], on, at: R => [a0 + (a1 - a0) * R(), b0 + (b1 - b0) * R()], avoid: [[(cx + ax * o) * .05, (cz + az * o) * .05, bl > 130 ? 2.4 : 1.2]], near: hd[i] < 90 }); } }
    at += n; }
  const win = windows(), houseM = mk(HOUSE_V, HOUSE_F, { uWin: v(win) }, two), houseD = mk(HOUSE_V, DEPTH_F, {}, two); let tris = 0; const houses = [];
  for (const b of blocks.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(b.P), 4)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(b.N), 4)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(b.C), 4, true)); g.setAttribute('aU', new T.BufferAttribute(new Int16Array(b.U), 2)); g.setIndex(new T.BufferAttribute(new (b.P.length / 4 > 65535 ? Uint32Array : Uint16Array)(b.I), 1)); tris += b.I.length / 3;
    const x = b.x.map(q => q * .05), s = new T.Sphere(new T.Vector3((x[0] + x[2]) / 2, 8, (x[1] + x[3]) / 2), Math.hypot(x[2] - x[0], x[3] - x[1]) / 2 + 24); put(g, houseM, [main, refl], 0, s); put(g, houseD, shFar, 0, s); houses.push(g); }
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(casters.P), 4)); g.setIndex(new T.BufferAttribute(new Uint32Array(casters.I), 1));       // the nearest houses throw shadows on the piece
    put(g, mk(HEAD + `in vec4 position; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position.xyz*.05,1.); gl_Position.z=max(gl_Position.z,-gl_Position.w); }`, DEPTH_F, {}, two), shSt); }

  // the ground: the same colours as on the piece, painted once --------------------------------------------------------
  const tri = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), cam0 = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1), draw = (m, rt, layer) => { const s = new T.Scene(), q = new T.Mesh(tri, m); q.frustumCulled = false; s.add(q); renderer.setRenderTarget(rt, layer); renderer.render(s, cam0); };
  await breath(renderer); const G = new T.WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: lite ? 2 : 8 }), bake = mk(PASS_V, GROUND_BAKE, { uGroundTex: v(ring.ground), uRingMask: v(ring.mask) }, { depthTest: false, depthWrite: false }); draw(bake, G); bake.dispose(); ring.ground.dispose();
  const gm = mk(GROUND_V, GROUND_F, { uBaked: v(G.texture) }, two), gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(ring.arr('g.p'), 4)); gg.setIndex(new T.BufferAttribute(ring.arr('g.i'), 1)); put(gg, gm, [main, ground], 3);
  { const p = [0, -28, 0, 6], ix = []; for (let i = 0; i < 64; i++) { p.push(Math.round(Math.cos(i / 32 * Math.PI) * 19700), -28, Math.round(Math.sin(i / 32 * Math.PI) * 19700), 6); ix.push(0, i + 1, (i + 1) % 64 + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(p), 4)); g.setIndex(ix); put(g, gm, [main, ground], 4); }      // behind the hairlines between the pieces of the puzzle

  // trees: pictures of the models from five heights ---------------------------------------------------------------------
  const S = 256, imp = new T.WebGLArrayRenderTarget(S, S, 40, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), tmp = new T.WebGLRenderTarget(S * 2, S * 2, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }), kinds = [], order = R.tree_order, shot = new T.OrthographicCamera(-1, 1, 1, -1, 0, 100);
  const shotM = mk(TREE_V, TREE_F.replace('gSnow=0.; ', '').replace(/o=vec4\(lit\(.*\),al\); }/, 'c*=vA.x*(leaf?.62+.38*clamp(N.y*.5+.6,0.,1.):.8); if(palm) c*=vec3(.56,.74,.80); al=step(.35,al); if(al<.5) discard; o=vec4(sqrt(c),1.); }'), { uTex: v(city.tex.trees), uWind: v(0), uGrow: v(1) }, two), copy = mk(PASS_V, `precision highp float; uniform sampler2D uT; in vec2 vUv; out vec4 o; void main(){ o=texture(uT,vUv); }`, { uT: v(tmp.texture) }, { depthTest: false, depthWrite: false });
  // what stands in the pictures: a model for each season, only the palms have more than one
  const geos = {}, stage = (name, sx, sy, flag, rnd) => { const own = name === 'fir', t = own ? FIR : M.trees.find(q => q.name === name), H = t.height * sy, w = Math.max(t.crown[3] + Math.abs(t.crown[0]), t.crown[5] + Math.abs(t.crown[2])) * 1.08 * sx, rad = Math.hypot(H / 2, w) * .5 + Math.max(H / 2, w) * .5;
    const g = inst(geos[name] ??= own ? firGeo(1) : city.geo(`t.${name}.1`, { position: 'p', aN: 'n', uv: 'u', aA: 'a' }), new Float32Array([0, 0, 0, 0, sx, sy, rnd, flag]), 8, [['iA', 4, 0], ['iB', 4, 4]]), s = new T.Scene(), o = new T.Mesh(g, shotM); o.frustumCulled = false; s.add(o); return { s, H, rad, v: new T.Vector4(rad, H / 2, H, w) }; };
  const stages = Array.from({ length: 8 }, (_, k) => { const name = order[k < 7 ? k : order.indexOf('SM_Millettia_pinnata_01')], q = SWAPS[name], r = [.5, .26, .17, .02, .33, .24, .42, .29][k]; return q ? [stage(name, 1, 1, 0, .5), stage(q[0], q[1], q[2], 0, r), stage('fir', q[3], q[4], 0, r)] : [stage(name, 1, 1, k === 7 ? 1 : 0, r)]; }), now = stages.map(() => 0);
  const shoot = k => { const { s, H, rad } = stages[k][now[k]]; for (let e = 0; e < 5; e++) { const a = (e + .14) * 21.5 * Math.PI / 180, d = Math.min(a, 1.565); shot.left = shot.bottom = -rad; shot.right = shot.top = rad; shot.position.set(0, H / 2 + Math.sin(d) * 50, Math.cos(d) * 50); shot.up.set(0, 1, 0); shot.lookAt(0, H / 2, 0); shot.updateMatrixWorld(); shot.updateProjectionMatrix(); renderer.setRenderTarget(tmp); renderer.clear(); renderer.render(s, shot); imp.texture.generateMipmaps = e === 4; draw(copy, imp, k * 5 + e); } renderer.setRenderTarget(null); };
  for (let k = 0; k < 8; k++) { kinds.push(stages[k][0].v.clone()); await breath(renderer); shoot(k); }
  let left = 0, turn = 0;      // the pictures are taken again while the season changes, one tree a frame
  const season = (s, moving) => { stages.forEach((q, k) => { if (q.length < 2) return; let i = 0; for (const j of [1, 2]) if (s.grow(j) > s.grow(i)) i = j; if (i !== now[k]) { now[k] = i; shoot(k); } kinds[k].copy(q[i].v).multiplyScalar(Math.max(s.grow(i), .001)); }); if (moving) left = 9; for (let n = lite ? 1 : 2; n > 0 && left > 0; n--, left--) { shoot(turn); turn = (turn + 1) % 8; } return left > 0; };
  const tp = ring.arr('t.p'), tk = ring.arr('t.k'), ts = ring.arr('t.s'), td = ring.arr('t.d'); let belt = 0; while (belt < td.length && td[belt] < (lite ? 25 : 45)) belt++;          // the nearest ones are real trees, see main.js
  const line = i => { const k = tk[i] & 15, s = ts[i] / 50; return [tp[i * 2] * .05, tp[i * 2 + 1] * .05, s, tk[i] > 15 ? 7 : k, rand(tp[i * 2], tp[i * 2 + 1]), 0]; }, n = td.length - belt, ti = new Float32Array(n * 6); for (let i = 0; i < n; i++) ti.set(line(belt + i), i * 6);
  const near = {}; for (let i = 0; i < belt; i++) { const s = ts[i] / 50; (near[order[tk[i] & 15]] ??= []).push(tp[i * 2] * .05, -.05, tp[i * 2 + 1] * .05, rand(i, 3) * 6.28, s, s, rand(i, 7), tk[i] > 15 ? 1 : 0); }
  const qd = new T.BufferGeometry(); qd.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); qd.setIndex([0, 1, 2, 0, 2, 3]);
  const TA = [['iA', 4, 0], ['iB', 2, 4]], tu = { uImp: v(imp.texture), uKind: v(kinds), uCal: u.uCal = v(new T.Vector4(1.16, 1.14, 1.18, .35)), uSun2: u.uSun2 = v(1.04), uVis: u.uVis = v(.68) }, tg = inst(qd, ti, 6, TA); const tm = mk(TREE_IV, TREE_IF, { ...tu, uFlat: v(0) }, { ...two, alphaToCoverage: true }); put(tg, tm, [main, lite ? ground : refl], 2);
  const mine = lite ? put(inst(qd, new Float32Array(2048 * 6), 6, TA, true), tm, main, 2) : null; if (mine) mine.instanceCount = 0;      // tablets: the trees of the piece itself, when the camera is far
  const flat = mk('#define FLAT\n' + TREE_IV, TREE_DF, { ...tu, uFlat: v(1) }, two); put(tg, flat, shFar);
  const row = (t, o) => { const d = t.src ?? t.d; return [d[o], d[o + 2], d[o + 5], d[o + 7] > .5 ? 7 : order.indexOf(t.name), d[o + 6], 0]; }, own = trees => { const a = []; for (const t of trees) for (let i = 0; i < t.n; i++) if (t.d[i * 8 + 5] * t.h > 2.5) a.push(...row(t, i * 8)); put(inst(qd, new Float32Array(a), 6, TA), flat, shFar); };       // the trees of the piece in the far shadow map

  const far = await buildFar({ mk, put, draw, renderer, main, lite, houses, trees: tg, win, tu, ground: G.texture, mask: ring.mask, HEAD, RING, PASS_V, HOUSE_V, HOUSE_F, TREE_IV, TREE_IF }); ring.mask.dispose();

  // street lamps: posts, halos ------------------------------------------------------------------------------------------
  const L = ring.arr('l'), post = [[], [], []], names = ['SM_NSC_Lamp_1000_200', 'SM_NSC_Lamp_650_100', 'SM_NSC_Lamp_550_80'], halo = [], spill = [];
  for (let i = 0; i < L.length; i += 7) { const [d, x, z, yaw, arm, h, kd] = L.subarray(i, i + 7), c = R.lamp_kinds[kd], hi = h - .24 > 8, m = h > 7 ? 0 : h > 6 ? 1 : 2, hx = x + Math.cos(yaw) * arm * .875, hz = z - Math.sin(yaw) * arm * .875, f = 1 - .5 * Math.min(Math.max((Math.hypot(x, z) - 600) / 400, 0), 1), mx = Math.max(...c);
    if (d < 420) post[m].push(x, 0, z, yaw, arm / [2, 1, .8][m], h / [10, 6.5, 5.5][m], 1, 0, ...c, 1); if (f > .02) halo.push(hx, h - .24, hz, hi ? 1.5 : 1.0, ...c.map(q => q / mx * 2.4 * f), 1); if (d < 26) spill.push({ p: [hx, h - .24, hz], r: hi ? 34 : 24, c: c.map(q => q * (hi ? 125 : 52)), cone: 1, glow: 0 }); }
  const lm = mk(LAMP_V, LAMP_F); post.forEach((a, i) => { if (a.length && city.has(`l.${names[i]}.p`)) put(inst(city.geo(`l.${names[i]}`), new Float32Array(a), 12, [['iA', 4, 0], ['iS', 3, 4], ['iC', 4, 8]]), lm, main); });
  put(inst(quad, new Float32Array(halo), 8, [['iA', 4, 0], ['iC', 4, 4]]), mat.glow, [main, refl], 20);

  // cars far from the camera ---------------------------------------------------------------------------------------------
  const cp = [], cn = [], ci = [], face = (a, n, k) => { const s = cp.length / 4; for (const q of a) { cp.push(...q, k); cn.push(...n); } ci.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const cube = (x0, x1, y0, y1, z, t, k) => { const a = x0 * t, b = x1 * t; face([[a, y1, -z], [b, y1, -z], [b, y1, z], [a, y1, z]], [0, 1, 0], k); face([[x0, y0, z], [x1, y0, z], [b, y1, z], [a, y1, z]], [0, 0, 1], k); face([[x0, y0, -z], [x1, y0, -z], [b, y1, -z], [a, y1, -z]], [0, 0, -1], k); face([[x1, y0, -z], [x1, y0, z], [b, y1, z], [b, y1, -z]], [1, 0, 0], k); face([[x0, y0, -z], [x0, y0, z], [a, y1, z], [a, y1, -z]], [-1, 0, 0], k); };
  cube(-.5, .5, .14, .56, .47, 1, 0); cube(-.40, .24, .56, 1, .43, .82, 1); for (const s of [-1, 1]) { face([[.505, .30, s * .45], [.505, .30, s * .22], [.505, .46, s * .22], [.505, .46, s * .45]], [1, 0, 0], 2); face([[-.505, .32, s * .45], [-.505, .32, s * .25], [-.505, .46, s * .25], [-.505, .46, s * .45]], [-1, 0, 0], 3); }
  const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(cp, 4)); bg.setAttribute('aN', new T.Float32BufferAttribute(cn, 3)); bg.setIndex(ci); const cars = put(inst(bg, new Float32Array(160 * 12), 12, [['iA', 4, 0], ['iC', 4, 4], ['iD', 4, 8]], true), mk(CAR_V, CAR_F, {}, two), [main, refl]); cars.instanceCount = 0;
  return { deck, far, near, spill, own, row, mine, season, cars, max: 160, tris: Math.round(tris), blocks: blocks.size, trees: n };
}
