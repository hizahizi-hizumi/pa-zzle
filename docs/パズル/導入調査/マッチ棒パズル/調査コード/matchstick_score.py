"""マッチ棒パズルの採点の前提。見本のページの仮の形(数字7か所、記号3か所)で、
「端から試す」と「読める式だけを試す」の回数を数える。標準ライブラリのみ。"""
import random, re
from math import comb
DIG=[119,36,93,109,46,107,123,37,127,111]          # 0上1左上2右上3中4左下5右下6下
STRICT={m:str(i) for i,m in enumerate(DIG)}
LOOSE={**STRICT,122:'6',47:'9',39:'7',18:'1'}
OPR={1:'-',2:'-',5:'+',6:'+',3:'='}                 # 0横 1横(下) 2縦
OPM={'-':1,'+':5,'=':3}
pc=lambda m:bin(m).count('1')
PAT=re.compile(r'\d+(?:[+-]\d+)*=\d+(?:[+-]\d+)*')
def val(t):return sum(map(int,re.findall(r'[+-]?\d+',t)))
def good(t):return bool(PAT.fullmatch(t))
def true(t):
    a,b=t.split('=');return val(a)==val(b)
def cells(s):return [(0,DIG[int(c)]) if c.isdigit() else (1,OPM[c]) for c in s]
def reach(s,k,digits):
    """ちょうど k 本を別の場所へ動かして、全部の字が読める最後の形。(形の数を文字列ごとに)"""
    st_={(0,0,''):1}
    for op,m in cells(s):
        tab=[(pc(m&~t),pc(t&~m),c) for t,c in (OPR if op else digits).items()]
        nx={}
        for (r,a,t),n in st_.items():
            for dr,da,c in tab:
                if r+dr<=k and a+da<=k:
                    q=(r+dr,a+da,t+c);nx[q]=nx.get(q,0)+n
        st_=nx
    return {t:n for (r,a,t),n in st_.items() if r==k and a==k and good(t)}
def probe(s,k):
    L=reach(s,k,LOOSE);S=reach(s,k,STRICT)
    wl=[t for t in L if true(t)];ws=[t for t in S if true(t)]
    if len(wl)!=1 or len(ws)!=1:return None
    if any(true(t) for j in range(1,k) for t in reach(s,j,LOOSE)):return None
    on=sum(pc(m) for _,m in cells(s));off=sum(3 if o else 7 for o,_ in cells(s))-on
    R=comb(on,k)*comb(off,k);win=L[wl[0]]
    V=len([t for t in L if t!=s])                    # 元と違う、読める式の数(正解を含む)
    ops=lambda t:re.sub(r'\d','',t)
    return dict(R=R,V=V,read=sum(L.values())/R,brute=(R+1)/(win+1),sight=(V+1)/2,
                luck=1/V,same_op=ops(s)==ops(wl[0]),ans=wl[0])
def slip(s,ans):
    """1本の正解と同じ棒を取り、正解の場所と同じ字の、ほかの空いた場所へ置いたとき、全部の字が読めるか"""
    C=cells(s);tabs=[OPR if o else LOOSE for o,_ in C];res=[]
    for i,(o,m) in enumerate(C):
        for b in range(7):
            if not m>>b&1:continue
            D=[x for _,x in C];D[i]&=~(1<<b)
            for j,(p,n) in enumerate(C):
                free=[c for c in range(3 if p else 7) if not n>>c&1]
                rd=lambda E:None if any(e not in t for e,t in zip(E,tabs)) else ''.join(t[e] for e,t in zip(E,tabs))
                out={c:rd([x|(1<<c if z==j else 0) for z,x in enumerate(D)]) for c in free}
                if ans in out.values():res+=[v is not None for v in out.values() if v!=ans]
    return res
def forms(rng):
    one=[f'{a}{o}{b}={c}' for a in range(10) for o in '+-' for b in range(10) for c in range(10)]
    def two():return f'{rng.randint(10,99)}{rng.choice("+-")}{rng.randint(1,99)}={rng.randint(0,99)}'
    def three():return f'{rng.randint(0,9)}{rng.choice("+-")}{rng.randint(0,9)}{rng.choice("+-")}{rng.randint(0,9)}={rng.randint(0,9)}'
    return [('1けた2つ',one,(1,2)),('2けたを含む2つ',sorted({two() for _ in range(6000)}),(1,2)),
            ('1けた3つ',sorted({three() for _ in range(6000)}),(1,2))]
def q(x,f='{:.0f}'):
    x=sorted(x);p=lambda r:x[min(len(x)-1,int(r*len(x)))]
    return f'{f.format(p(.5))} [{f.format(p(.1))}-{f.format(p(.9))}]'
if __name__=='__main__':
    rng=random.Random(20270102)
    assert probe('9-2=8',1)
    for name,pool,ks in forms(rng):
        for k in ks:
            P=[];P2=[]
            use=pool if k==1 else rng.sample(pool,min(len(pool),2000))
            for s in use:
                if true(s):continue
                r=probe(s,k)
                if r:P.append(r);P2.append((r,s))
            print(f'\n{name} {k}本: 誤った式{sum(not true(s) for s in use)} 答え1つ{len(P)}')
            print(' 置き方の総数        ',q([p['R'] for p in P]))
            print(' 端から試す平均回数  ',q([p['brute'] for p in P]))
            print(' 読める式の数        ',q([p['V'] for p in P]))
            print(' 読める式だけの平均  ',q([p['sight'] for p in P],'{:.1f}'))
            print(' 読める置き方の割合% ',q([100*p['read'] for p in P],'{:.1f}'))
            print(' 読める式から1つ選び当たる%',q([100*p['luck'] for p in P],'{:.1f}'))
            if k==1:
                x=[v for p,src in P2 for v in slip(src,p['ans'])]
                print(f' 正しい棒を、正しい字の違う場所へ置いた形が読める割合 {100*sum(x)/len(x):.0f}% (n={len(x)})')
