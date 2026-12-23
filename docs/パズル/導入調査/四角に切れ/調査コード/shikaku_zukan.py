#!/usr/bin/env python3
"""四角に切れ（ゲーム ID shikaku）の図鑑と問題の特徴の観点の調査コード。

図鑑に出す問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べるために書いた。
標準ライブラリだけを使い、seed を固定する。製品のコードではない。
生成と分類（案E）は shikaku_difficulty.py の supply と同じ流れを import して使い、定義は変えない。
候補の番号 k と seed（レベル × 1,000,000 + k）も supply と同じなので、L1・L2・L4 の先頭の150問は難易度の観点の問題と同じになる。

コマンド（<F> はこのファイル。候補の JSONL は手元の一時ディレクトリに置く）:
  python3 <F> pool --level 5 --from 0 --to 5000 --out p5_0.jsonl     # 候補 k を作り、案E でそのレベルに当たる問題だけ書く
    # 測ったときの範囲: L1 0〜13500、L2 0〜1400、L3 0〜4600、L4 0〜8000、L5 0〜31200（5200ずつ6回）
  python3 <F> measure --inp p*.jsonl --per 300                        # 分かれ方・重なり・写し・まとめる幅
  python3 <F> expected --out shikaku_zukan.expected.json     # 採る特徴の移植の期待値
"""
from __future__ import annotations

import argparse
import json
import os
import random
import statistics
import sys
from collections import Counter
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import shikaku_difficulty as D  # noqa: E402

LEVELS = range(1, 6)
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT と同じ


# ---- 始めたときの盤面で分かる特徴 ------------------------------------------------

def is_prime(n):
    return n > 1 and all(n % k for k in range(2, int(n ** 0.5) + 1))


def visible(H, W, clues):
    """盤の大きさと {マス: 数字} だけから数える。置き方も解も使わない。"""
    pts = {divmod(p, W): n for p, n in clues.items()}
    ns = list(clues.values())
    n = len(ns)
    edge = sum(r in (0, H - 1) or c in (0, W - 1) for r, c in pts)
    touch = sum(any((r + dr, c + dc) in pts for dr in (-1, 0, 1) for dc in (-1, 0, 1) if dr or dc) for r, c in pts)
    side = sum(any((r + dr, c + dc) in pts for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1))) for r, c in pts)
    empty = H - len({r for r, _ in pts}) + W - len({c for _, c in pts})
    return {
        "board": H * W,            # 盤の大きさ（順位相関ではマスの数で並べる）
        "n": n,                    # 数字の個数（＝四角の個数）
        "max": max(ns),            # いちばん大きい数字
        "min": min(ns),            # いちばん小さい数字
        "big10": sum(x >= 10 for x in ns),  # 10以上の数字
        "big8": sum(x >= 8 for x in ns),    # 8以上の数字
        "prime": sum(map(is_prime, ns)),    # 細長くしか切れない数字（素数）の個数
        "primeR": sum(map(is_prime, ns)) / n,  # 同、割合
        "square": sum(round(x ** 0.5) ** 2 == x for x in ns),  # 正方形に切れる数字（4・9・16）
        "kinds": len(set(ns)),     # 数字の種類
        "same": max(Counter(ns).values()),  # いちばん多い同じ数字の個数
        "edge": edge,              # 盤の端にある数字の個数
        "edgeR": edge / n,         # 同、割合
        "touch": touch,            # まわり8マスに別の数字がある数字の個数
        "side": side,              # 上下左右に別の数字がある数字の個数
        "empty": empty,            # 数字が1つも無い行と列の本数
    }


FEATS = ("board", "n", "max", "min", "big10", "big8", "prime", "primeR", "square", "kinds", "same", "edge", "edgeR", "touch", "side", "empty")
# 難易度の観点の読みの量。la 先読みの回数、chain 2手先以上、holdMax 重ねる読み、cand 置き方の平均、entry 入口
READS = ("la", "chain", "holdMax", "cand", "entry")


# ---- 候補 ---------------------------------------------------------------------

def cmd_pool(a):
    kept = 0
    cpu = 0.0
    with Pool(a.procs) as pool, open(a.out, "w") as f:
        for d in pool.imap(D.supply_job, [(a.level, k) for k in range(a.frm, a.to)], chunksize=10):
            cpu += d["ms"] / 1000
            if d["kind"] not in ("fail", "none") and D.level("E", d, "tall") == a.level:
                f.write(json.dumps(d) + "\n")
                kept += 1
    print(f"L{a.level} k {a.frm}〜{a.to - 1} 採れた {kept} CPU秒 {cpu:.0f}")


def load(paths, per):
    G = {l: [] for l in LEVELS}
    rows = []
    for p in paths:
        with open(p) as f:
            rows += [json.loads(x) for x in f]
    rows.sort(key=lambda d: d["seed"])
    seen = set()
    for d in rows:
        l = d["seed"] // 1000000
        c = D.canon(d)
        if c in seen or len(G[l]) >= per:
            continue
        seen.add(c)
        d["z"] = visible(d["H"], d["W"], dict(map(tuple, d["clues"])))
        G[l].append(d)
    return G


# ---- 集計 ---------------------------------------------------------------------

def options(vals, width):
    """zukan-filter.ts の listCountOptions と同じまとめ方。[(最小, 最大, 件数)]。"""
    c = Counter(vals)
    if len(c) <= MAX_EXACT or width is None:
        return [(v, v, c[v]) for v in sorted(c)]
    g = {}
    for v in sorted(c):
        g.setdefault(v // width, []).append(v)
    return [(vs[0], vs[-1], sum(c[v] for v in vs)) for vs in g.values()]


def fmt(opts):
    return " ".join(f"{a if a == b else f'{a}〜{b}'}:{n}" for a, b, n in opts)


def ci(xs, ys, rng, reps=1000):
    n = len(xs)
    v = []
    for _ in range(reps):
        ix = [rng.randrange(n) for _ in range(n)]
        r = D.spearman([xs[i] for i in ix], [ys[i] for i in ix])
        if r == r:
            v.append(r)
    v.sort()
    return (v[int(0.025 * len(v))], v[int(0.975 * len(v)) - 1]) if v else (float("nan"),) * 2


def num(x):
    return "—" if x != x else f"{x:.2f}"


def cmd_measure(a):
    G = load(a.inp, a.per)
    allp = [(l, d) for l in LEVELS for d in G[l]]
    print("問題の数", {l: len(G[l]) for l in LEVELS}, "盤面", {l: dict(Counter(f"{d['W']}×{d['H']}" for d in G[l])) for l in LEVELS})

    print("\n## 1. レベルの中の分かれ方（値の種類、最も多い値の割合、10/50/90）")
    for f in FEATS:
        out = []
        for l in LEVELS:
            v = [d["z"][f] for d in G[l]]
            c = Counter(v)
            out.append(f"{len(c)}種 {max(c.values()) / len(v):.0%} [{D.qs(v)}]")
        print(f"{f:7}", " | ".join(out))

    print("\n## 2. 特徴どうしの順位相関（レベルの中、L1〜L5）")
    pick = a.pick.split(",")
    for i, x in enumerate(pick):
        for y in pick[i + 1:]:
            print(f"{x} × {y}:", " ".join(num(D.spearman([d["z"][x] for d in G[l]], [d["z"][y] for d in G[l]])) for l in LEVELS))

    print("\n## 3. 写し: レベルとの順位相関（全体）と、レベルの中の読みの量との順位相関（L1〜L5）")
    for f in FEATS:
        print(f"{f:7} レベル {num(D.spearman([d['z'][f] for _, d in allp], [l for l, _ in allp]))}",
              " ".join(f"| {r} " + " ".join(num(D.spearman([d["z"][f] for d in G[l]], [d[r] for d in G[l]])) for l in LEVELS) for r in READS))
    rng = random.Random(20261223)
    print("\n### 95% 区間（再標本1,000回）。L2・L3 は holdMax、L4・L5 は la・chain・holdMax")
    for f in pick:
        parts = []
        for l in LEVELS:
            for r in {1: (), 2: ("holdMax",), 3: ("holdMax",), 4: ("la", "holdMax"), 5: ("la", "chain", "holdMax")}[l]:
                xs, ys = [d["z"][f] for d in G[l]], [d[r] for d in G[l]]
                lo, hi = ci(xs, ys, rng)
                parts.append(f"L{l} {r} {num(D.spearman(xs, ys))}[{num(lo)}, {num(hi)}]")
        print(f"{f:7}", "; ".join(parts))

    print(f"\n## 4. まとめる幅（各レベル {a.n} 問を復元抽出で200回。選択肢の数/最多の割合/最少の問題の数、の中央値）")
    rng = random.Random(20261224)
    for f in pick:
        if f in ("board", "primeR", "edgeR"):
            continue
        for w in (None, 2, 3, 4, 5):
            out = []
            for l in LEVELS:
                v = [d["z"][f] for d in G[l]]
                R = [options(rng.choices(v, k=a.n), w) for _ in range(200)]
                out.append(f"{statistics.median(map(len, R)):g}/{statistics.median(max(o[2] for o in r) for r in R) / a.n:.0%}/{statistics.median(min(o[2] for o in r) for r in R):g}")
            print(f"{f:7} 幅{w or 'なし'}", " | ".join(out))
        for l in LEVELS:
            v = [d["z"][f] for d in G[l]]
            print(f"   L{l} 値ごと {fmt(options(v, None))} ／ 幅3 {fmt(options(v, 3))}")

    print("\n## 5. 盤面ごと（同じレベルの中）")
    for l in LEVELS:
        for s in D.SIZES["tall"][l]:
            g = [d for d in G[l] if (d["W"], d["H"]) == s]
            print(f"L{l} {s[0]}×{s[1]} {len(g)}問", {f: D.qs([d["z"][f] for d in g]) for f in pick if f != "board"},
                  "先読み", D.qs([d["la"] for d in g]), "重ねる読み", D.qs([d["holdMax"] for d in g]))

    print("\n## 6. 選択肢ごとの読みの量（幅3。中央値: 先読み/重ねる読み/置き方の平均）")
    for f in pick:
        if f in ("board", "primeR", "edgeR"):
            continue
        for l in LEVELS:
            out = []
            for lo, hi, k in options([d["z"][f] for d in G[l]], 3):
                g = [d for d in G[l] if lo <= d["z"][f] <= hi]
                out.append(f"{lo}〜{hi}({k}) " + "/".join(f"{statistics.median(d[r] for d in g):.3g}" for r in ("la", "holdMax", "cand")))
            print(f"{f} L{l}", " ; ".join(out))

    print("\n## 7. 数の選び方（生成条件）ごとの中央値")
    for l in LEVELS:
        for p in D.LEVEL_PROFS[l]:
            g = [d for d in G[l] if d["prof"] == p]
            if g:
                print(f"L{l} {p} {len(g)}問", {f: D.qs([d["z"][f] for d in g]) for f in pick if f != "board"})


    print("\n## 8. 問題集の作り方が変わったとき（盤面、または数の選び方を同じ数ずつにした 500 問。値は §4 と同じ並び）")
    rng = random.Random(20261225)
    for f in ("n", "kinds"):
        for name, key in (("盤面", lambda d: (d["W"], d["H"])), ("数の選び方", lambda d: d["prof"])):
            for w in (2, 3):
                out = []
                for l in LEVELS:
                    by = {}
                    for d in G[l]:
                        by.setdefault(key(d), []).append(d["z"][f])
                    R = [options([x for g in by.values() for x in rng.choices(g, k=a.n // len(by))], w) for _ in range(200)]
                    out.append(f"{statistics.median(map(len, R)):g}/{statistics.median(max(o[2] for o in r) for r in R) / a.n:.0%}")
                print(f, name, f"幅{w}", " | ".join(out))

    print("\n## 9. 同じ盤面の中での順位相関")
    for l in LEVELS:
        for s in D.SIZES["tall"][l]:
            g = [d for d in G[l] if (d["W"], d["H"]) == s]
            print(f"L{l} {s[0]}×{s[1]} {len(g)}問", {f: {r: num(D.spearman([d["z"][f] for d in g], [d[r] for d in g])) for r in READS} for f in ("n", "kinds")})
    for l in range(1, 5):
        for s in D.SIZES["tall"][l]:
            if s in D.SIZES["tall"][l + 1]:
                g = [(k, d) for k in (l, l + 1) for d in G[k] if (d["W"], d["H"]) == s]
                print(f"レベルとの相関 {s[0]}×{s[1]} L{l}/L{l + 1}", {f: num(D.spearman([d["z"][f] for _, d in g], [k for k, _ in g])) for f in ("n", "kinds")})


# ---- 移植の期待値 ----------------------------------------------------------------

def cmd_expected(a):
    src = json.load(open(os.path.join(HERE, "shikaku_difficulty.expected.json")))
    boards = [(f"難易度の期待値 {c['width']}×{c['height']} {c['profile']} seed {c['seed']}", c["height"], c["width"], c["clues"]) for c in src["cases"]]
    # 端の形: 数字1つだけ／横長で大きい数字が2桁／素数だけ
    boards += [("端の形 数字1つ", 2, 2, [[0, 4]]), ("端の形 横長", 3, 5, [[0, 5], [9, 10]]), ("端の形 縦長", 5, 2, [[1, 2], [2, 3], [9, 5]])]
    keep = a.pick.split(",")
    cases = []
    for name, H, W, clues in boards:
        assert sum(n for _, n in clues) == H * W
        z = visible(H, W, dict(map(tuple, clues)))
        z["board"] = {"rows": H, "columns": W}
        cases.append({"source": name, "rows": H, "columns": W, "clues": clues, "features": {k: z[k] for k in keep}})
    with open(a.out, "w") as f:
        json.dump({"generator": "shikaku_zukan.py expected", "clues": "[マスの番号（行 × 列の数 + 列。0から）, 数字]",
                   "features": {k: {"board": "盤の大きさ", "n": "数字の個数", "kinds": "違う数字の種類の数"}.get(k, k) for k in keep}, "cases": cases}, f, ensure_ascii=False, indent=1)
    print(len(cases), "盤面")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("pool")
    p.add_argument("--level", type=int, required=True)
    p.add_argument("--from", dest="frm", type=int, default=0)
    p.add_argument("--to", type=int, required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--procs", type=int, default=2)
    p = sp.add_parser("measure")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--per", type=int, default=300)
    p.add_argument("--n", type=int, default=500)
    p.add_argument("--pick", default="board,n,kinds,max,prime,edge,touch,empty")
    p = sp.add_parser("expected")
    p.add_argument("--out", required=True)
    p.add_argument("--pick", default="board,n,kinds")
    a = ap.parse_args()
    {"pool": cmd_pool, "measure": cmd_measure, "expected": cmd_expected}[a.cmd](a)


if __name__ == "__main__":
    main()
