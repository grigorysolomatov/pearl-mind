// Floating islands: a loose archipelago of glowing contour shelves.
import { scene, arc, tube } from './second-kit.js?v=maps2';
await scene({
  place: (n, w) => ({x: w*(.5+.24*Math.sin(n.seq*1.9)), y:-n.seq*155}),
  links({g,kit,n,q,a,phase}) {
    kit.dots(g, [[a.x,a.y],[a.x,a.y-65],[q.x,q.y]],
      {rgb:[.3,.9,1],cell:7,gap:18,a:.5,u:phase.p});
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(n.seq*.13+.5);
    for(let j=0;j<3;j++) {
      tube(g,arc(q.x,q.y+14+j*9,72-j*9,43-j*5),col,
        phase.p*(.8-j*.2),3);
    }
    for(let j=0;j<5;j++) kit.ball(g,q.x-42+j*21,q.y+62,
      12,col,.55*phase.p);
  },
});
