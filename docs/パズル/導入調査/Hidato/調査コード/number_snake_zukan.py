"""Hidato（ナンバースネーク）の「図鑑と問題の特徴」の観点の計測。

始めたときの盤面で分かる特徴（GAME-009「問題の特徴」）の案を並べ、レベルの中での分かれ方・特徴どうしの重なり・
読みの量との重なりを測る。生成・解き方・分類は number_snake_difficulty.py をそのまま使う。
標準ライブラリだけ。乱数は候補番号で固定。4プロセス。

  python3 number_snake_zukan.py pool <キャッシュ>                          問題集の一覧（number_snake_supply.expected.json）の全問を作って測る（1行1問の JSON）
  python3 number_snake_zukan.py measure <キャッシュ>                       3つの計測と、まとめる幅の比較
  python3 number_snake_zukan.py expected                                  採る特徴の移植の期待値を書く
  python3 number_snake_zukan.py check                                     期待値を作り直して一致を確かめる
"""

import json
import os
import sys
import time
from collections import Counter
from multiprocessing import Pool
from statistics import median

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import number_snake_difficulty as D  # noqa: E402

EXPECTED = os.path.join(HERE, "number_snake_zukan.expected.json")
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT

# 案: 名前 → 意味
FEATURES = {
    "side": "盤面の一辺",
    "shown": "見えている数字の数（1と最後を含む）",
    "hidden": "空きマスの数（置く数字の数）",
    "longest": "続けて見えない数字の、いちばん長い並び（例: 7 と 13 の間は 5）",
    "gaps": "数字が抜けている所の数（続けて見えない数字の並びの数）",
    "single": "1つだけ抜けている所の数（例: 7 と 9 の間）",
    "wide": "続けて4つ以上抜けている所の数",
    "links": "始めから続く数字が両方見えている組の数（始めに出ている線の数）",
    "chain": "始めから見えている連番の、いちばん長い並び",
    "first_rim": "1 の位置（0 内側、1 辺、2 角）",
    "last_rim": "最後の数字の位置（0 内側、1 辺、2 角）",
    "ends_apart": "1 と最後の数字の離れ（縦横斜めの歩数）",
    "corners": "空いている角の数",
    "rim": "外周の空きマスの数",
    "clumps": "空きマスのかたまりの数（縦横でつながるもの）",
    "biggest": "最も大きい空きのかたまりのマス数（縦横でつながるもの）",
    "blocks": "2×2 が全部空いている所の数",
    "lines": "数字が1つも無い行と列の数",
    "uneven": "盤を縦横で4つに分けたときの、数字の割合の最大と最小の差（％。まん中の行・列は両側に入れる）",
}
PICKS = ["shown", "longest", "links"]  # 採る2つ（盤面の一辺は別）と次点
# 難易度の観点の量（すぐ行き詰まる仮置き、先をたどる仮置き、頭に置く数字、入口の広さ）と、読む手順の段の数、試し置きの外れ（3回の中央値）
READS = ["now", "ahead", "held", "entry", "rounds", "tries"]


def board_features(side, cells):
    """cells は番号 → マス（行×一辺＋列）。見えていない番号は -1。盤面だけから数える。"""
    n = side * side
    seen = {c for c in cells if c >= 0}
    empty = set(range(n)) - seen
    runs, chains, gap, chain = [], [], 0, 0
    for c in cells:
        if c < 0:
            gap += 1
            if chain:
                chains.append(chain)
            chain = 0
        else:
            chain += 1
            if gap:
                runs.append(gap)
            gap = 0
    chains.append(chain)

    def rim(c):
        r, k = divmod(c, side)
        return (r in (0, side - 1)) + (k in (0, side - 1))

    clumps, rest = [], set(empty)
    while rest:
        todo, size = [rest.pop()], 0
        while todo:
            c = todo.pop()
            size += 1
            r, k = divmod(c, side)
            for d, ok in ((-side, r > 0), (side, r < side - 1), (-1, k > 0), (1, k < side - 1)):
                if ok and c + d in rest:
                    rest.discard(c + d)
                    todo.append(c + d)
        clumps.append(size)
    half = (side + 1) // 2
    parts = []
    for rs in (range(half), range(side - half, side)):
        for ks in (range(half), range(side - half, side)):
            parts.append(sum(r * side + k in seen for r in rs for k in ks) / half ** 2)
    a, b = divmod(cells[0], side), divmod(cells[-1], side)
    return {
        "side": side, "shown": len(seen), "hidden": len(empty),
        "longest": max(runs, default=0), "gaps": len(runs),
        "single": runs.count(1), "wide": sum(x >= 4 for x in runs),
        "links": sum(x - 1 for x in chains), "chain": max(chains),
        "first_rim": rim(cells[0]), "last_rim": rim(cells[-1]),
        "ends_apart": max(abs(a[0] - b[0]), abs(a[1] - b[1])),
        "corners": sum(rim(c) == 2 for c in empty), "rim": sum(rim(c) >= 1 for c in empty),
        "clumps": len(clumps), "biggest": max(clumps, default=0),
        "blocks": sum({c, c + 1, c + side, c + side + 1} <= empty
                      for r in range(side - 1) for c in range(r * side, r * side + side - 1)),
        "lines": sum(all(r * side + k in empty for k in range(side)) for r in range(side))
        + sum(all(r * side + k in empty for r in range(side)) for k in range(side)),
        "uneven": round(100 * (max(parts) - min(parts))),
    }


# ---- 問題を作る ----


def one(job):
    level, number = job
    board, _, given, _, cond = D.generate(level, number)
    f = D.facts(board, given)
    if D.classify(board, f) != level:
        return None
    log, _ = D.read(board, given)
    runs = [D.naive_try(board, given, D.Rand(f"zukan:{number}:{i}"), 60) for i in range(3)]
    side = board.rows
    cells = [-1 if c < 0 else c // board.width * side + c % board.width for c in given]
    return {"level": level, "number": number, "cond": cond, "cells": cells,
            "z": board_features(side, cells),
            "f": {"now": f["now"], "ahead": f["ahead"], "held": f["held"], "entry": f["entry"],
                  "rounds": len(log), "tries": median(w[0] if w else 60 for w in runs)}}


def cmd_pool(path):
    with open(os.path.join(HERE, "number_snake_supply.expected.json")) as fp:
        levels = json.load(fp)["levels"]
    with Pool(4) as pool, open(path, "w") as out:
        for level in D.LEVELS:
            start = time.time()
            rows = pool.map(one, [(level, x[0]) for x in levels[str(level)]["problems"]], chunksize=10)
            assert all(rows)
            for x in rows:
                out.write(json.dumps(x) + "\n")
            print(f"L{level} {len(rows)}問 {time.time() - start:.0f}秒", flush=True)


# ---- 測る ----


def rank(v):
    order = sorted(range(len(v)), key=lambda i: v[i])
    r, i = [0.0] * len(v), 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2
        i = j + 1
    return r


def rho(a, b):
    a, b = rank(a), rank(b)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    d = (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** 0.5
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / d if d else None


def show(r):
    return "  -  " if r is None else f"{r:+.2f}"


def options(values, width):
    """図鑑の絞り込みと同じまとめ方。(最小, 最大, 件数) の並び。"""
    kinds = sorted(set(values))
    if len(kinds) <= MAX_EXACT or not width:
        return [(v, v, values.count(v)) for v in kinds]
    groups = {}
    for v in values:
        groups.setdefault(v // width, []).append(v)
    return [(min(g), max(g), len(g)) for _, g in sorted(groups.items())]


def split(rows):
    """レベルごとと、レベルの中で盤面の大きさごとの組。"""
    out = []
    for level in D.LEVELS:
        g = [x for x in rows if x["level"] == level]
        out.append((f"L{level}", g))
        sides = sorted({x["z"]["side"] for x in g})
        if len(sides) > 1:
            out += [(f"L{level}/{s}", [x for x in g if x["z"]["side"] == s]) for s in sides]
    return out


def cmd_measure(path):
    with open(path) as fp:
        rows = [json.loads(line) for line in fp]
    groups = split(rows)
    levels = [g for g in groups if "/" not in g[0]]
    print("件数", {name: len(g) for name, g in groups})
    print("\n# 1 分かれ方: 値の種類 / 最も多い値の割合 / 最小・10・50・90パーセンタイル・最大")
    for name in FEATURES:
        cells = []
        for label, g in groups:
            v = sorted(x["z"][name] for x in g)
            top = Counter(v).most_common(1)[0][1] / len(v)
            p = [v[0], *(v[int(q * len(v))] for q in (0.1, 0.5, 0.9)), v[-1]]
            cells.append(f"{label} {len(set(v))}種 {top:.0%} {'/'.join(map(str, p))}")
        print(f"{name}: " + " | ".join(cells))
    print("\n# 2 特徴どうしの順位相関（レベルの中。5レベルの絶対値の最大）")
    names = [x for x in FEATURES]
    print(" " * 11 + " ".join(f"{b[:6]:>6}" for b in names))
    for a in names:
        line = []
        for b in names:
            rs = [rho([x["z"][a] for x in g], [x["z"][b] for x in g]) for _, g in levels]
            rs = [r for r in rs if r is not None]
            line.append(f"{max(rs, key=abs) if rs else 0:+.2f}")
        print(f"{a:<11}" + " ".join(f"{c:>6}" for c in line))
    print("\n# 3 読みの量との順位相関（組ごと）とレベルとの順位相関（全問）")
    for name in FEATURES:
        print(f"{name}: レベル {show(rho([x['z'][name] for x in rows], [x['level'] for x in rows]))}")
        for label, g in groups:
            line = [f"{r} {show(rho([x['z'][name] for x in g], [x['f'][r] for x in g]))}" for r in READS]
            print(f"   {label:<5} " + "  ".join(line))
    print("\n# 4 まとめる幅: 選択肢の数 / 最も多い選択肢 / 最も少ない選択肢の問題の数")
    for name in ("shown", "hidden", "longest", "gaps", "single", "links", "clumps", "biggest", "rim"):
        for width in (2, 3, 4, 5):
            line = []
            for label, g in levels:
                o = options([x["z"][name] for x in g], width)
                line.append(f"{label} {len(o)}/{max(c for *_, c in o) / len(g):.0%}/{min(c for *_, c in o)}")
            print(f"{name} 幅{width}: " + " | ".join(line))
    print("\n# 5 値ごとの件数")
    for name in ("shown", "longest", "links", "single", "corners", "clumps", "first_rim", "last_rim"):
        for label, g in groups:
            c = Counter(x["z"][name] for x in g)
            print(f"{name} {label}: " + " ".join(f"{v}:{c[v]}" for v in sorted(c)))
    print("\n# 6 選んだ案と次点の、読みの量との順位相関と95%区間（1,000回の再標本。盤面の大きさをそろえた組）")
    rng = D.Rand("zukan:bootstrap")
    for name in PICKS:
        for label, g in groups:
            if len({x["z"]["side"] for x in g}) > 1:
                continue
            line = []
            for r in ("now", "ahead", "held", "entry", "tries"):
                a, b = [x["z"][name] for x in g], [x["f"][r] for x in g]
                if rho(a, b) is None:
                    continue
                again = []
                for _ in range(1000):
                    pick = [int(rng.random() * len(g)) for _ in g]
                    again.append(rho([a[i] for i in pick], [b[i] for i in pick]) or 0)
                again.sort()
                line.append(f"{r} {show(rho(a, b))} [{again[25]:+.2f}, {again[974]:+.2f}]")
            print(f"{name} {label}: " + "  ".join(line))
    print("\n# 7 盤面の大きさを選んだ後: 選択肢の数 / 最も多い選択肢（まとめ方はレベル全体で決まる）")
    for name, width in (("shown", 2), ("shown", 3), ("longest", None), ("longest", 2), ("links", 2), ("links", 3)):
        line = []
        for label, g in groups:
            level = [x["z"][name] for x in rows if x["level"] == g[0]["level"]]
            v = [x["z"][name] for x in g]
            c = [n for n in (sum(lo <= y <= hi for y in v) for lo, hi, _ in options(level, width)) if n]
            line.append(f"{label} {len(c)}/{max(c) / len(v):.0%}")
        print(f"{name} 幅{width}: " + " | ".join(line))
    print("\n# 8 幅と件数: 候補番号の順に先頭の N 問")
    for name, width in (("shown", 2), ("shown", 3), ("longest", None), ("longest", 2), ("links", 2)):
        for count in (100, 200, 300, 500):
            line = [f"{label} " + " ".join(f"{lo}" * (lo == hi) or f"{lo}〜{hi}" for lo, hi, _ in o)
                    + f" ({max(c for *_, c in o) / min(count, len(g)):.0%})"
                    for label, g in levels for o in [options([x["z"][name] for x in g[:count]], width)]]
            print(f"{name} 幅{width} N{count}: " + " | ".join(line))
    print("\n# 9 生成条件（間の長さの上限・残す割合の下限）ごとの 10/50/90 パーセンタイル")
    for name, at in (("longest", 1), ("shown", 0)):
        for label, g in groups:
            line = []
            for c in sorted({x["cond"][at] for x in g}):
                v = sorted(x["z"][name] for x in g if x["cond"][at] == c)
                line.append(f"{c}: {'/'.join(str(v[int(q * len(v))]) for q in (0.1, 0.5, 0.9))}（{len(v)}問）")
            print(f"{name} {label}  " + "  ".join(line))


# ---- 移植の期待値 ----

ADOPTED = ["side", "shown", "longest"]


def expected():
    with open(os.path.join(HERE, "number_snake_difficulty.expected.json")) as fp:
        source = json.load(fp)
    cases = []
    for x in source["cases"]:
        shown = set(x["shown"])
        cells = [c if k in shown else -1 for k, c in enumerate(x["answer"])]
        z = board_features(x["side"], cells)
        cases.append({"level": x["level"], "number": x["number"], **{k: z[k] for k in ADOPTED}})
    return {"source": "number_snake_difficulty.expected.json の cases（level と number で引く）",
            "features": {k: FEATURES[k] for k in ADOPTED}, "cases": cases}


def cmd_expected():
    with open(EXPECTED, "w") as fp:
        json.dump(expected(), fp, ensure_ascii=False, indent=1)
        fp.write("\n")


def cmd_check():
    with open(EXPECTED) as fp:
        assert json.load(fp) == expected()
    print("一致")


if __name__ == "__main__":
    command, *rest = sys.argv[1:]
    if command == "pool":
        cmd_pool(rest[0])
    else:
        {"measure": cmd_measure, "expected": cmd_expected, "check": cmd_check}[command](*rest)
