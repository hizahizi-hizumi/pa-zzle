// アプリのルール（puzzle/rules.ts と session/session.ts）で全状態をたどる。状態の見分けは（残る車, 色ごとの待機車の定員の並び）。
const G="/tmp/claude-0/s/766909979896/scratchpad/shuttle-parking/alt-scale/frontend/src/games/shuttle-parking/";
const R=await import(G+"puzzle/rules.ts");
const L=await import(G+"puzzle/lot.ts");
const S=await import(G+"session/session.ts");
const PP=await import(G+"problem/problem-pool.ts");
export {R,L,S,PP,G};
export type Move={car:number;child:Node;playable:boolean};
export type Node={id:number;st:any;moves:Move[];win:boolean;prog:number;wait:number;done:boolean;
 raw:number;ses:number;out:number};
export type Prob={name:string;level:number;idx:number;p:any;nodes:Node[];start:Node;n:number;q:string;paths:number[][][];cars:any[];weight:number;seed:string};
export function load(seed:string,level:number,idx:number,weight:number):Prob{
  const {problem:p}=PP.restoreShuttleParkingSeed(seed);
  const cars=p.lot.cars; const n=cars.length;
  const key=(s:any)=>{const by:Record<string,number[]>={};for(const w of s.waitingCars){const c=cars[w.carId];(by[c.color]??=[]).push(c.capacity)}
    return s.parkedCarIds.join(",")+"|"+Object.keys(by).sort().map(k=>k+by[k].join("")).join("/")};
  const map=new Map<string,Node>();const nodes:Node[]=[];
  const get=(s:any):Node=>{const k=key(s);let x=map.get(k);if(x)return x;
    x={id:nodes.length,st:s,moves:[],win:false,prog:s.boardedCount,wait:s.waitingCars.length,done:R.isShuttleParkingCleared(p,s),raw:0,ses:0,out:n-s.parkedCarIds.length};
    map.set(k,x);nodes.push(x);
    for(const c of R.listShuttleParkingExitableCarIds(p,s)){const e=R.exitShuttleParkingCar(p,s,c);if(e.outcome!=="exited")throw 1;x.moves.push({car:c,child:get(e.state),playable:true})}
    // 直後に詰む手は画面が止める: session.ts の定義そのもの
    for(const m of x.moves)m.playable=S.exitShuttleParkingSessionCar(p,s,m.car).outcome==="exited";
    x.win=x.done||x.moves.some(m=>m.child.win);
    x.raw=x.moves.length?1+Math.max(...x.moves.map(m=>m.child.raw)):0;
    const pl=x.moves.filter(m=>m.playable);
    x.ses=pl.length?1+Math.max(...pl.map(m=>m.child.ses)):0;
    if(x.moves.some(m=>m.child.win&&!m.playable))throw new Error("winning move blocked");
    return x};
  const start=get(R.createShuttleParkingInitialState(p));
  const owner=new Map<string,number>();cars.forEach((c:any,i:number)=>{for(const z of L.listShuttleParkingCarCells(c))owner.set(z.row+":"+z.column,i)});
  const paths=cars.map((c:any)=>L.listShuttleParkingCarExitSides(p.lot,c).map((sd:any)=>[...new Set(L.listShuttleParkingPathCells(p.lot,c,sd).map((z:any)=>owner.get(z.row+":"+z.column)).filter((o:any)=>o!==undefined))] as number[]));
  return {name:`L${level}-${idx+1}`,level,idx,p,nodes,start,n,q:p.passengers.join(""),paths,cars,weight,seed};
}
export function loadAll():Prob[]{const out:Prob[]=[];for(const l of [1,2,3,4,5]) PP.listShuttleParkingPoolEntries(String(l)).forEach((e:any,i:number)=>out.push(load(e[0],l,i,e[1])));return out}
export const runs=(q:string)=>q.match(/(.)\1*/g)??[];
/** 方針 = 盤面ごとの、手の確率。先は choose が返した手から一様。 */
export function winRate(P:Prob,choose:(x:Node)=>Move[]):number{
  const memo=new Map<number,number>();
  const v=(x:Node):number=>{if(x.done)return 1;if(!x.win)return 0;const c=memo.get(x.id);if(c!==undefined)return c;
    const o=choose(x);const r=o.length?o.reduce((s,m)=>s+v(m.child),0)/o.length:0;memo.set(x.id,r);return r};
  return v(P.start)}
