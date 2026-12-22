// Soft light of the sky and of the neighbours. Once, at the start: for a grid of points over the piece, how much sky each one sees and from which side,
// and what colour the things around it have. The materials read it (skyVis in glsl.js), so yards, walls in shade and the ground under trees get their own light.
import * as T from '../vendor/three.module.js';

export const TOP = 60, LEVELS = 14, POW = 1.7;                    // the highest level, metres; the levels are closer together near the ground
const VS = `precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const FS = `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; out vec4 o;
uniform sampler2D uHouse, uTree, uPic; uniform vec2 uSize; uniform vec4 uAxis; uniform float uY, uTop; uniform int uWhat;
float hh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float high(sampler2D t, vec2 uv){ return uTop-textureLod(t,uv,0.).r*(uTop+10.); }
vec3 soil(vec2 uv){ vec3 s=textureLod(uPic,uv,0.).rgb; return mix(vec3(.17,.145,.105),s*s*1.3,.5); }
void main(){ vec2 m0=vUv*uSize; const int N=24; float a0=hh(gl_FragCoord.xy)*6.2832; float ok=high(uHouse,vUv)<uY+.1?1.:0.;
  float c0=0.; vec3 c1=vec3(0), b=vec3(0); float bw=0.;
  for(int i=0;i<N;i++){ float y=(float(i)+.5)/float(N), r=sqrt(1.-y*y), f=a0+float(i)*2.39996; vec3 d=vec3(cos(f)*r,y,sin(f)*r); float tr=1., t=.7, dt=.35; bool hit=false;
    for(int j=0;j<17;j++){ vec2 q=(m0+d.xz*t)/uSize; float z=uY+d.y*t; if(z>uTop||any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1)))) break;
      if(z<high(uHouse,q)){ hit=true; break; } float w=high(uTree,q); if(z<w&&z>w*.38) tr*=exp(-dt*.20); dt=t*.32; t+=dt; }
    float v=hit?0.:tr; c0+=v; c1+=v*d; b+=vec3(.06,.085,.032)*(1.-tr)+(hit?tr*vec3(.40,.37,.33):vec3(0)); bw+=1.-v; }
  float n=float(N), up=c0/n; vec3 g=vec3(0); for(int i=0;i<6;i++){ float f=a0+float(i)*1.0472; g+=soil(clamp(vUv+vec2(cos(f),sin(f))*(1.5+uY*.8)/uSize,0.,1.)); }
  b=(b*mix(.5,1.,up)+g/6.*n*mix(.30,1.,up))/(bw+n); c0/=2.*n; c1/=n;
  if(uWhat==0) o=vec4(c0,c1.x*uAxis.x+c1.z*uAxis.z,c1.y,c1.x*uAxis.y+c1.z*uAxis.w)*ok; else o=vec4(b,1.)*ok; }`;

export function bakeSky(r, { scene, isTree, nw, E, S, W, H, picture, u }) {
  const heights = keep => {
    const d = new T.DepthTexture(1024, 784, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter;
    const rt = new T.WebGLRenderTarget(1024, 784, { depthTexture: d, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), cam = new T.Camera(), k = 2 / (TOP + 10);
    // straight from world metres to the picture: across = tile east, up = tile south, depth = down from the top
    cam.matrixWorldAutoUpdate = false; cam.projectionMatrix.set(2 * E[0] / W, 0, 2 * E[1] / W, -1 - 2 * (nw[0] * E[0] + nw[1] * E[1]) / W, 2 * S[0] / H, 0, 2 * S[1] / H, -1 - 2 * (nw[0] * S[0] + nw[1] * S[1]) / H, 0, -k, 0, k * TOP - 1, 0, 0, 0, 1);
    const was = scene.children.map(o => o.visible); scene.children.forEach(o => { o.visible = isTree(o) === keep; }); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); scene.children.forEach((o, i) => { o.visible = was[i]; }); return rt;
  };
  const house = heights(false), tree = heights(true), nx = Math.round(W / 2), ny = Math.round(H / 2);
  const box = type => { const t = new T.WebGL3DRenderTarget(nx, ny, LEVELS, { type, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = T.ClampToEdgeWrapping; return t; };
  const A = box(T.HalfFloatType), B = box(T.UnsignedByteType), m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, uniforms: {
    uHouse: { value: house.depthTexture }, uTree: { value: tree.depthTexture }, uPic: { value: picture }, uSize: { value: new T.Vector2(W, H) }, uAxis: { value: new T.Vector4(E[0], E[1], S[0], S[1]) }, uY: { value: 0 }, uTop: { value: TOP }, uWhat: { value: 0 } } });
  const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), s = new T.Scene(), q = new T.Mesh(g, m), cam = new T.Camera(); q.frustumCulled = false; s.add(q);
  [A, B].forEach((t, w) => { for (let k = 0; k < LEVELS; k++) { m.uniforms.uWhat.value = w; m.uniforms.uY.value = .35 + (TOP - .35) * (k / (LEVELS - 1)) ** POW; r.setRenderTarget(t, k); r.render(s, cam); } });
  r.setRenderTarget(null); u.uSkyA.value = A.texture; u.uSkyB.value = B.texture; house.dispose(); tree.dispose(); m.dispose(); g.dispose();
}
