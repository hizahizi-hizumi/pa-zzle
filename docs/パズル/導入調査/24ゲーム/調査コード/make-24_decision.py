"""24ゲーム（make-24）の導入判断の計測。標準ライブラリだけで動く。乱数は使わない（全数を数える）。

使い方: python3 make-24_decision.py [supply|difference|times|all]

supply      1〜N の4つの数の組（重複あり、並び順は区別しない）のうち24を作れる数。
            途中で分数・マイナスを通らないと作れない組の数も数える。
difference  近いパズルとの違い。並び順と括弧を固定し、記号だけを選ぶ形（数式穴埋め型）で
            24を作れる割合と、作り方の多さ（最後の計算の種類、でたらめに計算して当たる割合）。
times       既存ゲームの基準時間（score.ts の係数の写し × 同梱の問題集）のレベル別の分布。

1手 = 残っている数から2つを選び、a+b, a×b, a−b, b−a, a÷b, b÷a のどれかで1つにする（0では割らない）。
"""

import json
import statistics
import sys
import time
from fractions import Fraction
from functools import lru_cache
from itertools import combinations_with_replacement, permutations, product
from pathlib import Path

TARGET = Fraction(24)
GAMES = Path(__file__).resolve().parents[5] / "frontend/src/games"


def results(a, b):
    """2つの数からできる (記号, 左の数, 右の数, 値) をすべて返す。0では割らない。"""
    yield "+", a, b, a + b
    yield "*", a, b, a * b
    yield "-", a, b, a - b
    yield "-", b, a, b - a
    if b != 0:
        yield "/", a, b, a / b
    if a != 0:
        yield "/", b, a, b / a


def moves(state):
    """位置で区別した1手をすべて返す。"""
    for i in range(len(state)):
        for j in range(i + 1, len(state)):
            rest = [state[k] for k in range(len(state)) if k != i and k != j]
            for op, left, right, value in results(state[i], state[j]):
                yield op, left, right, value, tuple(sorted(rest + [value]))


@lru_cache(maxsize=None)
def solvable(state, integers_only, nonnegative_only):
    if len(state) == 1:
        return state[0] == TARGET
    for _, _, _, value, nxt in moves(state):
        if integers_only and value.denominator != 1:
            continue
        if nonnegative_only and value < 0:
            continue
        if solvable(nxt, integers_only, nonnegative_only):
            return True
    return False


@lru_cache(maxsize=None)
def count_sequences(state):
    """(24で終わる手順の数, 最後まで進む手順の数)。"""
    if len(state) == 1:
        return int(state[0] == TARGET), 1
    hit = total = 0
    for _, _, _, _, nxt in moves(state):
        h, t = count_sequences(nxt)
        hit += h
        total += t
    return hit, total


@lru_cache(maxsize=None)
def final_steps(state):
    """24になる最後の計算の集合。+ と × は左右を入れ替えても同じとみなす。"""
    found = set()
    if len(state) == 2:
        for op, left, right, value in results(*state):
            if value == TARGET:
                pair = tuple(sorted((left, right))) if op in "+*" else (left, right)
                found.add((op, pair))
        return frozenset(found)
    for _, _, _, _, nxt in moves(state):
        found |= final_steps(nxt)
    return frozenset(found)


def problem_sets(maximum):
    for combo in combinations_with_replacement(range(1, maximum + 1), 4):
        yield tuple(Fraction(n) for n in combo)


def supply():
    print("## supply")
    # 1〜20 を1回だけ解き、最大の数で各範囲へ振り分ける。
    rows = [(int(s[-1]), solvable(s, False, False), s) for s in problem_sets(20)]
    for maximum in (9, 10, 13, 15, 20):
        inside = [r for r in rows if r[0] <= maximum]
        ok = [s for _, solved, s in inside if solved]
        line = f"1〜{maximum}: 組 {len(inside)}、24を作れる {len(ok)} ({len(ok)/len(inside):.1%})"
        if maximum <= 13:
            fraction = sum(not solvable(s, True, False) for s in ok)
            negative = sum(not solvable(s, False, True) for s in ok)
            line += f"、分数が要る {fraction}、マイナスが要る {negative}"
        print(line)


def evaluate(numbers, ops, precedence):
    """括弧なしの式の値。precedence=False は左から順に計算する。割れなければ None。"""
    if precedence:
        terms, sign = [numbers[0]], []
        for op, n in zip(ops, numbers[1:]):
            if op == "*":
                terms[-1] *= n
            elif op == "/":
                terms[-1] /= n  # 1以上の数だけなので0では割らない
            else:
                sign.append(op)
                terms.append(n)
        value = terms[0]
        for op, n in zip(sign, terms[1:]):
            value = value + n if op == "+" else value - n
        return value
    value = numbers[0]
    for op, n in zip(ops, numbers[1:]):
        value = {"+": value + n, "-": value - n, "*": value * n, "/": value / n}[op]
    return value


def difference():
    print("## difference")
    for maximum in (9, 13):
        ok = [s for s in problem_sets(maximum) if solvable(s, False, False)]
        for label, precedence in (("左から順", False), ("掛け算・割り算を先", True)):
            shares = []
            for s in ok:
                orders = set(permutations(s))
                good = sum(
                    any(
                        evaluate(o, ops, precedence) == TARGET
                        for ops in product("+-*/", repeat=3)
                    )
                    for o in orders
                )
                shares.append(good / len(orders))
            print(
                f"1〜{maximum} 記号だけを選ぶ（{label}）: 1つの並びで解ける割合の平均 {statistics.mean(shares):.1%}、"
                f"どの並びでも解けない組 {sum(x == 0 for x in shares)}/{len(ok)}"
            )
        steps = [len(final_steps(s)) for s in ok]
        hits = []
        for s in ok:
            hit, total = count_sequences(s)
            hits.append(hit / total)
        q = statistics.quantiles(hits, n=4)
        print(
            f"1〜{maximum} 24になる最後の計算の種類: 中央値 {statistics.median(steps)}、最大 {max(steps)}、"
            f"1種類だけ {sum(x == 1 for x in steps)}/{len(ok)}"
        )
        print(
            f"1〜{maximum} でたらめに3手進めて24になる割合: 最小 {min(hits):.3%}、四分位 {q[0]:.2%} / {q[1]:.2%} / {q[2]:.2%}、最大 {max(hits):.1%}"
        )
    print(f"3手の手順の数の上限: {6 * 6 * 3 * 6 * 6}")


def load(game):
    path = GAMES / game / "problem/problem-pool.json"
    return json.loads(path.read_text(encoding="utf-8"))


def baseline_seconds():
    """各ゲームの score.ts の満点の時間（秒）。係数は 2026-12-23 の写し。"""
    tsume = {
        level: [
            8
            + 4 * ((int(e[0].split("-")[1]) + 1) // 2)
            + 2 * e[3]
            + 4 * min(e[4], 20)
            + 6 * min(e[5], 10)
            for e in entries
        ]
        for level, entries in load("tsume-shogi")["levels"].items()
    }
    slide = {
        level: [{3: 5, 4: 10, 5: 15}[e[1]] + 2 * e[3] for e in entries]
        for level, entries in load("slide-puzzle")["levels"].items()
    }
    water = {
        level: [5 + 1.5 * e[1] + 5 * e[4] for e in entries]
        for level, entries in load("water-sort")["levels"].items()
    }
    pool = load("fukumenzan")
    fukumenzan = {
        level: [
            20
            + len(set(e) - set("+=")) * (10 + 12 * 0.75)
            + sum(c not in "+=" for c in e)
            + 30 * pool["splitCounts"][level]
            for e in entries
        ]
        for level, entries in pool["levels"].items()
    }
    return {
        "詰将棋": tsume,
        "スライドパズル": slide,
        "ウォーターソート": water,
        "覆面算": fukumenzan,
    }


def times():
    print("## times（基準時間の秒: 最小 / 中央値 / 最大）")
    for name, levels in baseline_seconds().items():
        cells = [
            f"L{level} {min(v):g} / {statistics.median(v):g} / {max(v):g}"
            for level, v in sorted(levels.items())
        ]
        print(f"{name}: " + "、".join(cells))
    print("問題集の件数（5レベルの合計）:")
    for path in sorted(GAMES.glob("*/problem/problem-pool.json")):
        levels = json.loads(path.read_text(encoding="utf-8"))["levels"]
        counts = [len(levels[k]) for k in sorted(levels)]
        print(f"  {path.parts[-3]}: {sum(counts)} {counts}")
    taps = 3 * 3
    print(f"24ゲームの最少の操作: {taps} 回。覆面算の1回0.75秒を当てると {taps * 0.75:g} 秒")


def main():
    command = sys.argv[1] if len(sys.argv) > 1 else "all"
    steps = {"supply": supply, "difference": difference, "times": times}
    if command != "all" and command not in steps:
        sys.exit(__doc__)
    for name, run in steps.items():
        if command in (name, "all"):
            started = time.time()
            run()
            print(f"({name}: {time.time() - started:.1f}秒)\n")


if __name__ == "__main__":
    main()
