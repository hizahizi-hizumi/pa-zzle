import json, random, statistics as st, sys, time
U, S, W = 0, 1, 2
# (名前, n, 船, 最初に見えるマスの数, 盤の数)。比較のための試作の条件で、レベルの設計ではない
CONDS = [("6x6", 6, [3, 2, 2, 1, 1, 1], 2, 60), ("8x8", 8, [4, 3, 2, 2, 1, 1, 1], 3, 40),
         ("8x8 見えるマス多め", 8, [4, 3, 2, 2, 1, 1, 1], 7, 40)]

def slots(n, L):
    for r in range(n):
        for c in range(n - L + 1):
            yield [(r, c + i) for i in range(L)]
            if L > 1: yield [(c + i, r) for i in range(L)]

def around(n, cells):
    return {(r + a, c + b) for r, c in cells for a in (-1, 0, 1) for b in (-1, 0, 1)
            if 0 <= r + a < n and 0 <= c + b < n}

def place(n, fleet, rng):
    while True:
        used, blocked = set(), set()
        for L in fleet:
            ok = [s for s in slots(n, L) if not blocked & set(s)]
            if not ok: break
            s = rng.choice(ok); used |= set(s); blocked |= around(n, s)
        else: return used

def shape(n, ships, p):
    if p not in ships: return "sea"
    r, c = p
    return tuple(q in ships for q in ((r-1, c), (r+1, c), (r, c-1), (r, c+1)))

def solutions(n, fleet, R, C, givens, limit, nodes=60000):
    """givens は {マス: 見える形}。解を limit 個まで数える。打ち切りなら None"""
    found, cnt = set(), [0]
    seaset = {p for p, g in givens.items() if g == "sea"}
    shipset = {p for p, g in givens.items() if g != "sea"}
    allslots = {L: [(tuple(s), around(n, s)) for s in slots(n, L)] for L in set(fleet)}
    def rec(i, start, used, blocked, r_, c_):
        cnt[0] += 1
        if cnt[0] > nodes or len(found) >= limit: return
        if i == len(fleet):
            if shipset <= used and all(shape(n, used, p) == givens[p] for p in shipset): found.add(frozenset(used))
            return
        L = fleet[i]
        for k in range(start, len(allslots[L])):
            s, ar = allslots[L][k]
            if any(q in blocked or q in seaset for q in s): continue
            rr, cc = list(r_), list(c_)
            for a, b in s: rr[a] -= 1; cc[b] -= 1
            if min(rr) < 0 or min(cc) < 0: continue
            rec(i + 1, k + 1 if i + 1 < len(fleet) and fleet[i + 1] == L else 0, used | set(s), blocked | ar, rr, cc)
    rec(0, 0, set(), set(), R, C)
    return None if cnt[0] > nodes else found

def make(n, fleet, k, rng):
    while True:
        ships = place(n, fleet, rng)
        R = [sum((r, c) in ships for c in range(n)) for r in range(n)]
        C = [sum((r, c) in ships for r in range(n)) for c in range(n)]
        cells = [(r, c) for r in range(n) for c in range(n)]
        g = {p: shape(n, ships, p) for p in rng.sample(cells, k)}
        s = solutions(n, fleet, R, C, g, 2)
        if s is not None and len(s) == 1: return ships, R, C, g

class Board:
    def __init__(b, n, fleet, R, C, g):
        b.n, b.fleet, b.R, b.C, b.g = n, fleet, R, C, g
        b.lines = [([(r, c) for c in range(n)], R[r]) for r in range(n)] + [([(r, c) for r in range(n)], C[c]) for c in range(n)]
        b.start = {(r, c): U for r in range(n) for c in range(n)}
        for p, s in g.items():
            b.start[p] = W if s == "sea" else S
            if s == "sea": continue
            r, c = p
            for q, on in zip(((r-1, c), (r+1, c), (r, c-1), (r, c+1)), s):
                if q in b.start: b.start[q] = S if on else W
    def runs(b, x):
        out = []
        for cells, _ in b.lines:
            run = []
            for p in cells + [None]:
                if p is not None and x[p] == S: run.append(p)
                elif run: out.append(run); run = []
        return out
    def notice(b, x):
        """合意した知らせ: くっつき・数字の超過・長すぎ・多すぎ（両端が閉じた船だけで数える）"""
        for (r, c), v in x.items():
            if v == S and (x.get((r+1, c+1)) == S or x.get((r+1, c-1)) == S): return True
        if any(sum(x[p] == S for p in cells) > k for cells, k in b.lines): return True
        rs = b.runs(x)
        if any(len(r) > b.fleet[0] for r in rs): return True
        closed = {}
        for run in rs:
            if all(x.get(q, W) == W for q in around(b.n, run) - set(run)):
                closed[tuple(run)] = len(run)
        lens = [l for t, l in closed.items() if l > 1] + [1] * (sum(l == 1 for l in closed.values()))
        return any(lens.count(L) > b.fleet.count(L) for L in set(lens))
    def short(b, x):
        """数字に足りる空きが無くなった行・列（知らせの対象ではないが、盤を見れば分かる）"""
        return any(sum(x[p] != W for p in cells) < k for cells, k in b.lines)
    def step(b, x):
        """数字1つと隣接だけの読みを1巡する"""
        y = dict(x)
        for (r, c), v in x.items():
            if v == S:
                for q in ((r-1, c-1), (r-1, c+1), (r+1, c-1), (r+1, c+1)):
                    if y.get(q) == U: y[q] = W
        for cells, k in b.lines:
            s, u = sum(x[p] == S for p in cells), [p for p in cells if x[p] == U]
            if u and s == k:
                for p in u: y[p] = W
            elif u and s + len(u) == k:
                for p in u:
                    if y[p] == U: y[p] = S
        return y
    def settle(b, x):
        while True:
            y = b.step(x)
            if b.notice(y) or b.short(y): return y, True
            if y == x: return x, False
            x = y

med = lambda v: round(st.median(v), 2) if v else None
def spread(v):
    v = sorted(v); return [med(v), v[len(v) // 10], v[len(v) * 9 // 10]] if v else None

t0, out = time.time(), {}
for ci, (name, n, fleet, k, N) in enumerate(CONDS):
    rng = random.Random(20261223 + ci)
    hit, first, kinds = [], [], {"知らせがすぐ出る": 0, "足りない数字がすぐ見える": 0, "簡単な読みを進めると行き詰まる": 0, "簡単な読みでは何も起きない": 0}
    stalls, sea, by_line, wrong, removed, guesses, solved0 = [], [], [], [], [], [], 0
    for _ in range(N):
        ships, R, C, g = make(n, fleet, k, rng)
        b = Board(n, fleet, R, C, g)
        x, bad = b.settle(b.start); assert not bad
        free = [p for p in b.start if p not in g]
        # 盤に船だけを置いた最初の状態で、答えに無いマスを押したときに知らせが出る割合
        bare = {p: (S if v == S else U) for p, v in b.start.items()}
        ws = [p for p in free if bare[p] == U and p not in ships]
        first.append(sum(b.notice({**bare, p: S}) for p in ws) / len(ws))
        # 正しい道をたどり、簡単な読みが止まるたびに調べる
        cnt = 0
        while any(v == U for v in x.values()):
            und = [p for p, v in x.items() if v == U]
            if not any(p in ships for p in und): break
            cnt += 1; hit.append(sum(p in ships for p in und) / len(und))
            for p in und:
                if p in ships: continue
                y = {**x, p: S}
                if b.notice(y): kinds["知らせがすぐ出る"] += 1
                elif b.short(b.step(y)) or b.short(y): kinds["足りない数字がすぐ見える"] += 1
                elif b.settle(y)[1]: kinds["簡単な読みを進めると行き詰まる"] += 1
                else: kinds["簡単な読みでは何も起きない"] += 1
            p = rng.choice(und); x[p] = S if p in ships else W
            x, bad = b.settle(x); assert not bad
        stalls.append(cnt); solved0 += cnt == 0
        # 海の印の数と、数字がちょうどになった行・列に入る割合（完成図で数える）
        seas = [p for p in free if p not in ships]; sea.append(len(seas))
        # 試して見る遊び方: 止まるたびに未定のマスへ船を仮に置き、行き詰まったら戻す
        c = {"guess": 0, "wrong": 0, "removed": 0}
        def play(x):
            x0 = x; x, bad = b.settle(x)
            if bad: return x, False
            und = [p for p, v in x.items() if v == U]
            if not und or sum(v == S for v in x.values()) == sum(R):
                return x, {p for p, v in x.items() if v == S} == ships
            p = rng.choice(und); c["guess"] += 1; c["wrong"] += p not in ships
            y, ok = play({**x, p: S})
            if ok: return y, True
            c["removed"] += sum(v == S and x[q] != S for q, v in y.items())
            return play({**x, p: W})
        y, ok = play(b.start); assert ok
        guesses.append(c["guess"]); wrong.append(c["wrong"]); removed.append(c["removed"])
    tot = sum(kinds.values())
    out[name] = {"船": fleet, "見えるマス": k, "盤": N, "船のマス": sum(fleet), "簡単な読みだけで解けた盤": solved0,
        "止まった局面の数(中央値,p10,p90)": spread(stalls), "未定のマスが船の割合(中央値)": med(hit),
        "最初の盤で誤りに知らせが出る割合(中央値)": med(first),
        "止まった局面の誤りの内訳": {a: round(v / tot, 3) for a, v in kinds.items()}, "内訳の件数": tot,
        "海の印を全部付ける数": spread(sea), "試す遊び: 仮置き": spread(guesses), "うち誤り": spread(wrong), "消す船のマス": spread(removed)}
out["秒"] = round(time.time() - t0, 1)
print(json.dumps(out, ensure_ascii=False, indent=1))
