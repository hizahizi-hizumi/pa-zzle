// 本番ルールの速い写し。check() で rules.ts / session.ts と突き合わせる。
const G="/tmp/claude-0/s/766909979896/scratchpad/shuttle-parking/alt-scale/frontend/src/games/shuttle-parking/";
export const R=await import(G+"puzzle/rules.ts"),L=await import(G+"puzzle/lot.ts"),S=await import(G+"session/session.ts"),PP=await import(G+"problem/problem-pool.ts"),D=await import(G+"problem/generation/duplicates.ts");
export type M={c:number;y:N;ok:boolean};
export type N={id:number;mask:number;w:[number,number][];b:number;out:number;mv:M[];pl:M[];done:boolean;win:boolean;ses:number};
export type P={name:string;level:number;p:any;cars:any[];n:number;q:string;path:number[];nodes:N[];start:N};
export function build(p:any,name="",level=0):P{
 const cars=p.lot.cars,n=cars.length,q=p.passengers.join(""),own=new Map<string,number>();
 cars.forEach((c:any,i:number)=>{for(const z of L.listShuttleParkingCarCells(c))own.set(z.row+":"+z.column,i)});
 const path=cars.map((c:any)=>{const s=L.listShuttleParkingCarExitSides(p.lot,c);if(s.length!==1)throw new Error("side");let m=0;for(const z of L.listShuttleParkingPathCells(p.lot,c,s[0])){const o=own.get(z.row+":"+z.column);if(o!==undefined)m|=1<<o}return m});
 const map=new Map<string,N>(),nodes:N[]=[];
 const get=(mask:number,w:[number,number][],b:number,out:number):N=>{
  const k=mask+"|"+w.map(([c,s])=>cars[c].color+cars[c].capacity+s).sort((a,z)=>a[0]<z[0]?-1:a[0]>z[0]?1:0).join("");
  let x=map.get(k);if(x)return x;x={id:nodes.length,mask,w,b,out,mv:[],pl:[],done:out===n&&!w.length&&b===q.length,win:false,ses:0};map.set(k,x);nodes.push(x);
  if(w.length<p.bayCount)for(let c=0;c<n;c++)if(mask>>c&1&&!(path[c]!&mask)){
   const nw=[...w.map(a=>[...a] as [number,number]),[c,0] as [number,number]];let nb=b;
   while(nb<q.length){const i=nw.findIndex(a=>cars[a[0]].color===q[nb]);if(i<0)break;nw[i]![1]++;nb++;if(nw[i]![1]===cars[nw[i]![0]].capacity)nw.splice(i,1)}
   x.mv.push({c,y:get(mask&~(1<<c),nw,nb,out+1),ok:true})}
  for(const m of x.mv)m.ok=m.y.done||m.y.mv.some(z=>z.y.done||z.y.w.length<p.bayCount);
  x.pl=x.mv.filter(m=>m.ok);x.win=x.done||x.pl.some(m=>m.y.win);x.ses=x.pl.length?1+Math.max(...x.pl.map(m=>m.y.ses)):0;return x};
 const start=get(2**n-1|0,[],0,0);return{name,level,p,cars,n,q,path,nodes,start}}
export const all=(lv=[1,2,3,4,5])=>lv.flatMap(l=>PP.listShuttleParkingPoolEntries(String(l)).map((e:any,i:number)=>build(PP.restoreShuttleParkingSeed(e[0]).problem,`L${l}-${i+1}`,l)));
const toSt=(P:P,x:N)=>({parkedCarIds:P.cars.map((_,i)=>i).filter(i=>x.mask>>i&1),waitingCars:x.w.map(([carId,seatedCount])=>({carId,seatedCount})),boardedCount:x.b});
/** 解けた手順を本番の session で打ち、抜き取りの盤面で出せる車の集合も比べる */
export function check(P:P){let s=S.createShuttleParkingSession(P.p,0),x=P.start;while(!x.done){const m=x.pl.find(m=>m.y.win);if(!m)return"解けない";const a=S.attemptShuttleParkingSessionExit(s,m.c,1);if(a.outcome!=="exited")return"食い違い";s=a.session;x=m.y}
 let bad=0;const step=Math.max(1,Math.floor(P.nodes.length/200));for(let i=0;i<P.nodes.length;i+=step){const y=P.nodes[i]!,st=toSt(P,y);const a=P.cars.map((_,c)=>c).filter(c=>S.exitShuttleParkingSessionCar(P.p,st,c).outcome==="exited").join();if(a!==y.pl.map(m=>m.c).join())bad++}
 return s.status+(bad?` 不一致${bad}`:"")}
const pop=(m:number)=>{let c=0;while(m){m&=m-1;c++}return c};
export const close=(P:P,mask:number,c:number)=>{let s=1<<c,f=[c];while(f.length){const a=f.pop()!;let b=P.path[a]!&mask&~s;while(b){const i=31-Math.clz32(b&-b);b&=b-1;s|=1<<i;f.push(i)}}return s};
/** nat: 先頭色→どれでも。dig: 先頭色→先頭色の車を最も少ない台数で出すための車→どれでも */
export function choose(P:P,kind:"nat"|"dig"|"uni",d:number){return(x:N):M[]=>{let o=x.pl;if(d>0){const s=o.filter(m=>m.y.win||1+m.y.ses>d);if(s.length)o=s}
 if(kind==="uni")return o;const h=P.q[x.b];const a=o.filter(m=>P.cars[m.c].color===h);if(a.length)return a;if(kind==="nat")return o;
 let best=99,set=0;for(let c=0;c<P.n;c++)if(x.mask>>c&1&&P.cars[c].color===h){const s=close(P,x.mask,c),k=pop(s);if(k<best){best=k;set=s}else if(k===best)set|=s}
 const g=o.filter(m=>set>>m.c&1);return g.length?g:o}}
export function winRate(P:P,f:(x:N)=>M[]){const memo=new Map<number,number>();const v=(x:N):number=>{if(x.done)return 1;if(!x.win)return 0;let r=memo.get(x.id);if(r!==undefined)return r;const o=f(x);r=o.length?o.reduce((s,m)=>s+v(m.y),0)/o.length:0;memo.set(x.id,r);return r};return v(P.start)}
/** 自然な手のうち勝ちが残る手を選び続けた道の、負ける手がある局面の期待数（序盤/中盤/後半）と、自然な手の中に負けがある局面 */
export function forks(P:P){const f=choose(P,"nat",0);const pr=new Map<N,number>([[P.start,1]]);const any=[0,0,0],nat=[0,0,0];const dep:[number,number][]=[];let first=0,alive=1;const byOut:N[][]=[];for(const x of P.nodes)(byOut[x.out]??=[]).push(x);
 for(const l of byOut)for(const x of l){const p=pr.get(x);if(!p||x.done)continue;const t=Math.min(2,Math.floor(3*x.out/P.n));if(x.pl.some(m=>!m.y.win))any[t]+=p;const o=f(x);const lose=o.filter(m=>!m.y.win);if(lose.length){nat[t]+=p;for(const m of lose)dep.push([1+m.y.ses,p/lose.length])}
  let w=o.filter(m=>m.y.win);if(!w.length)w=x.pl.filter(m=>m.y.win);for(const m of w)pr.set(m.y,(pr.get(m.y)??0)+p/w.length)}
 dep.sort((a,b)=>a[0]-b[0]);const tot=dep.reduce((s,a)=>s+a[1],0);let a=0,med=0;for(const e of dep){a+=e[1];if(a>=tot/2){med=e[0];break}}return{any,nat,med,deep:tot?dep.filter(e=>e[0]>=5).reduce((s,e)=>s+e[1],0)/tot:0}}
export const rows=(q:string,real:boolean)=>{const big=!real||q.length>55?6:8;let r=1,u=0;for(const g of q.match(/(.)\1*/g)!){const w=g.length===1?8:g.length*big;if(u>0&&u+4+w>288){r++;u=w}else u+=(u?4:0)+w}return r};
