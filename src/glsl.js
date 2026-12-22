// Shader code shared by every material: noise, sky, sun shadow, street lamps, fog.
export const NOISE = `
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
#if defined(LITE)&&!defined(NOTEX)
// tablets: the same noise from pictures made once at the start (lite.js)
uniform mediump sampler2D uNoise, uFbm;
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoise,(mod(i,256.)+f+.5)/256.,0.).r; }
#ifdef VERT
float fbm(vec2 p){ return textureLod(uFbm,p/64.,0.).r; }
float fbm3(vec2 p){ return textureLod(uFbm,p/64.+.37,0.).g; }
#else
float fbm(vec2 p){ return texture(uFbm,p/64.,-.5).r; }
float fbm3(vec2 p){ return texture(uFbm,p/64.+.37,-.5).g; }
#endif
vec3 cell(vec2 x){ vec2 ip=mod(floor(x),256.),fp=fract(x); float f1=8.,f2=8.,id=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec3 h=textureLod(uNoise,(ip+g+.5)/256.,0.).gba;
    vec2 e=g+h.xy-fp; float d=dot(e,e); if(d<f1){ f2=f1; f1=d; id=h.z;} else if(d<f2) f2=d; }
  return vec3(sqrt(f1),sqrt(f2),id); }
#else
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int k=0;k<5;k++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
float fbm3(vec2 p){ float s=0.,a=.5; for(int k=0;k<3;k++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
vec3 cell(vec2 x){ vec2 ip=floor(x),fp=fract(x); float f1=8.,f2=8.,id=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=vec2(h1(ip+g),h1(ip+g+19.19));
    float d=length(g+o-fp); if(d<f1){ f2=f1; f1=d; id=h1(ip+g+7.7);} else if(d<f2) f2=d; }
  return vec3(f1,f2,id); }
#endif
`;

export const HEAD = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp sampler3D;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform float uTime, uNight, uLampOn, uRain, uWet, uCarOn, uSnow, uFall, uBare, uPile; uniform vec3 uOrigin;   // uOrigin: x east, y north of the tile middle, metres

// web metres -> Unreal centimetres (x east, y south, z up): the same random numbers as in the editor's materials
vec3 ue(vec3 p){ return vec3(p.x+uOrigin.x, p.z-uOrigin.y, p.y)*100.; }
// the site of the towers (towers.js): two rectangles along the road, without grass
uniform vec4 uSiteAx, uSiteR[2]; float inSite(vec2 p){ vec2 q=vec2(dot(p,uSiteAx.xy),dot(p,uSiteAx.zw)); return max(step(abs(q.x-uSiteR[0].x),uSiteR[0].z)*step(abs(q.y-uSiteR[0].y),uSiteR[0].w),step(abs(q.x-uSiteR[1].x),uSiteR[1].z)*step(abs(q.y-uSiteR[1].y),uSiteR[1].w)); }
// the seasons (season.js): uSnow snow, uFall autumn colours, uBare share of the leaves that are down, uPile how much fresh snow a snowfall has left on the roads
#define SNOW vec3(.80,.845,.91)
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;

export const LIGHT = NOISE + `
uniform vec3 uSunDir, uSunCol, uZenith, uHorizon, uAway, uSunAt, uBounce, uVoid, uGlow; uniform float uClouds; uniform vec4 uTile, uTileAxis;
uniform sampler2DShadow uShadow, uShadowDyn, uShadowFar; uniform mat4 uShadowMat, uFarMat; uniform vec2 uShadowPx; uniform sampler2D uPool; uniform float uRing;   // uRing: metres to the edge of the surroundings, 0 = none
uniform sampler2D uMask, uLampGrid, uLampData, uRefl; uniform mat4 uReflMat; uniform float uReflOn; uniform vec3 uGrid; uniform float uFog, uWinGlow, uLit, uLampTop;

vec2 tileUV(vec3 p){ vec2 q=p.xz-uTile.xy; return vec2(dot(q,uTileAxis.xy)/uTile.z, dot(q,uTileAxis.zw)/uTile.w); }
// the horizon: uHorizon on the side of the sun, uAway opposite to it (they differ only when the sun is low). uSunAt: the real sun, also after sunset
vec3 hzn(vec3 d){ float k=clamp(dot(d.xz,uSunAt.xz)*.56+.5,0.,1.); return mix(uAway,uHorizon,k*k*(3.-2.*k)); }
vec3 skyCol(vec3 d){
  float y=d.y; float t=pow(clamp(1.-max(y,0.),0.,1.),5.);
  vec3 c=mix(uZenith,hzn(d),t);
  c=mix(c,uVoid,smoothstep(.02,-.35,y));
  float s=max(dot(d,uSunAt),0.);
  c+=uGlow*(pow(s,6.)*.35+pow(s,48.)*.8)*smoothstep(-.25,.05,y);
  return c; }
// shadows of the clouds: large soft spots that drift over the city; the place of the towers gets less of them
float cloudShade(vec3 P){ if(uClouds<.01) return 1.; vec2 q=(P.xz-uSunDir.xz*(P.y/max(uSunDir.y,.2)))*.0105+vec2(uTime*.045,uTime*.021); q+=vec2(sin(q.y*.73+1.3),sin(q.x*.61+4.1))*.9;
  float s=sin(q.x*1.1)*sin(q.y*1.27+.6)+.55*sin(q.x*2.3+q.y*.7+2.)*sin(q.y*2.1-q.x*.5)+.16*sin(q.x*6.1+1.7*sin(q.y*2.9))*sin(q.y*5.3+1.3*sin(q.x*3.7)); return 1.-uClouds*smoothstep(.18,.62,s)*mix(.45,1.,smoothstep(50.,190.,length(P.xz))); }
// around the piece (ring.js): one coarse shadow map for everything, a picture of the light under the street lamps
float farShadow(vec3 P, vec3 N){ if(uRing<=0.) return 1.; vec3 q=(uFarMat*vec4(P+N*.8+uSunDir*.6,1.)).xyz; q.z-=.0002; return texture(uShadowFar,q); }
vec3 poolLight(vec3 P, vec3 N){ if(uLampOn<.004||uRing<=0.) return vec3(0); vec3 e=textureLod(uPool,(P.xz+N.xz*1.6)/2048.+.5,0.).rgb; return e*e*3.*mix(.55*(1.-smoothstep(4.,9.5,P.y)),1.,max(N.y,0.))*(1.-smoothstep(7.,11.,P.y))*uLampOn; }
#if !defined(VERT)||defined(VLIT)
uniform sampler3D uSkyA, uSkyB; uniform vec3 uAmb;   // uAmb: sky, light from the neighbours, their colour
// how much sky a point with this normal sees; b: colour of what covers the rest (baked in skylight.js)
float skyVis(vec3 P, vec3 N, out vec3 b){ vec3 q=P+N*1.15; float k=pow(clamp((q.y-.35)/59.65,0.,1.),1./1.7); vec3 t=vec3(clamp(tileUV(q),0.,1.),(k*13.+.5)/14.);
  vec4 B=texture(uSkyB,t), A=texture(uSkyA,t); float w=smoothstep(.0,.12,B.a); if(uRing>0.){ vec2 e=abs(tileUV(q)-.5); w*=1.-smoothstep(.497,.503,max(e.x,e.y)); } A=mix(vec4(.35,0.,.35,0.),A/max(B.a,.03),w); b=mix(vec3(.18,.16,.13),B.rgb/max(B.a,.03),w); return clamp(A.x+dot(A.yzw,N),0.,1.); }
float gSnow=1.;     // how much snow a surface takes: 0 under a roof, little where people walk and drive
// it lies where the surface looks up; a thin layer has holes
float snowOn(vec3 P, vec3 N){ float k=uSnow*gSnow*1.35*smoothstep(.30,.72,N.y); if(k<.01) return 0.; float n=fbm3(P.xz*.42+3.)*.95+.10*vn(P.xz*3.7); return smoothstep(n-.13,n+.13,k); }
// fallen leaves: each one near, their mean colour further; dens: how thick they lie, px: size of a pixel in metres
vec3 litter(vec3 c, vec2 p, float dens, float px){ dens*=uFall*(1.-uSnow); if(dens<.004) return c; float f=1.-clamp(px*16.-.4,0.,1.), a=clamp(dens*(.30+1.1*smoothstep(.30,.68,fbm3(p*.45+7.))),0.,1.); vec3 far=mix(c,vec3(.50,.285,.045),a*.72); if(f<.01) return far;
  vec3 r=c; for(int j=0;j<2;j++){ vec2 s=p*(j==0?7.3:6.1)+float(j)*vec2(.37,.71), i=floor(s), q=s-i-.5; float h=h1(i+float(j)*17.), w=h1(i+5.3), t=w*6.283; q-=(vec2(h1(i+3.1),h1(i+8.7))-.5)*.36; q=vec2(q.x*cos(t)+q.y*sin(t),q.y*cos(t)-q.x*sin(t)); float e=.19*sqrt(max(1.-pow(abs(q.x)/.36,1.6),0.))*(1.+q.x*.9);      // a pointed leaf
    float on=step(h1(i+11.9),a*.92)*smoothstep(.02,-.02,abs(q.y)-e); vec3 l=h<.42?mix(vec3(.60,.34,.035),vec3(.76,.54,.09),h*2.4):h<.78?vec3(.58,.205,.028):vec3(.33,.075,.028); r=mix(r,l*(.62+.65*w)*(1.-.35*smoothstep(.03,.0,abs(q.y))),on); } return mix(far,r,f); }
float gSky=1., gSun=0.;      // gSky 0: the surface brings its own picture of the sky; gSun: lit() leaves the shadow here
float gLag=0.;      // a moving storey looks its shadow up where it stood when the map was drawn: the map may be a few frames old
float sunShadow(vec3 P, vec3 N){ P.y+=gLag;
  float nl=clamp(dot(N,uSunDir),0.,1.);
  vec3 q=(uShadowMat*vec4(P+N*(.10+.22*(1.-nl)),1.)).xyz; q.z-=.00022;
  float cl=cloudShade(P); if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return farShadow(P,N)*cl;
#if defined(VLIT)
  return texture(uShadow,q)*cl;
#elif defined(LITE)
  vec2 e=uShadowPx*.85; return .25*(texture(uShadow,vec3(q.xy+vec2(e.x,e.y*.4),q.z))+texture(uShadow,vec3(q.xy+vec2(-e.x*.4,e.y),q.z))+texture(uShadow,vec3(q.xy+vec2(-e.x,-e.y*.4),q.z))+texture(uShadow,vec3(q.xy+vec2(e.x*.4,-e.y),q.z)))*texture(uShadowDyn,q)*cl;
#else
  float a=h1(gl_FragCoord.xy)*6.2832, ca=cos(a), sa=sin(a); mat2 R=mat2(ca,sa,-sa,ca);
  float s=0.; for(int i=0;i<8;i++){ float r=sqrt((float(i)+.5)/8.), t=float(i)*2.39996;
    s+=texture(uShadow,vec3(q.xy+R*(vec2(cos(t),sin(t))*r)*uShadowPx*2.1,q.z)); }
  float dyn=texture(uShadowDyn,vec3(q.xy,q.z));
  return s/8.*dyn*cl;
#endif
}
// leaves: how far outside the crown the sun is asked for (the crown must not lie in its own shadow), how much light comes through a leaf
#define LEAF_OUT 1.3
#define THROUGH .62
struct Surf { vec3 alb; vec3 N; float rough; float spec; float ao; float trans; vec3 emi; };
vec3 ggx(vec3 N, vec3 V, vec3 L, float rough, float f0){
  vec3 H=normalize(V+L); float a=max(rough*rough,.004), a2=a*a, nh=max(dot(N,H),0.), nv=max(dot(N,V),.05), nl=max(dot(N,L),0.);
  float d=nh*nh*(a2-1.)+1.; float D=a2/(3.1416*d*d); float k=a*.5+.03;
  float G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.); float F=f0+(1.-f0)*pow(clamp(1.-dot(V,H),0.,1.),5.);
  return vec3(min(D*G*F,40.)*nl); }
vec3 lampLight(vec3 P, vec3 N, vec3 V, Surf s){
  if(uLampOn<.004||P.y>uLampTop) return vec3(0);       // no lamp shines higher
  vec2 uv=tileUV(P); if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(.9999)))){ if(uRing>0.) return s.alb*poolLight(P,N); uv=clamp(uv,vec2(0),vec2(.9999)); }
  ivec2 c=ivec2(uv*uGrid.xy); vec3 sum=vec3(0);
  for(int k=0;k<2;k++){ vec4 id=texelFetch(uLampGrid,ivec2(c.x*2+k,c.y),0)*255.;
    for(int j=0;j<4;j++){ int i=int(id[j]+.5); if(i==255) return sum*uLampOn;
      vec4 A=texelFetch(uLampData,ivec2(i,0),0), B=texelFetch(uLampData,ivec2(i,1),0);   // position, reach; colour, spread
      vec3 L=A.xyz-P; float d2=dot(L,L); float w=clamp(1.-d2/(A.w*A.w),0.,1.); if(w<=0.) continue;
      float d=sqrt(d2); L/=d; float cone=mix(1.,smoothstep(-.05,.62,L.y),B.w);
      float nl=dot(N,L); float dif=max(mix(nl,(nl+.45)/1.45,s.trans),0.)+s.trans*.18*max(-nl,0.);
      vec3 E=B.rgb*(w*w*cone/(d2+1.6));
#ifdef LITE
      sum+=E*s.alb*dif; if(s.spec*(1.-s.rough)>.2) sum+=E*ggx(N,V,L,max(s.rough,.12),.04)*s.spec*.35;
#else
      sum+=E*(s.alb*dif+ggx(N,V,L,max(s.rough,.12),.04)*s.spec*.35);
#endif
    } }
  return sum*uLampOn; }
// rings of the drops: every cell of a grid gets a drop at its own moment and place; returns the slope of the water
vec2 rings(vec2 p, float t){ vec2 ip=floor(p), g=vec2(0);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=ip+vec2(i,j); float h=h1(c), a=t+h, n=floor(a), f=a-n; vec2 o=vec2(h1(c+n*3.1),h1(c+n*5.7+9.)); if(h1(c+n*1.7+31.)>uRain) continue;
    vec2 d=p-c-o; float l=length(d), r=f*.95, w=.09+.05*f; float x=(l-r)/w; g+=d/max(l,.02)*(-x)*exp(-x*x*1.6)*(1.-f)*(1.-f)*smoothstep(0.,.08,f); }
  return g; }
vec2 drops(vec2 p, float px){ if(uRain<.01||px>.178||uSnow>.35) return vec2(0);
#ifdef LITE
  if(px>.05) return vec2(0); return rings(p*2.5,uTime*1.35)*.42*clamp(1.25-px*25.,0.,1.);
#endif
  vec2 g=rings(p*2.1,uTime*1.25)+rings(p*3.3+17.3,uTime*1.55)*.8; return g*.30*clamp(1.25-px*7.,0.,1.); }
vec3 mirror(vec3 P, vec2 slope, float lod){ vec4 q=uReflMat*vec4(P.x+slope.x*5.,0.,P.z+slope.y*5.,1.); return min(textureLod(uRefl,clamp(q.xy/q.w,.002,.998),lod).rgb,vec3(30.)); }
#ifndef VLIT
// water on the ground: a film that smears the lights downwards, puddles with a clear picture and rings. pud: 0..1
vec3 wetMirror(vec3 c, vec3 P, float pud, float film, float px){
  vec3 V=normalize(cameraPosition-P); vec2 g=drops(P.xz,px)+vec2(vn(P.xz*1.3+uTime*.5)-.5,vn(P.xz*1.3+7.-uTime*.4)-.5)*.02*uRain; vec3 N=normalize(vec3(-g.x*pud,1.,-g.y*pud));
  float f=.025+.975*pow(clamp(1.-dot(N,V),0.,1.),5.);
  vec3 clear=mirror(P,g,0.); vec3 sm=vec3(0); float tw=0.;
  vec4 q=uReflMat*vec4(P.x,0.,P.z,1.); vec2 uv=q.xy/q.w; float st=.05+.10*(1.-V.y); float j=(h1(gl_FragCoord.xy)-.5)*(.25+.75*clamp(1.-px*7.,0.,1.));
  for(int i=-2;i<=2;i++){ float k=(float(i)+j)*.5, w=exp(-k*k*1.5); sm+=min(textureLod(uRefl,clamp(uv+vec2((vn(P.xz*9.)-.5)*.012*(1.-clamp(px*7.,0.,1.)),k*st),.002,.998),2.6).rgb,vec3(12.))*w; tw+=w; } sm/=tw;
  float fine=1.-clamp(px*7.,0.,1.); float grain=mix(.9,.55+.7*vn(P.xz*14.),fine);
  c=mix(c,sm,clamp(max(f,.055)*film*(1.-pud)*grain*1.15,0.,.75));
  float fp=clamp(max(f,.15)*1.3,0.,.92); return mix(c,c*mix(.50,.62,uNight)*(1.-fp)+clear*fp,pud); }
#endif

#ifdef LITE
// light that does not depend on the paint: the shader multiplies it by the paint later. ad: gloss and haze, k: what the haze leaves
vec3 lightOnly(vec3 P, vec3 N, float ao, float tr, out vec3 ad, out float k){
  vec3 V=cameraPosition-P; float d=length(V); V/=d; float sh=sunShadow(P+(N*.5+uSunDir*.5)*LEAF_OUT*tr,mix(N,uSunDir,tr*.6)), nl=dot(N,uSunDir);
  vec3 c=uSunCol*sh*(max(mix(nl,(nl+.35)/1.35,tr),0.)+vec3(1.05,1.15,.32)*tr*THROUGH*pow(max(dot(-V,uSunDir)*.5+.5,0.),2.));
  vec3 bc; float vis=skyVis(P,N,bc); vis=mix(vis,max(vis,.5+.3*N.y),tr*.45); bc=mix(bc,vec3(dot(bc,vec3(.3,.6,.1))),1.-uAmb.z); bc=mix(bc,vec3(.42,.45,.50),.6*uSnow);
  vec3 sky=mix(hzn(N),uZenith,.42+.22*N.y)*mix(vec3(1.04,1.,.88),vec3(1),uNight)+.02*uGlow, sunB=uSunCol*max(uSunDir.y,0.)*.8+mix(uHorizon,uZenith,.6)*.6;
  c+=(sky*uAmb.x*vis+(bc*sunB*uAmb.y+uBounce*.30)*(1.-vis))*ao;
  c+=lampLight(P,N,V,Surf(vec3(1),N,.9,0.,ao,tr,vec3(0)))*mix(1.,ao,.6);
  k=exp(-d*uFog*exp(-max(P.y,0.)*.012)); ad=mix(hzn(-V),uVoid,.35)*(1.-k)+uSunCol*ggx(N,V,uSunDir,.55,.04)*.35*tr*sh*k; return c; }
vec3 litMatte(vec3 P, vec3 N, vec3 alb, float ao){ if(uSnow>.002) alb=mix(alb,SNOW,snowOn(P,N)); vec3 ad; float k; vec3 l=lightOnly(P,N,ao,0.,ad,k); float up=smoothstep(.35,.8,N.y); return alb*(1.-uWet*(.16+.22*up))*l*k+ad; }
#endif
vec3 lit(vec3 P, Surf s){
  if(uSnow>.002){ float k=snowOn(P,s.N); s.alb=mix(s.alb,SNOW*(.93+.07*s.ao),k); s.rough=mix(s.rough,.95,k); s.spec*=1.-.8*k; s.trans*=1.-k; s.emi*=1.-.85*k; }
  if(uWet>.002){ float up=smoothstep(.35,.8,s.N.y)*(1.-s.trans); s.alb*=1.-uWet*(.16+.22*up)*step(s.trans,.5)*step(.1,s.rough); s.rough=mix(s.rough,min(s.rough,.30),uWet*(.35+.6*up)*(1.-.5*s.trans)); s.spec=mix(s.spec,1.,uWet*max(up,.3)); }
  vec3 V=normalize(cameraPosition-P); vec3 N=s.N;
  float sh=sunShadow(P+(N*.5+uSunDir*.5)*LEAF_OUT*s.trans,mix(N,uSunDir,s.trans*.6)); gSun=sh; float nl=dot(N,uSunDir);
  float dif=max(mix(nl,(nl+.35)/1.35,s.trans),0.);
  vec3 c=s.alb*uSunCol*dif*sh;
  c+=s.alb*vec3(1.05,1.15,.32)*uSunCol*s.trans*THROUGH*pow(max(dot(-V,uSunDir)*.5+.5,0.),2.)*sh;      // light through the leaves
  c+=uSunCol*ggx(N,V,uSunDir,s.rough,.04)*s.spec*sh;
  vec3 bc; float vis=skyVis(P,N,bc); vis=mix(vis,max(vis,.5+.3*N.y),s.trans*.45);
  bc=mix(bc,vec3(dot(bc,vec3(.3,.6,.1))),1.-uAmb.z); bc=mix(bc,vec3(.42,.45,.50),.6*uSnow);
  vec3 sky=mix(hzn(N),uZenith,.42+.22*N.y)*mix(vec3(1.04,1.,.88),vec3(1),uNight)+.02*uGlow, sunB=uSunCol*max(uSunDir.y,0.)*.8+mix(uHorizon,uZenith,.6)*.6;
  vec3 amb=sky*uAmb.x*vis+(bc*sunB*uAmb.y+uBounce*.30)*(1.-vis);
  c+=s.alb*amb*s.ao;
  vec3 R=reflect(-V,N); float f=.04+.96*pow(clamp(1.-dot(N,V),0.,1.),5.);
#ifdef LITE
  if(s.rough<.8)
#endif
  c+=gSky*skyCol(R)*f*s.spec*(1.-s.rough)*(1.-s.rough)*s.ao*1.4*mix(1.,vis*1.3,.6*step(.1,s.rough));
  c+=lampLight(P,N,V,s)*mix(1.,s.ao,.6);
  c+=s.emi;
  float d=length(cameraPosition-P); float fg=1.-exp(-d*uFog*exp(-max(P.y,0.)*.012));
  return mix(c,mix(hzn(-V),uVoid,.35),fg); }
#endif
`;

// light of a room at night: warm and cold rooms mixed (WINDOW_LIGHT of unreal/scripts/facade_kit.py)
export const WINDOW = `
vec3 roomLight(float t,float b,float v){ float warm=.3+.4*b; vec3 c;
  if(t<warm*.45) c=vec3(1.,.42,.12); else if(t<warm) c=vec3(1.,.66,.34);
  else if(t<warm+(1.-warm)*.3) c=vec3(.90,.90,.86); else if(t<.96) c=vec3(.45,.66,1.); else c=vec3(.30,.42,1.);
  return c*(.5+.7*v); }
// a room behind the glass: the view ray meets a box 3.4 m deep. p: metres from the window's middle and the floor
vec3 room(vec2 p, vec3 d, float seed){
  vec3 lo=vec3(-1.9,0.,-3.4), hi=vec3(1.9,2.95,0.); vec3 o=vec3(p,-.02);
  vec3 iv=1./(d+vec3(1e-5)); vec3 t=max((lo-o)*iv,(hi-o)*iv); float k=min(min(t.x,t.y),t.z); vec3 q=o+d*k;
  vec3 wall=mix(vec3(.95,.86,.70),mix(vec3(.72,.86,.80),vec3(.93,.74,.68),step(.6,seed)),step(.35,seed)); vec3 c=wall;
  float l=1./(1.+.22*dot(q-vec3(0.,2.7,-1.6),q-vec3(0.,2.7,-1.6)));
  if(k==t.y) c=d.y>0.?vec3(1.05):vec3(.42,.30,.22);
  else if(k==t.z){ vec2 r=q.xy-vec2((seed-.5)*2.,1.55); c=mix(c,vec3(.28,.2,.16),step(abs(r.x),.55)*step(abs(r.y),.38));
    c=mix(c,vec3(.25,.16,.11),step(q.y,.85)*step(abs(q.x+seed-.3),1.)); }
  else c=mix(c*.86,vec3(.3,.2,.14),step(q.y,1.9)*step(abs(q.z+2.2),.55)*step(.5,fract(seed*7.)));
  return c*l*1.9; }
`;

// A pool that is only a flat face: the look is followed through the water to the wall, the floor or the shelf at the end, and the sun is followed back up.
// q: place in the pool, h: its half size, ax: its axes in the world (x, z of each), P: the point on the deck
export const WATER = `
float caustics(vec2 p, float px){ float t=uTime*.45; vec2 a=p*1.25+vec2(sin(p.y*1.1+t*1.3),cos(p.x*1.2-t))*.34+vec2(t*.10,0.), b=p*1.9+vec2(cos(p.y*1.4-t*1.1),sin(p.x*1.3+t*.9))*.28-vec2(0.,t*.13);
  vec3 c=cell(a), d=cell(b); float w=.20+px*2.; float s=smoothstep(w,0.,c.y-c.x)*.75+smoothstep(w*1.1,0.,d.y-d.x)*.5; return mix(s,.30,clamp(px*3.,0.,1.)); }
vec3 pool(vec2 q, vec2 h, vec3 P, vec4 ax){
  const float RIM=.13, DEEP=1.5, SHELF=.42; vec3 W=P-cameraPosition; float dist=length(W); W/=dist; float px=max(length(dFdx(q)),length(dFdy(q)));
  vec3 d=vec3(dot(W.xz,ax.xy),min(W.y,-.03),dot(W.xz,ax.zw)), sun=refract(-vec3(dot(uSunDir.xz,ax.xy),max(uSunDir.y,.05),dot(uSunDir.xz,ax.zw)),vec3(0.,1.,0.),.752), amb=mix(uHorizon,uZenith,.55)*uAmb.x*.62;
  vec2 s=q+d.xz*(RIM/-d.y), k2; vec3 H, N, r=d; float k=0.; bool dry=any(greaterThan(abs(s),h)); vec3 n=vec3(0.,1.,0.);
  if(dry){ k2=(sign(d.xz)*h-q)/(d.xz+1e-5); k=min(k2.x,k2.y); H=vec3(q.x,RIM,q.y)+d*k; N=k2.x<k2.y?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-sign(d.z)); }        // the wall above the water
  else { float t=uTime, f=1.-clamp(px*5.,0.,1.); vec2 g=.020*vec2(cos(s.x*2.3+s.y*1.1+t*1.5)+.7*cos(s.x*4.1-s.y*2.9-t*2.1),cos(s.y*2.7-s.x*1.3+t*1.3)+.7*cos(s.y*4.7+s.x*3.1+t*2.4))+f*.05*(vec2(vn(s*5.+vec2(t*.9,0.)),vn(s*5.+vec2(7.,-t*.8)))-.5)+drops(P.xz,px)*.7;
    n=normalize(vec3(-g.x,1.,-g.y)); r=refract(d,n,.752); r.xz+=1e-5; k2=(sign(r.xz)*h-s)/r.xz; k=min(k2.x,k2.y); N=k2.x<k2.y?vec3(-sign(r.x),0.,0.):vec3(0.,0.,-sign(r.z)); float kf=DEEP/-r.y; if(kf<k){ k=kf; N=vec3(0.,1.,0.); }
    float xs=1.25-h.x, ks=SHELF/-r.y, kr=(xs-s.x)/r.x; if(ks<k&&s.x+r.x*ks<xs){ k=ks; N=vec3(0.,1.,0.); } else if(r.x<0.&&kr>0.&&kr<k&&-r.y*kr>SHELF){ k=kr; N=vec3(1.,0.,0.); }
    H=vec3(s.x,0.,s.y)+r*k; }
  // small tiles, a darker band under the rim
  vec2 m=(abs(N.y)>.5?H.xz:abs(N.x)>.5?H.zy:H.xy)/.12; vec2 j=abs(fract(m)-.5); float tp=px*(1.+k*.3)/.12, line=smoothstep(.40,.47,max(j.x,j.y))*(1.-clamp(tp*1.6,0.,1.)), id=mix(h1(floor(m)),.5,clamp(tp*.9,0.,1.));
  vec3 alb=mix(vec3(.36,.62,.66),vec3(.58,.76,.76),id); if(abs(N.y)<.5&&H.y>-.16) alb=mix(vec3(.05,.17,.27),vec3(.10,.30,.42),id); alb=mix(alb,vec3(.66,.70,.68),line*.6);
  float deep=max(-H.y,0.); vec2 en=H.xz-sun.xz*(H.y/sun.y); vec2 ed=h-abs(en); float in_=smoothstep(-.03,.05,min(ed.x,ed.y)); vec3 Q=vec3(P.x,P.y,P.z); Q.xz+=ax.xy*(en.x-q.x)+ax.zw*(en.y-q.y);
  float sh=sunShadow(Q,vec3(0.,1.,0.))*in_, ca=dry?.3:caustics(en*vec2(1.)+H.y*.35,px*(1.+k*.2)); vec3 E=uSunCol*sh*max(dot(N,-sun),0.)*mix(1.,.75+.78*ca,smoothstep(0.,.5,deep))+amb*(abs(N.y)>.5?1.:.72)*mix(1.,.8,deep/DEEP);
  // lamps in the long wall
  vec3 lamp=vec3(0.); if(uLampOn>.004){ if(h.x<100.) for(int i=-1;i<=1;i++){ vec3 L=vec3(float(i)*h.x*.62,-.62,h.y-.04)-H; float l2=dot(L,L); lamp+=vec3(.62,.95,1.)*(max(dot(N,L)/sqrt(l2+.01),0.)*2.4+.45)/(l2+.35); if(!dry) lamp+=vec3(3.2,4.4,4.6)*smoothstep(.13,.08,sqrt(l2)); } else lamp=vec3(.62,.95,1.)*.8; lamp*=uLampOn*(.66+.38*ca)*.62; }
  vec3 path=exp(-(k+deep*.9)*vec3(.50,.085,.050)), c=alb*(E+lamp); if(dry) c=alb*(E+lamp*.25); else { c=c*path+vec3(.006,.085,.115)*(1.-exp(-k*.55))*(amb*1.3+uSunCol*max(uSunDir.y,0.)*sh*.28+lamp*.9);
    vec3 R=reflect(d,n); R.y=abs(R.y); R=vec3(ax.x*R.x+ax.z*R.z,R.y,ax.y*R.x+ax.w*R.z); float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.), sd=max(dot(R,uSunDir),0.); c=mix(c,skyCol(R),min(F*1.25,.85))+uSunCol*(1.-uRain)*sh*(pow(sd,700.)*3.+pow(sd,90.)*.12); }
  return mix(c,mix(hzn(W),uVoid,.35),1.-exp(-dist*uFog*exp(-max(P.y,0.)*.012))); }
`;
