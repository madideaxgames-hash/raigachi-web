// The client's project: two towers of one design (25 and 20 storeys) on a paved site in the middle of the piece.
// One storey is one small model: a slab with a wavy edge, a glass wall, balconies and wooden battens. The storeys are its copies,
// each with its own shift of the wave, so the battens climb the tower as ribbons. A storey can be picked: it glows, the ones above it
// rise and the plan inside is seen. The plan and the flats are only an example, not the client's data.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT, NOISE, WATER } from './glsl.js?v=9d78bd87';
import { AROUND } from './around.js?v=9d78bd87';
import { openFlat } from './flat.js?v=9d78bd87';
import { plant } from './shrub.js?v=9d78bd87';
import { buildAntennas } from './antenna.js?v=9d78bd87';
import { R, AX, AZ, PER, S0, TURN, outline } from './flats.js?v=9d78bd87';

const LIFT = 16, BASE = .42;
export const AREA = Math.round((2 * (AX + R)) * (2 * (AZ + R)) - (4 - Math.PI) * R * R);
const ANG = Math.atan2(5.62, 85.18), U = [Math.cos(ANG), Math.sin(ANG)], V = [-U[1], U[0]];                // the site lies along the main road
const web = (a, b) => [a * U[0] + b * V[0], a * U[1] + b * V[1]], local = (x, z) => [x * U[0] + z * U[1], x * V[0] + z * V[1]];
const SITE = { u: [-38, 35], v: [4.45, 45] }, LAWN = { u: [-6, 36], v: [45, 58] };
const TOWERS = [{ at: [-19, 23], n: 25 }, { at: [17, 27], n: 20 }];
const inside = (a, b, s, m = 0) => a > s.u[0] - m && a < s.u[1] + m && b > s.v[0] - m && b < s.v[1] + m;
const sdf = (x, z) => { const a = Math.abs(x) - AX, b = Math.abs(z) - AZ; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - R; };

// the storey. A corner: aP outline point and direction, aO share of the length, distance out, part of the wave, shift along; aY height, part of the storey's height, what it is, part of the wall's setback; aM direction of the face
class Mesh {
  constructor() { this.p = []; this.o = []; this.y = []; this.m = []; this.i = []; this.n = 0; }
  v(q, s, o, w, t, y, h, k, b, m) { this.p.push(...q); this.o.push(s, o, w, t); this.y.push(y, h, k, b); this.m.push(...m); return this.n++; }
  strip(N, k, a, b, m) { let c, d; for (let i = 0; i <= N; i++) { const s = i / N, q = outline(s), e = this.v(q, s, a[0], a[1], 0, a[3], a[4], k, a[2], m), f = this.v(q, s, b[0], b[1], 0, b[3], b[4], k, b[2], m); if (i) this.i.push(c, e, d, d, e, f); c = e; d = f; } }
  disc(N, k, o, y, h, m) { const c = this.v([0, 0, 0, 0], .5, 0, 0, 0, y, h, k, 1, m); let l; for (let i = 0; i <= N; i++) { const s = i / N, e = this.v(outline(s), s, o, 0, 0, y, h, k, 1, m); if (i) this.i.push(c, l, e); l = e; } }
  battens(N) { const W = .05, a = -.05, b = -.28; for (let j = 0; j < N; j++) { const s = (j + .5) / N, q = outline(s); for (const [o0, t0, o1, t1, m] of [[a, -W, a, W, [1, 0, 0]], [b, -W, a, -W, [0, -1, 0]], [a, W, b, W, [0, 1, 0]]]) { const e = [this.v(q, s, o0, 1, t0, 0, 0, 4, 0, m), this.v(q, s, o1, 1, t1, 0, 0, 4, 0, m), this.v(q, s, o1, 1, t1, 0, 1, 4, 0, m), this.v(q, s, o0, 1, t0, 0, 1, 4, 0, m)]; this.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); } } }
  done() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['aP', this.p, 4], ['aO', this.o, 4], ['aY', this.y, 4], ['aM', this.m, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
function storey(N, battens, fine) {
  const g = new Mesh(), t = .28; if (battens) g.battens(battens); g.strip(N, 0, [0, 1, 0, -t, 0], [0, 1, 0, 0, 0], [1, 0, 0]); g.strip(N, 1, [-.3, 0, 1, 0, 0], [0, 1, 0, 0, 0], [0, 0, 1]); g.strip(N, 2, [-.3, 0, 1, -t, 0], [0, 1, 0, -t, 0], [0, 0, -1]);
  g.strip(N, 3, [0, 0, 1, 0, 0], [0, 0, 1, 0, 1], [1, 0, 0]); g.disc(N, 7, -.25, 0, 0, [0, 0, 1]); g.disc(N, 8, -.25, -t, 0, [0, 0, -1]); g.disc(N, 9, 0, 0, 1, [0, 0, 1]);
  if (fine) { g.strip(N, 6, [-.09, 1, 0, 1.05, 0], [-.09, 1, 0, 1.11, 0], [1, 0, 0]); g.strip(N, 6, [-.09, 1, 0, 1.11, 0], [-.15, 1, 0, 1.11, 0], [0, 0, 1]); } return g.done();
}

const PLACE = `
uniform vec4 uAx; uniform float uOnly; uniform vec2 uHide; in vec4 aP, aO, aY; in vec3 aM; in vec4 iA, iB, iC;       // iA: place, rise; iB: storey, height, kind (0 hall, 1 flats, 2 roof), tower; iC: glow, open, metres back to where the shadow map saw it, the chosen flat (0: the whole storey)
const float PERIM=${PER.toFixed(4)};
float phase(float s,float f){ return 6.28319*(2.*s+f*.052); }
vec3 place(out vec3 N, out float ok, out float off){ float k=iB.z, ph=phase(aO.x,iB.x), sn=sin(ph); bool flat_=k<.5; float B=flat_?.9:1.85+1.*sn, dB=flat_?0.:1.*12.56637*cos(ph)/PERIM, wO=k<.5?-.7:k>1.5?-4.4:0.; int p=int(aY.z+.5); ok=1.;
  if(p==4&&((k<1.5&&sn<.28)||iC.y>.5)) ok=0.; if((p==5||p==6)&&flat_) ok=0.; if(p==9&&k<1.5) ok=0.;
  off=aO.y+aO.z*B+aY.w*wO; vec2 n=aP.zw, t=vec2(-n.y,n.x), q=aP.xy+n*off+t*aO.w; float h=iB.y-.28; if(k>1.5&&aY.w>.5) h=3.1; float y=aY.x+aY.y*h; if(p==6&&k>1.5) y+=iB.y-1.35;
  vec2 m=n*aM.x+t*(aM.y-aM.x*aO.z*dB); N=normalize(vec3(m.x*uAx.x+m.y*uAx.z,aM.z,m.x*uAx.y+m.y*uAx.w)); return iA.xyz+vec3(q.x*uAx.x+q.y*uAx.z,y+iA.w,q.x*uAx.y+q.y*uAx.w); }
`;
// light of the rooms (n: room round the storey, f: storey) and what of it reaches the balcony
const ROOM = `vec3 roomAt(float n, float f){ if(vK.y==0) return vec3(1.,.70,.40)*1.1; if(f<.5||vK.y==2) return vec3(0); n=mod(n,22.); float a=floor(n*.5), h=h1(vec2(a+vB.w*37.,f*1.7+3.)), g=h1(vec2(n+vB.w*11.,f*2.3)); if(vG.y>.5) return vec3(1.,.74,.46)*.9; return h<uLit*1.45&&g<.8?mix(vec3(1.,.55,.24),vec3(1.,.82,.62),fract(h*91.))*(.75+.65*fract(g*37.)):vec3(0); }
vec3 near(float f){ float x=vS.x*22.-.5, n=floor(x); return mix(roomAt(n,f),roomAt(n+1.,f),smoothstep(.2,.8,x-n))*uWinGlow*uLampOn; }          // light of the rooms on the balcony
`;
const FLOOR_V = HEAD + '#define VERT\n#define NOTEX\n' + NOISE + PLACE + `uniform float uLit, uWinGlow; out vec3 vP, vN, vS, vR; flat out ivec2 vK; flat out vec4 vB; flat out vec4 vG; out vec2 vT;
${ROOM}void main(){ float ok,off; vP=place(vN,ok,off); vS=vec3(aO.x,off,vP.y-iA.y-iA.w); if(uOnly>-.5&&abs(iB.w-uOnly)>.5) ok=0.; if(uOnly<-.5&&uHide.y>.999&&abs(iB.w-uHide.x)<.5) ok=0.; vK=ivec2(aY.z+.5,iB.z+.5); vB=iB; vG=iC; vR=uLampOn>.001&&vK.x>0&&vK.x<5?near(vK.x==2?iB.x-1.:iB.x):vec3(0); if(vK.x==1&&vK.y==2) vK.x=7; if(vK.x>6) vS.xy=aP.xy+aP.zw*off; vec2 t=vec2(-aP.w,aP.z); vT=vec2(t.x*uAx.x+t.y*uAx.z,t.x*uAx.y+t.y*uAx.w); int p=vK.x; if(p<7&&iB.z<1.5&&iC.y<.5&&(p<1||p>2)&&distance(cameraPosition.xz,iA.xz)>17.5){ vec2 n=vec2(aP.z*uAx.x+aP.w*uAx.z,aP.z*uAx.y+aP.w*uAx.w); if(dot(n,normalize(cameraPosition.xz-vP.xz))<(p==3?-.12:-.80)) vP=iA.xyz+vec3(0.,iA.w+iB.y*.5,0.); }      // the far side of a closed storey is never seen: its points go to the axis, so nothing sticks out at the border
  gl_Position=ok>.5?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(2.,2.,2.,1.); }`;
const FLOOR_D = HEAD + PLACE + `void main(){ vec3 N; float ok,off; vec3 P=place(N,ok,off); gl_Position=ok>.5?projectionMatrix*viewMatrix*vec4(P,1.):vec4(2.,2.,2.,1.); }`;
// The coating of the glass, uCoat: how much it mirrors when seen straight on, how blue the mirror is, blue of the sky that lies on it from any side, how much brighter the sky is in it. Blue only by day, the mirror until the lamps are lit
const COAT = `
uniform vec4 uCoat; float coatDay(){ return smoothstep(.08,.45,uSunDir.y)*(1.-uNight)*(1.-.75*uRain); }
vec3 coat(vec3 S, vec3 R, float day){ float up=smoothstep(-.03,.12,R.y)*(1.-uLampOn)*(1.-.75*uRain); return S*mix(vec3(1),vec3(.74,.98,1.24),uCoat.y*day)*(1.+uCoat.w*up)+uZenith*uCoat.z*day; }
`;
// The windows. Every pane is flat and hangs a little differently, so each one shows its own piece of the city (around.js). What the pane sees passes the
// balcony first: its ceiling, floor, railing and battens. Behind the glass: a room with daylight that fades inwards, curtains, blinds
const PANE = AROUND + COAT + `
uniform vec2 uPane[88];
vec4 inside(vec2 p, vec3 d, float seed, float H, float wide, out float far, out float lamp){          // colour of the room, how much of it is a lamp; far: depth in metres, lamp: light of the lamp there
  vec3 lo=vec3(-wide,0.,-4.6), hi=vec3(wide,H,0.), q0=vec3(p,-.03), iv=1./(d+vec3(1e-5)), t=max((lo-q0)*iv,(hi-q0)*iv); float k=min(min(t.x,t.y),t.z), s2=fract(seed*17.3), s3=fract(seed*61.7); vec3 q=q0+d*k; vec4 c;
  vec3 wall=mix(vec3(.80,.75,.66),s2<.33?vec3(.52,.58,.55):s2<.6?vec3(.66,.50,.40):vec3(.74,.71,.67),step(.45,s3));
  if(k==t.y) c=d.y>0.?vec4(vec3(.86),0.):vec4(mix(vec3(.40,.27,.17),vec3(.50,.45,.40),step(.6,s2))*(q.z>-3.4&&q.z<-1.3&&abs(q.x)<1.2?mix(vec3(1.4,1.35,1.25),vec3(.7,.8,1.),s3):vec3(1)),0.);
  else if(k==t.z){ vec2 r=q.xy-vec2((s3-.5)*1.4,1.55); c=vec4(wall,0.); if(abs(r.x)<.62&&abs(r.y)<.40) c.rgb=mix(vec3(.16,.14,.13),mix(vec3(.55,.30,.16),vec3(.20,.34,.40),s2),step(abs(r.x),.56)*step(abs(r.y),.34)); }
  else c=vec4(wall*.88*(q.z<-3.&&q.y<2.1&&s2>.4?.45:1.),0.);
  float z=-2.6-.5*s3, g=(z-q0.z)*iv.z; if(d.z<0.&&g<k){ vec3 m=q0+d*g; float x=m.x-(s2-.5)*.9; if(m.y<(abs(x)<.95?.82:.60)&&abs(x)<1.15){ c=vec4(mix(vec3(.22,.24,.25),mix(vec3(.45,.36,.27),vec3(.30,.20,.16),s2),s3)*(m.y>.42?1.:.7),0.); q=m; } }      // a sofa
  z=-1.9; g=(z-q0.z)*iv.z; if(uLampOn>.02&&d.z<0.&&seed>.3){ vec3 m=q0+d*g; vec2 r=vec2(m.x-(s3-.5)*.8,m.y-2.12); if(length(r*vec2(1.,1.5))<.19&&g<k+.5) { c=vec4(vec3(.75,.68,.58),1.); q=m; } else if(abs(r.x)<.012&&r.y>0.&&m.y<H) { c=vec4(vec3(.1),0.); q=m; } }     // a lamp over the table
  far=-q.z; q-=vec3(0.,2.2,-1.9); lamp=1.5/(1.+.30*dot(q,q)); return c; }
vec3 pane(float x, float n, float f, vec3 W, float dist, float d, bool hall){
  float i=floor(x), xx=fract(x), H=vB.y-.28, m=vS.x*PERIM, a=h1(vec2(i+vB.w*53.,f*1.3+2.)), b=h1(vec2(f*2.1+7.,i+vB.w*29.)), nz=vS.z/H-.5; int j=int(i+.5); vec2 n2=uPane[hall?j*4+2:j*2+1], t2=vec2(-n2.y,n2.x);
  float px=dist*uEnvC.w, fine=1.-smoothstep(.02,.10,px), ga=(a-.5)*.012+(xx-.5)*(.006+.010*b)+fine*sin(m*1.9+vS.z*.8+a*6.3)*.0014, gb=(b-.5)*.009+nz*(.004+.008*a)+fine*cos(vS.z*2.1+m*.5+b*6.3)*.0014;
  vec3 N=vec3(n2.x,0.,n2.y), G=normalize(N+vec3(t2.x*ga,gb,t2.y*ga)), R=reflect(W,G), amb=mix(uHorizon,uZenith,.42); float nv=max(-dot(W,G),.02), day=coatDay(), F0=mix(uCoat.x,.21,uLampOn), F=F0+(1.-F0)*pow(1.-nv,5.), sh=sunShadow(vP,N);
  // the way of the mirrored ray through the balcony
  float B=hall?1.6:1.85+sin(6.28319*(2.*vS.x+f*.052)), nr=max(dot(R.xz,n2),.05), sx=vS.x+dot(R.xz,t2)*B/nr/PERIM, ph=sin(6.28319*(2.*sx+f*.052)); if(!hall) B=1.85+ph; float yy=vS.z+R.y*B/nr, aa=max(px*1.2,.006)+.01;
  float sd=dot(R,uSunDir); vec3 S=coat(around(vP,R,int(vB.w+.5),vP.y-vS.z,dist,0.),R,day)+uGlow*pow(max(sd,0.),22.)*2.2*(1.-uNight);
  if(!hall){ S*=mix(1.,.80,smoothstep(1.06+aa,1.06-aa,yy)); S=mix(S,amb*vec3(.10,.07,.045),smoothstep(.03+aa,.03,abs(yy-1.08))*.03/(.03+aa*.5)); }
  { float w=PERIM/BATTENS., q=(fract(sx/w*PERIM)-.5)*w, g=.05+.11*min(abs(dot(R.xz,t2))/nr,1.5); S=mix(S,vec3(.36,.19,.09)*(amb*.55+uSunCol*sh*.05)+vR*vec3(.36,.19,.09)*.5,(1.-smoothstep(g-aa,g+aa,abs(q)))*smoothstep(.26,.30,ph)); }
  S=mix(S,vec3(.46,.285,.155)*(amb*mix(.18,.55,clamp((H-vS.z)/max(R.y,.01)*nr/B,0.,1.))+vR*.9),smoothstep(H-aa,H+aa,yy));
  S=mix(S,vec3(.34,.235,.15)*(amb*.62+uSunCol*sh*max(uSunDir.y,0.)*.55)+vec3(.34,.235,.15)*vR*.8,smoothstep(aa,-aa,yy));
  // the room
  vec3 am2=mix(amb,vec3(dot(amb,vec3(.25,.65,.1)))*vec3(1.04,1.,.94),.6*(1.-uNight)); float bay=floor(vS.x*22.), u=fract(vS.x*22.)-.5, seed=h1(vec2(bay+vB.w*11.,f*3.1+1.)), s2=fract(seed*37.7), far=1.6, lamp=.8; vec4 c=vec4(.42,.37,.31,0.); vec3 dd=vec3(dot(W.xz,t2),W.y,dot(W.xz,n2)), L=roomAt(bay,f)*uWinGlow*uLampOn;
#ifdef LITE
  if(dist<80.)
#endif
  c=inside(vec2(u*3.036,vS.z),dd,seed,H,hall?60.:1.52,far,lamp);
  vec3 I=c.rgb*(am2*uAmb.x*.42/(1.+far*far*.55)+uSunCol*sh*.06/(1.+far*1.5)+L*(c.a>.5?4.:.60*lamp));
  float cw=.10+.34*s2, cu=hall?0.:seed<.50?smoothstep(-.012,.012,abs(u)-.5+cw*.75):0., fo=sin(u*3.036*52.+sin(vS.z*1.3+seed*9.)*.7), bl=!hall&&s2>.74?smoothstep(.012+aa*.3,-.012,H*(.35+.5*seed)-vS.z):0.; fo=mix(.86,.80+.20*fo,fine);      // curtains at the sides, a blind from above
  float cl=max(cu*.93,bl); vec3 cc=mix(vec3(.80,.77,.71),vec3(.60,.57,.54),step(.5,fract(seed*7.7)))*(bl>cu?.92:fo); I=mix(I,cc*(am2*uAmb.x*.40+uSunCol*sh*max(dot(N,uSunDir),0.)*.26+L*vec3(1.,.93,.84)*.40),cl);
  vec3 sun=uSunCol*sh*(1.-uRain)*(1.-uNight)*(smoothstep(.99925,.99985,sd)*9.+pow(max(sd,0.),260.)*1.3);
  vec3 col=I*mix(vec3(.78,.86,.84),vec3(1.02,1.,.94),uLampOn)*(1.-F)*mix(.45,1.,smoothstep(.03,.17,d))+(S*vec3(.95,1.,1.02)+sun)*F; if(gl>.001) col+=vec3(1.,.50,.14)*gl*mix(5.,1.5,uNight)*(vG.w>.5&&vG.y<.5?.30:.03);
  return mix(col,mix(uHorizon,uVoid,.35),1.-exp(-dist*uFog*exp(-max(vP.y,0.)*.012))); }
`;
// a tower that stands between the camera and the open storey melts away: uHide is its number and how far it is gone
const MELT = `uniform vec2 uHide; float melt(){ return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); }
`;
const FLOOR_F = HEAD + LIGHT + WATER + MELT + `uniform vec4 uAx;
in vec3 vP, vN, vS, vR; flat in ivec2 vK; flat in vec4 vB; flat in vec4 vG; in vec2 vT; out vec4 o; const float PERIM=${PER.toFixed(4)};
// the glow of a chosen storey, or of one flat in it: a quarter of the storey
float gl;
float glow(){ if(vG.w<.5) return vG.x; float q=vK.x>6?(vS.y>0.?(vS.x>0.?0.:1.):(vS.x>0.?3.:2.)):mod(floor((vS.x-${S0.toFixed(6)})*4.),4.); return abs(q-vG.w+1.)<.5?vG.x*FLAT:0.; }
${ROOM}${PANE}void main(){
#ifndef ALONE
  if(uHide.y>0.&&abs(vB.w-uHide.x)<.5&&melt()<uHide.y) discard;
#endif
  gLag=vG.z; gl=glow(); int p=vK.x; vec3 N=normalize(vN), c=vec3(.8), e=vec3(0); float f=vB.x, rough=.8, spec=.2, ao=1., m=vS.x*PERIM; vec3 W=vP-cameraPosition; float dist=length(W); W/=dist; if(dot(N,W)>0.) N=-N;
  if(p==0){ c=vec3(.80,.775,.735)*(.94+.10*fbm3(vec2(m*.35,(vS.z+vB.x*3.2)*.6))); c*=mix(.62,1.,smoothstep(-.28,-.22,vS.z)); e=vec3(1.,.66,.36)*uLampOn*.85*mix(smoothstep(-.17,-.20,vS.z),.35,smoothstep(.04,.2,fwidth(vS.z))); }
  else if(p==1){ float w=fract(vS.y*6.5), k=1.-smoothstep(.02,.2,fwidth(vS.y*6.5)); c=vec3(.34,.235,.15)*(.92+.16*h1(vec2(floor(vS.y*6.5),floor(m/2.4))))*mix(1.,.7+.3*smoothstep(0.,.12,w),k); ao=mix(.55,1.,smoothstep(0.,1.5,vS.y)); if(vK.y==1) e=c*vR*.9*exp(-max(vS.y,0.)*1.1); }
  else if(p==2){ float w=fract(m*4.), k=1.-smoothstep(.05,.35,fwidth(m*4.)); c=vec3(.46,.285,.155)*(.9+.2*h1(vec2(floor(m*4.),f)))*mix(1.,.72+.28*smoothstep(0.,.14,w),k); ao=.8; vec3 L=vR; e=c*L*.95*exp(-max(vS.y,0.)*.75); }
  else if(p==3){ bool hall=vK.y==0; float n=hall?22.:44., x=vS.x*n, i=floor(x), pw=PERIM/n, d=(.5-abs(fract(x)-.5))*pw, fw=fwidth(vS.x)*PERIM, top=vB.y-.28-vS.z; float bar=1.-smoothstep(.035,.035+max(fw,.01),d); float fy=fwidth(vS.z); bar=max(bar,1.-smoothstep(.09,.09+max(fy,.01),min(vS.z,top))); if(!hall) bar=max(bar,1.-smoothstep(.025,.025+max(fy,.01),abs(vS.z-2.25)));
    if(vG.y>.5&&vS.z>1.5) discard; bool wall=!hall&&(vK.y==2||mod(i,11.)==4.||mod(i,11.)==9.);
    if(wall){ c=vK.y==2?vec3(.20,.19,.18):vec3(.60,.53,.45)*(.93+.14*fbm3(vec2(m*.8,vS.z+vB.x*3.2))); e=c*vR*.10; if(vG.y>.5&&vS.z>.25&&vK.y==1) discard; }
    else if(bar>.5){ c=vec3(.050,.042,.036); rough=.45; spec=.6; }
    else { if(vG.y>.5) discard; o=vec4(pane(x,n,f,W,dist,d,hall),1.); return; } }
  else if(p==4){ float j=floor(vS.x*${'BATTENS'}.), h=h1(vec2(j,f+vB.w*50.)); c=mix(vec3(.30,.150,.070),vec3(.44,.245,.125),h); rough=.6; spec=.35; vec3 T3=vec3(vT.x,0.,vT.y); e=c*vR*.42*(vK.y==0?.4:1.); if(vK.y==2) e=c*vec3(1.,.62,.32)*uLampOn*2.6*exp(-vS.z*.55); }
  else if(p==6){ c=vec3(.16,.105,.065); rough=.4; spec=.7; }
  else if(p==7){ c=vec3(.36,.25,.16); if(vK.y==2){ vec2 a=abs(vS.xy)-vec2(4.5,2.0); float d=length(max(a,0.))+min(max(a.x,a.y),0.)-6.5, px=fwidth(d);      // the roof terrace: a wooden deck, lawns, a pool
      float w=fract(vS.x*6.5); c=vec3(.36,.25,.16)*(.92+.16*h1(vec2(floor(vS.x*6.5),floor(vS.y/2.4))))*mix(1.,.75+.25*smoothstep(0.,.12,w),1.-smoothstep(.02,.2,fwidth(vS.x*6.5)));
      float in_=max(abs(d+1.6)-1.5,0.), k=abs(vS.x)<5.?0.:1.; if(vS.y>0.&&k<.5){ vec2 b=vec2(vS.x,vS.y-6.9); float e2=max(abs(b.x)-4.5,abs(b.y)-1.5); if(e2<0.){ o=vec4(pool(b,vec2(4.5,1.5),vP,uAx),1.); return; } else if(e2<.3) c=vec3(.62,.60,.56)*mix(1.,.72+.28*smoothstep(0.,.05,abs(fract(max(abs(b.x)-4.5,0.)>0.?b.y/.75:b.x/.75)-.5)),1.-clamp(px*12.,0.,1.)); }
      else if(in_<=0.&&abs(abs(vS.x)-5.4)>.5){ c=mix(vec3(.085,.135,.028),vec3(.15,.185,.050),vn(vP.xz*2.))*(.8+.4*h1(floor(vP.xz*18.))); rough=.95; } } }
  else if(p==8){ c=vec3(.42,.40,.37); e=c*vec3(1.,.74,.46)*uLampOn*.25; }
  else { c=vec3(.30,.29,.27)*(.9+.2*fbm3(vP.xz)); vec2 q=vS.xy-vec2(vB.w<.5?-2.5:2.4,.1); e=c*vec3(1.,.62,.32)*uLampOn*1.5*exp(-dot(q,q)*.16); }      // the lamps at the foot of the mast (antenna.js)
  if(gl>.001) e+=vec3(1.,.50,.14)*gl*mix(5.,1.5,uNight)*(p==0||p==6?1.:p==2||p==1?.10:vG.w>.5&&vG.y<.5?.22:.03);
  o=vec4(lit(vP,Surf(c,N,rough,spec,ao,0.,e)),1.); }`;
const RAIL_F = HEAD + LIGHT + AROUND + COAT + MELT + `in vec3 vP, vN, vS, vR; flat in ivec2 vK; flat in vec4 vB; flat in vec4 vG; in vec2 vT; out vec4 o; const float PERIM=${PER.toFixed(4)};
void main(){ gLag=vG.z; vec3 N=normalize(vN), W=vP-cameraPosition; float dist=length(W); W/=dist; bool front=dot(N,W)<0.; if(!front) N=-N; float m=vS.x*PERIM, px=dist*uEnvC.w, fine=1.-smoothstep(.02,.10,px), i=floor(vS.x*44.), xx=fract(vS.x*44.), a=h1(vec2(i,vB.x+vB.w*31.)); vec2 t2=normalize(vec2(-N.z,N.x));
  float ga=(a-.5)*.02+fine*sin(m*2.3+vS.z*1.1+a*6.)*.002, gb=(fract(a*7.)-.5)*.014+fine*cos(m*.9+vS.z*3.)*.002;
  if(uRain>.01&&px<.02){ vec2 g=vec2(m,vS.z)*26., c=floor(g); float h=h1(c+vB.x*3.); vec2 q=fract(g)-.5-(vec2(h1(c+5.),h1(c+9.))-.5)*.4; float r=.12+.26*fract(h*9.); if(h<uRain*.5&&length(q)<r){ ga+=q.x*2.4; gb+=q.y*2.4; } }      // drops on the glass
  vec3 G=normalize(N+vec3(t2.x*ga,gb,t2.y*ga)), R=reflect(W,G), amb=mix(uHorizon,uZenith,.42); float day=coatDay(), F0=mix(uCoat.x*.42,.085,uLampOn), F=F0+(1.-F0)*pow(1.-max(-dot(W,G),.02),5.);
  vec3 S=front?coat(around(vP,R,int(vB.w+.5),vP.y-vS.z,dist,clamp(log2(max(length(fwidth(R))*uTwS.z*.8,1.)),0.,5.)),R,day):amb*vec3(.16,.13,.10)+vR*.25;
  float sd=dot(R,uSunDir), sh=sd>.93?sunShadow(vP,N):0.; S+=uSunCol*sh*(1.-uRain)*(1.-uNight)*(smoothstep(.9985,.9998,sd)*5.+pow(max(sd,0.),160.)*1.);
  float w=fwidth(vS.x*44.), e=min(xx,1.-xx), post=1.-smoothstep(.006,.006+w,e), foot=1.-smoothstep(.055,.055+max(px,.01),vS.z-.05), edge=(1.-smoothstep(.0,.035,e))*fine*.5;      // posts, the metal shoe, the green of the edges
  vec3 body=amb*vec3(.20,.27,.25)+vR*.05; float al=.07+edge*.35, k=max(post*.85,foot*.9); vec3 c=mix(S*F+body*al,mix(vec3(.05,.045,.04),vec3(.17,.155,.14),foot)*(amb*.7+vR*.5),k); al=mix(F+al*(1.-F),1.,k);
  float fg=1.-exp(-dist*uFog*exp(-max(vP.y,0.)*.012)); o=vec4(mix(c,mix(uHorizon,uVoid,.35)*al,fg),clamp(al,0.,1.)); if(abs(vB.w-uHide.x)<.5) o*=1.-uHide.y; }`;

// the paved ground of the site with lawns
const YARD_V = HEAD + `uniform vec4 uAx; in vec3 position; out vec3 vP; out vec2 vQ; void main(){ vQ=position.xz; vP=vec3(position.x*uAx.x+position.z*uAx.z,position.y,position.x*uAx.y+position.z*uAx.w); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const YARD_F = HEAD + LIGHT + `in vec3 vP; in vec2 vQ; uniform vec4 uBeds[7]; out vec4 o;
void main(){ float px=length(fwidth(vP.xz)), d=1e3; for(int i=0;i<7;i++){ vec4 b=uBeds[i]; float r=min(min(b.z,b.w),3.); vec2 e=abs(vQ-b.xy)-b.zw+r; d=min(d,length(max(e,0.))+min(max(e.x,e.y),0.)-r); }
  vec3 c; float rough=.75; vec2 q=vQ/vec2(1.8,.6); q.x+=.37*floor(q.y); vec2 j=(.5-abs(fract(q)-.5))*vec2(1.8,.6); float joint=1.-smoothstep(.008,.008+max(px,.012),min(j.x,j.y)); c=vec3(.40,.375,.34)*(.88+.22*h1(floor(q)))*(.9+.2*fbm3(vP.xz*.5))*(1.-.45*joint*(1.-clamp(px*6.,0.,1.)));
  float kerb=1.-smoothstep(.16,.16+px,abs(d)); if(d<0.){ float n=fbm(vP.xz*.35), h=vn(vP.xz*9.); c=mix(vec3(.085,.135,.028),vec3(.15,.185,.050),n)*(.75+.5*mix(.5,h,clamp(1.-px*5.,0.,1.))); rough=.95; } c=mix(c,vec3(.55,.52,.48),kerb);
  vec3 l=lit(vP,Surf(c,vec3(0,1,0),rough,.2,1.,0.,vec3(0))); if(uWet>.004&&d>0.&&uReflOn>.5){ vec3 V=normalize(cameraPosition-vP); float f=.08+.8*pow(1.-max(V.y,0.),4.); l=mix(l,mirror(vP,vec2(vn(vP.xz*3.)-.5)*.02,1.6),clamp(f*uWet,0.,.75)); } o=vec4(l,1.); }`;
const BEDS = [[-1, 30, 5.5, 9], [-1, 13, 4, 3.2], [-34.5, 23, 2.6, 15], [31.8, 26, 2.4, 13], [-20, 40.5, 11, 3.2], [16, 41.6, 11, 2.4], [15, 51.5, 21, 6.6]];
const PALMS = [[-33, 8.5], [-27, 8.5], [-11, 8.5], [-5, 8.5], [3, 8.5], [9, 8.5], [25, 8.5], [31, 8.5]], TREES = [[-1, 26, .95], [-2, 34, 1.1], [-34.5, 17, .8], [-34.5, 29, .9], [-27, 40.5, .8], [-14, 41, .75], [32, 20, .8], [31.8, 32, .9], [8, 51, .95], [22, 52, 1.05], [31, 50, .85]];

// before the city is put together: takes the old houses, fences and trees off the site
export function clearSite(M, city, rand, u) {
  u.uSiteAx.value.set(...U, ...V); [SITE, LAWN].forEach((s, i) => u.uSiteR.value[i].set((s.u[0] + s.u[1]) / 2, (s.v[0] + s.v[1]) / 2, (s.u[1] - s.u[0]) / 2, (s.v[1] - s.v[0]) / 2));
  const off = (x, z, m = 0) => { const [a, b] = local(x, z); return inside(a, b, SITE, m) || inside(a, b, LAWN, m); };
  const gone = M.houses.map(h => off(h[0], h[2], 1.5)); M.ranges = M.ranges.filter(r => !gone[r[1]]);
  const P = city.arr('body.p'), N = city.arr('body.n'), C = city.arr('body.c'), keep = [], n = P.length / 9, nh = M.houses.length, from = new Uint8Array(n * nh);                    // the walls lie house after house: the best split in this order
  { let a = new Float32Array(nh).fill(1e9), b = new Float32Array(nh); for (let i = 0; i < n; i++) { const x = (P[i * 9] + P[i * 9 + 3] + P[i * 9 + 6]) / 3, z = (P[i * 9 + 2] + P[i * 9 + 5] + P[i * 9 + 8]) / 3; for (let h = 0; h < nh; h++) { const q = M.houses[h], d = Math.hypot(q[0] - x, q[2] - z) / q[3], next = h && a[h - 1] < a[h] ? 1 : 0; from[i * nh + h] = next; b[h] = i ? d + (next ? a[h - 1] : a[h]) : h ? 1e9 : d; } [a, b] = [b, a]; }
    for (let i = n - 1, h = nh - 1; i >= 0; i--) { if (!gone[h]) keep.push(i); h -= from[i * nh + h]; } keep.reverse(); }
  const body = new T.BufferGeometry(); for (const [k, a, w] of [['position', P, 9], ['aN', N, 12], ['aC', C, 9]]) { const q = new a.constructor(keep.length * w); keep.forEach((i, j) => q.set(a.subarray(i * w, i * w + w), j * w)); body.setAttribute(k, new T.BufferAttribute(q, w / 3)); }
  const rows = {}, put = (n, a, b, s, h = s) => { const [x, z] = web(a, b); (rows[n] ??= []).push(x, .1, z, rand(a, b) * 6.28, s, h, rand(b, a), 0); };
  PALMS.forEach(([a, b], i) => put('MT_PM_V97_Roystonea_regia_01_01', a, b, .62, .66 + .08 * rand(i, 2))); TREES.forEach(([a, b, s], i) => put(i % 3 ? 'SM_Millettia_pinnata_01' : 'SM_Samanea_saman_01', a, b, s * (i % 3 ? 1.15 : .72)));
  const shrubs = plant(BEDS, TREES, rand); for (const k in shrubs) { const q = shrubs[k], o = []; for (let i = 0; i < q.length; i += 4) { const [x, z] = web(q[i], q[i + 1]); o.push(x, .16, z, rand(q[i], q[i + 1]) * 6.28, q[i + 2], q[i + 3], rand(q[i + 1], q[i]), 0); } shrubs[k] = o; }
  const lights = []; for (const t of TOWERS) for (const [a, b] of [[13.5, 0], [-13.5, 0], [0, 11], [0, -11]]) { const [x, z] = web(t.at[0] + a, t.at[1] + b); lights.push({ p: [x, 4.6, z], r: 15, c: [30, 20, 10.5], cone: 1, glow: .28 }); }
  const K = .4, lamp = M.lamps[0], posts = []; [[-1, 17.5, 0], [-6.9, 34, 1], [4.8, 38, 2], [-31, 34, 3], [-7.5, 43.5, 1], [28.6, 38, 2], [-31, 11, 0], [28.6, 14, 2]].forEach(([a, b, q]) => { const [x, z] = web(a, b), w = q * 1.571 + .5, c = Math.cos(w), s = Math.sin(w), hx = lamp.head[0] * K; posts.push(x, .15, z, w, K * 1.3, K, K * 1.3, 0, 1, .62, .30, 1); lights.push({ p: [x + c * hx * 1.3, .15 + lamp.head[1] * K, z - s * hx * 1.3], r: 14, c: [19, 12.5, 6.8], cone: 1, glow: .34 }); });
  return { off, body, lights, shrubs, lamps: (n, d) => n === lamp.name ? new Float32Array([...d, ...posts]) : d, trees: (n, d) => { const k = []; for (let i = 0; i < d.length; i += 8) if (!off(d[i], d[i + 2], .5)) k.push(...d.subarray(i, i + 8)); return new Float32Array([...k, ...(rows[n] ?? [])]); } };
}

export function buildTowers({ u, mat, main, refl, ground, around, shSt, shFar, lite, inst }) {
  const v = x => ({ value: x }), ax = { uAx: v(new T.Vector4(...U, ...V)), uOnly: around.only, uHide: v(new T.Vector2(-1, 0)), uCoat: v(new T.Vector4(.36, .6, .24, .40)), uPane: v(Array.from({ length: 88 }, (_, i) => { const q = outline(i / 88), n = web(q[2], q[3]); return new T.Vector2(...n); })), ...around.u }, two = { side: T.DoubleSide }, NB = lite ? 132 : 168, near = storey(lite ? 60 : 96, NB, true), far = storey(36, 0, false), rail = new Mesh(); rail.strip(lite ? 60 : 96, 5, [-.12, 1, 0, .05, 0], [-.12, 1, 0, 1.05, 0], [1, 0, 0]);
  const S = 12, data = [], list = []; TOWERS.forEach((t, k) => { const [x, z] = web(...t.at); t.x = x; t.z = z; t.first = list.length; let y = BASE; for (let f = 0; f <= t.n; f++) { const kind = f === 0 ? 0 : f === t.n ? 2 : 1, H = kind === 0 ? 5.4 : kind === 2 ? 4.4 : 3.2; list.push({ t: k, f, y, H }); data.push(x, y, z, 0, f, H, kind, k, 0, 0, 0, 0); y += H; } t.top = y; });
  const D = new Float32Array(data), IA = [['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8]], g = inst(near, D, S, IA, true), b = g.userData.b, share = q => { const h = new T.InstancedBufferGeometry(); for (const [k, a] of Object.entries(q.attributes)) h.setAttribute(k, a); h.setIndex(q.index); for (const [n, s, o] of IA) h.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); h.instanceCount = list.length; return h; };
  const gf = share(far), gr = share(rail.done()), mid = web(-1, 25), ball = new T.Sphere(new T.Vector3(mid[0], 45, mid[1]), 72), put = (geo, m, scenes, order = 0) => { geo.boundingSphere = ball; return [scenes].flat().map(s => { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.renderOrder = order; s.add(o); return o; }); };
  const paint = FLOOR_F.replaceAll('BATTENS', NB).replace('FLAT', '1.5'), M1 = mat.mk(FLOOR_V, paint, ax, two), MD = mat.mk(FLOOR_D, HEAD + 'out vec4 o; void main(){ o=vec4(1.); }', ax, two);
  put(g, M1, main, -1); const mirrored = put(gf, M1, refl); put(lite ? gf : g, mat.mk(FLOOR_V, '#define ALONE\n' + paint, ax, two), around.scene); put(gf, MD, shFar); put(lite ? gf : g, MD, shSt); put(gr, mat.mk(FLOOR_V, RAIL_F, ax, { ...two, transparent: true, depthWrite: false, premultipliedAlpha: true }), main, 12);
  const pm = openFlat({ mat, ax, main, shadow: shSt, ball, edge: Array.from({ length: 96 }, (_, i) => { const q = outline(i / 96); return [q[0] - q[2] * .24, q[1] - q[3] * .24]; }) });
  { const p = []; for (const [s, y] of [[SITE, .16], [LAWN, .10]]) { const [a, c] = s.u, [d, e] = s.v; p.push(a, y, d, a, y, e, c, y, e, a, y, d, c, y, e, c, y, d); for (const [x0, z0, x1, z1] of [[a, d, c, d], [c, d, c, e], [c, e, a, e], [a, e, a, d]]) p.push(x0, y, z0, x1, y, z1, x1, -.5, z1, x0, y, z0, x1, -.5, z1, x0, -.5, z0); }
    const yg = new T.BufferGeometry(); yg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); put(yg, mat.mk(YARD_V, YARD_F, { ...ax, uBeds: v(BEDS.map(q => new T.Vector4(...q))) }, two), [main, ground]); }

  const aerial = buildAntennas({ mat, ax, main, refl, shadow: shSt, ball: new T.Sphere(new T.Vector3(mid[0], 98, mid[1]), 48) }), roofs = () => TOWERS.forEach((t, k) => { const o = (t.first + t.n) * S; aerial.at(k, D[o], D[o + 1] + 3.1 + D[o + 3], D[o + 2], D[o + 10]); }); mirrored.push(...aerial.mirrored); roofs();
  const was = new Float32Array(list.length); let pick = null, hover = -1, moving = false, late = false, seen = [], block = false;        // was: the lifts when the shadow map was drawn
  const at = (t, y) => { for (let i = t.first + t.n; i >= t.first; i--) if (y >= D[i * S + 1] + D[i * S + 3] - .3) return i; return t.first; }, one = i => i < 0 ? null : { t: list[i].t, f: Math.min(list[i].f, TOWERS[list[i].t].n - 1) };
  // how much of the chosen storey stands behind the other tower for the camera at e: 0..1; m: metres added to that tower
  const ring = Array.from({ length: 24 }, (_, i) => outline((i + .5) / 24)), hide = ax.uHide.value, gone = t => hide.x === t && hide.y > .5;
  const within = (t, p) => { const [a, c] = local(p.x - t.x, p.z - t.z); return Math.max(sdf(a, c) - 2.2, p.y - t.top - 1); };
  function covered(e, m) {
    const t = TOWERS[pick.t], o = TOWERS[1 - pick.t], y = list[t.first + pick.f].y + 1.4, shut = pick.shut || !pick.f, p = new T.Vector3(), d = new T.Vector3(); let n = 0, k = 0;
    for (const [a, c, na, nc] of ring) { const [x, z] = web(a, c), [nx, nz] = web(na, nc); if (shut) { if (nx * (e.x - t.x - x) + nz * (e.z - t.z - z) < 0 || pick.q !== undefined && (a < 0 ? 1 : 0) + (c < 0 ? 2 : 0) !== pick.q) continue; }      // of a closed storey only what faces the camera
      n++; d.set(t.x + x, y, t.z + z).sub(e); const l = d.length(); d.divideScalar(l); for (let s = 0, i = 0; i < 40 && s < l; i++) { const q = within(o, p.copy(d).multiplyScalar(s).add(e)) - m; if (q < .1) { k++; break; } s += q; } }
    return n ? k / n : 0;
  }
  around.place(TOWERS);
  return {
    towers: TOWERS, mirrored, flat: pm, coat: ax.uCoat.value, get pick() { return pick; }, get moving() { return moving; }, top: Math.max(...TOWERS.map(t => t.top)),
    // the storey at a point of the picture (world metres), or null
    hit(p) { for (const t of TOWERS) { if (gone(TOWERS.indexOf(t))) continue; const [a, c] = local(p.x - t.x, p.z - t.z); if (sdf(a, c) < 3.4 && p.y > .5 && p.y < t.top + LIFT + 17) return one(at(t, p.y)); } return null; },
    // the same for a ray, without what stands in front: only for the mouse passing over
    ray(o, d) { for (let l = 0, i = 0; i < 90; i++) { const x = o.x + d.x * l, y = o.y + d.y * l, z = o.z + d.z * l; let m = 1e9; for (const t of TOWERS) { if (gone(TOWERS.indexOf(t))) continue; const [a, c] = local(x - t.x, z - t.z), s = Math.max(sdf(a, c) - 2.2, y - t.top - LIFT, -y); if (s < .1) return y < .5 ? null : one(at(t, y)); m = Math.min(m, s); } if (y < 0 && d.y < 0 || l > 900) break; l += m; } return null; },
    // p: tower, storey; q: one flat of it; shut: the storey stays closed; dark: no glow
    set(p) { pick = p; }, over(p) { hover = p ? TOWERS[p.t].first + p.f : -1; },
    // the flat of the open storey at a point of the picture: its number, or -1
    flatAt(p) { if (!pick?.f || pick.shut) return -1; const t = TOWERS[pick.t], y = list[t.first + pick.f].y, [a, c] = local(p.x - t.x, p.z - t.z); return p.y > y - .3 && p.y < y + 2.4 && sdf(a, c) < 3 && !(Math.abs(a) < 4.85 && Math.abs(c) < 3.85) ? (a < 0 ? 1 : 0) + (c < 0 ? 2 : 0) : -1; },
    // from the plan of a tower to the city: a point or a direction
    at(t, a, c) { const [x, z] = web(a, c); return [TOWERS[t].x + x, TOWERS[t].z + z]; }, turn: web,
    where(p) { const i = TOWERS[p.t].first + p.f; return { x: TOWERS[p.t].x, z: TOWERS[p.t].z, y: list[i].y, H: list[i].H }; },
    // the other tower melts away while it stands between the camera and the storey; on the way (busy) nothing changes. e: the camera
    clear(e, dt, busy) {
      if (!pick || pick.dark || hide.x === pick.t && hide.y) block = !pick && block && within(TOWERS[hide.x], e) < 1; else if (!busy) { const far = pick.shut || !pick.f; block = block ? covered(e, 2) > (far ? .1 : 0) : covered(e, .4) > (far ? .3 : .07); }
      if (block && !hide.y) hide.x = 1 - pick.t; const w = block ? 1 : 0; if (hide.y !== w) hide.y = Math.min(Math.max(hide.y + (w ? dt : -dt) / .35, 0), 1);
    },
    get hidden() { return hide.y ? [hide.x, hide.y] : null; },
    step(dt) {
      const k = 1 - Math.exp(-dt * 6.5), shut = pick?.shut, sel = pick ? TOWERS[pick.t].first + pick.f : -1; let ch = false; moving = false;
      list.forEach((l, i) => { const o = i * S, want = pick?.f && !shut && l.t === pick.t && l.f > pick.f ? LIFT : 0, d = want - D[o + 3]; if (d) { D[o + 3] = Math.abs(d) < .004 ? want : D[o + 3] + d * k; ch = moving = true; }
        const w = i === sel ? pick.dark ? 0 : 1 : i === hover ? .4 : 0, e = w - D[o + 8]; if (e) { D[o + 8] = Math.abs(e) < .004 ? w : D[o + 8] + e * k * 1.6 * (dt > .06 ? .6 : 1); ch = true; } const part = i === sel ? pick.q === undefined ? 0 : TURN[pick.q] + 1 : D[o + 8] ? D[o + 11] : 0; if (D[o + 11] !== part) { D[o + 11] = part; ch = true; } const open = i === sel && l.f > 0 && !shut || i < TOWERS[l.t].first + TOWERS[l.t].n && D[o + S + 3] - D[o + 3] > .5 ? 1 : 0; if (D[o + 9] !== open) { D[o + 9] = open; ch = true; } });
      { const on = pick?.q !== undefined && !shut ? 1 : 0; if (on) pm.part.value.x = pick.q; const d = on - pm.part.value.y; if (d) pm.part.value.y = Math.abs(d) < .004 ? on : pm.part.value.y + d * k; }
      seen = []; list.forEach((l, i) => { if (D[i * S + 9] > .5) seen.push(i); }); const gap = i => i === sel ? 99 : D[i * S + S + 3] - D[i * S + 3]; if (seen.length > 1) seen.sort((i, j) => gap(j) - gap(i));         // the storey left behind keeps its furniture until it is covered
      pm.show(seen.map(i => { const o = i * S; return [D[o], D[o + 1] + D[o + 3], D[o + 2], Math.floor(D[o + 1])]; })); if (ch) { b.clearUpdateRanges(); b.needsUpdate = true; roofs(); }
    },
    // after the shadows of a frame; drawn: the map is new
    shaded(drawn) {
      if (drawn) list.forEach((l, i) => { was[i] = D[i * S + 3]; }); if (!moving && !late) return; late = false;
      list.forEach((l, i) => { const d = was[i] - D[i * S + 3]; if (d) late = true; D[i * S + 10] = d; }); roofs(); b.clearUpdateRanges(); b.needsUpdate = true; pm.lag(seen.map(i => D[i * S + 10]));
    },
  };
}
