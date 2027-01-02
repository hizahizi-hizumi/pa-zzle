"""採点の前提を決めるための模型の計測。条件と限界は「パイプパズル成績評価.md」に書いた。

引数: 盤の一辺 / 読みごとの問題数 / 問題を探す秒数（例: 7 30 50）
"""
import random, sys, time
from statistics import median
OPP = {1: 4, 2: 8, 4: 1, 8: 2}
rot = lambda m: ((m << 1) | (m >> 3)) & 15
def rots(m):
    r = [m]
    while rot(r[-1]) != m: r.append(rot(r[-1]))
    return r

class Grid:
    def __init__(s, n):
        s.n, s.N = n, n * n
        s.nb = [{} for _ in range(s.N)]
        for c in range(s.N):
            y, x = divmod(c, n)
            if y: s.nb[c][1] = c - n
            if x < n - 1: s.nb[c][2] = c + 1
            if y < n - 1: s.nb[c][4] = c + n
            if x: s.nb[c][8] = c - 1

def tree(g, rng):
    while True:
        m = [0] * g.N; seen = {rng.randrange(g.N)}
        while len(seen) < g.N:
            fr = [(c, d, t) for c in seen if bin(m[c]).count('1') < 3 for d, t in g.nb[c].items() if t not in seen]
            if not fr: break
            c, d, t = rng.choice(fr); m[c] |= d; m[t] |= OPP[d]; seen.add(t)
        else: return m

# 読み。level 1: 端と隣。level 2: 輪になる向きと、どこかが切り離される向きも外す。矛盾なら False
def prop(g, cs, level):
    while True:
        ch = True
        while ch:
            ch = False
            for c in range(g.N):
                keep = []
                for m in cs[c]:
                    for d in OPP:
                        t = g.nb[c].get(d); o = OPP[d]
                        if m & d:
                            if t is None or not any(k & o for k in cs[t]): break
                        elif t is not None and all(k & o for k in cs[t]): break
                    else: keep.append(m)
                if len(keep) < len(cs[c]):
                    cs[c] = keep; ch = True
                    if not keep: return False
        if level == 1: return True
        must = [15] * g.N; may = [0] * g.N
        for c in range(g.N):
            for m in cs[c]: must[c] &= m; may[c] |= m
        if not reach(g, may): return False
        if loop(g, must): return False
        for c in range(g.N):
            if len(cs[c]) == 1: continue
            a, b = must[c], may[c]; keep = []
            for m in cs[c]:
                must[c] = may[c] = m
                if reach(g, may) and not loop(g, must): keep.append(m)
            must[c], may[c] = a, b
            if len(keep) < len(cs[c]):
                cs[c] = keep; ch = True
                if not keep: return False
                break
        if not ch: return True

def reach(g, may):
    seen = {0}; st = [0]
    while st:
        c = st.pop()
        for d, t in g.nb[c].items():
            if may[c] & d and may[t] & OPP[d] and t not in seen: seen.add(t); st.append(t)
    return len(seen) == g.N

def loop(g, must):
    p = list(range(g.N))
    def f(a):
        while p[a] != a: a = p[a]
        return a
    for c in range(g.N):
        for d in (2, 4):
            t = g.nb[c].get(d)
            # 片側が決まれば、つながることは決まる
            if t is not None and (must[c] & d or must[t] & OPP[d]):
                a, b = f(c), f(t)
                if a == b: return True
                p[a] = b
    return False

def done(cs): return all(len(x) == 1 for x in cs)
def kind(g, base):
    cs = [list(x) for x in base]; prop(g, cs, 1)
    if done(cs): return 1
    prop(g, cs, 2)
    if done(cs): return 2
    while not done(cs):
        if not cut(g, cs): return 0
    return 3
def cut(g, cs):
    for c in range(g.N):
        if len(cs[c]) > 1:
            for m in cs[c]:
                t = [list(x) for x in cs]; t[c] = [m]
                if not prop(g, t, 2):
                    cs[c] = [k for k in cs[c] if k != m]; prop(g, cs, 2); return True
    return False

class Play:
    def __init__(s, g, start, sol):
        s.g, s.o, s.sol = g, list(start), sol
        s.t = [0] * g.N; s.last = None; s.v = [0] * g.N; s.wrong = 0
    def set(s, c, m):
        if s.o[c] == m: return
        if c != s.last: s.v[c] += 1; s.last = c
        while s.o[c] != m: s.o[c] = rot(s.o[c]); s.t[c] += 1
        if m != s.sol[c]: s.wrong += 1

def chase(p, src, known, rng, cap):       # 水の先のパイプを回し、合わなければ1つ前へ戻る
    g = p.g; st = dict(known)
    def options(c):
        r = []
        for m in rots(p.o[c]):
            k = 0
            for d in OPP:
                t = g.nb[c].get(d)
                if t is None:
                    if m & d: break
                elif t in st:
                    if bool(m & d) != bool(st[t] & OPP[d]): break
            else: r.append(m)
        return r
    def water():
        seen = {src}; q = [src]; fr = []
        while q:
            c = q.pop()
            if c not in st: continue
            for d, t in g.nb[c].items():
                if st[c] & d:
                    if t not in st: fr.append(t)
                    elif st[t] & OPP[d] and t not in seen: seen.add(t); q.append(t)
        return fr
    def go():
        if sum(p.t) > cap: return None
        fr = [src] if src not in st else water()
        if not fr: return len(st) == g.N
        c = rng.choice(fr)
        for m in options(c):
            p.set(c, m); st[c] = m
            r = go()
            if r or r is None: return r
            del st[c]
        return False
    return bool(go())

def board(p, base, rng, finder, cap):     # 止まったら、盤の上で仮に回して矛盾を探す
    g = p.g; cs = [list(x) for x in base]
    def put(k):
        for c in rng.sample(range(g.N), g.N):
            if len(k[c]) == 1: p.set(c, k[c][0])
    while True:
        if not prop(g, cs, 2): raise ValueError
        put(cs)
        if done(cs): return True
        if sum(p.t) > cap: return False
        todo = [(c, m) for c in range(g.N) if len(cs[c]) > 1 for m in cs[c]]; rng.shuffle(todo)
        best = None
        for c, m in todo:
            t = [list(x) for x in cs]; t[c] = [m]; ok = prop(g, t, 2)
            if finder:
                n = sum(len(x) == 1 for x in t)
                if not ok and (best is None or n < best[0]): best = (n, c, m, t)
                continue
            p.set(c, m); put(t)
            if sum(p.t) > cap: return False
            if ok and done(t): return True
            if not ok: cs[c] = [k for k in cs[c] if k != m]; break
        if finder:
            _, c, m, t = best; p.set(c, m); put(t); cs[c] = [k for k in cs[c] if k != m]

def auc(a, b):                            # a の方が大きい割合。0.5 なら見分けられない
    return sum((x > y) + .5 * (x == y) for x in a for y in b) / len(a) / len(b)
def cuts(g, base):                        # 読み切るまでに、仮定して外した向きの数
    cs = [list(x) for x in base]; prop(g, cs, 2); n = 0
    while not done(cs): cut(g, cs); n += 1
    return n

def pct(a, q): a = sorted(a); return a[min(len(a) - 1, int(q * len(a)))]
def trip(a, f='%.0f'): return '/'.join(f % pct(a, q) for q in (.1, .5, .9))

def main(n, want, limit):
    rng = random.Random(1344 + n); g = Grid(n); sets = {1: [], 2: [], 3: []}; seen = 0; t0 = time.time()
    while min(map(len, sets.values())) < want and time.time() - t0 < limit:
        sol = tree(g, rng); base = [rots(m) for m in sol]; k = kind(g, base); seen += 1
        if k and len(sets[k]) < want: sets[k].append((sol, base))
    sys.setrecursionlimit(9999)
    print(f'## {n}x{n} 調べた盤 {seen}')
    for k, ps in sets.items():
        if not ps: continue
        need_all = []; res = {}
        for sol, base in ps:
            nc = cuts(g, base)
            for _ in range(3):
                start = [rng.choice(rots(m)) for m in sol]; src = rng.randrange(g.N)
                need = [rots(start[c]).index(sol[c]) for c in range(g.N)]; need_all.append(sum(need))
                cap = 30 * g.N
                def rec(name, p, ok):
                    lap = sum((p.t[c] - need[c]) // len(rots(sol[c])) for c in range(g.N)) if ok else None
                    if ok: assert p.o == sol
                    res.setdefault(name, []).append((ok, sum(p.t), sum(need), lap, sum(max(0, v - 1) for v in p.v), p.wrong, nc))
                p = Play(g, start, sol); rec('水だけ追う', p, chase(p, src, {}, rng, cap))
                cs = [list(x) for x in base]; prop(g, cs, 1)
                p = Play(g, start, sol); kn = {c: cs[c][0] for c in range(g.N) if len(cs[c]) == 1}
                for c in kn: p.set(c, kn[c])
                rec('端と隣を読み残りは水を追う', p, chase(p, src, kn, rng, cap))
                if k == 3:
                    for nm, fi in (('盤の上で仮定(見つける人)', True), ('盤の上で仮定(手当たり次第)', False)):
                        p = Play(g, start, sol); rec(nm, p, board(p, base, rng, fi, cap))
        print(f'- 読み{k}: {len(ps)}問 必要な回数 {trip(need_all)}')
        be = {}
        for nm, r in res.items():
            s = [x for x in r if x[0]]
            if not s: print(f'  {nm}: 解けた 0%'); continue
            be[nm] = s
            print(f'  {nm}: 解けた {100*len(s)/len(r):.0f}% | 回した/必要 {trip([x[1]/x[2] for x in s], "%.1f")} | 余分な周 {trip([x[3] for x in s])}'
                  f' | 余分0 {100*sum(x[3]==0 for x in s)/len(s):.0f}% 2周以内 {100*sum(x[3]<=2 for x in s)/len(s):.0f}% | 後で回し直し {trip([x[4] for x in s])}'
                  f' | 1マスあたり余分 {trip([(x[1]-x[2])/g.N for x in s], "%.1f")} | 違う向きで止めた {sum(x[5] for x in s)} 余分な周の計 {sum(x[3] for x in s)}')
        if k == 3:
            a = be['端と隣を読み残りは水を追う']; print(f'  仮定して外した向きの数 {trip([x[6] for x in a])}')
            for nm, s in be.items():
                q = [x for x in s if x[1] - x[2] < 10 * x[6]]
                print(f'  {nm}: 外した向き1つあたりの余分な回数 {trip([(x[1]-x[2])/x[6] for x in s], "%.1f")} | 10回未満 {100*len(q)/len(s):.0f}%、'
                    f'うち余分3周以上 {100*sum(x[3]>2 for x in q)/max(1,len(q)):.0f}%、うち後で回し直し3回以上 {100*sum(x[4]>2 for x in q)/max(1,len(q)):.0f}%')
                if nm[0] == '盤': print(f'    水を追う人との見分け: 余分な周 {auc([x[3] for x in a],[x[3] for x in s]):.2f} 回し直し {auc([x[4] for x in a],[x[4] for x in s]):.2f}')
main(int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3]))
