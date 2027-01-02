"""数字ピラミッド 導入判断: 計算だけで進む割合を測る。標準ライブラリだけ。
使い方: python3 number_pyramid_adoption.py [問題数=300] [seed=1]
マスは (段, 位置)。段0がいちばん下。
手の種類:
  S  3マス組の2つが分かっていて、足し算か引き算で残りが決まる
  2  組ごとに入りうる数を絞る(下の段の重なりなしを含む)と、どこかのマスが1つに決まる
  3  1つの分かっている数を、その下にある下の段のマス全部の足し合わせに直して絞ると決まる
  4  上のどれでも決まらない(2つ以上の数を同時に使う)。答えから1マス置いて先へ進める
"""
import sys, random, itertools
from collections import Counter
from fractions import Fraction
from math import comb
from statistics import median

def cells(n): return [(r, i) for r in range(n) for i in range(n - r)]
def build(b):
    g = {(0, i): v for i, v in enumerate(b)}
    for r in range(1, len(b)):
        for i in range(len(b) - r): g[r, i] = g[r-1, i] + g[r-1, i+1]
    return g

class Board:
    def __init__(s, n, distinct):
        s.n, s.distinct, s.cells = n, distinct, cells(n)
        s.tri = [((r, i), (r-1, i), (r-1, i+1)) for r in range(1, n) for i in range(n - r)]
        s.bots = list(itertools.permutations(range(1, 10), n) if distinct else itertools.product(range(1, 10), repeat=n))
        buf = {}
        size = len(s.bots) // 8 + 1
        for k, b in enumerate(s.bots):
            for c, v in build(b).items():
                a = buf.get((c, v))
                if a is None: a = buf[c, v] = bytearray(size)
                a[k >> 3] |= 1 << (k & 7)
        s.bits = {k: int.from_bytes(a, 'little') for k, a in buf.items()}
        s.all = (1 << len(s.bots)) - 1
        s.dom0 = {c: {v for (d, v) in s.bits if d == c} for c in s.cells}
    def unique(s, g, clue):
        x = s.all
        for c in clue: x &= s.bits[c, g[c]]
        return x & (x - 1) == 0
    def reduce(s, rng):
        g = build(rng.choice(s.bots)); clue = set(s.cells); order = s.cells[:]; rng.shuffle(order)
        for c in order:
            clue.discard(c)
            if not s.unique(g, clue): clue.add(c)
        return g, clue
    def rank(s, clue):
        m = [[Fraction(comb(r, j - i)) if i <= j <= i + r else Fraction(0) for j in range(s.n)] for r, i in clue]
        k = 0
        for col in range(s.n):
            p = next((i for i in range(k, len(m)) if m[i][col]), None)
            if p is None: continue
            m[k], m[p] = m[p], m[k]
            for i in range(k+1, len(m)):
                f = m[i][col] / m[k][col]
                m[i] = [a - f*b for a, b in zip(m[i], m[k])]
            k += 1
        return k
    def shrink(s, dom, level):
        """組ごとの絞り込みを、変わらなくなるまで。level 3 は1つの数を下の段まで開いた絞り込みも使う"""
        ch = True
        while ch:
            ch = False
            for t, a, b in s.tri:
                neq = s.distinct and a[0] == 0
                ok = [(x, y) for x in dom[a] for y in dom[b] if x + y in dom[t] and not (neq and x == y)]
                for c, new in ((a, {x for x, _ in ok}), (b, {y for _, y in ok}), (t, {x+y for x, y in ok})):
                    if new != dom[c]: dom[c] = new; ch = True
            if s.distinct:
                for i in range(s.n):
                    if len(dom[0, i]) == 1:
                        for j in range(s.n):
                            if j != i and dom[0, i] & dom[0, j]: dom[0, j] = dom[0, j] - dom[0, i]; ch = True
            if level == 3 and not ch:
                for r, i in s.cells:
                    if r < 2 or len(dom[r, i]) > 1: continue
                    tot = next(iter(dom[r, i])); keep = [set() for _ in range(r+1)]
                    def rec(k, rest, got):
                        if k == r:
                            if rest in dom[0, i+k] and not (s.distinct and rest in got):
                                for j, v in enumerate(got + (rest,)): keep[j].add(v)
                            return
                        for v in dom[0, i+k]:
                            if rest - comb(r, k)*v > 0 and not (s.distinct and v in got): rec(k+1, rest - comb(r, k)*v, got + (v,))
                    rec(0, tot, ())
                    for j in range(r+1):
                        if keep[j] != dom[0, i+j]: dom[0, i+j] = keep[j]; ch = True
        return dom
    def solve(s, g, clue):
        known = set(clue); seq = ''; big = 0; rest_up = None
        def note():
            nonlocal rest_up
            if rest_up is None and all((0, i) in known for i in range(s.n)): rest_up = len(s.cells) - len(known)
        note()
        while len(known) < len(s.cells):
            opts = [(c, ) for t in s.tri for c in t if c not in known and sum(d in known for d in t) == 2]
            if opts:
                c = min(opts)[0]; known.add(c); seq += 'S'; note()
                big += max(g[c], 0) >= 100
                continue
            for level in (2, 3):
                dom = {c: ({g[c]} if c in known else set(s.dom0[c])) for c in s.cells}
                s.shrink(dom, level)
                hit = [c for c in s.cells if c not in known and len(dom[c]) == 1]
                if hit: break
            if hit:
                assert dom[hit[0]] == {g[hit[0]]}
                known.add(hit[0]); seq += str(level)
            else: known.add(min(c for c in s.cells if c not in known)); seq += '4'
            note()
        return seq, rest_up, big

def q(v): v = sorted(v); return f'{median(v):g}({v[len(v)//10]}-{v[len(v)*9//10]})'
def report(name, B, ps):
    N = len(ps); R = []
    for g, clue in ps:
        seq, up, big = B.solve(g, clue); rk = B.rank(clue)
        R.append((seq, up, big, rk, len(clue)))
    s = [r[0] for r in R]; only = [not x.strip('S') for x in s]
    full = [r[3] == B.n for r in R]
    shape = Counter(s)
    print(f'{name}: 件数{N} 最初の数{q([r[4] for r in R])} 足し引きだけ{sum(only)} '
          f'足し引きだけでは止まるが式の数は足りる{sum(f and not o for f, o in zip(full, only))} '
          f'1〜9の決まりが要る{N - sum(full)}')
    print(f'   いちばん上の手: 2={sum(max(x)=="2" for x in [y.replace("S","0") for y in s])} 3={sum("3" in y and "4" not in y for y in s)} 4={sum("4" in y for y in s)}'
          f' / 埋める数{q([len(x) for x in s])} うち足し引き以外{q([len(x.replace("S","")) for x in s])}'
          f' 足し引きの割合(合計){sum(x.count("S") for x in s)/sum(map(len, s)):.2f}')
    nz = [x for x, o in zip(s, only) if not o]
    if nz: print(f'   止まる問題{len(nz)}件で: 止まる回数 1={sum(len(x.replace("S",""))==1 for x in nz)} 2={sum(len(x.replace("S",""))==2 for x in nz)} 3以上={sum(len(x.replace("S",""))>=3 for x in nz)}'
          f' 最初の手から止まる{sum(x[0] != "S" for x in nz)} 最後に止まった後の足し引き{q([len(x) - len(x.rstrip("S")) for x in nz])}')
    print(f'   下の段がそろった後に残るマス{q([r[1] for r in R])} 3桁になる足し引き(1問平均){sum(r[2] for r in R)/N:.2f} 手の並びの種類{len(shape)} 最多{shape.most_common(1)[0][1]}件', flush=True)

if __name__ == '__main__':
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 300; seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    for n in (4, 5, 6):
        for distinct in (False, True):
            if n == 6 and not distinct: continue
            B = Board(n, distinct); rng = random.Random(f'{seed}-{n}-{distinct}')
            ps = [B.reduce(rng) for _ in range(N)]
            tag = f'下の段{n} ' + ('同じ数は1回' if distinct else '同じ数も可')
            report(tag, B, ps)
            if distinct:
                for add in (1, 2, 3):
                    qs = [(g, clue | set(rng.sample(sorted(set(B.cells) - clue), add))) for g, clue in ps]
                    report(f'{tag} 数を{add}個足す', B, qs)
