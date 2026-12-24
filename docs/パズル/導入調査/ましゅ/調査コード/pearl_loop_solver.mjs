// 辺: h[r][c] = (r,c)-(r,c+1), v[r][c] = (r,c)-(r+1,c). 値 -1 不明 / 0 なし / 1 線
export const D=[[-1,0],[0,1],[1,0],[0,-1]];
export function mk(H,W){const n=H*W;const id=(r,c,d)=>{const[a,b]=D[d];const r2=r+a,c2=c+b;if(r<0||c<0||r>=H||c>=W||r2<0||c2<0||r2>=H||c2>=W)return -1;
 if(d===1)return r*W+c;if(d===3)return r*W+c-1;if(d===2)return n+r*W+c;return n+(r-1)*W+c;};return{H,W,n,E:2*n,id};}
const ST=[[],[0,2],[1,3],[0,1],[1,2],[2,3],[3,0]];
export function patterns(g,r,c,t){ // 丸1個の局所の並び: [[edge,val],...]
 const out=[];for(const p of ST){if(t&&!p.length)continue;const straight=p.length&&p[0]%2===p[1]%2;if(t==='W'&&!straight)continue;if(t==='B'&&straight)continue;
  const base=[0,1,2,3].map(d=>[g.id(r,c,d),p.includes(d)?1:0]);
  const nxt=d=>g.id(r+D[d][0],c+D[d][1],d);
  if(t==='B')out.push([...base,...p.map(d=>[nxt(d),1])]);
  else if(t==='W'){out.push([...base,[nxt(p[0]),0]]);out.push([...base,[nxt(p[1]),0]]);}
  else out.push(base);}
 return out.filter(o=>o.every(([e,v])=>e>=0||v===0)).map(o=>o.filter(([e])=>e>=0));}
export function build(g,cl){const P=[];for(let r=0;r<g.H;r++)for(let c=0;c<g.W;c++)P.push(patterns(g,r,c,cl[r][c]==='.'?null:cl[r][c]));return P;}
export function local(g,P,s,only){let ch=true,any=false;while(ch){ch=false;for(let i=0;i<P.length;i++){if(only&&!only(i))continue;const ok=P[i].filter(o=>o.every(([e,v])=>s[e]<0||s[e]===v));if(!ok.length)return null;
  for(const[e]of ok[0].concat(...ok.slice(1))){if(s[e]>=0)continue;let v=-2;for(const o of ok){const f=o.find(x=>x[0]===e);const w=f?f[1]:-1;if(v===-2)v=w;else if(v!==w)v=-1;}if(v>=0){s[e]=v;ch=any=true;}}}}return any?1:0;}
function ends(g,e){return e<g.n?[e,e+1]:[e-g.n,e-g.n+g.W];}
export function loop(g,cl,s){ // 早く閉じる輪を禁じる
 const f=[...Array(g.n).keys()];const F=x=>{while(f[x]!==x)x=f[x]=f[f[x]];return x;};let closed=0,lines=0;const E=[];
 for(let e=0;e<g.E;e++)if(s[e]===1){lines++;const[a,b]=ends(g,e);const x=F(a),y=F(b);if(x===y)closed++;else f[x]=y;E.push(a);}
 const circ=[];for(let i=0;i<g.n;i++)if(cl[i/g.W|0][i%g.W]!=='.')circ.push(i);
 const all=k=>circ.every(i=>F(i)===k)&&E.every(a=>F(a)===k);
 if(closed){if(closed>1||!all(F(E[0])))return null;let any=0;for(let e=0;e<g.E;e++)if(s[e]<0){s[e]=0;any=1;}return any;}
 let any=0;for(let e=0;e<g.E;e++)if(s[e]<0&&g.valid[e]){const[a,b]=ends(g,e);if(F(a)===F(b)&&!all(F(a))){s[e]=0;any=1;}}return any;}
export function setup(H,W){const g=mk(H,W);g.valid=Array(g.E).fill(false);for(let r=0;r<H;r++)for(let c=0;c<W;c++)for(const d of[1,2]){const e=g.id(r,c,d);if(e>=0)g.valid[e]=true;}return g;}
export function blank(g){return g.valid.map(v=>v?-1:0);}
export function prop(g,cl,P,s,lv){for(;;){const a=local(g,P,s);if(a===null)return false;if(lv<2)return true;const b=loop(g,cl,s);if(b===null)return false;if(!b)return true;}}
export const done=s=>s.every(x=>x>=0);
export function look(g,cl,P,s){let steps=0;for(;;){if(!prop(g,cl,P,s,2))return null;if(done(s))return steps;let hit=false;for(let e=0;e<g.E&&!hit;e++)if(s[e]<0)for(const v of[0,1]){const t=s.slice();t[e]=v;if(!prop(g,cl,P,t,2)){s[e]=1-v;steps++;hit=true;break;}}if(!hit)return -1;}}
export function count(g,cl,P,s0,max=2,b={n:4000}){const s=s0.slice();if(b.n--<0)return max;if(!prop(g,cl,P,s,2))return 0;const e=s.findIndex(x=>x<0);if(e<0)return s.some(x=>x===1)&&loop(g,cl,s)!==null&&closedOne(g,s)?1:0;
 let best=e;for(let i=0;i<g.E;i++)if(s[i]<0){const[a,b2]=ends(g,i);const deg=k=>[0,1,2,3].some(d=>{const x=g.id(k/g.W|0,k%g.W,d);return x>=0&&s[x]===1;});if(deg(a)||deg(b2)){best=i;break;}}
 let n=0;for(const v of[1,0]){const t=s.slice();t[best]=v;n+=count(g,cl,P,t,max-n,b);if(n>=max)return n;}return n;}
function closedOne(g,s){let lines=0;const deg=Array(g.n).fill(0);for(let e=0;e<g.E;e++)if(s[e]===1){const[a,b]=ends(g,e);deg[a]++;deg[b]++;}return deg.every(d=>d===0||d===2);}
