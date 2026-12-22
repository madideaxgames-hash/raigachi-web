// What the glass of the towers mirrors. The city round the site is photographed from the middle of it into two cubes, 19 and 50 m above the ground, without the towers;
// each tower is photographed separately from the place of the other one. Nothing is drawn again until the light changes, then one side after another.
import * as T from '../vendor/three.module.js';

const HIGH = [19, 50], WIDE = 32, TALL = 100;                               // metres: where the camera stands; the size of a tower's picture
export const AROUND = `
uniform samplerCube uEnv, uEnv2; uniform sampler2D uTwin; uniform vec4 uEnvC, uTw[2]; uniform vec3 uTwS;       // uEnvC: the place of the cameras (x, z), angle of a pixel; uTw: axis of a tower, its top; uTwS: direction to the right in the pictures, points of the cube in a radian
// colour seen from P along R (k: whose glass, foot: height of its storey, more: extra blur in levels). From high up the town is a flat layer of roofs 9 m high round an open yard;
// for the low storeys such a layer would smear everything, so there it is a wall 150 m away
vec3 around(vec3 P, vec3 R, int k, float foot, float dist, float more){
  const float HC=9.; float y=P.y, a1=max(-R.y,0.), g=min(a1/max(y-.4,.4),2.), hi=max(g,min(1./48.,a1/max(y-HC,.5))), lo=max(g,(1.-smoothstep(0.,.35,R.y))/150.), t=1./max(mix(lo,hi,smoothstep(12.,19.,y)),1e-4), l=max(log2(uEnvC.w*uTwS.z),0.)+more;
  vec3 c=foot<29.?textureLod(uEnv,R*t+P-vec3(uEnvC.x,19.,uEnvC.y),l).rgb:textureLod(uEnv2,R*t+P-vec3(uEnvC.x,50.,uEnvC.y),l+.3).rgb;
#ifndef ALONE
  vec4 O=uTw[1-k]; vec2 q=P.xz-O.xy; float a=dot(R.xz,R.xz), b=dot(q,R.xz), h=b*b-a*(dot(q,q)-134.);
  if(h>0.&&b<0.){ float s=(-b-sqrt(h))/a, v=y+R.y*s; if(v>0.&&v<O.z+12.){ float x=dot(q+R.xz*s,uTwS.xy)*(k==0?1.:-1.); vec4 w=textureLod(uTwin,vec2((clamp(x/${WIDE}.+.5,.01,.99)+float(1-k))*.5,v/${TALL}.),max(log2(uEnvC.w*(dist+s)*16.),0.)+more*.5); c=c*(1.-w.a)+w.rgb; } }
#endif
  return c; }
`;

export class Around {
  constructor(renderer, lite) {
    const n = lite ? 512 : 1024, w = lite ? 256 : 512, mips = { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter };
    Object.assign(this, { r: renderer, lite, left: 0, at: 0, idle: 0, n: 13, key: null, scene: new T.Scene(), ground: new T.Scene() }); this.scene.matrixWorldAutoUpdate = this.ground.matrixWorldAutoUpdate = false;        // scene: the towers alone; ground: what the pond's mirror does not need
    this.cubes = HIGH.map(() => new T.WebGLCubeRenderTarget(n, { format: T.RGBFormat, type: T.UnsignedInt101111Type, ...mips })); this.twin = new T.WebGLRenderTarget(w * 2, w * TALL / WIDE | 0, { type: T.HalfFloatType, samples: 4, ...mips });
    this.tmp = new T.WebGLRenderTarget(n, n, { format: T.RGBFormat, type: T.UnsignedInt101111Type, samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter });        // smooth edges; a cube cannot have them itself
    this.copy = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', // a point that is not a number (one in a million at night) would spread over the small levels as a black spot: it takes the colour of its neighbour. The bits are asked, because the Windows compiler drops tests for NaN
      fragmentShader: 'precision highp float; precision highp int; uniform sampler2D uT; out vec4 o; bool bad(vec3 v){ return any(greaterThanEqual(floatBitsToUint(v)&0x7fffffffu,uvec3(0x7f800000u))); } void main(){ ivec2 p=ivec2(gl_FragCoord.xy), n=textureSize(uT,0)-1; vec3 c=texelFetch(uT,p,0).rgb; for(int i=1;i<4&&bad(c);i++) c=texelFetch(uT,min(p+ivec2(i,i*2),n),0).rgb; if(bad(c)) c=vec3(0.); o=vec4(c,1.); }', uniforms: { uT: { value: this.tmp.texture } }, depthTest: false, depthWrite: false });
    const tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.copy); tri.frustumCulled = false; this.flat = new T.Scene(); this.flat.add(tri); this.none = new T.Scene();
    this.cams = this.cubes.map(q => { const c = new T.CubeCamera(1, 2200, q); c.coordinateSystem = T.WebGLCoordinateSystem; c.updateCoordinateSystem(); return c; }); this.cam = new T.OrthographicCamera(-WIDE / 2, WIDE / 2, TALL / 2, -TALL / 2, 1, 60);
    const v = x => ({ value: x }); this.only = v(-1); this.u = { uEnv: v(this.cubes[0].texture), uEnv2: v(this.cubes[1].texture), uTwin: v(this.twin.texture), uEnvC: v(new T.Vector4()), uTw: v([new T.Vector4(), new T.Vector4()]), uTwS: v(new T.Vector3(1, 0, n / 1.571)) };
  }
  place(towers) { const [a, b] = towers, c = [(a.x + b.x) / 2, (a.z + b.z) / 2], l = Math.hypot(b.x - a.x, b.z - a.z); this.towers = towers; towers.forEach((t, i) => this.u.uTw.value[i].set(t.x, t.z, t.top, 0)); this.u.uTwS.value.x = -(b.z - a.z) / l; this.u.uTwS.value.y = (b.x - a.x) / l;
    this.u.uEnvC.value.set(c[0], c[1], 0, .001); this.cams.forEach((q, i) => { q.position.set(c[0], HIGH[i], c[1]); q.updateMatrixWorld(true); }); }
  // o: { refl, u, movers (geometries that do not stand still), towers (the meshes to hide), onCamera, fill(camera) }
  bind(o) { this.o = o; }
  draw(i, last) {
    const { r, o } = this, { u, refl } = o, was = [u.uWet.value, u.uReflOn.value, u.uDisc.value]; u.uWet.value = u.uReflOn.value = u.uDisc.value = 0;
    if (i < 12) {
      const cube = this.cubes[i / 6 | 0], c = this.cams[i / 6 | 0].children[i % 6], x = cube.texture, n = o.movers.map(g => g.instanceCount); o.movers.forEach(g => { g.instanceCount = 0; }); for (const m of o.towers) m.visible = false;
      o.fill?.(c); o.onCamera(c); r.setRenderTarget(this.tmp); r.clear(); r.render(this.ground, c); r.render(refl, c); x.generateMipmaps = i % 6 === 5; r.setRenderTarget(cube, i % 6); r.render(this.flat, c);
      o.movers.forEach((g, k) => { g.instanceCount = n[k]; }); for (const m of o.towers) m.visible = true;
    } else {
      const d = this.twin, w = d.width / 2, c = this.cam; this.towers.forEach((t, k) => { const a = this.towers[1 - k], q = 6 / Math.hypot(t.x - a.x, t.z - a.z); c.position.set(a.x + (t.x - a.x) * q, TALL / 2, a.z + (t.z - a.z) * q); c.up.set(0, 1, 0); c.lookAt(t.x, TALL / 2, t.z); c.updateMatrixWorld();
        this.only.value = k; d.viewport.set(w * k, 0, w, d.height); d.texture.generateMipmaps = k === 1; r.setRenderTarget(d); if (!k) r.clear(); r.render(this.scene, c); }); this.only.value = -1;
    }
    [u.uWet.value, u.uReflOn.value, u.uDisc.value] = was;
  }
  // the small levels of both cubes, when all the sides are there
  blur() { const { r } = this; for (const q of this.cubes) { q.texture.generateMipmaps = true; r.setRenderTarget(q, 0); r.render(this.none, this.cam); } }
  // key: the numbers that change the light; force: something else has changed; px: angle of a pixel
  step(key, force, px) {
    this.u.uEnvC.value.w = px; const old = this.key;
    if (!old) { this.key = key; for (let i = 0; i < this.n; i++) this.draw(i); this.r.setRenderTarget(null); return; }
    if (force || key.some((x, i) => Math.abs(x - old[i]) > .0012)) { this.key = key; this.left = this.n; }
    if (!this.left && !this.lite && ++this.idle > 24) { this.idle = 0; this.left = 1; }          // the clouds move slowly
    for (let n = this.lite ? 1 : 2; n > 0 && this.left > 0; n--, this.left--) { this.draw(this.at); if (this.left === 1 && this.n > 1) this.blur(); this.at = (this.at + 1) % this.n; }
  }
}
