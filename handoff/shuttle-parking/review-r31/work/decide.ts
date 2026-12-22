// 判断の数と位置・消化試合・罠を否定するのに要る盤面の数・詰んで戻す遊び方の罠の回数
import {loadAll,type Node,type Prob,type Move} from "./engine.ts";import {features,byKeys} from "./feats.ts";
const Ps=loadAll();
const thr:Record<number,number>={1:2,2:4,3:5,4:7,5:9};
console.log(["問題","台","最初に分かれる手目","罠(深≥3)に出会う判断:最小/平均","うち素朴候補の中:平均","その位置:序/中/後(平均の個数)","最も深い罠の位置(平均手目/台)","分かれなくなる手目(平均)","消化割合","1択の割合","否定に要る盤面(最深罠,中央値)","同:幅(手の数の平均)","素朴d3の罠回数(戻し)","d5"].join("\t"));
for(const P of Ps){
 const F=features(P);
 const pl=(x:Node)=>x.moves.filter(m=>m.playable);
 // 必ず勝つ盤面（どう打っても勝つ）
 const auto=new Map<number,boolean>();const isAuto=(x:Node):boolean=>{const c=auto.get(x.id);if(c!==undefined)return c;const r=x.done||(x.win&&pl(x).every(m=>isAuto(m.child)));auto.set(x.id,r);return r};
 const isDead=(m:Move)=>!m.child.win;
 const trapDepth=(m:Move)=>1+m.child.ses;
 const nat=(x:Node)=>byKeys(P,["headDig"])(x);
 const info=new Map<number,any>();
 for(const x of P.nodes)if(x.win&&!x.done){const ms=pl(x),n=nat(x);const lose=ms.filter(isDead),nl=n.filter(isDead);
  info.set(x.id,{multi:ms.length,split:lose.length>0,deep:lose.some(m=>trapDepth(m)>=3),nat:nl.some(m=>trapDepth(m)>=3),max:Math.max(0,...nl.map(trapDepth)),maxAll:Math.max(0,...lose.map(trapDepth))})}
 // 勝つ手を（素朴候補を優先し）一様に選ぶ人の道の上の期待値
 const dist=new Map<number,number>([[P.start.id,1]]);const order=[...P.nodes].filter(x=>x.win).sort((a,b)=>a.out-b.out);
 let deep=0,natc=0,seg=[0,0,0],one=0,moves=0,autoAt=0,first=1e9,dp=0,dw=0;
 const refN:number[]=[],refW:number[]=[];
 const size=(x:Node)=>{const s=new Set<number>(),st=[x];let b=0,c=0;while(st.length){const y=st.pop()!;if(s.has(y.id))continue;s.add(y.id);const z=pl(y);if(z.length){b+=z.length;c++}for(const m of z)st.push(m.child)}return [s.size,c?b/c:0]};
 const gmax=Math.max(...[...info.values()].map(i=>i.max));
 for(const x of order){const w=dist.get(x.id)??0;if(!w||x.done)continue;const i=info.get(x.id);
  if(i.split)first=Math.min(first,x.out+1);
  if(i.deep){deep+=w}
  if(i.nat){natc+=w;seg[Math.min(2,Math.floor(3*x.out/P.n))]!+=w}
  moves+=w;if(i.multi===1)one+=w;
  let c=nat(x).filter(m=>m.child.win);if(!c.length)c=pl(x).filter(m=>m.child.win);
  for(const m of c){dist.set(m.child.id,(dist.get(m.child.id)??0)+w/c.length)
    if(!isAuto(x)&&isAuto(m.child))autoAt+=w/c.length*(x.out+1)}
  if(i.max>=thr[P.level]!){for(const m of nat(x).filter(isDead))if(trapDepth(m)>=thr[P.level]!){const [s,b]=size(m.child);refN.push(s);refW.push(b)}}
  if(i.max>=thr[P.level]!){dp+=w*(x.out+1);dw+=w}
 }
 const mn=new Map<number,number>();const minD=(x:Node):number=>{if(x.done)return 0;const c=mn.get(x.id);if(c!==undefined)return c;const r=(info.get(x.id).nat?1:0)+Math.min(...pl(x).filter(m=>m.child.win).map(m=>minD(m.child)));mn.set(x.id,r);return r};
 // 詰むまで素朴に続け、罠の前へ戻って別の手を試す人の罠の回数。d 手以内に必ず詰む手は避ける
 const traps=(d:number)=>{const ch=byKeys(P,["cheapDig"],d,"ses");const memo=new Map<number,number>();
  const E=(x:Node):number=>{if(x.done)return 0;const c=memo.get(x.id);if(c!==undefined)return c;
   // 候補の列: 素朴の候補→残り。罠と分かった手は外す
   const tiers=[ch(x),pl(x)];const rec=(ex:Set<number>):number=>{let o:Move[]=[];for(const t of tiers){o=t.filter(m=>!ex.has(m.car));if(o.length)break}
     return o.reduce((s,m)=>s+(m.child.win?E(m.child):1+rec(new Set([...ex,m.car]))),0)/o.length};
   const r=rec(new Set());memo.set(x.id,r);return r};return E(P.start)};
 refN.sort((a,b)=>a-b);
 console.log([P.name,P.n,first,`${minD(P.start)}/${deep.toFixed(1)}`,natc.toFixed(1),seg.map(v=>v.toFixed(1)).join("/"),dw?`${(dp/dw).toFixed(1)}(${dw.toFixed(1)}回)`:"-",autoAt.toFixed(1),((P.n-autoAt)/P.n).toFixed(2),(one/moves).toFixed(2),refN.length?`${refN[refN.length>>1]}(最大${refN.at(-1)})`:"-",refW.length?(refW.reduce((a,b)=>a+b,0)/refW.length).toFixed(1):"-",traps(3).toFixed(1),traps(5).toFixed(1)].join("\t"));
}
