// Isometric stepping stones: chunky jewel terraces in black space.
import { scene, tube } from './second-kit.js?v=maps2';
await scene({
  place: (n,w)=>({x:w/2+[0,.23,0,-.23][n.seq%4]*w,y:-n.seq*125}),
  links({g,kit,q,a,phase}) {
    kit.dots(g,[[a.x,a.y],[q.x,q.y]],
      {rgb:[1,.45,.8],gap:15,cell:9,a:.7,u:phase.p});
  },
  paint({g,kit,n,q,phase}) {
    const col=kit.hue(.8+n.seq*.08);
    for(let k=2;k>=0;k--) {
      const y=q.y+18+k*10;
      tube(g,[[q.x-77,y],[q.x,y-43],[q.x+77,y],
        [q.x,y+43],[q.x-77,y]],col,phase.p*(.75-k*.2),4);
    }
  },
});
