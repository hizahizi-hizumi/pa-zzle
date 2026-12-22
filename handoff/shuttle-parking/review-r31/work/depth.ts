import {loadAll,winRate} from "./engine.ts";import {byKeys,features} from "./feats.ts";
const Ps=loadAll();
const bases:Record<string,string[]>={"先頭→最安掘り→残り":["cheapDig"],"先頭→掘り→残り":["headDig"],"先頭だけ":["direct"],"先頭→最安掘り→早く満席":["cheapDig","fill"],"先頭→最安掘り→小":["cheapDig","small"],"先頭→最安掘り→大":["cheapDig","big"],"先頭→最安掘り→塞ぎ多":["cheapDig","blocks"],"先頭ぴったり→最安掘り":["cheapDig","exact"],"全部一様":[],"枠が埋まらない":["wait","boards"],"早く満席":["fill"]};
for(const len of ["raw","ses"] as const){console.log("== 詰みまでの手数の数え方",len==="raw"?"ルールのまま":"画面で打てる手だけ");
 console.log(["方針",...Ps.map(p=>p.name)].join("\t"));
 for(const [n,k] of Object.entries(bases)){
  console.log([n,...Ps.map(P=>{for(let d=1;d<=30;d++)if(winRate(P,byKeys(P,k,d,len))>0.999999)return d;return "-"})].join("\t"))}}
console.log("== 先頭→最安掘り→残り の勝率、d別（ルールのまま）");
for(let d=1;d<=13;d++)console.log([d,...Ps.map(P=>winRate(P,byKeys(P,["cheapDig"],d)).toFixed(2))].join("\t"));
