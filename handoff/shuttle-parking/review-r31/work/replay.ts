// 方針の手順を、本番の session の関数だけで打ち直して確かめる（同点は車の番号順。勝率1.00の問題は同点に関係なく勝つ）
import {loadAll,S,winRate,type Node} from "./engine.ts";import {byKeys} from "./feats.ts";
const Ps=loadAll();const lab=(P:any,c:number)=>{const k=P.cars[c];return `${k.color}${k.capacity}@${k.row+1}行${k.column+1}列`};
for(const [name,keys] of [["L2-3",["openHead","wait","blocks"]],["L3-2",["openHead","wait","blocks"]],["L5-1",["openHead","wait","blocks"]],["L5-5",["openHead","wait","blocks"]],["L5-2",["openHead","direct","deps"]],["L4-2",["opened","first"]]] as [string,string[]][]){
 const P=Ps.find(p=>p.name===name)!;const ch=byKeys(P,keys);let s=S.createShuttleParkingSession(P.p,0),x:Node=P.start;const seq:string[]=[];
 while(s.status==="playing"){const m=ch(x)[0];if(!m)break;const a=S.attemptShuttleParkingSessionExit(s,m.car,1000);if(a.outcome!=="exited")throw new Error(a.outcome);s=a.session;x=m.child;seq.push(lab(P,m.car))}
 console.log(name,keys.join(">"),"勝率",winRate(P,ch).toFixed(2),"結果",s.status,"罠",s.trapCount,"手",s.exitCount,"\n  ",seq.join(" → "))}
