"""和同開珎の「採点の前提」の計測。標準ライブラリだけで動く。

合わない字を入れることが解き方の何を表すかと、答えを覚えた遊び直しの速さの下限を見る。
人の測定ではなく、仮定した遊び方の模型での値。

- 問題: 頻度の値 3.3 以上の2字の言葉で作り、その言葉の中で答えが1字に決まるもの。
  4つの漢字それぞれから思い浮かぶ字の数の最小（以下「最小」）で束に分ける。束はレベルの定義ではない。
- 遊び方（どれも、いちばん候補の少ない漢字から、よく使う言葉ほど先に字を思い浮かべる）
  - 見比べる: 4つとも熟語になると思った字だけを入れる。無ければ、なると思った数の多い順に入れる
  - 半分で入れる: 思い浮かべた漢字のほかに、もう1つ合うと思ったら入れる。残りは後で順に入れる
  - 順に入れる: 1つの漢字だけを見て、思い浮かんだ順に全部入れる
- 頭の中の判断の誤り: 熟語を熟語と思わない割合と、熟語でないものを熟語と思う割合を仮定する。

使い方: python3 -I wado_kaichin_scoring.py
"""
import gzip
import random
from collections import defaultdict
from pathlib import Path
from statistics import median

HERE = Path(__file__).parent
SEED = 20270102
EVERYDAY = 3.3
PROBLEMS_PER_BAND = 300
PLAYS = 20
PRESS_SECONDS = 0.75  # 覆面算・24ゲームの score.ts と同じ仮の値
BANDS = ((2, 2), (3, 4), (5, 8), (9, 99))
ERRORS = ((0.05, 0.02), (0.15, 0.05))  # (熟語の見落とし, 熟語でないものの思い違い)
STYLES = ("見比べる", "半分で入れる", "順に入れる")


def load():
    words = {}
    with gzip.open(HERE / "wado_kaichin_words.tsv.gz", "rt", encoding="utf-8") as file:
        next(file)
        for line in file:
            word, zipf = line.split("\t")[:2]
            words[word] = float(zipf)
    readings = {}
    with open(HERE / "wado_kaichin_readings.tsv", encoding="utf-8") as file:
        next(file)
        for line in file:
            kanji, _, single, okurigana = line.rstrip("\n").split("\t")
            readings[kanji] = [r for r in (single or okurigana).split("・") if r]
    return words, readings


WORDS, READINGS = load()
AFTER, BEFORE = defaultdict(dict), defaultdict(dict)
for w, z in WORDS.items():
    if z >= EVERYDAY:
        AFTER[w[0]][w[1]] = z
        BEFORE[w[1]][w[0]] = z


def pairs(clues, x):
    left, top, right, bottom = clues
    return (left + x, top + x, x + right, x + bottom)


def candidates(clues):
    left, top, right, bottom = clues
    return (AFTER[left], AFTER[top], BEFORE[right], BEFORE[bottom])


def matches(clues, x, floor):
    return sum(WORDS.get(p, -1) >= floor for p in pairs(clues, x))


def make_problems(rng):
    answers = [k for k in READINGS if len(BEFORE[k]) >= 2 and len(AFTER[k]) >= 2]
    found = {b: [] for b in BANDS}
    used = {b: defaultdict(int) for b in BANDS}
    for _ in range(600_000):
        if all(len(v) >= PROBLEMS_PER_BAND for v in found.values()):
            break
        x = rng.choice(answers)
        clues = (*rng.sample(sorted(BEFORE[x]), 2), *rng.sample(sorted(AFTER[x]), 2))
        if x in clues or len(set(clues)) < 4:
            continue
        sets = candidates(clues)
        smallest = min(map(len, sets))
        band = next((b for b in BANDS if b[0] <= smallest <= b[1]), None)
        if band is None or len(found[band]) >= PROBLEMS_PER_BAND or used[band][x] >= 5:
            continue
        if len(set(sets[0]) & set(sets[1]) & set(sets[2]) & set(sets[3])) != 1:
            continue
        used[band][x] += 1
        found[band].append((clues, x))
    return found


def play(rng, clues, answer, style, miss, false_yes):
    """クリアまでに入れた、合わない字の並びを返す。"""
    sets = candidates(clues)
    start = min(range(4), key=lambda i: len(sets[i]))
    source = sets[start]
    order = sorted(source, key=lambda x: -rng.random() ** (1 / 10 ** (source[x] / 2)))
    judged = {}
    for x in order:
        judged[x] = 1  # 思い浮かべるもとにした漢字とは、熟語になると分かっている
        for i, p in enumerate(pairs(clues, x)):
            if i != start:
                known = WORDS.get(p, -1) >= EVERYDAY
                judged[x] += rng.random() < (1 - miss if known else false_yes)
    if style == "見比べる":
        sequence = [x for x in order if judged[x] == 4]
        sequence += sorted((x for x in order if judged[x] < 4), key=lambda x: -judged[x])
    elif style == "半分で入れる":
        sequence = [x for x in order if judged[x] >= 2] + [x for x in order if judged[x] < 2]
    else:
        sequence = order
    wrong = []
    for x in sequence:
        if matches(clues, x, 0) == 4:  # 珍しい熟語だけで4つできた字も正解にする合意
            return wrong
        wrong.append(x)
    raise AssertionError("答えは必ず候補に入る")


def percentile(values, q):
    return sorted(values)[int(q * (len(values) - 1))]


def main():
    rng = random.Random(SEED)
    problems = make_problems(rng)
    print("== 問題と、惜しい字の数 ==")
    for band, items in problems.items():
        near = [sum(matches(c, x, EVERYDAY) == 3 for x in READINGS if x != a) for c, a in items[:100]]
        near_all = [sum(matches(c, x, 0) == 3 for x in READINGS if x != a) for c, a in items[:100]]
        two = [sum(matches(c, x, EVERYDAY) == 2 for x in READINGS if x != a) for c, a in items[:100]]
        print(band, len(items), "問 / 先頭100問で、ふだんの熟語が3つできる字",
              f"平均{sum(near)/len(near):.2f} 1字以上の問題{sum(n > 0 for n in near)}%",
              f"/ 2つ 平均{sum(two)/len(two):.1f}",
              f"/ 辞書全体で3つ 平均{sum(near_all)/len(near_all):.1f} 1字以上{sum(n > 0 for n in near_all)}%")

    print("== 合わない字を入れた数 ==")
    for miss, false_yes in ERRORS:
        for band, items in problems.items():
            results = {}
            for style in STYLES:
                counts, hit = [], [0] * 4
                for clues, answer in items:
                    for _ in range(PLAYS):
                        wrong = play(rng, clues, answer, style, miss, false_yes)
                        counts.append(len(wrong))
                        for x in wrong:
                            hit[matches(clues, x, 0)] += 1
                results[style] = counts
                total = sum(hit) or 1
                print(f"見落とし{miss} 思い違い{false_yes} 最小{band} {style}: 中央{median(counts):g}",
                      f"[{percentile(counts, .1)}-{percentile(counts, .9)}] 平均{sum(counts)/len(counts):.2f}",
                      f"0回{100*sum(c == 0 for c in counts)/len(counts):.0f}%",
                      "合わない字にできた熟語の数1/2/3の割合",
                      "/".join(f"{100*h/total:.0f}" for h in hit[1:]))
            for other in STYLES[1:]:
                a, b = results["見比べる"], results[other]
                win = sum((x < y) + (x == y) / 2 for x, y in zip(a, b)) / len(a)
                print(f"  1問で「見比べる」が「{other}」より少ない割合（同じは半分） {100*win:.0f}%")

    print("== 打つ量 ==")
    homophones = defaultdict(set)
    for k, rs in READINGS.items():
        for r in rs:
            homophones[r].add(k)
    shortest, lists = [], []
    print("読みの一覧に読みが1つも無い常用漢字:", "".join(k for k, rs in READINGS.items() if not rs))
    for items in problems.values():
        for _, answer in items:
            if not READINGS[answer]:
                continue
            reading = min(READINGS[answer], key=lambda r: (len(r), len(homophones[r])))
            shortest.append(len(reading))
            lists.append(len(homophones[reading]))
    print(f"読みの無い答えの問題（除いた）: {sum(map(len, problems.values())) - len(shortest)}問")
    seconds = [(n + 1) * PRESS_SECONDS for n in shortest]
    print("答えのいちばん短い読みの字数: 中央", median(shortest), "90%点", percentile(shortest, .9),
          "/ その読みの字の数: 中央", median(lists), "90%点", percentile(lists, .9))
    print(f"読みを打って1字を選ぶ時間（1押し{PRESS_SECONDS}秒、探す時間なし）: 中央{median(seconds)}秒 90%点{percentile(seconds, .9)}秒")

    print("== 同じ読みの別の字を押し間違えたとき、できる熟語の数（辞書全体） ==")
    slips = [0] * 5
    for items in problems.values():
        for clues, answer in items:
            if not READINGS[answer]:
                continue
            reading = min(READINGS[answer], key=lambda r: (len(r), len(homophones[r])))
            others = sorted(homophones[reading] - {answer})
            if others:
                slips[matches(clues, rng.choice(others), 0)] += 1
    print("0/1/2/3/4:", "/".join(f"{100*s/sum(slips):.0f}%" for s in slips))


if __name__ == "__main__":
    main()
