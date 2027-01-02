"""数字ピラミッド 難易度の調査。標準ライブラリだけ。並列4。
使い方: python3 number_pyramid_difficulty.py <stop|reveal|pool|schemes|sizes|element|beyond|supply|robust|table|expected> [件数の倍率=1]
  stop     足し引きだけでは進めない空きの最小の数(数え上げ)
  reveal   見せる数の選び方ごとの、読みと足し引きの続き方
  pool     候補を作って pool.json に置く(schemes が使う。置き場所は環境変数 NP_TMP、既定は /tmp)
  schemes  分け方の案の比較、数え方を変えたときのレベルの変わりやすさ
  sizes    下の段4〜8マスの比較
  element  偶数・奇数の印を足したときの比較
  beyond   読みの上限を広げると解ける問題の割合
  supply   採った分け方での、レベルとマスの数ごとの収率と分布
  robust   採った問題で数え方を変えたときのレベルの変わりやすさ
  table    採った問題の、手で入れる量(残りを自動で埋める形との差)、読みの種類、代表の問題
  expected 移植の期待値 number_pyramid_difficulty.expected.json を書く
言葉: 読み = 3マス組の足し引きでは1つも進めなくなった所で、1マス以上が決まるまで候補を絞ること。
  組        3マス組ごとに、入る2つの数を並べる。下の段の重なりと、数の範囲も使う
  2回足す   3段の上と、2段下の3マスのうち2つが分かっていて、残り1つが決まる(真ん中は2回足される)
  開く(d+1段) 分かっている1つの数を、d段下のマスの合計に直して、入る数の並びを並べる
  2つの数   分かっている2つの数を、同じ段まで開き、両方に合う並びを並べる
並べるのは1回に CAP 通りまで、1回の読みで候補を絞り直すのは MAXR 回まで。越える問題は「評価できない」とする。
候補の絞り込みはその時の候補に全部の読みを同時に当てるので、見る順番によらない。
"""
import itertools, json, math, os, random, sys, time
from collections import Counter, defaultdict
from math import comb
from multiprocessing import Pool
CAP, MAXR, MAXU = 12, 4, 5
def ladder(d=0, p=0, e=1, w=2):   # (名前, 使う読み, 重ねる回数に足す分)。高い読みは、重ねる回数がその分より減るときだけ使う
    return (('2回足す', 'D', d), ('組', 'P', p), ('開く', 'PDE', e), ('2つの数', 'PDEW', w))
SETS = (('足し引き', dict(maxlev=-1)), ('2回足す', dict(maxlev=0)), ('組', dict(maxlev=1)), ('3段を開く', dict(maxlev=2, dmax=2)),
        ('4段を開く', dict(maxlev=2, dmax=3)), ('5段以上を開く', dict(maxlev=2)), ('2つの数', dict(maxlev=3)))
K3, K4, K5, KW = 3, 4, 5, 6

class Geo:
    def __init__(s, n, perms=True):
        s.n = n; s.cells = [(r, i) for r in range(n) for i in range(n - r)]; ix = s.ix = {c: k for k, c in enumerate(s.cells)}
        s.N = len(s.cells); s.row = [r for r, _ in s.cells]; s.mir = [ix[r, n-r-1-i] for r, i in s.cells]
        s.tri = [(ix[r, i], ix[r-1, i], ix[r-1, i+1]) for r in range(1, n) for i in range(n - r)]
        s.open = [[(r-d, [ix[r-d, i+k] for k in range(d+1)], [comb(d, k) for k in range(d+1)]) for d in range(1, r+1)] for r, i in s.cells]
        rg = []
        for r in range(n):
            co = sorted((comb(r, k) for k in range(r+1)), reverse=True)
            rg.append((sum(a*b for a, b in zip(co, range(1, 10))), sum(a*b for a, b in zip(co, range(9, 0, -1)))))
        s.dom0 = [((1 << (rg[r][1]+1))-1) & ~((1 << rg[r][0])-1) for r in s.row]
        if not perms: return
        s.bots = list(itertools.permutations(range(1, 10), n)); size = (len(s.bots)+7)//8; buf = {}
        for k, b in enumerate(s.bots):
            by, bt = k >> 3, 1 << (k & 7)
            for c, v in enumerate(s.build(b)):
                a = buf.get((c, v))
                if a is None: a = buf[c, v] = bytearray(size)
                a[by] |= bt
        s.bits = {k: int.from_bytes(a, 'little') for k, a in buf.items()}; s.all = (1 << len(s.bots))-1
        s.par = {}
    def build(s, b):
        o = list(b); cur = list(b)
        while len(cur) > 1: cur = [x+y for x, y in zip(cur, cur[1:])]; o += cur
        return o
    def parity(s, c, p):
        if (c, p) not in s.par:
            m = 0
            for (d, x), b in s.bits.items():
                if d == c and x % 2 == p: m |= b
            s.par[c, p] = m
        return s.par[c, p]
    def unique(s, v, clue, marks=()):
        x = s.all
        for c in clue: x &= s.bits[c, v[c]]
        for c in marks: x &= s.parity(c, v[c] % 2)
        return x & (x-1) == 0
GEO = {}
def geo(n, perms=True):
    if n not in GEO or (perms and not hasattr(GEO[n], 'bots')): GEO[n] = Geo(n, perms)
    return GEO[n]
def vals(m):
    o = []
    while m: b = m & -m; o.append(b.bit_length()-1); m ^= b
    return o
def listing(eqs, cells, dom, distinct, cap):
    """式 [(残り, {マス: 足される回数})] を全部満たす並び。(通り数, マスごとの候補)。cap を越えたら None"""
    dv = [vals(dom[c]) for c in cells]; m = len(cells); E = range(len(eqs)); co = [[e[1].get(c, 0) for c in cells] for e in eqs]
    lo = [[0]*(m+1) for _ in eqs]; hi = [[0]*(m+1) for _ in eqs]
    for e in E:
        for j in range(m-1, -1, -1): lo[e][j] = lo[e][j+1]+co[e][j]*dv[j][0]; hi[e][j] = hi[e][j+1]+co[e][j]*dv[j][-1]
    masks = [0]*m; cnt = 0; pick = [0]*m
    def rec(j, rest):
        nonlocal cnt
        if j == m:
            cnt += 1
            if cnt > cap: return False
            for q in range(m): masks[q] |= 1 << pick[q]
            return True
        for v in dv[j]:
            if distinct and v in pick[:j]: continue
            nr = [rest[e]-co[e][j]*v for e in E]
            if all(lo[e][j+1] <= nr[e] <= hi[e][j+1] for e in E):
                pick[j] = v
                if not rec(j+1, nr): return False
        return True
    return (cnt, masks) if rec(0, [e[0] for e in eqs]) else None
def analyze(G, v, clue, cap=CAP, maxr=MAXR, lad=ladder(), maxlev=3, dmax=9, rng=True, forget=False, marks=()):
    """足し引きを全部してから、進めなければ読む、を繰り返す。reads=[(読み, 絞り直した回数, 並べた通り数, 決まったマス数)]、runs=読みの間の足し引きの数"""
    n = G.n; N = G.N; known = [False]*N; val = [0]*N; dom0 = list(G.dom0)
    for c in marks:
        m = sum(1 << x for x in range(v[c] % 2, dom0[c].bit_length(), 2)); dom0[c] &= m
    dom = dom0[:]; left = N-len(set(clue)); runs = []; reads = []; order = []; over = 0
    def setk(c, x): known[c] = True; val[c] = x; dom[c] = 1 << x
    for c in clue: setk(c, v[c])
    def dup():
        u = 0
        for c in range(n):
            if known[c]: u |= dom[c]
        for c in range(n):
            if not known[c]: dom[c] &= ~u
    def sums():
        nonlocal left
        k = 0
        while True:
            new = {}
            for t, a, b in G.tri:
                if known[t]+known[a]+known[b] == 2:
                    if not known[t]: new[t] = val[a]+val[b]
                    elif not known[a]: new[a] = val[t]-val[b]
                    else: new[b] = val[t]-val[a]
            if not new: break
            for c, x in new.items(): setk(c, x); k += 1
            order.append(('S', sorted(new)))
        left -= k; runs.append(k); dup()
    def iv(l, h): return 0 if h < l else ((1 << (h+1))-1) & ~((1 << max(l, 0))-1)
    def read(kind):
        nonlocal over
        out = []
        if kind == 'D':
            for c in range(N):
                if known[c] and G.row[c] > 1:
                    _, cs, co = G.open[c][1]; un = [(x, k) for x, k in zip(cs, co) if not known[x]]
                    if len(un) == 1: x, k = un[0]; out.append((x, 1 << ((val[c]-sum(k2*val[y] for y, k2 in zip(cs, co) if known[y]))//k), 1))
        elif kind == 'P':
            for t, a, b in G.tri:
                if known[t]+known[a]+known[b] >= 2: continue
                da, db, dt = dom[a], dom[b], dom[t]
                if rng:
                    (la, ha), (lb, hb), (lt, ht) = [((x & -x).bit_length()-1, x.bit_length()-1) for x in (da, db, dt)]
                    out += [(a, iv(lt-hb, ht-lb), 0), (b, iv(lt-ha, ht-la), 0), (t, iv(la+lb, ha+hb), 0)]
                na = nb = nt = cnt = 0
                for x in vals(da):
                    m = (dt >> x) & db
                    if a < n: m &= ~(1 << x)
                    if m: na |= 1 << x; nb |= m; nt |= m << x; cnt += m.bit_count()
                    if cnt > cap: break
                else: out += [(a, na, cnt), (b, nb, cnt), (t, nt, cnt)]
            for a in range(n):
                for b in range(a+1, n):
                    if not known[a] and dom[a] == dom[b] and dom[a].bit_count() == 2: out += [(c, ~dom[a] & dom[c], 2) for c in range(n) if c not in (a, b)]
        elif kind == 'E':
            for c in range(N):
                if not known[c]: continue
                for base, cs, co in G.open[c][1:dmax]:
                    un = sorted(((x, k) for x, k in zip(cs, co) if not known[x]), key=lambda z: -z[1])
                    if not un or len(un) > MAXU: continue
                    r = listing([(val[c]-sum(k*val[x] for x, k in zip(cs, co) if known[x]), dict(un))], [x for x, _ in un], dom, base == 0, cap)
                    if r: out += [(x, m, r[0]) for (x, _), m in zip(un, r[1])]
                    else: over += 1
        else:
            ks = [c for c in range(N) if known[c] and G.row[c]]
            for base in range(n-1):
                es = []
                for c in ks:
                    if G.row[c] > base:
                        _, cs, co = G.open[c][G.row[c]-base-1]; un = {x: k for x, k in zip(cs, co) if not known[x]}
                        if un and len(un) <= MAXU: es.append((val[c]-sum(k*val[x] for x, k in zip(cs, co) if known[x]), un))
                for x, y in itertools.combinations(es, 2):
                    A, B = x[1], y[1]
                    if not A.keys() & B.keys() or len(A.keys() | B.keys()) > MAXU: continue
                    cells = sorted(A.keys() | B.keys(), key=lambda q: (-(q in A and q in B), -(A.get(q, 0)+B.get(q, 0)), q))
                    r = listing([x, y], cells, dom, base == 0, cap)
                    if r: out += [(q, m, r[0]) for q, m in zip(cells, r[1])]
                    else: over += 1
        return out
    sums()
    while left:
        best = None
        for name, kinds, pen in lad[:maxlev+1]:
            lim = maxr if best is None else min(maxr, best[0]-pen-1); keep = dom[:]; rd = 0
            while rd < lim:
                nd = dom[:]; lst = {}
                for kind in kinds:
                    for c, m, q in read(kind):
                        if not known[c] and dom[c] & ~m: nd[c] &= m; lst[c] = max(lst.get(c, 0), q)
                if nd == dom: break
                rd += 1; dom[:] = nd
                hit = [c for c in range(N) if not known[c] and nd[c] & (nd[c]-1) == 0]
                if hit: best = (rd+pen, name, rd, nd, hit, min(lst.get(c, 1) for c in hit)); break
            dom[:] = keep
        if best is None: break
        _, name, rd, nd, hit, q = best; dom[:] = nd
        for c in range(N): assert dom[c] >> v[c] & 1
        if forget: dom[:] = [dom[c] if known[c] else dom0[c] for c in range(N)]
        for c in hit: setk(c, v[c])
        left -= len(hit); reads.append((name, rd, q, len(hit))); order.append(('R', hit)); sums()
    return dict(ok=not left, reads=reads, runs=runs, order=order, over=over)
def hard(a): return sum(r[0] != '2回足す' for r in a['reads'])
def need(G, v, clue, **kw):
    """最後まで解ける、いちばん易しい解き方の範囲と、その範囲で解いたときの結果"""
    for k, (_, o) in enumerate(SETS):
        a = analyze(G, v, clue, **{**o, **kw})
        if a['ok']: return k, a
    return None, None
def level(k, h, reads=()):
    """採った分け方。0 は提供範囲外、None は評価できない。reads を渡すと、レベル1・2は絞り直しが2回までの問題に限る"""
    if k is None: return None
    if k <= K3: return {1: 1, 2: 2}.get(h, 0) if max([r[1] for r in reads], default=0) <= 2 else 0
    if k <= K5: return 3 if h == 2 else 4 if h >= 3 else 0
    return 5 if h >= 3 else 0
def need_after(G, clue, a):
    """最後の読みの後の足し引きのうち、下の段をそろえるのに要る数(残りを自動で埋める形で手に残る分)"""
    o = a['order']; lr = max([i for i, e in enumerate(o) if e[0] == 'R'], default=-1); known = set(clue)
    for e in o[:lr+1]: known |= set(e[1])
    dep = {}; kn = set(known)
    for e in o[lr+1:]:
        for c in e[1]: dep[c] = next([x for x in t if x != c] for t in G.tri if c in t and all(x in kn for x in t if x != c))
        kn |= set(e[1])
    got = set(); st = [c for c in range(G.n) if c in dep]
    while st:
        c = st.pop()
        if c in dep and c not in got: got.add(c); st += dep[c]
    return len(got)
# 読みの上限を狭めても広げても、絞った候補を覚えていても忘れて見直しても、レベルが同じ問題だけを採る
NEAR = (dict(cap=8, maxr=3), dict(cap=20, maxr=6), dict(forget=True))
def lv(G, v, clue, **kw):
    k, a = need(G, v, clue, **kw); return None if k is None else level(k, hard(a), a['reads'])
def light(G, clue, a, h, auto=False, big=0):
    """足し引きが続きすぎない問題だけを採る条件。自分で入れる3桁の数は1つまで。空きが下の段のマス数と同じ問題は、空きの置き方が3通りしか無いので除く。auto は残りを自動で埋める形での数え方"""
    after = need_after(G, clue, a) if auto else a['runs'][-1]
    return max(a['runs'][:-1] or [0]) <= 3 and sum(a['runs'][:-1])+after <= (5 if h == 1 else 3*h+1) and G.N-len(clue) > G.n and big <= 1
# ---- 素朴な解き方
def smart(G, v, clue, digits, cap=4000):
    """足し引きで進め、進めなくなったら下の段の1マス(入れると一番多く進む所)に数を順に試す。赤か、入らない数が出たら戻す"""
    L = dict(inp=0, auto=0, fail=0)
    def nxt(f): return min(((t if t not in f else a if a not in f else b, t, a, b) for t, a, b in G.tri if (t in f)+(a in f)+(b in f) == 2), default=None)
    def red(f):
        b = [f[c] for c in range(G.n) if c in f]
        return len(set(b)) < len(b) or any(t in f and a in f and q in f and f[a]+f[q] != f[t] for t, a, q in G.tri)
    def clos(f):
        f = set(f); s = len(f)
        while True:
            new = {t if t not in f else a if a not in f else b for t, a, b in G.tri if (t in f)+(a in f)+(b in f) == 2}
            if not new: return len(f)-s
            f |= new
    def run(f):
        f = dict(f)
        while (x := nxt(f)):
            c, t, a, b = x; y = f[a]+f[b] if c == t else f[t]-f[b] if c == a else f[t]-f[a]
            if y < 1 or (c < G.n and y > 9): return None
            f[c] = y; L['inp'] += 1; L['auto'] += not all(d in f for d in range(G.n))
            if red(f): return None
        if len(f) == G.N: return f
        c = max((c for c in range(G.n) if c not in f), key=lambda c: (clos(set(f) | {c}), -c))
        for d in digits:
            if any(f.get(i) == d for i in range(G.n)): continue
            if L['inp'] > cap: return None
            L['inp'] += 1; L['auto'] += 1; g = {**f, c: d}
            if not red(g):
                h = run(g)
                if h: return h
            L['fail'] += 1
        return None
    L['ok'] = run({c: v[c] for c in clue}) is not None; return L
def plain(G, v, clue, digits, order, cap=20000):
    """下の段を端から順に埋め、下2つがそろったら上に和を入れる。引き算は使わない。赤が出たら戻す"""
    L = dict(inp=0, auto=0, fail=0); cells = [c for c in order if c not in clue]
    def rec(j, f):
        if j == len(cells): return True
        for d in digits:
            if any(f.get(i) == d for i in range(G.n)): continue
            if L['inp'] > cap: return False
            g = {**f, cells[j]: d}; L['inp'] += 1; L['auto'] += 1; bad = False
            for t, a, b in G.tri:     # 下の段から順に並んでいる
                if a in g and b in g:
                    if t not in g: g[t] = g[a]+g[b]; L['inp'] += 1; L['auto'] += j < len(cells)-1
                    elif g[t] != g[a]+g[b]: bad = True; break
            if not bad and rec(j+1, g): return True
            L['fail'] += 1
        return False
    L['ok'] = rec(0, {c: v[c] for c in clue}); return L
def naive(G, v, clue):
    up, dn = range(1, 10), range(9, 0, -1); s = [smart(G, v, clue, d) for d in (up, dn)]
    p = [plain(G, v, clue, d, o) for d in (up, dn) for o in (range(G.n), range(G.n-1, -1, -1))]
    return dict(up=s[0]['fail'], dn=s[1]['fail'], fail=(s[0]['fail']+s[1]['fail'])/2, inp=(s[0]['inp']+s[1]['inp'])/2, auto=(s[0]['auto']+s[1]['auto'])/2,
                pfail=sum(x['fail'] for x in p)/4, pinp=sum(x['inp'] for x in p)/4, pauto=sum(x['auto'] for x in p)/4)
# ---- 作り方
def reduce(G, rng, mode='rand'):
    v = G.build(rng.choice(G.bots)); o = list(range(G.N)); rng.shuffle(o)
    if mode == 'top': o.sort(key=lambda c: G.row[c])
    clue = set(o)
    for c in o:
        clue.discard(c)
        if not G.unique(v, clue): clue.add(c)
    return v, clue
def climb(G, rng, v, clue, steps, lam, forget=False):
    """見せるマスを1〜2個ずつ入れ替え、読みの回数が多く、足し引きが短いほうへ動かす"""
    def score(a): return 3*hard(a)+len(a['reads'])-hard(a)-lam*(sum(a['runs'])+a['runs'][-1])
    a = analyze(G, v, clue, forget=forget); best = score(a) if a['ok'] else -99; clue = set(clue)
    for _ in range(steps):
        c2 = set(clue); k = rng.random()
        if k < .3 or len(c2) == G.N or not c2: c2 ^= {rng.randrange(G.N)}
        elif k < .8: bl = [c for c in range(G.N) if c not in c2]; c2.discard(rng.choice(sorted(c2))); c2.add(rng.choice(bl))
        else: c2 ^= {rng.randrange(G.N)}; c2 ^= {rng.randrange(G.N)}
        if c2 == clue or not c2 or not G.unique(v, c2): continue
        x = analyze(G, v, c2, forget=forget)
        if x['ok'] and score(x) >= best: best, clue, a = score(x), c2, x
    return clue, a
def passes(G, v, clue, L):
    k, a = need(G, v, clue)
    return k is not None and level(k, hard(a), a['reads']) == L and light(G, clue, a, hard(a), big=sum(v[x] >= 100 for x in range(G.N) if x not in clue)) and all(lv(G, v, clue, **o) == L for o in NEAR)
def aim(G, rng, v, clue, steps, L):
    """レベル L へ寄せて探す。読みの回数(絞った候補を忘れて数える少ないほう)と、要る解き方と、足し引きの短さで比べる。
    少し悪い並びへも時々動き(悪くなる幅 x に対し e^(-x/0.8) の割合)、採る条件を全部通ったらそこで止める"""
    top = {1: 1, 2: 2, 3: 2}.get(L, 9); lam = .1 if L == 1 else .3
    def score(c):
        a = analyze(G, v, c, forget=True)
        if not a['ok']: return False, -99
        h = hard(a); z = 3*min(h, top)-3*max(0, h-top)-lam*(sum(a['runs'])+a['runs'][-1])
        e3 = analyze(G, v, c, **SETS[K3][1])['ok']
        if L <= 2: good = e3
        else: good = not e3 and (analyze(G, v, c, **SETS[K5][1])['ok'] == (L < 5))
        return (h >= (3 if L > 3 else top) and good), z+4*good-5*(G.N-len(c) <= G.n)-2*max(0, sum(v[x] >= 100 for x in range(G.N) if x not in c)-1)
    clue = set(clue); near, cur = score(clue)
    for _ in range(steps):
        if near and passes(G, v, clue, L): break
        c2 = set(clue); k = rng.random()
        if k < .3 or len(c2) == G.N or not c2: c2 ^= {rng.randrange(G.N)}
        elif k < .8: bl = [c for c in range(G.N) if c not in c2]; c2.discard(rng.choice(sorted(c2))); c2.add(rng.choice(bl))
        else: c2 ^= {rng.randrange(G.N)}; c2 ^= {rng.randrange(G.N)}
        if c2 == clue or not c2 or not G.unique(v, c2): continue
        ne, x = score(c2); near = False
        if x >= cur or rng.random() < math.exp((x-cur)/.8): near, cur, clue = ne, x, c2
    return clue
def make(G, rng, steps, lam=.35, forget=False):
    tries = 0
    while True:
        tries += 1; v, c = reduce(G, rng, rng.choice(['rand', 'top'])); a = analyze(G, v, c)
        if a['ok']: break
    if steps: c, a = climb(G, rng, v, c, steps, lam, forget)
    return v, c, a, tries
# ---- 表
def q(v):
    v = sorted(v); return f'{v[len(v)//10]:g}/{v[len(v)//2]:g}/{v[len(v)*9//10]:g}' if v else '-'
def rho(x, y):
    def rk(a):
        s = sorted(a); f = {}; c = Counter(a)
        for i, z in enumerate(s): f.setdefault(z, i)
        return [f[z]+(c[z]-1)/2 for z in a]
    a, b = rk(x), rk(y); n = len(a); ma, mb = sum(a)/n, sum(b)/n
    sa = sum((p-ma)**2 for p in a)**.5; sb = sum((p-mb)**2 for p in b)**.5
    return round(sum((p-ma)*(r-mb) for p, r in zip(a, b))/(sa*sb), 2) if sa and sb else None
def spread(f, jobs):
    with Pool(4) as p: return p.map(f, jobs, max(1, min(8, len(jobs)//16)))
def record(G, v, c, full=None):
    full = full or analyze(G, v, c); k, a = need(G, v, c); c = set(c); L = level(k, hard(a), a['reads'])
    same = [lv(G, v, c, **o) == L for o in NEAR] if L else []
    big = sum(v[x] >= 100 for x in range(G.N) if x not in c)
    return dict(L=L, same=same, n=G.n, v=v[:G.n], clue=sorted(c), blank=G.N-len(c), k=k, h=hard(a), reads=a['reads'], runs=a['runs'], over=a['over'], fh=hard(full), fruns=full['runs'], freads=full['reads'],
                auto=need_after(G, c, a), big=big, keys=sum(1+len(str(v[x])) for x in range(G.N) if x not in c), light=light(G, c, a, hard(a), big=big), lauto=light(G, c, a, hard(a), True, big), naive=naive(G, v, c))
def stop():
    for n in (3, 4, 5, 6):
        G = geo(n, False); tri = [sum(1 << x for x in t) for t in G.tri]
        for k in range(1, n+1):
            c = sum(all((sum(1 << x for x in s) & t).bit_count() != 1 for t in tri) for s in itertools.combinations(range(G.N), k))
            if c: print(f'下の段{n}: 足し引きが止まる空きは最少{k}マス({c}通り)'); break
def reveal_job(j):
    n, mode, i = j; G = geo(n); rng = random.Random(f'reveal-{n}-{i}'); v, c = reduce(G, rng, 'top' if mode[0] == '上' else 'rand'); a = analyze(G, v, c)
    if not a['ok']: return None
    if '足す' in mode or '残り' in mode:
        cand = [x for x in range(G.N) if x not in c]
        if '残り' in mode:
            lr = max([i for i, e in enumerate(a['order']) if e[0] == 'R'], default=-1); cand = [x for e in a['order'][lr+1:] for x in e[1]]
        rng.shuffle(cand); base = hard(a), len(a['reads'])
        for x in cand:
            b = analyze(G, v, c | {x})
            if b['ok'] and (hard(b), len(b['reads'])) >= base: c, a = c | {x}, b
    if '探す' in mode: c, a = climb(G, rng, v, c, 800, .35)
    return hard(a), G.N-len(c), sum(a['runs']), max(a['runs'][:-1] or [0]), a['runs'][-1], need_after(G, c, a)
def reveal(m):
    print('読みが1回以上ある問題だけ。10%/中央/90%')
    for n in (4, 5, 6, 7):
        for mode in ('減らせるだけ減らす', '読み終えた後に残るマスを見せる(残り)', '読みが減らない数を全部足す', '上の段を多めに見せる', '上の段を多めに+足す', '読みが多く足し引きが短い並びを探す'):
            N = int(({4: 200, 5: 200, 6: 160, 7: 80}[n])*m); R = spread(reveal_job, [(n, mode, i) for i in range(N)]); ok = [r for r in R if r]; L = [r for r in ok if r[0]]
            f = lambda k: q([r[k] for r in L])
            print(f'下{n} {mode}: 評価できた{len(ok)}/{N} 読み0が{len(ok)-len(L)} | 読み{f(0)} 空き{f(1)} 足し引き{f(2)} 空きのうち足し引き{sum(r[2] for r in L)/sum(r[1] for r in L):.2f} 間の最長{f(3)} 読み後{f(4)} 自動で埋めると読み後{f(5)}', flush=True)
TMP = os.environ.get('NP_TMP', '/tmp')+'/number_pyramid_pool.json'
def pool_job(j):
    n, i = j; G = geo(n); rng = random.Random(f'pool-{n}-{i}'); t = time.time(); steps = (0, 60, 250, 800)[i % 4]
    v, c, a, tries = make(G, rng, steps, rng.choice([.1, .2, .35, .5])); d = record(G, v, c, a); d.update(t=time.time()-t, tries=tries, steps=steps); return d
def pool(m):
    R = []
    for n, N in ((4, 400), (5, 400), (6, 400), (7, 240)): t = time.time(); R += spread(pool_job, [(n, i) for i in range(int(N*m))]); print(n, N, round(time.time()-t), '秒', flush=True)
    json.dump(R, open(TMP, 'w'))
def cut(x, b): return sum(x >= y for y in b)
def heavy(reads): return max([r[1]*max(r[2], 1) for r in reads if r[0] != '2回足す'], default=0)
PLAN = {
 'A 解き方の種類×読みの回数': lambda d: level(d['k'], d['h'], d['reads']),
 'B 読みの回数だけ': lambda d: min(d['fh'], 5),
 'C 解き方の種類だけ': lambda d: {0: 0, 1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5}[d['k']],
 'D 試して戻す回数': lambda d: cut(d['naive']['fail'], (1, 4, 10, 25, 60)) if d['fh'] else 0,
 'E 1か所の重さ(絞り直す回数×並べる通り数)': lambda d: cut(heavy(d['freads']), (1, 3, 5, 9, 15))}
ALT = {'並べるのは8通りまで': dict(cap=8), '20通りまで': dict(cap=20), '絞り直しは3回まで': dict(maxr=3), '6回まで': dict(maxr=6), '40通り・10回まで': dict(cap=40, maxr=10),
       '高い読みを好まない(2・3)': dict(lad=ladder(0, 0, 2, 3)), '高い読みも同じに(0・0)': dict(lad=ladder(0, 0, 0, 0)), '数の範囲を使わない': dict(rng=False), '前の絞り込みを忘れる': dict(forget=True)}
def alt_job(d):
    G = geo(d['n'], False); v = G.build(d['v']); out = {}
    for name, kw in ALT.items():
        k, a = need(G, v, d['clue'], **kw); f = analyze(G, v, d['clue'], **kw)
        out[name] = None if k is None or not f['ok'] else dict(k=k, h=hard(a), reads=a['reads'], fh=hard(f), freads=f['reads'], naive=d['naive'])
    w = [v[x] for x in G.mir]; k, a = need(G, w, [G.mir[x] for x in d['clue']]); f = analyze(G, w, [G.mir[x] for x in d['clue']])
    out['左右を入れ替える'] = dict(k=k, h=hard(a), reads=a['reads'], fh=hard(f), freads=f['reads'], naive=d['naive']); return out
def schemes(m):
    P = json.load(open(TMP)); V = spread(alt_job, P)
    print('要る解き方(下の段ごと)'); 
    for n in (4, 5, 6, 7): print(n, {SETS[k][0]: c for k, c in sorted(Counter(d['k'] for d in P if d['n'] == n).items())})
    for name, f in PLAN.items():
        print(f'\n== {name}'); lv = [f(d) for d in P]
        for L in range(0, 6):
            Z = [d for d, l in zip(P, lv) if l == L]
            if not Z: print(f' L{L} 0問'); continue
            print(f' L{L} {len(Z)}問 下の段{dict(sorted(Counter(d["n"] for d in Z).items()))} 読み{q([d["fh"] for d in Z])} 空き{q([d["blank"] for d in Z])} 足し引き{q([sum(d["fruns"]) for d in Z])}'
                  f' 試して戻す{q([d["naive"]["fail"] for d in Z])} 戻す3回以下で解けた{sum(d["naive"]["fail"] <= 3.5 for d in Z)/len(Z):.2f} 種類{dict(Counter(SETS[d["k"]][0] for d in Z).most_common(3))}')
        for n in (5, 6):
            Z = [(l, d) for l, d in zip(lv, P) if l and d['n'] == n]; print(f' 下{n}でのレベルとの順位相関: 空き{rho([l for l, _ in Z], [d["blank"] for _, d in Z])} 足し引き{rho([l for l, _ in Z], [sum(d["fruns"]) for _, d in Z])} 試して戻す{rho([l for l, _ in Z], [d["naive"]["fail"] for _, d in Z])}', end='')
        print(' 全体で下の段の数と', rho([l for l in lv if l], [d['n'] for l, d in zip(lv, P) if l]))
        if name[0] == 'D':
            U = [cut(d['naive']['up'], (1, 4, 10, 25, 60)) for d in P if d['fh']]; W = [cut(d['naive']['dn'], (1, 4, 10, 25, 60)) for d in P if d['fh']]
            print(f' 小さい数から試すか大きい数からかで変わる{sum(a != b for a, b in zip(U, W))/len(U):.2f} 2段以上{sum(abs(a-b) > 1 for a, b in zip(U, W))/len(U):.2f}')
        else:
            for alt in V[0]:
                X = [(l, f(x[alt]) if x[alt] else None) for l, x in zip(lv, V) if l]
                print(f'  {alt}: 変わる{sum(a != b for a, b in X)/len(X):.3f} うち評価できなくなる{sum(b is None for _, b in X)/len(X):.3f} 範囲外へ{sum(b == 0 for _, b in X)/len(X):.3f} 2段以上{sum(bool(b) and abs(a-b) > 1 for a, b in X)/len(X):.3f} L5から下へ{sum(a == 5 and b != 5 for a, b in X)}/{sum(a == 5 for a, _ in X)}')
def size_job(j):
    n, i, steps = j; G = geo(n); rng = random.Random(f'size-{n}-{i}'); v, c, a, tries = make(G, rng, steps); d = record(G, v, c, a); d['tries'] = tries; return d
def sizes(m):
    for n, N, steps in ((4, 96, 1500), (5, 96, 1500), (6, 96, 1500), (7, 64, 1500), (8, 24, 1500)):
        t = time.time(); R = spread(size_job, [(n, i, steps) for i in range(int(N*m))]); R = [d for d in R if d['h']]
        S = sum(sum(d['runs']) for d in R); H = sum(d['h'] for d in R)
        print(f'下{n} {len(R)}問(探す{steps}回) 読み{dict(sorted(Counter(d["h"] for d in R).items()))} 空き{q([d["blank"] for d in R])} 足し引き{q([sum(d["runs"]) for d in R])} 読み1回あたりの足し引き{S/H:.1f}'
              f' 間の最長{q([max(d["runs"][:-1] or [0]) for d in R])} 押す回数{q([d["keys"] for d in R])} 空きの3桁{q([d["big"] for d in R])} 読み数と空きの相関{rho([d["h"] for d in R], [d["blank"] for d in R])}'
              f' 試して戻す{q([d["naive"]["fail"] for d in R])} L4{sum(level(d["k"], d["h"]) == 4 for d in R)} L5{sum(level(d["k"], d["h"]) == 5 for d in R)} 評価できた割合{len(R)/sum(d["tries"] for d in R):.3f} {time.time()-t:.0f}秒', flush=True)
def element_job(j):
    n, i, use = j; G = geo(n); rng = random.Random(f'element-{n}-{i}')
    while True:
        v, clue = reduce(G, rng, 'rand'); a = analyze(G, v, clue)
        if a['ok']: break
    marks = set(); sc = lambda a: 3*hard(a)-.35*(sum(a['runs'])+a['runs'][-1]); best = sc(a)
    for _ in range(400):
        c2, m2 = set(clue), set(marks)
        if use and rng.random() < .4: m2 ^= {rng.randrange(G.N)}
        else:
            for _ in range(rng.choice((1, 2))): c2 ^= {rng.randrange(G.N)}
        m2 -= c2
        if len(m2) > 4 or not c2 or not G.unique(v, c2, m2): continue
        x = analyze(G, v, c2, marks=m2)
        if x['ok'] and sc(x) >= best: clue, marks, a, best = c2, m2, x, sc(x)
    k, b = need(G, v, clue, marks=marks)
    return hard(a), G.N-len(clue), sum(a['runs']), a['runs'][-1], len(marks), level(k, hard(b)) if light(G, clue, b, hard(b)) else 0
def element(m):
    for n in (4, 5, 6):
        for use in (False, True):
            R = [r for r in spread(element_job, [(n, i, use) for i in range(int(160*m))]) if r[0]]; f = lambda k: q([r[k] for r in R])
            print(f'下{n} 印{"あり" if use else "なし"}: {len(R)}問 読み{f(0)} 平均{sum(r[0] for r in R)/len(R):.2f} 空き{f(1)} 足し引き{f(2)} 空きのうち足し引き{sum(r[2] for r in R)/sum(r[1] for r in R):.2f} 読み1回あたり{sum(r[2] for r in R)/sum(r[0] for r in R):.1f} 読み後{f(3)} 印の数{f(4)} 足し引きの条件も通るレベル{dict(sorted(Counter(r[5] for r in R).items()))}', flush=True)
def beyond_job(j):
    n, i = j; G = geo(n); v, c = reduce(G, random.Random(f'beyond-{n}-{i}')); 
    return [analyze(G, v, c, **o)['ok'] for o in (dict(), dict(maxr=10), dict(cap=40), dict(cap=100, maxr=10))]
def beyond(m):
    """減らせるだけ減らした問題のうち、読みの上限(12通り・4回)で解けないもの。上限を広げると解けるか"""
    for n, N in ((4, 300), (5, 300), (6, 300), (7, 100)):
        R = spread(beyond_job, [(n, i) for i in range(int(N*m))]); print(f'下{n} {len(R)}問で解けた割合: 今の上限{sum(r[0] for r in R)/len(R):.2f} 絞り直し10回{sum(r[1] for r in R)/len(R):.2f} 40通り{sum(r[2] for r in R)/len(R):.2f} 100通りと10回{sum(r[3] for r in R)/len(R):.2f}', flush=True)
def supply_job(j):
    n, i, L = j; G = geo(n); rng = random.Random(f'supply-{n}-{i}-{L}'); t = time.time()
    if L: v, c, a, tries = make(G, rng, 0); c = aim(G, rng, v, c, 300, L)
    else: v, c, a, tries = make(G, rng, (40, 250)[i % 2], forget=True)
    d = record(G, v, c); d.update(i=i, aim=L, tries=tries, t=time.time()-t); return d
SIZE = {1: (4, 5), 2: (4, 5), 3: (5,), 4: (5, 6), 5: (5, 6)}
def key(d):
    G = geo(d['n'], False); v = G.build(d['v']); return min(tuple((c, v[c]) for c in d['clue']), tuple(sorted((G.mir[c], v[c]) for c in d['clue'])))
AIMS = ((1, 4, 200), (1, 5, 200), (2, 4, 400), (2, 5, 600), (3, 5, 300), (4, 5, 300), (4, 6, 300), (5, 5, 300), (5, 6, 600), (0, 7, 120), (4, 7, 60), (5, 7, 60))
def fits(d): return bool(d['L'] and all(d['same']) and d['light'])
def supply(m):
    A = []
    for L, n, N in AIMS:
        t = time.time(); R = spread(supply_job, [(n, i, L) for i in range(int(N*m))]); T = sorted(d['t'] for d in R); A += R
        ok = sum(fits(d) and d['L'] == L for d in R); au = sum(bool(d['L'] == L and all(d['same']) and d['lauto']) for d in R)
        print(f'下{n} 狙うL{L or "なし"}: 候補{len(R)} {time.time()-t:.0f}秒 1候補の中央{T[len(T)//2]:.2f}秒 95%{T[len(T)*95//100]:.2f}秒 レベル{dict(sorted(Counter(d["L"] for d in R).items()))} 上限と数え方を変えても同じ{dict(sorted(Counter(d["L"] for d in R if d["L"] and all(d["same"])).items()))}'
              f' 全部の条件を通る{dict(sorted(Counter(d["L"] for d in R if fits(d)).items()))} 狙いどおり{ok/len(R):.3f} 1問あたり{sum(T)/ok if ok else 0:.1f}秒 自動で埋める形の数え方なら狙いどおり{au/len(R):.3f}', flush=True)
    for L in (3, 4, 5):
        for n in (6, 7):
            Z = [d for d in A if d['n'] == n and d['L'] == L and all(d['same']) and d['light']]; f = lambda g: q([g(d) for d in Z])
            if Z: print(f'大きさの比較 下{n} L{L} {len(Z)}問 読み{dict(sorted(Counter(d["h"] for d in Z).items()))} 空き{f(lambda d: d["blank"])} 足し引き{f(lambda d: sum(d["runs"]))} 空きのうち足し引き{sum(sum(d["runs"]) for d in Z)/sum(d["blank"] for d in Z):.2f} 読み1回あたり{sum(sum(d["runs"]) for d in Z)/sum(d["h"] for d in Z):.1f} 押す{f(lambda d: d["keys"])} 空きの3桁{f(lambda d: d["big"])} 試して戻す{f(lambda d: d["naive"]["fail"])}')
    print('採る問題: 大きさの範囲', SIZE, 'と足し引きの条件を通り、読みの上限を変えてもレベルが同じで、左右反転も含めて重ならないもの'); seen = set(); B = []
    for d in A:
        L = d['L']
        if L and all(d['same']) and d['n'] in SIZE[L] and d['light'] and key(d) not in seen: seen.add(key(d)); B.append(d)
    for L in range(1, 6):
        for n in SIZE[L]+(0,):
            Z = [d for d in B if d['L'] == L and n in (0, d['n'])]
            if not Z: print(f'L{L} 下{n} 0問'); continue
            f = lambda g: q([g(d) for d in Z])
            print(f'L{L} 下{n or "計"} {len(Z)}問 読み{f(lambda d: d["h"])} 最大{max(d["h"] for d in Z)} 空き{f(lambda d: d["blank"])} 足し引き{f(lambda d: sum(d["runs"]))} 読み1回あたり{sum(sum(d["runs"]) for d in Z)/sum(d["h"] for d in Z):.1f} 始めの足し引き{f(lambda d: d["runs"][0])}'
                  f' 間の最長{f(lambda d: max(d["runs"][:-1]))} 読み後{f(lambda d: d["runs"][-1])} 自動なら{f(lambda d: d["auto"])}(0が{sum(d["auto"] == 0 for d in Z)/len(Z):.2f}) 絞り直し{f(lambda d: max(r[1] for r in d["reads"]))} 並べる{f(lambda d: max(r[2] for r in d["reads"]))} 押す{f(lambda d: d["keys"])} 空きの3桁{f(lambda d: d["big"])}'
                  f' | 引き算+試す: 戻す{f(lambda d: d["naive"]["fail"])} 3回以下{sum(d["naive"]["fail"] <= 3.5 for d in Z)/len(Z):.2f} 入れる/空き{f(lambda d: round(d["naive"]["inp"]/d["blank"], 1))} 自動なら{f(lambda d: round(d["naive"]["auto"]/d["blank"], 1))} | 端から試す: 戻す{f(lambda d: d["naive"]["pfail"])} 入れる/空き{f(lambda d: round(d["naive"]["pinp"]/d["blank"], 1))} 自動なら{f(lambda d: round(d["naive"]["pauto"]/d["blank"], 1))}')
        Z = [d for d in B if d['L'] == L]
        if Z: print('    要る解き方', dict(Counter(SETS[d['k']][0] for d in Z)), '空きの置き方の種類', len({(d['n'], tuple(d['clue'])) for d in Z}), '読みの並びの種類', len({str([(r[0], r[1]) for r in d['reads']])+str(d['runs']) for d in Z}), '読みと空きの相関', rho([d['h'] for d in Z], [d['blank'] for d in Z]))
    print('レベルと下の段の数の順位相関', rho([d['L'] for d in B], [d['n'] for d in B]), '下5だけでレベルと空き', rho([d['L'] for d in B if d['n'] == 5], [d['blank'] for d in B if d['n'] == 5]), '種類と回数の相関', rho([d['k'] for d in B], [d['h'] for d in B]))
    print('同じ大きさ・同じ空きの数でのレベルの内訳(採る問題)')
    for n, bl in ((5, 9), (5, 10), (5, 11), (6, 15), (6, 16), (6, 17)): print(f' 下{n} 空き{bl}:', dict(sorted(Counter(d['L'] for d in B if d['n'] == n and d['blank'] == bl).items())))
    print('下の段のマス数だけが同じ隣のレベルの、試して戻す回数の中央:', {n: {L: sorted(Z)[len(Z)//2] for L in range(1, 6) if (Z := [d['naive']['fail'] for d in B if d['n'] == n and d['L'] == L])} for n in (4, 5, 6)})
    print('採る問題で、足し引きの条件が無いときの空きのうち足し引き:', {L: round(sum(sum(d['runs']) for d in Z)/sum(d['blank'] for d in Z), 2) for L in range(1, 6) if (Z := [d for d in A if d['L'] == L])}, 'あるとき:', {L: round(sum(sum(d['runs']) for d in Z)/sum(d['blank'] for d in Z), 2) for L in range(1, 6) if (Z := [d for d in B if d['L'] == L])})
    json.dump(B, open(TMP.replace('pool', 'supply'), 'w')); return B
def robust(m):
    """supply で採った問題で、数え方を変えたときにレベルが変わる割合"""
    B = json.load(open(TMP.replace('pool', 'supply'))); V = spread(alt_job, B)
    for alt in V[0]:
        X = [(d['L'], level(x[alt]['k'], x[alt]['h'], x[alt]['reads']) if x[alt] else None) for d, x in zip(B, V)]
        print(f'{alt}: 変わる{sum(a != b for a, b in X)/len(X):.3f} 範囲外へ{sum(b == 0 for _, b in X)/len(X):.3f} 2段以上{sum(bool(b) and abs(a-b) > 1 for a, b in X)/len(X):.3f} レベルごと', {L: f'{sum(a == L and b != L for a, b in X)}/{sum(a == L for a, _ in X)}' for L in range(1, 6)})
def table(m):
    B = json.load(open(TMP.replace('pool', 'supply')))
    for L in range(1, 6):
        Z = [d for d in B if d['L'] == L]; f = lambda g: q([g(d) for d in Z]); au = lambda d: sum(d['runs'][:-1])+d['auto']; rd = lambda d: d['blank']-sum(d['runs'])
        kinds = {}
        for d in Z:
            for x in {(r[0], min(r[1], 3)) for r in d['reads']}: kinds[x] = kinds.get(x, 0)+1
        print(f"L{L} {len(Z)}問 手で埋める形: 足し引き{f(lambda d: sum(d['runs']))} 割合{sum(sum(d['runs']) for d in Z)/sum(d['blank'] for d in Z):.2f} 読み後{f(lambda d: d['runs'][-1])} | 自動で埋める形: 手で入れるマス{f(lambda d: rd(d)+au(d))} うち足し引き{f(au)} 割合{sum(map(au, Z))/sum(rd(d)+au(d) for d in Z):.2f} 読み後{f(lambda d: d['auto'])} | 試して戻す解き方で入れる数 手{f(lambda d: round(d['naive']['inp']))} 自動{f(lambda d: round(d['naive']['auto']))}")
        print('   現れる読み(種類, 絞り直しの回数。3は3回以上):', {f'{a}{b}': round(c/len(Z), 2) for (a, b), c in sorted(kinds.items(), key=lambda z: -z[1])}, '最初に見せる数', f(lambda d: len(d['clue'])))
    for L in range(1, 6):
        Y = sorted([d for d in B if d['L'] == L], key=lambda d: (d['naive']['fail'], sum(d['runs']), d['v']))
        for tag, d in (('代表', Y[len(Y)//2]), ('いちばん軽い', Y[0]), ('いちばん重い', Y[-1])):
            G = geo(d['n'], False); v = G.build(d['v']); nm = lambda c: f'{G.cells[c][0]+1}段{G.cells[c][1]+1}'
            print(f"L{L} {tag} supply-{d['n']}-{d['i']}-{d['aim']} 答え{d['v']} 読み{d['h']} 空き{d['blank']} 足し引き{sum(d['runs'])} 試して戻す{d['naive']['fail']} {SETS[d['k']][0]}")
            for r in range(G.n-1, -1, -1): print('   '*r+' '.join(f"{(str(v[G.ix[r, i]]) if G.ix[r, i] in d['clue'] else '.'):^5}" for i in range(G.n-r)))
            a = need(G, v, d['clue'])[1]; it = iter(a['reads'])
            print('   ', ' → '.join(('足し引き ' if e[0] == 'S' else '読み[%s 絞り直し%d 通り%d] ' % next(it)[:3])+','.join(f'{nm(x)}={v[x]}' for x in e[1]) for e in a['order']))
def expected(m):
    """問題(下の段と見せるマス)を入力に、解き方の範囲・読み・足し引きの数・打ち切り・試す解き方の数を並べる。乱数は移さない"""
    p = TMP.replace('pool', 'supply'); B = json.load(open(p)) if os.path.exists(p) else supply(m); out = []
    def row(d, L): return dict(level=L, bottom=d['v'], clues=d['clue'], need=SETS[d['k']][0] if d['k'] is not None else None, readCount=d['h'], reads=d['reads'], sums=d['runs'], overCap=d['over'],
                               sumsNeededAfterLastRead=d['auto'], light=d['light'], trialUp=d['naive']['up'], trialDown=d['naive']['dn'])
    for L in range(1, 6): out += [row(d, L) for d in [d for d in B if d['L'] == L][:20]]
    bad = []; rng = random.Random('unrated'); G = geo(6)
    while len(bad) < 10:
        v, c = reduce(G, rng)
        if need(G, v, c)[0] is None: bad.append(dict(bottom=v[:6], clues=sorted(c)))
    json.dump(dict(rule=dict(cap=CAP, maxRounds=MAXR, maxUnknowns=MAXU, cellOrder='下の段の左から右、次に1つ上の段の左から右'), problems=out, unrated=bad),
              open(os.path.splitext(os.path.abspath(__file__))[0]+'.expected.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(out), '問と評価できない', len(bad), '問')
if __name__ == '__main__':
    mode = sys.argv[1]; m = float(sys.argv[2]) if len(sys.argv) > 2 else 1
    stop() if mode == 'stop' else globals()[mode](m)
