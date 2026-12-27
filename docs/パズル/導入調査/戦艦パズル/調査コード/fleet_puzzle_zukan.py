#!/usr/bin/env python3
"""戦艦パズル（ゲーム ID fleet-puzzle）の、図鑑の問題の特徴を決めるための計測。

始めたときの盤面で分かる量（GAME-009「問題の特徴」）の案ごとに、
  1. レベルの中で値が分かれるか  2. ほかの案と重ならないか  3. 難易度の写しにならないか
を測る。問題は fleet_puzzle_levels.py（難易度の案F）の pool が書いたものを読み、当たりだけを使う。標準ライブラリだけ。

D=docs/パズル/導入調査/戦艦パズル/調査コード
python3 $D/fleet_puzzle_levels.py pool --level 1 --from 0 --count 3200 --out l1-0.jsonl
  （使った候補番号: L1 0〜3199、L2 0〜1499、L3 0〜2199、L4 0〜1999、L5 0〜1599。範囲を分けて走らせてよい）
python3 $D/fleet_puzzle_zukan.py measure --inp l*.jsonl     計測をすべて出す
python3 $D/fleet_puzzle_zukan.py expected                   移植の期待値を書く
"""
from __future__ import annotations

import argparse
import json
import os
import random
import statistics as st
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fleet_puzzle_difficulty import spearman, turns  # noqa: E402
from fleet_puzzle_model import Puzzle  # noqa: E402

LV = range(1, 6)
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT と同じ
NAMES = {
    "board": "盤面の一辺", "given": "見えているマス", "shapes": "見えている船のマス", "sea": "見えている海",
    "end": "見えている端", "mid": "見えている途中", "one": "見えている1マスの船", "kinds": "見えている種類の数",
    "zero": "0の行と列", "max": "いちばん大きい数字", "big": "4以上の数字", "ones": "1の数字",
    "cells": "一覧の船のマス", "ships": "一覧の船の数", "longest": "いちばん長い船", "single": "一覧の1マスの船",
}


def features(p: Puzzle) -> dict:
    """始めたときの盤面だけから数える特徴の案。"""
    k = Counter({"~": "sea", "M": "mid", "O": "one"}.get(x, "end") for x in p.givens.values())
    return {
        "board": p.H, "given": len(p.givens), "shapes": len(p.givens) - k["sea"], "sea": k["sea"],
        "end": k["end"], "mid": k["mid"], "one": k["one"], "kinds": len(k),
        "zero": p.counts.count(0), "max": max(p.counts), "big": sum(c >= 4 for c in p.counts),
        "ones": p.counts.count(1),
        "cells": p.total, "ships": len(p.fleet), "longest": max(p.fleet), "single": p.fleet.count(1),
    }


def options(values, width=None):
    """zukan-filter.ts の listCountOptions と同じまとめ方。(最小, 最大, 件数)。"""
    c = Counter(values)
    if len(c) <= MAX_EXACT or not width:
        return [(v, v, c[v]) for v in sorted(c)]
    g = {}
    for v in sorted(c):
        g.setdefault(v // width, []).append(v)
    return [(min(vs), max(vs), sum(c[v] for v in vs)) for vs in g.values()]


def show(opts):
    return " ".join(f"{a if a == b else f'{a}-{b}'}:{n}" for a, b, n in opts)


def load(paths):
    out, seen, dup = [], set(), 0
    for path in paths:
        for line in open(path):
            q = json.loads(line)
            if q["level"] != q["want"]:
                continue
            p = Puzzle.parse(q["key"])
            key = min(turns(p))
            if key in seen:
                dup += 1
                continue
            seen.add(key)
            out.append({"lv": q["level"], "i": q["index"], "z": features(p), "f": q["f"], "fleet": tuple(q["fleet"])})
    out.sort(key=lambda d: (d["lv"], d["i"]))
    print("重複を除いた数", dup)
    return out


def num(v):
    return "  -  " if v is None else f"{v:+.2f}"


def ci(xs, ys, rng, reps=500):
    n, vs = len(xs), []
    for _ in range(reps):
        ix = [rng.randrange(n) for _ in range(n)]
        v = spearman([xs[i] for i in ix], [ys[i] for i in ix])
        if v is not None:
            vs.append(v)
    vs.sort()
    return f"[{vs[int(.025 * len(vs))]:+.2f}, {vs[int(.975 * len(vs)) - 1]:+.2f}]" if vs else "-"


def by_size(rows, fa, fb):
    """同じ大きさの中の順位相関を、件数で重み付けして平均する。"""
    s = w = 0
    for n in {d["z"]["board"] for d in rows}:
        v = [d for d in rows if d["z"]["board"] == n]
        r = spearman([fa(d) for d in v], [fb(d) for d in v])
        if r is not None:
            s, w = s + r * len(v), w + len(v)
    return s / w if w else None


def reads(lv):
    """レベルの中の読みの量。L1・L2 は先読みが全部 0 なので、一覧の読みの回数を使う（難易度の観点の決め）。"""
    a = ("list_all", "entry") if lv <= 2 else ("look", "entry", "narrow")
    return a + ("two",) if lv == 5 else a


def cmd_measure(a):
    D = load(a.inp)
    by = {L: [d for d in D if d["lv"] == L] for L in LV}
    print("件数", {L: len(v) for L, v in by.items()})
    print("大きさ×一覧", {L: dict(sorted(Counter((d["z"]["board"], "".join(map(str, d["fleet"]))) for d in by[L]).items())) for L in LV})

    print("\n== 1. レベルの中の値の種類、最も多い値の割合、値ごとの件数")
    for k in NAMES:
        for L in LV:
            o = options([d["z"][k] for d in by[L]])
            print(f"{NAMES[k]:　<12} L{L} {len(o)}種 {max(x[2] for x in o) / len(by[L]):.0%}  {show(o)}")

    print("\n== 2. 特徴どうしの順位相関（L1〜L5）。絶対値が 0.3 以上の組")
    ks = list(NAMES)
    for i, x in enumerate(ks):
        for y in ks[i + 1:]:
            v = [spearman([d["z"][x] for d in by[L]], [d["z"][y] for d in by[L]]) for L in LV]
            pick = x in a.pick and y in a.pick
            if pick or any(r is not None and abs(r) >= .3 for r in v):
                print(("* " if pick else "  ") + f"{NAMES[x]} × {NAMES[y]}: {' '.join(map(num, v))}")

    print("\n== 3. 難易度との順位相関。レベル全体、レベルの中の読みの量（L1・L2 一覧の読み、L3〜L5 先読み）、同じ大きさの中")
    for k in NAMES:
        z = lambda d: d["z"][k]
        r = [spearman([z(d) for d in by[L]], [d["f"][reads(L)[0]] for d in by[L]]) for L in LV]
        s = [by_size(by[L], z, lambda d: d["f"][reads(L)[0]]) for L in LV]
        print(f"{NAMES[k]:　<12} レベル {num(spearman([z(d) for d in D], [d['lv'] for d in D]))} | {' '.join(map(num, r))} | {' '.join(map(num, s))}")

    print("\n== 3b. 選んだ案と読みの量（95% 区間。再標本 500 回）")
    rng = random.Random(20261223)
    for k in a.pick:
        for L in LV:
            xs = [d["z"][k] for d in by[L]]
            t = []
            for r in reads(L):
                ys = [d["f"][r] for d in by[L]]
                t.append(f"{r} {num(spearman(xs, ys))} {ci(xs, ys, rng)}")
            print(f"{NAMES[k]:　<12} L{L} " + "  ".join(t))

    print("\n== 3c. 選んだ案の値ごとの、読みの量の中央値（件数）")
    for k in a.pick:
        for L in LV:
            r = reads(L)[0]
            g = {}
            for d in by[L]:
                g.setdefault(d["z"][k], []).append(d["f"][r])
            print(f"{NAMES[k]:　<12} L{L} {r} " + " ".join(f"{v}:{st.median(g[v]):g}({len(g[v])})" for v in sorted(g)))

    print("\n== 4. まとめる幅。各レベル N 問を復元抽出で200回。選択肢の数 / 最も多い割合 / 最も少ない件数（中央値）")
    rng = random.Random(20261224)
    for k in a.pick:
        for N in a.n:
            for w in (None, 2, 3, 4):
                t = []
                for L in LV:
                    vs = [d["z"][k] for d in by[L]]
                    o = [options(rng.choices(vs, k=N), w) for _ in range(200)]
                    t.append(f"{st.median(map(len, o)):g}/{st.median(max(x[2] for x in q) / N for q in o):.0%}/{st.median(min(x[2] for x in q) for q in o):g}")
                print(f"{NAMES[k]:　<12} N{N} 幅{w or '無し'}: " + "  ".join(t))

    print("\n== 5. 組にしたときの、1つのレベルで選べる組み合わせの数と、最も多い組の割合")
    for combo in a.combos:
        t = []
        for L in LV:
            c = Counter(tuple(d["z"][k] for k in combo) for d in by[L])
            t.append(f"{len(c)}/{max(c.values()) / len(by[L]):.0%}")
        print(" + ".join(NAMES[k] for k in combo), " ".join(t))


    print("\n== 6. 大きさ×一覧の組を同じ件数にそろえたときの、最も多い値の割合（問題集がそろえて採る場合の見込み）")
    for k in a.pick:
        t = []
        for L in LV:
            g = {}
            for d in by[L]:
                g.setdefault((d["z"]["board"], d["fleet"]), []).append(d["z"][k])
            w = Counter()
            for vs in g.values():
                for v in vs:
                    w[v] += 1 / len(vs) / len(g)
            t.append(f"{len(w)}種 {max(w.values()):.0%}")
        print(f"{NAMES[k]:　<12} " + "  ".join(t))


def cmd_expected(a):
    src = json.load(open(os.path.join(HERE, "fleet_puzzle_difficulty.expected.json")))
    out = {"source": "fleet_puzzle_difficulty.expected.json の cases の key", "features": {k: NAMES[k] for k in a.pick},
           "cases": [{"key": c["key"], "features": {k: features(Puzzle.parse(c["key"]))[k] for k in a.pick}} for c in src["cases"]]}
    path = a.out or os.path.join(HERE, "fleet_puzzle_zukan.expected.json")
    with open(path, "w") as fo:
        json.dump(out, fo, ensure_ascii=False, indent=1)
        fo.write("\n")
    print("書いた", path, len(out["cases"]))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    m = sp.add_parser("measure")
    m.add_argument("--inp", nargs="+", required=True)
    m.add_argument("--n", type=int, nargs="+", default=[200, 500])
    m.add_argument("--pick", nargs="+", default=PICK)
    m.set_defaults(combos=COMBOS)
    e = sp.add_parser("expected")
    e.add_argument("--out")
    e.add_argument("--pick", nargs="+", default=ADOPT)
    a = ap.parse_args()
    {"measure": cmd_measure, "expected": cmd_expected}[a.cmd](a)


ADOPT = ["board", "shapes", "zero"]
PICK = ["board", "longest", "ships", "cells", "given", "shapes", "sea", "zero", "max", "big"]
COMBOS = [("board", "shapes"), ("board", "zero"), ("board", "max"), ("board", "longest"), ("board", "longest", "shapes"),
          ("board", "shapes", "max"), ("board", "shapes", "zero"), ("longest", "shapes", "zero")]

if __name__ == "__main__":
    main()
