// The city beyond the surroundings, to the horizon: like the wings of a stage, rows of painted houses and trees one behind another, and a ground that goes on.
// The rows are pictures of our own far city (ring.js), taken once at the start from the side: paint, the way a wall looks, windows lit at night.
import * as T from '../vendor/three.module.js';
import { breath } from './lite.js?v=1fbf8ffc';

const SIDES = 6, LONG = 1024, TALL = 40, PX = 2, FRONT = 560, DEEP = 80, TILT = 3 * Math.PI / 180, v = x => ({ value: x });
export const FIRST = 1006, LAST = 4300;                               // metres from the middle: the first row, the last one

const ROW_V = `
in vec3 position, aT; out vec3 vP; out vec3 vT;        // aT: place along the row in pictures, height 0..1, which picture
void main(){ vP=position; vT=aT; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const ROW_F = `
uniform sampler2DArray uRow; in vec3 vP, vT; out vec4 o;
void main(){ float s=mod(vT.x+1.,2.)-1., u=abs(s); int l=int(vT.z+.5)*3; vec4 t=texture(uRow,vec3(u,vT.y,l)); float m=max(log2(max(fwidth(vT.x)*${LONG * PX}.,fwidth(vT.y)*${TALL * PX}.)),0.);
  vec3 lamp=vec3(0); float la=0.;
  if(uLampOn>.01){ float q=vT.x*31., id=floor(q), r=h1(vec2(id,vT.z*7.+length(vP.xz)*.01)); vec2 d=vec2((fract(q)-.3-.4*r)*${LONG}./31.,vP.y-5.5-3.*r); float w=.55+fwidth(vP.y)*.9; la=step(.42,r)*exp(-dot(d,d)/(w*w))*uLampOn; lamp=mix(vec3(1.,.52,.16),vec3(.80,.90,1.),step(.86,r))*la*2.2; }
  float a=t.a*(1.+.20*m); a=clamp((a-.40)/max(fwidth(a),.12)+.5,0.,1.); a=max(a,min(la*1.5,1.)); if(a<.04) discard;
  vec3 c=t.rgb/max(t.a,.02); c*=c; vec4 n=texture(uRow,vec3(u,vT.y,l+1)); vec3 k=n.rgb/max(n.a,.02); vec2 g=k.xy*2.-1.; vec3 F=-normalize(vec3(vP.x,0.,vP.z)), X=vec3(F.z,0.,-F.x);
  vec3 N=normalize(X*g.x*(s<0.?-1.:1.)+vec3(0.,g.y,0.)+F*sqrt(max(1.-dot(g,g),.02))); { float gr=smoothstep(1.05,1.5,c.g/max(max(c.r,c.b*1.5),.004)), l=dot(c,vec3(.3,.6,.1)), id=vn(vec2(vT.x*46.,vT.z*9.+vT.y*2.)); c=mix(c,l*mix(vec3(2.9,1.55,.20),vec3(3.6,1.05,.12),id),gr*uFall*.85*(1.-uSnow)); c=mix(c,mix(vec3(l)*vec3(1.35,1.15,1.05),SNOW,smoothstep(.10,.75,N.y)*.75),gr*uSnow); c=mix(c,SNOW,uSnow*(1.-gr)*smoothstep(.5,.9,N.y)); } c*=(1.-.18*uWet)*ringLight(vP,N,k.z,.86,.30);
  if(uLampOn>.01){ vec3 e=texture(uRow,vec3(u,vT.y,l+2)).rgb/max(t.a,.05); c+=e*e*2.*uLampOn; } o=vec4(veil(c+lamp,vP),a); }`;
const LAND_V = `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
// the ground beyond: our own piece of land in mirrors, with the roofs and the crowns painted on it, since from above they are seen between the rows
const LAND_F = `
uniform sampler2D uTop; in vec3 vP; out vec4 o;
void main(){ vec2 u=abs(mod(vP.xz/2048.+1.5,2.)-1.); vec3 c=texture(uTop,u).rgb; c*=c*(1.-.24*uWet); { float gr=smoothstep(1.05,1.5,c.g/max(max(c.r,c.b*1.5),.004)); c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(2.7,1.45,.24),gr*uFall*.8*(1.-uSnow)); c=mix(c,SNOW,uSnow*mix(.80,.42,gr)); } vec3 Q=vec3((u.x-.5)*2048.,0.,(u.y-.5)*2048.); o=vec4(veil(c*(ringLight(vP,vec3(0,1,0),.80,.80,0.)+poolLight(Q,vec3(0,1,0))),vP),1.); }`;
const TOP_F = `
uniform sampler2D uBaked, uRingMask; in vec2 vUv; out vec4 o;
void main(){ vec3 c=texture(uBaked,vUv).rgb; c*=c; vec4 q=texture(uRingMask,vUv); vec2 p=vUv*2048.; float r=h1(floor(p/13.)), n=fbm3(p*.21); vec3 roof=mix(vec3(.40,.385,.355),vec3(.52,.50,.46),r); roof=mix(roof,vec3(.27,.13,.09),step(.84,r)); roof*=.7+.6*n;
  c=mix(c,vec3(.040,.062,.020)*(.55+.9*n),q.g*.85*(1.-q.r)); c=mix(c,roof,q.r); o=vec4(sqrt(c),1.); }`;

// ctx: what ring.js has: mk(vertex, fragment, uniforms, options), put, draw(material, target, layer), renderer, houses (geometries), trees (geometry), text of the shaders, the picture of the ground
export async function buildFar({ mk, put, draw, renderer, main, lite, houses, trees, win, tu, ground, mask, HEAD, RING, PASS_V, HOUSE_V, HOUSE_F, TREE_IV, TREE_IF }) {
  const W = LONG * PX, H = TALL * PX, rows = new T.WebGLArrayRenderTarget(W, H, SIDES * 3, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: lite ? 1 : 4 }), tmp = new T.WebGLRenderTarget(W * 2, H * 2, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  rows.texture.wrapS = T.ClampToEdgeWrapping;

  // the pictures ---------------------------------------------------------------------------------------------------------
  const cam = new T.OrthographicCamera(-LONG / 2, LONG / 2, 0, 0, 1, 2), back = 8000, two = { side: T.DoubleSide }, X = v(new T.Vector3()), one = { uLampOn: v(1), uWet: v(0), uWin: v(win), uBx: X }, copy = mk(PASS_V, 'precision highp float; uniform sampler2D uT; in vec2 vUv; out vec4 o; void main(){ o=texture(uT,vUv); }', { uT: v(tmp.texture) }, { depthTest: false, depthWrite: false });
  const cut = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw Error('far.js: ' + a); return s.slice(0, i) + b; }, HO = ['o=vec4(sqrt(clamp(c,0.,1.)),1.); }', 'o=vec4(vec2(dot(N,uBx),N.y)*.5+.5,vis,1.); }', 'o=vec4(sqrt(min(e*.5,vec3(1))),1.); }'], TO = ['o=vec4(sqrt(clamp(c*vL.x,0.,1.)),1.); }', 'vec2 q=(vU.xy-.5)*2.; vec3 n=normalize(vec3(.75*q.x,.22+.75*q.y,.6)); o=vec4(n.xy*.5+.5,(.62+.26*n.y)*.62,1.); }', 'o=vec4(0.,0.,0.,1.); }'];
  const hs = HO.map(t => mk(HOUSE_V, cut(HOUSE_F, 'float sh=farShadow', t).replace('uniform sampler2DArray uWin;', 'uniform sampler2DArray uWin; uniform vec3 uBx;'), one, two)), tv = '#define FLAT\n' + TREE_IV.replace('vL=vec3(0);', 'vL=vec3(.80+.4*fract(iB.x*17.),0.,0.);'), ts = TO.map(t => mk(tv, cut(TREE_IF, 'o=vec4(veil(', 'if(a<.5) discard; ' + t), { ...tu, uFlat: v(0) }, two));
  const scene = new T.Scene(), hm = houses.map(g => { const o = new T.Mesh(g, hs[0]); o.matrixAutoUpdate = false; scene.add(o); return o; }), tm = new T.Mesh(trees, ts[0]); tm.matrixAutoUpdate = false; tm.frustumCulled = false; scene.add(tm);
  for (let k = 0; k < SIDES; k++) { await breath(renderer);
    const a = k / SIDES * Math.PI * 2 + .3, d = new T.Vector3(Math.cos(a) * Math.cos(TILT), -Math.sin(TILT), Math.sin(a) * Math.cos(TILT)), c = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(FRONT + DEEP / 2), low = -Math.sin(TILT) * DEEP / 2;
    cam.position.copy(c).addScaledVector(d, -back); cam.up.set(0, 1, 0); cam.lookAt(c); cam.bottom = low; cam.top = low + TALL; cam.near = back - DEEP / 2; cam.far = back + DEEP / 2; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); X.value.set(-Math.sin(a), 0, Math.cos(a));
    for (let p = 0; p < 3; p++) { for (const o of hm) o.material = hs[p]; tm.material = ts[p]; renderer.setRenderTarget(tmp); renderer.clear(); renderer.render(scene, cam); draw(copy, rows, k * 3 + p); } }
  const top = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: lite ? 2 : 8 }), tp = mk(PASS_V, HEAD + 'precision highp float;\n' + RING + TOP_F, { uBaked: v(ground), uRingMask: v(mask) }, { depthTest: false, depthWrite: false }); draw(tp, top);
  renderer.setRenderTarget(null); tmp.dispose(); for (const m of [...hs, ...ts, copy, tp]) m.dispose();

  // the rows: each one a round wall, the nearest first -------------------------------------------------------------------
  const P = [], A = [], I = [], N = 96, step = lite ? 1.125 : 1.085, low = -Math.sin(TILT) * DEEP / 2; let n = 0;
  for (let r = FIRST; r < LAST; r *= step, n++) {
    const tiles = 2 * Math.round(Math.PI * r / LONG), turn = n * 2.399, k = .92 + .22 * ((n * .618) % 1), first = P.length / 3;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2 + turn, c = Math.cos(a) * r, s = Math.sin(a) * r; P.push(c, low, s, c, low + TALL * k, s); A.push(i / N * tiles, 0, n * 5 % SIDES, i / N * tiles, 1, n * 5 % SIDES); if (i < N) { const j = first + i * 2; I.push(j, j + 2, j + 3, j, j + 3, j + 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(A, 3)); g.setIndex(I);
  put(g, mk(HEAD + ROW_V, HEAD + RING + ROW_F, { uRow: v(rows.texture) }, { ...two, alphaToCoverage: true }), main, 3);

  // the ground ---------------------------------------------------------------------------------------------------------------
  const R = [970, 1250, 1700, 2600, 4200, 7000], q = [], ix = []; R.forEach((r, j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; q.push(Math.cos(a) * r, -1.5, Math.sin(a) * r); if (j) { const b = (j - 1) * N, c = j * N, m = (i + 1) % N; ix.push(b + i, c + i, c + m, b + i, c + m, b + m); } } });
  const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(q, 3)); f.setIndex(ix); put(f, mk(HEAD + LAND_V, HEAD + RING + LAND_F, { uTop: v(top.texture) }, two), main, 4);
  return { rows, top, n };
}
