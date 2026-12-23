#!/usr/bin/env python3
"""経路接続の難易度の調査: 素朴な解き方（検査 D1 の試すモデル）。

draw    線をなぞって引き、ほかの線を切って引き直す。先は読まない（つなぐ → 余ったマスへふくらませる → 引き直す）
guess   決まる所（基本の読み）は引き、迷ったら色の線の先を1マス当てずっぽうに延ばす。行き詰まりが見えたら戻す
guess1  guess に、1手先の読み（行き止まり・切り離し）を足した人。先読みが要る所だけ当てずっぽうにする
"""
import heapq

import line_connect_difficulty as lc


def route(g, owner, terms, a, b, color, rng, cut_cost, via=None):
    """a から b への道。空きマスの重みは 0.3 + 指数分布（道筋を散らす）、ほかの線のマスは cut_cost を足す。ほかの丸は通れない。"""
    def dij(s, t, ban):
        dist = {s: 0.0}
        prev = {}
        q = [(0.0, s)]
        while q:
            d, c = heapq.heappop(q)
            if c == t:
                p = [c]
                while c != s:
                    c = prev[c]
                    p.append(c)
                return p[::-1]
            if d > dist[c]:
                continue
            for x in g.nb[c]:
                if x in ban or (x in terms and x != t):
                    continue
                w = 0.3 + rng.expovariate(1) + (0 if owner[x] in (0, color) else cut_cost)
                if d + w < dist.get(x, 1e9):
                    dist[x] = d + w
                    prev[x] = c
                    heapq.heappush(q, (d + w, x))
        return None
    if via is None or via in terms:
        return dij(a, b, ())
    p = dij(a, via, (b,))
    if not p:
        return None
    q = dij(via, b, set(p[:-1]))
    return p + q[1:] if q else None


def draw(g, terms, rng, per_line=30):
    """返り値: (解けたか, 引いた線の本数 ÷ 線の本数)。"""
    ends = {}
    for c, k in terms.items():
        ends.setdefault(k, []).append(c)
    K = len(ends)
    owner = [0] * g.n
    for c, k in terms.items():
        owner[c] = k
    path = {}
    cells = [c for c in range(g.n) if c not in g.holes]

    def erase(k):
        for c in path.pop(k, ()):
            if c not in terms:
                owner[c] = 0

    draws = 0
    while draws < per_line * K:
        todo = [k for k in ends if k not in path]
        via = None
        if todo:
            k = rng.choice(todo)
        else:
            # ふくらませる: 線の1辺を、隣の空き2マスへ回す
            grown = True
            while grown:
                grown = False
                for k in rng.sample(sorted(path), K):
                    p = path[k]
                    for i in rng.sample(range(len(p) - 1), len(p) - 1):
                        a, b = p[i], p[i + 1]
                        o = [(c, d) for c in g.nb[a] if not owner[c] for d in g.nb[b] if not owner[d] and d in g.nb[c]]
                        if o:
                            c, d = rng.choice(o)
                            p[i + 1:i + 1] = [c, d]
                            owner[c] = owner[d] = k
                            grown = True
                            break
            empty = [c for c in cells if not owner[c]]
            if not empty:
                return True, draws / K
            via = rng.choice(empty)
            k = rng.choice([owner[x] for x in g.nb[via] if owner[x]] or list(ends))
            if rng.random() < 0.3:
                k = rng.choice(list(ends))
        old = path.get(k)
        erase(k)
        a, b = ends[k]
        p = route(g, owner, terms, a, b, k, rng, 2.5, via)
        draws += 1
        if not p:
            if old and all(owner[c] in (0, k) for c in old):
                path[k] = old
                for c in old:
                    owner[c] = k
            continue
        for c in p:
            if owner[c] and owner[c] != k:
                erase(owner[c])
        for c in p:
            owner[c] = k
        path[k] = p
    return False, draws / K


def guess(g, terms, rng, read=False, max_undo=200):
    """返り値: 戻した回数（max_undo で打ち切り）。"""
    S = lc.State(g, terms)
    undos = [0]

    def settle():
        """決まる所を全部引く。行き詰まりが見えたら False。"""
        while read and S.left:
            hit = False
            for e in range(g.m):
                if S.st[e] >= 0:
                    continue
                for v in (1, 0):
                    mark = len(S.trail)
                    f = set()
                    bad = not S.put(e, v, f) or S.run(f, 0) >= 0
                    S.undo(mark)
                    if bad:
                        f = set()
                        if not S.put(e, 1 - v, f) or S.run(f, each_cut=False) >= 0:
                            return False
                        hit = True
                        break
            if not hit:
                return True
        return True

    def rec():
        if S.left == 0:
            return True
        tips = [c for c in range(g.n) if S.need[c] and S.col[c]]
        c = rng.choice(tips)
        opts = [e for e, _ in g.inc[c] if S.st[e] < 0]
        rng.shuffle(opts)
        for e in opts:
            mark = len(S.trail)
            f = set()
            if S.st[e] < 0:
                if S.put(e, 1, f) and S.run(f, each_cut=False) < 0 and settle() and rec():
                    return True
                if undos[0] >= max_undo:
                    return True
                S.undo(mark)
                undos[0] += 1
        return False

    if S.run(set(range(g.n)), each_cut=False) >= 0 or not settle():
        return max_undo
    rec()
    return min(undos[0], max_undo)


def main():
    """各候補を素朴な解き方で解き、JSONL に書く。

    python3 line_connect_difficulty_naive.py --inp a.jsonl b.jsonl --out n.jsonl --tries 5 --part 0/2
    """
    import argparse
    import json
    import os
    import random
    import time
    ap = argparse.ArgumentParser()
    ap.add_argument("--inp", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--tries", type=int, default=5)
    ap.add_argument("--part", default="0/1")
    ap.add_argument("--limit", type=float, default=1e9)
    a = ap.parse_args()
    i, m = map(int, a.part.split("/"))
    done = set()
    if os.path.exists(a.out):
        done = {(r["cond"], r["seed"]) for r in map(json.loads, open(a.out))}
    rows = [json.loads(x) for f in a.inp for x in open(f)]
    t0 = time.time()
    with open(a.out, "a") as f:
        for j, r in enumerate(rows):
            if j % m != i or not r["ok"] or (r["cond"], r["seed"]) in done:
                continue
            if time.time() - t0 > a.limit:
                break
            g = lc.Grid(r["W"], r["H"], r["holes"])
            t = lc.ends_of(r["paths"])
            rng = random.Random(f"naive:{r['cond']}:{r['seed']}")
            o = {"cond": r["cond"], "seed": r["seed"],
                 "draw": [draw(g, t, rng) for _ in range(a.tries)],
                 "guess": [guess(g, t, rng) for _ in range(a.tries)],
                 "guess1": [guess(g, t, rng, read=True) for _ in range(a.tries)]}
            f.write(json.dumps(o) + "\n")
            f.flush()


if __name__ == "__main__":
    main()
