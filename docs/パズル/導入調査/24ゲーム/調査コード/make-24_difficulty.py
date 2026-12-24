"""24ゲーム（make-24）の難易度の計測。標準ライブラリだけで動く。乱数は seed 固定。

使い方: python3 make-24_difficulty.py <サブコマンド> [引数]

selfcheck            作り方の数え上げを、状態の全探索と突き合わせる
levels [CSV]         採った案のレベルごとの分布（検査 A1・B・C・E）
plans [CSV]          つまみの案の比べ（同じ件数に切って並べる）
range [CSV]          使う数の大きさの比べ
naive                素朴な解き方（検査 D1・D3）
sensitivity          数え方を変えたときにレベルが変わる割合（検査 A3）
load [CSV]           暗算の重さとの重なり（検査 A5）
detour               24を越えずに済む問題の割合（レベルごと）
narrow [CSV]         入口の境（段2 と、段3・4）の比べと、入口の広い・狭いの差
element              記号を1つ封じる変種の供給と形
samples [CSV]        代表・境界・異常な問題
expected             移植の期待値を make-24_difficulty.expected.json に書く

CSV は人が解いた時間の表（任意）。Tree of Thoughts の公開リポジトリ
princeton-nlp/tree-of-thought-llm の src/tot/data/24/24.csv（元は 4nums.com の集計）。
リポジトリには置かない。レベルの判定には使わず、答え合わせにだけ使う。
"""

import csv
import json
import math
import random
import statistics
import sys
from functools import lru_cache
from itertools import combinations, combinations_with_replacement
from math import gcd
from pathlib import Path

SEED = 20261223
MAX_NUMBER = 13
ZERO, ONE, TARGET = (0, 1), (1, 1), (24, 1)


# ---- 分数。値は (分子, 分母) で、分母は正 ----
def norm(n, d):
    if d < 0:
        n, d = -n, -d
    g = gcd(n, d) or 1
    return n // g, d // g


def neg(v):
    return -v[0], v[1]


def add(a, b):
    return norm(a[0] * b[1] + b[0] * a[1], a[1] * b[1])


def mul(a, b):
    return norm(a[0] * b[0], a[1] * b[1])


def div(a, b):
    return norm(a[0] * b[1], a[1] * b[0])


# ---- 盤面の全探索（作り方の数え上げとは別の手順） ----
def choices(a, b):
    """2つの数から選べる計算の値。ボタンの押し方ごとに1つ（同じ値もそのまま返す）。"""
    found = [add(a, b), mul(a, b), add(a, neg(b)), add(b, neg(a))]
    if b[0]:
        found.append(div(a, b))
    if a[0]:
        found.append(div(b, a))
    return found


def after(state, i, j, value):
    rest = tuple(state[k] for k in range(len(state)) if k != i and k != j)
    return tuple(sorted(rest + (value,)))


@lru_cache(maxsize=None)
def next_states(state):
    """1手で行ける盤面。残る数の組が同じ手は1つにまとめる。"""
    return tuple(
        sorted(
            {
                after(state, i, j, value)
                for i, j in combinations(range(len(state)), 2)
                for value in choices(state[i], state[j])
            }
        )
    )


@lru_cache(maxsize=None)
def solvable(state):
    if len(state) == 1:
        return state[0] == TARGET
    return any(solvable(following) for following in next_states(state))


@lru_cache(maxsize=None)
def solvable_small(state):
    """途中を 0〜24 の整数だけで進めても24になるか。"""
    if len(state) == 1:
        return state[0] == TARGET
    return any(
        solvable_small(s)
        for s in next_states(state)
        if all(v[1] == 1 and 0 <= v[0] <= 24 for v in s)
    )


@lru_cache(maxsize=None)
def hit_chance(state):
    """選べる手（ボタンの押し方）をでたらめに選び続けて24になる確率。"""
    if len(state) == 1:
        return float(state[0] == TARGET)
    odds = [
        hit_chance(after(state, i, j, value))
        for i, j in combinations(range(len(state)), 2)
        for value in choices(state[i], state[j])
    ]
    return sum(odds) / len(odds)


def cards(puzzle):
    return tuple((n, 1) for n in puzzle)


# ---- 作り方の標準形 ----
# 節: ('n', 値) / ('+', 足す節, 引く節, 値) / ('*', 掛ける節, 割る節, 値)。値は 0 以上に揃える。
# 作り方: (符号, 節, 何もしない部分)。1 を掛ける・割る、0 を足す・引く部分は、式のどこにあっても
# 同じ考えなので外へ出す。掛け算どうし・足し算どうしは平らにして、順番と括弧の違いを消す。
def val(node):
    return node[-1]


def make_sum(pairs):
    plus, minus, idle = [], [], []
    for sign, node in pairs:
        same, other = (plus, minus) if sign > 0 else (minus, plus)
        if node[0] == "+":
            same.extend(node[1])
            other.extend(node[2])
        else:
            same.append(node)
    for node in list(minus):
        if node in plus and len(plus) + len(minus) > 2:
            plus.remove(node)
            minus.remove(node)
            idle.append(("0", ("+", (node,), (node,), ZERO)))
    plus.sort()
    minus.sort()
    if len(plus) + len(minus) == 1:
        return (1 if plus else -1), (plus + minus)[0], tuple(idle)
    total = ZERO
    for node in plus:
        total = add(total, val(node))
    for node in minus:
        total = add(total, neg(val(node)))
    plus, minus = tuple(plus), tuple(minus)
    if total[0] < 0 or (total[0] == 0 and minus > plus):
        return -1, ("+", minus, plus, neg(total)), tuple(idle)
    return 1, ("+", plus, minus, total), tuple(idle)


def make_product(pairs):
    top, bottom = [], []
    for sign, node in pairs:
        same, other = (top, bottom) if sign > 0 else (bottom, top)
        if node[0] == "*":
            same.extend(node[1])
            other.extend(node[2])
        else:
            same.append(node)
    idle = [("1", node) for node in top + bottom if val(node) == ONE]
    kept_top = [node for node in top if val(node) != ONE]
    kept_bottom = [node for node in bottom if val(node) != ONE]
    for node in list(kept_bottom):
        if node in kept_top and len(kept_top) > 1:
            kept_top.remove(node)
            kept_bottom.remove(node)
            idle.append(("1", ("*", (node,), (node,), ONE)))
    if kept_top:
        top, bottom = kept_top, kept_bottom
    else:
        idle = []
    top.sort()
    bottom.sort()
    if len(top) == 1 and not bottom:
        return top[0], tuple(idle)
    total = ONE
    for node in top:
        total = mul(total, val(node))
    for node in bottom:
        total = div(total, val(node))
    return ("*", tuple(top), tuple(bottom), total), tuple(idle)


def combine(op, left, right):
    """left op right の標準形。0 で割るときは None。"""
    s1, a, idle1 = left
    s2, b, idle2 = right
    idle = idle1 + idle2
    if op in "+-":
        if op == "-":
            s2 = -s2
        if val(a) == ZERO:
            return s2, b, tuple(sorted(idle + (("0", a),)))
        if val(b) == ZERO:
            return s1, a, tuple(sorted(idle + (("0", b),)))
        sign, node, more = make_sum([(s1, a), (s2, b)])
        return sign, node, tuple(sorted(idle + more))
    if op == "/" and val(b) == ZERO:
        return None
    if val(b) == ONE:
        return s1 * s2, a, tuple(sorted(idle + (("1", b),)))
    if op == "*" and val(a) == ONE:
        return s1 * s2, b, tuple(sorted(idle + (("1", a),)))
    node, more = make_product([(1, a), (1 if op == "*" else -1, b)])
    return s1 * s2, node, tuple(sorted(idle + more))


def value(way):
    return val(way[1]) if way[0] > 0 else neg(val(way[1]))


def tree(op, left, right):
    """数え方の変種: a+b と b+a だけを同じとみなす式の木。"""
    x, y = value_of_tree(left), value_of_tree(right)
    if op in "+*" and (y, right) < (x, left):
        left, right = right, left
        x, y = y, x
    if op == "/" and not y[0]:
        return None
    result = {"+": add, "*": mul, "-": lambda p, q: add(p, neg(q)), "/": div}[op](x, y)
    return op, left, right, result


def value_of_tree(node):
    return node[-1]


def build(numbers, leaf, join, read):
    """24になる作り方を、部分集合ごとの作り方から組み立てて全部返す。"""
    table = {1 << i: {leaf((n, 1))} for i, n in enumerate(numbers)}
    shared = {}
    for mask in range(1, 15):
        if mask in table:
            continue
        key = tuple(numbers[i] for i in range(4) if mask >> i & 1)
        if key not in shared:
            found = set()
            part = (mask - 1) & mask
            while part:
                other = mask ^ part
                if part > other:
                    for f in table[part]:
                        for g in table[other]:
                            for op, x, y in (
                                ("+", f, g), ("-", f, g), ("-", g, f),
                                ("*", f, g), ("/", f, g), ("/", g, f),
                            ):
                                made = join(op, x, y)
                                if made:
                                    found.add(made)
                part = (part - 1) & mask
            shared[key] = found
        table[mask] = shared[key]
    answers = set()
    for part in range(1, 15):
        other = 15 ^ part
        if part < other:
            continue
        by_value = {}
        for g in table[other]:
            by_value.setdefault(read(g), []).append(g)
        for f in table[part]:
            v = read(f)
            needs = [("+", add(TARGET, neg(v)), 0), ("-", add(v, neg(TARGET)), 0), ("-", add(v, TARGET), 1)]
            if v[0]:
                needs += [("*", div(TARGET, v), 0), ("/", div(v, TARGET), 0), ("/", mul(v, TARGET), 1)]
            for op, need, swapped in needs:
                for g in by_value.get(need, ()):
                    made = join(op, g, f) if swapped else join(op, f, g)
                    if made and read(made) == TARGET:
                        answers.add(made)
    return answers


@lru_cache(maxsize=None)
def ways(puzzle):
    return tuple(sorted(build(puzzle, lambda v: (1, ("n", v), ()), combine, value)))


def show(node, parent=""):
    if node[0] == "n":
        return str(node[1][0])
    if node[0] == "+":
        text = "+".join(show(x, "+") for x in node[1]) + "".join("-" + show(x, "-") for x in node[2])
        return f"({text})" if parent else text
    text = "×".join(show(x, "*") for x in node[1]) + "".join("÷" + show(x, "/") for x in node[2])
    return f"({text})" if parent == "/" else text


def show_way(way):
    return show(way[1]) + "".join(
        f"（{'×' if kind == '1' else '＋'}{show(node, '*')}）" for kind, node in way[2]
    )


# ---- 形の段 ----
def children(node):
    return () if node[0] == "n" else node[1] + node[2]


def walk(node):
    yield node
    for child in children(node):
        yield from walk(child)


def card_division(node):
    """手元の数どうしの割り算（6÷3 など）。"""
    return node[0] == "*" and len(node[1]) == len(node[2]) == 1 and node[1][0][0] == node[2][0][0] == "n"


def real_product(node):
    return node[0] == "*" and not card_division(node)


def common_factor(way):
    """足し引きする項がみな同じ数を持ち、(5−3)×12 のようにくくって見つけられるか。"""
    for node in walk(way[1]):
        if node[0] != "+" or not any(real_product(x) for x in children(node)):
            continue
        held = [
            {x} if x[0] == "n" else {y for y in x[1] if y[0] == "n"} if real_product(x) and not x[2] else set()
            for x in children(node)
        ]
        if set.intersection(*held):
            return True
    return False


@lru_cache(maxsize=None)
def path(node):
    """2つずつ計算する順をすべて試し、(分数を通るか, 途中の最大) が最小のもの。"""
    if node[0] == "n":
        return 0, node[1][0]
    below = [path(child) for child in children(node)]
    items = [(val(x), 1) for x in node[1]] + [(val(x), -1) for x in node[2]]
    best = [(2, 0)]

    def go(left, fraction, largest):
        if (fraction, largest) >= best[0]:
            return
        if len(left) == 1:
            if left[0][1] > 0 or node[0] == "+":
                best[0] = (fraction, largest)
            return
        for i, j in combinations(range(len(left)), 2):
            rest = [left[k] for k in range(len(left)) if k != i and k != j]
            for v, side in merge(node[0], left[i], left[j]):
                go(rest + [(v, side)], max(fraction, int(v[1] > 1)), max(largest, abs(v[0])))

    go(items, max(b[0] for b in below), max(b[1] for b in below))
    return best[0]


def merge(kind, first, second):
    (a, s), (b, t) = first, second
    if kind == "+":
        v = add(a, b) if s == t else add(a, neg(b))
        return [(neg(v), t)] if s != t and v[0] < 0 else [(v, s)]
    if s == t:
        return [(mul(a, b), s)]
    if s < 0:
        a, b = b, a
    return [(div(a, b), 1), (div(b, a), -1)]


def cancels_small(node, cap):
    """割り算を含む形を、途中が cap までの整数だけの順で計算できるか（(10−1)÷3×8 など）。"""
    items = [(val(x), 1) for x in node[1]] + [(val(x), -1) for x in node[2]]
    if any(v[1] > 1 or v[0] > cap for v, _ in items):
        return False

    def go(left):
        if len(left) == 1:
            return left[0][1] > 0
        for i, j in combinations(range(len(left)), 2):
            rest = [left[k] for k in range(len(left)) if k != i and k != j]
            for v, side in merge("*", left[i], left[j]):
                if v[1] == 1 and (v[0] <= cap or not rest) and go(rest + [(v, side)]):
                    return True
        return False

    return go(items)


BASE = {
    "over": 25,        # 掛けた数がこれを越え、引いて戻すなら「行き過ぎ」
    "cap": 12,         # 割って戻すとき、途中がこの数までなら軽い回り道
    "difference": True,  # 引き算でつくった数に掛けるなら軽い回り道
    "idle": True,      # 何もしない札があれば1段下げる
    "quotient": True,  # 6÷3 のように2以上になる割り算を1手間と数える
    "adding": True,    # 足すだけの入れ子を軽い回り道とみなす
    "common": True,    # 共通の数でくくれる形（5×12−3×12、(8−5)×12−12）を1段下げる
    "tail": True,      # 割って戻した後に足し引きが残るなら大きい回り道
}


def small_sum(node):
    return node[0] == "+" and not any(real_product(x) for x in children(node))


def form(way, rule=BASE):
    """作り方1つの形の段（1〜5）。"""
    node = way[1]
    if node[0] == "n":
        return 1
    if path(node)[0]:
        return 5
    parts = list(walk(node))
    products = [x for x in parts if real_product(x)]
    operands = [y for x in parts if x[0] == "*" for y in children(x)]
    stage = 1
    if any(real_product(z) for x in products for y in children(x) for z in walk(y)):
        only_adding = not any(x[0] in "+*" and x[2] for x in parts)
        if not (rule["adding"] and only_adding):
            return 5
        stage = 3
    makes_difference = rule["difference"] and any(small_sum(x) and x[2] for x in operands)
    for x in parts:
        if x[0] == "+":
            if x[2] and sum(val(y)[0] / val(y)[1] for y in x[1] if real_product(y)) > rule["over"]:
                stage = max(stage, 3 if makes_difference else 4)
            if rule["tail"] and any(real_product(y) and y[2] for y in children(x)):
                stage = max(stage, 4)
        elif real_product(x) and x[2]:
            stage = max(stage, 3 if cancels_small(x, rule["cap"]) else 4)
    if stage == 1:
        made = [x for x in children(node) if x[0] != "n"]
        if rule["quotient"] and any(card_division(x) and val(x) != ONE for x in parts):
            stage = 2
        elif node[0] == "+" and products:
            stage = 2
        elif node[0] == "*" and made and len(children(node)) - 1 + len(made) > 2:
            stage = 2
    easier = (way[2] and rule["idle"]) or (rule["common"] and common_factor(way))
    return max(1, stage - 1) if easier else stage


# ---- 入口の広さ ----
def entrance(puzzle, mode="state"):
    """最初の計算のうち、まだ24にできる手の割合。(できる手, 選べる手)"""
    state = cards(puzzle)
    if mode == "state":
        moves = next_states(state)
    elif mode == "button":  # 札の位置と押す順を全部別に数える
        moves = [
            after(state, i, j, v)
            for i, j in combinations(range(4), 2)
            for v in choices(state[i], state[j])
        ]
    else:  # 同じ数の札は区別せず、計算の書き方だけ別に数える
        moves = [
            after(state, i, j, v)
            for i, j in {(state[i], state[j]): (i, j) for i, j in combinations(range(4), 2)}.values()
            for v in choices(state[i], state[j])
        ]
    return sum(solvable(s) for s in moves), len(moves)


# 最初の計算を重ならない順に思い浮かべるとき、当たるまでに平均でこの回数以上外すなら「狭い」。
NARROW = 6  # 形の段1・2
NARROW_DETOUR = 9  # 形の段3〜5


def misses(good, total):
    """最初の計算をでたらめな順で1つずつ思い浮かべるとき、24に届くものに当たるまでに外す回数の平均。"""
    return (total - good) / (good + 1)


def is_narrow(stage, missed, narrow=NARROW, detour=NARROW_DETOUR):
    return missed >= (narrow if stage <= 2 else detour)


def parenthesis_pairs(way):
    """作り方を式に書くときに要るかっこの組の数。掛ける・割る相手が足し引きの式のときに要る。"""
    inside = sum(
        child[0] == "+"
        for root in (way[1], *(node for _, node in way[2]))
        for part in walk(root)
        if part[0] == "*"
        for child in children(part)
    )
    return inside + sum(kind == "1" and node[0] == "+" for kind, node in way[2])


def cancels_out(puzzle):
    """2枚だけで24になり、残りの2枚は打ち消すだけの作り方があるか（4×6 と 1・1 など）。"""
    return any(
        way[2] and (way[1][0] == "n" or (len(children(way[1])) == 2 and all(x[0] == "n" for x in children(way[1]))))
        for way in ways(puzzle)
    )


def adds_up(puzzle):
    """4つを全部足すだけで24になるか（2・5・7・10 など）。組み合わせを思いつく所が無い。"""
    return sum(puzzle) == 24


def too_light(puzzle):
    return adds_up(puzzle) or cancels_out(puzzle)


def level_of(stage, good, total, light, narrow=NARROW, detour=NARROW_DETOUR):
    """1〜5。0 は組み合わせ外（形の段1で入口だけ狭い）、-1 は軽すぎる問題。"""
    if light:
        return -1
    tight = is_narrow(stage, misses(good, total), narrow, detour)
    if stage == 5:
        return 5
    if stage == 1:
        return 0 if tight else 1
    return stage + tight


@lru_cache(maxsize=None)
def analyse(puzzle):
    found = ways(puzzle)
    if not found:
        return None
    ranked = sorted((form(w), path(w[1]), w) for w in found)
    stage, lightest, way = ranked[0]
    # 同じ段・同じ途中の数で並ぶ作り方は、どれも同じくらい気づきやすいので、書く長さは短いほうで見る。
    pairs = min(parenthesis_pairs(w) for s, p, w in ranked if (s, p) == (stage, lightest))
    good, total = entrance(puzzle)
    light = too_light(puzzle)
    return {
        "form": stage,
        "way": way,
        "ways": len(found),
        "good": good,
        "total": total,
        "misses": misses(good, total),
        "light": light,
        "peak": path(way[1])[1],
        "pairs": pairs,
        "level": level_of(stage, good, total, light),
    }


def puzzles(top):
    return [p for p in combinations_with_replacement(range(1, top + 1), 4) if solvable(cards(p))]


# ---- 統計 ----
def quantiles(values, points=(0.1, 0.5, 0.9)):
    ordered = sorted(values)
    if not ordered:
        return "—"
    return " / ".join(f"{ordered[min(len(ordered) - 1, int(q * len(ordered)))]:.3g}" for q in points)


def ranks(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    result = [0.0] * len(values)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and values[order[j + 1]] == values[order[i]]:
            j += 1
        for k in range(i, j + 1):
            result[order[k]] = (i + j) / 2
        i = j + 1
    return result


def spearman(xs, ys):
    if len(set(xs)) < 2 or len(set(ys)) < 2:
        return float("nan")
    return statistics.correlation(ranks(xs), ranks(ys))


def beats(lower, upper):
    """上のレベルから1問、下のレベルから1問引いたとき、上のほうが大きい割合（同じは半分）。"""
    return sum((u > l) + 0.5 * (u == l) for l in lower for u in upper) / (len(lower) * len(upper))


def human_times(path_text):
    with open(path_text, encoding="utf-8") as handle:
        return {
            tuple(sorted(map(int, row["Puzzles"].split()))): (
                float(row["AMT (s)"]),
                float(row["Solved rate"].strip("%")),
            )
            for row in csv.DictReader(handle)
        }


def solve_shape(way):
    """作り方で使う考え方の名前。"""
    node, parts = way[1], list(walk(way[1]))
    names = set()
    if path(node)[0]:
        names.add("分数を通る")
    if any(real_product(x) and x[2] for x in parts):
        names.add("割って戻す")
    if any(x[0] == "+" and x[2] and sum(val(y)[0] / val(y)[1] for y in x[1] if real_product(y)) > BASE["over"] for x in parts):
        names.add("行き過ぎて引く")
    if any(real_product(z) for x in parts if real_product(x) for y in children(x) for z in walk(y)):
        names.add("入れ子")
    if way[2]:
        names.add("何もしない札")
    if common_factor(way):
        names.add("くくれる")
    if not any(real_product(x) for x in parts):
        names.add("足し引きだけ")
    if node[0] == "*" and not names:
        names.add("3×8 の形")
    if node[0] == "+" and not names:
        names.add("掛けて足し引き")
    return names


def fingerprint(way):
    """作り方の見た目。5×5−9÷9 と 5×5−10÷10 のように、1や0をつくる数だけが違うものを同じにする。"""
    def text(node):
        if card_division(node) and val(node) == ONE:
            return "1"
        if node[0] == "n":
            return str(node[1][0])
        return node[0] + "(" + ",".join(sorted(map(text, node[1]))) + "|" + ",".join(sorted(map(text, node[2]))) + ")"

    return text(way[1]) + "".join(sorted(kind for kind, _ in way[2]))


# ---- サブコマンド ----
def cmd_selfcheck(_):
    bad = []
    fraction = 0
    count = 0
    for p in combinations_with_replacement(range(1, 16), 4):
        found = ways(p)
        if bool(found) != solvable(cards(p)):
            bad.append(p)
        if found and p[3] <= 13:
            count += 1
            fraction += min(path(w[1])[0] for w in found)
    print("1〜15 で全探索と食い違う組:", len(bad))
    print("1〜13 で24を作れる組:", count, "うち分数を通らないと作れない組:", fraction)
    for text in ("3388", "1346", "1555", "6666"):
        p = tuple(map(int, text))
        print(p, [show_way(w) for w in ways(p)], analyse(p)["form"], analyse(p)["level"])


def cmd_levels(args):
    human = human_times(args[0]) if args else {}
    every = puzzles(MAX_NUMBER)
    info = {p: analyse(p) for p in every}
    print("組", math.comb(MAX_NUMBER + 3, 4), "作れる", len(every), "軽すぎる", sum(i["level"] == -1 for i in info.values()), "組み合わせ外", sum(i["level"] == 0 for i in info.values()))
    print("形の段 × 入口:", {
        s: (sum(i["form"] == s and not i["light"] and not is_narrow(s, i["misses"]) for i in info.values()),
            sum(i["form"] == s and not i["light"] and is_narrow(s, i["misses"]) for i in info.values()))
        for s in range(1, 6)
    }, "（広い, 狭い）")
    print("軽すぎるの内訳: 打ち消すだけ", sum(cancels_out(p) for p in every), "全部足す", sum(adds_up(p) for p in every),
          "両方", sum(cancels_out(p) and adds_up(p) for p in every))
    previous = None
    for level in range(-1, 6):
        group = [p for p in every if info[p]["level"] == level]
        waste = [info[p]["misses"] for p in group]
        print(f"\nL{level} {len(group)}問 形の段", {s: sum(info[p]["form"] == s for p in group) for s in range(1, 6)})
        print("  最初の計算を外す回数の平均", quantiles(waste, (0.0, 0.1, 0.5, 0.9, 1.0)), "| できる最初の計算", quantiles([info[p]["good"] for p in group]),
              "| 選べる最初の計算", quantiles([info[p]["total"] for p in group]))
        print("  作り方の数", quantiles([info[p]["ways"] for p in group]), "| 途中の最大", quantiles([info[p]["peak"] for p in group]),
              "| 最大の数", quantiles([p[3] for p in group]), "| 1を含む", round(statistics.mean(1 in p for p in group), 2),
              "| 同じ数を含む", round(statistics.mean(len(set(p)) < 4 for p in group), 2))
        marks = [fingerprint(info[p]["way"]) for p in group]
        print("  最も気づきやすい作り方が、打ち消す数だけ違う問題と重なる", sum(marks.count(m) > 1 for m in marks))
        names = [solve_shape(info[p]["way"]) for p in group]
        kinds = sorted({n for s in names for n in s})
        print("  最も気づきやすい作り方の考え方", {k: round(statistics.mean(k in s for s in names), 2) for k in kinds})
        if human:
            times = [human[p][0] for p in group]
            print("  人の時間(秒)", quantiles(times, (0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0)), "| 解けた率(%)", quantiles([human[p][1] for p in group]))
            if previous and level > 1:
                print("  下のレベルより時間が長い割合", round(beats(previous, times), 2))
            if level == 5:
                print("  L4 の中央より短い問題", sum(t < statistics.median(previous) for t in times))
            previous = times
    if human:
        inside = [p for p in every if info[p]["level"] > 0]
        print("\n順位相関 レベルと人の時間", round(spearman([info[p]["level"] for p in inside], [human[p][0] for p in inside]), 3),
              "解けた率", round(spearman([info[p]["level"] for p in inside], [human[p][1] for p in inside]), 3))
    inside = [p for p in every if info[p]["level"] > 0]
    print("順位相関 形の段と入口", round(spearman([info[p]["form"] for p in inside], [info[p]["misses"] for p in inside]), 2),
          "レベルと最大の数", round(spearman([info[p]["level"] for p in inside], [p[3] for p in inside]), 2))


def features(p):
    info = analyse(p)
    state = cards(p)
    lures = sum(
        any(TARGET in choices(a, b) for a, b in combinations(s, 2)) and not solvable(s)
        for s in next_states(state)
    )
    return {
        "作り方の数": -info["ways"],
        "形だけ（意外な数を通る）": info["form"],
        "入口だけ": info["misses"],
        "途中の数の大きさ": info["peak"],
        "使う数の合計": sum(p),
        "行き止まりの誘い": lures,
        "分数・割り算が要る": min(
            2 * path(w[1])[0] + any(x[0] == "*" and x[2] for x in walk(w[1])) for w in ways(p)
        ),
    }


def cut(scores, sizes, order):
    """点の低い順に、決めた件数で5つに切る。同じ点は固定の乱順で並べる。"""
    ranked = sorted(scores, key=lambda p: (scores[p], order[p]))
    result, start = {}, 0
    for level, size in enumerate(sizes, 1):
        for p in ranked[start:start + size]:
            result[p] = level
        start += size
    return result


def cmd_plans(args):
    human = human_times(args[0]) if args else {}
    every = [p for p in puzzles(MAX_NUMBER) if analyse(p)["level"] > 0]
    rng = random.Random(SEED)
    order = {p: rng.random() for p in every}
    adopted = {p: analyse(p)["level"] for p in every}
    sizes = [sum(v == level for v in adopted.values()) for level in range(1, 6)]
    table = {p: features(p) for p in every}
    plans = {name: cut({p: table[p][name] for p in every}, sizes, order) for name in table[every[0]]}
    plans["形 × 入口（採った案）"] = adopted
    plans["形が主（2番手。形の段2だけ入口で分ける）"] = {
        p: {1: 1, 2: 2 + is_narrow(2, analyse(p)["misses"]), 3: 3, 4: 4, 5: 5}[analyse(p)["form"]] for p in every
    }
    plans["形の段のまま"] = {p: analyse(p)["form"] for p in every}
    sweeps = {p: statistics.median(sweep(p, random.Random(f"{SEED}{p}"))[0] for _ in range(15)) for p in every}
    print("件数をそろえた5段", sizes)
    for name, plan in plans.items():
        groups = [[p for p in every if plan[p] == level] for level in range(1, 6)]
        line = [name, [len(g) for g in groups], "片っ端の戻し(中央)", [round(statistics.median(sweeps[p] for p in g)) for g in groups],
                "途中の最大(中央)", [statistics.median(analyse(p)["peak"] for p in g) for g in groups],
                "3×8の形などで解ける割合", [round(statistics.mean(analyse(p)["form"] <= 2 for p in g), 2) for g in groups]]
        if human:
            times = [[human[p][0] for p in g] for g in groups]
            line += ["人の時間(中央)", [round(statistics.median(t), 1) for t in times],
                     "隣の分かれ方", [round(beats(a, b), 2) for a, b in zip(times, times[1:])],
                     "順位相関", round(spearman([plan[p] for p in every], [human[p][0] for p in every]), 3)]
            if name in table[every[0]]:
                line += ["切る前の順位相関", round(spearman([table[p][name] for p in every], [human[p][0] for p in every]), 3)]
        print(*line)
    if human:
        print("\n形の段をそろえた中での順位相関（人の時間）")
        for name in table[every[0]]:
            row = []
            for stage in range(1, 6):
                group = [p for p in every if analyse(p)["form"] == stage]
                row.append(round(spearman([table[p][name] for p in group], [human[p][0] for p in group]), 2))
            print(name, row)


def heavy(way):
    """暗算が重い計算（2けた×2けた、または100を越える数の割り算）を含むか。"""
    return any(
        x[0] == "*" and (sum(val(y)[0] >= 11 * val(y)[1] for y in x[1]) >= 2 or path(x)[1] > 100)
        for x in walk(way[1])
    )


def cmd_range(args):
    human = human_times(args[0]) if args else {}
    every = puzzles(20)
    info = {p: analyse(p) for p in every}
    for low, top in ((1, 9), (1, 10), (1, 12), (1, 13), (1, 15), (1, 20), (14, 20)):
        inside = [p for p in every if low <= p[3] <= top]
        used = [p for p in inside if info[p]["level"] > 0]
        groups = [[p for p in used if info[p]["level"] == level] for level in range(1, 6)]
        name = f"1〜{top}" if low == 1 else f"最大が {low}〜{top}"
        print(f"\n{name}: 作れる {len(inside)}、レベルごと", [len(g) for g in groups], "形の段5", sum(info[p]["form"] == 5 for p in inside))
        print("  選べる最初の計算(中央)", [statistics.median(info[p]["total"] for p in g) for g in groups],
              "最初の計算を外す回数(中央)", [round(statistics.median(info[p]["misses"] for p in g), 1) for g in groups])
        print("  重い暗算が要る割合", [round(statistics.mean(heavy(info[p]["way"]) for p in g), 2) for g in groups],
              "途中の最大(中央)", [statistics.median(info[p]["peak"] for p in g) for g in groups],
              "レベルと途中の最大の順位相関", round(spearman([info[p]["level"] for p in used], [info[p]["peak"] for p in used]), 2))
        rng = random.Random(SEED)
        sample = [rng.sample(g, min(60, len(g))) for g in groups]
        print("  片っ端の戻し(中央)", [round(statistics.median(sweep(p, rng)[0] for p in g for _ in range(9))) for g in sample])
        if human and top <= 13:
            print("  人の時間(中央)", [round(statistics.median(human[p][0] for p in g), 1) for g in groups])
    print("\nレベルごとの大きさの割り当て")
    for name, tops in (("全レベル 1〜13", (13,) * 5), ("重ねながら広げる 9/10/12/13/13", (9, 10, 12, 13, 13)), ("上の2つだけ 1〜20", (13, 13, 13, 20, 20))):
        groups = [[p for p in every if p[3] <= top and info[p]["level"] == level] for level, top in enumerate(tops, 1)]
        flat = [(level, p) for level, g in enumerate(groups, 1) for p in g]
        line = [name, [len(g) for g in groups], "最大の数(中央)", [statistics.median(p[3] for p in g) for g in groups],
                "レベルと最大の数の順位相関", round(spearman([l for l, _ in flat], [p[3] for _, p in flat]), 2),
                "重い暗算", [round(statistics.mean(heavy(info[p]["way"]) for p in g), 2) for g in groups]]
        if human and max(tops) <= 13:
            times = [[human[p][0] for p in g] for g in groups]
            line += ["人の時間(中央)", [round(statistics.median(t), 1) for t in times], "隣の分かれ方", [round(beats(a, b), 2) for a, b in zip(times, times[1:])]]
        print(" ", *line)
    if human:
        print("\n1〜13 の中で、最大の数の帯ごとの人の時間(中央・件数)")
        for low, top in ((1, 7), (8, 10), (11, 12), (13, 13)):
            print(f"  最大 {low}〜{top}", [
                (round(statistics.median(t), 1), len(t))
                for level in range(1, 6)
                for t in [[human[p][0] for p in every if p[3] <= 13 and low <= p[3] <= top and info[p]["level"] == level]]
                if t
            ])
        for level in range(1, 6):
            g = [p for p in every if p[3] <= 13 and info[p]["level"] == level]
            print(f"  L{level} 最大の数と人の時間の順位相関", round(spearman([p[3] for p in g], [human[p][0] for p in g]), 2))


FRIENDLY = {(n, 1) for n in (1, 2, 3, 4, 6, 8, 12, 24)}


def sweep(puzzle, rng, prefer=False):
    """片っ端から試す人。残り2つで24を見抜き、同じ盤面は二度試さない。(戻した手, 計算した手)"""
    seen = set()
    steps = undos = 0

    def visit(state):
        nonlocal steps, undos
        if len(state) == 2:
            if solvable(state):
                steps += 1
                return True
            return False
        order = list(next_states(state))
        rng.shuffle(order)
        if prefer:  # 24の約数が多く並ぶ手から試す（3×8 の形を探す）
            order.sort(key=lambda s: -sum(v in FRIENDLY for v in s))
        for following in order:
            if following in seen:
                continue
            seen.add(following)
            steps += 1
            if visit(following):
                return True
            undos += 1
        return False

    visit(cards(puzzle))
    return undos, steps


def cmd_naive(_):
    rng = random.Random(SEED)
    every = puzzles(MAX_NUMBER)
    for level in range(1, 6):
        group = [p for p in every if analyse(p)["level"] == level]
        group = rng.sample(group, min(90, len(group)))
        chance = [hit_chance(cards(p)) for p in group]
        print(f"\nL{level} {len(group)}問")
        print("  でたらめ: 1回で当たる割合(中央)", f"{statistics.median(chance):.4f}",
              "10回以内に解ける割合(平均)", round(statistics.mean(1 - (1 - c) ** 10 for c in chance), 3),
              "50回以内", round(statistics.mean(1 - (1 - c) ** 50 for c in chance), 3))
        for name, prefer in (("片っ端", False), ("24の約数を先に", True)):
            runs = [sweep(p, rng, prefer) for p in group for _ in range(40)]
            undos = [r[0] for r in runs]
            print(f"  {name}: 戻し", quantiles(undos), "一度も戻さない", round(statistics.mean(u == 0 for u in undos), 3),
                  "9手(3倍)以内", round(statistics.mean(r[1] <= 9 for r in runs), 3),
                  "30手(10倍)以内", round(statistics.mean(r[1] <= 30 for r in runs), 3),
                  "90手(30倍)以内", round(statistics.mean(r[1] <= 90 for r in runs), 3),
                  "手数÷3(中央)", round(statistics.median(r[1] for r in runs) / 3, 1),
                  "押す時間(秒・中央)", round(statistics.median(r[1] * 3 + r[0] for r in runs) * 0.75))
        print("  途中を 0〜24 の整数だけで進めても解ける割合", round(statistics.mean(solvable_small(cards(p)) for p in group), 2),
              "3×8 の形と足し引きだけで解ける割合", round(statistics.mean(analyse(p)["form"] <= 2 for p in group), 2))


def compare(base, other):
    base = {p: max(0, v) for p, v in base.items()}
    other = {p: max(0, v) for p, v in other.items()}
    both = [p for p in base if base[p] and other[p]]
    moved = sum(base[p] != other[p] for p in both)
    far = sum(abs(base[p] - other[p]) >= 2 for p in both)
    dropped = sum(bool(base[p]) and not other[p] for p in base)
    used = sum(bool(v) for v in base.values())
    top = [p for p in base if base[p] == 5]
    kept = sum(other[p] == 5 for p in top) / len(top)
    return f"変わる {moved / used:.1%}  2段以上 {far / used:.1%}  範囲外へ {dropped / used:.1%}  L5 のまま {kept:.0%}"


def cmd_sensitivity(_):
    every = puzzles(MAX_NUMBER)
    share = {p: entrance(p) for p in every}
    base = {p: analyse(p)["level"] for p in every}
    print("採った案（形 × 入口）")

    def mainly_form(stage, good, total, light, narrow=NARROW, detour=NARROW_DETOUR):
        """2番手の案（形が主）: 形の段2だけ入口で分け、段3・4・5 はそのまま L3・L4・L5。"""
        level = level_of(stage, good, total, light, narrow, detour)
        return level if level < 1 or stage <= 2 else stage

    def relevel(rule=BASE, mode=None, narrow=NARROW, detour=NARROW_DETOUR, pick=0, assign=level_of):
        result = {}
        for p in every:
            stages = sorted(form(w, rule) for w in ways(p))
            good, total = entrance(p, mode) if mode else share[p]
            result[p] = assign(stages[min(pick, len(stages) - 1)], good, total, analyse(p)["light"], narrow, detour)
        return result

    variants = {
        "行き過ぎの境 24（25 も行き過ぎ）": dict(BASE, over=24),
        "行き過ぎの境 27": dict(BASE, over=27),
        "割って戻すときの軽い範囲 10 まで": dict(BASE, cap=10),
        "割って戻すときの軽い範囲 16 まで": dict(BASE, cap=16),
        "引き算から始まる形も軽くしない": dict(BASE, difference=False),
        "何もしない札があっても下げない": dict(BASE, idle=False),
        "6÷3 を手間に数えない": dict(BASE, quotient=False),
        "足すだけの入れ子も重く見る": dict(BASE, adding=False),
        "割って戻した後の足し引きを見ない": dict(BASE, tail=False),
        "くくれる形も下げない": dict(BASE, common=False),
    }
    for name, rule in variants.items():
        print(" ", name, compare(base, relevel(rule)))
    print("  入口: 札の位置と押す順を全部別に数える", compare(base, relevel(mode="button")))
    print("  入口: 同じ数の札だけ区別しない", compare(base, relevel(mode="card")))
    for narrow in (4, 5, 7, 8):
        print(f"  段2 の入口の境 {narrow}回", compare(base, relevel(narrow=narrow)))
    for detour in (7, 8, 10, 11):
        print(f"  段3・4 の入口の境 {detour}回", compare(base, relevel(detour=detour)))
    tight = {p: level_of(analyse(p)["form"], share[p][0], share[p][1], analyse(p)["light"], *([0 if share[p][0] * 8 < share[p][1] else 10**6] * 2)) for p in every}
    print("  入口を、届く手の割合（8つに1つ未満）で測る", compare(base, tight))
    print("  2番目に気づきやすい作り方で測る", compare(base, relevel(pick=1)))

    rng = random.Random(SEED)
    used = [p for p in every if base[p] > 0]
    order = {p: rng.random() for p in used}
    sizes = [sum(base[p] == level for p in used) for level in range(1, 6)]

    def sequences(state):
        if len(state) == 1:
            return int(state[0] == TARGET)
        return sum(counted(after(state, i, j, v)) for i, j in combinations(range(len(state)), 2) for v in choices(state[i], state[j]))

    counted = lru_cache(maxsize=None)(sequences)
    tallies = {
        "標準形": {p: -len(ways(p)) for p in used},
        "押す手順をそのまま": {p: -counted(cards(p)) for p in used},
        "a+b と b+a だけ同じ": {p: -len(build(p, lambda v: ("n", v), tree, value_of_tree)) for p in used},
        "標準形で、何もしない札の使い方を区別しない": {p: -len({w[1] for w in ways(p)}) for p in used},
    }
    second = relevel(assign=mainly_form)
    print("2番手の案（形が主）", [sum(v == level for v in second.values()) for level in range(1, 6)])
    for name, rule in variants.items():
        print(" ", name, compare(second, relevel(rule, assign=mainly_form)))
    print("  入口: 札の位置と押す順を全部別に数える", compare(second, relevel(mode="button", assign=mainly_form)))
    print("  入口: 同じ数の札だけ区別しない", compare(second, relevel(mode="card", assign=mainly_form)))
    for narrow in (4, 5, 7, 8):
        print(f"  入口の境 {narrow}回", compare(second, relevel(narrow=narrow, assign=mainly_form)))
    print("形だけの案")
    only = {p: min(form(w) for w in ways(p)) for p in used}
    for name, rule in variants.items():
        print(" ", name, compare(only, {p: min(form(w, rule) for w in ways(p)) for p in used}))
    print("作り方の数だけの案（件数をそろえて切る。同じ数は固定の乱順）")
    plans = {name: cut(t, sizes, order) for name, t in tallies.items()}
    for name, plan in plans.items():
        if name != "標準形":
            print(" ", name, compare(plans["標準形"], plan))
    tied = sum(1 for p in used if tallies["標準形"][p] == -1)
    print("  作り方が1通りの問題", tied, "/", len(used))


def cmd_load(args):
    human = human_times(args[0]) if args else {}
    every = [p for p in puzzles(MAX_NUMBER) if analyse(p)["level"] > 0]
    info = {p: analyse(p) for p in every}
    print("レベルと途中の最大の順位相関", round(spearman([info[p]["level"] for p in every], [info[p]["peak"] for p in every]), 2))
    for level in range(1, 6):
        g = [p for p in every if info[p]["level"] == level]
        line = [f"L{level}", "重い暗算", round(statistics.mean(heavy(info[p]["way"]) for p in g), 2)]
        if human:
            line += ["人の時間との順位相関: 途中の最大", round(spearman([info[p]["peak"] for p in g], [human[p][0] for p in g]), 2)]
            a = [human[p][0] for p in g if heavy(info[p]["way"])]
            b = [human[p][0] for p in g if not heavy(info[p]["way"])]
            line += ["重い暗算あり/なしの中央", round(statistics.median(a), 1) if a else None, round(statistics.median(b), 1) if b else None]
        print(*line)
    print("途中の最大をそろえた層の中")
    for low, high in ((1, 13), (14, 24), (25, 36), (37, 60), (61, 200)):
        row = []
        for level in range(1, 6):
            g = [p for p in every if info[p]["level"] == level and low <= info[p]["peak"] <= high]
            row.append((len(g), round(statistics.median(human[p][0] for p in g), 1) if g and human else None))
        print(f"  {low}〜{high}", row)


def multiplied_past(way):
    """2つ以上を先に掛けた数が24を越え、それを引くか割るかで24に合わせる作り方か。"""
    names = solve_shape(way) & {"行き過ぎて引く", "割って戻す"}
    return bool(names) and any(
        real_product(x) and len(x[1]) >= 2 and math.prod(val(y)[0] / val(y)[1] for y in x[1]) > 24
        for x in walk(way[1])
    )


def cmd_detour(_):
    """24を越える: いちばん気づきやすい作り方を、途中の最大が最も小さい順で計算しても、24より大きい数ができる。"""
    every = puzzles(MAX_NUMBER)
    for level in range(1, 6):
        group = [p for p in every if analyse(p)["level"] == level]
        over = [p for p in group if analyse(p)["peak"] > 24]
        all_over = [p for p in group if all(path(w[1])[1] > 24 for w in ways(p))]
        print(f"L{level} {len(group)}問 いちばん気づきやすい作り方が24を越える {len(over)}（{len(over) / len(group):.0%}）",
              f"どの作り方でも越える {len(all_over)}（{len(all_over) / len(group):.0%}）")
        for name in ("行き過ぎて引く", "割って戻す"):
            part = [p for p in group if name in solve_shape(analyse(p)["way"])]
            if part:
                print(f"   {name} {len(part)}問 うち24を越える", sum(p in over for p in part))
        if level == 4:
            print("   掛け算（割り算を除いて掛けた数）が24を越え、そこから引くか割る", sum(multiplied_past(analyse(p)["way"]) for p in group))


def cmd_narrow(args):
    human = human_times(args[0]) if args else {}
    every = puzzles(MAX_NUMBER)
    info = {p: analyse(p) for p in every}
    base = {p: info[p]["level"] for p in every}
    for narrow, detour in ((6, 6), (6, 7), (6, 8), (6, 9), (6, 10), (6, 11), (5, 9), (7, 9), (8, 9)):
        plan = {p: level_of(i["form"], i["good"], i["total"], i["light"], narrow, detour) for p, i in info.items()}
        groups = [[p for p in every if plan[p] == level] for level in range(1, 6)]
        line = [f"段2 {narrow}回・段3と4 {detour}回", "件数", [len(g) for g in groups], "組み合わせ外", sum(v == 0 for v in plan.values())]
        if human:
            times = [[human[p][0] for p in g] for g in groups]
            used = [p for p in every if plan[p] > 0]
            line += ["人の時間(中央)", [round(statistics.median(t), 1) for t in times], "L5の10%点", quantiles(times[4], (0.1,)),
                     "隣の分かれ方", [round(beats(a, b), 2) for a, b in zip(times, times[1:])],
                     "順位相関", round(spearman([plan[p] for p in used], [human[p][0] for p in used]), 3)]
        print(*line, "| 採った案から", compare(base, plan))
    print("\n選べる最初の計算の数ごとの、狭いになる届く手の数の上限")
    for total in (22, 31, 36):
        print(f"  {total}通り", {narrow: max(g for g in range(1, total + 1) if misses(g, total) >= narrow) for narrow in (6, 9)})
    if human:
        print("\n形の段ごとの人の時間の中央（最初の計算を外す回数の帯ごと）")
        bands = ((0, 3), (3, 6), (6, 9), (9, 13), (13, 40))
        for stage in range(1, 6):
            rows = [(info[p]["misses"], human[p][0]) for p in every if info[p]["form"] == stage and not info[p]["light"]]
            cells = {f"{low}〜{high}": [t for m, t in rows if low <= m < high] for low, high in bands}
            halves = [[t for m, t in rows if is_narrow(stage, m) == tight] for tight in (False, True)]
            print(f"  段{stage}", {k: (round(statistics.median(v), 1), len(v)) for k, v in cells.items() if v},
                  "広い / 狭い", [round(statistics.median(h), 1) if h else None for h in halves])
        times = [human[p][0] for p in every]
        for name, part in (("全部足す（打ち消すだけ・入口が狭いものを除く）", [p for p in every if adds_up(p) and not cancels_out(p) and info[p]["misses"] < NARROW]), ("L1", [p for p in every if base[p] == 1])):
            print(name, len(part), "問 人の時間", quantiles([human[p][0] for p in part]))
        print("\n作れる組の全部での人の時間との順位相関: 形の段", round(spearman([info[p]["form"] for p in every], times), 2), "外す回数", round(spearman([info[p]["misses"] for p in every], times), 2),
              "届く手の割合", round(spearman([-info[p]["good"] / info[p]["total"] for p in every], times), 2))


def cmd_element(_):
    every = puzzles(MAX_NUMBER)

    def uses(way):
        found = set()
        for x in walk(way[1]):
            if x[0] == "+":
                found |= {"−"} if x[2] else {"+"}
            if x[0] == "*":
                found |= {"÷"} if x[2] else {"×"}
        for kind, node in way[2]:
            if node[0] == "*":
                found.add("÷")
            if node[0] == "+" and node[2]:
                found.add("−")
        return found

    for symbol in "+−×÷":
        left = {}
        for p in every:
            stages = [form(w) for w in ways(p) if symbol not in uses(w)]
            if stages:
                left[p] = min(stages)
        harder = sum(left[p] > analyse(p)["form"] for p in left)
        print(symbol, "を封じる: まだ作れる", len(left), "形の段", [sum(s == k for s in left.values()) for k in range(1, 6)],
              "元より段が上がる", harder, "元は段3以下で段5になる", sum(left[p] == 5 and analyse(p)["form"] <= 3 for p in left))


def cmd_samples(args):
    human = human_times(args[0]) if args else {}
    every = puzzles(MAX_NUMBER)

    def line(p, note=""):
        i = analyse(p)
        text = f"  {p} 段{i['form']} 入口 {i['good']}/{i['total']}（外す {i['misses']:.1f}回） 作り方 {i['ways']} 例 {show_way(i['way'])}"
        return text + (f" 人 {human[p][0]}秒 {human[p][1]}%" if human else "") + note

    for level in range(1, 6):
        g = [p for p in every if analyse(p)["level"] == level]
        middle = statistics.median(analyse(p)["misses"] for p in g)
        common = statistics.mode(analyse(p)["form"] for p in g)
        g_near = sorted((p for p in g if analyse(p)["form"] == common), key=lambda p: (abs(analyse(p)["misses"] - middle), p))
        print(f"L{level} 代表"), [print(line(p)) for p in g_near[:4]]
        naive = sorted(g, key=lambda p: (-hit_chance(cards(p)), p))
        print(f"L{level} でたらめで最も当たりやすい"), [print(line(p, f" でたらめ {hit_chance(cards(p)):.3f}")) for p in naive[:3]]
        if human:
            fast = sorted(g, key=lambda p: human[p][0])
            print(f"L{level} 人の時間が短い / 長い"), [print(line(p)) for p in fast[:4] + fast[-4:]]
    print("境界の対（形の段が同じで入口だけ違う。3つの数が同じ）")
    shown = 0
    for stage in (2, 3, 4):
        g = [p for p in every if analyse(p)["form"] == stage]
        for a, b in combinations(g, 2):
            if analyse(b)["level"] < analyse(a)["level"]:
                a, b = b, a
            if 0 < analyse(a)["level"] < analyse(b)["level"] and len(set(a) & set(b)) >= 3 and a[3] == b[3]:
                print(line(a)), print(line(b)), print()
                shown += 1
                if shown % 2 == 0:
                    break


def cmd_expected(_):
    every = puzzles(MAX_NUMBER)
    rows = []
    for p in every:
        i = analyse(p)
        rows.append([*p, i["form"], i["good"], i["total"], i["level"], i["pairs"]])
    output = {
        "version": 3,
        "maxNumber": MAX_NUMBER,
        "target": 24,
        "randomness": "なし（全数）",
        "formRule": BASE,
        "narrowEntranceMisses": {"form1-2": NARROW, "form3-5": NARROW_DETOUR},
        "tooLight": "4つを全部足すと24、または、2枚だけで24になり残りの2枚は打ち消すだけの作り方がある",
        "levelCounts": {str(k): sum(r[7] == k for r in rows) for k in range(-1, 6)},
        "formCounts": {str(k): sum(r[4] == k for r in rows) for k in range(1, 6)},
        "columns": ["a", "b", "c", "d", "form", "goodFirstMoves", "firstMoves", "level(0=組み合わせ外, -1=軽すぎる)", "parenthesisPairs"],
        "problems": rows,
    }
    head = json.dumps({k: v for k, v in output.items() if k != "problems"}, ensure_ascii=False, indent=1)
    body = ",\n".join("  " + json.dumps(r, separators=(",", ":")) for r in rows)
    text = head[:-2] + ',\n "problems": [\n' + body + "\n ]\n}\n"
    json.loads(text)
    target = Path(__file__).with_name("make-24_difficulty.expected.json")
    target.write_text(text, encoding="utf-8")
    print(target, output["levelCounts"], output["formCounts"])


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](sys.argv[2:])
