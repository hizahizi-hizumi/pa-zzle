"""24ゲーム（make-24）の難しさに、暗算の重さとかっこを足すかと、入口の境をどこに置くかを測る。

使い方: python3 -I make-24_head.py <サブコマンド> <24.csv>（標準ライブラリだけ。それぞれ約30秒以内）
  weight    暗算の重さ・かっこの要否を足すと、人の時間をよりよく表せるか
  grid      形の段 × 最初の計算を外す回数の帯ごとの、人の時間と解けた率
  boundary  レベルの切り方の案ごとの、件数と人の時間
  split     半分の問題で境を選び、残り半分で確かめる
人の時間は外部の記録（princeton-nlp/tree-of-thought-llm の 24.csv）で、リポジトリには置かない。
"""

import importlib.util
import math
import random
import statistics
import sys
from pathlib import Path

SEED = 20261224


def load_module(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(f"{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


D = load_module("make-24_difficulty")


def list_steps(node):
    """作り方の計算を1つずつに分け、いちばん重い数が軽くなる順の (記号, 左, 右, 答え) を返す。"""
    if node[0] == "n":
        return []
    best = []

    def weigh(steps):
        answers = [step[3] for step in steps]
        return (max(a[1] > 1 for a in answers), max(abs(a[0]) for a in answers), sum(abs(a[0]) for a in answers))

    def go(left, steps):
        if len(left) == 1:
            if left[0][1] > 0 or node[0] == "+":
                best.append(steps)
            return
        for i, j in D.combinations(range(len(left)), 2):
            rest = [left[k] for k in range(len(left)) if k not in (i, j)]
            for value, side in D.merge(node[0], left[i], left[j]):
                sign = node[0] if left[i][1] == left[j][1] else {"+": "-", "*": "/"}[node[0]]
                go(rest + [(value, side)], steps + [(sign, left[i][0], left[j][0], value)])

    go([(D.val(x), 1) for x in node[1]] + [(D.val(x), -1) for x in node[2]], [])
    return [step for child in D.children(node) for step in list_steps(child)] + min(best, key=weigh)


def weigh_step(step):
    """1つの計算を暗算する重さ。桁上がり・2けた・割り算・分数で重くする。値は仮。"""
    sign, a, b, answer = step
    if max(a[1], b[1], answer[1]) > 1:
        return 6
    low, high = sorted((abs(a[0]), abs(b[0])))
    if sign in "*/" and low <= 1:
        return 0
    if sign in "+-":
        carries = low % 10 + high % 10 >= 10 if sign == "+" else high % 10 < low % 10
        return 1 + (high >= 10) + (low >= 10) + carries
    if sign == "*":
        return 2 + 2 * (high >= 10) + 4 * (low >= 10 and high >= 11)
    return 2 + 2 * (high > 24) + 2 * (high > 100)


def list_candidates(puzzle, info):
    steps = list_steps(info["way"][1])
    weights = [weigh_step(step) for step in steps] or [0]
    products = [step for step in steps if step[0] == "*"]
    return {
        "途中の最大の数（対数）": math.log(info["peak"]),
        "暗算の重さの合計": sum(weights),
        "最も重い暗算": max(weights),
        "2けたの掛け算の数": sum(
            max(a[0], b[0]) >= 10 and min(a[0], b[0]) > 1 for _, a, b, _ in products
        ),
        "24を越える掛け算の数": sum(answer[0] > 24 for *_, answer in products),
        "割り切れる割り算の数": sum(s == "/" and answer[1] == 1 for s, *_, answer in steps),
        "分数を通る": float(any(answer[1] > 1 for *_, answer in steps)),
        "要るかっこの組": info["pairs"],
        "使う数の最大": max(puzzle),
    }


def solve(rows, targets):
    """最小二乗の係数。"""
    size = len(rows[0])
    matrix = [
        [sum(r[i] * r[j] for r in rows) + (1e-6 if i == j else 0) for j in range(size)]
        + [sum(r[i] * t for r, t in zip(rows, targets))]
        for i in range(size)
    ]
    for i in range(size):
        pivot = max(range(i, size), key=lambda r: abs(matrix[r][i]))
        matrix[i], matrix[pivot] = matrix[pivot], matrix[i]
        for r in range(size):
            if r != i:
                ratio = matrix[r][i] / matrix[i][i]
                matrix[r] = [x - ratio * y for x, y in zip(matrix[r], matrix[i])]
    return [matrix[i][size] / matrix[i][i] for i in range(size)]


def cross_validate(columns, times, repeats=5, folds=10):
    """当てはめに使わなかった問題での決定係数。"""
    rng = random.Random(SEED)
    puzzles = list(times)
    error = total = 0
    for _ in range(repeats):
        rng.shuffle(puzzles)
        for fold in range(folds):
            held = puzzles[fold::folds]
            chosen = set(held)
            rest = [p for p in puzzles if p not in chosen]
            weights = solve([columns(p) for p in rest], [times[p] for p in rest])
            mean = statistics.mean(times[p] for p in rest)
            for p in held:
                error += (times[p] - sum(a * b for a, b in zip(weights, columns(p)))) ** 2
                total += (times[p] - mean) ** 2
    return round(1 - error / total, 3)


def read(path):
    human = D.human_times(path)
    infos = {p: D.analyse(p) for p in D.puzzles(13)}
    return human, {p: info for p, info in infos.items() if not info["light"]}


def cmd_weight(path):
    human, infos = read(path)
    classified = [p for p in infos if infos[p]["level"] > 0]
    times = {p: math.log(human[p][0]) for p in classified}
    extra = {p: list_candidates(p, infos[p]) for p in classified}

    def base(p):
        form = infos[p]["form"]
        return [1.0, *(float(form == s) for s in (2, 3, 4, 5)), math.log(1 + infos[p]["misses"])]

    print(f"分類済み {len(classified)}問。人の時間の対数を当てる決定係数（交差検証）")
    print("  レベルだけ", cross_validate(lambda p: [1.0, *(float(infos[p]["level"] == s) for s in (2, 3, 4, 5))], times))
    print("  形の段＋外す回数", cross_validate(base, times))
    seconds = [times[p] for p in classified]
    forms = [infos[p]["form"] for p in classified]
    for name in extra[classified[0]]:
        columns = lambda p, name=name: [*base(p), extra[p][name]]
        weight = solve([columns(p) for p in classified], seconds)[-1]
        values = [extra[p][name] for p in classified]
        within = [
            round(D.spearman([extra[p][name] for p in group], [times[p] for p in group]), 2)
            for s in range(1, 6)
            for group in [[p for p in classified if infos[p]["form"] == s]]
        ]
        print(
            f"  ＋{name} {cross_validate(columns, times)}  1増えると時間は ×{math.exp(weight):.2f}"
            f"  順位相関: 時間 {D.spearman(values, seconds):.2f} 形の段 {D.spearman(values, forms):.2f} 段の中 {within}"
        )
    names = ("暗算の重さの合計", "要るかっこの組", "分数を通る", "割り切れる割り算の数")
    print("  ＋上の4つ（重さ・かっこ・分数・割り算）", cross_validate(lambda p: [*base(p), *(extra[p][n] for n in names)], times))

    def median(group):
        return round(statistics.median(human[p][0] for p in group), 1) if group else None

    for level in range(1, 6):
        group = [p for p in classified if infos[p]["level"] == level]
        middle = statistics.median(extra[p]["暗算の重さの合計"] for p in group)
        print(
            f"L{level} 暗算の軽い側 / 重い側の時間",
            median([p for p in group if extra[p]["暗算の重さの合計"] <= middle]),
            median([p for p in group if extra[p]["暗算の重さの合計"] > middle]),
            "かっこの組（0 / 1 / 2）の件数と時間",
            [(len(x), median(x)) for n in range(3) for x in [[p for p in group if infos[p]["pairs"] == n]]],
        )


def cmd_grid(path):
    human, infos = read(path)
    bands = ((0, 3), (3, 6), (6, 9), (9, 13), (13, 99))
    print("件数・人の時間の中央・解けた率の中央。外す回数の帯", bands)
    for form in range(1, 6):
        cells = [
            [p for p in infos if infos[p]["form"] == form and low <= infos[p]["misses"] < high]
            for low, high in bands
        ]
        print(
            f"  段{form}",
            [
                (len(c), round(statistics.median(human[p][0] for p in c), 1), round(statistics.median(human[p][1] for p in c)))
                if c
                else None
                for c in cells
            ],
        )
    edges = (0, 8, 12, 18, 27, 40, 60, 90, 999)
    print("人の時間ごとの件数", {f"{a}〜{b}": sum(a <= human[p][0] < b for p in infos) for a, b in zip(edges, edges[1:])})
    middle = [p for p in infos if 20 <= human[p][0] < 45]
    print("20〜45秒", len(middle), "段1〜5", [sum(infos[p]["form"] == s for p in middle) for s in range(1, 6)])


def by_boundary(narrow, detour):
    def rule(form, misses):
        if form == 1:
            return easy_only(form, misses)
        return 5 if form == 5 else form + D.is_narrow(form, misses, narrow, detour)

    return rule


def easy_only(form, misses):
    return 1 if misses < D.NARROW else 0


CUTS = {
    "段2 6回・段3と4 6回": by_boundary(6, 6),
    "段2 6回・段3と4 8回": by_boundary(6, 8),
    "段2 6回・段3と4 9回（採用）": by_boundary(6, 9),
    "段2 6回・段3と4 10回": by_boundary(6, 10),
    "段2は全部L2・段3と4 9回": lambda f, m: easy_only(f, m) if f == 1 else 2 if f == 2 else by_boundary(6, 9)(f, m),
    "形の段のまま": lambda f, m: easy_only(f, m) if f == 1 else f,
    "形が主（段2だけ入口で分ける）": lambda f, m: easy_only(f, m) if f == 1 else 2 + (m >= 6) if f == 2 else f,
    "なだらかさだけで選ぶ": lambda f, m: easy_only(f, m)
    if f == 1
    else {2: 2, 3: 2 if m < 6 else 3, 4: 4 if m < 8 else 5, 5: 4 if m < 10 else 5}[f],
}


def cut(infos, human, rule):
    levels = {n: [] for n in range(1, 6)}
    for p, info in infos.items():
        level = rule(info["form"], info["misses"])
        if level > 0:
            levels[level].append(p)
    times = [[human[p][0] for p in group] for group in levels.values()]
    middles = [statistics.median(t) for t in times]
    return {
        "件数": [len(t) for t in times],
        "中央": [round(m, 1) for m in middles],
        "倍率": [round(b / a, 2) for a, b in zip(middles, middles[1:])],
        "分かれ方": [round(D.beats(a, b), 2) for a, b in zip(times, times[1:])],
        "10-90%": [tuple(round(sorted(t)[min(len(t) - 1, int(q * len(t)))]) for q in (0.1, 0.9)) for t in times],
        "解けた率": [round(statistics.median(human[p][1] for p in group)) for group in levels.values()],
    }


def cmd_boundary(path):
    human, infos = read(path)
    for name, rule in CUTS.items():
        print(name, cut(infos, human, rule))


def cmd_split(path):
    """境の組は、隣のレベルとの最大の倍率が小さく、最小の分かれ方が大きいものを選ぶ。"""
    human, infos = read(path)
    rng = random.Random(SEED)
    pairs = [(a, b) for a in (5, 6, 7, 8) for b in (6, 7, 8, 9, 10)]

    def judge(puzzles, pair):
        result = cut({p: infos[p] for p in puzzles}, human, by_boundary(*pair))
        return max(result["倍率"]), min(result["分かれ方"])

    picked, held = {}, {"選んだ境": [], (6, 6): [], (6, 9): []}
    puzzles = list(infos)
    for _ in range(60):
        rng.shuffle(puzzles)
        half = len(puzzles) // 2
        best = min(pairs, key=lambda pair: (lambda r: r[0] - 2 * r[1])(judge(puzzles[:half], pair)))
        picked[best] = picked.get(best, 0) + 1
        held["選んだ境"].append(judge(puzzles[half:], best))
        for pair in ((6, 6), (6, 9)):
            held[pair].append(judge(puzzles[half:], pair))
    print("選ばれた回数（60回中）", dict(sorted(picked.items(), key=lambda item: -item[1])))
    for name, results in held.items():
        print(name, "残り半分での中央: 最大の倍率", round(statistics.median(r for r, _ in results), 2), "最小の分かれ方", round(statistics.median(b for _, b in results), 2))
    better = sum(new[0] < old[0] for new, old in zip(held[6, 9], held[6, 6]))
    print("6・9 のほうが、最大の倍率が小さい回", better, "/ 60")


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](sys.argv[2])
