"""詰め込みパズルの採点の前提の計測。標準ライブラリだけ。使い捨ての調査コード。

使い方: python3 packing_puzzle_scoring.py [5 6 7 8]   (引数は枠の一辺。省くと全部。乱数の種は一辺ごとに固定)
盤の作り方と解の数え方は packing_puzzle_alignment.py を使う。
条件: 回転あり・裏返しなし・ピース4〜6マス・答えが1つ・枠は回転で自分に重ならないもの。

測ること
 A. 間違った置き方の矛盾が、置いた直後の盤にどれだけ現れるか
 B. 読む深さごとに、置き直しなしで解き切れる問題の割合
 C. 遊び方の模型ごとの、外した回数と、正しい所にあったのに外した割合
 D. 始めの向きから答えの向きへ回すのに最低限要るタップ数(始めの向きは乱数)
"""
import random, statistics as st, sys, time

sys.dont_write_bytecode = True
from packing_puzzle_alignment import canon, dissect, frame, orients, rot, solve

COND = {5: (3, 30), 6: (4, 30), 7: (6, 20), 8: (8, 12)}  # 一辺: (欠けのマス数, 盤の数)
CAP = 3000  # 模型が外した回数の打ち切り


class Board:
    def __init__(s, cells, pieces, solution):
        s.cells = sorted(cells); s.idx = {q: i for i, q in enumerate(s.cells)}
        s.n = len(s.cells); s.full = (1 << s.n) - 1
        s.nb = [[s.idx[q] for q in ((r+1, k), (r-1, k), (r, k+1), (r, k-1)) if q in s.idx] for r, k in s.cells]
        s.edge = [4 - len(x) for x in s.nb]
        cs = [canon(p, True, False) for p in pieces]
        s.kinds = sorted(set(cs)); s.left0 = tuple(cs.count(k) for k in s.kinds); s.size = [len(k) for k in s.kinds]
        s.sol = set(solution); s.by = [[] for _ in range(s.n)]; s.pl = []
        for t, kind in enumerate(s.kinds):
            seen = set()
            for o in orients(kind, True, False):
                for r, k in s.cells:
                    q = [(r+a, k+b-o[0][1]) for a, b in o]
                    if all(x in s.idx for x in q):
                        m = sum(1 << s.idx[x] for x in q)
                        if m not in seen:
                            seen.add(m); s.pl.append((t, m))
                            for x in q: s.by[s.idx[x]].append((t, m))

    def options(s, i, occ, left): return [(t, m) for t, m in s.by[i] if left[t] and not m & occ]

    def areas(s, occ):
        free = [i for i in range(s.n) if not occ >> i & 1]; seen = set(); out = []
        for i in free:
            if i in seen: continue
            stack = [i]; seen.add(i); c = 0
            while stack:
                j = stack.pop(); c += 1
                for q in s.nb[j]:
                    if q not in seen and not occ >> q & 1: seen.add(q); stack.append(q)
            out.append(c)
        return out

    def pocket(s, occ, left):
        """0: 無し 1: どのピースも入らない小さいすき間 2: 残りのマス数の組み合わせで埋まらない"""
        if occ == s.full: return 0
        a = s.areas(occ); rest = [z for z, c in zip(s.size, left) for _ in range(c)]
        if min(a) < min(rest): return 1
        sums = 1
        for z in rest: sums |= sums << z
        return 0 if all(sums >> x & 1 for x in a) else 2

    def dead(s, occ, left):
        cover = occ
        for t, m in s.pl:
            if left[t] and not m & occ: cover |= m
        return cover != s.full


def use(left, t): return left[:t] + (left[t]-1,) + left[t+1:]


def tight(b, occ, rng):
    """まわりが最も塞がった空きマス"""
    best = max(b.edge[i] + sum(occ >> q & 1 for q in b.nb[i]) for i in range(b.n) if not occ >> i & 1)
    return rng.choice([i for i in range(b.n) if not occ >> i & 1 and b.edge[i] + sum(occ >> q & 1 for q in b.nb[i]) == best])


def next_read(b, occ, left, depth, limit=12):
    """読みで決まる一手か、(None, 最も候補の少ないマスの候補)。depth 1: 入る形が1つ 2: +小さいすき間 3: +入れられないマス 4: +仮に置いて1つに決まる所を追う"""
    ops = sorted((o for i in range(b.n) if not occ >> i & 1 for o in [b.options(i, occ, left)]), key=len)
    if not ops[0]: return None, []
    memo = {}
    def ok(p):
        if p not in memo:
            t, m = p; l = use(left, t)
            memo[p] = not (depth > 1 and b.pocket(occ | m, l)) and not (depth > 2 and b.dead(occ | m, l)) \
                and not (depth > 3 and classify(b, occ, left, m, t) != "見えない")
        return memo[p]
    best = None
    for o in ops:
        if len(o) > limit and best is not None: break
        o = [p for p in o if ok(p)]
        if len(o) == 1: return o[0], None
        if not o: return None, []
        if best is None or len(o) < len(best): best = o
    return None, best


def read_only(b, depth):
    occ, left, k = 0, b.left0, 0
    while occ != b.full:
        p, _ = next_read(b, occ, left, depth)
        if p is None: return False, k
        occ |= p[1]; left = use(left, p[0]); k += 1
    return True, k


class Stop(Exception): pass


def play(b, mode, rng):
    """reader: 読みで決まる所を置き、決まらなければ候補の少ない所で盤の上で試す
       trier: まわりの塞がったマスに合う形を、小さいすき間だけ見て試す / blind: すき間も見ずに試す"""
    c = {"rm": 0, "good": 0}
    def drop(m):
        c["rm"] += 1; c["good"] += m in b.sol
        if c["rm"] >= CAP: raise Stop
    def go(occ, left):
        if occ == b.full: return True
        if mode == "reader":
            p, o = next_read(b, occ, left, 3)
            o = [p] if p else o[:]
        else:
            o = b.options(tight(b, occ, rng), occ, left)
            if mode == "trier": o = [(t, m) for t, m in o if b.pocket(occ | m, use(left, t)) != 1]
        rng.shuffle(o)
        for t, m in o:
            if go(occ | m, use(left, t)): return True
            drop(m)
        return False
    try: go(0, b.left0)
    except Stop: pass
    return c["rm"], c["good"]


def classify(b, occ, left, m, t):
    occ |= m; left = use(left, t); k = b.pocket(occ, left)
    if k == 2: return "すき間のマス数"
    if b.dead(occ, left): return "入れられないマス"
    while occ != b.full:
        o = min((b.options(i, occ, left) for i in range(b.n) if not occ >> i & 1), key=len)
        if len(o) != 1: return "見えない"
        occ |= o[0][1]; left = use(left, o[0][0])
        if b.pocket(occ, left) or (occ != b.full and b.dead(occ, left)): return "1つに決まる所を追う"
    return "見えない"


def q(v): v = sorted(v); return f"中央値 {st.median(v):g} (四分位 {v[len(v)//4]:g}〜{v[3*len(v)//4]:g}, 最大 {v[-1]:g})"


def main(side):
    t0 = time.time(); cut, want = COND[side]; rng = random.Random(1000 + side); boards = []; turns = []; tried = 0
    while len(boards) < want:
        c = frame(side, side, cut, rng); ps = dissect(c, rng, 4, 6); tried += 1
        if not ps or {(k, side-1-r) for r, k in c} == c or {(side-1-r, side-1-k) for r, k in c} == c: continue
        sols, nodes, _ = solve(c, ps, True, False)
        if nodes > 60000 or len(sols) != 1: continue
        boards.append(Board(c, ps, next(iter(sols)))); total = 0
        for p in ps:
            goal = orients(p, False, False)[0]; now = rng.choice([goal, rot(goal), rot(rot(goal)), rot(rot(rot(goal)))])
            while now != goal: now = rot(now); total += 1
        turns.append(total)
    print(f"\n== {side}x{side} 欠け{cut} 盤{want} (試した枠 {tried}) ピース 平均{st.mean(sum(b.left0) for b in boards):.1f}")
    snug = Snug = 0; cls = {}
    for b in boards:
        occ, left = 0, b.left0
        while occ != b.full:
            i = tight(b, occ, rng); o = b.options(i, occ, left); fit = [(t, m) for t, m in o if b.pocket(occ | m, use(left, t)) != 1]
            Snug += len(o) - 1; snug += len(fit) - 1; ans = next(p for p in o if p[1] in b.sol)
            for t, m in rng.sample([p for p in fit if p != ans], min(6, len(fit) - 1)):
                k = classify(b, occ, left, m, t); cls[k] = cls.get(k, 0) + 1
            occ |= ans[1]; left = use(left, ans[0])
    n = sum(cls.values())
    print(f"A 間違った置き方 {Snug}, うち直後に4マス未満のすき間が残る {100*(Snug-snug)/Snug:.0f}%")
    print(f"  残りから抽出 {n}: " + ", ".join(f"{k} {100*v/n:.0f}%" for k, v in sorted(cls.items())))
    for d in (1, 2, 3, 4):
        r = [read_only(b, d) for b in boards]
        print(f"B 深さ{d}: 置き直しなしで解き切れる {sum(x for x, _ in r)}/{want}, 止まるまでに置ける数 平均{st.mean(k for _, k in r):.1f}")
    for mode, rep in (("reader", 3), ("trier", 10), ("blind", 10)):
        r = [play(b, mode, rng) for b in boards for _ in range(rep)]
        rm = sum(x for x, _ in r)
        print(f"C {mode}: 外した回数 {q([x for x, _ in r])}, 0回 {100*sum(x == 0 for x, _ in r)/len(r):.0f}%, "
              f"打ち切り {sum(x >= CAP for x, _ in r)}/{len(r)}, 正しい所から外した {100*sum(g for _, g in r)/max(1, rm):.0f}%", flush=True)
    print(f"D 要る回転のタップ {q(turns)}, 最小 {min(turns)}   {time.time()-t0:.0f}s", flush=True)


if __name__ == "__main__":
    for s in map(int, sys.argv[1:] or COND): main(s)
