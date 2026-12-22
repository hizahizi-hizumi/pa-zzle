import {loadAll,runs,winRate,G} from "./engine.ts";
const D=await import(G+"puzzle/state-game.ts");
for(const P of loadAll()){
  const g=new D.AnalysisGame(P.p);
  if(g.wins(g.start)!==P.start.win)throw 1;
  const col=new Set(P.cars.map((c:any)=>c.color)).size;
  const cells=P.cars.reduce((s:number,c:any)=>s+c.capacity,0);
  const caps=[2,3,4,5].map(k=>P.cars.filter((c:any)=>c.capacity===k).length).join("/");
  const mb=D.findShuttleParkingMinimumBays(P.p);
  const u=winRate(P,x=>x.moves.filter(m=>m.playable));
  const w=P.nodes.filter(x=>x.win).length;
  console.log(P.name,P.p.lot.size+"x"+P.p.lot.size,"sides",P.p.lot.openSides.join(","),"cars",P.n,"pax",P.q.length,"col",col,"cap",caps,"fill",(cells/P.p.lot.size**2).toFixed(2),"runs",runs(P.q).length,"minBays",mb,"states",P.nodes.length,"win",w,"rand",u.toExponential(2),"weight",P.weight,"startMoves",P.start.moves.length,"winning",P.start.moves.filter(m=>m.child.win).length)
}
