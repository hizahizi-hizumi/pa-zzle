"""製品の採点を、仮定した遊び方の模型で試す。人の測定ではない。標準ライブラリだけで動く。

使い方: python3 wado_kaichin_score.py <サブコマンド>
- fit    答えが出るまでに思い浮かべる字の数を、問題集が持つ特徴で見積もる式と、答えの読みの長さ
- plays  レベルごとの基準時間と、代表の解き方の点

採点の式は frontend/src/games/wado-kaichin/score.ts を写した。値を変えたら両方を直す。
"""
import math
import random
import statistics
import sys

import wado_kaichin_difficulty as D
import wado_kaichin_product as P

READ_S, ENTER_S = 5.0, 6.0
PER_FEATURE_S = {"first": 2.6, "second": 1.0, "fan1": 0.9}
ZERO_RATIO = 5
SPEED, ACCURACY, PENALTY = 80, 20, 5


def full_score_s(f):
    return READ_S + ENTER_S + sum(s * f[k] for k, s in PER_FEATURE_S.items())


def score(seconds, mismatched, f):
    full = full_score_s(f)
    late = max(0, seconds - full) / (full * (ZERO_RATIO - 1))
    return round(SPEED * max(0, 1 - late)) + max(0, ACCURACY - PENALTY * mismatched)


def problems():
    """(レベル, 問題, 特徴, 答えに気づくまでに思い浮かべる字の数40回分)。続く字が尽きるまで思い浮かべる。"""
    for lv, part in P.product().items():
        for p, f in part:
            rng = random.Random(f"{D.SEED}{p}")
            got = [D.recall_play(p, rng, 0.7, 99) for _ in range(40)]
            yield lv, p, f, sorted(sum(len(D.LEX.table[k]) for k in D.clues(p)) if g is None else g for g in got)


def least_squares(rows, ys):
    n = len(rows[0])
    a = [[sum(r[i] * r[j] for r in rows) for j in range(n)] + [sum(r[i] * y for r, y in zip(rows, ys))] for i in range(n)]
    for i in range(n):
        a[i] = [v / a[i][i] for v in a[i]]
        for k in range(n):
            if k != i:
                a[k] = [u - a[k][i] * v for u, v in zip(a[k], a[i])]
    return [r[n] for r in a]


def fit():
    rows = list(problems())
    middle = [steps[20] for *_, steps in rows]
    mean = statistics.mean(middle)
    for keys in (["first"], ["first", "second"], ["first", "second", "fan1"], ["first", "second", "fan1", "lure2"]):
        xs = [[f[k] for k in keys] + [1] for _, _, f, _ in rows]
        w = least_squares(xs, middle)
        rest = sum((sum(a * b for a, b in zip(w, x)) - y) ** 2 for x, y in zip(xs, middle))
        print(dict(zip([*keys, "定数"], (round(v, 2) for v in w))), "決定係数", round(1 - rest / sum((y - mean) ** 2 for y in middle), 2))
    for lv in D.STANDARD:
        print(f"L{lv} 思い浮かべる字の数", D.show([steps[20] for v, _, _, steps in rows if v == lv]))
    kana = {k: min(map(len, single + okurigana)) for k, _, single, okurigana in D.load_kanji_readings()}
    print("答えのいちばん短い読みの字数", D.show([kana[p[0]] for _, p, _, _ in rows]))


def listed(clue, rng):
    """よく使う言葉ほど先に浮かびやすいとして、続く字を並べる。"""
    return sorted(D.LEX.table[clue], key=lambda c: -(0.7 * D.LEX.weight(clue, c) * math.log(10) - math.log(-math.log(rng.random()))))


def place_early(p, rng):
    """4つの漢字から代わる代わる思い浮かべ、2つに合う字をすぐ入れる。(思い浮かべた字の数, 合わない字の数)"""
    clues = D.clues(p)
    lists = [listed(k, rng) for k in clues]
    rng.shuffle(lists)
    seen, steps, mismatched = set(), 0, 0
    for turn in range(max(map(len, lists))):
        for one in lists:
            if turn >= len(one):
                continue
            steps += 1
            c = one[turn]
            if c == p[0]:
                return steps, mismatched
            if c not in seen and sum(c in D.LEX.sets[k] for k in clues) >= 2:
                mismatched += 1
            seen.add(c)


def place_all(p, rng):
    """続く字のいちばん少ない漢字だけを見て、思い浮かべた字を全部入れる。"""
    steps = listed(min(D.clues(p), key=lambda k: len(D.LEX.sets[k])), rng).index(p[0]) + 1
    return steps, steps - 1


def think(per_kanji, extra=0):
    return lambda p, steps, rng: (READ_S + ENTER_S + per_kanji * steps + extra, 0)


def place(way, per_kanji, read):
    def played(p, steps, rng):
        n, mismatched = way(p, rng)
        return read + ENTER_S * (mismatched + 1) + per_kanji * n, mismatched

    return played


STYLES = {
    "速くひらめく（1字1秒）": think(1),
    "ふつう（1字2秒）": think(2),
    "ゆっくり（1字3秒）": think(3),
    "じっくり見比べて1回で当てる（ふつう＋10秒）": think(2, 10),
    "2つ合ったらすぐ入れる（1字1.5秒）": place(place_early, 1.5, READ_S),
    "漢字1つだけ見て全部入れる（1字1秒）": place(place_all, 1, READ_S / 2),
    "覚えた答えをなぞる": lambda p, steps, rng: (1 + ENTER_S, 0),
}


def plays():
    rows = list(problems())
    print("基準時間（秒）", *(D.show([full_score_s(f) for v, _, f, _ in rows if v == lv]) for lv in D.STANDARD))
    for name, style in STYLES.items():
        print(name)
        for lv in D.STANDARD:
            got = []
            for v, p, f, steps in rows:
                rng = random.Random(f"{name}{p}")
                got += [(score(*played, f), *played) for played in (style(p, n, rng) for n in steps[::4] if v == lv)]
            points, seconds, mismatched = zip(*got)
            print(f"  L{lv} 点 {D.show(points)}（平均 {statistics.mean(points):.0f}） 秒 {D.show(seconds)} 合わない字 {D.show(mismatched)}")


if __name__ == "__main__":
    {"fit": fit, "plays": plays}[sys.argv[1]]()
