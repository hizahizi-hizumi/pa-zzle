"""ループパズルの見本の盤面を作る。完成ループ→数字→一意解を保って数字を減らす。seed固定・標準ライブラリのみ。
解法は、局所の読み(数字と点)と、輪を早く閉じない読み。これだけで解けるか(logic)と、背理法1段が要るか(try)で分ける。"""
import random,sys,json,time
class B:
    def __init__(s,W,H):
        s.W,s.H=W,H
        s.E=[];s.id={}
        for r in range(H+1):
            for c in range(W): s.id['h',r,c]=len(s.E); s.E.append(((r,c),(r,c+1)))
        for r in range(H):
            for c in range(W+1): s.id['v',r,c]=len(s.E); s.E.append(((r,c),(r+1,c)))
        s.cell={(r,c):[s.id['h',r,c],s.id['h',r+1,c],s.id['v',r,c],s.id['v',r,c+1]] for r in range(H) for c in range(W)}
        s.pt={}
        for i,(a,b) in enumerate(s.E): s.pt.setdefault(a,[]).append(i); s.pt.setdefault(b,[]).append(i)
        s.cellsof=[[] for _ in s.E]
        for k,es in s.cell.items():
            for e in es: s.cellsof[e].append(k)
def region(b,rng,dens):
    W,H=b.W,b.H; ins={(rng.randrange(H),rng.randrange(W))}
    nb=lambda r,c:[(r+1,c),(r-1,c),(r,c+1),(r,c-1)]
    def ok(cell):
        # 局所の8近傍で内外どちらも一続きのまま(単純な輪)になる追加だけ許す
        r,c=cell; ring=[(r-1,c-1),(r-1,c),(r-1,c+1),(r,c+1),(r+1,c+1),(r+1,c),(r+1,c-1),(r,c-1)]
        v=[p in ins for p in ring]
        t=sum(v[i]!=v[(i+1)%8] for i in range(8))
        return t==2 and any(p in ins for p in nb(r,c))
    target=int(W*H*dens); fail=0
    while len(ins)<target and fail<4000:
        cand=(rng.randrange(H),rng.randrange(W))
        if cand in ins or not ok(cand): fail+=1; continue
        if sum(p in ins for p in nb(*cand))>=2 and rng.random()<.75: fail+=1; continue
        ins.add(cand)
    return ins
def loop(b,ins):
    def on(cs): return sum(k in ins for k in cs)==1
    return [on(b.cellsof[e]) for e in range(len(b.E))]
class Bad(Exception): pass
def prop(b,cl,st,early=True):
    """st: 0未定 1線 -1なし。矛盾はBad"""
    while True:
        ch=False
        for k,n in cl.items():
            es=b.cell[k]; on=sum(st[e]==1 for e in es); un=[e for e in es if st[e]==0]
            if on>n or on+len(un)<n: raise Bad
            if un and on==n:
                for e in un: st[e]=-1
                ch=True
            elif un and on+len(un)==n:
                for e in un: st[e]=1
                ch=True
        for p,es in b.pt.items():
            on=sum(st[e]==1 for e in es); un=[e for e in es if st[e]==0]
            if on>2 or (on==1 and not un): raise Bad
            if un and on==2:
                for e in un: st[e]=-1
                ch=True
            elif len(un)==1:
                st[un[0]]=1 if on==1 else -1; ch=True
        if ch: continue
        # 輪を早く閉じない
        par={}
        def f(x):
            while par.setdefault(x,x)!=x: x=par[x]
            return x
        closed=0;on=[e for e in range(len(st)) if st[e]==1]
        for e in on:
            a,c=f(b.E[e][0]),f(b.E[e][1])
            if a==c: closed+=1
            else: par[a]=c
        if closed:
            roots={f(b.E[e][0]) for e in on}
            if closed>1 or len(roots)>1: raise Bad
            for k,n in cl.items():
                if sum(st[e]==1 for e in b.cell[k])!=n: raise Bad
            for e in range(len(st)):
                if st[e]==0: st[e]=-1; ch=True
            return st
        if early:
            for e in range(len(st)):
                if st[e]==0:
                    a,c=b.E[e]
                    if a in par and c in par and f(a)==f(c):
                        t=on+[e]; roots={f(b.E[x][0]) for x in on}
                        done=len(roots)==1 and all(sum(st[x]==1 or x==e for x in b.cell[k])==n for k,n in cl.items())
                        if not done: st[e]=-1; ch=True; break
        if not ch: return st
def count(b,cl,st,lim=2,bud=None):
    try: st=prop(b,cl,st[:])
    except Bad: return 0
    un=[e for e in range(len(st)) if st[e]==0]
    if not un: return 1 if 1 in st else 0
    if bud is not None:
        bud[0]-=1
        if bud[0]<0: return 9
    def pr(e): return -sum(k in cl for k in b.cellsof[e])-3*sum(sum(st[x]==1 for x in b.pt[p])==1 for p in b.E[e])
    e=min(un,key=pr); t=0
    for v in (1,-1):
        s=st[:]; s[e]=v; t+=count(b,cl,s,lim-t,bud)
        if t>=lim: break
    return t
def human(b,cl):
    """(logicだけで解けたか, 仮置き1段の回数, 解けたか, 各段の確定数)"""
    st=prop(b,cl,[0]*len(b.E)); tries=0
    while 0 in st:
        hit=False
        for e in range(len(st)):
            if st[e]: continue
            for v in (1,-1):
                s=st[:]; s[e]=v
                try: prop(b,cl,s)
                except Bad: st[e]=-v; hit=True; break
            if hit: break
        if not hit: return None
        tries+=1; st=prop(b,cl,st)
    return tries
def make(W,H,seed,dens,keep_logic,minc):
    rng=random.Random(seed); b=B(W,H); ins=region(b,rng,dens); sol=loop(b,ins)
    cl={k:sum(sol[e] for e in es) for k,es in b.cell.items()}
    if keep_logic:
        if human(b,cl)!=0: return None
    elif count(b,cl,[0]*len(b.E),2,[300])!=1: return None
    ks=list(cl); rng.shuffle(ks)
    for k in ks:
        if len(cl)<=minc: break
        c2={x:n for x,n in cl.items() if x!=k}
        ok=human(b,c2)==0 if keep_logic else count(b,c2,[0]*len(b.E),2,[60])==1
        if ok: cl=c2
    return b,ins,sol,cl
def show(b,cl): return [''.join(str(cl.get((r,c),'.')) for c in range(b.W)) for r in range(b.H)]
if __name__=='__main__':
    W,H,dens,keep,minc,n,s0=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]),sys.argv[4]=='logic',int(sys.argv[5]),int(sys.argv[6]),int(sys.argv[7])
    for seed in range(s0,s0+n):
        t=time.time(); m=make(W,H,seed,dens,keep,minc)
        if not m: print(seed,'x'); continue
        b,ins,sol,cl=m
        print(json.dumps({'seed':seed,'W':W,'H':H,'clues':show(b,cl),'n':len(cl),'ins':[''.join('#' if (r,c) in ins else '.' for c in range(W)) for r in range(H)],'len':sum(sol),'count':count(b,cl,[0]*len(b.E)),'tries':human(b,cl),'sec':round(time.time()-t,2)}),flush=True)
