"""ことば当ての採点の前提: 回数に混ざる運・上手さ・問題の差と、別案の指標を測る。

使い方: python3 kotoba_ate_scoring.py [文字数ごとの答えの数] [繰り返し]
標準ライブラリだけで動く。seed 固定（答えごと）。答えごとに分けて4プロセスで動かす。

遊び方のモデル（人の測定ではない）:
- 見落とし: 出た手がかりの2割を手番ごとに見落とし、残りに合う言葉から無作為に入れる
- 合う言葉: 手がかりに全部合う言葉から無作為に入れる
- 選ぶ: 合う言葉を8個思い浮かべ、いちばん絞れるものを入れる
- 調べる: 合う言葉30個と、答えではない言葉も含む30個から、いちばん絞れるものを入れる
- 調べない: 「調べる」から、答えではないと分かっている言葉を除いたもの（合う言葉60個から選ぶ）
絞れる度合いは、残りの候補から取った標本で見積もった「入れた後に残る候補の数の期待値」で比べる。
"""
import gzip
import math
import random
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
from statistics import mean, pvariance

PATH = Path(__file__).with_name("kotoba_ate_vocabulary.tsv.gz")
POOL_ZIPF, ANSWER_ZIPF = 3.0, 3.5  # 遊ぶ人が思いつく言葉／答えにする言葉
LIMIT = 25  # 回数の上限を付けずに測る（打ち切り）
SAMPLE, REFERENCE = 60, 30
PAR_REPEATS = 8  # 問題ごとの目安を、比べるプレイとは別に作る回数
PLAYERS = ("見落とし", "合う言葉", "選ぶ", "調べる", "調べない")
MAIN = PLAYERS[:4]


@lru_cache(None)
def load(length):
    with gzip.open(PATH, "rt", encoding="utf-8") as f:
        rows = [line.rstrip("\n").split("\t") for line in f][1:]
    rows = [r for r in rows if int(r[1]) == length]
    pool = sorted(r[0] for r in rows if float(r[3]) >= POOL_ZIPF)
    answers = sorted(r[0] for r in rows if float(r[3]) >= ANSWER_ZIPF)
    return pool, answers


def judge(guess, answer):
    """色。2=緑 1=黄 0=灰。同じ文字は答えにある数だけ色が付く。"""
    result = [0] * len(guess)
    rest = []
    for i, (g, a) in enumerate(zip(guess, answer)):
        if g == a:
            result[i] = 2
        else:
            rest.append(a)
    if rest:
        for i, g in enumerate(guess):
            if result[i] == 0 and g in rest:
                result[i] = 1
                rest.remove(g)
    return tuple(result)


class Pool:
    """言葉の集合を整数のビットで持ち、手がかりに合う言葉をビット演算で絞る。"""

    def __init__(self, words):
        self.words = words
        self.index = {w: i for i, w in enumerate(words)}
        self.all = (1 << len(words)) - 1
        self.at, self.count = {}, {}
        for i, word in enumerate(words):
            for p, c in enumerate(word):
                self.at[p, c] = self.at.get((p, c), 0) | 1 << i
            for c, n in Counter(word).items():
                for k in range(1, n + 1):
                    self.count[c, k] = self.count.get((c, k), 0) | 1 << i

    def match(self, guess, colors):
        mask = self.all
        colored, gray = Counter(), set()
        for p, (c, v) in enumerate(zip(guess, colors)):
            here = self.at.get((p, c), 0)
            mask &= here if v == 2 else ~here
            if v:
                colored[c] += 1
            else:
                gray.add(c)
        for c, n in colored.items():
            mask &= self.count.get((c, n), 0)
        for c in gray:
            mask &= ~self.count.get((c, colored[c] + 1), 0)
        return mask

    def list(self, mask):
        if mask == self.all:
            return self.words
        out = []
        while mask:
            low = mask & -mask
            out.append(self.words[low.bit_length() - 1])
            mask ^= low
        return out


@lru_cache(None)
def pool_of(length):
    return Pool(load(length)[0])


def play_answer(length, answer, repeats):
    """1つの答えを、全部の遊び方で遊ぶ。目安は別のプレイから作る。"""
    pool = pool_of(length)
    rng = random.Random(f"kotoba-ate-scoring-{length}-{answer}")
    games = {p: [play(pool, answer, p, rng) for _ in range(repeats)] for p in PLAYERS}
    par = mean(play(pool, answer, p, rng)["turns"] for p in ("合う言葉", "選ぶ") for _ in range(PAR_REPEATS // 2))
    return games, par


def expected_rest(guess, sample, total):
    """入れた後に残る候補の数の期待値（標本からの不偏の見積もり）。"""
    m = len(sample)
    if m < 2:
        return 1.0
    groups = Counter(judge(guess, a) for a in sample)
    pairs = sum(n * (n - 1) for n in groups.values()) / (m * (m - 1))
    return 1 + pairs * (total - 1)


def draw(rng, items, k):
    return items if len(items) <= k else rng.sample(items, k)


def play(pool, answer, player, rng):
    clues, left, rests, quality, probes = [], pool.all, [], [], 0
    used = set()
    for turn in range(1, LIMIT + 1):
        rest = pool.list(left)
        n = len(rest)
        sample = draw(rng, rest, SAMPLE)
        if player == "見落とし":
            mask = pool.all
            for m in clues:
                if rng.random() >= 0.2:
                    mask &= m
            options = [w for w in pool.list(mask) if w not in used]
            guess = rng.choice(options)
        elif player == "合う言葉" or n <= 2:
            guess = rng.choice(rest)
        else:
            if player == "選ぶ":
                options = draw(rng, rest, 8)
            elif player == "調べる":
                options = draw(rng, rest, 30) + rng.sample(pool.words, 30)
            else:
                options = draw(rng, rest, 60)
            inside = set(sample)
            # 同じだけ絞れるなら、答えかもしれない言葉を入れる
            guess = min(options, key=lambda w: (expected_rest(w, sample, n), w not in inside))
        if n > 2:
            # 選び手とは別の標本で、選んだ手がどれだけ絞れる手だったかを採点する
            other = draw(rng, rest, SAMPLE)
            reference = draw(rng, rest, REFERENCE // 2) + rng.sample(pool.words, REFERENCE // 2)
            gain = math.log2(n / expected_rest(guess, other, n))
            best = max(gain, *(math.log2(n / expected_rest(w, other, n)) for w in reference))
            quality.append(gain / best if best > 0 else 1.0)
        colors = judge(guess, answer)
        mask = pool.match(guess, colors)
        if not left >> pool.index[guess] & 1:
            probes += 1
        clues.append(mask)
        used.add(guess)
        left &= mask
        rests.append(left.bit_count())
        if guess == answer:
            return dict(turns=turn, ok=True, rests=rests, quality=mean(quality) if quality else 1.0, probes=probes)
    return dict(turns=LIMIT, ok=False, rests=rests, quality=mean(quality) if quality else 1.0, probes=probes)


def beat(high, low, better):
    """同じ問題を1回ずつ遊んだとき、上手い方が良い値になる割合（同じ値は半分）。"""
    win = total = 0
    for answer in {a for a, _ in high}:
        for x in high[answer, 0]:
            for y in low[answer, 0]:
                win += 0.5 if x == y else better(x, y)
                total += 1
    return win / total


def correlation(xs, ys):
    mx, my = mean(xs), mean(ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    return sxy / math.sqrt(sum((x - mx) ** 2 for x in xs) * sum((y - my) ** 2 for y in ys))


def variance_parts(cells, answers, players, repeats):
    luck = mean(pvariance(cells[a, p]) * repeats / (repeats - 1) for a in answers for p in players)
    cell = {(a, p): mean(cells[a, p]) for a in answers for p in players}
    whole = mean(cell.values())
    by_answer = {a: mean(cell[a, p] for p in players) for a in answers}
    by_player = {p: mean(cell[a, p] for a in answers) for p in players}
    na, np = len(answers), len(players)
    ms_a = np * sum((v - whole) ** 2 for v in by_answer.values()) / (na - 1)
    ms_p = na * sum((v - whole) ** 2 for v in by_player.values()) / (np - 1)
    ms_i = sum((cell[a, p] - by_answer[a] - by_player[p] + whole) ** 2 for a in answers for p in players)
    ms_i /= (na - 1) * (np - 1)
    parts = {
        "運": luck,
        "問題": max(0, (ms_a - ms_i) / np),
        "上手さ": max(0, (ms_p - ms_i) / na),
        "問題と上手さの組": max(0, ms_i - luck / repeats),
    }
    total = sum(parts.values())
    return {k: v / total for k, v in parts.items()}


def run(executor, length, answer_count, repeats):
    words, answers = load(length)
    pool = pool_of(length)
    rng = random.Random(f"kotoba-ate-scoring-{length}")
    # 判定と絞り込みの突き合わせ
    for _ in range(20):
        g, a = rng.choice(words), rng.choice(words)
        c = judge(g, a)
        assert set(pool.list(pool.match(g, c))) == {w for w in words if judge(g, w) == c}
    near = {a: sum(1 for w in words if sum(x != y for x, y in zip(a, w)) == 1) for a in answers}
    chosen = rng.sample(answers, min(answer_count, len(answers)))
    results = list(executor.map(play_answer, [length] * len(chosen), chosen, [repeats] * len(chosen)))
    plays = {(a, p): games[p] for a, (games, _) in zip(chosen, results) for p in PLAYERS}
    par = {a: value for a, (_, value) in zip(chosen, results)}
    out = [f"## {length}文字: 思いつく言葉 {len(words)}、答えの候補 {len(answers)}、測った答え {len(chosen)}、各{repeats}回"]
    turns = {k: [g["turns"] for g in v] for k, v in plays.items()}

    out.append("遊び方 | 平均 | 中央 | 1〜2回目で当たり | 3回目まで | 6回以内 | 8回以内 | 10回以内 | 25回で未達 | 調べる言葉/問 | 絞れる度合い")
    for p in PLAYERS:
        games = [g for a in chosen for g in plays[a, p]]
        t = sorted(g["turns"] for g in games)
        rate = lambda k: sum(g["ok"] and g["turns"] <= k for g in games) / len(games)
        out.append(
            f"{p} | {mean(t):.2f} | {t[len(t) // 2]} | {rate(2):.1%} | {rate(3):.1%} | {rate(6):.1%} | {rate(8):.1%} | {rate(10):.1%} | "
            f"{1 - rate(LIMIT):.1%} | {mean(g['probes'] for g in games):.2f} | {mean(g['quality'] for g in games):.3f}"
        )

    for name, players in (("4つの遊び方", MAIN), ("見落としを除く3つ", MAIN[1:])):
        parts = variance_parts(turns, chosen, players, repeats)
        out.append(f"回数のばらつきの内訳（{name}）: " + "、".join(f"{k} {v:.0%}" for k, v in parts.items()))

    values = {
        "回数": ({(a, p): [g["turns"] for g in plays[a, p]] for a in chosen for p in PLAYERS}, lambda x, y: x < y),
        "絞れる度合い": ({(a, p): [g["quality"] for g in plays[a, p]] for a in chosen for p in PLAYERS}, lambda x, y: x > y),
    }
    for high, low in (("合う言葉", "見落とし"), ("選ぶ", "合う言葉"), ("調べる", "合う言葉"), ("調べる", "見落とし")):
        line = []
        for name, (cells, better) in values.items():
            one = beat({(a, 0): cells[a, high] for a in chosen}, {(a, 0): cells[a, low] for a in chosen}, better)
            line.append(f"{name} {one:.0%}")
        out.append(f"同じ問題を1回ずつ: 「{high}」が「{low}」より良い割合 " + "、".join(line))

    # 回数に上限があり、当たらなければ評価が付かないとき。両方が当てた組だけを比べる
    for limit in (6, 8):
        cleared = {(a, p): [t for t in turns[a, p] if t <= limit] for a in chosen for p in MAIN}
        both = {(a, 0): cleared[a, "調べる"] for a in chosen}, {(a, 0): cleared[a, "合う言葉"] for a in chosen}
        out.append(f"{limit}回までで両方が当てたとき: 「調べる」が「合う言葉」より良い割合 回数 {beat(*both, lambda x, y: x < y):.0%}")

    # 当たらずに終わり、見た手がかりを全部覚えて同じ問題をもう一度始めたときの回数（続きの回数に等しい）
    for limit in (6, 8):
        for p in ("合う言葉", "調べる"):
            again = sorted(t - limit for a in chosen for t in turns[a, p] if t > limit)
            if again:
                out.append(f"{limit}回で外した後の2回目（{p}、{len(again)}件）: 中央 {again[len(again) // 2]}回、2回以内 {mean(t <= 2 for t in again):.0%}、目安 {mean(par.values()):.1f}回")

    # 別々の問題を m 問ずつ遊んだ平均。問題ごとの目安は、合う言葉と選ぶの平均の回数
    for m in (1, 5, 10):
        wins = [0.0, 0.0]
        for _ in range(4000):
            side = {}
            for p in ("調べる", "合う言葉"):
                games = [(a, rng.choice(turns[a, p])) for a in (rng.choice(chosen) for _ in range(m))]
                side[p] = (sum(t for _, t in games), sum(t - par[a] for a, t in games))
            for i in range(2):
                x, y = side["調べる"][i], side["合う言葉"][i]
                wins[i] += 0.5 if x == y else x < y
        out.append(f"別々の問題を{m}問ずつ: 「調べる」が「合う言葉」より良い割合 回数のまま {wins[0] / 4000:.0%}、問題ごとの目安との差 {wins[1] / 4000:.0%}")

    # 出だしの運: 同じ答え・同じ遊び方の中で、2回目の後に残った候補と最後の回数
    for p in ("合う言葉", "選ぶ", "調べる"):
        xs, ys = [], []
        for a in chosen:
            games = [g for g in plays[a, p] if g["turns"] > 2]
            if len(games) > 1:
                r = [math.log2(g["rests"][1]) for g in games]
                t = [g["turns"] for g in games]
                xs += [v - mean(r) for v in r]
                ys += [v - mean(t) for v in t]
        c = correlation(xs, ys)
        out.append(f"出だしの運（{p}）: 2回目の後に残った候補（log2）と最後の回数の相関 {c:.2f}（同じ答えの中のばらつきの {c * c:.0%}）")

    # 似た言葉の多い答えと少ない答え
    order = sorted(chosen, key=lambda a: near[a])
    third = len(order) // 3
    for label, group in (("少ない1/3", order[:third]), ("多い1/3", order[-third:])):
        text = "、".join(f"{p} {mean(t for a in group for t in turns[a, p]):.2f}" for p in PLAYERS)
        used = mean(g["probes"] for a in group for g in plays[a, "調べる"])
        within = {k: sum(t <= k for a in group for t in turns[a, "調べる"]) / (len(group) * repeats) for k in (6, 8)}
        plain = {k: sum(t <= k for a in group for t in turns[a, "調べない"]) / (len(group) * repeats) for k in (6, 8)}
        out.append(
            f"1文字違いの言葉が{label}（平均 {mean(near[a] for a in group):.1f}個）の平均の回数: {text}。調べる言葉 {used:.2f}/問。"
            f"6回以内 調べる {within[6]:.0%}・調べない {plain[6]:.0%}、8回以内 {within[8]:.0%}・{plain[8]:.0%}"
        )

    # 目安の回数を満点にしたとき、目安以内で当てる割合（同じ問題の目安を切り上げ）
    text = "、".join(f"{p} {mean(t <= math.ceil(par[a]) for a in chosen for t in turns[a, p]):.0%}" for p in MAIN)
    text2 = "、".join(f"{p} {mean(t <= math.ceil(par[a]) - 1 for a in chosen for t in turns[a, p]):.0%}" for p in MAIN)
    out.append(f"問題ごとの目安以内で当てる割合: {text}。目安より1回以上早い: {text2}")
    return "\n".join(out)


if __name__ == "__main__":
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 60
    times = int(sys.argv[2]) if len(sys.argv) > 2 else 6
    with ProcessPoolExecutor(4) as executor:
        for length in (4, 5, 6):
            print(run(executor, length, count, times) + "\n", flush=True)
