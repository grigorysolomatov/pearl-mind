// Flower safes: soft petal loops, a garden without future buds.
import { scene, tube, TAU } from './second-kit.js?v=maps2';
await scene({
  place:(n,w)=>({x:w*(n.seq%2?.7:.3),y:-n.seq*160}),
  links({g,kit,q,a,phase}) {
    const pts=Array.from({length:33},(_,i)=>{
      const u=i/32*phase.p;
      return [a.x+(q.x-a.x)*u+22*Math.sin(u*Math.PI),a.y+(q.y-a.y)*u];
    });
    tube(g,pts,[.2,1,.65],.5,4);
  },
  paint({g,kit,n,q,phase}) {
    const pts=Array.from({length:121},(_,i)=>{
      const a=i/120*TAU, r=55+13*Math.cos(5*a);
      return [q.x+r*Math.cos(a),q.y+r*Math.sin(a)];
    });
    tube(g,pts,kit.hue(.85+n.seq*.12),phase.p*.85,4);
    for(let j=0;j<5;j++) {
      const a=j/5*TAU;
      kit.ball(g,q.x+68*Math.cos(a),q.y+68*Math.sin(a),14,
        kit.hue(.85+n.seq*.12),phase.p*.8);
    }
  },
});
