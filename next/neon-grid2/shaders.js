// Ball Twister neon grid, round 3 (12-15): nine variations of 'Rainbow
// order' (round 2, take 1) where the colours change over time. Not wired
// into the game. All code is original.
//
// Same machinery as design/neon-grid/: the page runs the moves in JS on
// a 64x64 torus of ball data in a texture (R = colour value, G = random
// phase); each finished quarter turn is applied to that data, so colours
// travel with their balls and nothing snaps back. Turns in progress
// arrive as U[k] = (centre x, centre y, angle, accent 0..1); recent
// moves as M[k] = (centre x, centre y, seconds since start, direction).
//
// The ball's identity (its colour value v.r) always decides its colour;
// the time-varying palette is applied on top through bcol(v, t, p),
// where p = the ball's current centre in grid units (follows the ball
// along its arc while it turns, so position effects never jump).
//
// Coordinates: p = (2 frag - res) / min(res), y up; g = grid units
// (one cell = 1). Each body defines
//   vec3 bcol(vec4 v, float t, vec2 p)    colour of a ball
//   vec3 look(vec2 q, vec3 c, float e)    light of one ball, q = offset
//                                         from its centre, e = accent
// The light of a ball must be zero beyond 1.45 cells.

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T;
uniform highp usampler2D S;
uniform vec4 U[8]; uniform int NU;
uniform vec4 M[8]; uniform int NM;
uniform vec2 PAN; uniform float CS;
out vec4 O;
const float TAU = 6.2831853, PI = 3.1415927;
const int G = 64;
float PX; // one pixel in grid units
vec3 hue(float h){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,
  0.,1.);return k*k*(3.-2.*k);}
vec2 wrapd(vec2 d){return d-float(G)*floor(d/float(G)+.5);}
// soft fade of all light to zero before 1.45 cells
float fall(float d){return smoothstep(1.45,.9,d);}
float disc(float d,float r){return smoothstep(PX,-PX,d-r);}
// take 1's flat glowing disc, shared by all nine tiles
vec3 neon(vec2 q,vec3 c,float e){float d=length(q);float r=.31;
  return c*(disc(d,r)*(.85+.5*e)+.55*(1.+e)*exp(-max(d-r,0.)*6.))*fall(d);}
vec3 bcol(vec4 v,float t,vec2 p);
vec3 look(vec2 q,vec3 c,float e);
`;

export const TAIL = `
vec4 cellv(ivec2 c){ivec2 w=(c+G*256)%G;return vec4(texelFetch(S,w,0))/255.;}
bool inturn(ivec2 c){for(int k=0;k<8;k++){if(k>=NU)break;
  vec2 d=abs(wrapd(vec2(c)-U[k].xy));if(max(d.x,d.y)<1.5)return true;}
  return false;}
vec3 compose(vec2 g,float t){
  vec3 acc=vec3(0.);ivec2 ic=ivec2(floor(g+.5));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ic+ivec2(x,y);
    vec2 q=g-vec2(c);if(dot(q,q)>2.2)continue;
    if(inturn(c))continue;
    acc+=look(q,bcol(cellv(c),t,vec2(c)),0.);}
  for(int k=0;k<8;k++){if(k>=NU)break;
    vec2 dq=wrapd(g-U[k].xy);if(dot(dq,dq)>9.)continue;
    float a=U[k].z,e=U[k].w,ca=cos(a),sa=sin(a);
    ivec2 cc=ivec2(floor(U[k].xy+.5));
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),ps=vec2(ca*o.x-sa*o.y,sa*o.x+ca*o.y);
      vec2 q=dq-ps;if(dot(q,q)>2.2)continue;
      acc+=look(q,bcol(cellv(cc+ivec2(x,y)),t,g-q),e);
    }}
  return acc;}
void main(){PX=2./min(R.x,R.y)/CS;
  vec2 p=(2.*gl_FragCoord.xy-R)/min(R.x,R.y);
  vec3 c=max(compose(p/CS+PAN,T),0.);
  float m=max(c.r,max(c.g,c.b));c+=max(m-1.,0.)*.3;
  c=1.-exp(-c*1.2);
  O=vec4(c,1.);}
`;

// take 1's settings; variants change only what they list
const BASE = { cols: 7, gap: [1.6, 2.8], dur: 1.2, conc: 1, init: 'diag', undo: .5 };
const LOOK = `vec3 look(vec2 q,vec3 c,float e){return neon(q,c,e);}`;

export const VARIANTS = [
{ name: 'Reference',
  desc: 'Take 1 unchanged, for comparison: a fixed diagonal rainbow; colours change only when a move carries them.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){return hue(v.r);}
${LOOK}`},
{ name: 'Turning wheel',
  desc: 'The whole rainbow slowly rotates its hue (about one lap a minute, speeding and slowing a little), so every stripe passes through every colour.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){
  return hue(v.r+.016*t+.06*sin(.11*t)+.03*sin(.173*t));}
${LOOK}`},
{ name: 'Swinging diagonal',
  desc: "The rainbow's direction slowly turns: stripes swing from diagonal to horizontal to the other diagonal and on round, while moved balls keep their own offset.",
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){
  float a=PI/4.+.09*t+.5*sin(.047*t);
  vec2 g0=vec2(1.,1.)/32.,g1=vec2(cos(a),sin(a))*(sqrt(2.)/32.);
  return hue(v.r+dot(p,g1-g0)+.004*t);}
${LOOK}`},
{ name: 'Hue waves',
  desc: 'Two slow waves of hue roll across the grid in different directions, bending the rainbow as they pass.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){
  float w=.11*sin(dot(p,vec2(.42,.23))-.55*t)
         +.08*sin(dot(p,vec2(-.2,.37))-.37*t+1.3);
  return hue(v.r+w+.005*t);}
${LOOK}`},
{ name: 'Breathing neon',
  desc: 'Saturation and brightness breathe in slow pulses that spread out from the centre: rings go pale and bright, then deep neon again.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){float r=length(p);
  float b=sin(.62*t-.55*r),s=sin(.41*t-.35*r+2.);
  vec3 c=hue(v.r+.004*t);
  c=mix(vec3(1.,.9,1.),c,.76+.24*s);
  return c*(.82+.32*b);}
${LOOK}`},
{ name: 'Neon sets',
  desc: 'The rainbow is squeezed into a band of a few neon colours (pink-violet-cyan, then cyan-lime, ...) that drifts round the wheel and widens and narrows at its own pace.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){
  float tri=1.-abs(2.*v.r-1.);
  float span=.42+.22*sin(.083*t)+.12*sin(.131*t+1.);
  float base=.8+.013*t+.08*sin(.057*t);
  return hue(base+span*tri);}
${LOOK}`},
{ name: 'Move ripples',
  desc: 'Every move sends a ring of shifted hue outward from its block, fading over a few seconds; between moves the rainbow drifts gently.',
  cfg: { ...BASE },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){float h=v.r+.006*t;
  for(int k=0;k<8;k++){if(k>=NM)break;
    float d=length(wrapd(p-M[k].xy)),a=M[k].z;
    float f=d-a*2.1;
    h+=.2*M[k].w*exp(-f*f*.45)*exp(-a*.32)*smoothstep(0.,.6,a);}
  return hue(h);}
${LOOK}`},
{ name: 'Flowing rainbow',
  desc: 'The rainbow is a slowly flowing, turning gradient; each ball keeps pulling toward it, so moved balls stand out and then melt back into the flow.',
  cfg: { ...BASE, undo: .25, init: 'field', repair: true },
  glsl: `
vec3 bcol(vec4 v,float t,vec2 p){return hue(v.r*255.*256./65535.+v.b*255./65535.);}
${LOOK}`},
{ name: 'Colour clouds',
  desc: 'Soft clouds of shifted hue drift slowly across the grid in two layers, so patches of the rainbow warm up and cool down.',
  cfg: { ...BASE },
  glsl: `
float hs(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
vec3 bcol(vec4 v,float t,vec2 p){
  float n=vn(p*.21+vec2(.11,.07)*t)+vn(p*.33*mat2(.8,.6,-.6,.8)-vec2(.05,.09)*t+5.);
  return hue(v.r+.3*(n-1.)+.003*t);}
${LOOK}`},
];

// Flowing rainbow: the field each ball is pulled toward (data cell x,y
// as signed torus coords, t seconds); periodic in 64 so the torus holds.
export function field(sx, sy, t) {
  const a = Math.PI / 4 + .45 * Math.sin(.05 * t) + .25 * Math.sin(.031 * t);
  const v = (sx * Math.cos(a) + sy * Math.sin(a)) / 22 + .013 * t;
  return v - Math.floor(v);
}
