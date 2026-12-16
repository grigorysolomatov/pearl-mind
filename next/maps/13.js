// Three strands braid through a vertical ribbon of vaults.
import { scene, tube } from './second-kit.js?v=maps2';
const at=(depth,b,w)=>({
  x:w/2+(((b+depth)%3)-1)*Math.min(108,w*.28),
  y:-depth*145});
await scene({
  place: (n,w)=>at(n.depth,Math.max(0,n.branch),w),
  links({g,kit,n,q,a,phase,c}) {
    const pts=Array.from({length:31},(_,i)=>{
      const u=i/30*phase.p, e=u*u*(3-2*u);
      return [a.x+(q.x-a.x)*e,a.y+(q.y-a.y)*u];
    });
    tube(g,pts,kit.hue(.48+Math.max(0,n.branch)*.29),.75,5);
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(.48+Math.max(0,n.branch)*.29);
    for(const dx of [-40,40]) kit.ball(g,q.x+dx,q.y,22,col,.8*phase.s);
  },
});
