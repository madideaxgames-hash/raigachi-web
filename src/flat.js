// What is inside the open storey: four furnished flats, mirror copies of one mesh, and the floor with its rugs. Made by tools/web_furniture.py.
// No textures but the rugs: plain colours, wood grain and marble by formula, and light baked into the points (open sky, lamps of the evening).
// The file comes after the city is on the screen and is drawn only while a storey is open.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT } from './glsl.js?v=e77e175a';
import { unpack } from './data.js?v=e77e175a';

const MAX = 3;                          // storeys furnished at once: the open one and those just being covered
const TURN = `vec3 turn(vec3 q){ return vec3(q.x*uAx.x+q.z*uAx.z,q.y,q.x*uAx.y+q.z*uAx.w); }\n`;
const EVENING = `const vec3 DAY=vec3(.33,.305,.27), EVE=vec3(1.,.70,.42);\n`;
const BACK = `vec3 stepBack(vec3 c, bool mine){ return mine||uPart.y<.001?c:mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.27,.28,.31),uPart.y); }
`;
const VS = HEAD + `uniform vec4 uAx, uIn[${MAX}]; uniform float uLag[${MAX}]; in vec4 aP, aN, aC; out vec3 vP, vN, vQ; out vec4 vC; out vec2 vL; flat out ivec2 vK; flat out vec2 vF;       // vF: number that picks the cloth, gLag
${TURN}void main(){ int i=gl_InstanceID&3, f=gl_InstanceID>>2; vF=vec2(uIn[f].w,uLag[f]); vec3 s=vec3((i&1)==0?1.:-1.,1.,i<2?1.:-1.); vec3 q=aP.xyz/2900.; vQ=q; vP=uIn[f].xyz+turn(q*s); vN=turn(aN.xyz/127.*s); float l=aP.w/32767.; vL=vec2(aN.w/127.,l*l*4.); vC=vec4(aC.rgb*aC.rgb,0.); vK=ivec2(int(aC.a*255.+.5),i); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FS = HEAD + LIGHT + `in vec3 vP, vN, vQ; flat in vec2 vF; in vec4 vC; in vec2 vL; flat in ivec2 vK; out vec4 o; uniform vec2 uPart;       // the chosen flat and how much the others step back
${EVENING}${BACK}void main(){ gLag=vF.y; gSnow=0.; vec3 N=normalize(vN), V=normalize(cameraPosition-vP), c=vC.rgb; int k=vK.x; bool back=gl_FrontFacing==(vK.y==1||vK.y==2); float ao=vL.x, lamp=vL.y, rough=.85, spec=.12, tr=0.; vec3 e=vec3(0);
  float px=length(fwidth(vP)), fine=clamp(1.3-px*28.,0.,1.);
  if(k==1){ bool up=abs(N.y)>.6; float a=up?vQ.z*34.:(vQ.x+vQ.z)*34., b=up?vQ.x*1.6:vQ.y*1.6; float g=vn(vec2(a,b))*.6+vn(vec2(a*2.7,b*1.7+9.))*.4; c*=mix(1.,.80+.38*g,fine); rough=.55; spec=.25; }
  else if(k==2){ vec2 q=vQ.xz*2.2+vec2(vQ.y*1.7); float w=fbm3(q*1.3)*2.4, v=abs(sin((q.x*.9+q.y*1.4+w)*3.1)); c*=mix(vec3(.93),mix(vec3(.36,.35,.35),vec3(1.),smoothstep(.0,.34,v)),.35+.5*fbm3(q*2.7+5.)); rough=.25; spec=.6; }
  else if(k==3){ rough=.28; spec=.7; }
  else if(k==4){ e=c*mix(.35*max(uSunDir.y,.0),2.6,uLampOn); }
  else if(k==5){ if(dot(N,V)<0.) N=-N; tr=.55; c*=.8+.45*vn(vQ.xz*9.+vQ.y*5.); ao=mix(ao,1.,.25); }
  else if(k==6){ float h=h1(vec2(float(vK.y)*7.+2.,vF.x)); vec3 p=h<.22?vec3(1.,.52,.28):h<.42?vec3(.95,.36,.20):h<.60?vec3(.42,.50,.26):h<.78?vec3(.22,.34,.52):vec3(.95,.66,.24); c=p*(.045+dot(c,vec3(1.3))); }
  if(back&&k!=5){ N=-N; if(k!=0&&k!=6){ c=vec3(.10,.085,.075); spec=0.; } ao*=.7; }
  e+=c*(DAY*max(uSunDir.y,.2)*(1.-uLampOn)*(.35+.65*ao)+EVE*uLampOn*(lamp+.10*ao)); if(k==3&&uLampOn>.01) e+=EVE*uLampOn*lamp*.10*pow(1.-max(dot(N,V),0.),3.);
  o=vec4(lit(vP,Surf(c,N,rough,spec,ao*ao*.35+ao*.65,tr,e)),1.); o.rgb=stepBack(o.rgb,vK.y==int(uPart.x+.5)); }`;
const FLOOR_V = HEAD + `uniform vec4 uAx, uIn[${MAX}]; uniform float uLag[${MAX}]; in vec3 position; out vec3 vP; out vec2 vQ; flat out float vF;
${TURN}void main(){ vQ=position.xz; vF=uLag[gl_InstanceID]; vP=uIn[gl_InstanceID].xyz+turn(position); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FLOOR_F = HEAD + LIGHT + `uniform sampler2D uMap, uRugs; uniform vec2 uSpan, uPart; in vec3 vP; in vec2 vQ; flat in float vF; out vec4 o;
${EVENING}${BACK}void main(){ gLag=vF; gSnow=0.; vec2 a=abs(vQ), t=a/uSpan; vec4 r=texture(uRugs,t); vec2 l=texture(uMap,t).rg; l.y*=l.y*4.; float px=length(fwidth(vQ)), fine=clamp(1.3-px*22.,0.,1.), rough=.5, spec=.22; vec3 c;
  bool hall=a.x<4.9&&a.y<3.9, bath=a.x>4.9&&a.x<6.8&&a.y<2.3;
  if(hall||bath){ vec2 q=a/(hall?vec2(.8,.8):vec2(.4,.4)), j=.5-abs(fract(q)-.5); float g=1.-smoothstep(.006,.006+px*2.2,min(j.x,j.y)*(hall?.8:.4)); c=(hall?vec3(.40,.375,.34):vec3(.52,.50,.46))*(.93+.12*h1(floor(q)))*(1.-.35*g*fine); rough=.35; spec=.35; }
  else { vec2 q=vec2(a.x/1.5,a.y/.16); float row=floor(q.y); q.x+=h1(vec2(row,3.))*7.; float id=h1(vec2(floor(q.x),row)); c=mix(vec3(.42,.275,.155),vec3(.56,.385,.23),id); float g=vn(vec2(a.x*2.2+id*31.,a.y*46.)); c*=mix(1.,.84+.30*g,fine); vec2 j=.5-abs(fract(q)-.5); c*=1.-.45*fine*(1.-smoothstep(.0,.004+px,min(j.x*1.5,j.y*.16))); }
  if(r.a>.01){ vec3 w=r.rgb*r.rgb*(.9+.2*fine*(vn(a*70.)-.5)); c=mix(c,w,r.a); rough=mix(rough,.95,r.a); spec*=1.-r.a; }
  vec3 e=c*(DAY*max(uSunDir.y,.2)*(1.-uLampOn)*(.35+.65*l.x)+EVE*uLampOn*(l.y+.10*l.x)); o=vec4(lit(vP,Surf(c,vec3(0,1,0),rough,spec,l.x*l.x*.5+l.x*.5,0.,e)),1.); o.rgb=stepBack(o.rgb,!hall&&(vQ.x<0.?1:0)+(vQ.y<0.?2:0)==int(uPart.x+.5)); }`;

// edge: the outline of the floor, [x, z] points; returns the group to show and to hide
export function openFlat({ mat, ax, main, shadow, ball, edge }) {
  const all = new T.Group(), two = { side: T.DoubleSide }, base = new URL('../assets/', import.meta.url); all.matrixAutoUpdate = false; all.visible = false; main.add(all); const dark = new T.Group(); dark.matrixAutoUpdate = false; dark.visible = false; shadow.add(dark);
  const at = Array.from({ length: MAX }, () => new T.Vector4(0, -50, 0, 0)), late = new Array(MAX).fill(0), uIn = { value: at }, uLag = { value: late }, uPart = { value: new T.Vector2() }, many = [], count = n => { for (const [g, k] of many) g.instanceCount = k * n; };
  const put = (g, m, to = all) => { g.boundingSphere = ball; const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; to.add(o); };
  const load = async () => {
    const [raw, pic] = await Promise.all([fetch(new URL('flat.bin', base), { cache: 'no-cache' }).then(r => r.arrayBuffer()), fetch(new URL('flat_rugs.webp', base), { cache: 'no-cache' }).then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
    const b = (await unpack(new Uint8Array(raw))).slice().buffer, [nv, ni, w, h] = new Uint32Array(b, 0, 4), px = new Float32Array(b, 16, 1)[0]; let at = 20; const take = (C, n) => { const a = new C(b, at, n); at += a.byteLength; return a; };
    const g = new T.InstancedBufferGeometry(); many.push([g, 4]); g.setAttribute('aP', new T.BufferAttribute(take(Int16Array, nv * 4), 4)); g.setAttribute('aN', new T.BufferAttribute(take(Int8Array, nv * 4), 4)); g.setAttribute('aC', new T.BufferAttribute(take(Uint8Array, nv * 4), 4, true)); g.setIndex(new T.BufferAttribute(take(Uint16Array, ni), 1)); at += -at & 3;
    const map = new T.DataTexture(take(Uint8Array, w * h * 2), w, h, T.RGFormat); map.magFilter = map.minFilter = T.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
    const rugs = new T.Texture(pic); rugs.flipY = false; rugs.premultiplyAlpha = false; rugs.colorSpace = T.NoColorSpace; rugs.minFilter = T.LinearMipmapLinearFilter; rugs.anisotropy = 4; rugs.needsUpdate = true;
    const p = []; edge.forEach((q, i) => { const r = edge[(i + 1) % edge.length]; p.push(0, .012, 0, r[0], .012, r[1], q[0], .012, q[1]); }); const f = new T.InstancedBufferGeometry(); many.push([f, 1]); count(1); f.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    put(f, mat.mk(FLOOR_V, FLOOR_F, { ...ax, uIn, uLag, uPart, uMap: { value: map }, uRugs: { value: rugs }, uSpan: { value: new T.Vector2(w * px, h * px) } }, two)); put(g, mat.mk(VS, FS, { ...ax, uIn, uLag, uPart }, two)); put(g, mat.mk(VS.replace('/2900.;', '/2900.-aN.xyz*3.2e-4;'), HEAD + 'out vec4 o; void main(){ o=vec4(1.); }', { ...ax, uIn, uLag }, two), dark); all.ready = true;
  };
  // where: [x, y, z, number of the cloth] of every storey to furnish; lag: metres back to its place on the shadow map
  all.show = where => { const n = Math.min(where.length, MAX); all.visible = dark.visible = n > 0; for (let i = 0; i < n; i++) at[i].set(...where[i]); if (n) count(n); }; all.lag = d => { for (let i = 0; i < MAX; i++) late[i] = d[i] ?? 0; }; all.part = uPart; all.load = () => (all.loading ??= load()); return all;
}
