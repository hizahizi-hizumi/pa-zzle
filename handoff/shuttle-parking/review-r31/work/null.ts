// 偶然の比べ: 車に無作為の優先順を付けた方針 16276 個が、L2以上の何問に勝つか
import {loadAll} from "./engine.ts";const Ps=loadAll().filter(p=>p.level>1);
let s=12345;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
const h:Record<number,number>={};const per=Ps.map(()=>0);
for(let t=0;t<16276;t++){let n=0;Ps.forEach((P,i)=>{const pr=P.cars.map(()=>rnd());let x=P.start;while(!x.done){const o=x.moves.filter(m=>m.playable);if(!o.length)break;x=o.reduce((a,b)=>pr[a.car]!<pr[b.car]!?a:b).child}if(x.done){n++;per[i]++}});h[n]=(h[n]??0)+1}
console.log("勝った問題数の分布",h);console.log(Ps.map((P,i)=>P.name+":"+(per[i]!/16276).toFixed(4)).join(" "));
