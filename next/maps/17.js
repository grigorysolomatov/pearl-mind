// Portal procession: wide horizontal chambers in rainbow halos.
import { scene, arc, tube } from './second-kit.js?v=maps2';
await scene({axis:'x',
  place:(n,w,h)=>({x:n.seq*210,y:h*.5}),
  links({g,kit,q,a,phase}) {
    for(const dy of [-68,68]) kit.dots(g,
      [[a.x,a.y+dy],[q.x,q.y+dy]],
      {rgb:[.25,.9,1],gap:20,cell:10,a:.4,u:phase.p});
  },
  paint({g,kit,n,q,phase}) {
    for(let j=0;j<3;j++) tube(g,
      arc(q.x,q.y,64+j*13,115+j*22),
      kit.hue(.52+n.seq*.12+j*.09),phase.p*(.8-j*.15),4);
    kit.drawThumb(g,n,'start',q.x,q.y+72,38,phase.s*.8);
  },
});
