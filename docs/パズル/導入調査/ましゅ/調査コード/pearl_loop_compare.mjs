// 同じ輪から、丸の盤(M)と数字の盤(S)を作り、同じ解き方で比べる。node cmp.mjs 点の横 点の縦 秒 seed
import{setup,blank,patterns,local,D}from'./pearl_loop_solver.mjs';import*as V from'./pearl_loop_solver.mjs';
const[W,H,SEC,SEED]=process.argv.slice(2).map(Number);let seed=SEED;
const R=()=>{seed=(seed*1664525+1013904223)>>>0;let t=seed^seed>>>15;t=Math.imul(t,2246822519)>>>0;t^=t>>>13;return(t>>>0)/4294967296;};
const g=setup(H,W),PT=[];for(let r=0;r<H;r++)for(let c=0;c<W;c++)PT.push(patterns(g,r,c,null));
const EN=[];g.valid.forEach((v,e)=>{if(v)EN[e]=e<g.n?[e,e+1]:[e-g.n,e-g.n+W];});
function rloop(){const h=H-1,w=W-1,a=Array.from({length:h},()=>Array(w).fill(0));const at=(r,c)=>r>=0&&c>=0&&r<h&&c<w?a[r][c]:0;a[R()*h|0][R()*w|0]=1;
 const ring=[[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1]];
 for(let k=0;k<h*w*14;k++){const r=R()*h|0,c=R()*w|0;if(a[r][c])continue;const q=ring.map(([x,y])=>at(r+x,c+y)),n4=q[1]+q[3]+q[5]+q[7];if(!n4||n4>2)continue;let t=0;for(let i=0;i<8;i++)if(!q[i]&&q[(i+1)%8])t++;if(t!==1||n4===2&&R()<.7)continue;a[r][c]=1;}
 const s=blank(g).map(()=>0);for(let r=0;r<H;r++)for(let c=0;c<W;c++){if(c<W-1&&at(r-1,c)!==at(r,c))s[g.id(r,c,1)]=1;if(r<H-1&&at(r,c-1)!==at(r,c))s[g.id(r,c,2)]=1;}return s;}
const cellE=(r,c)=>[g.id(r,c,1),g.id(r+1,c,1),g.id(r,c,2),g.id(r,c+1,2)];
function clues(kind,s){const o=[];if(kind==='S'){for(let r=0;r<H-1;r++)for(let c=0;c<W-1;c++){const es=cellE(r,c),n=es.filter(e=>s[e]===1).length,p=[];for(let b=0;b<16;b++){const v=es.map((_,i)=>b>>i&1);if(v[0]+v[1]+v[2]+v[3]===n)p.push(es.map((e,i)=>[e,v[i]]));}o.push({t:String(n),p});}return o;}
 const on=(r,c,d)=>{const e=g.id(r,c,d);return e>=0&&s[e]===1;};
 for(let r=0;r<H;r++)for(let c=0;c<W;c++){const p=[0,1,2,3].filter(d=>on(r,c,d));if(p.length!==2)continue;const nx=p.map(d=>on(r+D[d][0],c+D[d][1],d)),st=p[0]%2===p[1]%2;const t=st?(nx[0]&&nx[1]?'':'W'):(nx[0]&&nx[1]?'B':'');if(t)o.push({t,i:r*W+c,p:patterns(g,r,c,t)});}return o;}
const roots=s=>{const f=[...Array(g.n).keys()],F=x=>{while(f[x]!==x)x=f[x]=f[f[x]];return x;};let closed=0,L=[];for(let e=0;e<g.E;e++)if(s[e]===1){L.push(e);const[a,b]=EN[e].map(F);if(a===b)closed++;else f[a]=b;}return{F,closed,L};};
const sat=(P,s)=>P.every(p=>p.some(o=>o.every(([e,v])=>s[e]===v)));
function early(P,s){const{F,closed,L}=roots(s);if(!L.length)return 0;const one=new Set(L.map(e=>F(EN[e][0]))).size===1;
 const fin=x=>{const t=s.map((v,e)=>v===1||e===x?1:0);return one&&sat(P,t);};
 if(closed){if(closed>1||!fin(-1))return null;let any=0;s.forEach((v,e)=>{if(v<0){s[e]=0;any=1;}});return any;}
 let any=0;for(let e=0;e<g.E;e++)if(s[e]<0){const[a,b]=EN[e].map(F);if(a===b&&!fin(e)){s[e]=0;any=1;}}return any;}
function prop(P,s,lv){for(;;){if(local(g,P,s)===null)return false;if(lv<2)return true;const b=early(P,s);if(b===null)return false;if(!b)return true;}}
const done=s=>s.every(x=>x>=0);
function count(P,s0,b){const s=s0.slice();if(b.n--<0)return 9;if(!prop(P,s,2))return 0;if(done(s))return s.includes(1)?1:0;let e=s.findIndex(x=>x<0);const deg=Array(g.n).fill(0);s.forEach((v,i)=>{if(v===1)for(const k of EN[i])deg[k]++;});for(let i=0;i<g.E;i++)if(s[i]<0&&EN[i].some(k=>deg[k]===1)){e=i;break;}
 let n=0;for(const v of[1,0]){const t=s.slice();t[e]=v;n+=count(P,t,b);if(n>1)return n;}return n;}
// 手がかり1つの場合分け: その手がかりの並びを1つずつ当て、触れる点の決まりで行き詰まらない並びに共通する辺を決める
function cases(P,cl,s){let any=0;for(const c of cl){c.pt??=[...new Set(c.p.flat().flatMap(y=>EN[y[0]]))].map(k=>PT[k]);const L=[];
 for(const o of c.p){if(o.some(([e,v])=>s[e]>=0&&s[e]!==v))continue;const t=s.slice();for(const[e,v]of o)t[e]=v;if(local(g,c.pt,t)!==null)L.push(t);}
 if(!L.length)return null;for(let e=0;e<g.E;e++)if(s[e]<0&&L[0][e]>=0&&L.every(t=>t[e]===L[0][e])){s[e]=L[0][e];any=1;}}return any;}
function solve(P,cl,s,cs,lp){for(;;){if(local(g,P,s)===null)return null;if(lp){const b=early(P,s);if(b===null)return null;if(b)continue;}if(cs){const b=cases(P,cl,s);if(b===null)return null;if(b)continue;}return s;}}
const mk=cl=>[...PT,...cl.map(x=>x.p)],lin=s=>s.filter(x=>x===1).length;
function look(P,s){let k=0;for(;;){if(!prop(P,s,2))return[-9,s];if(done(s))return[k,s];let hit=0;for(let e=0;e<g.E&&!hit;e++)if(s[e]<0)for(const v of[1,0]){const t=s.slice();t[e]=v;if(!prop(P,t,2)){s[e]=1-v;k++;hit=1;break;}}if(!hit)return[-1,s];}}
let wrong=0,wrongM=0;const chk=(x,sol)=>{x.forEach((v,e)=>{if(v>=0&&v!==sol[e])wrong++;});};
function measure(cl,tot,sol){const P=mk(cl),q={};let fl=blank(g),any=0,ln=0,xs=0;for(const c of cl){const s=blank(g);local(g,PT,s);cases(PT,[c],s);const z=blank(g);local(g,PT,z);let h=0;s.forEach((v,e)=>{if(v>=0&&z[e]<0){h=1;if(v===1){ln++;fl[e]=1;}else xs++;}});any+=h;}
 q.n=cl.length;q.speak=any/cl.length;q.alone=lin(fl)/tot;q.lineShare=ln/(ln+xs||1);
 const a=blank(g);local(g,cl.map(x=>x.p),a);q.cluesOnly=lin(a)/tot;
 const b=blank(g);prop(P,b,1);q.local=lin(b)/tot;const j=solve(P,cl,blank(g),1,0);q.joint=lin(j)/tot;chk(j,sol);chk(b,sol);const c=blank(g);prop(P,c,2);q.loop=lin(c)/tot;q.jloop=lin(solve(P,cl,blank(g),1,1))/tot;const[k,d]=look(P,blank(g));chk(c,sol);chk(d,sol);chk(solve(P,cl,blank(g),1,1),sol);q.guess=k;q.look=lin(d)/tot;
 const E=cl.map(x=>new Set(x.p.flat().map(y=>y[0])));q.reach=E.reduce((t,x)=>t+x.size,0)/cl.length;q.touch=E.reduce((t,x,i)=>t+E.filter((y,j)=>j!==i&&[...x].some(e=>y.has(e))).length,0)/cl.length;
 if(cl[0].t==='B'||cl[0].t==='W')q.black=cl.filter(x=>x.t==='B').length/cl.length;return q;}
const out={UM:[],US:[],EM:[],ES:[]};let tried=0,esM=0,esS=0,noM=0,noS=0;const t0=Date.now();
while(Date.now()-t0<SEC*1000){const s=rloop();const tot=lin(s);if(tot<H*W*.5)continue;tried++;const full={M:clues('M',s),S:clues('S',s)};
 const uq=cl=>cl.length>0&&count(mk(cl),blank(g),{n:3000})===1,es=cl=>{const z=cl.length>0?solve(mk(cl),cl,blank(g),1,1):null;return z!==null&&done(z);};
 const m=uq(full.M),n=uq(full.S);if(!m)noM++;if(!n)noS++;if(!m||!n)continue;if(es(full.M))esM++;if(es(full.S))esS++;
 for(const[mode,ok]of[['U',uq],['E',es]]){if(!es(full.M)||!es(full.S))if(mode==='E')continue;const pair={};for(const k of['M','S']){let cl=full[k].slice();for(const x of full[k].map(x=>[R(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])){const c2=cl.filter(y=>y!==x);if(ok(c2))cl=c2;}if(k==='M'){const G=Array.from({length:H},()=>Array(W).fill('.'));for(const x of cl)G[x.i/W|0][x.i%W]=x.t;const vs=V.setup(H,W);if(V.count(vs,G,V.build(vs,G),V.blank(vs),2,{n:20000})!==1)wrongM++;}pair[k]=measure(cl,tot,s);}
  out[mode+'M'].push(pair.M);out[mode+'S'].push(pair.S);}}
const pc=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(p*a.length))]:null;};
console.log('黒が無い盤',['UM','EM'].map(k=>out[k].filter(x=>x.black===0).length+'/'+out[k].length));for(const m of['U','E']){const A=out[m+'M'],B=out[m+'S'];console.log(m,'手がかり1つで決まる線の割合が丸>数字',A.filter((x,i)=>x.alone>B[i].alone).length,'/',A.length);}console.log(JSON.stringify({W,H,SEED,tried,noM,noS,wrong,wrongM,esM,esS}));
for(const[k,v]of Object.entries(out)){console.log(k,v.length,'手がかり1つで1本以上決まる盤',v.filter(x=>x.speak>0).length);for(const f of['n','black','speak','lineShare','alone','cluesOnly','local','joint','loop','jloop','look','guess','reach','touch']){const a=v.map(x=>x[f]).filter(x=>x!==undefined);if(a.length)console.log('  ',f,[.1,.5,.9].map(p=>+pc(a,p).toFixed(2)).join('/'),['local','joint','loop','jloop','look'].includes(f)?'完成 '+a.filter(x=>x>=1).length:'');}}
