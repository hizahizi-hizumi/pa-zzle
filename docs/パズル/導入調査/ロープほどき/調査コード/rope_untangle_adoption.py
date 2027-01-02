import random, sys, itertools
from collections import defaultdict
def cr(a, b): return (a[0] < b[0] < a[1]) != (a[0] < b[1] < a[1])
def canon(rs):  # 下から上への並び。重なる組の上下だけが同じなら同じ盤とみなす
    rs = list(rs); out = []
    while rs:
        r = min(r for i, r in enumerate(rs) if not any(cr(rs[j], r) for j in range(i)))
        rs.remove(r); out.append(r)
    return tuple(out)
def X(s): return sum(cr(a, b) for a, b in itertools.combinations(s, 2))
def moves(s, m, cover=True):  # (次の盤, 動かしたロープの重なりの前, 後)
    used = {h for r in s for h in r}
    for i, r in enumerate(s):
        if cover and any(cr(r, q) for q in s[i+1:]): continue
        rest = s[:i] + s[i+1:]; was = sum(cr(r, q) for q in rest)
        for keep in r:
            for h in range(m):
                if h in used: continue
                n = (min(keep, h), max(keep, h))
                yield canon(rest + (n,)), was, sum(cr(n, q) for q in rest)
def bfs(s, m, ok=lambda w, n: True, cover=True, cap=150000):  # 最短手数。-1 解けない、-2 打ち切り
    seen = {s}; f = [s]; d = 0
    while f:
        d += 1; g = []
        for t in f:
            for u, w, n in moves(t, m, cover):
                if u in seen or not ok(w, n): continue
                if X(u) == 0: return d
                seen.add(u); g.append(u)
        if len(seen) > cap: return -2
        f = g
    return -1
def anyorder(s, m):  # 重ならない所へ外す手だけを、どの順・どの穴で打っても終わるか
    memo = {}
    def go(t):
        if X(t) == 0: return True
        if t not in memo:
            nx = [u for u, w, n in moves(t, m) if w > 0 and n == 0]
            memo[t] = bool(nx) and all(go(u) for u in nx)
        return memo[t]
    return go(s)
m, e, N = map(int, sys.argv[1:4]); k = (m - e) // 2; rng = random.Random(1351000 + m * 10 + e)
by = defaultdict(lambda: [0] * 5); edges = noback = i = 0; bad = [0, 0]
while i < N:
    h = rng.sample(range(m), 2 * k); s = canon([tuple(sorted(h[2*j:2*j+2])) for j in range(k)])
    if X(s) == 0: continue
    i += 1; d = bfs(s, m)
    if d < 0: bad[d + 2] += 1; continue
    f = bfs(s, m, cover=False)
    row = (1, anyorder(s, m), bfs(s, m, lambda w, n: w > 0 and n == 0) > 0, bfs(s, m, lambda w, n: n < w) == -1, f > 0 and d > f)
    for key in ('all', '1-3' if d < 4 else '4-5' if d < 6 else '6+'):
        for j, v in enumerate(row): by[key][j] += v
    for u, _, _ in moves(s, m):
        edges += 1; noback += s not in {v for v, _, _ in moves(u, m)}
print(f'穴{m} 空き{e} ロープ{k}: 打ち切り{bad[0]} 解けない{bad[1]} 手{edges} 戻せない手{noback} [盤, 順を問わず外すだけ, 外すだけで解ける, 減る手だけでは解けない, 押さえで手数増]', dict(by), flush=True)
