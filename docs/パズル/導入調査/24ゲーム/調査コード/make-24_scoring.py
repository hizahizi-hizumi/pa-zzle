"""24ゲームの採点の前提: 解き方の模型ごとに、戻した手の数・運のばらつき・押す時間を比べる。

実行: python3 -I make-24_scoring.py  (標準ライブラリだけ・seed 固定・標準出力に JSON)
問題の束は比較実験の条件であり、レベルの定義ではない。
"""

import json
import random
import statistics
import sys
import time
from fractions import Fraction
from functools import lru_cache
from itertools import combinations_with_replacement

SEED = 20261223
TARGET = Fraction(24)
PUZZLES_PER_GROUP = 40
RUNS = 60
STEP_LIMIT = 3000
PRESS_SECONDS = 0.75  # fukumenzan/score.ts の FUKUMENZAN_SPEED_PRESS_MS と同じ仮の値
PRESSES_PER_STEP = 3  # 数・記号・数


@lru_cache(maxsize=None)
def next_states(state):
    """1手で行ける盤面（同じ数の組になる手は1つにまとめる）。"""
    found = set()
    for i in range(len(state)):
        for j in range(i + 1, len(state)):
            a, b = state[i], state[j]
            rest = state[:i] + state[i + 1 : j] + state[j + 1 :]
            values = {a + b, a * b, a - b, b - a}
            if b:
                values.add(a / b)
            if a:
                values.add(b / a)
            for value in values:
                found.add(tuple(sorted(rest + (value,))))
    return tuple(sorted(found))


@lru_cache(maxsize=None)
def solvable(state):
    if len(state) == 1:
        return state[0] == TARGET
    return any(solvable(following) for following in next_states(state))


def reader(puzzle, rng):
    """先を読む人: 1手目だけ盤面で試し、残り3つで作れるかは頭で正しく読む。"""
    order = list(next_states(puzzle))
    rng.shuffle(order)
    undone = 0
    for following in order:
        if solvable(following):
            return undone, undone + 3, undone
        undone += 1
    raise ValueError(puzzle)


def sweeper(puzzle, rng):
    """片っ端から試す人: 残り2つになったときだけ24を見抜く。同じ盤面は二度試さない。"""
    steps = 0
    undos = 0
    seen = set()

    def visit(state):
        nonlocal steps, undos
        if len(state) == 2:
            if solvable(state):
                steps += 1
                return True
            return False
        order = list(next_states(state))
        rng.shuffle(order)
        for following in order:
            if following in seen:
                continue
            seen.add(following)
            steps += 1
            if visit(following):
                return True
            undos += 1
        return False

    assert visit(puzzle)
    return steps - 3, steps, undos


def poker(puzzle, rng):
    """でたらめに押す人: 覚えずに押し、24でなければ盤面を戻す（1回の操作）。"""
    steps = 0
    undos = 0
    while steps < STEP_LIMIT:
        state = puzzle
        while len(state) > 1:
            state = rng.choice(next_states(state))
            steps += 1
        if state[0] == TARGET:
            return steps - 3, steps, undos
        undos += 1
    return steps, steps, undos


def quantiles(values):
    ordered = sorted(values)
    pick = lambda q: ordered[min(len(ordered) - 1, int(q * len(ordered)))]
    return [round(pick(q), 2) for q in (0.1, 0.5, 0.9)]


def measure(puzzles, rng):
    report = {}
    samples = {}
    for name, solver in (("reader", reader), ("sweeper", sweeper), ("poker", poker)):
        undone, seconds, within, zero = [], [], [], 0
        by_puzzle = []
        for puzzle in puzzles:
            runs = [solver(puzzle, rng) for _ in range(RUNS)]
            counts = [run[0] for run in runs]
            by_puzzle.append(counts)
            undone += counts
            zero += sum(count == 0 for count in counts)
            seconds += [
                (steps * PRESSES_PER_STEP + undos) * PRESS_SECONDS
                for _, steps, undos in runs
            ]
            within.append(quantiles(counts))
        samples[name] = by_puzzle
        report[name] = {
            "undone_p10_50_90": quantiles(undone),
            "zero_undone_share": round(zero / len(undone), 3),
            "same_puzzle_p10_median": statistics.median(q[0] for q in within),
            "same_puzzle_p90_median": statistics.median(q[2] for q in within),
            "press_seconds_p10_50_90": quantiles(seconds),
        }
    wins = total = 0
    for a_counts, b_counts in zip(samples["reader"], samples["sweeper"]):
        for a, b in zip(a_counts, b_counts):
            total += 1
            wins += b <= a
    report["sweeper_not_worse_than_reader_share"] = round(wins / total, 3)
    return report


def insight_spread(rng):
    """ひらめき1回あたりの時間を平均1の指数分布とみなし、n 回分の合計のばらつきを見る。"""
    result = {}
    for count in (1, 2, 3, 5, 9):
        totals = [
            sum(rng.expovariate(1) for _ in range(count)) / count for _ in range(20000)
        ]
        low, _, high = quantiles(totals)
        result[count] = {
            "p10_50_90_over_mean": quantiles(totals),
            "p90_over_p10": round(high / low, 1),
        }
    return result


def main():
    started = time.time()
    rng = random.Random(SEED)
    output = {"seed": SEED, "puzzles_per_group": PUZZLES_PER_GROUP, "runs": RUNS}
    for top in (9, 13):
        puzzles = [
            tuple(map(Fraction, numbers))
            for numbers in combinations_with_replacement(range(1, top + 1), 4)
        ]
        solved = [puzzle for puzzle in puzzles if solvable(puzzle)]
        groups = {"1": [], "2-3": [], "4+": []}
        shares = []
        for puzzle in solved:
            following = next_states(puzzle)
            good = sum(map(solvable, following))
            shares.append(good / len(following))
            groups["1" if good == 1 else "2-3" if good <= 3 else "4+"].append(puzzle)
        output[f"1-{top}"] = {
            "all": len(puzzles),
            "solvable": len(solved),
            "good_first_move_share_p10_50_90": quantiles(shares),
            "first_moves_p10_50_90": quantiles([len(next_states(p)) for p in solved]),
            "groups_by_good_first_moves": {
                name: {
                    "count": len(group),
                    **measure(rng.sample(group, min(PUZZLES_PER_GROUP, len(group))), rng),
                }
                for name, group in groups.items()
            },
        }
        print(top, round(time.time() - started, 1), file=sys.stderr)
    output["insight_spread"] = insight_spread(rng)
    output["recall_press_seconds"] = 3 * PRESSES_PER_STEP * PRESS_SECONDS
    print(json.dumps(output, ensure_ascii=False, indent=1))


main()
