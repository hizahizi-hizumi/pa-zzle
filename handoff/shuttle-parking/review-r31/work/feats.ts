import type {Prob,Node,Move} from "./engine.ts";
// 人が盤と列を見て分かる量だけで作る特徴。小さいほど先に選ぶ、に向きをそろえる。
const cache=new WeakMap<Prob,Map<number,any>>();
export type F=Record<string,number>;
export function tools(P:Prob){
  const col=P.cars.map((c:any)=>c.color),cap=P.cars.map((c:any)=>c.capacity);
  const parked=(x:Node)=>new Set<number>(x.st.parkedCarIds);
  /** c を出すのに出す車（c を含む）の最も少ない組 */
  const close=(pk:Set<number>,c:number):Set<number>=>{let best:Set<number>|null=null;
    for(const path of P.paths[c]!){const s=new Set<number>([c]);const st=path.filter(o=>pk.has(o));
      while(st.length){const b=st.pop()!;if(s.has(b))continue;s.add(b);let bp:number[]|null=null;for(const q of P.paths[b]!){const z=q.filter(o=>pk.has(o));if(!bp||z.length<bp.length)bp=z}st.push(...bp!)}
      if(!best||s.size<best.size)best=s}return best!};
  const exitable=(pk:Set<number>)=>[...pk].filter(c=>P.paths[c]!.some(q=>q.every(o=>!pk.has(o))));
  const free=(x:Node)=>{const f:Record<string,number>={};for(const w of x.st.waitingCars)f[col[w.carId]]=(f[col[w.carId]]??0)+cap[w.carId]-w.seatedCount;return f};
  return {col,cap,parked,close,exitable,free}}
export function features(P:Prob){
  let m=cache.get(P);if(m)return m;m=new Map();cache.set(P,m);
  const T=tools(P),{col,cap}=T,q=P.q,Q=q.length;
  for(const x of P.nodes){ if(!x.win||x.done)continue;
    const pk=T.parked(x),head=q[x.prog]!,fr=T.free(x),ex=new Set(T.exitable(pk));
    let runEnd=x.prog;while(runEnd<Q&&q[runEnd]===head)runEnd++;const runLen=runEnd-x.prog;
    const heads=[...pk].filter(c=>col[c]===head);
    const cl=new Map([...pk].map(c=>[c,T.close(pk,c)]));
    const hc=heads.map(c=>({c,s:cl.get(c)!}));const mn=Math.min(...hc.map(h=>h.s.size));
    const cheap=new Set<number>();for(const h of hc)if(h.s.size===mn)for(const o of h.s)cheap.add(o);
    const anyHead=new Set<number>();for(const h of hc)for(const o of h.s)anyHead.add(o);
    // 掘った最安の先頭車: 途中の車が列の近くで使える色のほうを選ぶ
    const nextIdx=(c:string,from:number)=>{const i=q.indexOf(c,from);return i<0?999:i};
    const out:{m:Move;f:F}[]=[];
    for(const mv of x.moves){ if(!mv.playable)continue; const c=mv.car,y=mv.child;
      const pk2=T.parked(y);const ex2=T.exitable(pk2);const opened=ex2.filter(o=>!ex.has(o));
      const h2=y.done?"":q[y.prog]!;
      const direct=col[c]===head;
      const need=(fr[col[c]]??0)+cap[c];let seen=0,fill=999;for(let i=x.prog;i<Q;i++)if(q[i]===col[c]&&++seen===need){fill=i;break}
      const blockedBy=[...pk].filter(o=>o!==c&&!ex.has(o)&&P.paths[o]!.some(p=>p.includes(c)));
      const deps=[...pk].filter(o=>o!==c&&cl.get(o)!.has(c));
      const fr2=T.free(y);const idle=Object.values(fr2).reduce((a,b)=>a+b,0);
      const seats2=(co:string)=>(fr2[co]??0)+ex2.filter(o=>col[o]===co).reduce((a,o)=>a+cap[o],0);
      // 出した後、いま出せる車だけで先頭から何人まで乗せられるか（枠の数は見ない）
      const sup:Record<string,number>={};for(const co of new Set(col))sup[co as string]=seats2(co as string);let reach=y.prog;while(reach<Q&&sup[q[reach]!]!>0){sup[q[reach]!]!--;reach++}
      // 出した後に、先頭の色の車を出すのに要る台数
      const dig2=y.done?0:Math.min(...[...pk2].filter(o=>col[o]===h2).map(o=>T.close(pk2,o).size));
      const same=x.st.waitingCars.some((w:any)=>col[w.carId]===col[c]);
      out.push({m:mv,f:{
        direct:direct?0:1, cheapDig:direct?0:cheap.has(c)?1:2, headDig:direct?0:anyHead.has(c)?1:2,
        wait:y.wait, boards:-(y.prog-x.prog), leaves:(y.wait<=x.wait)?0:1,
        fill, first:direct?0:nextIdx(col[c],x.prog), opened:-opened.length, openHead:opened.some(o=>col[o]===h2)?0:1,
        openNext:Math.min(999,...opened.map(o=>nextIdx(col[o],x.prog))),
        blocks:-blockedBy.length, deps:-deps.length, small:cap[c], big:-cap[c],
        exact:direct?Math.abs(runLen-cap[c]):50, fits:direct&&cap[c]<=runLen?0:1,
        mob:-ex2.length, colors:-new Set(ex2.map(o=>col[o])).size, idle, reach:-reach, dig2, dup:same?1:0,
        blocksHead:-blockedBy.filter(o=>col[o]===head).length,
        headReady:dig2<=1?0:1, digFits:y.done||dig2<=P.p.bayCount-y.wait?0:1,
      }})}
    m.set(x.id,out)}
  return m}
export function byKeys(P:Prob,keys:string[],depth=0,len:"raw"|"ses"="raw"){const F=features(P);
  return (x:Node):Move[]=>{let o=F.get(x.id)!;
    if(depth>1){const s=o.filter((e:any)=>e.m.child.win||1+e.m.child[len]>depth);if(s.length)o=s}
    for(const k of keys){if(o.length<2)break;let b=1e9;for(const e of o)if(e.f[k]<b)b=e.f[k];o=o.filter((e:any)=>e.f[k]===b)}
    return o.map((e:any)=>e.m)}}
