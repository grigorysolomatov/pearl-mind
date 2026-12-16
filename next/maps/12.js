// Honeycomb: only occupied chambers grow into the hive.
import { scene, tube, TAU } from './second-kit.js?v=maps2';
await scene({
  place: (n,w) => ({x:w/2+(n.seq%2?56:-56),y:-n.seq*99}),
  links({g,kit,q,a,phase}) {
    kit.dots(g,[[a.x,a.y],[q.x,q.y]],
      {rgb:[1,.65,.15],cell:8,gap:15,u:phase.p,a:.6});
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(.1+n.seq*.09);
    const pts=Array.from({length:7},(_,i)=>
      [q.x+64*Math.cos(i*TAU/6),q.y+64*Math.sin(i*TAU/6)]);
    tube(g,pts,col,.8*phase.p,4);
    for(const [x,y] of pts.slice(0,6)) kit.ball(g,x,y,14,col,phase.p);
  },
});
