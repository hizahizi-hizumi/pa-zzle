import {readFileSync,readdirSync,writeFileSync} from "node:fs";import {build,PP,choose,winRate,forks,check,D} from "./fast.ts";
const O="/tmp/claude-0/s/766909979896/scratchpad/nat/";
const band:any={1:[-1,.05],2:[.05,.35],3:[.35,.7],4:[.7,.9],5:[.9,1.01]};
// 3手先まで読む人が詰む割合。段の間で重ねない。
const read3:any={1:[-1,.05],2:[-1,.1],3:[.08,.3],4:[.3,.6],5:[.6,1.01]};
const out:any={};
for(const l of [1,2,3,4,5]){const seeds=[...new Set(readdirSync(O).filter(f=>f.startsWith(String(l))&&f.endsWith(".jsonl")).flatMap(f=>readFileSync(O+f,"utf8").trim().split("\n").filter(Boolean).map(s=>JSON.parse(s).seed)))];
 const rs=seeds.map(seed=>{const P=build(PP.restoreShuttleParkingSeed(seed).problem,"",l);const nat=1-winRate(P,choose(P,"nat",0)),r3=1-winRate(P,choose(P,"nat",3)),r5=1-winRate(P,choose(P,"nat",5)),uni=1-winRate(P,choose(P,"uni",0));const h=P.cars.filter(c=>c.orientation==="horizontal").length/P.n;const f=forks(P).any;return{seed,P,nat,r3,r5,uni,h,f}});
 const ok=rs.filter(r=>r.nat>band[l][0]&&r.nat<=band[l][1]&&r.r3>read3[l][0]&&r.r3<=read3[l][1]&&r.h>=.25&&r.h<=.75&&(l>1||r.uni>=.05));
 ok.sort((a,b)=>l===1?a.uni-b.uni:a.r3-b.r3||a.nat-b.nat);const n=ok.length;console.log(`L${l} 候補${rs.length} 通過${n}`);
 const pk=n<=5?ok:[0,1,2,3,4].map(i=>ok[Math.round(i*(n-1)/4)]!);out[l]=pk.map(r=>[r.seed,0]);
 for(const r of pk)console.log(" ",r.P.n+"台",r.P.q.length+"人",`でたらめ${r.uni.toFixed(2)} 自然${r.nat.toFixed(2)} 3手${r.r3.toFixed(2)} 5手${r.r5.toFixed(2)} 横${r.h.toFixed(2)} 分かれ目 序中後 ${r.f.map(x=>x.toFixed(1)).join("/")} ${check(r.P)}`)}
writeFileSync(O+"pool.json",JSON.stringify(out));
