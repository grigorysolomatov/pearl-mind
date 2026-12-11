// Ball Twister fireworks gallery (12-11): nine original firework
// fragment shaders for the level-complete moment. Not wired into the
// game. Inspired by (not copied from) BigWings' Shadertoy "Fireworks"
// (2015, CC BY-NC-SA 3.0). Hashes: Dave Hoskins' hash-without-sine (MIT).
//
// Coordinates: p = (frag - res/2) / res.x, y up; x in [-.5, .5] on a
// 412x860 phone. T = seconds since the fireworks start (the game would
// start them ~0.4 s after the solve, as the white-ball pulse peaks).
// TIER 0..3 = bronze, silver, gold, diamond. Output: premultiplied RGBA
// over a transparent canvas.

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T; uniform int TIER; uniform float SEED;
uniform vec2 PIC[8]; uniform int PICN; uniform vec2 BC; uniform float CL;
out vec4 O;
const float TAU = 6.2831853;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec2 h21(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float tf(){return float(TIER);}
// tier scaling: bursts, particle share, size
float NB(){return TIER==0?1.:TIER==1?2.:TIER==2?3.:5.;}
float PK(){return TIER==0?.45:TIER==1?.65:TIER==2?.85:1.;}
float SZ(){return TIER==0?.9:TIER==1?.92:TIER==2?1.06:1.25;}
// medal-coloured sparks: copper, silver, gold, ice
vec3 tcol(float k){vec3 a,b;
  if(TIER==0){a=vec3(1.,.7,.42);b=vec3(1.,.95,.82);}
  else if(TIER==1){a=vec3(.70,.77,.90);b=vec3(1.);}
  else if(TIER==2){a=vec3(1.,.62,.14);b=vec3(1.,.93,.6);}
  else {a=vec3(.25,.8,1.);b=vec3(.9,1.,1.);}
  return mix(a,b,k);}
// escalating burst rhythm: each next burst comes a little sooner;
// gold and diamond end on a bigger finale
float bT(int b){float g=TIER==3?.21:.3;float f=float(b);return f*g*(1.-.07*f);}
vec2 bP(int b){if(b==0)return BC+vec2(0.,.06);
  vec2 h=h21(float(b)*7.31+SEED);
  return BC+vec2((h.x-.5)*.46,(h.y-.5)*.5+.12);}
float bR(int b){float r=.19*SZ()*(.85+.3*h11(float(b)*3.1+SEED));
  if(float(b)==NB()-1.&&TIER>=2)r*=1.35;return r;}
bool fin(int b){return float(b)==NB()-1.&&TIER>=2;}
// spark size: fewer sparks on lower tiers, so each one is bigger
float SPK(){return TIER==0?1.75:TIER==1?1.55:TIER==2?1.38:1.25;}
float pt(vec2 d,float r){r*=SPK();float q=dot(d,d)/(r*r);return exp(-q)+.04/(1.+q);}
vec2 seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;
  float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);
  return vec2(length(pa-ba*h),h);}
vec4 L(vec3 c){c=1.-exp(-c*2.);return vec4(c,max(c.r,max(c.g,c.b)));}
vec4 fw(vec2 p,float t);
void main(){vec2 p=(gl_FragCoord.xy-.5*R)/R.x;
  O = T<0. ? vec4(0) : fw(p,T);}
`;

export const VARIANTS = [
{ name: 'Peony', desc: 'Classic round shell bursts that open fast, sag with gravity and twinkle out.',
  scale: 'bursts 1/2/3/5, sparks 29/42/54/64 per burst, finale shell on gold+',
  glsl: `
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 for(int b=0;b<5;b++){ if(float(b)>=NB())break;
  float tb=t-bT(b); float Lf=1.1+.15*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=bP(b); float Rb=bR(b); float u=tb/Lf; float drop=.14*tb*tb;
  if(length(p-C+vec2(0.,drop))>Rb*1.25+.06)continue;
  c+=vec3(1.,.95,.85)*pt(p-C,.05*SZ())*exp(-tb*14.)*1.4;
  float n=floor(64.*PK()); float ex=1.-exp(-5.*tb);
  for(int i=0;i<64;i++){ if(float(i)>=n)break;
   vec3 h=h31(float(i)*1.37+float(b)*91.7+SEED*13.);
   float a=TAU*(float(i)+h.x)/n; float z=h.y*2.-1.;
   vec2 d=vec2(cos(a),sin(a))*sqrt(1.-z*z);
   vec2 q=C+d*Rb*(.9+.1*h.z)*ex-vec2(0.,drop);
   float br=pow(1.-u,1.5)*(.7+.6*h.z);
   float tw=u>.55?step(.35,fract(h.x*7.+tb*(9.+6.*h.y))):1.;
   vec3 col=mix(vec3(1.),tcol(h.z),smoothstep(0.,.18,tb));
   c+=col*pt(p-q,.0065*SZ()*(1.-.4*u))*br*tw;
  }}
 return L(c);}`},
{ name: 'Chrysanthemum', desc: 'Every spark draws a bright streak with a fading tail, like a chrysanthemum shell.',
  scale: 'bursts 1/2/3/5, streaks 22/31/41/48, longer tails on gold+',
  glsl: `
vec2 cpos(vec2 C,vec2 d,float Rb,float tt){
  return C+d*Rb*(1.-exp(-4.*tt))-vec2(0.,.12*tt*tt);}
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 float tail=TIER>=2?.2:.14;
 for(int b=0;b<5;b++){ if(float(b)>=NB())break;
  float tb=t-bT(b); float Lf=1.2+.15*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=bP(b); float Rb=bR(b)*1.05; float u=tb/Lf;
  if(length(p-C+vec2(0.,.12*tb*tb))>Rb*1.2+.06)continue;
  c+=vec3(1.,.95,.85)*pt(p-C,.045*SZ())*exp(-tb*12.)*1.2;
  float n=floor(48.*PK());
  for(int i=0;i<48;i++){ if(float(i)>=n)break;
   vec3 h=h31(float(i)*2.11+float(b)*57.3+SEED*7.);
   float a=TAU*(float(i)+h.x*.6)/n; float z=h.y*2.-1.;
   vec2 d=vec2(cos(a),sin(a))*sqrt(1.-z*z)*(.85+.15*h.z);
   vec2 a1=cpos(C,d,Rb,tb), a0=cpos(C,d,Rb,max(tb-tail,0.));
   vec2 s=seg(p,a0,a1); float w=.0035*SZ();
   float br=pow(1.-u,1.3);
   vec3 col=mix(vec3(1.,.97,.9),tcol(h.z),smoothstep(0.,.3,tb));
   c+=col*(exp(-s.x*s.x/(w*w))*(.15+.85*s.y*s.y)+.03/(1.+s.x*s.x/(w*w)))*br;
   c+=vec3(1.)*pt(p-a1,.004*SZ())*br*.8;
  }}
 return L(c);}`},
{ name: 'Willow', desc: 'Slow golden willow: sparks drift out, then droop in long falling trails.',
  scale: 'bursts 1/2/3/5, trails 16/23/30/36, 8-dot tails, longest on diamond',
  glsl: `
vec2 wpos(vec2 C,vec2 v,float tt){float k=2.6,g=.5;float e=(1.-exp(-k*tt))/k;
  return C+v*e-vec2(0.,g/k*(tt-e));}
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 for(int b=0;b<5;b++){ if(float(b)>=NB())break;
  float tb=t-bT(b)*1.2; float Lf=1.7+.2*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=bP(b)+vec2(0.,.06); float Rb=bR(b); float u=tb/Lf;
  vec2 dq=p-C; if(abs(dq.x)>Rb*1.1+.03||dq.y>Rb*.8+.03||dq.y<-Rb-.35)continue;
  c+=vec3(1.,.9,.7)*pt(dq,.04*SZ())*exp(-tb*12.);
  float n=floor(36.*PK());
  for(int i=0;i<36;i++){ if(float(i)>=n)break;
   vec3 h=h31(float(i)*3.7+float(b)*43.1+SEED*5.);
   float a=TAU*(float(i)+h.x)/n;
   vec2 v=vec2(cos(a),sin(a))*Rb*(1.7+.8*h.y);
   // skip trails that pass nowhere near this pixel
   vec2 w0=wpos(C,v,tb),w1=wpos(C,v,max(tb-.49,0.));
   if(seg(p,w0,w1).x>.022*SZ())continue;
   for(int j=0;j<8;j++){ float tt=tb-float(j)*.07; if(tt<0.)break;
    float fj=1.-float(j)/8.;
    vec3 col=mix(vec3(1.,.55,.15),tcol(.6+.4*h.z),fj);
    c+=col*pt(p-wpos(C,v,tt),.0055*SZ()*(.6+.4*fj))*fj*fj*pow(1.-u,1.2)*.9;
   }}}
 return L(c);}`},
{ name: 'Ring', desc: 'Tilted ring shells: neat circles of sparks around a thin fading hoop, double rings on gold+.',
  scale: 'bursts 1/2/3/5, 1 ring (2 on gold+), sparks 18/26/34/40 per ring',
  glsl: `
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 for(int b=0;b<5;b++){ if(float(b)>=NB())break;
  float tb=t-bT(b); float Lf=1.05+.15*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=bP(b); float Rb=bR(b); float u=tb/Lf; float drop=.1*tb*tb;
  if(length(p-C+vec2(0.,drop))>Rb*1.2+.05)continue;
  vec3 hb=h31(float(b)*17.+SEED);
  float rot=hb.x*TAU, ct=mix(.35,.95,hb.y), ex=1.-exp(-5.5*tb);
  mat2 M=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
  c+=vec3(1.)*pt(p-C,.04*SZ())*exp(-tb*14.);
  int rings=TIER>=2?2:1; float n=floor(40.*PK());
  for(int r=0;r<2;r++){ if(r>=rings)break;
   float rr=Rb*ex*(r==0?1.:.58); vec3 col0=tcol(r==0?.3:.9);
   // the hoop
   vec2 q=transpose(M)*(p-C+vec2(0.,drop)); q.y/=ct;
   float dh=abs(length(q)-rr)*ct; float w=.003*SZ();
   c+=col0*exp(-dh*dh/(w*w))*.35*pow(1.-u,2.);
   for(int i=0;i<40;i++){ if(float(i)>=n)break;
    float a=TAU*(float(i)+.5*float(r))/n;
    vec2 s=M*vec2(cos(a),sin(a)*ct)*rr;
    float tw=u>.6?step(.3,fract(float(i)*.37+tb*11.)):1.;
    c+=mix(vec3(1.),col0,smoothstep(0.,.15,tb))*pt(p-C+vec2(0.,drop)-s,.006*SZ())*pow(1.-u,1.4)*tw;
   }}}
 return L(c);}`},
{ name: 'Crackle', desc: 'Glitter crackle: a cloud of tiny sparks that pop on and off one by one.',
  scale: 'bursts 1/2/3/5, sparks 36/52/68/80, pops brighter on diamond',
  glsl: `
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 for(int b=0;b<5;b++){ if(float(b)>=NB())break;
  float tb=t-bT(b); float Lf=1.2+.15*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=bP(b); float Rb=bR(b); float drop=.08*tb*tb;
  if(length(p-C+vec2(0.,drop))>Rb*1.15+.05)continue;
  c+=tcol(1.)*pt(p-C,.03*SZ())*exp(-tb*10.)*.8;
  float n=floor(80.*PK()); float ex=1.-exp(-4.*tb);
  for(int i=0;i<80;i++){ if(float(i)>=n)break;
   vec3 h=h31(float(i)*.731+float(b)*29.3+SEED*3.);
   float a=h.x*TAU; float rr=sqrt(h.y)*Rb*ex;
   vec2 q=C+vec2(cos(a),sin(a))*rr-vec2(0.,drop);
   float tp=.12+h.z*(Lf-.35);
   float pop=exp(-pow((tb-tp)*14.,2.))*(1.2+.15*tf());
   float ember=.12*smoothstep(0.,.1,tb)*step(tb,tp);
   float sz=.0032*SZ()*(1.+1.1*pop);
   vec2 d=p-q; float star=exp(-abs(d.x)/(sz*.5))*exp(-abs(d.y)/(sz*4.))
     +exp(-abs(d.y)/(sz*.5))*exp(-abs(d.x)/(sz*4.));
   c+=mix(tcol(h.z),vec3(1.),pop*.5)*(pt(d,sz)*(pop+ember)+star*pop*.35);
  }}
 return L(c);}`},
{ name: 'Pearl confetti', desc: 'A fountain of tiny shaded balls (ivory, walnut, medal metal) that pop into being and rain down.',
  scale: 'balls 10/18/28/42 in 1/2/3/5 waves, bigger and shinier upward; ice balls on diamond',
  glsl: `
vec4 fw(vec2 p,float t){vec4 o=vec4(0); vec3 lt=normalize(vec3(-.5,.6,.65));
 float n=TIER==0?10.:TIER==1?18.:TIER==2?28.:42.;
 for(int i=0;i<42;i++){ if(float(i)>=n)break;
  vec3 h=h31(float(i)*1.91+SEED*11.); vec3 g=h31(float(i)*5.3+2.+SEED);
  int wv=int(floor(h.x*NB()));
  float tb=t-bT(wv)-g.x*.12; if(tb<0.||tb>2.4)continue;
  vec2 v=vec2((h.y-.5)*1.0,.75+.55*h.z)*(.85+.15*SZ());
  vec2 q=BC+vec2((g.y-.5)*.25,0.)+v*tb-vec2(0.,.85*tb*tb);
  float pu=clamp(tb/.28,0.,1.); float pop=1.+2.7*pow(pu-1.,3.)+1.7*pow(pu-1.,2.);
  float r=CL*.2*(.7+.6*g.z)*SZ()*pop;
  vec2 d=(p-q)/r; float dd=dot(d,d); if(dd>1.2)continue;
  float aa=clamp((1.-sqrt(dd))*r*R.x*.5+.5,0.,1.);
  vec3 nn=vec3(d,sqrt(max(0.,1.-dd))); float k=fract(g.z*7.+h.y*3.);
  vec3 base=k<.35?vec3(.93,.88,.8):k<.6?vec3(.38,.21,.11):tcol(.5);
  if(TIER==3&&k>=.6)base=vec3(.55,.9,1.);
  float df=max(dot(nn,lt),0.); float sp=pow(max(dot(reflect(-lt,nn),vec3(0,0,1)),0.),24.);
  vec3 col=base*(.25+.85*df)+mix(vec3(1.),tcol(1.),.5)*sp*(.4+.25*tf());
  float fade=1.-smoothstep(1.7,2.3,tb);
  vec4 s=vec4(col,1.)*aa*fade; o+=s*(1.-o.a);
 }
 return o;}`},
{ name: 'Picture bursts', desc: 'Each white ball of the solved picture fires its own little burst, rippling through the picture.',
  scale: '1 burst per white ball (2 on gold+), sparks 12/18/24/28; diamond adds a big centre finale',
  glsl: `
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 int waves=TIER>=2?2:1; float n=floor(28.*PK());
 for(int w=0;w<2;w++){ if(w>=waves)break;
 for(int b=0;b<8;b++){ if(b>=PICN)break;
  float tb=t-.08*float(b)-.55*float(w); float Lf=.9+.1*tf(); if(tb<0.||tb>Lf)continue;
  vec2 C=PIC[b]; float Rb=CL*(1.1+.35*tf())*(w==1?1.35:1.); float u=tb/Lf;
  if(length(p-C)>Rb*1.2+.05)continue;
  c+=vec3(1.,.96,.88)*pt(p-C,CL*.45)*exp(-tb*10.)*.9;
  float ex=1.-exp(-6.*tb);
  for(int i=0;i<28;i++){ if(float(i)>=n)break;
   vec3 h=h31(float(i)*1.7+float(b)*13.+float(w)*71.+SEED);
   float a=TAU*(float(i)+h.x*.5)/n;
   vec2 q=C+vec2(cos(a),sin(a))*Rb*(.75+.25*h.y)*ex-vec2(0.,.1*tb*tb);
   c+=mix(vec3(1.),tcol(h.z),smoothstep(0.,.15,tb))*pt(p-q,.0055*SZ())*pow(1.-u,1.4);
  }}}
 if(TIER==3){ float tb=t-.95; float Lf=1.3;
  if(tb>0.&&tb<Lf&&length(p-BC)<.42){ float u=tb/Lf; float ex=1.-exp(-5.*tb);
   c+=vec3(.9,1.,1.)*pt(p-BC,.07)*exp(-tb*10.)*1.3;
   for(int i=0;i<64;i++){ vec3 h=h31(float(i)*2.3+500.+SEED);
    float a=TAU*(float(i)+h.x)/64.; float z=h.y*2.-1.;
    vec2 q=BC+vec2(cos(a),sin(a))*sqrt(1.-z*z)*.33*ex-vec2(0.,.12*tb*tb);
    c+=mix(vec3(1.),tcol(h.z),smoothstep(0.,.2,tb))*pt(p-q,.007)*pow(1.-u,1.4);
  }}}
 return L(c);}`},
{ name: 'Palm', desc: 'A comet rises from below and opens into a few thick drooping palm fronds with crackling tips.',
  scale: 'palms 1/2/3/4, fronds 6/7/8/10, crackle tips on silver+',
  glsl: `
vec2 fpos(vec2 A,vec2 v,float tt){float k=1.8,g=.7;float e=(1.-exp(-k*tt))/k;
  return A+v*e-vec2(0.,g/k*(tt-e));}
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 float np=tf()+1.; float nf=TIER==3?10.:6.+tf();
 for(int j=0;j<4;j++){ if(float(j)>=np)break;
  vec3 hj=h31(float(j)*9.1+SEED*3.);
  float tl=float(j)*.26; float rise=.42;
  vec2 A=BC+vec2(j==0?0.:(hj.x-.5)*.62,.16+.22*hj.y);
  vec2 S0=vec2(A.x+(hj.z-.5)*.1,-1.05);
  float tr=t-tl; if(tr<0.)continue;
  if(tr<rise){ float u=tr/rise; float e=1.-(1.-u)*(1.-u);
   vec2 hd=mix(S0,A,e);
   for(int k=0;k<10;k++){ float uk=max(u-float(k)*.035,0.); vec2 q=mix(S0,A,1.-(1.-uk)*(1.-uk));
    c+=vec3(1.,.8,.5)*pt(p-q,.004*(1.-float(k)/10.))*(1.-float(k)/10.)*.8;}
   c+=vec3(1.)*pt(p-hd,.006)*1.2; continue;}
  float tb=tr-rise; float Lf=1.4+.15*tf(); if(tb>Lf)continue; float u=tb/Lf;
  vec2 dq=p-A; float Rb=.2*SZ()*(j==int(np)-1&&TIER>=2?1.25:1.);
  if(abs(dq.x)>Rb*1.3+.05||dq.y>Rb+.05||dq.y<-Rb-.4)continue;
  c+=vec3(1.,.95,.85)*pt(dq,.06*SZ())*exp(-tb*12.)*1.3;
  for(int f=0;f<10;f++){ if(float(f)>=nf)break;
   float a=TAU*(float(f)+.25+.3*h11(float(f)+float(j)*7.))/nf;
   vec2 v=vec2(cos(a),sin(a)*.8+.35)*Rb*1.9;
   for(int k=0;k<10;k++){ float tt=tb-float(k)*.04; if(tt<0.)break;
    float fk=1.-float(k)/10.;
    vec3 col=mix(vec3(1.,.5,.15),tcol(.5+.5*fk),fk);
    c+=col*pt(p-fpos(A,v,tt),.008*SZ()*(.5+.5*fk))*fk*pow(1.-u,1.3);}
   if(TIER>=1&&u>.45){ vec2 tip=fpos(A,v,tb);
    for(int s=0;s<4;s++){ vec3 h=h31(float(f)*4.+float(s)+float(j)*40.+SEED);
     vec2 q=tip+(h.xy-.5)*.06; float pop=step(.6,fract(h.z*5.+tb*10.));
     c+=vec3(1.)*pt(p-q,.003)*pop*(1.-u)*1.5;}}
  }}
 return L(c);}`},
{ name: 'Quiet glints', desc: 'Low-key: a few four-pointed star glints wink in and out around the picture, no bursts.',
  scale: 'glints 5/8/13/20, bouncier pops upward; diamond adds one large ice star',
  glsl: `
float glint(vec2 d,float s){ d/=s; float core=exp(-dot(d,d)*6.);
  float rays=exp(-abs(d.x)*14.)*exp(-abs(d.y)*1.6)+exp(-abs(d.y)*14.)*exp(-abs(d.x)*1.6);
  return core+rays*.7;}
vec4 fw(vec2 p,float t){vec3 c=vec3(0);
 float n=TIER==0?5.:TIER==1?8.:TIER==2?13.:20.;
 for(int i=0;i<20;i++){ if(float(i)>=n)break;
  vec3 h=h31(float(i)*3.3+SEED*9.);
  float ts=float(i)*(1.5/n)+h.x*.1; float tb=t-ts; float Lf=.75; if(tb<0.||tb>Lf)continue;
  vec2 C = i<PICN ? PIC[i] : BC+(h.yz-.5)*CL*7.6;
  if(i<PICN)C+=(h.zy-.5)*CL*.5;
  float u=tb/Lf; float up=clamp(u/.3,0.,1.);
  float pop=1.+2.4*pow(up-1.,3.)+1.4*pow(up-1.,2.);
  float s=CL*(.55+.3*h.y)*(.8+.15*tf())*pop*(1.-smoothstep(.55,1.,u));
  if(length(p-C)>s*1.6)continue;
  vec2 d=p-C; float a=.25*tb*(h.z-.5); d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  c+=mix(vec3(1.),tcol(h.z),.55)*glint(d,max(s,1e-4))*1.2;
 }
 if(TIER==3){ float tb=t-.55; float Lf=1.4;
  if(tb>0.&&tb<Lf){ float u=tb/Lf; float up=clamp(u/.25,0.,1.);
   float pop=1.+2.4*pow(up-1.,3.)+1.4*pow(up-1.,2.);
   float s=CL*2.6*pop*(1.-smoothstep(.6,1.,u)); vec2 d=p-BC-vec2(0.,CL*.5);
   float a=.6*tb; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
   c+=vec3(.75,.97,1.)*glint(d,max(s,1e-4))*1.3;}}
 return L(c);}`},
];
