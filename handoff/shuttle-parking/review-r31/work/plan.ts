// 計画する遊び方。A: k手の出し方を全部思い描き、終わりの盤がいちばん良い出し方の1手目を打つ（毎手考え直す）。
// B: 列の r 塊先まで乗せきる出し方のうち、終わりに枠に残る車が最も少ないものを選ぶ（毎手考え直す / 乗せきるまで計画どおり）。
import {loadAll,winRate,type Node,type Prob,type Move} from "./engine.ts";import {features,tools} from "./feats.ts";
const Ps=loadAll();
const cmp=(a:number[],b:number[])=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]!-b[i]!;return 0};
const mobC=new Map<string,number>();
const mob=(P:Prob,x:Node)=>P.p&&x.moves.length;
const evals:Record<string,(P:Prob,x:Node)=>number[]>={
 "枠の空き→乗せた人数":(P,x)=>[x.done?-9:x.wait,-x.prog],
 "乗せた人数→枠の空き":(P,x)=>[-x.prog,x.wait],
 "枠の空き→出せる車の数":(P,x)=>[x.done?-9:x.wait,-mob(P,x),-x.prog],
 "出せる車の数→枠の空き":(P,x)=>[x.done?-99:-mob(P,x),x.wait,-x.prog],
};
function kply(P:Prob,k:number,ev:(P:Prob,x:Node)=>number[]){
 const memo=new Map<string,number[]>();
 const b=(x:Node,d:number):number[]=>{const ky=x.id+":"+d;const c=memo.get(ky);if(c)return c;const ms=x.moves.filter(m=>m.playable);
  // 途中で止まる（詰む）出し方は最悪とみなす
  let r:number[];if(x.done)r=ev(P,x);else if(!ms.length)r=[1e6,1e6,1e6];else if(d===0)r=ev(P,x);else{r=[1e7,0,0];for(const m of ms){const v=b(m.child,d-1);if(cmp(v,r)<0)r=v}}
  memo.set(ky,r);return r};
 return (x:Node)=>{const ms=x.moves.filter(m=>m.playable);const vs=ms.map(m=>b(m.child,k-1));let z=vs[0]!;for(const v of vs)if(cmp(v,z)<0)z=v;return ms.filter((_,i)=>cmp(vs[i]!,z)===0)}}
const H=["方針",...Ps.map(p=>p.name),"L2以上で0.3以上"].join("\t");console.log(H);
const line=(n:string,w:number[])=>console.log([n,...w.map(v=>v.toFixed(2)),w.filter((v,i)=>i>=5&&v>=.3).length].join("\t"));
for(const [n,ev] of Object.entries(evals))for(let k=1;k<=8;k++)line(`A ${n} k=${k}`,Ps.map(P=>winRate(P,kply(P,k,ev))));
// B
function runEnds(q:string){const e:number[]=[];for(let i=1;i<=q.length;i++)if(i===q.length||q[i]!==q[i-1])e.push(i);return e}
const ends2:Record<string,(x:Node,steps:number)=>number[]>={
 "残る車が少ない":(x,s)=>[x.done?0:x.wait],
 "残る車が少ない→手数が少ない":(x,s)=>[x.done?0:x.wait,s],
 "残る車が少ない→出せる車が多い":(x,s)=>[x.done?0:x.wait,-x.moves.length],
 "手数が少ない→残る車が少ない":(x,s)=>[s,x.done?0:x.wait],
};
function planB(P:Prob,r:number,ev:(x:Node,s:number)=>number[],commit:boolean){
 const re=runEnds(P.q);
 const memo=new Map<string,{v:number[],m:Move[]}>();
 const f=(x:Node,t:number):{v:number[],m:Move[]}=>{ // ev は残り手数で加法的なので DP できる（s は x からの手数）
  const ky=x.id+":"+t;const c=memo.get(ky);if(c)return c;let out:{v:number[],m:Move[]};
  if(x.prog>=t)out={v:ev(x,0),m:[]};
  else{const ms=x.moves.filter(m=>m.playable);let best:number[]|null=null;let mm:Move[]=[];
   const si=Object.keys(ends2).length&&ev(x,1).findIndex((q,i)=>q!==ev(x,0)[i]);
   for(const m of ms){const g=f(m.child,t);if(g.v[0]===1e6)continue;const v=[...g.v];if(si>=0)v[si]!+=1;const d=best?cmp(v,best):-1;if(d<0){best=v;mm=[m]}else if(d===0)mm.push(m)}
   out=best?{v:best,m:mm}:{v:[1e6],m:[]}}
  memo.set(ky,out);return out};
 const target=(x:Node)=>{const i=re.findIndex(e=>e>x.prog);return re[Math.min(re.length-1,i+r-1)]!};
 const fall=(x:Node,t:number):Move[]=>{ // 届く計画が無いとき: 近い塊へ目標を下げる
  let i=re.indexOf(t);while(i>=0&&re[i]!>x.prog){const g=f(x,re[i]!);if(g.m.length)return g.m;i--}
  return x.moves.filter(m=>m.playable)};
 const wm=new Map<string,number>();
 const v=(x:Node,t:number):number=>{if(x.done)return 1;if(!x.win)return 0;if(!commit||x.prog>=t)t=target(x);const ky=x.id+":"+t;const c=wm.get(ky);if(c!==undefined)return c;
  const o=fall(x,t);const z=o.length?o.reduce((s,m)=>s+v(m.child,t),0)/o.length:0;wm.set(ky,z);return z};
 return v(P.start,0)}
for(const [n,ev] of Object.entries(ends2))for(const c of [false,true])for(let r=1;r<=8;r++)line(`B ${n} ${c?"計画どおり":"毎手考え直す"} r=${r}塊`,Ps.map(P=>planB(P,r,ev,c)));
