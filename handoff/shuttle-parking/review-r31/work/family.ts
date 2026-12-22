// 「先頭の色の車の道を開ける車」を第一に見る方針の一族と、手で名付けた方針
import {loadAll,winRate} from "./engine.ts";import {byKeys} from "./feats.ts";const Ps=loadAll();
const show=(n:string,k:string[],d=1)=>{const w=Ps.map(P=>winRate(P,byKeys(P,k,d)));console.log([n+(d>1?` +${d}手以内の詰みを避ける`:""),...w.map(v=>v.toFixed(2)),w.filter((v,i)=>i>4&&v>=.3).length].join("\t"));return w};
console.log(["方針",...Ps.map(p=>p.name),"L2以上0.3"].join("\t"));
const named:[string,string[]][]=[
["先頭の色→出すのが早い掘り→一様",["cheapDig"]],["先頭の色ぴったり→掘り→早く満席",["cheapDig","exact","fill"]],["枠を増やさない→乗る人数",["leaves","boards"]],["枠を増やさない→塞ぎ多",["leaves","blocks"]],
["枠の空き→早く満席→塞ぎ多",["wait","fill","blocks"]],["早く満席→塞ぎ多",["fill","blocks"]],["列で早く使う色→塞ぎ多",["first","blocks"]],["塞ぎの多い車から",["blocks","first"]],["奥まで塞ぐ車から",["deps","first"]],
["道が一番開く車から",["opened","first"]],["次に要る色の道を開ける→先頭→掘り",["openHead","cheapDig"]],["次に要る色の道を開ける→枠の空き→塞ぎ多",["openHead","wait","blocks"]],["次に要る色の道を開ける→枠を増やさない→塞ぎ多",["openHead","leaves","blocks"]],["次に要る色の道を開ける→先頭→奥まで塞ぐ",["openHead","direct","deps"]],
["いま出せる車で先まで乗せられる→奥まで塞ぐ",["reach","deps"]],["いま出せる車で先まで乗せられる→枠の空き",["reach","wait"]],["次の先頭車がすぐ出せる→先頭",["dig2","direct","fill"]],["同じ色を2台待たせない→先頭→掘り",["dup","cheapDig"]],["小さい車から",["small","first"]],["大きい車から",["big","first"]]];
for(const d of [1,3,4,6])for(const [n,k] of named)show(n,k,d);
console.log("一族: openHead > {wait,leaves,direct,cheapDig,headDig,first,exact,fits,idle,fill,boards} > {blocks,deps,opened,blocksHead}: 0.3以上の割合");
for(const d of [1,4]){let c=Ps.map(()=>0),t=0;for(const a of ["wait","leaves","direct","cheapDig","headDig","first","exact","fits","idle","fill","boards"])for(const b of ["blocks","deps","opened","blocksHead"]){t++;Ps.forEach((P,i)=>{if(winRate(P,byKeys(P,["openHead",a,b],d))>=.3)c[i]!++})}
console.log("d="+d,t,Ps.map((P,i)=>P.name+":"+(c[i]!/t).toFixed(2)).join(" "))}
