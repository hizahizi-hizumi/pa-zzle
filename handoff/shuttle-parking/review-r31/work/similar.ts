import {loadAll,runs,G} from "./engine.ts";const D=await import(G+"problem/generation/duplicates.ts");
const Ps=loadAll();
for(const P of Ps)console.log(P.name,runs(P.q).map((r:any)=>r[0]+r.length).join(" "),"| 長さ1-2の塊",runs(P.q).filter((r:any)=>r.length<=2).length,"| 後ろ半分の塊",(()=>{let s=0,c=0;for(const r of runs(P.q)){s+=r.length;if(s>P.q.length/2)c++}return c})());
console.log("同じレベルの車の共有（回転・反転込み、最大）");
for(const l of [1,2,3,4,5]){const L=Ps.filter(p=>p.level===l);const o:string[]=[];for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)o.push(`${i+1}-${j+1}:${D.countSharedShuttleParkingCars(L[i]!.p,L[j]!.p)}`);console.log("L"+l,o.join(" "))}
// 盤の絵
for(const P of Ps){const n=P.p.lot.size;const g=Array.from({length:n},()=>Array(n).fill(" ."));P.cars.forEach((c:any,i:number)=>{for(let k=0;k<c.capacity;k++){const r=c.row+(c.orientation==="vertical"?k:0),q=c.column+(c.orientation==="horizontal"?k:0);g[r]![q]=c.color+(c.orientation==="vertical"?"^":">")}});console.log("\n"+P.name+"\n"+g.map(r=>r.join(" ")).join("\n"))}
