// 特徴を1〜3個、辞書順に並べた方針を総当たり（同点は一様）。d=1（先読みなし）と d=3,4（ルールのままの手数。3,4 手以内に必ず詰む手だけ避ける）。
import {loadAll,winRate} from "./engine.ts";import {features} from "./feats.ts";import {writeFileSync} from "node:fs";
const Ps=loadAll();const depth=Number(process.argv[2]??1);
const names=Object.keys([...features(Ps[0]!).values()][0][0].f);
const bestP=Ps.map(()=>({v:0,k:""}));const res:{k:string;w:number[];n:number;s:number}[]=[];
// 局面を手数順に並べて配列化
const data=Ps.map(P=>{const F=features(P);const ids=[...F.keys()].sort((a,b)=>P.nodes[b]!.out-P.nodes[a]!.out);const pos=new Map(ids.map((i,j)=>[i,j]));
 return {root:pos.get(P.start.id)!,sts:ids.map(i=>{let o=F.get(i)!;if(depth>1){const s=o.filter((e:any)=>e.m.child.win||1+e.m.child.raw>depth);if(s.length)o=s}
  return {ch:o.map((e:any)=>e.m.child.done?-2:e.m.child.win?pos.get(e.m.child.id)!:-1),f:names.map(n=>o.map((e:any)=>e.f[n]))}})}});
const val=data.map(d=>new Float64Array(d.sts.length));
function run(keys:number[]){return data.map((d,pi)=>{const V=val[pi]!;
 for(let i=0;i<d.sts.length;i++){const s=d.sts[i]!;let o=s.ch.map((_:any,j:number)=>j);
  for(const k of keys){if(o.length<2)break;const f=s.f[k]!;let b=1e9;for(const j of o)if(f[j]!<b)b=f[j]!;o=o.filter((j:number)=>f[j]===b)}
  let t=0;for(const j of o){const c=s.ch[j]!;t+=c===-2?1:c===-1?0:V[c]!}V[i]=o.length?t/o.length:0}
 return V[d.root]!})}
const N=names.length;
const go=(ks:number[])=>{const w=run(ks);const k=ks.map(i=>names[i]).join(">");res.push({k,w,n:w.filter((v,i)=>Ps[i]!.level>1&&v>=0.3).length,s:w.slice(5).reduce((a,b)=>a+b,0)});w.forEach((v,i)=>{if(v>bestP[i]!.v||(v===bestP[i]!.v&&k.split(">").length<bestP[i]!.k.split(">").length))bestP[i]={v,k}})};
for(let a=0;a<N;a++){go([a]);for(let b=0;b<N;b++)if(b!==a){go([a,b]);for(let c=0;c<N;c++)if(c!==a&&c!==b)go([a,b,c])}}
res.sort((x,y)=>y.n-x.n||y.s-x.s);
const log=[`depth ${depth} 特徴${N} 方針${res.length}`];
log.push("L2以上で0.3以上を取る問題の数の分布: "+JSON.stringify(res.reduce((h:any,r)=>{h[r.n]=(h[r.n]??0)+1;return h},{})));
for(let L=1;L<=3;L++){log.push(`-- 特徴${L}個の方針の上位`);log.push(["k",...Ps.map(p=>p.name)].join("\t"));for(const r of res.filter(r=>r.k.split(">").length===L).slice(0,L===3?25:15))log.push([r.n,r.k,...r.w.map(v=>v.toFixed(2))].join("\t"))}
log.push("-- 問題ごと: 0.3以上の方針の割合（特徴2個以下 / 全部）と最良");
const small=res.filter(r=>r.k.split(">").length<=2);
Ps.forEach((P,i)=>log.push([P.name,(small.filter(r=>r.w[i]!>=.3).length/small.length).toFixed(4),(res.filter(r=>r.w[i]!>=.3).length/res.length).toFixed(4),bestP[i]!.v.toFixed(2),bestP[i]!.k].join("\t")));
writeFileSync(`sweep-d${depth}.txt`,log.join("\n"));console.log(log.join("\n"));
