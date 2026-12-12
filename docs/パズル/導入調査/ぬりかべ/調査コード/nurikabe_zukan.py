#!/usr/bin/env python3
"""ぬりかべ（PZL-018）図鑑と問題の特徴の観点の調査コード（標準ライブラリだけ）。

問い: 始めたときの盤面で分かる特徴（GAME-009「問題の特徴」）のうち、遊ぶ人が次の1問を選ぶ切り口になるもの。
案ごとに3つを測る。
  1. レベルの中で値が分かれるか（1つのレベルの値の種類と、各値の問題の数）
  2. ほかの案の特徴と重ならないか（特徴どうしの順位相関）
  3. 難易度の写しにならないか（難易度の観点の読みの量＝段の数 rounds・上の段の数 hard_rounds、
     分類したレベルとの順位相関。図鑑の絞り込みは開いているレベルの中でかけるので、レベルの中の相関も測る）
あわせて、採る特徴の値をまとめる幅を、レベルごとの分布から 500問を抜き出して決める。

生成と分類は難易度の観点で決めた案を使い、定義は変えない。
  生成: nurikabe_difficulty.py gen（make_problem_repaired。版1。--gen v4 は 1 を減らす版4 で、比べる用）
  分類: nurikabe_difficulty_compare.classify("A", 特徴)
特徴は生成の記録の数字の組と盤の大きさだけから求める（始めたときの盤面で分かるもの）。

使い方:
  python3 nurikabe_zukan.py measure --gen gen_*.jsonl [--alt v4_*.jsonl]
  python3 nurikabe_zukan.py expected --gen gen_*.jsonl --out nurikabe_zukan.expected.json
"""

from __future__ import annotations

import argparse
import json
import os
import random
import statistics
import sys
from collections import Counter, OrderedDict, defaultdict

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nurikabe_difficulty_compare as cmp  # noqa: E402

BOOT_SEED = 20261212
BOOT_N = 1000
# 図鑑の絞り込みの決まり（frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT）
MAX_EXACT = 8
POOL_N = 500  # 合意: 図鑑はレベルごとに500問

# ---------------------------------------------------------------- 候補の特徴（始めたときの盤面だけで決まる）


def _clues(r):
    return [v for v in r["clues"].values()]


def _cells(r):
    return r["cond"][0] * r["cond"][1]


def f_board(r):
    return r["cond"][0]


def f_clue_count(r):
    """数字の数（＝島の数）。"""
    return len(r["clues"])


def f_island_cells(r):
    """数字の合計（＝島のマスの数。答えで島になるマス）。"""
    return sum(_clues(r))


def f_sea_cells(r):
    """海のマス（＝マス数 − 数字の合計。答えで塗るマス）。"""
    return _cells(r) - sum(_clues(r))


def f_max_clue(r):
    """いちばん大きい数字（いちばん広い島のマス数）。"""
    return max(_clues(r))


def f_ones(r):
    """1 の数字の数。"""
    return sum(1 for v in _clues(r) if v == 1)


def f_multi(r):
    """2 以上の数字の数（形を考える島の数）。"""
    return sum(1 for v in _clues(r) if v >= 2)


def f_big(r):
    """5 以上の数字の数。"""
    return sum(1 for v in _clues(r) if v >= 5)


def f_big4(r):
    """4 以上の数字の数。"""
    return sum(1 for v in _clues(r) if v >= 4)


def f_distinct(r):
    """数字の種類。"""
    return len(set(_clues(r)))


def f_island_ratio(r):
    """島のマスの割合（%。比べる用。整数に丸める）。"""
    return round(100 * sum(_clues(r)) / _cells(r))


def f_clue_density(r):
    """数字の密度（100マスあたり。比べる用）。"""
    return round(100 * len(r["clues"]) / _cells(r))


def f_mean_clue(r):
    """数字の平均（比べる用。小数）。"""
    c = _clues(r)
    return sum(c) / len(c)


# 名前: (見出しの案, 関数, 単位, 一目で分かるか)
CANDIDATES = OrderedDict([
    ("board", ("盤面", f_board, "一辺", "一目")),
    ("clue_count", ("数字（島）", f_clue_count, "個", "数える")),
    ("island_cells", ("島のマス（数字の合計）", f_island_cells, "マス", "足す")),
    ("sea_cells", ("海のマス", f_sea_cells, "マス", "足して引く")),
    ("max_clue", ("いちばん大きい数字", f_max_clue, "マス", "一目")),
    ("ones", ("1 の数字", f_ones, "個", "数える")),
    ("multi", ("2 以上の数字", f_multi, "個", "数える")),
    ("big4", ("4 以上の数字", f_big4, "個", "数える")),
    ("big", ("5 以上の数字", f_big, "個", "数える")),
    ("distinct", ("数字の種類", f_distinct, "種類", "数える")),
    ("island_ratio", ("島のマスの割合", f_island_ratio, "%", "比べる用")),
    ("clue_density", ("数字の密度", f_clue_density, "/100マス", "比べる用")),
    ("mean_clue", ("数字の平均", f_mean_clue, "", "比べる用")),
])
ADOPTED = ("board", "clue_count", "max_clue")
# 難易度の量（始めたときには見えない。写しかを見る相手）
DIFF = OrderedDict([
    ("level", "案A のレベル"),
    ("rounds", "段の数（同時に決める段を何段重ねたか）"),
    ("hard_rounds", "上の段の数（段3 以上を使った段の数）"),
    ("unknown0", "決める空白の数（作業量。参考）"),
])


def load(paths):
    rows = []
    for r in cmp.read(paths):
        if r.get("state") != "analyzed":
            continue
        lv = cmp.classify("A", r)
        if not isinstance(lv, int):
            continue
        r["level"] = lv
        for k, (_, fn, _, _) in CANDIDATES.items():
            r[k] = fn(r)
        rows.append(r)
    return rows


# ---------------------------------------------------------------- 計測の道具


def rho(rows, a, b):
    return cmp.spearman([r[a] for r in rows], [r[b] for r in rows])


def boot_ci(rows, a, b, seed=BOOT_SEED, n=BOOT_N):
    rnd = random.Random(seed)
    xs = [r[a] for r in rows]
    ys = [r[b] for r in rows]
    vals = []
    for _ in range(n):
        idx = [rnd.randrange(len(rows)) for _ in rows]
        v = cmp.spearman([xs[i] for i in idx], [ys[i] for i in idx])
        if v is not None:
            vals.append(v)
    vals.sort()
    return vals[int(len(vals) * 0.025)], vals[int(len(vals) * 0.975) - 1]


def within(rows, a, b, key):
    """key で分けた層ごとの順位相関を、層の件数で重み付けて平均する（層の件数が10未満は除く）。"""
    groups = defaultdict(list)
    for r in rows:
        groups[key(r)].append(r)
    num = den = 0
    for g in groups.values():
        if len(g) < 10:
            continue
        v = cmp.spearman([r[a] for r in g], [r[b] for r in g])
        if v is None:
            continue
        num += v * len(g)
        den += len(g)
    return round(num / den, 2) if den else None


def options(values, width):
    """図鑑の絞り込みの選択肢（zukan-filter.ts の listCountOptions と同じ決め方）。[(min, max, 問題の数)]"""
    cnt = Counter(values)
    distinct = sorted(cnt)
    if len(distinct) <= MAX_EXACT or width is None:
        return [(v, v, cnt[v]) for v in distinct]
    groups = OrderedDict()
    for v in distinct:
        groups.setdefault(v // width, []).append(v)
    return [(g[0], g[-1], sum(cnt[v] for v in g)) for g in groups.values()]


def fmt_opts(opts, total=None):
    def one(a, b, n):
        s = f"{a}" if a == b else f"{a}〜{b}"
        return s + (f":{100 * n / total:.0f}%" if total else f":{n}")
    return " ".join(one(*o) for o in opts)


def q3(vals):
    return cmp.p3(vals)


def f2(v):
    """相関の値を書く（定まらないときは「-」）。"""
    return "    -" if v is None else f"{v:5.2f}"


# ---------------------------------------------------------------- 計測


def measure(paths, alt_paths):
    rows = load(paths)
    lv = {L: [r for r in rows if r["level"] == L] for L in range(1, 6)}
    print(f"分類済み {len(rows)}（L1〜L5: " + " / ".join(str(len(lv[L])) for L in range(1, 6)) + "）")
    print("盤の大きさ × レベル:")
    for L in range(1, 6):
        c = Counter(r["board"] for r in lv[L])
        print(f"  L{L}: " + " ".join(f"{w}×{w}:{c[w]}({100 * c[w] / len(lv[L]):.0f}%)" for w in sorted(c)))

    print("\n## 1. レベルの中で値が分かれるか（値の種類・最多の値の割合・10/50/90）")
    for k, (label, _, unit, glance) in CANDIDATES.items():
        print(f"- {k}（{label}・{unit}・{glance}）")
        for L in range(1, 6):
            vals = [r[k] for r in lv[L]]
            cnt = Counter(vals)
            mode_v, mode_n = cnt.most_common(1)[0]
            print(f"    L{L} n={len(vals)} 種類 {len(cnt)} 最多 {mode_v}:{mode_n / len(vals):.0%} "
                  f"範囲 {min(vals)}〜{max(vals)} 10/50/90 {q3(vals)}")

    print("\n## 2. 特徴どうしの順位相関（全分類済み / レベルの中 / レベル×盤の大きさの中。層の件数で重み付けた平均）")
    ks = list(CANDIDATES)
    print("  全体:")
    print("  " + " " * 15 + " ".join(f"{k[:7]:>7}" for k in ks))
    for a in ks:
        print(f"  {a:14}" + " ".join(f"  {f2(rho(rows, a, b))}" for b in ks))
    print("  レベルの中:")
    for a in ks:
        print(f"  {a:14}" + " ".join(f"  {f2(within(rows, a, b, lambda r: r['level']))}" for b in ks))
    print("  レベル×盤の大きさの中:")
    for a in ks:
        print(f"  {a:14}" + " ".join(f"  {f2(within(rows, a, b, lambda r: (r['level'], r['board'])))}" for b in ks))

    print("\n## 3. 難易度との順位相関")
    print(f"  全体（CI はブートストラップ 95%、{BOOT_N} 回、Random({BOOT_SEED})）／レベルの中／レベル×盤の大きさの中")
    for k in ks:
        parts = []
        for d in DIFF:
            v = rho(rows, k, d)
            if d == "level":
                lo, hi = boot_ci(rows, k, d)
                parts.append(f"level {f2(v)}[{lo:5.2f},{hi:5.2f}]")
            else:
                parts.append(f"{d} {f2(v)} | 中 {within(rows, k, d, lambda r: r['level'])} | 層 "
                             f"{within(rows, k, d, lambda r: (r['level'], r['board']))}")
        print(f"  {k:13} " + "  ".join(parts))
    print("  レベルごとの、特徴と段の数・上の段の数の相関（rounds / hard_rounds）:")
    for k in ADOPTED + ("island_cells", "sea_cells", "ones", "multi", "big4", "distinct"):
        print(f"    {k:13} " + " | ".join(
            f"L{L} {f2(rho(lv[L], k, 'rounds'))}/{f2(rho(lv[L], k, 'hard_rounds'))}" for L in range(1, 6)))
    print("  参考（難易度の量どうし。全体 / レベルの中）: rounds と hard_rounds "
          f"{rho(rows, 'rounds', 'hard_rounds'):.2f} / {within(rows, 'rounds', 'hard_rounds', lambda r: r['level'])}、"
          f"unknown0 と rounds {rho(rows, 'unknown0', 'rounds'):.2f} / {within(rows, 'unknown0', 'rounds', lambda r: r['level'])}")
    print("  隣のレベルの対の中（同じ盤の大きさで隣のレベルに分かれる問題。レベルとの相関）:")
    for a, b in ((1, 2), (2, 3), (3, 4), (4, 5)):
        lo_, hi_ = max(cmp.SIZE_RANGE[a][0], cmp.SIZE_RANGE[b][0]), min(cmp.SIZE_RANGE[a][1], cmp.SIZE_RANGE[b][1])
        pair = [r for r in rows if r["level"] in (a, b) and lo_ <= r["board"] <= hi_]
        print(f"    L{a}/L{b}（盤 {lo_}〜{hi_}、{len(pair)}件）: " + ", ".join(
            f"{k} {within(pair, k, 'level', lambda r: r['board'])}" for k in ADOPTED + ("island_cells", "ones", "big4")))

    print("\n## 幅: レベルごとの分布から 500問を抜き出す 200回（Random(L*1000+幅)）。"
          "選択肢の数・最少の選択肢の問題数・最多の選択肢の割合の中央値")
    for k in ("clue_count", "island_cells", "sea_cells", "max_clue", "ones", "multi"):
        print(f"- {k}")
        for w in (None, 1, 2, 3, 4, 5, 6):
            line = []
            for L in range(1, 6):
                vals = [r[k] for r in lv[L]]
                rnd = random.Random(L * 1000 + (w or 0))
                no, mn, mx = [], [], []
                for _ in range(200):
                    sample = [vals[rnd.randrange(len(vals))] for _ in range(POOL_N)]
                    o = options(sample, w)
                    no.append(len(o))
                    mn.append(min(n for _, _, n in o))
                    mx.append(max(n for _, _, n in o) / POOL_N)
                line.append(f"L{L} {statistics.median(no):.0f}個・最少{statistics.median(mn):.0f}・最多{statistics.median(mx):.0%}")
            print(f"    幅 {w if w else 'なし'}: " + " / ".join(line))
    print("\n  採る特徴の、レベルごとの選択肢（測った分布そのまま。幅 clue_count=3。8種類以下は値ごと）:")
    for k, w in (("board", None), ("clue_count", 3), ("max_clue", None), ("clue_count", 4), ("island_cells", 5)):
        print(f"  {k} 幅 {w}:")
        for L in range(1, 6):
            vals = [r[k] for r in lv[L]]
            print(f"    L{L}: {fmt_opts(options(vals, w), len(vals))}")

    if alt_paths:
        alt = load(alt_paths)
        alv = {L: [r for r in alt if r["level"] == L] for L in range(1, 6)}
        print(f"\n## 生成を変えたときの分布（--alt。分類済み {len(alt)}、L1〜L5: "
              + " / ".join(str(len(alv[L])) for L in range(1, 6)) + "）")
        allc = [v for r in rows for v in _clues(r)]
        altc = [v for r in alt for v in _clues(r)]
        print(f"  数字の 1 の割合: 主 {sum(v == 1 for v in allc) / len(allc):.0%} → alt {sum(v == 1 for v in altc) / len(altc):.0%}。"
              f" 5以上: {sum(v >= 5 for v in allc) / len(allc):.1%} → {sum(v >= 5 for v in altc) / len(altc):.1%}")
        for k in ("clue_count", "island_cells", "max_clue", "ones", "multi", "big4"):
            print(f"  {k}: " + " | ".join(
                f"L{L} {q3([r[k] for r in lv[L]])} → {q3([r[k] for r in alv[L]]) if alv[L] else '-'}" for L in range(1, 6)))
        print("  alt の難易度との相関（全体 level / レベルの中 rounds / レベルの中 hard_rounds）:")
        for k in ADOPTED + ("island_cells", "ones", "multi", "big4"):
            print(f"    {k:13} {f2(rho(alt, k, 'level'))} / {within(alt, k, 'rounds', lambda r: r['level'])} / "
                  f"{within(alt, k, 'hard_rounds', lambda r: r['level'])}")
        print("  alt の clue_count と max_clue の相関（全体 / レベルの中）: "
              f"{rho(alt, 'clue_count', 'max_clue'):.2f} / {within(alt, 'clue_count', 'max_clue', lambda r: r['level'])}")
        print("  alt のレベルごとの選択肢:")
        for k, w in (("clue_count", 3), ("max_clue", None)):
            for L in range(1, 6):
                vals = [r[k] for r in alv[L]]
                if vals:
                    print(f"    {k} L{L}: {fmt_opts(options(vals, w), len(vals))}")


# ---------------------------------------------------------------- 移植の期待値


def write_expected(paths, out, max_seed=120):
    rows = load(paths)
    rows.sort(key=lambda r: r["seed"])
    cases = []
    seen = set()
    for r in rows:
        if r["seed"] < max_seed:
            cases.append((r, f"L{r['level']}"))
            seen.add(r["seed"])
    # 値の端: 採る特徴の値ごとに、最初に出る問題（レベルを問わない）
    first = {}
    for r in rows:
        for k in ADOPTED:
            first.setdefault((k, r[k]), r)
    for (k, v), r in sorted(first.items()):
        if r["seed"] in seen:
            continue
        cases.append((r, f"L{r['level']}。{k}={v} が最初に出る問題"))
        seen.add(r["seed"])
    items = []
    for r, why in cases:
        w, h = r["cond"][0], r["cond"][1]
        items.append({
            "seed": r["seed"],
            "why": why,
            "width": w,
            "height": h,
            "clues": {str(k): v for k, v in sorted(((int(k), v) for k, v in r["clues"].items()))},
            "level": r["level"],
            "features": {
                "board_size": {"rows": h, "columns": w},
                "clue_count": r["clue_count"],
                "max_clue": r["max_clue"],
            },
        })
    doc = {
        "description": "ぬりかべ（PZL-018）図鑑の問題の特徴。clues は行優先のマスの番号（0 始まり、row*width+col）→ 数字。"
                       "生成は nurikabe_difficulty.py gen（版1）、レベルは nurikabe_difficulty_compare.classify(\"A\")。",
        "features": {
            "board_size": "盤面: 行と列の数",
            "clue_count": "数字: 盤面にある数字の数（＝島の数）",
            "max_clue": "いちばん大きい数字: 盤面の数字のうち最大のもの（いちばん広い島のマス数）",
        },
        "filter": {"max_exact_option_count": MAX_EXACT, "range_width": {"clue_count": 3}},
        "items": items,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{len(items)} 件を {out} に書いた")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("measure")
    m.add_argument("--gen", nargs="+", required=True)
    m.add_argument("--alt", nargs="*")
    e = sub.add_parser("expected")
    e.add_argument("--gen", nargs="+", required=True)
    e.add_argument("--out", required=True)
    a = ap.parse_args()
    if a.cmd == "measure":
        measure(a.gen, a.alt)
    else:
        write_expected(a.gen, a.out)


if __name__ == "__main__":
    main()
