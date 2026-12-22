// The frame: sun shadow map -> reflection in the pond -> scene (HDR, 4x MSAA) -> ambient occlusion -> bloom -> picture.
import * as T from '../vendor/three.module.js';

const FS = `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform vec2 uPx;`;
const VS = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const tri = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam0 = new T.Camera();

class Pass {
  constructor(f, u, o = {}) {
    this.m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS + f, uniforms: { uPx: { value: new T.Vector2() }, ...u }, depthTest: false, depthWrite: false, ...o });
    this.s = new T.Scene(); const q = new T.Mesh(tri, this.m); q.frustumCulled = false; this.s.add(q); this.u = this.m.uniforms;
  }
  run(r, target, clear = true) { r.setRenderTarget(target); if (clear) r.clear(); r.render(this.s, cam0); }
}

export class Pipeline {
  constructor(renderer, shared, lite) {
    this.lite = lite; this.r = renderer; this.shared = shared; this.size = new T.Vector2(); this.ao = true; this.reflect = true;
    const depthRT = n => { const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter;
      return new T.WebGLRenderTarget(n, n, { depthTexture: d, format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); };
    const sn = lite ? 3072 : 4096; this.shadow = depthRT(sn); this.shadowDyn = depthRT(2048);
    this.shadowFar = depthRT(lite ? 2048 : 3072); this.farCam = new T.OrthographicCamera(); shared.uShadowFar.value = this.shadowFar.depthTexture; shared.uShadow.value = this.shadow.depthTexture; shared.uShadowDyn.value = this.shadowDyn.depthTexture; shared.uShadowPx.value.set(1 / sn, 1 / sn);
    this.lightCam = new T.OrthographicCamera(); this.reflCam = new T.PerspectiveCamera(); this.reflMat = new T.Matrix4();
    const hdr = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...lite && { format: T.RGBFormat, type: T.UnsignedInt101111Type }, ...o });      // tablets: 4 bytes a point instead of 8
    this.main = hdr({ depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    this.refl = hdr({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    const one = { type: T.UnsignedByteType, ...lite && { format: T.RedFormat } }; this.aoA = hdr(one); this.aoB = hdr(one);
    this.down = Array.from({ length: 6 }, () => hdr()); this.up = Array.from({ length: 5 }, () => hdr());
    const v = x => ({ value: x });
    this.pAO = new Pass(`uniform sampler2D uD; uniform mat4 uInv; uniform float uProj;
      vec3 vp(vec2 uv){ float z=textureLod(uD,uv,0.).r; vec4 p=uInv*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }
      float hh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ float z=textureLod(uD,vUv,0.).r; if(z>=.99999){ o=vec4(1); return; } vec3 P=vp(vUv);
        vec3 l=P-vp(vUv-vec2(uPx.x,0)),r=vp(vUv+vec2(uPx.x,0))-P,b=P-vp(vUv-vec2(0,uPx.y)),t=vp(vUv+vec2(0,uPx.y))-P;
        vec3 dx=abs(l.z)<abs(r.z)?l:r, dy=abs(b.z)<abs(t.z)?b:t; vec3 N=normalize(cross(dx,dy));
        float R=clamp(-P.z*.035,1.1,6.),rad=min(R*uProj/-P.z*.5,.12),sum=0.,a=hh(gl_FragCoord.xy)*6.2832;
        for(int i=0;i<14;i++){ float k=(float(i)+.5)/14.; float an=a+float(i)*2.39996; vec3 q=vp(vUv+vec2(cos(an)*uPx.x/uPx.y,sin(an))*rad*k)-P; float vv=dot(q,q),vn=dot(q,N);
          float f=max(R*R-vv,0.)/(R*R); sum+=f*f*max((vn-.012*-P.z*.02-.03)/(sqrt(vv)+.02),0.); }
        o=vec4(clamp(1.-sum/14.*2.3,0.,1.)); }`, { uD: v(null), uInv: v(new T.Matrix4()), uProj: v(1) });
    this.pBlur = new Pass(`uniform sampler2D uT,uD; uniform vec2 uDir; uniform vec2 uNF; float lz(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
      void main(){ float z=lz(textureLod(uD,vUv,0.).r),s=0.,w=0.; for(int i=-3;i<=3;i++){ vec2 u=vUv+uDir*uPx*float(i); float q=lz(textureLod(uD,u,0.).r); float k=exp(-float(i*i)*.16)*max(0.,1.-abs(q-z)/(.02*z+.25)); s+=texture(uT,u).r*k; w+=k; } o=vec4(s/max(w,1e-4)); }`,
      { uT: v(null), uD: v(null), uDir: v(new T.Vector2()), uNF: v(new T.Vector2()) });
    this.pDown = new Pass(`uniform sampler2D uT; uniform float uFirst; vec3 s(vec2 d){ vec3 c=texture(uT,vUv+d*uPx).rgb; if(any(isnan(c))) c=vec3(0); c=clamp(c,vec3(0),vec3(40.)); if(uFirst>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uFirst*.7,uFirst*1.9,l); c/=1.+l*.06; } return c; }
      void main(){ vec3 c=s(vec2(0))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; o=vec4(c,1.); }`, { uT: v(null), uFirst: v(0) });
    if (lite) {                                                       // a glow with four reads a point; the first level is already a quarter
      this.pDown = new Pass(`uniform sampler2D uT; uniform float uFirst; vec3 s(vec2 d){ vec3 c=min(texture(uT,vUv+d*uPx).rgb,vec3(40.)); if(uFirst>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uFirst*.7,uFirst*1.9,l); c/=1.+l*.06; } return c; }
      void main(){ o=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25,1.); }`, { uT: v(null), uFirst: v(0) }); }
    this.pUp = lite ? new Pass(`uniform sampler2D uT,uB; uniform float uK; void main(){ vec3 c=texture(uT,vUv+vec2(-.75,-.75)*uPx).rgb+texture(uT,vUv+vec2(.75,-.75)*uPx).rgb+texture(uT,vUv+vec2(-.75,.75)*uPx).rgb+texture(uT,vUv+vec2(.75,.75)*uPx).rgb; o=vec4(texture(uB,vUv).rgb+c*.25*uK,1.); }`, { uT: v(null), uB: v(null), uK: v(1) }) : new Pass(`uniform sampler2D uT,uB; uniform float uK; void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uT,vUv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(texture(uB,vUv).rgb+c/16.*uK,1.); }`, { uT: v(null), uB: v(null), uK: v(1) });
    this.pOut = new Pass(`uniform sampler2D uT,uA,uB; uniform float uExp,uBloom,uAo,uSat,uSeed,uCon,uSharp,uGk; uniform vec3 uTint; uniform vec4 uG[3]; uniform vec3 uGt, uGa;
      vec3 aces(vec3 x){ mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      // the panel, the label of a storey and the card of a flat are pieces of glass (uG: middle and half size in pixels, uGk: pixels in a css pixel, uGa: how much of each is there); the card is dark, small print is read on it: a soft picture of what is under it, bent at the edge
      vec3 grade(vec3 c){ c=aces(c*uExp*uTint); float g=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(g),c,uSat),0.); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); return mix(c,c*c*(3.-2.*c),uCon); }
      vec4 glass(vec2 p, float d, vec2 m, float line){ float t=clamp(1.+d/(15.*uGk),0.,1.); vec2 s=p-m*t*t*t*24.*uGk; float a=fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))))*6.2832, W=0.; vec3 c=vec3(0);
        for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.)*9.*uGk, b=a+float(i)*2.39996; vec3 x=min(texture(uT,(s+vec2(cos(b),sin(b))*r)*uPx).rgb,vec3(6.)); float w=1./(1.+6.*uExp*max(x.r,max(x.g,x.b))); c+=x*w; W+=w; }      // a lone bright point must not make dots
        c=grade(c/W); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.35)*mix(1.,.62,smoothstep(.15,.8,l))+.03;
        float e=smoothstep(-1.6*uGk,-.4*uGk,d), k=dot(m,normalize(vec2(-.45,1.))); c+=e*(.10+.45*k*k)+.10*t*t*max(m.y,0.); float b2=length(vec2(p.x-clamp(p.x,uGt.x,uGt.y),p.y-uGt.z))-2.*uGk; c=mix(c,vec3(1),line*.46*(1.-smoothstep(-.6,.6,b2))); return vec4(c,1.-smoothstep(-.7,.7,d)); }
      void main(){ vec4 G=vec4(0); float shade=1.; for(int i=0;i<3;i++){ vec4 g=uG[i]; float al=uGa[i]; if(g.z<1.||al<.01) continue; vec2 q=gl_FragCoord.xy-g.xy; float r=min(g.w,28.*uGk); vec2 e=abs(q)-g.zw+r; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-r; if(d<.7){ G=glass(gl_FragCoord.xy,d,sign(q)*normalize(max(e,0.)+1e-4),i==0?1.:0.); if(i==2) G.rgb=G.rgb*.27+vec3(.040,.036,.034); G.a*=al; if(d<-.7&&al>.99){ o=vec4(G.rgb,1.); return; } } shade*=1.-.20*al*exp(-max(d,0.)/(9.*uGk)); }
        vec3 c=texture(uT,vUv).rgb; vec3 n=min(texture(uT,vUv+vec2(uPx.x,0)).rgb,8.)+min(texture(uT,vUv-vec2(uPx.x,0)).rgb,8.)+min(texture(uT,vUv+vec2(0,uPx.y)).rgb,8.)+min(texture(uT,vUv-vec2(0,uPx.y)).rgb,8.);
        float l0=dot(min(c,vec3(8.)),vec3(.2,.7,.1)),l1=dot(n,vec3(.05,.175,.025)); c*=clamp(1.+uSharp*(l0-l1)/max(l0+l1,.02)*2.,.6,1.5); float a=texture(uA,vUv).r; float l=dot(c,vec3(.2,.7,.1)); c*=mix(1.,mix(a,1.,smoothstep(1.2,4.,l)),uAo); c+=texture(uB,vUv).rgb*uBloom;
        c=grade(c); vec2 q=vUv-.5; c*=(1.-dot(q,q)*.22)*shade; c=mix(c,G.rgb,G.a); c+=(fract(sin(dot(gl_FragCoord.xy+uSeed,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; o=vec4(c,1.); }`,
      { uT: v(null), uA: v(null), uB: v(null), uExp: v(1), uBloom: v(.1), uAo: v(1), uSat: v(1.08), uSeed: v(0), uCon: v(.2), uSharp: v(.3), uG: v([new T.Vector4(), new T.Vector4(), new T.Vector4()]), uGa: v(new T.Vector3(1, 0, 0)), uGt: v(new T.Vector3()), uGk: v(1), uTint: v(new T.Vector3(1, 1, 1)) });
  }
  resize(w, h) {
    if (this.size.x === w && this.size.y === h) return; this.size.set(w, h);
    this.main.setSize(w, h); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); if (this.lite) this.refl.setSize(Math.ceil(w / 2.5), Math.ceil(h / 2.5)); else this.refl.setSize(hw, hh); this.aoA.setSize(hw, hh); this.aoB.setSize(hw, hh);
    let a = hw, b = hh; if (this.lite) { a >>= 1; b >>= 1; } this.down.forEach((d, i) => { d.setSize(Math.max(a, 2), Math.max(b, 2)); if (i < 5) this.up[i].setSize(Math.max(a, 2), Math.max(b, 2)); a >>= 1; b >>= 1; });
  }
  // the world point under a point of the picture (0..1 from the left bottom corner), or null for the sky
  point(x, y, cam) {
    if (!this.pPick) { this.one = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.px = new Uint8Array(4);
      this.pPick = new Pass(`uniform sampler2D uD; uniform vec2 uAt; void main(){ float z=textureLod(uD,uAt,0.).r; vec3 e=fract(z*vec3(1.,255.,65025.)); o=vec4(e.x-e.y/255.,e.y-e.z/255.,e.z,1.); }`, { uD: { value: null }, uAt: { value: new T.Vector2() } }); }
    const p = this.pPick, b = this.px; p.u.uD.value = this.main.depthTexture; p.u.uAt.value.set(x, y); p.run(this.r, this.one); this.r.readRenderTargetPixels(this.one, 0, 0, 1, 1, b); this.r.setRenderTarget(null);
    const z = b[0] / 255 + b[1] / 65025 + b[2] / 16581375; return z > .99999 ? null : new T.Vector3(x * 2 - 1, y * 2 - 1, z * 2 - 1).unproject(cam);
  }
  // tall: a point high above the ground that throws its shadow from outside the box
  fitLight(dir, half, top, c = this.lightCam, to = this.shared.uShadowMat.value, tall = []) {
    const x = new T.Vector3(); c.position.copy(dir).multiplyScalar(500); c.up.set(0, 0, -1); if (Math.abs(dir.z) > .95) c.up.set(1, 0, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const m = c.matrixWorldInverse, b = new T.Box3();
    for (const [u, v] of half) for (const y of [-7, top]) b.expandByPoint(x.set(u, y, v).applyMatrix4(m));
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; let z1 = b.max.z + 20; for (const p of tall) z1 = Math.max(z1, x.copy(p).applyMatrix4(m).z + 16); c.near = -z1; c.far = -b.min.z + 5; c.updateProjectionMatrix();
    to.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(m);
  }
  drawShadow(scene, target, cam = this.lightCam) { this.r.setRenderTarget(target); this.r.clear(); this.r.render(scene, cam); }
  drawReflection(scene, cam, y, before) {
    const c = this.reflCam, p = cam.position, f = new T.Vector3(); c.copy(cam, false); cam.getWorldDirection(f);
    c.position.set(p.x, 2 * y - p.y, p.z); c.up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.up.y *= -1; c.up.negate();
    c.lookAt(c.position.x + f.x, c.position.y - f.y, c.position.z + f.z); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    this.reflMat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    if (before) before(c); this.r.setRenderTarget(this.refl); this.r.clear(); this.onCamera?.(c); this.r.render(scene, c);
  }
  render(scene, cam, look) {
    const r = this.r; this.onCamera?.(cam); r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const D = this.main.depthTexture, px = (p, t) => p.u.uPx.value.set(1 / t.width, 1 / t.height);
    if (this.ao) {
      const a = this.pAO; a.u.uD.value = D; a.u.uInv.value.copy(cam.projectionMatrixInverse); a.u.uProj.value = cam.projectionMatrix.elements[5]; px(a, this.aoA); a.run(r, this.aoA);
      const b = this.pBlur; b.u.uD.value = D; b.u.uNF.value.set(cam.near, cam.far); px(b, this.aoA);
      b.u.uT.value = this.aoA.texture; b.u.uDir.value.set(1, 0); b.run(r, this.aoB); b.u.uT.value = this.aoB.texture; b.u.uDir.value.set(0, 1); b.run(r, this.aoA);
    }
    let src = this.main; this.down.forEach((d, i) => { const p = this.pDown; p.u.uT.value = src.texture; p.u.uFirst.value = i ? 0 : look.threshold; px(p, src); p.run(r, d); src = d; });
    for (let i = 4; i >= 0; i--) { const p = this.pUp; p.u.uT.value = src.texture; p.u.uB.value = this.down[i].texture; p.u.uK.value = 1.05; px(p, src); p.run(r, this.up[i]); src = this.up[i]; }
    const q = this.pOut.u; q.uT.value = this.main.texture; q.uA.value = this.aoA.texture; q.uB.value = this.up[0].texture; q.uAo.value = this.ao ? look.ao : 0; q.uExp.value = look.exposure; q.uBloom.value = look.bloom; q.uSat.value = look.saturation; q.uCon.value = look.contrast; q.uSharp.value = look.sharp; q.uPx.value.set(1 / this.size.x, 1 / this.size.y); q.uSeed.value = (q.uSeed.value + 1) % 97;
    this.pOut.run(r, null);
  }
}
