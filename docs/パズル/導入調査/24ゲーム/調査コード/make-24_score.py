"""24ゲームの成績評価: 解き方の模型ごとに、採点式の案での点をレベルごとに並べる。

実行: python3 -I make-24_score.py  (標準ライブラリだけ・seed 固定・標準出力に JSON・約10秒)
問題は同梱の問題集の801問。解き方の模型は採点式の材料（形の段・最初の計算を外す回数）を使わず、
4つの数から直接に計算を試す。式を書く時間だけは、同じ「式の数・記号・かっこの数」を使う。
途中の答えは画面に出ず、4つの数を使い切った式の値だけが見える。模型の係数はどれも仮定で、人の計測ではない。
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
REWRITE_PRESSES = 5  # 24以外だった式の、後ろの半分を消して書き直す
OPERATOR_CHANGE_SECONDS = 2.0  # 記号のそばを押して、別の記号を押し、値を見る
REARRANGE_SECONDS = 5.0  # 2つの数を入れ替えるか、かっこを付け替えて、値を見る
SWAPPER_LIMIT_SECONDS = 3600
POOL = (
    Path(__file__).resolve().parents[5]
    / "frontend/src/games/make-24/problem/problem-pool.json"
)



def write_seconds(tokens):
    return tokens * PRESS_SECONDS


def product_rule(look_around, per_try, ratio, rewrites=0, weights=(1, 2, 3, 4, 5)):
    """基準時間＝見渡す秒＋式を書く秒＋書き直す秒＋形の段の重み×思い浮かべる最初の計算の数×1つを見る秒。0.1秒の単位に丸める。"""

    def rule(stage, misses, tokens):
        full = (
            look_around
            + write_seconds(tokens + rewrites * REWRITE_PRESSES)
            + per_try * weights[stage - 1] * (misses + 1)
        )
        return math.floor(full * 10 + 0.5) / 10, ratio

    return rule


# 採点式の案。3つ目からは、書く時間を式の長さから出し、書き直し1回を見込む。形の段・最初の計算を外す回数・式の長さから、(基準時間の秒, 0点になる倍率) を返す。
UNEXPECTED = (1, 2, 3, 4, 7)  # 段5 だけを重くする
CASES = {
    "全問同じ60秒・5倍": lambda stage, misses, tokens: (60, 5),
    "前の式（書く時間は一律6.75秒・1つ2.5秒）・5倍": lambda stage, misses, _: product_rule(8, 2.5, 5)(stage, misses, 9),
    "1つ2.5秒・段に比例・5倍": product_rule(8, 2.5, 5, 1),
    "1つ3秒・段に比例・5倍": product_rule(8, 3, 5, 1),
    "1つ2.5秒・段5は7倍・5倍": product_rule(8, 2.5, 5, 1, UNEXPECTED),
    "1つ3秒・段5は7倍・4倍": product_rule(8, 3, 4, 1, UNEXPECTED),
    "1つ3秒・段5は7倍・5倍（採用）": product_rule(8, 3, 5, 1, UNEXPECTED),
    "1つ3秒・段5は7倍・6倍": product_rule(8, 3, 6, 1, UNEXPECTED),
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


def think(puzzle, tokens, rng, look_seconds, notice, slip):
    """最初の計算を見慣れた形から順に思い浮かべ、残り3つで24にできると気づいたら式を書く。(秒, 出た24以外の値の種類)

    だめな道の式の値はどれも違うとみなし、付け忘れたかっこは1組足すごとに違う値が出るとみなす。

    slip は、24にならない道を合っていると思い込んで書く割合と、かっこを付け忘れる割合。
    """
    elapsed, missed = 0.0, 0
    while True:
        for following in trial_order(puzzle, rng):
            elapsed += look_seconds * rng.expovariate(1)
            if solvable(following):
                if rng.random() < notice[visible(following)]:
                    forgets = tokens > 7 and rng.random() < slip["parentheses"]
                    fix = forgets * (tokens - 7) * 2 * PRESS_SECONDS
                    return elapsed + write_seconds(tokens) + fix, missed + forgets * (tokens - 7) // 2
            elif rng.random() < slip["calculation"]:
                elapsed += write_seconds(tokens + REWRITE_PRESSES)
                missed += 1


def head(look_seconds, calculation_slip):
    """頭の中で24になると思ってから書く人。"""
    return lambda puzzle, tokens, rng: think(
        puzzle, tokens, rng, look_seconds, {True: 0.8, False: 0.35},
        {"calculation": calculation_slip, "parentheses": 0.15},
    )


def writer(look_seconds):
    """だいたいの見当で書いて、出た値を見て直す人。書く回数が増え、1つを頭で見る時間は短い。"""
    return lambda puzzle, tokens, rng: think(
        puzzle, tokens, rng, look_seconds * 0.6, {True: 0.9, False: 0.5},
        {"calculation": 0.25, "parentheses": 0.3},
    )


OPERATIONS = (
    lambda a, b: a + b,
    lambda a, b: a - b,
    lambda a, b: a * b,
    lambda a, b: a / b if b else None,
)


def evaluate(values, operators, shape):
    """5つのかっこの付け方のどれかで計算する。0で割るなら None。"""
    a, b, c, d = values
    f, g, h = operators

    def go(operator, left, right):
        return None if left is None or right is None else operator(left, right)

    if shape == 0:
        return go(h, go(g, go(f, a, b), c), d)
    if shape == 1:
        return go(h, go(f, a, go(g, b, c)), d)
    if shape == 2:
        return go(g, go(f, a, b), go(h, c, d))
    if shape == 3:
        return go(f, a, go(h, go(g, b, c), d))
    return go(f, a, go(g, b, go(h, c, d)))


def swapper(puzzle, tokens, rng):
    """考えずに式を1つ書き、記号だけを次々に替えて値を見る人。だめなら数の並びとかっこを変えて書き直す。"""
    elapsed, seen = 0.0, set()
    numbers = [float(n) for n in puzzle]
    while elapsed < SWAPPER_LIMIT_SECONDS:
        rng.shuffle(numbers)
        shape = rng.randrange(5)
        elapsed += write_seconds(tokens)
        choices = [(f, g, h) for f in OPERATIONS for g in OPERATIONS for h in OPERATIONS]
        rng.shuffle(choices)
        for operators in choices[:16]:
            elapsed += OPERATOR_CHANGE_SECONDS
            value = evaluate(numbers, operators, shape)
            if value is not None and abs(value - 24) < 1e-9:
                return elapsed, len(seen)
            if value is not None:
                seen.add(round(value, 9))
    return elapsed, len(seen)


def climber(puzzle, tokens, rng):
    """式を1つ書き、記号・数の並び・かっこのどれかを1か所ずつ替えて、値が24に近づいたら残す人。10回続けて近づかなければ書き直す。"""
    elapsed, seen = 0.0, set()
    while elapsed < SWAPPER_LIMIT_SECONDS:
        numbers = [float(n) for n in puzzle]
        rng.shuffle(numbers)
        operators = [rng.choice(OPERATIONS) for _ in range(3)]
        shape = rng.randrange(5)
        elapsed += write_seconds(tokens)
        gap, stuck = math.inf, 0
        while stuck < 10:
            following, using, bracing = numbers[:], operators[:], shape
            if gap < math.inf:
                change = rng.random()
                if change < 0.6:
                    using[rng.randrange(3)] = rng.choice(OPERATIONS)
                    elapsed += OPERATOR_CHANGE_SECONDS
                elif change < 0.8:
                    i, j = rng.sample(range(4), 2)
                    following[i], following[j] = following[j], following[i]
                    elapsed += REARRANGE_SECONDS
                else:
                    bracing = rng.randrange(5)
                    elapsed += REARRANGE_SECONDS
            value = evaluate(following, using, bracing)
            distance = 1e6 if value is None else abs(value - 24)
            if distance < 1e-9:
                return elapsed, len(seen)
            if value is not None:
                seen.add(round(value, 9))
            if distance < gap:
                numbers, operators, shape, gap, stuck = following, using, bracing, distance, 0
            else:
                stuck += 1
    return elapsed, len(seen)


def poker(puzzle, tokens, rng):
    """でたらめに式を書いては全部消す人。"""
    elapsed, seen = 0.0, set()
    numbers = [float(n) for n in puzzle]
    while elapsed < SWAPPER_LIMIT_SECONDS:
        rng.shuffle(numbers)
        elapsed += write_seconds(tokens) + 1.5
        value = evaluate(numbers, [rng.choice(OPERATIONS) for _ in range(3)], rng.randrange(5))
        if value is not None and abs(value - 24) < 1e-9:
            break
        if value is not None:
            seen.add(round(value, 9))
    return elapsed, len(seen)


def recaller(_puzzle, tokens, _rng):
    return write_seconds(tokens), 0


PLAYERS = {
    "頭・とても慣れた": head(1.5, 0.02),
    "頭・慣れた": head(3, 0.04),
    "頭・慣れていない": head(6, 0.08),
    "書いて直す・とても慣れた": writer(1.5),
    "書いて直す・慣れた": writer(3),
    "書いて直す・慣れていない": writer(6),
    "記号を次々に替える": swapper,
    "24に近づくように替える": climber,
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
    plays = {}
    for level, entries in levels.items():
        for name, play in PLAYERS.items():
            plays[level, name] = [
                ((stage, (first - reachable) / (reachable + 1), tokens), *play(puzzle, tokens, rng))
                for *numbers, stage, reachable, first, tokens in entries
                for puzzle in [tuple(map(Fraction, numbers))]
                for _ in range(3 if play in (poker, swapper, climber) else RUNS)
            ]
    report = {
        "seconds_p10_50_90": {
            name: {
                level: [
                    round(pick([s for _, s, _ in plays[level, name]], q), 1)
                    for q in (0.1, 0.5, 0.9)
                ]
                for level in levels
            }
            for name in PLAYERS
        },
        "solved_within_3_minutes_percent": {
            name: {
                level: round(100 * sum(s <= 180 for _, s, _ in plays[level, name]) / len(plays[level, name]))
                for level in levels
            }
            for name in PLAYERS
        },
        "missed_target_values_mean_p50_90": {
            name: {
                level: [
                    round(sum(m for *_, m in plays[level, name]) / len(plays[level, name]), 1),
                    *(pick([m for *_, m in plays[level, name]], q) for q in (0.5, 0.9)),
                ]
                for level in levels
            }
            for name in PLAYERS
        },
    }
    for case, rule in CASES.items():
        full = {
            level: [
                rule(stage, (first - reachable) / (reachable + 1), tokens)[0]
                for *_, stage, reachable, first, tokens in entries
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
                            score(elapsed, rule(*workload))
                            for workload, elapsed, _ in plays[level, name]
                        ]
                    )
                    for level in levels
                }
                for name in PLAYERS
            },
        }
    print(json.dumps(report, ensure_ascii=False, indent=1))


main()
