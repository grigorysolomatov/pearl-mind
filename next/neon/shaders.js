// Ball Twister neon background gallery (12-15): twenty original
// fragment shaders for the colorful redesign. Not wired into the game.
// Reference ideas (crystal lattice, ball wall, rainbow wheel, layered
// point network) were described in words only; all code here is new.
// Hashes: Dave Hoskins' hash-without-sine (MIT).
//
// Coordinates: p = (2 frag - res) / min(res), y up. On a 412x860 phone
// x spans [-1, 1] and y about [-2.1, 2.1]. T = seconds (wrapped by the
// page). Each body defines vec3 img(vec2 p, float t) returning linear
// additive light on black; TAIL tone-maps it so bright spots don't clip.
// Motion mixes slow terms with incommensurate rates (sqrt2, golden
// ratio), so no picture repeats on a short loop.

// planned tile count; the page shows 'work in progress' until reached
export const TOTAL = 26;

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T;
out vec4 O;
const float TAU = 6.2831853, PI = 3.1415927;
const float PHI = 1.6180340, SQ2 = 1.4142136, SQ3 = 1.7320508;
float PX;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);}
// fully saturated smooth rainbow
vec3 hue(float h){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,
  0.,1.);return k*k*(3.-2.*k);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// kaleidoscope: n-fold rotation plus mirror; the +y axis is a mirror line
vec2 kal(vec2 p,float n){float a=atan(p.x,p.y),s=TAU/n;
  a=abs(mod(a+.5*s,s)-.5*s);return length(p)*vec2(sin(a),cos(a));}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;
  float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);
  return length(pa-ba*h);}
// hexagonal lattice: offset to the nearest centre (origin is a centre)
vec2 hx(vec2 q){vec2 s=vec2(1.,SQ3);vec2 a=mod(q,s)-.5*s,
  b=mod(q-.5*s,s)-.5*s;return dot(a,a)<dot(b,b)?a:b;}
// flat glowing disc: d = distance to centre, r = radius, px = pixel size
float orb(float d,float r,float px){float e=d-r;
  float core=smoothstep(px,-px,e);
  return core*(.7+.6*smoothstep(r,0.,d))
    +.5*exp(-max(e,0.)*4./max(r,1e-4));}
// shaded sphere seen from the front, light from the top left
vec3 ball(vec2 q,float r,vec3 col,float px){float d=length(q),e=d-r;
  vec3 c=col*.4*exp(-max(e,0.)*5./max(r,1e-4));
  if(e<px){vec2 u=q/r;float z=sqrt(max(0.,1.-dot(u,u)));vec3 n=vec3(u,z);
    vec3 L=normalize(vec3(-.45,.6,.65));float df=max(dot(n,L),0.);
    float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),24.);
    vec3 s=col*(.12+.9*df)+sp*.9+col*pow(1.-z,2.)*1.3;
    c=mix(c,s,smoothstep(px,-px,e));}
  return c;}
vec3 img(vec2 p,float t);
`;

export const TAIL = `
void main(){PX=2./min(R.x,R.y);
  vec2 zq9=(2.*gl_FragCoord.xy-R)/min(R.x,R.y);
  vec3 zc9=max(img(zq9,T),0.);
  float zm9=max(zc9.r,max(zc9.g,zc9.b));
  zc9+=max(zm9-1.,0.)*.35;
  zc9=1.-exp(-zc9*1.15);
  O=vec4(zc9,1.);}
`;

export const VARIANTS = [
{ name: 'Crystal Lattice',
  desc: 'Corkscrew flight through an endless 3D grid of random-size spheres, lit by one roaming rainbow light with a halo, in a six-fold kaleidoscope.',
  glsl: `
float cl_rad(vec3 id){return .07+.2*h31(id);}
vec3 img(vec2 p,float t){
  p=kal(rot(t*.05)*p,6.);
  float tw=t*.31;
  vec3 ro=vec3(.15*cos(tw),.15*sin(tw),t*.8);
  vec3 rd=normalize(vec3(rot(t*.11*PHI)*p*.75,1.));
  vec3 rq=rd+vec3(1e-5);
  vec3 lp=ro+vec3(.6*sin(t*.61),.6*cos(t*.61*SQ2),2.4+.9*sin(t*.37*PHI));
  float tt=0.;vec3 id=vec3(0.),f=vec3(0.);bool hit=false;
  for(int i=0;i<64;i++){
    vec3 q=ro+rd*tt;id=floor(q);f=q-id-.5;
    float d=length(f)-cl_rad(id);
    if(d<.002){hit=true;break;}
    vec3 tb=(sign(rq)*.5-f)/rq;
    tt+=min(d,min(min(tb.x,tb.y),tb.z)+.01);
    if(tt>13.)break;
  }
  vec3 lc=hue(t*.06);
  vec3 c=vec3(0.);
  if(hit){vec3 q=ro+rd*tt;vec3 n=normalize(f);vec3 L=lp-q;float ld=length(L);
    L/=ld;vec3 col=mix(hue(h31(id+7.)+t*.04+.04*dot(id,vec3(1.))),lc,.35);
    float df=max(dot(n,L),0.);
    float sp=pow(max(dot(reflect(-L,n),-rd),0.),30.);
    float at=3./(1.+ld*ld*.5);
    float rim=pow(1.-max(dot(n,-rd),0.),3.);
    c=(col*df*1.3+sp*.8+col*rim*.5)*at;
    c*=exp(-tt*.16);}
  vec3 lv=lp-ro;float tl=dot(lv,rd);float dl=length(lv-rd*tl);
  if(tl>0.&&(!hit||tt>tl))c+=lc*(.01/(dl*dl+.0015))+vec3(.6)*exp(-dl*60.);
  return c;}
`},
{ name: 'Ball Wall',
  desc: 'An endless wall of colored balls sliding past; some pop out toward you, spin and sink back, mirrored left and right.',
  glsl: `
vec3 img(vec2 p,float t){
  p.x=abs(p.x);
  float zm=3.2+.4*sin(t*.13*SQ2);
  vec2 q=p*zm+vec2(0.,t*.45+1.3*sin(t*.07*PHI));
  vec2 id0=floor(q);float pxq=PX*zm;
  vec3 L=normalize(vec3(-.4,.55,.75));
  float best=-1.,al=0.;vec3 bc=vec3(0.),halo=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 id=id0+vec2(x,y);float h=h21(id+3.1);
    float ph=t*(.23+.19*h)+h*40.;
    float pop=pow(max(0.,sin(ph)),8.);
    float r=.37*(1.+.5*pop);
    vec2 o=q-id-.5;float d=length(o);
    vec3 col=hue(h*.35+id.y*.045+t*.05);
    float a=smoothstep(r+pxq,r-pxq,d);
    if(a>0.&&pop>best){best=pop;al=a;
      vec2 u=o/r;float z=sqrt(max(0.,1.-dot(u,u)));vec3 n=vec3(u,z);
      float ang=ph*5.;
      float cx=n.x*cos(ang)-n.z*sin(ang);
      float band=smoothstep(.2,.1,abs(cx))+smoothstep(.12,.05,abs(n.y));
      float df=max(dot(n,L),0.);
      float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),28.);
      bc=col*(.2+.8*df)*(.4+.9*pop)+col*pow(1.-z,2.)*1.2
        +band*pop*mix(col,vec3(1.),.4)*1.3+sp*.8;}
    halo+=col*exp(-max(d-r,0.)*9.)*(.06+.6*pop);
  }
  return mix(halo,bc,al);}
`},
{ name: 'Rainbow Wheel',
  desc: '128 glowing spokes with a ball at each tip; the lengths ride travelling waves, colors drift with radius and angle (four-fold).',
  glsl: `
vec3 img(vec2 p,float t){
  p*=1.05;float r=length(p),a=atan(p.x,p.y);
  const float N=128.;float s=TAU/N;float i0=floor(a/s+.5);
  vec3 c=vec3(0.);
  for(int k=-2;k<=2;k++){float aa=(i0+float(k))*s;vec2 dir=vec2(sin(aa),cos(aa));
    float L=.6+.2*sin(8.*aa+t*1.3)+.1*sin(12.*aa-t*1.3*PHI)
      +.07*sin(4.*aa+t*.9*SQ2);
    vec2 e=dir*L;
    float dl=seg(p,dir*.12,e);
    vec3 col=hue(L*.9+aa*4./TAU+t*.05);
    c+=col*(smoothstep(1.6*PX,0.,dl)*.3+exp(-dl*90.)*.08)*smoothstep(.1,.4,r);
    c+=col*orb(length(p-e),.021,PX);
  }
  c+=hue(t*.05+.5)*orb(r,.07+.01*sin(t*2.),PX)*.7;
  return c;}
`},
{ name: 'Universe Within',
  desc: 'Layered nets of jittering glowing points joined by fading lines, zooming in forever, six-fold kaleidoscope, each layer its own hue.',
  glsl: `
vec2 uw_p(vec2 id,float t){vec2 h=h22(id);
  return id+.5+.4*vec2(sin(t*(.4+h.x*.8)+h.y*TAU),
    cos(t*(.4+h.y*.8)*PHI*.7+h.x*TAU));}
float uw_ln(vec2 q,vec2 a,vec2 b){float l=length(a-b);
  return smoothstep(.035,.0,seg(q,a,b))*smoothstep(1.35,.75,l);}
vec2 uw_layer(vec2 q,float t){
  vec2 id=floor(q);vec2 P[9];int k=0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){P[k]=uw_p(id+vec2(x,y),t);k++;}
  float v=0.,s=0.;
  for(int i=0;i<9;i++){v+=uw_ln(q,P[4],P[i]);
    float d=length(q-P[i]);
    float tw=.5+.5*sin(t*2.3+h21(floor(P[i]*7.))*TAU);
    s+=(smoothstep(.09,.05,d)*.9+.4*exp(-d*10.))*(.4+.9*tw*tw);}
  v+=uw_ln(q,P[1],P[3])+uw_ln(q,P[1],P[5])+uw_ln(q,P[7],P[3])
    +uw_ln(q,P[7],P[5]);
  return vec2(v,s);}
vec3 img(vec2 p,float t){
  p=kal(rot(t*.04)*p,6.);
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++){float fi=float(i);
    float z=fract(fi*.25+t*.05);float sc=mix(8.,1.1,z);
    float fade=smoothstep(0.,.4,z)*smoothstep(1.,.85,z);
    vec2 l=uw_layer(p*sc+fi*23.7,t);
    c+=(l.x*.45+l.y)*hue(fi*.27+t*.03+z*.35)*fade;}
  return c;}
`},
{ name: 'Hex Sphere Field',
  desc: 'A honeycomb of shaded spheres drifting through a six-fold kaleidoscope while waves of growth roll across it.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(p,6.);
  float zm=4.5+.8*sin(t*.11*SQ2);
  vec2 q=p*zm+vec2(1.7*sin(t*.13),t*.42);
  vec2 g=hx(q);vec2 id=q-g;
  float w=.5+.5*sin(length(id)*.9-t*1.7+.8*sin(id.x*.5+t*.9*PHI));
  float r=.1+.28*w;
  vec3 col=hue(length(id)*.05+t*.05+.25*w);
  return ball(g,r,col,PX*zm)*(.5+.9*w);}
`},
{ name: 'Mirror Orbs',
  desc: 'Ten glowing orbs wander freely inside an eight-fold mirror kaleidoscope; where they touch a mirror they melt into their twins.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(rot(t*.06)*p,8.);
  vec3 c=vec3(0.);
  for(int i=0;i<10;i++){float fi=float(i);
    float rr=.1+1.6*(.5+.5*sin(t*(.29+.05*fi)+fi*1.7));
    float an=(.5+.5*sin(t*(.23+.04*fi)*SQ2+fi*2.9))*PI/8.;
    vec2 cp=rr*vec2(sin(an),cos(an));
    float rb=(.045+.035*sin(t*.7*PHI+fi))*(.7+.4*rr);
    c+=hue(fi/10.+t*.05)*orb(length(p-cp),rb,PX);}
  return c;}
`},
{ name: 'Mirrored Sunflower',
  desc: 'A sunflower spiral of 300 balls whose divergence angle drifts around the golden angle, so the spiral arms keep re-forming; mirrored.',
  glsl: `
vec3 img(vec2 p,float t){
  p.x=abs(p.x);
  p=rot(t*.12)*p;
  float r=length(p);const float C=.09;
  float alpha=TAU*(1.-1./PHI)+.004*sin(t*.09*SQ2)+.002*sin(t*.23);
  float u=r/C;float n0=u>1.3?floor((u-1.3)*(u-1.3)):0.;
  vec3 c=vec3(0.);
  for(int i=0;i<92;i++){float n=n0+float(i);if(n>=300.)break;
    float rn=C*sqrt(n+.5);if(rn>r+C*1.3)break;
    float th=n*alpha;vec2 cp=rn*vec2(cos(th),sin(th));
    float d=length(p-cp);if(d>C*1.5)continue;
    float w=.5+.5*sin(n*.09-t*2.1);
    c+=hue(n*.0035+t*.06+.2*w)*orb(d,C*(.22+.22*w),PX)*(.5+.8*w);}
  return c;}
`},
{ name: 'Metaball Plasma',
  desc: 'Six merging metaballs in a six-fold kaleidoscope, drawn as neon contour bands that flow outward.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(rot(t*.05)*p,6.);
  float f=0.;
  for(int i=0;i<6;i++){float fi=float(i);
    vec2 cp=vec2(.55*sin(t*(.31+.07*fi)+fi*2.),
      .2+1.*sin(t*(.27+.05*fi)*PHI+fi*1.3));
    vec2 v=p-cp;f+=.035/(dot(v,v)+.002);}
  float lf=log(f);
  vec3 col=hue(.25*lf-t*.07+length(p)*.2);
  float rim=exp(-abs(f-1.)*5.);
  float bands=pow(.5+.5*cos(lf*TAU*1.2-t*1.9),6.)*smoothstep(.12,.8,f);
  float inside=smoothstep(.9,1.3,f);
  return col*(rim*1.3+bands*.7)
    +hue(.25*lf+.5-t*.07)*inside*.12*min(f,4.);}
`},
{ name: 'Steiner Chain',
  desc: 'Rings of tangent spheres rolling inside each other (a Steiner chain) while a Mobius map slides the inner ring; nested three deep, mirrored.',
  glsl: `
vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec2 cdv(vec2 a,vec2 b){return cm(a,vec2(b.x,-b.y))/dot(b,b);}
vec3 img(vec2 p,float t){
  p.x=abs(p.x);
  vec2 z=p*1.08;float rz=length(z);
  vec3 c=hue(t*.04+.5)*(exp(-abs(rz-1.)/(PX*2.))*.6+exp(-abs(rz-1.)*12.)*.15);
  if(rz>1.)return c;
  vec2 A=vec2(0.,.48*sin(t*.21*SQ2)+.12*sin(t*.33));
  vec2 den=vec2(1.,0.)-cm(vec2(A.x,-A.y),z);
  vec2 w=cdv(z-A,den);
  float J=(1.-dot(A,A))/dot(den,den);
  const float n=9.;float s=sin(PI/n);float ai=(1.-s)/(1.+s);
  float m=(1.+ai)*.5,rho=(1.-ai)*.5;
  float sc=1.;
  for(int l=0;l<4;l++){float fl=float(l);
    float ph=(mod(fl,2.)<.5?1.:-1.)*t*(.25+.09*fl);
    float a=atan(w.x,w.y)-ph;float k=floor(a/(TAU/n)+.5);float ca=k*TAU/n+ph;
    vec2 cc=m*vec2(sin(ca),cos(ca));
    vec3 col=hue(fl*.21+t*.05+.1*sin(t*.3));
    c+=ball((w-cc)*sc/J,rho*sc/J,col,PX);
    if(length(w)>ai)break;
    w/=ai;sc*=ai;}
  return c;}
`},
{ name: 'Bead Truchet',
  desc: 'Random quarter-arc tracks with beads gliding along them, four-way mirrored; rainbow waves run out from the centre.',
  glsl: `
vec3 img(vec2 p,float t){
  p=abs(p);
  float zm=3.4+.3*sin(t*.1*PHI);
  vec2 q=p*zm;
  vec2 id=floor(q);vec2 f=fract(q)-.5;float h=h21(id+11.);
  float fl=h>.5?1.:-1.;f.x*=fl;
  float chk=mod(id.x+id.y,2.)*2.-1.;
  vec2 v1=f-vec2(.5),v2=f+vec2(.5);
  float d1=abs(length(v1)-.5),d2=abs(length(v2)-.5);
  vec2 v=d1<d2?v1:v2;float sg=d1<d2?1.:-1.;
  float a=atan(v.y,v.x);float q0=floor(a/(PI*.5))*(PI*.5);
  float u=(a-q0)/(PI*.5)*4.;
  float sp=t*1.1*chk*fl*sg;
  vec3 col=hue(length(id)*.07-t*.12+.1*sin(t*.4*SQ2));
  vec3 c=col*.14*exp(-min(d1,d2)/zm/PX*.5);
  float k0=floor(u-sp);
  for(int k=-1;k<=1;k++){float kb=k0+float(k)+.5+sp;
    float ab=q0+kb/4.*(PI*.5);
    vec2 bc=.5*vec2(cos(ab),sin(ab));
    float d=length(v-bc)/zm;
    c+=col*orb(d,(.021+.006*sin(t*1.7+length(id)))*(3.4/zm),PX);}
  return c;}
`},
{ name: 'Ripple Grid',
  desc: 'A square grid of shaded balls that swell, brighten and shift color as ripples from three wandering sources cross it.',
  glsl: `
vec3 img(vec2 p,float t){
  float zm=4.6;vec2 q=p*zm;vec2 id=floor(q)+.5;vec2 g=fract(q)-.5;
  vec2 cp=id/zm;
  vec2 s2=vec2(.55+.25*sin(t*.17*SQ2),.9*sin(t*.13*PHI));
  vec2 s3=vec2(-s2.x,s2.y);
  float h=sin(length(cp)*5.5-t*2.2)
    +.6*sin(length(cp-s2)*6.5-t*1.9*PHI)
    +.6*sin(length(cp-s3)*6.5-t*1.9*PHI);
  h/=2.2;float w=.5+.5*h;
  vec3 col=hue(.3*h+length(cp)*.15+t*.05);
  return ball(g,.07+.36*w*w,col,PX*zm)*(.15+1.4*w);}
`},
{ name: 'Sphereflake',
  desc: 'A raymarched fractal of spheres on spheres, seen down its three-fold axis; each generation twists, neon rims change color by depth.',
  glsl: `
float sf_de(vec3 p,float sp,out float lv){float s=1.,d=1e9;lv=0.;
  for(int i=0;i<4;i++){float di=(length(p)-1.)/s;if(di<d){d=di;lv=float(i);}
    p=abs(p);if(p.x<p.y)p.xy=p.yx;if(p.x<p.z)p.xz=p.zx;
    p.x-=1.55;p*=2.3;s*=2.3;
    p.yz=rot(sp*(1.+.3*float(i)))*p.yz;}
  float di=(length(p)-1.)/s;if(di<d){d=di;lv=4.;}
  return d;}
vec3 img(vec2 p,float t){
  p=rot(t*.1)*p;
  vec3 A=normalize(vec3(1.));vec3 rt=normalize(cross(vec3(0.,1.,0.),A));
  vec3 u2=cross(A,rt);
  float dist=3.3+.5*sin(t*.17*PHI);
  vec3 ro=A*dist;vec3 rd=normalize(-A*1.7+p.x*rt+p.y*u2);
  float sp=t*.4+.6*sin(t*.23*SQ2);
  float tt=0.,lv=0.,d=1.,gl=0.;
  for(int i=0;i<60;i++){d=sf_de(ro+rd*tt,sp,lv);gl+=exp(-d*8.);
    if(d<.0015*tt)break;tt+=d*.85;if(tt>12.)break;}
  vec3 c=hue(t*.05+.6)*gl*.012;
  if(d<.02){vec3 q=ro+rd*tt;float dm;vec2 e=vec2(.002,-.002);
    vec3 n=normalize(e.xyy*sf_de(q+e.xyy,sp,dm)+e.yyx*sf_de(q+e.yyx,sp,dm)
      +e.yxy*sf_de(q+e.yxy,sp,dm)+e.xxx*sf_de(q+e.xxx,sp,dm));
    vec3 col=hue(lv*.19+t*.05);
    vec3 L=normalize(vec3(.3,.9,.4)+A*.4);
    float df=max(dot(n,L),0.);
    float fr=pow(1.-max(dot(n,-rd),0.),3.);
    float sh=pow(max(dot(reflect(-L,n),-rd),0.),24.);
    c+=col*(.08+.7*df)+hue(lv*.19+.45+t*.05)*fr*1.6+sh*.6;
    c*=exp(-max(tt-3.,0.)*.12);}
  return c;}
`},
{ name: 'Breathing Rings',
  desc: 'Concentric rings of 6, 12, 18... balls that breathe in and out in a wave and counter-rotate; six-fold symmetric.',
  glsl: `
vec3 img(vec2 p,float t){
  float r=length(p),a=atan(p.x,p.y);
  vec3 c=vec3(0.);
  for(int k=0;k<13;k++){float fk=float(k);
    float Rk=.1+fk*.155*(1.+.16*sin(t*.9-fk*.6))+.03*sin(t*.37*PHI+fk);
    if(abs(r-Rk)>.2)continue;
    float n=6.*(fk+1.);float s=TAU/n;
    float ro=(mod(fk,2.)<.5?1.:-1.)*t*(.35/(1.+fk*.3))+.3*sin(t*.21*SQ2+fk);
    float idx=floor((a-ro)/s+.5);float ca=idx*s+ro;
    vec2 cp=Rk*vec2(sin(ca),cos(ca));
    float rb=(.02+.016*fk*.3)*(1.+.45*sin(t*1.3*SQ2-fk*.7));
    c+=hue(fk*.085-t*.08)*orb(length(p-cp),min(rb,.06),PX);}
  return c;}
`},
{ name: 'Mobius Stream',
  desc: 'A lattice of balls flowing from one pole to the other along circles, as under a Mobius map: tiny at the poles, big in between.',
  glsl: `
vec2 ms_m(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec3 img(vec2 p,float t){
  float py=.95+.25*sin(t*.13*SQ2);
  vec2 P1=vec2(0.,py),P2=vec2(0.,-py);
  vec2 a=p-P1,b=p-P2;
  vec2 q=ms_m(a,vec2(b.x,-b.y))/dot(b,b);
  vec2 w=vec2(log(length(q)),atan(q.y,q.x));
  float J=2.*py/(length(a)*length(b));
  const float n=14.;float cs=TAU/n;
  vec2 cell=vec2(w.x-t*.35-.2*sin(t*.23*PHI),w.y)/cs;
  float row=floor(cell.x);
  float off=mod(row,2.)*.5;
  vec2 g=vec2(fract(cell.x)-.5,fract(cell.y+off)-.5);
  float br=.5+.5*sin(row*.7-t*1.3);
  float rb=(.22+.14*br)*cs/J;
  float d=length(g)*cs/J;
  float fade=smoothstep(.5*PX,3.*PX,rb);
  vec3 col=hue(row*.06+t*.04+.15*br);
  return col*orb(d,rb,PX)*fade*(.5+.7*br);}
`},
{ name: 'Glass Kaleidoscope',
  desc: 'Six iridescent glass marbles drift in 3D inside a six-fold mirror tube, with rainbow fresnel rims and halos.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(rot(t*.04)*p,6.);
  vec3 ro=vec3(0.,0.,-4.),rd=normalize(vec3(p,2.4));
  float tb=1e9;vec3 nb=vec3(0.),cb=vec3(0.),glc=vec3(0.);
  for(int i=0;i<6;i++){float fi=float(i);
    vec3 ce=vec3(.35*sin(t*(.37+.05*fi)+fi*2.)+.25,
      1.5+1.3*sin(t*(.29+.04*fi)*SQ2+fi*1.3),.8*sin(t*.31*PHI+fi*1.7));
    float rad=.38+.1*sin(t*.5+fi);
    vec3 oc=ro-ce;float b=dot(oc,rd),cc=dot(oc,oc)-rad*rad,hd=b*b-cc;
    vec3 col=hue(fi/6.+t*.05);
    if(hd>0.){float tt=-b-sqrt(hd);
      if(tt>0.&&tt<tb){tb=tt;nb=normalize(ro+rd*tt-ce);cb=col;}}
    float dc=sqrt(max(dot(oc,oc)-b*b,0.))-rad;
    glc+=col*exp(-max(dc,0.)*7.)*.3;}
  vec3 c=glc;
  if(tb<1e9){float fr=pow(1.-max(dot(nb,-rd),0.),2.2);
    vec3 rf=reflect(rd,nb);
    vec3 L=normalize(vec3(-.4,.7,-.6));
    float sh=pow(max(dot(rf,L),0.),30.);
    c=c*.3+cb*.12+hue(fr*.7+rf.y*.3+t*.05)*fr*1.8+sh*1.2;}
  return c;}
`},
{ name: 'Bubble Foam',
  desc: 'A foam of soap-bubble balls with iridescent rims and a glint, streaming through a six-fold kaleidoscope.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(rot(t*.03)*p,6.);
  float zm=3.+.4*sin(t*.11*SQ2);
  vec2 q=p*zm+vec2(.4*sin(t*.07*PHI),-t*.3);
  vec2 id=floor(q);float d1=9.,d2=9.;vec2 o1=vec2(0.);float h1=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 cid=id+vec2(x,y);vec2 hh=h22(cid);
    vec2 pt=cid+.5+.38*sin(t*(.5+hh)*vec2(1.,PHI)+hh.yx*TAU);
    vec2 v=q-pt;float d=dot(v,v);
    if(d<d1){d2=d1;d1=d;o1=v;h1=hh.x;}else if(d<d2)d2=d;}
  d1=sqrt(d1);d2=sqrt(d2);float e=d2-d1;
  float k=smoothstep(0.,.4,e);
  vec3 col=hue(h1+e*1.2+t*.06);
  vec3 c=col*pow(1.-k,4.)*1.4+col*.07*k;
  c+=vec3(1.)*.7*exp(-length(o1-vec2(-.14,.14))*14.)*k;
  c+=hue(h1+.5+t*.06)*.25*exp(-abs(d1-.22)*30.)*k;
  return c;}
`},
{ name: 'Rose Necklaces',
  desc: 'Three bead necklaces on rose curves (3-, 5- and 7-petal) whose petals breathe and turn against each other.',
  glsl: `
vec3 img(vec2 p,float t){
  vec3 c=vec3(0.);
  for(int s=0;s<3;s++){float fs=float(s);float k=3.+2.*fs;
    float ph=t*(.11+.04*fs)*(s==1?-SQ2:PHI)+fs;
    float amp=.35+.25*sin(t*.4*(1.+.3*fs)+fs*2.);
    float R0=.36+.3*fs;
    for(int j=0;j<48;j++){float u=TAU*float(j)/48.+t*.18*(s==1?-1.:1.);
      float r=R0*(1.+amp*cos(k*(u-ph)));
      vec2 bp=r*vec2(sin(u),cos(u));
      float w=.5+.5*cos(k*(u-ph));
      c+=hue(fs*.33+w*.3+t*.05)*orb(length(p-bp),.026+.024*w,PX)*(.5+.7*w);}}
  return c;}
`},
{ name: 'Neon Atom',
  desc: 'Twelve electron balls with bead trails circle a pulsing nucleus on six tilted orbits; six-fold symmetric, the tilt breathes.',
  glsl: `
vec3 img(vec2 p,float t){
  p=rot(t*.07)*p*.62;
  vec3 c=vec3(0.);
  float tau=1.05+.35*sin(t*.21*SQ2);float rad=.8+.08*sin(t*.31*PHI);
  float th0=t*1.3+.6*sin(t*.37*PHI);
  for(int k=0;k<6;k++){float phk=float(k)*PI/3.;
    vec2 e1=vec2(cos(phk),sin(phk)),e2=vec2(-sin(phk),cos(phk))*cos(tau);
    float ez=sin(tau);
    for(int j=0;j<10;j++){float fj=float(j);
      for(int e=0;e<2;e++){float th=th0-fj*.09+float(e)*PI;
        vec2 bp=rad*(cos(th)*e1+sin(th)*e2);float z=rad*sin(th)*ez;
        float fade=exp(-fj*.33);float rb=(.05-.003*fj)*(1.+.3*z);
        c+=hue(t*.05+fj*.03+z*.25)*orb(length(p-bp),rb,PX)*fade*(.7+.4*z);}}}
  float pu=.5+.5*sin(t*2.3);
  for(int i=0;i<7;i++){float fi=float(i);
    vec2 cp=i==0?vec2(0.):.1*(1.+.2*pu)*vec2(cos(fi*PI/3.-t*.9),sin(fi*PI/3.-t*.9));
    c+=hue(t*.05+.5+fi*.02)*orb(length(p-cp),.055+.01*pu,PX)*.8;}
  return c;}
`},
{ name: 'Torus Knot Pearls',
  desc: 'A necklace of 100 shaded pearls flowing along a (2,5) torus knot seen from above; five-fold, with depth shading.',
  glsl: `
vec3 img(vec2 p,float t){
  p=rot(t*.09)*p*.8;
  float Rm=.62,rm=.26+.05*sin(t*.23*SQ2);
  float best=-9.,al=0.;vec3 bc=vec3(0.),glo=vec3(0.);
  const float N=100.;
  for(int j=0;j<100;j++){
    float f=TAU*(float(j)+t*.8)/N;
    float rr=Rm+rm*cos(5.*f);
    vec3 bp=vec3(rr*cos(2.*f),rr*sin(2.*f),rm*sin(5.*f));
    vec2 sp=bp.xy*(1.+.45*bp.z);
    float rb=.052*(1.+.9*bp.z);
    vec2 o=p-sp;float d=length(o);
    vec3 col=hue(bp.z*1.2+cos(5.*f)*.15+t*.05);
    float a=smoothstep(rb+PX,rb-PX,d);
    if(a>0.&&bp.z>best){best=bp.z;al=a;
      vec3 s=ball(o,rb,col,PX);bc=s*(.75+bp.z*1.2);}
    glo+=col*exp(-max(d-rb,0.)*28.)*.1;}
  return mix(glo,bc,al);}
`},
{ name: 'Moire Rosette',
  desc: 'Three fine hex lattices of glowing dots in red, green and blue turn at incommensurate speeds; their overlap blooms into rosettes.',
  glsl: `
vec3 img(vec2 p,float t){
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){float fi=float(i);
    float sp=i==0?.03:i==1?-.03*SQ2*.7:.03*PHI*.5;
    float ang=t*sp+.2*sin(t*.11*(fi+1.));
    float zm=6.5*(1.+.03*fi+.02*sin(t*.17*PHI+fi));
    vec2 q=rot(ang)*p*zm;vec2 g=hx(q);float d=length(g)/zm;
    c+=hue(fi/3.+t*.03)*orb(d,.3/zm*(.8+.3*sin(t*.5+fi*2.)),PX)*.7;}
  return c;}
`},
{ name: 'Glass Globe',
  desc: 'A square grid of glowing balls seen through a big glass sphere that wraps it into a globe; ring colors drift faster with distance, so the moire keeps changing.',
  glsl: `
vec3 img(vec2 p,float t){
  const float G=.86;
  float r=length(p)/G;
  vec2 u;float inside=step(r,1.);vec3 n;
  if(r<1.){float z=sqrt(1.-r*r);u=(p/G)/(z+1.);n=vec3(p/G,z);}
  else{u=(p/G)/(1.+abs(1.-r*r));n=vec3(0.,0.,1.);}
  float N=7.+1.5*sin(t*.07*SQ2);
  u=rot(t*.06+.4*sin(t*.05*PHI))*u*N;
  vec2 id=floor(u+.5);vec2 g=u-id;
  float d=length(g);
  float ph=dot(id,id)*(t*.013+3.);
  float pxu=PX*N*2.5;
  float rb=.36;
  float core=smoothstep(rb+pxu,rb-pxu,d);
  vec2 bu=g/rb;float bz=sqrt(max(0.,1.-dot(bu,bu)));
  vec3 col=hue(d*1.6-ph+t*.05);
  vec3 c=col*core*(.35+.9*bz)+col*.35*exp(-max(d-rb,0.)*9.);
  c+=vec3(1.)*.25*exp(-d*d*60.);
  vec3 lp=normalize(vec3(.8*cos(t*.23),.8*sin(t*.23*PHI),.7));
  float sh=inside>.5?(.25+.95*max(dot(n,lp),0.)):.55;
  float rim=inside>.5?pow(1.-n.z,3.):0.;
  c*=sh;
  if(inside<.5)c=c.gbr*.55;
  c+=hue(t*.05+.3)*(rim*.5+exp(-abs(r-1.)*G/(PX*3.))*.6);
  float sp=inside>.5?pow(max(dot(reflect(-lp,n),vec3(0.,0.,1.)),0.),40.):0.;
  return c+sp*.8;}
`},
{ name: 'Ball Floor',
  desc: 'An endless floor of neon balls, one per grid cell: the top half flies high over the sea of balls, the bottom half skims them; mirrored left and right.',
  glsl: `
vec3 img(vec2 p,float t){
  bool top=p.y>0.;
  p.x=abs(p.x);
  float y=abs(p.y);
  float drift=.4*sin(t*.07*SQ2)+.3*sin(t*.11*PHI);
  vec3 ro,rd;
  vec2 q2=vec2(p.x,y-1.045);
  float pa=top?.8:.2;
  vec3 fw=vec3(0.,-sin(pa),cos(pa)),up=vec3(0.,cos(pa),sin(pa));
  rd=normalize(fw*1.6+up*q2.y+vec3(q2.x,0.,0.));
  ro=top?vec3(drift,5.5+1.*sin(t*.09),t*1.4)
        :vec3(drift,1.25+.15*sin(t*.13*PHI),t*1.4);
  rd.xz=rot(.12*sin(t*.05*PHI))*rd.xz;
  vec3 c=vec3(0.);
  if(rd.y>-1e-3)return c;
  float tp=(ro.y-.85)/-rd.y;tp=max(tp,0.);
  vec2 cp=ro.xz+rd.xz*tp;vec2 cell=floor(cp);
  vec2 st=sign(rd.xz);vec2 dl=abs(1./(rd.xz+1e-6));
  vec2 tm=(cell+max(st,0.)-ro.xz)/(rd.xz+1e-6);
  for(int i=0;i<44;i++){
    vec3 ce=vec3(cell.x+.5,.4,cell.y+.5);
    vec3 oc=ro-ce;float b=dot(oc,rd),cc=dot(oc,oc)-.16,h=b*b-cc;
    float hc=h21(cell+.3);
    if(h>0.){float tt=-b-sqrt(h);vec3 q=ro+rd*tt;vec3 n=(q-ce)/.4;
      vec3 col=hue(hc+t*.03+cell.y*.01);
      float df=.25+.75*max(n.y,0.);
      float fr=pow(1.-max(dot(n,-rd),0.),2.5);
      float sp=pow(max(dot(reflect(rd,n),vec3(0.,1.,0.)),0.),30.);
      c=(col*df*.9+mix(col,vec3(1.),.3)*fr*1.3+sp*.6)*exp(-tt*.045);
      return c;}
    float gl=sqrt(max(cc-b*b,0.))-.4;
    if(b<0.)c+=hue(hc+t*.03)*exp(-gl*14.)*.03*exp(-length(oc)*.05);
    if(tm.x<tm.y){cell.x+=st.x;tm.x+=dl.x;}else{cell.y+=st.y;tm.y+=dl.y;}
  }
  return c;}
`},
{ name: 'Fractal Fog Cells',
  desc: 'Flying through cells of glowing fog: each holds a hollow halo sphere, a tumbling kaleidoscopic fractal of tiny cubes, a bright core ball and a pulsing satellite.',
  glsl: `
float ff_box(vec3 p,float b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float ff_ifs(vec3 p,float a){float s=1.;
  for(int i=0;i<4;i++){p.xy=rot(a)*p.xy;p.yz=rot(a*.7)*p.yz;
    p=abs(p);p-=vec3(.9,.6,.4);p*=2.5;s*=2.5;}
  return ff_box(p,.9)/s;}
vec3 img(vec2 p,float t){
  p=kal(p,6.);
  vec3 ro=vec3(0.,0.,t*1.1);
  vec3 rd=normalize(vec3(rot(t*.05)*p*.6,1.));
  const float S=8.;
  float a=t*.17+.4*sin(t*.11*PHI);
  float pu=.5+.5*sin(t*1.3*SQ2);
  vec3 gS=vec3(0.),gF=vec3(0.),gC=vec3(0.),gM=vec3(0.);
  float tt=.2;
  for(int i=0;i<36;i++){vec3 q=ro+rd*tt;vec3 id=floor(q/S+.5);
    vec3 l=q-id*S;
    vec3 ce=vec3(0.);
    float dS=abs(length(l)-2.6);
    float dF=ff_ifs(l,a+h31(id)*3.);
    float dC=length(l)-.16;
    vec3 mo=vec3(1.1*cos(t*.9+id.z),1.1*sin(t*.9*PHI+id.z),0.);
    float dM=length(l-mo)-.28*(1.+.4*pu);
    float d=min(min(dS+.05,dF),min(dC,dM));
    float hcell=h31(id+.7)+t*.04;
    gS+=hue(hcell)*.006/(.02+dS*dS);
    gF+=hue(hcell+.33)*.0016/(.001+dF*dF);
    gC+=hue(hcell+.12)*.003/(.002+dC*dC);
    gM+=hue(hcell+.6)*.004*(.4+pu)/(.003+dM*dM);
    tt+=max(d*.8,.08);if(tt>30.)break;}
  vec3 c=(gS*.06+gF*.2+gC*.4+gM*.3);
  return c*.3;}
`},
{ name: 'Bubble Layers',
  desc: 'Fourteen stacked grids of glossy discs, each turned a little more than the one behind, sliding into a parallax vortex of balls; four-fold mirrored.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(p,4.);
  vec3 c=vec3(0.);
  float wob=.09+.06*sin(t*.11*SQ2)+.03*sin(t*.07*PHI);
  vec2 L=normalize(vec2(cos(t*.5),sin(t*.5*PHI)));
  for(int i=0;i<14;i++){float fi=float(i);
    float sc=(15.-fi)*.75;
    vec2 q=rot(wob*fi+t*.03)*p*sc+vec2(t*.4,t*.25*SQ2);
    vec2 id=floor(q);vec2 f=q-id-.5;float d=length(f);
    float r=.3;float a=smoothstep(r+PX*sc,r-PX*sc,d);
    if(a<=0.)continue;
    float fade=pow((fi+1.)/14.,1.6);
    vec3 col=hue(id.y*.07+fi*.04+t*.04);
    float spc=pow(clamp(4.*abs(dot(f,L))-.2,0.,1.),12.)*smoothstep(.3,.1,d);
    vec3 b=(col*(.55+.6*smoothstep(r,0.,d))+spc*.9)*fade;
    c=mix(c,b,a);}
  return c;}
`},
{ name: 'Lantern Orchard',
  desc: 'Drifting through an endless 3D lattice of small balls, lit by wandering rainbow lantern lights that turn nearby balls into glowing bulbs; mirrored.',
  glsl: `
vec3 lo_lp(int k,float t,vec3 ro){float fk=float(k);
  return ro+vec3(1.8*sin(t*(.21+.05*fk)+fk*2.1),1.3*sin(t*(.17+.04*fk)*PHI+fk),
    5.+2.5*sin(t*(.13+.03*fk)*SQ2+fk*1.7));}
vec3 img(vec2 p,float t){
  p.x=abs(p.x);
  vec3 ro=vec3(.5+.3*sin(t*.19),.5+.3*sin(t*.15*PHI),t*.9);
  vec3 rd=normalize(vec3(p*.7,1.));
  rd.xy=rot(t*.04)*rd.xy;
  vec3 LP[3];vec3 LC[3];
  for(int k=0;k<3;k++){LP[k]=lo_lp(k,t,ro);LP[k].x=ro.x+abs(LP[k].x-ro.x);
    LC[k]=hue(float(k)/3.+t*.05);}
  float tt=0.;float d=1.;
  for(int i=0;i<40;i++){vec3 q=ro+rd*tt;d=length(fract(q)-.5)-.1;
    if(d<.002)break;tt+=d;if(tt>14.)break;}
  vec3 c=vec3(0.);
  if(d<.002){vec3 q=ro+rd*tt;vec3 n=normalize(fract(q)-.5);vec3 ce=floor(q)+.5;
    for(int k=0;k<3;k++){vec3 l=LP[k]-q;float ld=length(l);l/=ld;
      float em=exp(-length(LP[k]-ce)*1.5);
      float df=.5+.5*dot(n,l);
      float sp=pow(max(dot(reflect(-l,n),-rd),0.),20.);
      c+=LC[k]*(em*2.2+(df*df+sp)*1.6/(1.+ld*ld*.35));}
    c*=mix(vec3(1.),hue(h31(ce)+t*.03),.55)*1.4;c*=exp(-tt*.15);}
  for(int k=0;k<3;k++){vec3 lv=LP[k]-ro;float tl=dot(lv,rd);
    if(tl>0.&&(d>=.002||tl<tt)){float dl=length(lv-rd*tl);
      c+=LC[k]*.004/(dl*dl+.003)*exp(-tl*.08);}}
  return c/(1.+c*.25);}
`},
{ name: 'Orb Field',
  desc: 'Soft glowing orbs squashed into discs, packed in an endless 3D field that streams past at an angle; four-fold mirrored, colors sweep across columns.',
  glsl: `
vec3 img(vec2 p,float t){
  p=kal(rot(t*.03)*p,4.);
  vec3 ro=vec3(t*.21+.6*sin(t*.07*SQ2),.5+t*.13,t*1.2);
  vec3 rd=normalize(vec3(p*.8+vec2(.35,.25),1.));
  vec3 c=vec3(0.);float tt=.05;
  for(int i=0;i<56;i++){vec3 q=ro+rd*tt;
    vec3 id=floor(q/vec3(1.,1.,.25));
    vec3 l=q-(id+.5)*vec3(1.,1.,.25);l.z*=4.;
    float d=max(length(l)-.06,.012);
    c+=hue(id.x*.23+id.y*.31+id.z*.02+t*.05)*(.00012/(d*d))
      *smoothstep(.4,2.,tt)/(1.+tt*tt*.3);
    tt+=max(d*.25,.02);}
  return c*.7;}
`},
];
