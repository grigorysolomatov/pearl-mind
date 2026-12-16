// Bubble atlas: a freely pannable cloud of overlapping coloured orbits.
import { scene, arc, tube } from './second-kit.js?v=maps2';
await scene({axis:'xy',
  place:(n)=>({x:Math.cos(n.seq*2.4)*155*Math.sqrt(n.seq),
    y:Math.sin(n.seq*2.4)*155*Math.sqrt(n.seq)}),
  links({g,kit,q,a,phase}) {
    kit.dots(g,[[a.x,a.y],[q.x,q.y]],
      {rgb:[.65,.8,1],gap:19,cell:6,a:.35,u:phase.p});
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(.6+n.seq*.17);
    tube(g,arc(q.x,q.y,77,77),col,phase.p*.75,4);
    tube(g,arc(q.x,q.y,85,85,-2.5,-.8,22),col,phase.p*.4,6);
    for(let j=0;j<3;j++) kit.ball(g,q.x-20+j*20,q.y+54,
      10,col,phase.p*.8);
  },
});
