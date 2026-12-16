// An abacus of safe drawers. Each rail belongs to an available vault.
import { scene, tube } from './second-kit.js?v=maps2';
await scene({
  place: (n,w)=>({x:w*(n.solved?.35:.65),y:-n.seq*104}),
  links() {},
  paint({g,kit,n,q,phase,c}) {
    const col=kit.hue(.5+n.seq*.11), y=q.y;
    for(const dy of [-12,12]) tube(g,
      [[c.w*.14,y+dy],[c.w*.86,y+dy]],col,.5*phase.p,3);
    for(const x of [c.w*.14,c.w*.86]) {
      tube(g,[[x,y-30],[x,y+30]],col,.9*phase.p,5);
      kit.ball(g,x,y,18,col,phase.p);
    }
    tube(g,[[q.x-36,y-35],[q.x+36,y-35]],col,phase.s,4);
    tube(g,[[q.x-36,y+35],[q.x+36,y+35]],col,phase.s,4);
  },
});
