// Luminous circuit: broad rounded routes and square safe sockets.
import { scene, tube } from './second-kit.js?v=maps2';
await scene({
  place:(n,w)=>({x:w*(n.seq%2?.72:.28),y:-n.seq*150}),
  links({g,kit,n,q,a,phase}) {
    const mid=(a.y+q.y)/2;
    kit.dots(g,[[a.x,a.y],[a.x,mid],[q.x,mid],[q.x,q.y]],
      {rgb:kit.hue(.55+n.seq*.13),gap:10,cell:11,a:.7,u:phase.p});
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(.55+n.seq*.13),r=43;
    tube(g,[[q.x-r,q.y-20],[q.x-r,q.y-r],[q.x+r,q.y-r],
      [q.x+r,q.y+r],[q.x-r,q.y+r],[q.x-r,q.y+20]],col,phase.p,5);
    for(const dx of [-1,1]) for(const dy of [-1,1])
      kit.ball(g,q.x+dx*r,q.y+dy*r,13,col,phase.p);
  },
});
