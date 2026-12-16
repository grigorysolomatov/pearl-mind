// Rainbow tide: vaults ride broad wave crests, scrolling downward.
import { scene, tube } from './second-kit.js?v=maps2';
await scene({
  place:(n,w)=>({x:w*(.5+.22*Math.sin(n.seq*1.7)),y:n.seq*165}),
  links({g,kit,q,a,phase}) {
    kit.dots(g,[[a.x,a.y],[q.x,q.y]],
      {rgb:[1,.85,.3],gap:18,cell:7,a:.5,u:phase.p});
  },
  paint({g,kit,n,q,phase,c}) {
    for(let j=0;j<4;j++) {
      const pts=Array.from({length:41},(_,i)=>{
        const x=c.w*i/40;
        return [x,q.y+35+j*10+22*Math.sin((x-q.x)/80)];
      });
      tube(g,pts,kit.hue(n.seq*.1+j*.08+.48),
        phase.p*(.7-j*.12),4);
    }
  },
});
