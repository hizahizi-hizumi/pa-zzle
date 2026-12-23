import random,sys,time,json
def norm(c):
    a=min(r for r,_ in c);b=min(k for _,k in c);return tuple(sorted((r-a,k-b) for r,k in c))
def rot(c):return norm([(k,-r) for r,k in c])
def flip(c):return norm([(r,-k) for r,k in c])
def orients(c,R,F):
    s=[norm(c)]
    if R:
        for _ in range(3):s.append(rot(s[-1]))
    if F:s+= [flip(x) for x in s]
    return sorted(set(s))
def canon(c,R=True,F=False):return min(orients(c,R,F))
def frame(H,W,cut,rng):
    cells={(r,k) for r in range(H) for k in range(W)}
    if not cut:return cells
    while True:
        c=set(cells)
        # 角や辺から1〜3マスの欠けを取る
        while len(cells)-len(c)<cut:
            r,k=rng.choice(sorted(c))
            if r in(0,H-1) or k in(0,W-1): c.discard((r,k))
            elif rng.random()<.25:c.discard((r,k))
        st=[next(iter(c))];seen=set(st)
        while st:
            r,k=st.pop()
            for q in((r+1,k),(r-1,k),(r,k+1),(r,k-1)):
                if q in c and q not in seen:seen.add(q);st.append(q)
        if len(seen)==len(c):return c
def dissect(c,rng,lo=3,hi=6):
    for _ in range(400):
        left=set(c);ps=[]
        while left:
            def deg(q):r,k=q;return sum(x in left for x in((r+1,k),(r-1,k),(r,k+1),(r,k-1)))
            m=min(map(deg,left));s=rng.choice(sorted(q for q in left if deg(q)==m))
            n=rng.randint(lo,hi);p={s};left.discard(s)
            while len(p)<n:
                nb=sorted({x for r,k in p for x in((r+1,k),(r-1,k),(r,k+1),(r,k-1)) if x in left})
                if not nb:break
                x=rng.choice(nb);p.add(x);left.discard(x)
            if len(p)<lo:break
            ps.append(p)
        else:return ps
    return None
def solve(c,ps,R,F,limit=2,cap=60000,all_=False):
    """枠の回転で重なる解は1つに数える。返り値: 解の代表, 節点数, 打ち切り"""
    idx={q:i for i,q in enumerate(sorted(c))};full=(1<<len(idx))-1
    from collections import Counter
    cnt=Counter(canon(p,R,F) for p in ps);kinds=sorted(cnt)
    by=[[] for _ in idx]
    for t,s in enumerate(kinds):
        for o in orients(s,R,F):
            for (r,k) in c:
                cs=[(r+a,k+b-o[0][1]) for a,b in o]
                if all(q in idx for q in cs):
                    m=0
                    for q in cs:m|=1<<idx[q]
                    for q in cs:by[idx[q]].append((t,m))
    left=[cnt[k] for k in kinds]
    # 枠の対称
    H=max(r for r,_ in c)+1;W=max(k for _,k in c)+1;syms=[]
    fs=[lambda r,k:(r,k)]
    if R:
        fs.append(lambda r,k:(H-1-r,W-1-k))
        if H==W:fs+= [lambda r,k:(k,H-1-r),lambda r,k:(W-1-k,r)]
    if F:
        fs+= [ (lambda f:lambda r,k:f(r,W-1-k))(f) for f in list(fs)]
    for f in fs:
        if all(f(*q) in idx for q in c):syms.append([idx[f(*q)] for q in sorted(c)])
    def key(sol):
        b=[]
        for s in syms:
            b.append(tuple(sorted(sum(1<<s[i] for i in range(len(idx)) if m>>i&1) for m in sol)))
        return min(b)
    sols=set();nodes=0;first=None
    def go(occ,sol):
        nonlocal nodes,first
        if occ==full:sols.add(key(sol));return len(sols)>=limit
        nodes+=1
        if nodes>cap:return True
        best=None
        for i in range(len(idx)):
            if occ>>i&1:continue
            o=[(t,m) for t,m in by[i] if left[t] and not m&occ]
            if best is None or len(o)<len(best):
                best=o
                if len(o)<2:break
        if first is None:first=len(best)
        for t,m in best:
            left[t]-=1;sol.append(m)
            if go(occ|m,sol):return True
            sol.pop();left[t]+=1
        return False
    go(0,[]);return sols,nodes,first
if __name__=='__main__':
    H,W,cut,R,F,lo,hi,sec=map(int,sys.argv[1:9]);rng=random.Random(1);t=time.time();n=u=cap=0;N=[];P=[];FI=[]
    while time.time()-t<sec and n<300:
        c=frame(H,W,cut,rng);ps=dissect(c,rng,lo,hi)
        if not ps:continue
        s,nd,fi=solve(c,ps,R,F);n+=1
        if nd>60000:cap+=1
        elif len(s)==1:u+=1;N.append(nd);P.append(len(ps));FI.append(fi)
    N.sort();print(f"{H}x{W} cut{cut} rot{R} flip{F} size{lo}-{hi}: n={n} unique={u} ({100*u/n:.0f}%) cap={cap} nodes med={N[len(N)//2] if N else '-'} max={N[-1] if N else '-'} pieces={sum(P)/len(P) if P else 0:.1f} first={sum(FI)/len(FI) if FI else 0:.1f} {time.time()-t:.0f}s")
