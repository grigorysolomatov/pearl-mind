// Ball Twister neon grid gallery (12-15): nine takes on a flat square
// grid of glowing balls where now and then a legal move happens (a 3x3
// block makes a quarter turn, like a move in the game). Not wired into
// the game. All code is original.
//
// The page (index.html) runs the moves in JS: every tile keeps a 64x64
// torus of ball data in a texture (R = colour value, G = random phase)
// and applies each finished turn to that data, so colours travel with
// their balls and nothing snaps back. Turns in progress arrive as
// uniforms U[k] = (centre x, centre y, angle, accent 0..1).
//
// Coordinates: p = (2 frag - res) / min(res), y up; g = grid units
// (one cell = 1), g = p / CS + PAN. Each body defines
//   vec3 bcol(vec4 v, float t)            colour of a ball from its data
//   vec3 look(vec2 q, vec3 c, float e)    light of one ball, q = offset
//                                         from its centre, e = accent
// and may #define TRAIL (motion trail while turning). The light of a
// ball must be zero beyond 1.45 cells (the composer only visits the
// neighbouring cells).

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T;
uniform highp usampler2D S;
uniform vec4 U[8]; uniform int NU;
uniform vec2 PAN; uniform float CS;
out vec4 O;
const float TAU = 6.2831853, PI = 3.1415927;
const int G = 64;
float PX; // one pixel in grid units
vec3 hue(float h){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,
  0.,1.);return k*k*(3.-2.*k);}
// soft fade of all light to zero before 1.45 cells
float fall(float d){return smoothstep(1.45,.9,d);}
float disc(float d,float r){return smoothstep(PX,-PX,d-r);}
vec3 bcol(vec4 v,float t);
vec3 look(vec2 q,vec3 c,float e);
`;

export const TAIL = `
vec4 cellv(ivec2 c){ivec2 w=(c+G*256)%G;return vec4(texelFetch(S,w,0))/255.;}
vec2 wrapd(vec2 d){return d-float(G)*floor(d/float(G)+.5);}
bool inturn(ivec2 c){for(int k=0;k<8;k++){if(k>=NU)break;
  vec2 d=abs(wrapd(vec2(c)-U[k].xy));if(max(d.x,d.y)<1.5)return true;}
  return false;}
vec3 compose(vec2 g,float t){
  vec3 acc=vec3(0.);ivec2 ic=ivec2(floor(g+.5));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ic+ivec2(x,y);
    vec2 q=g-vec2(c);if(dot(q,q)>2.2)continue;
    if(inturn(c))continue;
    acc+=look(q,bcol(cellv(c),t),0.);}
  for(int k=0;k<8;k++){if(k>=NU)break;
    vec2 dq=wrapd(g-U[k].xy);if(dot(dq,dq)>9.)continue;
    float a=U[k].z,e=U[k].w,ca=cos(a),sa=sin(a);
    ivec2 cc=ivec2(floor(U[k].xy+.5));
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),ps=vec2(ca*o.x-sa*o.y,sa*o.x+ca*o.y);
      vec2 q=dq-ps;if(dot(q,q)>2.2)continue;
      vec3 bc=bcol(cellv(cc+ivec2(x,y)),t);
      acc+=look(q,bc,e);
#ifdef TRAIL
      float sg=sign(a);
      for(int j=1;j<=TRAIL;j++){float b=a-sg*float(j)*.07*e,cb=cos(b),sb=sin(b);
        vec2 pt=vec2(cb*o.x-sb*o.y,sb*o.x+cb*o.y);
        acc+=look(dq-pt,bc,0.)*(e*.55*(1.-float(j)/float(TRAIL+1)));}
#endif
    }}
  return acc;}
void main(){PX=2./min(R.x,R.y)/CS;
  vec2 p=(2.*gl_FragCoord.xy-R)/min(R.x,R.y);
  vec3 c=max(compose(p/CS+PAN,T),0.);
  float m=max(c.r,max(c.g,c.b));c+=max(m-1.,0.)*.3;
  c=1.-exp(-c*1.2);
  O=vec4(c,1.);}
`;

// cfg: cols = cells across the 412-wide view; gap = [min,max] seconds
// between move starts; dur = seconds per quarter turn; conc = blocks per
// event; mirror = 4 for four-way mirrored moves; init = colour layout;
// undo = chance to take back the last move (keeps an order visible);
// pan = grid units per second.
export const VARIANTS = [
{ name: 'Rainbow order',
  desc: 'Flat neon discs laid out as a diagonal rainbow; one block turns every ~2 s and moves often get taken back, so the rainbow keeps healing.',
  cfg: { cols: 7, gap: [1.6, 2.8], dur: 1.2, conc: 1, init: 'diag', undo: .5 },
  glsl: `
vec3 bcol(vec4 v,float t){return hue(v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);
  float r=.31;
  return c*(disc(d,r)*(.85+.5*e)+.55*(1.+e)*exp(-max(d-r,0.)*6.))*fall(d);}
`},
{ name: 'Four neons',
  desc: 'Pink, cyan, violet and lime discs, randomly mixed; a turning block glows brighter while it moves.',
  cfg: { cols: 7, gap: [1.4, 2.6], dur: 1.15, conc: 1, init: 'few4' },
  glsl: `
vec3 bcol(vec4 v,float t){int i=int(v.r*4.);
  return i==0?vec3(1.,.1,.55):i==1?vec3(.1,.9,1.):i==2?vec3(.6,.2,1.):vec3(.55,1.,.15);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.3;
  return c*(disc(d,r)*(.8+.7*e)+(.4+.9*e)*exp(-max(d-r,0.)*(7.-3.*e)))*fall(d);}
`},
{ name: 'Neon rings',
  desc: 'Hollow glowing rings like neon tubes, a random rainbow colour each; fewer, larger cells.',
  cfg: { cols: 6, gap: [1.6, 3.0], dur: 1.25, conc: 1, init: 'rand' },
  glsl: `
vec3 bcol(vec4 v,float t){return hue(v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);
  float w=abs(d-.29)-.035;
  float core=smoothstep(PX,-PX,w);
  return (c*(.6+.4*e)+vec3(core*.35))*core*fall(d)
    +c*(.5+.5*e)*exp(-max(w,0.)*10.)*fall(d);}
`},
{ name: 'Glow spheres',
  desc: 'Softly shaded spheres with a halo, random rainbow colours, the whole grid drifting slowly on a diagonal.',
  cfg: { cols: 7, gap: [1.5, 2.8], dur: 1.2, conc: 1, init: 'rand', pan: [.045, .07] },
  glsl: `
vec3 bcol(vec4 v,float t){return hue(v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q),r=.32;
  vec3 g=c*(.35+.25*e)*exp(-max(d-r,0.)*5.);
  vec2 u=q/r;float z=sqrt(max(0.,1.-dot(u,u)));vec3 n=vec3(u,z);
  vec3 L=normalize(vec3(-.45,.6,.7));float df=max(dot(n,L),0.);
  float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),20.);
  vec3 s=c*(.15+.85*df)+sp*.7+c*pow(1.-z,2.)*1.1;
  return mix(g,s,disc(d,r))*fall(d);}
`},
{ name: 'Mirror moves',
  desc: 'Colours in rings around the centre; four mirrored blocks turn together, so the picture stays symmetric left-right and top-bottom.',
  cfg: { cols: 9, gap: [2.0, 3.2], dur: 1.4, conc: 1, mirror: 4, init: 'rings' },
  glsl: `
vec3 bcol(vec4 v,float t){return hue(v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.3;
  return c*(disc(d,r)*(.85+.4*e)+.5*(1.+.6*e)*exp(-max(d-r,0.)*6.5))*fall(d);}
`},
{ name: 'Fine field',
  desc: 'A dense field of small cyan-to-magenta dots; three blocks turn at a time, moves overlapping into a gentle constant shuffle.',
  cfg: { cols: 12, gap: [.7, 1.3], dur: 1.5, conc: 3, init: 'rand', pan: [0, .05] },
  glsl: `
vec3 bcol(vec4 v,float t){return mix(vec3(.05,.85,1.),vec3(1.,.1,.8),v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.27;
  return c*(disc(d,r)*(.8+.5*e)+.45*(1.+e)*exp(-max(d-r,0.)*6.))*fall(d);}
`},
{ name: 'Light trails',
  desc: 'Pink and cyan discs only; turning balls leave a short fading comet trail along their arc.',
  cfg: { cols: 7, gap: [1.5, 2.6], dur: 1.1, conc: 1, init: 'two' },
  glsl: `
#define TRAIL 5
vec3 bcol(vec4 v,float t){return v.r<.5?vec3(1.,.12,.6):vec3(.1,.85,1.);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.29;
  return c*(disc(d,r)*(.85+.3*e)+.45*exp(-max(d-r,0.)*7.))*fall(d);}
`},
{ name: 'Breathing colours',
  desc: 'Large discs whose hues drift slowly and breathe in brightness, each ball at its own pace; one calm move every 2-3 s.',
  cfg: { cols: 5, gap: [2.0, 3.2], dur: 1.4, conc: 1, init: 'rand' },
  glsl: `
vec3 bcol(vec4 v,float t){float ph=v.g*TAU;
  float h=v.r+.06*sin(t*.23+ph)+.03*sin(t*.37*1.618+ph*2.);
  return hue(h)*(.75+.25*sin(t*.5*(.8+.4*v.g)+ph));}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.32;
  return c*(disc(d,r)*(.8+.4*e)+.5*(1.+.5*e)*exp(-max(d-r,0.)*5.5))*fall(d);}
`},
{ name: 'Lit by the move',
  desc: 'A dim, quiet grid of random rainbow balls; only the turning block lights up to full neon and fades back after its turn.',
  cfg: { cols: 7, gap: [1.0, 2.0], dur: 1.3, conc: 1, init: 'rand' },
  glsl: `
vec3 bcol(vec4 v,float t){return hue(v.r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.3;
  float k=.28+.95*e;
  return c*k*(disc(d,r)*(.9+.3*e)+(.25+.6*e)*exp(-max(d-r,0.)*(8.-3.*e)))*fall(d);}
`},
];
