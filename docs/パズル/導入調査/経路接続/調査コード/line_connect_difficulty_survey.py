#!/usr/bin/env python3
"""経路接続の難易度の調査: 生成条件を巡回して候補を作り、特徴を JSONL に書く。途中から再開できる。

  python3 line_connect_difficulty_survey.py --out a.jsonl --cond 8x8:7:6:0,9x9:8:6:300 --seeds 0-20

条件は 幅x高さ:線の本数:生成で許す読みの深さ:手ごわくする手直しの回数[:穴の数]。最短の線は3マス。
"""
import argparse
import json
import os
import random
import time

import line_connect_difficulty as lc

ENDGAME = 8  # 未定のマスがこれ以下の手詰まりは「終盤」（残りを見渡せる）


def hardness(sv):
    """手直しの向き（生成を寄せるためだけの量。分類には使わない）。"""
    return sum({"dead": 1, "cut": 1, "cross": 2, "neck": 2}.get(s["tier"], 2 + 2 * s["d"]) for s in sv["stalls"] if s["open"] > ENDGAME)


def push(g, paths, mn, cap, rng, steps):
    """一意で読めることを保ったまま、手詰まりが深く多くなる向きへつなぎ替える。"""
    cur = hardness(lc.human_solve(g, lc.ends_of(paths), max_depth=cap)[0])
    n = 0
    while n < steps:
        q = lc.move(g, paths, mn, rng)
        if q is None:
            continue
        n += 1
        t = lc.ends_of(q)
        if lc.open_cells(g, t, cap):
            continue
        h = hardness(lc.human_solve(g, t, max_depth=cap)[0])
        if h >= cur or rng.random() < 0.05:
            paths, cur = q, h
    return paths


def make(W, H, K, cap, hard, holes, seed, steps=2500, mn=3):
    rng = random.Random(f"{W}x{H}:{K}:{cap}:{hard}:{holes}:{seed}")
    hs = ()
    g = lc.Grid(W, H)
    paths = None
    if holes:
        for _ in range(200):
            hs = tuple(sorted(rng.sample(range(W * H), holes)))
            g = lc.Grid(W, H, hs)
            if any(len(g.nb[c]) < 2 for c in range(g.n) if c not in g.holes):
                continue
            paths = lc.initial_paths(g, K, mn, rng)
            if paths:
                break
        else:
            return g, None, 0
    p, n = lc.climb(g, K, mn, cap, rng, steps, start=paths)
    if p and hard:
        p = push(g, p, mn, cap, rng, hard)
    return g, p, n


def read(g, paths):
    """読むモデルの結果。連鎖が4回以上なら、「答えは1通り」の近道を知る人の連鎖の回数 uchain も測る（検査 D3）。"""
    t = lc.ends_of(paths)
    chains = lambda sv: sum(s["tier"] == "chain" and s["open"] > ENDGAME for s in sv["stalls"])
    sv = lc.human_solve(g, t)[0]
    r = {"sv": sv}
    if chains(sv) >= 4:
        r["uchain"] = chains(lc.human_solve(g, t, uniq=True)[0])
    return r


def shape(g, paths):
    """線の形の量（記録だけ）。"""
    bends = det = 0
    touch = 0
    for p in paths:
        bends += sum(1 for a, b, c in zip(p, p[1:], p[2:]) if b - a != c - b)
        man = abs(p[0] % g.W - p[-1] % g.W) + abs(p[0] // g.W - p[-1] // g.W)
        det += len(p) - 1 - man
        s = {c: i for i, c in enumerate(p)}
        touch += any(d in s and abs(s[d] - i) > 1 for c, i in s.items() for d in g.nb[c])
    return {"bends": bends, "detour": det, "touch": touch / len(paths),
            "minlen": min(map(len, paths)), "maxlen": max(map(len, paths))}


def analyze(files, out, part, limit):
    """すでに作った候補の sv（読むモデルの結果）だけを、今の読むモデルで測り直して書く。"""
    i, m = map(int, part.split("/"))
    done = set()
    if os.path.exists(out):
        done = {(r["cond"], r["seed"]) for r in map(json.loads, open(out))}
    t0 = time.time()
    with open(out, "a") as f:
        for j, r in enumerate(json.loads(x) for name in files for x in open(name)):
            if j % m != i or (r["cond"], r["seed"]) in done or time.time() - t0 > limit:
                continue
            if r["ok"]:
                g = lc.Grid(r["W"], r["H"], r["holes"])
                r.update(read(g, r["paths"]))
            f.write(json.dumps(r) + "\n")
            f.flush()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--cond", default="")
    ap.add_argument("--analyze", nargs="+", help="作り直さず、これらの JSONL の候補を測り直す")
    ap.add_argument("--part", default="0/1")
    ap.add_argument("--seeds", default="0-10")
    ap.add_argument("--limit", type=float, default=1e9, help="秒。過ぎたら次の候補へ進まず終わる")
    a = ap.parse_args()
    if a.analyze:
        return analyze(a.analyze, a.out, a.part, a.limit)
    done = set()
    if os.path.exists(a.out):
        for line in open(a.out):
            r = json.loads(line)
            done.add((r["cond"], r["seed"]))
    lo, hi = map(int, a.seeds.split("-"))
    t00 = time.time()
    with open(a.out, "a") as f:
        for seed in range(lo, hi):
            for cond in a.cond.split(","):
                if (cond, seed) in done or time.time() - t00 > a.limit:
                    continue
                parts = cond.split(":")
                W, H = map(int, parts[0].split("x"))
                K, cap, hard = map(int, parts[1:4])
                holes = int(parts[4]) if len(parts) > 4 else 0
                t0 = time.time()
                g, p, n = make(W, H, K, cap, hard, holes, seed)
                r = {"cond": cond, "seed": seed, "W": W, "H": H, "K": K, "cap": cap, "hard": hard,
                     "holes": sorted(g.holes), "ok": bool(p), "moves": n, "t": round(time.time() - t0, 2)}
                if p:
                    r["paths"] = p
                    r.update(read(g, p))
                    r.update(shape(g, p))
                f.write(json.dumps(r) + "\n")
                f.flush()


if __name__ == "__main__":
    main()
