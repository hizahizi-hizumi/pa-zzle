#!/usr/bin/env python3
"""経路接続（ゲーム ID line-connect）の「図鑑と問題の特徴」の観点の調査コード。

`/add-puzzle` の調査で、図鑑の問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べるために書いた。
標準ライブラリだけを使う。製品のコードではない（`.claude/rules/research-artifacts.md`）。
レベルは難易度の観点の案F（line_connect_difficulty_compare.py の plan_f）で決め、定義は変えない。

特徴は、盤面の大きさと丸の位置（色ごとの2つの組）だけから数える。答えの線は使わない。

読みの量（難易度の写しになっていないかを見る相手）:
  L1       steps   基本の読みで、通り道の決まった線を何回延ばすと解き終わるか（手詰まりが0なので、ほかに差の付く量が無い）
  L2〜L5   stalls  手詰まりの回数（終盤を除く。案F の数え方のまま）
  L4・L5   chain   連鎖の回数、load = 手詰まりの回数 + 連鎖で延ばす回数の合計（sumd）
  参考     g1      1手先まで読む人が当てずっぽうを戻した回数の中央値（--naive を渡した問題だけ）、bends 答えの線の曲がりの数（作業量）

コマンド:
  measure   案ごとに、分かれ方（値の種類・各値の問題の数）・重なり・写し・絞り込みの選択肢を出す
  widths    まとめる幅ごとの選択肢（zukan-filter.ts と同じまとめ方）
  mix       生成条件の配合を変えたときの、値の割合・読みの量との順位相関・採る特徴どうしの順位相関のぶれ
  boards    同じ盤面の中での線の本数の分かれ方と、盤面と本数を均等に配ったときの重なり
  check     回転・反転・色と両端の入れ替えで、特徴の値が変わらないこと
  expected  採る特徴の値を、難易度の期待値の盤面ごとに書き出す

再現（<D> はこのファイルのあるディレクトリ）:
  f.jsonl と n.jsonl は難易度の観点の候補と素朴な解き方の結果。作り方は line_connect_difficulty_compare.py の冒頭。
  この調査で、別の seed の候補を足した（--limit の秒数で打ち切ったので、着く seed は計測の環境に依る。[ ] は実際に着いた最後の seed）。
  S="python3 <D>/line_connect_difficulty_survey.py --seeds 400-600"
  $S --out x3.jsonl --limit 1300 --cond 6x7:5:6:0,6x8:6:6:0,7x7:5:6:0,7x7:6:6:0,7x8:6:4:0,7x9:7:4:0          # L3 を増やす [515、一部 514]
  $S --out x5.jsonl --limit 1700 --cond 7x9:7:4:60,8x8:6:4:60,8x8:7:4:60,8x8:8:4:60,8x9:8:4:60,8x10:9:4:60    # L5 を増やす [412、8x10 は 411]
  # 同じ盤面で線の本数を変える [418]、手直しあり [404、8x10 は 403]
  $S --out y4.jsonl --limit 540 --cond 6x7:4:6:0,6x7:6:6:0,6x8:5:6:0,6x8:7:6:0,7x8:5:4:0,7x8:7:4:0,7x9:6:4:0,7x9:8:4:0,8x9:7:4:0
  $S --out y5.jsonl --limit 520 --cond 7x9:6:4:60,7x9:8:4:60,8x9:7:4:60,8x10:8:4:60
  I="--inp f.jsonl x3.jsonl x5.jsonl y4.jsonl y5.jsonl"
  python3 <D>/line_connect_zukan.py measure $I --naive n.jsonl      # widths・mix・boards・check も同じ $I
  python3 <D>/line_connect_zukan.py measure --pool frontend/src/games/line-connect/problem/problem-pool.json   # 決まった問題集（各500問）。widths も同じ
  python3 <D>/line_connect_zukan.py expected --out <D>/line_connect_zukan.expected.json
"""
from __future__ import annotations

import argparse
import json
import os
import random
import statistics
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import line_connect_difficulty as lc  # noqa: E402
import line_connect_difficulty_compare as cmp  # noqa: E402

# 絞り込みの実装（frontend/src/features/zukan/zukan-filter.ts）と同じ:
# 1レベルの値が8種類以下なら値ごと、9種類以上で幅があれば floor(値 / 幅) でまとめる。
MAX_EXACT = 8

NAMES = {
    "board": "盤面の大きさ（行×列）",
    "cells": "マスの数",
    "pairs": "線の本数（丸の組の数）",
    "perLine": "線1本あたりのマス（切り捨て）",
    "adjacentPairs": "隣り合う丸の組の数",
    "closePairs": "2マス以内にある丸の組の数",
    "straightPairs": "間に丸が無く、まっすぐつなげる丸の組の数",
    "farthest": "いちばん離れた組の距離",
    "nearest": "いちばん近い組の距離",
    "distanceSum": "組の距離の合計",
    "slack": "近道でつないだときに余るマスの数",
    "edgeDots": "外周にある丸の数",
    "innerDots": "外周にない丸の数",
    "edgePairs": "両方とも外周にある組の数",
    "innerPairs": "両方とも外周にない組の数",
    "cornerDots": "四隅にある丸の数",
    "touchingDots": "ほかの色の丸と隣り合う丸の数",
    "largestCluster": "上下左右にくっついた丸の、いちばん大きなかたまりの個数",
    "emptyLines": "丸が1つも無い行と列の数",
    "emptySquare": "丸の無い正方形の、いちばん大きい一辺",
    "emptyRect": "丸の無い長方形の、いちばん広いマスの数",
    "crossings": "丸の組を直線で結んだとき、交わる所の数",
    "crossedPairs": "直線で結んだとき、ほかの組と交わる組の数",
}
ADOPTED = ("pairs", "cornerDots")


def features_of(W, H, pairs):
    """pairs は色ごとの丸の組 (マス番号, マス番号)。"""
    pt = lambda c: (c % W, c // W)
    P = [(pt(a), pt(b)) for a, b in pairs]
    dots = {p: i for i, ab in enumerate(P) for p in ab}
    dist = [abs(a[0] - b[0]) + abs(a[1] - b[1]) for a, b in P]
    edge = lambda p: p[0] in (0, W - 1) or p[1] in (0, H - 1)
    around = lambda p: [(p[0] + dx, p[1] + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]

    def straight(a, b):
        if a[0] != b[0] and a[1] != b[1]:
            return False
        (x0, x1), (y0, y1) = sorted((a[0], b[0])), sorted((a[1], b[1]))
        return not any(x0 <= x <= x1 and y0 <= y <= y1 for x, y in dots if (x, y) not in (a, b))

    left, cluster = set(dots), 0
    while left:
        q, n = [left.pop()], 0
        while q:
            p = q.pop()
            n += 1
            for x in around(p):
                if x in left:
                    left.remove(x)
                    q.append(x)
        cluster = max(cluster, n)

    square = rect = 0
    for x0 in range(W):
        for y0 in range(H):
            wmax = W - x0
            for y1 in range(y0, H):
                k = 0
                while k < wmax and (x0 + k, y1) not in dots:
                    k += 1
                wmax = k
                if not wmax:
                    break
                rect = max(rect, wmax * (y1 - y0 + 1))
                square = max(square, min(wmax, y1 - y0 + 1))

    def side(a, b, c):
        v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        return (v > 0) - (v < 0)

    def within(a, b, c):
        return min(a[0], b[0]) <= c[0] <= max(a[0], b[0]) and min(a[1], b[1]) <= c[1] <= max(a[1], b[1])

    def cross(p, r):
        (a, b), (c, d) = p, r
        s = side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)
        if s[0] != s[1] and s[2] != s[3]:
            return True
        return any(k == 0 and within(*t) for k, t in zip(s, ((a, b, c), (a, b, d), (c, d, a), (c, d, b))))

    X = [(i, j) for i in range(len(P)) for j in range(i) if cross(P[i], P[j])]
    onedge = sum(edge(p) for p in dots)
    return {
        "board": (H, W),
        "cells": W * H,
        "pairs": len(P),
        "perLine": W * H // len(P),
        "adjacentPairs": sum(d == 1 for d in dist),
        "closePairs": sum(d <= 2 for d in dist),
        "straightPairs": sum(straight(a, b) for a, b in P),
        "farthest": max(dist),
        "nearest": min(dist),
        "distanceSum": sum(dist),
        "slack": W * H - len(P) - sum(dist),
        "edgeDots": onedge,
        "innerDots": len(dots) - onedge,
        "edgePairs": sum(edge(a) and edge(b) for a, b in P),
        "innerPairs": sum(not edge(a) and not edge(b) for a, b in P),
        "cornerDots": sum(p in dots for p in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1))),
        "touchingDots": sum(any(x in dots and dots[x] != i for x in around(p)) for p, i in dots.items()),
        "largestCluster": cluster,
        "emptyLines": sum(not any(p[0] == x for p in dots) for x in range(W)) + sum(not any(p[1] == y for p in dots) for y in range(H)),
        "emptySquare": square,
        "emptyRect": rect,
        "crossings": len(X),
        "crossedPairs": len({i for t in X for i in t}),
    }


def steps_of(r):
    """基本の読みだけで解ける問題を、何段延ばすと解き終わるか。"""
    g = lc.Grid(r["W"], r["H"])
    t = lc.ends_of(r["paths"])
    for k in range(g.n + 1):
        S = lc.State(g, t)
        S.run(set(range(g.n)), k, cut=False)
        if not S.left:
            return k
    return None


def load_pool(file):
    """決まった問題集の全問を、レベルごとに。読みの量は問題集に書いてある値を使う。"""
    out = {}
    for level, entries in json.load(open(file))["levels"].items():
        for e in entries:
            rows = e[1].split("/")
            at = {}
            for i, ch in enumerate("".join(rows)):
                if ch != ".":
                    at.setdefault(ch, []).append(i)
            r = {"W": len(rows[0]), "H": len(rows), "paths": list(at.values())}
            read = {"stalls": e[4], "chain": e[5]}
            if level == "1":
                read["steps"] = steps_of(r)
            out.setdefault(int(level), []).append({"cond": f"{r['W']}x{r['H']}:{len(at)}", "x": features_of(r["W"], r["H"], list(at.values())), "read": read})
    return out


def load(a):
    """案F でレベルの付いた問題を、レベルごとに。回転・反転・色の付け替えで重なる問題は1つだけ残す。"""
    if a.pool:
        return load_pool(a.pool)
    naive = {}
    for f in a.naive or []:
        for x in open(f):
            n = json.loads(x)
            naive[(n["cond"], n["seed"])] = statistics.median(n["guess1"])
    out = {k: [] for k in range(1, 6)}
    seen = set()
    for r in cmp.load(a.inp):
        if not r["ok"] or r["holes"]:
            continue
        f = cmp.feats(r)
        level = cmp.plan_f(f)
        key = cmp.canon(r)
        if not level or key in seen:
            continue
        seen.add(key)
        read = {"stalls": f["stalls"], "chain": f["chain"], "load": f["stalls"] + f["sumd"], "bends": f["bends"]}
        if level == 1:
            read["steps"] = steps_of(r)
        if (r["cond"], r["seed"]) in naive:
            read["g1"] = naive[(r["cond"], r["seed"])]
        out[level].append({"cond": r["cond"], "x": features_of(r["W"], r["H"], [(p[0], p[-1]) for p in r["paths"]]), "read": read})
    return {k: v for k, v in out.items() if v}


def main_read(level):
    return "steps" if level == 1 else "stalls"


def rho(v, x, y):
    """x・y は特徴の名前か、read: の付いた読みの量。盤面の大きさはマスの数の順で見る。"""
    def get(e, k):
        return e["read"].get(k[5:]) if k.startswith("read:") else e["x"]["cells" if k == "board" else k]
    t = [(get(e, x), get(e, y)) for e in v]
    t = [p for p in t if None not in p]
    return cmp.rank_corr([p[0] for p in t], [p[1] for p in t]) if t else float("nan")


def fmt(v):
    return "—" if v != v else f"{v:+.2f}"


def options(values, width=None):
    """絞り込みの選択肢と、当たる問題の数。"""
    c = Counter(values)
    if width is None or len(c) <= MAX_EXACT:
        return [(str(k) if not isinstance(k, tuple) else f"{k[0]}×{k[1]}", c[k]) for k in sorted(c)]
    g = {}
    for k in sorted(c):
        g.setdefault(k // width, []).append(k)
    return [(f"{ks[0]}〜{ks[-1]}" if len(ks) > 1 else str(ks[0]), sum(c[k] for k in ks)) for ks in g.values()]


def cmd_measure(a):
    data = load(a)
    print("問", {k: len(v) for k, v in data.items()})
    n = min(len(v) for v in data.values())
    rng = random.Random(1)
    even = [(k, e) for k, v in data.items() for e in rng.sample(v, n)]
    print(f"\n特徴 | 値の種類 L1/2/3/4/5 | いちばん多い値の割合% | 読みの量（L1 steps・ほか stalls）| 連鎖 L4/L5 | load L4/L5 | 曲がり | レベルとの順位相関（各{n}問）")
    for x in NAMES:
        kinds, top, rd = [], [], []
        for k, v in data.items():
            c = Counter(e["x"][x] for e in v)
            kinds.append(str(len(c)))
            top.append(str(round(100 * max(c.values()) / len(v))))
            rd.append(fmt(rho(v, x, "read:" + main_read(k))))
        lv = cmp.rank_corr([e["x"]["cells" if x == "board" else x] for _, e in even], [k for k, _ in even])
        print(f"{x:15}| {'/'.join(kinds)} | {'/'.join(top)} | {'/'.join(rd)} | {'/'.join(fmt(rho(data.get(k, []), x, 'read:chain')) for k in (4, 5))}"
              f" | {'/'.join(fmt(rho(data.get(k, []), x, 'read:load')) for k in (4, 5))} | {'/'.join(fmt(rho(v, x, 'read:bends')) for v in data.values())} | {fmt(lv)}")
    if a.naive:
        print("\n1手先まで読む人の戻した回数との順位相関", {k: sum("g1" in e["read"] for e in v) for k, v in data.items()})
        for x in a.focus:
            print(f"  {x:15}", "/".join(fmt(rho(v, x, "read:g1")) for v in data.values()))
    print("\n値ごとの問題の数")
    for x in a.focus:
        for k, v in data.items():
            print(f"  {x:15} L{k}", " ".join(f"{p}:{c}" for p, c in options([e["x"][x] for e in v])))
    print("\n特徴どうしの順位相関 L1/2/3/4/5")
    for i, x in enumerate(a.focus):
        for y in a.focus[:i]:
            print(f"  {x} × {y}:", "/".join(fmt(rho(v, x, y)) for v in data.values()))


def cmd_widths(a):
    data = load(a)
    for x in a.focus:
        if x == "board":
            continue
        for w in (None, 2, 3, 4, 5):
            print(f"{x} 幅{w or 'なし'}")
            for k, v in data.items():
                o = options([e["x"][x] for e in v], w)
                print(f"  L{k} 選択肢{len(o)} 最多{round(100 * max(c for _, c in o) / len(v))}% 最少{100 * min(c for _, c in o) / len(v):.1f}%", " ".join(f"{p}:{round(100 * c / len(v))}%" for p, c in o))


def cmd_mix(a):
    """条件の配合を無作為に変えて（条件ごとの重みを 0〜1 で引く）200回、300問ずつ復元抽出し、10/50/90 パーセンタイルを出す。"""
    data = load(a)
    rng = random.Random(7)
    for x in a.focus:
        for k, v in data.items():
            by = {}
            for e in v:
                by.setdefault(e["cond"], []).append(e)
            by = {c: es for c, es in by.items() if len(es) >= 5}
            tops, rs = [], []
            for _ in range(200):
                w = [rng.random() for _ in by]
                s = [rng.choice(rng.choices(list(by.values()), w)[0]) for _ in range(300)]
                c = Counter(e["x"][x] for e in s)
                tops.append(100 * max(c.values()) / len(s))
                r = rho(s, x, "read:" + main_read(k))
                if r == r:
                    rs.append(r)
            print(f"{x:15} L{k} 条件{len(by)} いちばん多い値% {cmp.q(tops, 0)} 読みの量 {cmp.q(rs, 2)}")
    for i, x in enumerate(ADOPTED):
        for y in ("board",) + ADOPTED[:i]:
            for k, v in data.items():
                by = {}
                for e in v:
                    by.setdefault(e["cond"], []).append(e)
                by = [es for es in by.values() if len(es) >= 5]
                rs = []
                for _ in range(200):
                    w = [rng.random() for _ in by]
                    rs.append(rho([rng.choice(rng.choices(by, w)[0]) for _ in range(300)], x, y))
                print(f"重なり {x} × {y} L{k} {cmp.q([r for r in rs if r == r], 2)}")


def cmd_boards(a):
    """盤面 → 線の本数の順に均等に引いた500問（復元抽出、200回の中央値）で、盤面と本数の重なりと写しを見る。3問以上ある組だけ使う。"""
    rng = random.Random(5)
    for k, v in load(a).items():
        by = {}
        for e in v:
            by.setdefault(e["x"]["board"], {}).setdefault(e["x"]["pairs"], []).append(e)
        print(f"L{k}", " ".join(f"{h}×{w}[" + " ".join(f"{p}本:{len(es)}" for p, es in sorted(t.items())) + "]" for (h, w), t in sorted(by.items())))
        big = max(by.values(), key=lambda t: sum(map(len, t.values())))
        same = [e for es in big.values() for e in es]
        print(f"  いちばん問題の多い盤面 {same[0]['x']['board']} {len(same)}問の中で、本数 × 読みの量", fmt(rho(same, "pairs", "read:" + main_read(k))),
              "外周の丸 × 読みの量", fmt(rho(same, "edgeDots", "read:" + main_read(k))))
        cells = [c for c in ([es for es in t.values() if len(es) >= 3] for t in by.values()) if c]
        got = []
        for _ in range(200):
            s = [rng.choice(rng.choice(rng.choice(cells))) for _ in range(500)]
            got.append([rho(s, "pairs", "board"), rho(s, "edgeDots", "pairs"), rho(s, "pairs", "read:" + main_read(k))])
        print("  均等に配ったとき 本数×盤面・外周の丸×本数・本数×読みの量", "/".join(fmt(statistics.median(x)) for x in zip(*got)))


def cmd_check(a):
    rng = random.Random(3)
    n = 0
    for r in cmp.load(a.inp):
        if not r["ok"] or r["holes"]:
            continue
        W, H = r["W"], r["H"]
        base = features_of(W, H, [(p[0], p[-1]) for p in r["paths"]])
        for sw in (0, 1):
            for fx in (0, 1):
                for fy in (0, 1):
                    def m(c):
                        x, y = c % W, c // W
                        x, y = (W - 1 - x if fx else x), (H - 1 - y if fy else y)
                        return x * H + y if sw else y * W + x
                    pairs = [(m(p[0]), m(p[-1])) if rng.random() < 0.5 else (m(p[-1]), m(p[0])) for p in r["paths"]]
                    rng.shuffle(pairs)
                    got = features_of(H if sw else W, W if sw else H, pairs)
                    want = dict(base, board=(W, H) if sw else (H, W))
                    assert got == want, (r["cond"], r["seed"], got, want)
                    n += 1
        detour = sum(len(p) - 1 for p in r["paths"]) - base["distanceSum"]
        assert detour == base["slack"]
    print("変わらない", n)


def cmd_expected(a):
    """難易度の期待値の盤面（文字の格子）を読んで、採る特徴を書き出す。"""
    src = json.load(open(os.path.join(HERE, "line_connect_difficulty.expected.json")))
    cases = []
    for c in src["cases"]:
        W, H = c["width"], c["height"]
        at = {}
        for i, ch in enumerate("".join(c["rows"])):
            if ch != ".":
                at.setdefault(ch, []).append(i)
        f = features_of(W, H, [tuple(v) for v in at.values()])
        cases.append({"cond": c["cond"], "seed": c["seed"], "level": c["level"], "rows": c["rows"],
                      "features": {"board": list(f["board"]), **{x: f[x] for x in ADOPTED}}})
    json.dump({"source": "line_connect_difficulty.expected.json の cases",
               "features": {"board": "[行の数, 列の数]", **{x: NAMES[x] for x in ADOPTED}}, "cases": cases},
              open(a.out, "w"), ensure_ascii=False, indent=1)
    print(len(cases))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("--inp", nargs="+")
    ap.add_argument("--naive", nargs="*")
    ap.add_argument("--pool", help="問題集の JSON。渡すと --inp の代わりに使う")
    ap.add_argument("--focus", default="board,pairs,cornerDots,edgeDots,closePairs,farthest,innerDots,straightPairs,crossings",
                    type=lambda s: s.split(","), help="値ごとの数・重なり・幅・配合を出す特徴")
    ap.add_argument("--out")
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
