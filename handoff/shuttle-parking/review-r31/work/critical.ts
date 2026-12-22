// 素朴候補だけで進む勝ち筋の上の、レベルを決める深さの判断: 手目・候補・負けの深さ・盤面の数。中央の判断の見え方を見る
import {loadAll,type Node,type Move} from "./engine.ts";import {byKeys} from "./feats.ts";
const Ps=loadAll();const pl=(x:Node)=>x.moves.filter(m=>m.playable);
const size=(x:Node)=>{const s=new Set<number>(),st=[x];while(st.length){const y=st.pop()!;if(s.has(y.id))continue;s.add(y.id);for(const m of pl(y))st.push(m.child)}return s.size};
for(const P of Ps){const nat=byKeys(P,["headDig"]);const lab=(c:number)=>P.cars[c].color+P.cars[c].capacity;let x:Node=P.start;const o:string[]=[];
 while(!x.done){const ms=pl(x);const lose=ms.filter(m=>!m.child.win);const n=new Set(nat(x));let w=nat(x).filter(m=>m.child.win);const widened=!w.length;if(widened)w=ms.filter(m=>m.child.win);
  if(lose.some(m=>1+m.child.ses>=2))o.push(`${x.out+1}手目[勝${ms.length-lose.length}/負${lose.length}${widened?" 先頭に合う手は全部負け":""} `+lose.map(m=>`${n.has(m)?"":"("}${lab(m.car)}:深${1+m.child.ses}/${size(m.child)}盤${n.has(m)?"":")"}`).join(" ")+"]");x=w[0]!.child}
 console.log(P.name,P.n+"台",o.join(" "))}
