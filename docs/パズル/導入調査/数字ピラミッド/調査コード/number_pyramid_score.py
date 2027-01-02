import random, statistics as st, sys
from itertools import permutations
def setup(n):
    idx={};k=0
    for r in range(n):
        for c in range(n-r): idx[r,c]=k;k+=1
    tr=[(idx[r,c],idx[r,c+1],idx[r+1,c]) for r in range(n-1) for c in range(n-1-r)]
    pyr=[]
    for p in permutations(range(1,10),n):
        v=list(p)
        for a,b,t in tr: v.append(v[a]+v[b])
        pyr.append(tuple(v))
    bits=[{} for _ in range(k)]
    for i,v in enumerate(pyr):
        for c,x in enumerate(v): bits[c].setdefault(x,bytearray((len(pyr)+7)//8))[i>>3]|=1<<(i&7)
    bits=[{x:int.from_bytes(b,'little') for x,b in d.items()} for d in bits]
    return k,tr,pyr,bits
def gen(rng,S):
    k,tr,pyr,bits=S; v=rng.choice(pyr); keep=set(range(k)); o=list(range(k)); rng.shuffle(o)
    for c in o:
        m=-1
        for d in keep-{c}: m&=bits[d][v[d]]
        if m!=-1 and m&(m-1)==0: keep.discard(c)
    return v,keep
def nxt(f,tr,n):
    best=None
    for a,b,t in tr:
        for tgt,src in ((a,(t,b)),(b,(t,a)),(t,(a,b))):
            if tgt not in f and all(s in f for s in src) and (best is None or tgt<best[0]): best=(tgt,src)
    return best
def closure_size(f,tr,n):
    f=set(f);s=len(f)
    while (x:=nxt(f,tr,n)): f.add(x[0])
    return len(f)-s
def pick(f,tr,n): return max((c for c in range(n) if c not in f),key=lambda c:(closure_size(set(f)|{c},tr,n),-c))
def bad(f,tr,n):
    b=[f[c] for c in range(n) if c in f]
    return len(set(b))<len(b) or any(a in f and b2 in f and t in f and f[a]+f[b2]!=f[t] for a,b2,t in tr)
def val(f,x,tr):
    tgt,(p,q)=x
    return f[p]+f[q] if p<tgt and q<tgt and any((p,q,tgt)==t for t in tr) else f[p]-f[q]
def trial(f,S,n,log):
    tr=S[1]; f=dict(f); k=S[0]; added=0
    while (x:=nxt(f,tr,n)):
        v=val(f,x,tr)
        if v<1 or (x[0]<n and v>9): return None,added
        f[x[0]]=v; log['in']+=1; added+=1
        if bad(f,tr,n): return None,added
    if len(f)==k: return f,added
    c=pick(f,tr,n); used={f[i] for i in range(n) if i in f}
    for v in range(1,10):
        if v in used: continue
        g=dict(f); g[c]=v; log['in']+=1
        if bad(g,tr,n): log['fail'].append(1); log['out']+=1; continue
        h,a=trial(g,S,n,log)
        if h: return h,added
        log['fail'].append(1+a); log['out']+=1+a
    return None,added
def q(x): x=sorted(x); return f"中央{st.median(x):g} 10%点{x[len(x)//10]} 90%点{x[len(x)*9//10]}"
for n in (4,5,6):
    S=setup(n); k,tr,pyr,_=S; rng=random.Random(1)
    P=[gen(rng,S) for _ in range(300)]
    emp=[];up=[];two=[];tail=[];ratio=[];out=[];fl=[];sub=0;three=0;wave=[];inst=[];outs=[];prob=[]
    for v,g in P:
        e=[c for c in range(k) if c not in g]; emp.append(len(e)); up.append(sum(c>=n for c in e)); two.append(sum(v[c]>=10 for c in e)); three+=max(v)>=100
        f=set(g);dep={};stall=0
        while len(f)<k:
            x=nxt(f,tr,n)
            if x: dep[x[0]]=x[1];f.add(x[0])
            else: c=pick(f,tr,n);dep[c]=();f.add(c);stall+=1
        need=set();stack=[c for c in range(n) if c in dep]
        while stack:
            c=stack.pop()
            if c not in need: need.add(c);stack+=[d for d in dep[c] if d in dep]
        tail.append(sum(c>=n and c not in need for c in e)); sub+=stall==0
        inst.append(100*sum(any(tgt in t and all(z in g for z in t if z!=tgt) for t in tr) for tgt in e)/len(e))
        for c in e:
            if c<n:
                s={c}
                for a,b,t in tr:
                    if a in s or b in s:s.add(t)
                wave.append(sum(z in s and z>=n and z not in g for z in range(k)))
        if stall:
            log={'in':0,'out':0,'fail':[]}; h,_=trial({c:v[c] for c in g},S,n,log)
            assert h and all(h[c]==v[c] for c in range(k))
            ratio.append(log['in']/len(e)); out.append(log['out']); fl+=log['fail']; outs.append(len(log['fail']))
    print(f"n={n} 引き算だけ{sub} 最大値{max(max(p) for p in pyr)} 3桁を含む問題{three}")
    print(" 空き",q(emp)," 上の段の空き",q(up)," 2桁以上の空き",q(two))
    print(" 下の段が決まった後に足すだけで残る",q(tail),"空き全体に占める割合",round(100*sum(tail)/sum(emp)),"% 0個の問題",sum(t==0 for t in tail))
    print(" 下の段1マスの上にある空き",q(wave)); print(" 最初の盤面で3つ目になる空きの割合 平均",round(st.mean(inst)),"%")
    print(f" 試し置き({len(ratio)}問) 入れた数/空き 中央{st.median(ratio):.2f} 90%点{sorted(ratio)[len(ratio)*9//10]:.2f} 外した数",q(out),"外れた試し",q(outs),"試し1回で入れた数",q(fl),"入れてすぐ赤",round(100*sum(x==1 for x in fl)/len(fl)),"%", "外れ2回以下",sum(x<=2 for x in outs))
