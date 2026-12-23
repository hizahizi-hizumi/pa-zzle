"""24ゲームの成績評価: 解き方の模型ごとに、採点式の案での点をレベルごとに並べる。

実行: python3 -I make-24_score.py  (標準ライブラリだけ・seed 固定・標準出力に JSON・約1分)
問題は同梱の問題集の801問。解き方の模型は採点式の材料（形の段・1手目を外す回数）を使わず、
4つの数から直接に手を試す。模型の係数はどれも仮定で、人の計測ではない。
"""

import json
import math
import random
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

SEED = 20261223
RUNS = 25
TARGET = Fraction(24)
PRESS_SECONDS = 0.75
CLEAR_PRESSES = 9
RECALL_PRESSES = (7, 9)
TRY_PRESSES = 4  # 数・記号・数と、待った
POKER_STEP_LIMIT = 3000
POOL = (
    Path(__file__).resolve().parents[5]
    / "frontend/src/games/make-24/problem/problem-pool.json"
)

CLEAR_SECONDS = CLEAR_PRESSES * PRESS_SECONDS


def product_rule(look_around, per_try, ratio):
    """基準時間＝見渡す秒＋押す秒＋形の段×試す1手目の数×1つを見る秒。0.1秒の単位に丸める。"""

    def rule(stage, misses):
        full = look_around + CLEAR_SECONDS + per_try * stage * (misses + 1)
        return math.floor(full * 10 + 0.5) / 10, ratio

    return rule


# 採点式の案。形の段と1手目を外す回数から、(基準時間の秒, 0点になる倍率) を返す。
CASES = {
    "全問同じ60秒・5倍": lambda stage, misses: (60, 5),
    "足し算（段×10秒＋外す回数×4秒）・5倍": lambda stage, misses: (
        CLEAR_SECONDS + 10 * stage + 4 * misses,
        5,
    ),
    "掛け算・1つ1.5秒・5倍": product_rule(8, 1.5, 5),
    "掛け算・1つ2.5秒・3倍": product_rule(8, 2.5, 3),
    "掛け算・1つ2.5秒・5倍（採用）": product_rule(8, 2.5, 5),
}


def familiarity(value):
    """できた数の見慣れやすさ。見慣れた数ができる手から先に試す。"""
    if value.denominator != 1:
        return 0.1
    if value <= 0:
        return 0.15
    return 1.0 if value <= 24 else 0.3


@lru_cache(maxsize=None)
def next_states(state):
    """1手で行ける盤面と、できた数の見慣れやすさ。"""
    found = {}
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
                following = tuple(sorted(rest + (value,)))
                found[following] = max(found.get(following, 0), familiarity(value))
    return tuple(sorted(found.items()))


@lru_cache(maxsize=None)
def solvable(state):
    if len(state) == 1:
        return state[0] == TARGET
    return any(solvable(following) for following, _ in next_states(state))


@lru_cache(maxsize=None)
def visible(state):
    """残り3つから、見慣れた数だけを通って24にできるか。"""
    return any(
        weight == 1.0 and solvable(following)
        for following, weight in next_states(state)
    )


def trial_order(state, rng):
    return [
        following
        for _, following in sorted(
            (rng.expovariate(1) / weight, following)
            for following, weight in next_states(state)
        )
    ]


def think(puzzle, rng, look_seconds, press_seconds_per_try, notice):
    """1手目を見慣れた形から順に当たり、残り3つで24にできると気づくまで続ける。"""
    elapsed = 0.0
    while True:
        for following in trial_order(puzzle, rng):
            elapsed += look_seconds * rng.expovariate(1)
            if solvable(following) and rng.random() < notice[visible(following)]:
                return elapsed + CLEAR_SECONDS
            elapsed += press_seconds_per_try


def head(look_seconds):
    return lambda puzzle, rng: think(
        puzzle, rng, look_seconds, 0, {True: 0.8, False: 0.35}
    )


def mover(look_seconds):
    """数を動かして試す人。押す時間が増え、残りの3つが目に見えるので見る時間は短く、気づきやすい。"""
    return lambda puzzle, rng: think(
        puzzle,
        rng,
        look_seconds * 0.6,
        TRY_PRESSES * PRESS_SECONDS,
        {True: 0.9, False: 0.5},
    )


def sweeper(puzzle, rng):
    """片っ端から試す人。考えずに押し、残り2つになったときだけ24を見抜く。"""
    seen = set()
    elapsed = 0.0

    def visit(state):
        nonlocal elapsed
        if len(state) == 2:
            elapsed += 0.5
            return solvable(state)
        following_states = [following for following, _ in next_states(state)]
        rng.shuffle(following_states)
        for following in following_states:
            if following in seen:
                continue
            seen.add(following)
            elapsed += TRY_PRESSES * PRESS_SECONDS
            if visit(following):
                return True
        return False

    assert visit(puzzle)
    return elapsed


def poker(puzzle, rng):
    """でたらめに押す人。24でなければ盤面を戻す。"""
    steps = 0
    while steps < POKER_STEP_LIMIT:
        state = puzzle
        while len(state) > 1:
            state = rng.choice(next_states(state))[0]
            steps += 1
        if state[0] == TARGET:
            break
    return steps * 3 * PRESS_SECONDS


def recaller(_puzzle, rng):
    return rng.choice(RECALL_PRESSES) * PRESS_SECONDS


PLAYERS = {
    "頭・とても慣れた": head(1.5),
    "頭・慣れた": head(3),
    "頭・慣れていない": head(6),
    "動かす・とても慣れた": mover(1.5),
    "動かす・慣れた": mover(3),
    "動かす・慣れていない": mover(6),
    "片っ端": sweeper,
    "でたらめ": poker,
    "答えをなぞる": recaller,
}


def pick(values, quantile):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(quantile * len(ordered)))]


def score(elapsed, rule):
    full, ratio = rule
    over = max(0.0, elapsed - full)
    return round(100 * max(0.0, 1 - over / (full * (ratio - 1))))


def summarize_scores(scores):
    count = len(scores)
    shares = [
        sum(low <= s < high for s in scores) / count
        for low, high in ((100, 101), (90, 100), (80, 90), (0, 80))
    ]
    return {
        "mean": round(sum(scores) / count),
        "p10_50_90": [pick(scores, q) for q in (0.1, 0.5, 0.9)],
        "perfect_great_good_clear": [round(100 * share) for share in shares],
        # 同じレベルの2プレイの評価段階が、2つ以上離れる割合。
        "two_grades_apart": round(
            200 * (shares[0] * (shares[2] + shares[3]) + shares[1] * shares[3])
        ),
    }


def main():
    levels = json.loads(POOL.read_text())["levels"]
    rng = random.Random(SEED)
    seconds = {}
    for level, entries in levels.items():
        for name, play in PLAYERS.items():
            seconds[level, name] = [
                (stage, (first - reachable) / (reachable + 1), play(puzzle, rng))
                for *numbers, stage, reachable, first in entries
                for puzzle in [tuple(map(Fraction, numbers))]
                for _ in range(3 if play is poker else RUNS)
            ]
    report = {
        "seconds_p10_50_90": {
            name: {
                level: [
                    round(pick([s for *_, s in seconds[level, name]], q), 1)
                    for q in (0.1, 0.5, 0.9)
                ]
                for level in levels
            }
            for name in PLAYERS
        }
    }
    for case, rule in CASES.items():
        full = {
            level: [
                rule(stage, (first - reachable) / (reachable + 1))[0]
                for *_, stage, reachable, first in entries
            ]
            for level, entries in levels.items()
        }
        report[case] = {
            "full_seconds_min_10_50_90_max": {
                level: [round(pick(values, q), 1) for q in (0, 0.1, 0.5, 0.9, 1)]
                for level, values in full.items()
            },
            "scores": {
                name: {
                    level: summarize_scores(
                        [
                            score(elapsed, rule(stage, misses))
                            for stage, misses, elapsed in seconds[level, name]
                        ]
                    )
                    for level in levels
                }
                for name in PLAYERS
            },
        }
    print(json.dumps(report, ensure_ascii=False, indent=1))


main()
