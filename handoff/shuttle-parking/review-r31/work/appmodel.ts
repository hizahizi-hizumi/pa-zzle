// アプリの中の難易度の判定・12の素朴な規則×同点7通りを、今の問題集にそのまま当てる
import {loadAll,G} from "./engine.ts";
const A=await import(G+"problem/difficulty-analysis.ts"),D=await import(G+"difficulty.ts"),N=await import(G+"problem/generation/naive-rules.ts"),SG=await import(G+"puzzle/state-game.ts"),SC=await import(G+"score.ts"),GN=await import(G+"problem/generator.ts");
const Ps=loadAll();const cnt:Record<string,number>={};
for(const P of Ps){const a=A.analyzeShuttleParkingDifficulty(P.p,D.SHUTTLE_PARKING_ANALYSIS_LEVEL_WEIGHTS);const s=D.assessShuttleParkingDifficulty(a);
 const f=a.features;const b=Object.entries(f.bestRules).sort((x:any,y:any)=>y[1]-x[1]).slice(0,3).map(([k,v])=>k+":"+v).join(" ");
 for(const [k,v] of Object.entries(f.bestRules))if((v as number)>=.3&&P.level>1)cnt[k]=(cnt[k]??0)+1;
 console.log(P.name,JSON.stringify(s),"保存の重さ",P.weight,"今の分析の重さ",f.headFirst.best.minimum+"-"+f.headFirst.best.maximum,"free",f.freePathMinimumWeight,"| 規則の最良",b,"| 基準時間",SC.calculateShuttleParkingSpeedFullScoreMs({carCount:P.n,passengerCount:P.q.length,trapWeight:P.weight})/1000,"| 生成条件外:",GN.listShuttleParkingGenerationMismatches(P.p).join("・"))}
console.log("L2以上で0.3以上の問題数（規則ごと、同点は最良）",cnt);
