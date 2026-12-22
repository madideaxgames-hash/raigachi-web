// The city's materials. The facade, road and roof code follows unreal/scripts/facade_kit.py and road_materials.py.
import * as T from '../vendor/three.module.js';
import { HEAD, LIGHT, WINDOW, WATER } from './glsl.js?v=e77e175a';

// pale paints fade in the sun, strong ones keep their colour
const PALE = `vec3 pale(vec3 c){ float h=max(c.r,max(c.g,c.b)), s=(h-min(c.r,min(c.g,c.b)))/max(h,.001); return mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.02,1.,.965),.22*(1.-smoothstep(.40,.62,s))); }
// water tanks: dusty grey with some of the house's paint; real ones are black, but on pale roofs they look like a rash of dots
vec3 tank(vec3 c, float s){ return mix(vec3(.20,.205,.21),c,.2)*(.82+.36*fract(s*37.)); }`;
const FACADE_V = HEAD + `
in vec3 position; in vec4 aN; in vec3 iPos; in vec4 iQuat; in vec3 iScale; in vec3 iPaint; in vec3 iTrim; in vec2 iMisc;
out vec3 vP, vN; flat out vec3 vPaint, vTrim, vO; flat out vec2 vMisc; flat out int vK;
void main(){ vec3 p=qrot(iQuat,position*iScale)+iPos; vP=p; vN=normalize(qrot(iQuat,aN.xyz/127./iScale));
  vPaint=iPaint; vTrim=iTrim; vMisc=iMisc; vO=iPos; vK=int(aN.w+.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;

const FACADE = part => `#define PART ${part}
` + HEAD + LIGHT + WINDOW + PALE + `
in vec3 vP, vN; flat in vec3 vPaint, vTrim, vO; flat in vec2 vMisc; flat in int vK; out vec4 o;
const vec3 BASE[16]=vec3[16](vec3(.8),vec3(.85,.85,.82),vec3(.10,.17,.13),vec3(.015,.02,.025),vec3(.05,.06,.055),vec3(.36,.37,.38),
  vec3(.05),vec3(.24,.12,.05),vec3(.42,.40,.37),vec3(.5),vec3(.6,.1,.1),vec3(.45,.47,.48),vec3(.025,.025,.028),vec3(.72,.73,.72),vec3(.7,.1,.1),vec3(.20,.205,.21));
const float ROUGH[16]=float[16](.9,.9,.6,.08,.55,.55,.55,.7,.9,.9,.9,.9,.45,.45,.9,.75);
void main(){
  
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 W=ue(vP), OP=ue(vO); vec3 NU=vec3(N.x,N.z,N.y);
  vec2 p=vec2(abs(NU.x)>abs(NU.y)?W.y:W.x,W.z)/100.; float Dirt=vMisc.x; vec3 CD=pale(vPaint), TR=pale(vTrim); int k=vK;
  vec3 c=k==15?tank(CD,Dirt):BASE[k]; float r=ROUGH[k]; vec3 emi=vec3(0); float spec=.5; float px=max(length(dFdx(p)),length(dFdy(p)));
  float bh=h1(vec2(CD.r*913.+Dirt*371.,CD.g*537.+CD.b*77.));
#if PART==0||PART==3
  if(k==4||k==6){                                             // window grille, balcony rail: patterns with holes
    float m, fade=clamp(px/.012-.5,0.,1.);
    if(k==4){ float b=.012;
      if(bh<.3){ vec2 f=fract(p/.1)*.1; m=(f.x<b||f.y<b)?1.:0.; }
      else if(bh<.5) m=(fract(p.x/.11)*.11<b*1.3||fract(p.y/.3)*.3<b*2.)?1.:0.;
      else if(bh<.7){ vec2 q=vec2(p.x+p.y,p.x-p.y)*.7071; vec2 f=fract(q/.13)*.13; m=(f.x<b||f.y<b)?1.:0.; }
      else if(bh<.85){ vec2 c2=fract(p/.3)-.5; m=abs(length(c2)-.32)<.045?1.:0.; m=max(m,fract(p.x/.15)*.15<b*1.3?1.:0.);
        m=max(m,fract(p.y/.3)*.3<b*2.?1.:0.); }
      else m=fract(p.y/.1)*.1<b*1.3?1.:0.;
      m*=1.-fade; }
    else { m=fract(p.x/.12)*.12<.018?1.:0.; m=mix(m,1.,fade); }
    if(m<.5) discard; c*=.85+.3*vn(p*8.); }
  else
#endif
  {
#if PART!=3
    float g=vn(p*30.), streak=fbm(vec2(p.x*4.,p.y*.35)), blot=fbm(p*.7+5.3);
    float d=clamp(Dirt*1.5,0.,1.)*clamp(streak*1.9-.62+blot*.6-.3,0.,1.);
    float ih=h1(floor(OP.xy*.37)+floor(OP.z*.29)*vec2(.13,.71));
    if(k==0){ c=CD; d*=mix(.90,.72,clamp(px/.06,0.,1.)); } else if(k==1){ c=TR; d*=.6; }
#if PART==0||PART==2
    else if(k==3){
      spec=1.; c=BASE[3]*(.8+.4*vn(p*2.))*(.6+.9*ih); bool curtain=ih>.62;
      vec3 cur=ih>.85?vec3(.35,.08,.06):ih>.74?vec3(.30,.26,.12):vec3(.10,.16,.28); float fold=.7+.3*sin(p.x*60.);
      if(curtain) c=mix(c,cur*fold,.55);
      d=0.;
      if(uLampOn>.001){
        float wh=h1(floor(OP.xy*.37)+floor(OP.z*.29)*vec2(.13,.71)+bh*17.); float share=uLit*(bh<.12?0.:.4+1.3*bh);
        if(wh<share){
          float t=h1(vec2(wh*91.,bh*53.)); float wb=.5*fract(bh*7.13)+.5*h1(floor(OP.xy/4000.)+.53);
          vec3 lc=roomLight(t,wb,h1(vec2(wh*37.+3.1,bh*11.)));
          vec3 V=normalize(vP-cameraPosition), Tn=normalize(cross(vec3(0,1,0),N));
          vec3 rd=vec3(dot(V,Tn),V.y,min(dot(V,N),-.02)); vec2 lp=vec2(dot(vP-vO,Tn),vP.y-vO.y);
          vec3 in_=room(lp,rd,h1(vec2(wh*17.,bh*5.)));
          if(curtain) in_=mix(in_,(cur*1.6+.25)*fold*.9,.75);
          float soft=clamp((px-.02)/.06,0.,1.);
          in_=mix(in_,vec3(.62,.58,.52),soft);
          emi=lc*in_*uWinGlow*uLampOn; } } }
#endif
#if PART!=2
    else if(k==5){ float cor=.5+.5*sin(p.y*6.2832/.08); cor=mix(cor,.5,clamp(px/.03,0.,1.));
      vec3 sc=ih<.12?vec3(.12,.22,.45):ih<.22?vec3(.12,.32,.16):ih<.28?vec3(.45,.1,.07):BASE[5];
      c=sc*(.75+.3*cor); c=mix(c,vec3(.3,.13,.05),clamp(fbm(p*3.)*2.-.9,0.,1.)*.7); }
    else if(k==7){ c=bh<.3?vec3(.06,.18,.10):bh<.5?vec3(.22,.11,.05):bh<.68?vec3(.08,.15,.32):bh<.82?vec3(.28,.06,.05):vec3(.25,.29,.24);
      c*=.85+.3*vn(vec2(p.x*3.,p.y*40.)); }
    else if(k==11){ vec2 q=W.xy/100.; float cor=mix(.5+.5*sin(q.x*6.2832/.076),.5,clamp(px/.03,0.,1.));
      if(ih<.15){ c=vec3(.08,.22,.5)*(.8+.3*fbm(q*2.)); r=.6; } else if(ih<.4) c=vec3(.55,.55,.52)*(.8+.2*cor);
      else { c=vec3(.45,.47,.48)*(.7+.35*cor); float ru=clamp(fbm(q*1.5+ih*7.)*2.4-.7,0.,1.); c=mix(c,vec3(.32,.14,.06),ru); r=mix(.4,.9,ru); }
      d*=.5; }
    else if(k==14){ float hc=h1(vec2(floor(p.x/.3)+ih*41.,floor(OP.z*.01)));
      c=hc<.2?vec3(.7,.1,.1):hc<.35?vec3(.9,.75,.2):hc<.5?vec3(.15,.3,.7):hc<.65?vec3(.85,.85,.82):hc<.8?vec3(.75,.3,.55):vec3(.2,.55,.3);
      c*=.8+.25*vn(p*25.); r=.95; d*=.3; }
    else if(k==10){                                            // shop sign
      vec3 bg=ih<.25?vec3(.6,.08,.06):ih<.45?vec3(.85,.65,.1):ih<.65?vec3(.08,.2,.55):ih<.8?vec3(.1,.4,.15):vec3(.85,.85,.8);
      vec3 tc=(ih<.45||ih>=.8)?vec3(.05):vec3(.9,.9,.85); if(ih>=.25&&ih<.45) tc=vec3(.5,.05,.04);
      vec2 ce=vec2(p.x/.2,p.y/.15),f=fract(ce); float on=step(.35,h1(floor(ce)+ih*31.))*step(.15,f.x)*step(f.x,.85)*step(.2,f.y)*step(f.y,.8);
      c=mix(bg,tc,on*.9); r=.5; d*=.5; emi=c*(bh>.25?1.:0.)*uLampOn*1.5; }
    else if(k==8){ c=mix(c,c*.6,clamp(blot*2.-.6,0.,1.)); d=min(d*1.3,1.); }
    else if(k==9){ int v=int(vMisc.y+.5);
      if(v==0){ float row=floor(p.y/.085); float x=p.x/.24+.5*fract(row*.5)*2.; vec2 f=vec2(fract(x)*.24,fract(p.y/.085)*.085);
        float mort=(f.x<.012||f.y<.012)?1.:0.; mort*=1.-clamp(px/.02,0.,.8);
        c=mix(vec3(.45,.2,.13)*(.75+.5*h1(vec2(floor(x),row))),vec3(.5,.48,.44),mort); }
      else if(v==1){ c=mix(CD,vec3(.6,.58,.52),.4); d=max(d,.3*Dirt); }
      else { float cor=mix(.5+.5*sin(p.x*6.2832/.076),.5,clamp(px/.03,0.,1.)); c=vec3(.42,.44,.46)*(.7+.35*cor);
        float ru=clamp(fbm(p*2.)*2.2-.8,0.,1.); c=mix(c,vec3(.32,.14,.06),ru); r=mix(.45,.9,ru); } }
#endif
    c*=.92+.16*g; c=mix(c,c*vec3(.42,.43,.38),d);
#endif
  }
  float ao=mix(.80,1.,smoothstep(0.,.7,vP.y));                 // darker at the foot of the wall
  c*=mix(vec3(.80,.76,.70),vec3(1),smoothstep(0.,.9,vP.y+.35*fbm3(p*3.)));
  Surf s=Surf(c,N,r,k==3?1.:.45*spec,ao,0.,emi); o=vec4(lit(vP,s),1.); }`;

const BODY_V = HEAD + `
in vec3 position; in vec4 aN; in vec3 aC; out vec3 vP, vN; flat out vec3 vC; flat out int vK;      // vC flat: the random pattern of a roof comes from its colour
void main(){ vec3 p=position; vP=p; vN=aN.xyz/127.; vC=aC; vK=int(aN.w+.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BODY_F = HEAD + LIGHT + PALE + `
in vec3 vP, vN; flat in vec3 vC; flat in int vK; out vec4 o;
void main(){ vec3 N=normalize(vN); vec2 q=ue(vP).xy/100.; vec3 c=vec3(.62,.60,.56); float r=.8;
  if(vK==1){                                                   // roof: coats of paint, membrane seams, patches, stains
    bool paint=vC.x>=0.; c=paint?pale(vC):vec3(.32,.31,.29); if(paint) c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.22)*.84; float seed=h1(floor(c.xy*911.)+c.z*77.); float a=seed*6.2831853;
    vec2 u=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a))+seed*37.; float white=clamp((dot(c,vec3(.33))-.45)*4.,0.,1.);
    vec3 p0=c*(.86+.26*fbm(u*.35))*(.96+.08*vn(vec2(u.x*.6,u.y*7.)));
    float seam=smoothstep(.035,0.,abs(fract(u.y)-.5)-.47)*(.6+.4*vn(u*3.)); p0*=1.-.28*seam;
    vec2 ce=floor(u/3.2),f=fract(u/3.2),lo=.1+.3*vec2(h1(ce+3.),h1(ce+5.)),hi=lo+.25+.35*vec2(h1(ce+7.),h1(ce+9.)); vec2 e=min(f-lo,hi-f);
    float ins=step(0.,min(e.x,e.y))*step(h1(ce+11.),.3); float lum=dot(c,vec3(.33));
    vec3 fresh=white>.5?c*1.06:c*vec3(1.12,.8,.75), old=white>.5?c*vec3(.8,.8,.78):mix(c,lum*vec3(1.5,1.3,1.15)+.03,.55);
    p0=mix(p0,h1(ce+13.)<.55?fresh:old,ins*.9);
    float bare=smoothstep(.735,.76,fbm(u*1.7+41.)+.12*vn(u*14.)); p0=mix(p0,vec3(.23,.22,.205)*(.85+.3*vn(u*9.)),bare);
    float pud=fbm(q*.22+seed*13.); float ring=smoothstep(.06,0.,abs(pud-.6))*.9+smoothstep(.6,.7,pud)*.45;
    float st=smoothstep(.55,.8,fbm(vec2(u.x*.25,u.y*2.2)+7.)); float dirt=clamp(ring+st*.5,0.,1.);
    p0=mix(p0,p0*.5+mix(vec3(.09,.075,.06),vec3(.24,.22,.19),white)*.5,dirt*.85); c=p0*(.95+.1*vn(q*41.)); r=mix(.75,.6,white); }
  vec3 res=lit(vP,Surf(c,N,r,.35,1.,0.,vec3(0)));
  if(vK==1&&uWet>.004&&N.y>.8){ float n=fbm3(q*.22+5.)+.12*(vn(q*2.1)-.5), th=mix(.8,.55,uWet), pud=smoothstep(th,th+.04,n)*uWet; vec2 g=drops(vP.xz,max(length(dFdx(q)),length(dFdy(q)))); vec3 V=normalize(cameraPosition-vP), M=normalize(vec3(-g.x,1.,-g.y)); float f=clamp((.03+.97*pow(clamp(1.-dot(M,V),0.,1.),5.))*1.3+.06,0.,.9);
    vec3 R=reflect(-V,M); R.y=abs(R.y); res=mix(res,res*.4*(1.-f)+skyCol(R)*f,pud); }
  o=vec4(res,1.); }`;

const ROAD_V = HEAD + `
in vec3 position; in vec4 aN; in vec2 uv; in vec2 aR; out vec3 vP, vN; out vec2 vU, vR; flat out int vK;
void main(){ vP=position; vN=aN.xyz/127.; vU=uv; vR=aR; vK=int(aN.w+.5); vec4 v=viewMatrix*vec4(position,1.);
  if(vK==1||vK==2) v.xyz*=.9994;                               // paint lies on the asphalt
  gl_Position=projectionMatrix*v; }`;
// 0 asphalt 1 white 2 yellow 3 curb 4 sidewalk 5 median 6 unpaved 7 concrete 8 drain water 9 drain wall
const ROAD_F = HEAD + LIGHT + `
in vec3 vP, vN; in vec2 vU, vR; flat in int vK; out vec4 o;
void main(){ vec3 N=dot(vN,vN)<.01?vec3(0,1,0):normalize(vN); vec2 p=ue(vP).xy/100.; float px=max(length(dFdx(p)),length(dFdy(p))); vec3 c; float r=.9, spec=.5;
  vec4 m=texture(uMask,tileUV(vP));
  if(vK==0){
    vec3 C1=vec3(.03,.03,.033),C2=vec3(.10,.092,.082); float patchy=fbm(p/8.),grain=vn(p*40.),speck=step(.94,h1(floor(p*90.)));
    grain=mix(grain,.5,clamp(px/.03,0.,1.)); speck*=1.-clamp(px/.02,0.,1.);
    c=mix(C1,C2,clamp(patchy*1.8-.55,0.,1.))*(.82+.36*grain); c=mix(c,C2*2.2,speck*.6); r=mix(.95,.72,clamp(patchy*1.5-.3,0.,1.));
    float fine=clamp((.09-px)/.05,0.,1.); bool on=vR.y<100.; float along=vR.x,lane=abs(vR.y),fl=fract(lane),wheel=0.;
    if(on){ float wob=(vn(vec2(along*.04,floor(lane)*5.))-.5)*.08; float dl=abs(fl-.23-wob),dr=abs(fl-.77-wob),d=min(dl,dr),side=dl<dr?0.:1.;
      float band=smoothstep(.12,.035,d),lid=floor(lane)*3.+(vR.y<0.?17.:0.); float st=smoothstep(.36,.48,fbm3(vec2(along*.022,lid+1.)));
      float gaps=smoothstep(.28,.42,vn(vec2(along*.3,lid*2.+side*5.))),vary=smoothstep(.25,.75,fbm3(vec2(along*.05,lid+side*7.)));
      wheel=band*st*gaps*(.45+.55*vary); float sk=vn(vec2(along*.35,lane*45.));
      float oil=smoothstep(.07,0.,abs(fl-.5-wob))*smoothstep(.5,.8,fbm3(vec2(along*.5,lane*9.)));
      c*=1.-(wheel*(.38+.15*sk)+.3*oil); r=mix(r,.6,wheel*.7); }
    float zn=fbm3(p*.16+31.)+.18*wheel, zone=smoothstep(.57,.67,zn);
    if(fine>0.&&zone>0.){ vec2 q=p+vec2(fbm3(p*1.3),fbm3(p*1.3+5.2))*.25; vec3 f=cell(q/.16); float open_=smoothstep(.3,.6,vn(q*7.));
      float net=smoothstep(.1,.035,f.y-f.x)*(.35+.65*open_); float core=smoothstep(.63,.72,zn),cr=zone*net*(.45+.55*core)*fine;
      float spall=core*step(.86,f.z)*fine; c=mix(c,c*.45+.006,spall); c=mix(c,c*.2,cr); r=mix(r,1.,cr); }
    c*=1.-.12*zone; c*=1.9; c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.35); }
  else if(vK==1||vK==2){ float g=vn(p*70.); if(fbm(p*1.5)*.75+g*.35<=.32) discard; c=(vK==1?vec3(.72,.72,.68):vec3(.72,.42,.02))*(.88+.18*g); r=.7; }
  else { vec3 A,B; float ds=1.5,tile=0.,stripe=0.; r=1.;
    if(vK==3){ A=vec3(.33,.32,.30);B=vec3(.16,.15,.13);ds=2.;stripe=1.; } else if(vK==4){ A=vec3(.36,.29,.25);B=vec3(.19,.16,.135);tile=.6; }
    else if(vK==5){ A=vec3(.05,.08,.025);B=vec3(.12,.09,.06);ds=.8; } else if(vK==6){ A=vec3(.20,.14,.09);B=vec3(.11,.08,.05);ds=1.2; }
    else if(vK==7){ A=vec3(.30,.29,.27);B=vec3(.15,.14,.13);ds=2.5; } else if(vK==8){ A=vec3(.012,.016,.008);B=vec3(.035,.03,.015);ds=.7;r=.15;spec=1.; }
    else { A=vec3(.24,.23,.21);B=vec3(.06,.07,.045);ds=.6; }
    float d=fbm(p/ds),g=vn(p*25.); c=mix(A,B,clamp(d*1.8-.5,0.,1.))*(.88+.24*g);
    if(tile>0.){ vec2 t=fract(p/tile); float e=min(min(t.x,1.-t.x),min(t.y,1.-t.y))*tile; c*=mix(1.,mix(.5,1.,clamp(e/.006,0.,1.)),1.-clamp(px/.03,0.,1.)); }
    if(stripe>.5){ float s=fract(vU.x); vec3 sc=s<.5?vec3(.02):vec3(.62,.42,.02); c=mix(sc*(.85+.3*g),c,clamp(d*1.2-.6,0.,1.)); }
    r*=mix(1.,.8,d); }
  float ao=1.-.15*m.r; if(vK==8||vK==9) ao*=.55;
  if(uFall>.002) c=litter(c,p,vK==0?.05+.22*(vR.y<100.?smoothstep(1.2,1.95,abs(vR.y)):0.)+.22*m.g:vK==5?.5:vK==1||vK==2?.03:.14+.4*m.g,px);
  if(uSnow>.002){       // cleared: snow at the edges and between the wheels, wet asphalt; trodden pavements
    gSnow=vK==0?(vR.y<100.?mix(.20,.98,smoothstep(1.62,1.98,abs(vR.y)))+.14*smoothstep(.16,.03,abs(fract(abs(vR.y))-.5)):.24):vK==1||vK==2?.12:vK==3?.75:vK==4?.47:vK==6?.62:1.; gSnow+=.26*uPile*(1.-gSnow); if(vK==0||vK==4){ c*=1.-.30*uSnow; r=mix(r,.45,uSnow*.7); spec=1.; } }
  vec3 res=lit(vP,Surf(c,N,r,spec,ao,0.,vec3(0)));
  if(uWet>.004&&N.y>.6){ float n=fbm3(p*.17+3.)+.16*(vn(p*1.9)-.5); float edge=0.; if(vK==0&&vR.y<100.) edge=.05*smoothstep(1.4,2.,abs(vR.y));
    float th=mix(.78,vK==0?.475:vK==4?.535:.56,uWet); float pud=smoothstep(th,th+.045,n+edge)*uWet; if(vK==8) pud=1.; res=wetMirror(res,vP,pud,uWet*(vK==5?.25:1.)*mix(1.,.45,m.r),px); }
  o=vec4(res,1.); }`;

const GROUND_V = HEAD + `in vec3 position; in vec3 normal; out vec3 vP, vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const GROUND_C = `
uniform sampler2D uGroundTex;
vec3 grassCol(vec2 p, float nearF, float big){ float fi=vn(p*9.);
  float tuft=fbm3(p*.9+3.); vec3 g=mix(vec3(.068,.082,.018),vec3(.128,.142,.034),clamp(big*1.3-.22+(tuft-.45)*.9+(fi-.5)*.35*nearF,0.,1.)); return mix(g,vec3(.19,.16,.070),smoothstep(.46,.78,fbm(p*.21+40.)+(tuft-.45)*.25)*.6); }
vec3 groundCol(vec2 p, vec2 uv, vec4 m, float nearF, out float gr){
  vec3 s=textureLod(uGroundTex,uv,0.).rgb; s=s*s; float green=clamp((s.g-max(s.r,s.b)*.93)*26.+.28,0.,1.); float big=fbm(p*.09),md=fbm(p*.7+9.);
  gr=smoothstep(.32,.62,green+(md-.5)*.7+(big-.5)*.5); gr*=1.-.65*m.r; gr*=1.-smoothstep(.15,.6,m.a)*.6;
  vec3 grass=grassCol(p,nearF,big); grass*=mix(1.,.62+.7*vn(p*34.),nearF);
  vec3 soil=mix(vec3(.30,.215,.135),vec3(.17,.115,.07),clamp(md*1.7-.4,0.,1.)); soil*=mix(1.,.82+.36*vn(p*22.),nearF); if(nearF>.01){ vec3 pb=cell(p*3.2); soil=mix(soil,vec3(.36,.32,.27),smoothstep(.16,.1,pb.x)*step(.8,pb.z)*nearF); }
  vec3 c=mix(soil,grass,gr); c*=mix(.80,1.35,clamp(dot(s,vec3(.33))*5.,0.,1.));
  return mix(c,vec3(.085,.075,.035)*(.7+.6*md),m.g*.45*(1.-.4*gr)); }     // fallen leaves under the crowns
`;
// grass near the camera: tufts on a grid that follows the view
const GRASS_V = HEAD + '#define VERT\n' + LIGHT + GROUND_C + `
in vec3 position; uniform float uWind; uniform vec2 uGrassAt; out vec3 vP, vC; out float vH; const float G=.42;
#ifdef LITE
const int NG=128;
#else
const int NG=220;
#endif
void main(){ ivec2 ij=ivec2(gl_InstanceID%NG,gl_InstanceID/NG)-NG/2; vec2 ce=floor(uGrassAt/G)+vec2(ij); float a=h1(ce),b=h1(ce+7.7),d=h1(ce+3.3); vec2 q=(ce+vec2(a,b))*G;
  float far=length(q-uGrassAt)/(G*float(NG)*.5); vec3 P=vec3(q.x,-.02,q.y); vec2 uv=tileUV(P); vec4 m=textureLod(uMask,uv,0.); vec2 p=ue(P).xy/100.; float gr; vec3 c=groundCol(p,uv,m,1.,gr);
  vec2 ed=min(uv,1.-uv)*uTile.zw; float k=gr*step(m.r,.3)*step(m.a,.02)*step(m.b,.35)*step(.3,min(ed.x,ed.y))*(1.-smoothstep(.65,1.,far)); k*=smoothstep(.25,.6,vn(p*.55)+.35*d)*(1.-inSite(P.xz));
  float s=k>.12?(.10+.22*d*d+.12*vn(p*.3))*k*(1.-smoothstep(.05,.5,uSnow)):0.; float an=a*6.2832,cx=cos(an),sx=sin(an); vec3 v=position; v.xz=mat2(cx,sx,-sx,cx)*v.xz; float w=v.y*v.y*(.25+.18*sin(uTime*1.7+q.x*.6+q.y*.35)*uWind); P+=vec3(v.x*(.75+.5*b)+w*.4,v.y*s,v.z*(.75+.5*b)+w*.25)*vec3(step(.001,s),1.,step(.001,s));
  vP=P; vH=v.y; vC=mix(c,grassCol(p,1.,fbm(p*.09))*(1.05+.5*b),.75); vC=mix(vC,dot(vC,vec3(.3,.6,.1))*vec3(1.75,1.28,.34),(.45+.5*b)*uFall); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
const GRASS_F = HEAD + LIGHT + `in vec3 vP, vC; in float vH; out vec4 o; void main(){ o=vec4(lit(vP,Surf(vC*(.55+.75*vH),vec3(0,1,0),.8,.1,.45+.55*vH,.35,vec3(0))),1.); }`;

const GROUND_F = HEAD + LIGHT + GROUND_C + `
in vec3 vP, vN; out vec4 o;
void main(){ vec3 N=normalize(vN); vec2 p=ue(vP).xy/100.; vec3 c; float r=.95, ao=1., grass=1.; vec4 mk_=vec4(0);
  if(N.y<.35&&vP.y<-.03){                                        // the cut side of the tile: soil layers
    float x=dot(vP.xz,vec2(-N.z,N.x)),y=vP.y+.5*(fbm3(vec2(x*.12,2.))-.5)+.12*(vn(vec2(x*1.7,vP.y*3.))-.5);
    vec3 top=vec3(.10,.065,.035),mid=vec3(.23,.145,.075),clay=vec3(.33,.20,.115),deep=vec3(.20,.165,.13);
    c=mix(top,mid,smoothstep(-.35,-.6,y)); c=mix(c,clay,smoothstep(-1.7,-2.,y)); c=mix(c,deep,smoothstep(-3.9,-4.3,y));
    c*=.72+.4*fbm(vec2(x*1.3,vP.y*5.)); vec3 st=cell(vec2(x*.9,vP.y*1.6)); c=mix(c,vec3(.36,.33,.29)*(.7+.5*st.z),smoothstep(.26,.2,st.x)*step(.62,st.z));
    ao=mix(.45,1.,smoothstep(-7.,-1.,vP.y)); }
  else { vec2 uv=tileUV(vP); vec4 m=textureLod(uMask,uv,0.); float nearF=1.-smoothstep(40.,140.,length(cameraPosition-vP)),gr; c=groundCol(p,uv,m,nearF,gr); grass=gr; mk_=m;
    float wet=smoothstep(-.03,-.5,vP.y); c=mix(c,vec3(.075,.062,.035),max(wet,m.b*.5)*.8); r=mix(.95,.5,wet);
    ao=(1.-.15*m.r)*(1.-.08*m.g);
    if(uFall>.002){ c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.75,1.28,.34),.62*uFall*gr); c=litter(c,p,.12+.95*m.g,max(length(dFdx(p)),length(dFdy(p)))); } gSnow=1.05-.30*m.g; }
  vec3 res=lit(vP,Surf(c,N,r,.3,ao,0.,vec3(0)));
  if(uWet>.004&&N.y>.8&&vP.y>-.1){ float px=max(length(dFdx(p)),length(dFdy(p))); float n=fbm3(p*.13+11.)+.14*(vn(p*1.7)-.5)-.10*grass-.3*mk_.r; float th=mix(.78,.50,uWet); res=wetMirror(res,vP,smoothstep(th,th+.05,n)*uWet,uWet*.5*(1.-.85*grass),px); }
  o=vec4(res,1.); }`;

const WATER_F = "#define NOTEX\n" + HEAD + LIGHT + `
in vec3 vP, vN; out vec4 o;
float uF; float wv(vec2 p){ return vn(p*.35+uTime*vec2(.10,.07))*1.1+vn(p*1.1-uTime*vec2(.18,.12))*.45*uF+vn(p*3.1+uTime*vec2(.35,-.25))*.12*uF*uF; }
void main(){ vec2 p=vP.xz; float e=.12,d=length(cameraPosition-vP); uF=1.-smoothstep(40.,260.,d)*.85; float amp=.030; float a=wv(p);
  vec2 dr=drops(p,max(length(dFdx(p)),length(dFdy(p))))*.8; vec3 N=normalize(vec3((a-wv(p+vec2(e,0)))/e*amp-dr.x,1.,(a-wv(p+vec2(0,e)))/e*amp-dr.y)); vec3 V=normalize(cameraPosition-vP);
  float shore=texture(uMask,tileUV(vP)).b; float f=.03+.97*pow(1.-max(dot(N,V),0.),5.); f=max(f,.10);
  vec3 deep=vec3(.050,.066,.034),shal=vec3(.105,.105,.055); vec3 c=mix(shal,deep,smoothstep(.35,.95,shore));
  float al=smoothstep(.62,.72,fbm(p*.16+3.))*smoothstep(.98,.6,shore); c=mix(c,vec3(.07,.13,.03),al*.7);
  Surf s=Surf(c,vec3(0,1,0),.9,0.,1.,.0,vec3(0)); vec3 V0=V; vec3 body=lit(vP,s);
  vec4 q=uReflMat*vec4(vP+vec3(N.x,0.,N.z)*9.,1.); vec2 uv=q.xy/q.w; vec3 R=reflect(-V,N); R.y=abs(R.y);
  vec3 rf=skyCol(R); if(uReflOn>.5) rf=min(texture(uRefl,clamp(uv,.002,.998)).rgb,vec3(6.)); rf*=mix(vec3(.98,1.,.84),vec3(1),uNight);
  vec3 g=uSunCol*ggx(N,V,uSunDir,.09,.04)*sunShadow(vP,vec3(0,1,0));
  Surf w=Surf(vec3(0),N,.16,1.,1.,0.,vec3(0)); c=mix(body,rf,f*(1.-al*.7))+g+lampLight(vP,N,V,w)*1.5;
  if(uSnow>.002){       // ice from the banks inwards, blown snow on it, cracks
    float n=fbm(p*.11+5.), k=smoothstep(.30,.62,uSnow*1.15-.35*(shore-.5)-.3*(n-.5)); vec3 q=cell(p*.13+n*1.5); float crack=smoothstep(.030+length(fwidth(p))*.13,.0,q.y-q.x)*step(.35,q.z), blown=smoothstep(.44,.62,fbm(p*vec2(.07,.16)+2.)+.10*(vn(p*1.7)-.5));
    vec3 ice=mix(mix(vec3(.135,.215,.250),vec3(.26,.37,.42),n),vec3(.62,.72,.78),crack*.45); ice=mix(ice,SNOW,blown); gSnow=0.; vec3 l=lit(vP,Surf(ice,vec3(0,1,0),.9,.0,1.,0.,vec3(0))); vec3 R0=reflect(-V,vec3(0,1,0)), m0=skyCol(R0); if(uReflOn>.5){ vec4 q0=uReflMat*vec4(vP,1.); m0=min(textureLod(uRefl,clamp(q0.xy/q0.w,.002,.998),2.2).rgb,vec3(6.)); }
    l=mix(l,m0,(1.-blown)*(.07+.80*pow(1.-max(V.y,0.),4.))); c=mix(c,l,k); }
  o=vec4(c,1.); }`;

// tablets -------------------------------------------------------------------------------------------------------------
// plain walls and frames (most of the picture at a distance): the same dirt, one short program
const PLAIN_V = '#define VERT\n' + HEAD + PALE + `
in vec3 position; in vec4 aN; in vec3 iPos; in vec4 iQuat; in vec3 iScale; in vec3 iPaint; in vec3 iTrim; in vec2 iMisc;
out vec3 vP, vN; flat out vec3 vC, vD;
void main(){ vec3 p=qrot(iQuat,position*iScale)+iPos; vP=p; vN=normalize(qrot(iQuat,aN.xyz/127./iScale)); int k=int(aN.w+.5); float d=clamp(iMisc.x*1.5,0.,1.);
  vC=k==0?pale(iPaint):k==1?pale(iTrim):k==2?vec3(.10,.17,.13):k==8?vec3(.42,.40,.37):k==12?vec3(.025,.025,.028):k==15?tank(pale(iPaint),iMisc.x):vec3(.72,.73,.72); vD=k==0?vec3(d*.90,d*.72,0.):k==1?vec3(d*.6,d*.6,0.):vec3(d,d,k==8?1.:0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const PLAIN_F = HEAD + LIGHT + `
in vec3 vP, vN; flat in vec3 vC, vD; out vec4 o;
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec2 p=vec2(abs(N.x)>abs(N.z)?vP.z-uOrigin.y:vP.x+uOrigin.x,vP.y); float px=max(length(dFdx(p)),length(dFdy(p)));
  float blot=fbm(p*.7+5.3), d=clamp(fbm(vec2(p.x*4.,p.y*.35))*1.9-.92+blot*.6,0.,1.)*mix(vD.x,vD.y,clamp(px/.06,0.,1.)); vec3 c=vC*(px<.03?.92+.16*vn(p*30.):1.);
  if(vD.z>.5) c=mix(c,c*.6,clamp(blot*2.-.6,0.,1.)); c*=mix(vec3(1),vec3(.42,.43,.38),d); float ao=1.;
  if(vP.y<1.){ ao=mix(.80,1.,smoothstep(0.,.7,vP.y)); c*=mix(vec3(.80,.76,.70),vec3(1),smoothstep(0.,.9,vP.y+.35*fbm3(p*3.))); }
  o=vec4(litMatte(vP,N,c,ao),1.); }`;
// houses in the mirror: colours and lit windows by the corner, the sun by the point
const FAR_V = '#define VERT\n#define VLIT\n' + HEAD + LIGHT + WINDOW + PALE + `
in vec3 position; in vec4 aN; in vec3 iPos; in vec4 iQuat; in vec3 iScale; in vec3 iPaint; in vec3 iTrim; in vec2 iMisc; flat out vec3 vC; out vec3 vL;
void main(){ vec3 p=qrot(iQuat,position*iScale)+iPos, N=normalize(qrot(iQuat,aN.xyz/127./iScale)); int k=int(aN.w+.5); vec3 CD=pale(iPaint), OP=ue(iPos); vec3 e=vec3(0);
  vC=k==0?CD:k==1?pale(iTrim):k==3?vec3(.02):k==9||k==7?vec3(.25,.14,.09):vec3(.25); vC=mix(vC,SNOW,uSnow*smoothstep(.5,.8,N.y)); vec3 ad; float h; vL=lightOnly(p,N,1.,0.,ad,h);
  if(k==3){ if(uLampOn>.001){ float bh=h1(vec2(CD.r*913.+iMisc.x*371.,CD.g*537.+CD.b*77.)), wh=h1(floor(OP.xy*.37)+floor(OP.z*.29)*vec2(.13,.71)+bh*17.); if(wh<uLit*(bh<.12?0.:.4+1.3*bh)) e=roomLight(h1(vec2(wh*91.,bh*53.)),.5*fract(bh*7.13)+.5*h1(floor(OP.xy/4000.)+.53),h1(vec2(wh*37.+3.1,bh*11.)))*vec3(.62,.58,.52)*uWinGlow*uLampOn; }
    vC=vec3(1); vL=vL*.02+e+mix(uHorizon,uZenith,.5)*.05; }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FAR_F = HEAD + `flat in vec3 vC; in vec3 vL; out vec4 o; void main(){ o=vec4(vC*vL,1.); }`;

export const TREE_V = HEAD + `
in vec3 position; in vec4 aN; in vec2 uv; in vec4 aA; in vec4 iA; in vec4 iB;    // iA: place, turn; iB: scale xz, y, random, cassia
out vec3 vP, vN; out vec3 vU; out vec4 vA; flat out vec2 vS; out mediump float vUp; uniform float uWind, uGrow;      // uGrow: trees of a season grow and go (season.js)
// iB.w: cassia + 2 * leaving + 4 * when the change of the level began (1/32 s, 0 = no change), see Levels in main.js: the leaves of the new level come one by one, then the old ones go; aA.z .8: a piece that goes as a whole, its aA.y differs from corner to corner
float gone(int w){ if(w<4) return 0.; float t=(uTime-float(w>>2)/32.)/.9, q=aA.z>.9?fract(aA.y*7.31+.37)*.8:.4, k=(w&2)==0?smoothstep(q*.75,q*.75+.12,t):1.-smoothstep(.22+q*.8,.36+q*.8,t); return aA.z>.5?1.-k:(w&2)==0?step(t,.3):step(.3,t); }
void main(){ int w=int(iB.w+.5); float off=gone(w), lay=aN.w, gr=uGrow<.999?smoothstep(iB.z*.3,iB.z*.3+.7,uGrow):1.; int L=int(aN.w+.5);
  // a leaf that has fallen: on half of the cards there is a bare twig now, the others are gone
  if(uBare>.001&&aA.z>.9&&aA.w<=0.&&L>3&&L<16){ float q=fract(aA.y*13.71+iB.z*3.1+.11)*(L==11||L==14||L==15?.35:.98); if(q<uBare&&L==15) lay=3.; else if(q<uBare){ if(fract(aA.y*29.3+iB.z*7.7)>.48) off=1.; lay=17.; } } if(L==15&&aA.z<.9&&uBare>.5) lay=3.;
  if(off>.99||gr<.01){ gl_Position=vec4(0.,0.,-9.,1.); return; } float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vec3 p=position*iB.xyx*gr; float hgt=p.y;
  p=R*p; float ph=iB.z*40.+iA.x*.07+iA.z*.05; float bend=hgt*hgt*.00042*uWind;
  p.xz+=vec2(sin(uTime*.9+ph)+.5*sin(uTime*2.1+ph*1.7),cos(uTime*.7+ph*1.3))*bend;
  if(aA.w>0.){ float f=uTime*1.15+aA.y*40.+ph; p+=vec3(sin(f),.8*sin(f*1.31+1.),cos(f*.87))*aA.w*aA.w*.17*uWind*iB.x; }       // a palm: the whole frond moves
  else if(aA.z>.5){ float f=uTime*(2.2+aA.y*2.)+aA.y*50.; p+=vec3(sin(f),sin(f*1.3)*.7,cos(f*.9))*.035*uWind*iB.x; }
  p+=iA.xyz; vP=p; vN=normalize(R*(aN.xyz/127.)); vU=vec3(uv,lay); vA=aA; vS=vec2(iB.z,float(w&1)); vUp=aN.y/127.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
// the small mip levels lose thin leaves: raise the alpha with the level; a soft edge goes to the MSAA samples
const LEAF_A = `float leafAlpha(float a, vec2 uv, bool palm){ vec2 d=fwidth(uv)*512.; float m=max(log2(max(d.x,d.y)),0.); float s=clamp((a*(1.+m*.22)-.45)/max(fwidth(a),.06)+.5,0.,1.); return palm?mix(s,clamp(a*1.9,0.,1.),clamp(m-1.,0.,1.)):s; }`;
export const TREE_F = HEAD + LIGHT + LEAF_A + `
uniform sampler2DArray uTex; in vec3 vP, vN, vU; in vec4 vA; flat in vec2 vS; in mediump float vUp; out vec4 o;
// the colour of a leaf in autumn: every tree has its own, every leaf differs a little; some trees turn late
vec3 turned(vec3 c, float l, float leaf, float tree){ float h=clamp(fract(tree*9.7+.13)*1.1-.05+(leaf-.5)*.42,0.,1.), late=step(.86,fract(tree*17.3+.4)); vec3 q=mix(vec3(6.6,4.35,.45),vec3(6.4,2.35,.22),smoothstep(.30,.62,h)); q=mix(q,vec3(4.3,.72,.26),smoothstep(.70,.92,h)); q=min(l*q,vec3(.86,.62,.30)); return mix(c,q,smoothstep(leaf*.45,leaf*.45+.55,uFall)*mix(1.,step(leaf,.45)*.8,late)); }
void main(){ vec4 t=texture(uTex,vec3(vU.xy,floor(vU.z+.5))); float al=1.; if(vA.z>.5){ al=leafAlpha(t.a,vU.xy,vU.z>.5&&vU.z<3.5||vU.z>16.5); if(al<.02) discard; } vec3 c=t.rgb; vec3 N=normalize(vN); bool leaf=vA.z>.5, twig=vU.z>16.5&&vU.z<17.5, fir=vU.z>17.5; float pl=vU.z+.5, sn=0.;
  bool palm=pl>=1.&&pl<3.;
  if(palm){ float old=(leaf?vA.z*2.04-1.04:vA.z*2.04)*mix(.30,1.,smoothstep(.1,.7,fract(vS.x*13.)))*(leaf?mix(.62,1.,vU.y):.7); if(leaf||vU.x>.5&&vU.x<.75) c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(2.65,1.52,.32),clamp(old,0.,1.)*.92)*mix(.86,1.16,fract(vA.y*7.+vS.x*3.)); }     // palms: colours come from the picture, old fronds turn orange
  else if(twig) c*=.75+.55*vA.y;
  else if(fir){ c*=(vA.z<.9?.80:.85+.5*vA.y)*mix(vec3(.92,1.,1.12),vec3(1.10,1.02,.82),fract(vS.x*7.)); c=mix(c,vec3(.235,.275,.285),.42*uSnow); }
  else if(leaf){ float k=vA.y; int L=int(vU.z+.5); c*=.72+.5*k; c=mix(c,c*vec3(1.3,1.05,.62),step(.9,k)*.6); c*=mix(vec3(.84,1.,.92),vec3(1.12,1.,.86),vS.x);
    if(vS.y>.5&&k>.89) c=min(dot(t.rgb,vec3(.3,.6,.1))*vec3(6.4,4.1,.3),vec3(.8));   // cassia: hanging yellow flowers
    float l=dot(c,vec3(.3,.6,.1)); if(c.g>=max(c.r,c.b)) c=mix(c,l*vec3(1.02,1.12,.30),.74)*1.42;
    if(uFall>.002&&pl<16.){ if(vA.z<.9||pl>=3.&&pl<4.) c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.75,1.10,.32),uFall*(1.-.75*uBare)*(vA.z<.9?.55:.25+.55*step(.5,fract(k*5.+vS.x*3.)))); else if(!(pl>=11.&&pl<12.||pl>=14.)) c=turned(c,l,k,vS.x); } }
  else c*=1.1;
  if(uSnow>.002&&!palm){ float h=fract(vA.y*41.3+vS.x*5.); sn=fir&&leaf&&vA.z>.9?smoothstep(.16,.66,vUp*.62-abs(vU.x-.5)*.62+(t.g-.07)*2.0+.50*h-.06)*(gl_FrontFacing?1.:.22):fir&&leaf?.72*smoothstep(-.25,.75,sin(vU.y*64.+sin(vU.x*11.+vS.x*40.)*1.6)+(t.g-.07)*7.):smoothstep(twig?-.35:.18,twig?.95:.86,vUp+.42*(h-.5))*(twig?.72:leaf?.90:.95); c=mix(c,SNOW*mix(.86,1.,vA.x),clamp(sn*uSnow,0.,1.)); }
  gSnow=0.; o=vec4(lit(vP,Surf(c,N,leaf&&!twig?.55:.9,(palm?.15:leaf?.35:.2)*(1.-.8*sn*uSnow),vA.x,twig?.12:fir?.45:leaf?1.:0.,vec3(0))),al); }`;

// leaves lit by the corner of each card
const LEAF_V = '#define VERT\n#define VLIT\n' + HEAD + LIGHT + TREE_V.slice(HEAD.length).replace('out vec3 vP, vN; out vec3 vU;', 'out mediump vec3 vM, vG; out vec3 vU;').replace('vP=p; vN=normalize(R*(aN.xyz/127.));', 'vec3 ad; float k; vM=lightOnly(p,normalize(R*(aN.xyz/127.)),aA.x,step(.5,aA.z)*(lay>17.5?.45:lay>16.5?.12:1.),ad,k); vM*=k; vG=ad;');
const LEAF_F = HEAD + LEAF_A + TREE_F.slice(TREE_F.indexOf('uniform sampler2DArray uTex;')).replace('in vec3 vP, vN, vU;', 'in mediump vec3 vM, vG; in vec3 vU;').replace('vec3 N=normalize(vN); ', '').replace('gSnow=0.; ', '').replace(/o=vec4\(lit\(.*\),al\); }/, 'o=vec4(c*vM+vG,al); }');

const PROP_V = HEAD + `
in vec3 position; in vec4 aN; in vec4 iA; in vec3 iS; in vec4 iC; in float iId; out vec3 vP, vN; out vec4 vC; flat out int vK; flat out float vI;
void main(){ float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vec3 p=R*(position*iS)+iA.xyz; vP=p; vN=normalize(R*(aN.xyz/127.));
  vC=iC; vK=int(aN.w+.5); vI=iId; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const LAMP_F = HEAD + LIGHT + `in vec3 vP, vN; in vec4 vC; flat in int vK; flat in float vI; out vec4 o;
void main(){ bool head=vK==1; vec3 c=head?vec3(.75,.74,.7):vec3(.20,.21,.21); o=vec4(lit(vP,Surf(c,normalize(vN),.5,.5,1.,0.,head?vC.rgb*uLampOn*14.:vec3(0))),1.); }`;
const SIGNAL_F = HEAD + LIGHT + `uniform float uPhase[32]; in vec3 vP, vN; in vec4 vC; flat in int vK; flat in float vI; out vec4 o;
const vec3 B[9]=vec3[9](vec3(.75),vec3(.05,.20,.55),vec3(.02),vec3(.8,.55,.03),vec3(.35,.34,.32),vec3(.25,.02,.02),vec3(.25,.13,.01),vec3(.01,.18,.06),vec3(.02));
void main(){ vec3 c=B[vK]; vec3 e=vec3(0); float ph=uPhase[int(vI+.5)]; float g=mix(2.6,5.,uNight);
  if(vK==5&&ph<.5) e=vec3(1.,.05,.03)*g; if(vK==6&&ph>.5&&ph<1.5) e=vec3(1.,.5,.03)*g; if(vK==7&&ph>1.5) e=vec3(.05,1.,.35)*g; if(vK==8) e=(ph>1.5?vec3(.05,1.,.35):vec3(1.,.08,.04))*step(.3,fract(vP.y*9.))*g*.35;
  o=vec4(lit(vP,Surf(c,normalize(vN),.5,.5,1.,0.,e)),1.); }`;

const CAR_V = HEAD + `
in vec3 position; in vec4 aN; in vec2 uv; in vec4 iA; in vec4 iC; out vec3 vP, vN, vU, vL; out vec4 vC;
void main(){ float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vec3 p=R*position+iA.xyz; vP=p; vN=R*(aN.xyz/127.); vU=vec3(uv,aN.w); vL=position; vC=iC;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const CAR_F = HEAD + LIGHT + `uniform sampler2DArray uTex; uniform vec4 uBox; in vec3 vP, vN, vU, vL; in vec4 vC; out vec4 o;   // uBox: x min, x max, half width, height
// what the lacquer mirrors: above, the town photographed for the glass of the towers (around.js), lifted so that the houses stand over the car; below, the road
#ifdef CITY
uniform samplerCube uEnv; uniform vec4 uEnvC;
#endif
vec3 carSees(vec3 R, float sh){ vec3 road=vec3(.075)*(uSunCol*max(uSunDir.y,0.)*(.35+.65*sh)+mix(uHorizon,uZenith,.4)*.9)+vec3(.030,.022,.012)*uLampOn, up;
#ifdef CITY
  vec3 d=vec3(R.x,max(R.y,0.)*1.05-.12*(1.-smoothstep(0.,.55,R.y)),R.z)*70.+vec3(vP.x-uEnvC.x,0.,vP.z-uEnvC.y)*.55; up=textureLod(uEnv,d,clamp(log2(length(fwidth(R))*float(textureSize(uEnv,0).x)*.64),1.,5.)).rgb;
#else
  up=skyCol(vec3(R.x,max(R.y,0.),R.z))*mix(.35,1.,smoothstep(.02,.22,R.y));
#endif
  return mix(road,up,smoothstep(-.05,.03,R.y)); }
void main(){ float fade=abs(vC.w); if(h1(floor(gl_FragCoord.xy))>fade) discard; vec4 t=texture(uTex,vec3(vU.xy,floor(vU.z+.5))); vec3 b=t.rgb; vec3 V=normalize(cameraPosition-vP), G=cross(dFdx(vP),dFdy(vP)); G=dot(G,G)>1e-20?normalize(G):V; if(dot(G,V)<0.) G=-G;
  float nn=dot(vN,vN); vec3 N=nn>1e-4?vN*inversesqrt(nn):G; if(dot(N,G)<-.05) N=G;      // some thin faces of the models have a wrong normal or none; the length is asked, because the Windows compiler drops tests for NaN
  float mx=max(b.r,max(b.g,b.b)),mn=min(b.r,min(b.g,b.b)); float paint=smoothstep(.62,.8,mn); float red=smoothstep(.12,.3,b.r-max(b.g,b.b)*1.4)*step(vL.x,uBox.x*.55); float dark=smoothstep(.09,.03,mx);
  vec3 c=mix(b,vC.rgb*b,paint); float r=mix(mix(.55,.22,paint),.08,dark*step(.55*uBox.w,vL.y)); vec3 e=vec3(0);
  bool front=vL.x>uBox.y-.42&&N.x*0.+abs(vL.z)>uBox.z*.42&&vL.y>uBox.w*.28&&vL.y<uBox.w*.62; float brake=vC.w<0.?1.:0.;
  if(front&&mx>.15) e+=vec3(1.,.93,.78)*uCarOn*5.*smoothstep(uBox.y-.42,uBox.y-.1,vL.x);
  e+=red*vec3(1.,.05,.03)*(uCarOn*1.6+brake*3.);
  float glass=(1.-smoothstep(.10,.20,mx))*step(.52*uBox.w,vL.y), coat=max(paint,glass), low=mix(.35,1.,smoothstep(.1,.6,vL.y)); vec3 R=reflect(-V,N); float F=mix(.15,.20,glass); F+=(1.-F)*pow(clamp(1.-dot(N,V),0.,1.),4.5);
  gSnow=.52*(1.-.85*glass); gSky=1.-coat; vec3 l=lit(vP,Surf(c*mix(mix(1.,.86,paint),.30,glass),N,r,1.,mix(.5,1.,smoothstep(.0,.7,vL.y)),0.,e));
  if(coat>.01){ float sh=gSun; l=l*(1.-F*coat*.7)+carSees(R,sh)*F*coat*low+uSunCol*sh*(1.-uRain)*coat*(pow(max(dot(R,uSunDir),0.),900.)*14.+pow(max(dot(R,uSunDir),0.),70.)*.45*paint); }
  o=vec4(l,1.); }`;

const TOWER_V = HEAD + `uniform vec3 uAt; in vec3 position; in vec4 aN; in vec2 uv; in vec4 aC; out vec3 vP, vN, vL; out vec2 vU; out vec4 vC;
void main(){ vL=position; vP=position+uAt; vN=aN.xyz/127.; vU=uv; vC=aC; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const TOWER_F = HEAD + LIGHT + `uniform sampler2D uAtlas; in vec3 vP, vN, vL; in vec2 vU; in vec4 vC; out vec4 o;
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c=texture(uAtlas,vU).rgb*.8; c=mix(c,dot(c,vec3(.32,.42,.26))*vec3(.94,.97,1.03),.88*(1.-smoothstep(.02,.10,c.g-max(c.r,c.b)*.95))*(1.-smoothstep(.25,.5,(c.r-c.b)/max(c.r,.01)))); float ao=mix(.85,1.,smoothstep(0.,1.,vP.y)); if(uFall>.002) c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(1.75,1.28,.34),.7*uFall*smoothstep(.02,.10,c.g-max(c.r,c.b)*.95)); vec3 e=vec3(0);
  if(vL.y>42.) e=vec3(1.,.62,.30)*uLampOn*.10*c*4.; o=vec4(lit(vP,Surf(c,N,.75,.45,ao,0.,e)),1.); }`;
const TGLASS_F = HEAD + LIGHT + WINDOW + `in vec3 vP, vN, vL; in vec2 vU; in vec4 vC; out vec4 o;
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 e=vec3(0); if(vC.r<uLit*1.15&&uLampOn>.001) e=roomLight(vC.g,.35+.5*vC.b,fract(vC.g*13.))*uWinGlow*uLampOn*.62*(.75+.25*fract(vP.y/3.));
  o=vec4(lit(vP,Surf(vec3(.03,.04,.045),N,.06,1.,1.,0.,e)),1.); }`;
const POOL_F = HEAD + LIGHT + WATER + `in vec3 vP, vN, vL; in vec2 vU; in vec4 vC; out vec4 o;
void main(){ o=vec4(pool(vL.xz,vec2(1e3),vP,vec4(1,0,0,1)),1.); }`;

// people: skinned in the vertex shader; the bone matrices of every frame of every clip lie in one texture
const MAN_V = HEAD + `
uniform highp sampler2D uBones; in vec3 position; in vec4 aN; in vec2 uv; in vec4 aJ, aW; in vec4 iA, iB; out vec3 vP, vN, vU; flat out float vR;   // iB: frame row, part to the next one, size, random
mat4x3 bone(int j,int r){ vec4 a=texelFetch(uBones,ivec2(j*3,r),0),b=texelFetch(uBones,ivec2(j*3+1,r),0),c=texelFetch(uBones,ivec2(j*3+2,r),0); return mat4x3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z,a.w,b.w,c.w); }
void main(){ int r=int(iB.x+.5); mat4x3 m=mat4x3(0.); for(int k=0;k<4;k++){ if(aW[k]<.004) continue; int j=int(aJ[k]+.5); m+=aW[k]*(bone(j,r)*(1.-iB.y)+bone(j,r+1)*iB.y); }
  vec3 p=m*vec4(position,1.)*iB.z, n=mat3(m)*(aN.xyz/127.); float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); p=R*p+iA.xyz; vP=p; vN=R*n; vU=vec3(uv,aN.w); vR=iB.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const MAN_F = HEAD + LIGHT + `uniform sampler2DArray uTex; in vec3 vP, vN, vU; flat in float vR; out vec4 o;
void main(){ vec3 c=texture(uTex,vec3(vU.xy,floor(vU.z+.5))).rgb; c=mix(c,mix(c,vec3(dot(c,vec3(.33))),.4)*vec3(.50,.50,.56),.75*uSnow*step(vU.z,99.)); gSnow=0.; o=vec4(lit(vP,Surf(c,normalize(vN),.8,.25,1.,0.,vec3(0))),1.); }`;
const UMB_V = HEAD + `in vec3 position; in vec3 normal; in vec4 iA, iB; out vec3 vP, vN, vC; uniform float uOpen;
void main(){ float o=smoothstep(iB.w*.5,iB.w*.5+.5,uOpen); vec3 q=position*vec3(o,1.,o); float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vec3 p=R*(q*iB.z+vec3(-.10,0.,.16))+iA.xyz; vP=p; vN=R*normal; float k=iB.y; vC=k<.55?vec3(.018):k<.68?vec3(.02,.05,.20):k<.8?vec3(.30,.02,.03):k<.9?vec3(.03,.16,.10):vec3(.45,.30,.05); if(length(position.xz)<.02) vC=vec3(.3); gl_Position=projectionMatrix*viewMatrix*vec4(o<.02?vec3(0.,-99.,0.):p,1.); }`;
const UMB_F = HEAD + LIGHT + `in vec3 vP, vN, vC; out vec4 o; void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; o=vec4(lit(vP,Surf(vC,N,.4,.6,1.,.25,vec3(0))),1.); }`;

// shadow pass: the same vertices, only holes matter
const DEPTH_F = HEAD + `out vec4 o; void main(){ o=vec4(1.); }`;
const DEPTH_TREE_F = HEAD + `uniform sampler2DArray uTex; in vec3 vU; out vec4 o; void main(){ if(texture(uTex,vec3(vU.xy,floor(vU.z+.5))).a<(vU.z>16.5&&vU.z<17.5?.20:.42)) discard; o=vec4(1.); }`;

const GLOW_V = HEAD + `in vec3 position; in vec4 iA; in vec4 iC; out vec2 vQ; out vec3 vC; void main(){ vec4 v=viewMatrix*vec4(iA.xyz,1.); float s=iA.w*(1.+.0018*length(v.xyz))*(1.+.8*uRain); v.xy+=position.xy*s; v.z+=.6; vQ=position.xy; vC=iC.rgb; gl_Position=projectionMatrix*v; }`;
const GLOW_F = HEAD + `in vec2 vQ; in vec3 vC; out vec4 o; void main(){ float d=length(vQ); float f=pow(max(1.-d,0.),3.)*(1.+.7*uRain); o=vec4(vC*f*uLampOn*.55,1.); }`;
const BEAM_V = HEAD + `in vec3 position; in vec4 iA; in vec4 iC; out vec2 vQ; out float vF; void main(){ float c=cos(iA.w),s=sin(iA.w); mat3 R=mat3(c,0,-s,0,1,0,s,0,c); vec3 p=R*vec3(position.x*13.+iC.x,.06,position.z*3.6)+iA.xyz; vQ=vec2(position.x,position.z); vF=iC.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BEAM_F = HEAD + `in vec2 vQ; in float vF; out vec4 o; void main(){ float x=clamp(vQ.x,0.,1.), w=.18+.75*x; float f=smoothstep(w,w*.2,abs(vQ.y))*smoothstep(0.,.12,x)*pow(1.-x,1.6); o=vec4(vec3(1.,.9,.7)*f*(.26+.10*uWet)*uCarOn*abs(vF),1.); }`;
// falling drops: thin quads in a box that follows the camera; uBoxR: middle, size
const RAIN_V = HEAD + '#define VERT\n' + LIGHT + `
in vec3 position; uniform vec4 uBoxR; uniform float uPxl; out vec2 vQ; out vec3 vC;
vec3 near(vec3 P){ vec2 uv=clamp(tileUV(P),vec2(0),vec2(.9999)); ivec2 c=ivec2(uv*uGrid.xy); vec4 id=texelFetch(uLampGrid,ivec2(c.x*2,c.y),0)*255.; vec3 s=vec3(0); for(int j=0;j<3;j++){ int i=int(id[j]+.5); if(i==255) break; vec4 A=texelFetch(uLampData,ivec2(i,0),0),B=texelFetch(uLampData,ivec2(i,1),0); vec3 L=A.xyz-P; float d2=dot(L,L); float w=clamp(1.-d2/(A.w*A.w),0.,1.); s+=B.rgb*w*w*mix(1.,smoothstep(-.05,.62,L.y/sqrt(d2)),B.w)/(d2+3.); } return s*uLampOn; }
void main(){ float i=float(gl_InstanceID); vec3 s=vec3(h1(vec2(i,1.3)),h1(vec2(i,7.1)),h1(vec2(i,3.9))); float S=uBoxR.w, z=S/30.; vec3 vel=vec3(1.4,-10.5-2.*s.x,.6)*(.7+.3*z);
  vec3 b=uBoxR.xyz-S*.5; vec3 P=b+mod(s*S+vel*uTime-b,vec3(S)); vec3 dir=normalize(vel), V=P-cameraPosition; float d=length(V); vec3 side=normalize(cross(dir,V)); float w=max(.0022*sqrt(z),d*uPxl*.5);
  P+=dir*position.y*(.34+.25*s.y)*(.6+.4*z)+side*position.x*w; vQ=position.xy; float al=min(.0035*sqrt(z)/w*1.6,1.); vec3 e=min(P-b,b+S-P); al*=smoothstep(0.,S*.12,min(min(e.x,e.z),e.y))*smoothstep(1.5,7.,d)*step(-.3,P.y); if(uRing>0.) al*=step(length(P.xz),uRing-120.); else { vec2 ed=tileUV(P); al*=step(0.,min(min(ed.x,ed.y),min(1.-ed.x,1.-ed.y))); }
  vC=((uHorizon*.30+uZenith*.22)*mix(.75,.6,uNight)+near(P)*.17+.002)*al*uRain; gl_Position=P.y<-.3?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.); }`;
const RAIN_F = HEAD + `in vec2 vQ; in vec3 vC; out vec4 o; void main(){ o=vec4(vC*(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y),1.); }`;
// little crowns where the drops hit the ground
const SPLASH_V = RAIN_V.slice(0, RAIN_V.indexOf('void main(){ float i=')) + `
void main(){ float i=float(gl_InstanceID); float t=uTime*(2.6+h1(vec2(i,2.))*1.2)+h1(vec2(i,5.))*9.; float n=floor(t), f=t-n; float R=uBoxR.w*.5; vec2 s=vec2(h1(vec2(i,n)),h1(vec2(n,i+.5)))*2.-1.; vec3 P=vec3(uBoxR.x+s.x*R,.0,uBoxR.z+s.y*R); P.y=.17*inSite(P.xz);
  vec4 m=textureLod(uMask,tileUV(P),0.); vec2 ed=tileUV(P); float ok=step(m.r,.45)*step(m.b,.5)*step(0.,min(min(ed.x,ed.y),min(1.-ed.x,1.-ed.y)))*step(h1(vec2(i,9.)),uRain); vec4 v=viewMatrix*vec4(P,1.); float sz=(.03+.05*f)*ok; v.xyz+=vec3(position.x*sz,(position.y*.5+.5)*sz*1.5,.05); vQ=vec2(position.x,position.y*.5+.5); vC=((uHorizon*.35+uZenith*.2)*mix(.8,.7,uNight)+near(P+vec3(0,.1,0))*.2)*(1.-f)*uRain*(1.-smoothstep(7.,17.,length(P-cameraPosition))); gl_Position=projectionMatrix*v; }`;
const SPLASH_F = HEAD + `in vec2 vQ; in vec3 vC; out vec4 o; void main(){ vec2 q=vec2(abs(vQ.x),vQ.y); float a=smoothstep(.16,.0,length(q-vec2(.62,.62)))+smoothstep(.13,.0,length(q-vec2(.25,.86))); a*=.7; o=vec4(vC*a,1.); }`;
const SKY_V = HEAD + `in vec3 position; out vec3 vD; uniform mat4 uInvVP; void main(){ vec4 a=uInvVP*vec4(position.xy,1.,1.); vD=a.xyz/a.w-cameraPosition; gl_Position=vec4(position.xy,.99999,1.); }`;
const SKY_F = HEAD + LIGHT + `in vec3 vD; out vec4 o; uniform vec3 uMoonDir; uniform float uDisc; uniform sampler2D uSkyPic;
// clouds: a panorama (tools/web_sky.py): how much they cover, their light with the sun low in the east, high, low in the west
vec3 clouds(vec3 c, vec3 d){ vec4 q=textureLod(uSkyPic,vec2(atan(d.z,d.x)/6.28319+uTime*.00016,pow(clamp(asin(min(d.y,1.))/1.5708,0.,1.),.6)*.998+.001),0.); if(q.r<.003) return c;
  float low=1.-smoothstep(.12,.55,uSunAt.y), l=mix(q.b,uSunAt.x>0.?q.g:q.a,low), s=max(dot(d,uSunAt),0.); vec3 h=hzn(d);
  vec3 cl=uSunCol*l*(mix(.86,.40,low)+.75*pow(s,6.)*(1.-q.r*.6)*low)+mix(mix(h,vec3(dot(h,vec3(.33))),.5*(1.-low)),uZenith,.45*low+.12)*(mix(.66,.42,low)+.34*l)+uGlow*low*l*.20+vec3(.030,.021,.020)*uLampOn*(1.-l);
  return mix(c,mix(h,cl,smoothstep(0.,.16,d.y)*.75+.25),q.r*(1.-uRain)*smoothstep(.004,.05,d.y)*mix(.94,.55,uNight)); }
void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); float s=dot(d,uSunDir); c+=uSunCol*smoothstep(.99965,.9999,s)*uDisc*(1.-uRain)*6.*smoothstep(-.02,.02,d.y);
  if(uNight*(1.-uRain)>.01&&d.y>-.05){ vec2 q=vec2(atan(d.z,d.x)*70.,d.y*90.); vec2 g=floor(q); float r=h1(g); vec2 f=fract(q)-.5-(vec2(h1(g+3.),h1(g+5.))-.5)*.7; c+=vec3(.8,.9,1.)*step(.955,r)*smoothstep(.10,.0,length(f))*uNight*(1.-uRain)*smoothstep(-.05,.3,d.y)*(.25+.5*h1(g+9.));
    float m=dot(d,uMoonDir); c+=vec3(.95,.97,1.)*uNight*(1.-uRain)*(smoothstep(.99972,.99980,m)*2.2+pow(max(m,0.),900.)*.10); }
  if(d.y>0.) c=clouds(c,d);
  if(d.y>.0&&uRain>.01){ vec2 q=d.xz/(d.y+.16)*1.3+uTime*.004; float cl=smoothstep(mix(.50,.18,uRain),mix(.82,.75,uRain),fbm(q*1.5)); c=mix(c,mix(uHorizon*1.12+uGlow*.12,uSunCol*.42+uZenith*.4,.4),cl*.55*uRain*smoothstep(.0,.25,d.y)*(1.-.75*uNight)); }
  o=vec4(c,1.); }`;

export function makeMaterials(shared, lite) {
  const mk = (v, f, u = {}, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: { ...lite && { LITE: 1 }, ...u.uEnv && { CITY: 1 } }, vertexShader: v.trim(), fragmentShader: f.trim(), uniforms: { ...shared, ...u }, ...o });
  const add = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation };
  const two = { side: T.DoubleSide };
  return {
    mk, facade: mk(FACADE_V, FACADE(0), {}, two), ...lite && { parts: [mk(PLAIN_V, PLAIN_F, {}, two), mk(FACADE_V, FACADE(2), {}, two), mk(FACADE_V, FACADE(3), {}, two), mk(FACADE_V, FACADE(4), {}, two)], facadeFar: mk(FAR_V, FAR_F, {}, two) }, body: mk(BODY_V, BODY_F, {}, two), road: mk(ROAD_V, ROAD_F), ground: u => mk(GROUND_V, GROUND_F, u, two),
    water: u => mk(GROUND_V, WATER_F, u), tree: u => mk(lite ? LEAF_V : TREE_V, lite ? LEAF_F : TREE_F, u, { ...two, alphaToCoverage: true }), grass: u => mk(GRASS_V, GRASS_F, u, two), lamp: mk(PROP_V, LAMP_F), signal: u => mk(PROP_V, SIGNAL_F, u),
    car: u => mk(CAR_V, CAR_F, u), tower: u => mk(TOWER_V, TOWER_F, u, two), tglass: u => mk(TOWER_V, TGLASS_F, u, two), pool: u => mk(TOWER_V, POOL_F, u, two),
    man: u => mk(MAN_V, MAN_F, u), umbrella: u => mk(UMB_V, UMB_F, u, two), glow: mk(GLOW_V, GLOW_F, {}, add), beam: mk(BEAM_V, BEAM_F, {}, { ...add, side: T.DoubleSide }), rain: u => mk(RAIN_V, RAIN_F, u, { ...add, side: T.DoubleSide }), splash: u => mk(SPLASH_V, SPLASH_F, u, { ...add, side: T.DoubleSide }), sky: u => mk(SKY_V, SKY_F, u, { depthWrite: false }),
    depth: { facade: mk(FACADE_V, DEPTH_F, {}, two), body: mk(BODY_V, DEPTH_F, {}, two), tree: u => mk(TREE_V, DEPTH_TREE_F, u, two), prop: mk(PROP_V, DEPTH_F), car: mk(CAR_V, DEPTH_F),
      tower: u => mk(TOWER_V, DEPTH_F, u, two), man: u => mk(MAN_V, DEPTH_F, u) },
  };
}
