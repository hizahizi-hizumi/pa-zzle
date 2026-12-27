"""1文字だけ開けて始める形を、言葉の長さごとに測る。

使い方: python3 kotoba_ate_opened.py
4・5文字は答えの一覧、6・7文字は語彙のうち頻度の値2.5以上の名詞を、思い浮かべる言葉とみなす。
"""

import csv
import gzip
import random
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
TRIES = 6
SAMPLES = 250


def load(length):
    if length <= 5:
        name = {4: "kotoba_ate_answers_4.tsv", 5: "kotoba_ate_answers.tsv"}[length]
        with (HERE / name).open(encoding="utf-8") as file:
            rows = csv.DictReader(file, delimiter="\t", quoting=csv.QUOTE_NONE)
            return sorted({row["読み"] for row in rows if row["採否"] == "採る"})
    path = HERE / "kotoba_ate_vocabulary_full.tsv.gz"
    with gzip.open(path, "rt", encoding="utf-8") as file:
        rows = csv.DictReader(file, delimiter="\t", quoting=csv.QUOTE_NONE)
        return sorted(
            {
                row["kana"]
                for row in rows
                if int(row["length"]) == length and row["pos"] == "名詞" and float(row["zipf"]) >= 2.5
            }
        )


def judge(guess, answer):
    marks = [2 if g == a else 0 for g, a in zip(guess, answer)]
    left = Counter(a for g, a in zip(guess, answer) if g != a)
    for index, kana in enumerate(guess):
        if marks[index] == 0 and left[kana] > 0:
            marks[index] = 1
            left[kana] -= 1
    return tuple(marks)


def solve_by_words(candidates, answer, rng):
    """返事に合う言葉を、思い付いた順に入れる。"""
    for turn in range(1, 100):
        guess = rng.choice(candidates)
        if guess == answer:
            return turn
        marks = judge(guess, answer)
        candidates = [word for word in candidates if word != guess and judge(guess, word) == marks]


def main():
    print("長さ 語数 | 言葉だけを入れる: 6回以内 | 意味の無い並びを5回入れてから答える: 当たる 答えの文字のうち分かる割合")
    for length in (4, 5, 6, 7):
        words = load(length)
        rng = random.Random(1)
        frequent = [kana for kana, _ in Counter(kana for word in words for kana in set(word)).most_common()]
        sweeps = ["".join(frequent[i * length : (i + 1) * length]) for i in range(TRIES - 1)]
        swept = set("".join(sweeps))
        solved = narrowed = known = 0.0
        for answer in rng.sample(words, SAMPLES):
            opened = rng.randrange(length)
            candidates = [word for word in words if word[opened] == answer[opened]]
            solved += solve_by_words(candidates, answer, rng) <= TRIES
            narrowed += 1 / sum(all(judge(s, word) == judge(s, answer) for s in sweeps) for word in candidates)
            known += len(set(answer) & swept) / len(set(answer))
        print(f"{length} {len(words)} | {solved / SAMPLES:.0%} | {narrowed / SAMPLES:.0%} {known / SAMPLES:.0%}")


if __name__ == "__main__":
    main()
