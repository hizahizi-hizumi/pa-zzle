// 別々の判断の数: 素朴候補（先頭の色の車・それを塞ぐ車）に負けが混じる局面。直前の局面と同じ負けの車が残っていれば同じ判断の続き。
// 勝つ手だけを（素朴候補を優先して）一様に選ぶ人の道の期待値。深さは画面で打てる手で数える。
import {loadAll,type Node} from "./engine.ts";import {byKeys} from "./feats.ts";
const Ps=loadAll();const pl=(x:Node)=>x.moves.filter(m=>m.playable);
console.log(["問題","台","判断(深≥4)","序/中/後","判断(深≥6)","判断(深≥8)","先頭に合う手が全部負けの局面(深≥4)","勝つ手が1つだけの割合","最後の判断(深≥2)の平均手目"].join("\t"));
const lv:Record<number,number[][]>={};
for(const P of Ps){const nat=byKeys(P,["headDig"]);
 const run=(D:number)=>{let tot=0,seg=[0,0,0],all=0,last=0;let cur=new Map<string,{x:Node,prev:number[],p:number}>([["s",{x:P.start,prev:[],p:1}]]);let only=0,cnt=0;const lastE=new Map<string,number>();
  while(cur.size){const nx=new Map<string,any>();for(const {x,prev,p} of cur.values()){if(x.done)continue;const n=nat(x),ms=pl(x);const bad=n.filter(m=>!m.child.win&&1+m.child.ses>=D).map(m=>m.car);
    if(ms.length>1){cnt+=p;if(ms.filter(m=>m.child.win).length===1)only+=p}
    if(bad.length&&!bad.some(c=>prev.includes(c))){tot+=p;seg[Math.min(2,Math.floor(3*x.out/P.n))]!+=p;if(!n.some(m=>m.child.win))all+=p}
    let w=n.filter(m=>m.child.win);if(!w.length)w=ms.filter(m=>m.child.win);
    for(const m of w){const k=m.child.id+"|"+bad.join();const e=nx.get(k);if(e)e.p+=p/w.length;else nx.set(k,{x:m.child,prev:bad,p:p/w.length})}}cur=nx}
  return {tot,seg,all,only:only/cnt}};
 // 最後の判断
 let last=0;{const m=new Map<number,number>();const f=(x:Node,l:number):number=>{if(x.done)return l;const n=nat(x);const L=n.some(q=>!q.child.win&&1+q.child.ses>=2)?x.out+1:l;let w=n.filter(q=>q.child.win);if(!w.length)w=pl(x).filter(q=>q.child.win);const k=x.id*100+L;const c=m.get(k);if(c!==undefined)return c;const r=w.reduce((s,q)=>s+f(q.child,L),0)/w.length;m.set(k,r);return r};last=f(P.start,0)}
 const a=run(4),b=run(6),c=run(8);(lv[P.level]??=[]).push([a.tot,b.tot,c.tot,a.all]);
 console.log([P.name,P.n,a.tot.toFixed(1),a.seg.map(v=>v.toFixed(1)).join("/"),b.tot.toFixed(1),c.tot.toFixed(1),a.all.toFixed(1),a.only.toFixed(2),last.toFixed(1)].join("\t"))}
for(const l in lv)console.log("L"+l,"平均 深≥4 / ≥6 / ≥8 / 先頭全部負け:",[0,1,2,3].map(i=>(lv[l]!.reduce((s,v)=>s+v[i]!,0)/5).toFixed(2)).join(" / "));
