// 詰んだら罠の前へ戻して（罠の車は外して）続ける人の罠の回数。と、負けを確率で見落とす人。
import {loadAll,G,type Node,type Prob,type Move} from "./engine.ts";import {byKeys} from "./feats.ts";
const Ps=loadAll();const pl=(x:Node)=>x.moves.filter(m=>m.playable);
const avg=(w:number[])=>[1,2,3,4,5].map(l=>(w.filter((_,i)=>Ps[i]!.level===l).reduce((a,b)=>a+b,0)/5).toFixed(2)).join(" / ");
const out=(n:string,w:number[])=>console.log([n,...w.map(v=>v.toFixed(1)),"平均L1..L5 "+avg(w)].join("\t"));
console.log(["遊び方",...Ps.map(p=>p.name)].join("\t"));
// アプリと同じ: 出した直後に出せる車が無い手は罠に数えない
const cost=(m:Move)=>pl(m.child).length?1:0;
function rewind(P:Prob,keys:string[],d:number){const ch=byKeys(P,keys,d,"ses");const memo=new Map<number,number>();
 const E=(x:Node):number=>{if(x.done)return 0;const c=memo.get(x.id);if(c!==undefined)return c;const t=[ch(x),pl(x)];
  const rec=(ex:number[]):number=>{let o:Move[]=[];for(const q of t){o=q.filter(m=>!ex.includes(m.car));if(o.length)break}
   return o.reduce((s,m)=>s+(m.child.win?E(m.child):cost(m)+rec([...ex,m.car].sort((a,b)=>a-b))),0)/o.length};
  const r=rec([]);memo.set(x.id,r);return r};return E(P.start)}
for(const [n,k] of [["先頭→最安掘り",["cheapDig"]],["枠の空き→乗る人数",["wait","boards"]],["次に要る色の道→枠→塞ぎ多",["openHead","wait","blocks"]],["一様",[]]] as [string,string[]][])
 for(const d of [1,2,3,4,5,6,8])out(`${n} 画面で打てる${d}手以内の詰みを避ける`,Ps.map(P=>rewind(P,k,d)));
// 見落とし: 深さ k の負け（画面で打てる手で最長 k 手後に止まる）に気づく確率 r^(k-1)。または 調べる盤面の数 s に対し min(1,K/s)
const size=(P:Prob)=>{const m=new Map<number,number>();return (x:Node)=>{let c=m.get(x.id);if(c!==undefined)return c;const s=new Set<number>(),st=[x];while(st.length){const y=st.pop()!;if(s.has(y.id))continue;s.add(y.id);for(const z of pl(y))st.push(z.child)}m.set(x.id,s.size);return s.size}};
function soft(P:Prob,see:(m:Move)=>number,mode:"win"|"traps"){const nat=byKeys(P,["cheapDig"]);const memo=new Map<number,number>();
 const E=(x:Node):number=>{if(x.done)return mode==="win"?1:0;const c=memo.get(x.id);if(c!==undefined)return c;const all=pl(x),n=new Set(nat(x));const lose=all.filter(m=>!m.child.win);const pr=lose.map(see);
  const rm=new Map<string,number>();const rec=(ex:Set<number>):number=>{const rk=[...ex].sort((a,b)=>a-b).join();const h=rm.get(rk);if(h!==undefined)return h;let tot=0;const L=lose.filter(m=>!ex.has(m.car)),q=L.map(m=>pr[lose.indexOf(m)]!);
   for(let b=0;b<1<<L.length;b++){let p=1;const seen=new Set(ex);L.forEach((m,i)=>{if(b>>i&1){p*=q[i]!;seen.add(m.car)}else p*=1-q[i]!});if(!p)continue;
    let o=all.filter(m=>n.has(m)&&!seen.has(m.car));if(!o.length)o=all.filter(m=>!seen.has(m.car));
    tot+=p*o.reduce((s,m)=>s+(m.child.win?E(m.child):mode==="win"?0:cost(m)+rec(new Set([...ex,m.car]))),0)/o.length}
   rm.set(rk,tot);return tot};
  const r=rec(new Set());memo.set(x.id,r);return r};return E(P.start)}
for(const r of [.95,.9,.8,.7]){const s=(m:Move)=>r**m.child.ses;const w=Ps.map(P=>soft(P,s,"win"));console.log([`気づく確率 ${r}^(深さ-1) 罠なし率`,...w.map(v=>v.toFixed(2)),"平均 "+avg(w)].join("\t"));out(`同 罠の回数`,Ps.map(P=>soft(P,s,"traps")))}
for(const K of [5,10,20,40]){const w=Ps.map(P=>{const z=size(P);return soft(P,m=>Math.min(1,K/z(m.child)),"win")});console.log([`${K}盤面まで調べる 罠なし率`,...w.map(v=>v.toFixed(2)),"平均 "+avg(w)].join("\t"));out("同 罠の回数",Ps.map(P=>{const z=size(P);return soft(P,m=>Math.min(1,K/z(m.child)),"traps")}))}
// アプリの deepDig / deepCommit を同点の選び方ごとに
const N=await import(G+"problem/generation/naive-rules.ts"),SG=await import(G+"puzzle/state-game.ts");
const Gs=Ps.map(P=>new SG.AnalysisGame(P.p));
for(const r of ["deepDig","deepCommit"])for(const t of N.SHUTTLE_PARKING_TIE_BREAKS){const w=Gs.map(g=>N.measureShuttleParkingRuleWinProbability(g,r,t));console.log([r+"/"+t,...w.map(v=>v.toFixed(2)),w.filter((v,i)=>i>4&&v>=.3).length].join("\t"))}
