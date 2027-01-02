"""難易度の案を比べ、決めた案の基準表と移植の期待値を出す。標準ライブラリだけで動く。

使い方: python3 wado_kaichin_difficulty.py <サブコマンド>
- sources   特徴の分布、特徴どうしの順位相関
- plans     つまみの案の比較（上限、隣のレベルの分かれ方、押し切り、数え方での揺れ、供給）
- adopted   決めた案の検査（B・C・D・A5）
- order     決めた案が、数え方と頻度の値の揺れで変わる割合
- model     遊び方の模型の仮定を変えたときの、決めた案の分かれ方
- supply    決めた案で作れる問題の総数と、言葉・答えの字の重なり
- ceiling   レベル5をもっと重くしたときの、気づける割合と作れる数
- lures     2つの漢字に合う字を条件に入れるときと入れないときの違い
- sounds    答えの字の読みが、4つの熟語で何通りに変わるか
- hidden    別案: 矢印の向きを伏せたとき
- expected  移植の期待値（wado_kaichin_difficulty.expected.json）を書き出す

言葉の範囲は3つ。
- 問題に使う語: wado_kaichin_common_words.tsv の判定 o
- 思い浮かべる語: 同じ一覧の x 以外（特徴はこれで数える）
- 正解と認める語: wado_kaichin_accepted_words.txt（答えが1字に決まるかはこれで確かめる）
"""
import bisect
import collections
import itertools
import json
import math
import random
import sys
from pathlib import Path

from wado_kaichin_vocabulary import links, load_judged, load_kanji_readings, load_words

SEED = 1350
HERE = Path(__file__).resolve().parent
JUDGED = load_judged()
ZIPF = {w: z for w, z, _, _ in JUDGED}
ACCEPTED = set((HERE / "wado_kaichin_accepted_words.txt").read_text(encoding="utf-8").split())
THOUGHT = {w for w, _, j, _ in JUDGED if j != "x"} & ACCEPTED
USABLE = {w for w, _, j, _ in JUDGED if j == "o"}
BIG = 999


class Lexicon:
    """思い浮かべる語から、漢字ごとの「続く字」「前に来る字」を、頻度の値の高い順（同じなら文字コード順）に並べる。"""

    def __init__(self, words, zipf):
        self.zipf = zipf
        after, before = links(words)
        self.table = {}
        for k, s in after.items():
            self.table[k, "a"] = sorted(s, key=lambda c: (-zipf[k + c], c))
        for k, s in before.items():
            self.table[k, "b"] = sorted(s, key=lambda c: (-zipf[c + k], c))
        self.sets = {k: frozenset(v) for k, v in self.table.items()}
        self.rank = {k: {c: i + 1 for i, c in enumerate(v)} for k, v in self.table.items()}

    def weight(self, clue, c):
        return self.zipf[clue[0] + c if clue[1] == "a" else c + clue[0]]


LEX = Lexicon(THOUGHT, ZIPF)
OK_AFTER, OK_BEFORE = links(ACCEPTED)
AFTER_O, BEFORE_O = links(USABLE)
CENTERS = sorted(c for c in set(AFTER_O) | set(BEFORE_O) if len(AFTER_O[c]) >= 2 and len(BEFORE_O[c]) >= 2)


def clues(p):
    return [(k, "a") for k in p[1]] + [(k, "b") for k in p[2]]


def unique(p):
    """正解と認める語の範囲で、答えが1字に決まるか。"""
    _, (a, b), (x, y) = p
    return len(OK_AFTER[a] & OK_AFTER[b] & OK_BEFORE[x] & OK_BEFORE[y]) == 1


def analyze(p, lex=LEX):
    """1問の特徴。答えの言葉が lex に無ければ None。"""
    cl, c = clues(p), p[0]
    sets = [lex.sets.get(k, frozenset()) for k in cl]
    if any(c not in s for s in sets):
        return None
    ranks = [lex.rank[k][c] for k in cl]
    fans = [len(s) for s in sets]
    count = collections.Counter(x for s in sets for x in s)
    order, fan = sorted(ranks), sorted(fans)
    return {
        "fan1": fan[0],
        "fan2": fan[1],
        "fanSum": sum(fan),
        "first": order[0],
        "second": order[1],
        "narrow": min(zip(fans, ranks))[1],
        "lure2": sum(v == 2 for v in count.values()),
        "lure3": sum(v == 3 for v in count.values()),
        "pairs": sum(len(a & b) > 1 for a, b in itertools.combinations(sets, 2)),
        "familiar": min(lex.weight(k, c) for k in cl),
    }


def make(n, seed=SEED, hard=0):
    """真ん中の字を一様に選び、左・上の2字と右・下の2字を選ぶ。hard は4語とも順番がこの値以上の語だけで作る。"""
    rng, made, seen = random.Random(seed), [], set()
    pool = []
    for c in CENTERS:
        left = sorted(k for k in BEFORE_O[c] if LEX.rank[k, "a"][c] >= hard)
        right = sorted(k for k in AFTER_O[c] if LEX.rank[k, "b"][c] >= hard)
        if len(left) >= 2 and len(right) >= 2:
            pool.append((c, left, right))
    for _ in range(n):
        c, left, right = rng.choice(pool)
        p = (c, tuple(sorted(rng.sample(left, 2))), tuple(sorted(rng.sample(right, 2))))
        if len(set(p[1] + p[2])) == 4 and p not in seen:
            seen.add(p)
            if unique(p):
                made.append((p, analyze(p)))
    return made


# ---- 遊び方の模型（仮定。人の測定ではない） ----

def recall_play(p, rng, power, limit, notice=0.9):
    """4つの漢字から代わる代わる思い浮かべる人。1つの漢字から浮かぶ字は limit 字まで。
    よく使う言葉ほど先に浮かびやすい（重みは 10^(power×頻度の値) で、1度浮かんだ字は出ない）。
    答えが浮かべば notice の割合で気づく。返り値は、気づくまでに浮かべた字の数。気づけなければ None。"""
    spots, lengths = [], []
    for k in clues(p):
        keys = {}
        for x in LEX.table[k]:
            keys[x] = power * LEX.weight(k, x) * math.log(10) - math.log(-math.log(rng.random()))
        mine = keys[p[0]]
        spots.append(1 + sum(v > mine for v in keys.values()))
        lengths.append(min(limit, len(keys)))
    hit = [s if s <= n and rng.random() < notice else BIG for s, n in zip(spots, lengths)]
    turn = min(hit)
    if turn == BIG:
        return None
    order = list(range(4))
    rng.shuffle(order)
    who = next(i for i in order if hit[i] == turn)
    return sum(min(n, turn - 1) for n in lengths) + sum(lengths[i] >= turn for i in order[: order.index(who) + 1])


PLAY_CACHE = {}


def play(p, power=0.7, limit=7, times=30):
    """(気づける割合, 気づくまでに浮かべた字の数の中央。気づけない回は上限の 4×limit と数える)"""
    key = (p, power, limit)
    if key not in PLAY_CACHE:
        rng = random.Random(f"{SEED}{key}")
        got = [recall_play(p, rng, power, limit) for _ in range(times)]
        steps = sorted(4 * limit if g is None else g for g in got)
        PLAY_CACHE[key] = (sum(g is not None for g in got) / times, steps[times // 2])
    return PLAY_CACHE[key]


# ---- 案 ----

def table(rows):
    """レベルごとの基準表。1つの漢字から続く字が答えだけの問題は、見比べる挑戦が無いので外す。"""
    def level_of(f):
        if f["fan1"] < 2:
            return None
        return next((lv for lv, row in rows.items() if all(a <= f[k] <= b for k, (a, b) in row.items())), None)
    return level_of


def band(key, *edges):
    return table({i: {key: e} for i, e in enumerate(edges, 1)})


# first: 4つのうち、答えがいちばん早く浮かぶ漢字での順番 / second: 2番目に早い漢字での順番
# fan1: 思い浮かぶ字がいちばん少ない漢字での、その字の数 / lure2: 4つのうちちょうど2つに合う、答えではない字の数
TWO_RANKS = {
    1: {"first": (1, 1), "second": (1, 2), "lure2": (0, 3)},
    2: {"first": (1, 1), "second": (3, 9), "lure2": (0, 6)},
    3: {"first": (2, 3), "second": (3, 12), "lure2": (1, 12)},
    4: {"first": (4, 6), "second": (5, 16), "lure2": (2, 16)},
    5: {"first": (8, 15), "second": (8, 20), "lure2": (3, BIG)},
}
FANS = {1: (2, 6), 2: (3, 9), 3: (5, 14), 4: (8, 20), 5: (12, BIG)}
STANDARD = {lv: {**row, "fan1": FANS[lv]} for lv, row in TWO_RANKS.items()}
adopted = table(STANDARD)

PLANS = {
    "A 思い浮かぶ字の最小": band("fan1", (2, 2), (3, 4), (5, 7), (8, 11), (12, BIG)),
    "B 答えが浮かぶ順番": band("first", (1, 1), (2, 2), (3, 4), (5, 7), (8, BIG)),
    "C 2つに合う字の数": band("lure2", (0, 0), (1, 2), (3, 5), (6, 10), (11, BIG)),
    "D 2つでは決まらない組": band("pairs", (0, 0), (1, 1), (2, 2), (3, 3), (4, 6)),
    "E A と C": table({
        1: {"fan1": (2, 2), "lure2": (0, 2)},
        2: {"fan1": (3, 4), "lure2": (1, 4)},
        3: {"fan1": (5, 7), "lure2": (2, 7)},
        4: {"fan1": (8, 11), "lure2": (4, 12)},
        5: {"fan1": (12, BIG), "lure2": (7, BIG)},
    }),
    "F 言葉のなじみ": band("familiar", (4, 9), (3.7, 3.999), (3.4, 3.699), (3.2, 3.399), (0, 3.199)),
    "G 順番2つと C": table(TWO_RANKS),
    "H 順番2つと A と C": adopted,
    "I 順番2つと A（C なし）": table({lv: {k: v for k, v in row.items() if k != "lure2"} for lv, row in STANDARD.items()}),
}


# ---- 道具 ----

def quant(xs, qs=(0.1, 0.5, 0.9)):
    xs = sorted(xs)
    return [xs[min(len(xs) - 1, int(len(xs) * q))] for q in qs]


def show(xs):
    return "/".join(f"{x:g}" for x in (round(v, 2) for v in quant(xs)))


def higher(lo, hi):
    """上のレベルの問題のほうが値が大きい割合（同じは半分）。50%なら分かれていない。"""
    lo = sorted(lo)
    return sum(bisect.bisect_left(lo, x) + bisect.bisect_right(lo, x) for x in hi) / 2 / len(lo) / len(hi)


def spearman(x, y):
    def ranks(a):
        order, out, i = sorted(range(len(a)), key=a.__getitem__), [0.0] * len(a), 0
        while i < len(order):
            j = i
            while j < len(order) and a[order[j]] == a[order[i]]:
                j += 1
            for k in order[i:j]:
                out[k] = (i + j - 1) / 2
            i = j
        return out

    rx, ry = ranks(x), ranks(y)
    m = (len(x) - 1) / 2
    sx, sy = sum((a - m) ** 2 for a in rx), sum((b - m) ** 2 for b in ry)
    return sum((a - m) * (b - m) for a, b in zip(rx, ry)) / math.sqrt(sx * sy) if sx and sy else float("nan")


_pool = []


def pool():
    """無作為な6万問と、順番が4以上・8以上の語だけの2万問ずつ。"""
    if not _pool:
        seen = set()
        for part in (make(60000), make(20000, SEED + 1, 4), make(20000, SEED + 2, 8)):
            for p, f in part:
                if p not in seen:
                    seen.add(p)
                    _pool.append((p, f))
    return _pool


def sample_levels(level_of, per=200):
    """レベルごとに per 問まで、同じ答えを5問までにして採る。"""
    out = {lv: [] for lv in range(1, 6)}
    used = collections.Counter()
    for p, f in pool():
        lv = level_of(f)
        if lv and len(out[lv]) < per and used[lv, p[0]] < 5:
            used[lv, p[0]] += 1
            out[lv].append((p, f))
    return out


def variants():
    """数え方の変種。意味を変えずに、思い浮かべる語の範囲と順番を変える。"""
    yield "問題に使う語だけで数える", Lexicon(USABLE, ZIPF)
    yield "固有名詞・重い題材を除いて数える", Lexicon({w for w, _, j, _ in JUDGED if j not in "xng"}, ZIPF)
    for sd in (0.1, 0.2, 0.3):
        rng = random.Random(SEED)
        yield f"頻度の値を標準偏差{sd}で揺らす", Lexicon(THOUGHT, {w: z + rng.gauss(0, sd) for w, z in ZIPF.items()})
    rng = random.Random(SEED)
    yield "問題に使わない語の半分を思い浮かべない", Lexicon({w for w in sorted(THOUGHT) if w in USABLE or rng.random() < 0.5}, ZIPF)


def moved(levels, level_of, lex):
    """レベルが変わった割合、2段以上変わった割合、どのレベルにも当たらなくなった割合"""
    n = change = far = out = 0
    for lv, part in levels.items():
        for p, _ in part:
            f = analyze(p, lex)
            new = f and level_of(f)
            n += 1
            out += not new
            change += bool(new) and new != lv
            far += bool(new) and abs(new - lv) >= 2
    return change / n, far / n, out / n


def narrow_only(part, limit=10):
    """いちばん続く字の少ない漢字1つだけを見て、よく使う言葉の順に limit 字まで全部入れる人。(当たる割合, 当たった問題で外れを入れた数)"""
    win = [f["narrow"] - 1 for _, f in part if f["narrow"] <= limit]
    return len(win) / len(part), quant(win) if win else None


# ---- サブコマンド ----

def sources():
    part = make(20000)
    keys = list(part[0][1])
    print("答えが1字の問題", len(part))
    for k in keys:
        print(k.ljust(9), quant([f[k] for _, f in part], (0.01, 0.1, 0.5, 0.9, 0.99, 1)))
    print("順位相関".ljust(9), *(k.rjust(8) for k in keys))
    for a in keys:
        print(a.ljust(9), *(f"{spearman([f[a] for _, f in part], [f[b] for _, f in part]):8.2f}" for b in keys))
    steps = [play(p)[1] for p, _ in part[:3000]]
    print("模型の「浮かべた字の数」との順位相関", {k: round(spearman([f[k] for _, f in part[:3000]], steps), 2) for k in keys})


def plans():
    noisy = dict(variants())["頻度の値を標準偏差0.2で揺らす"]
    for name, level_of in PLANS.items():
        levels = sample_levels(level_of)
        steps = {lv: [play(p)[1] for p, _ in part] for lv, part in levels.items()}
        print("\n" + name, "問題数", [len(x) for x in levels.values()], "答えの字", [len({p[0] for p, _ in x}) for x in levels.values()])
        print("  浮かべた字の数 10/50/90", *(show(s) for s in steps.values()))
        print("  上のレベルのほうが多い割合", *(f"{higher(steps[i], steps[i + 1]):.0%}" for i in range(1, 5)))
        flat = {lv: [play(p, 0)[1] for p, _ in part] for lv, part in levels.items()}
        print("  よく使う言葉ほど浮かびやすい、を仮定しないとき", *(f"{higher(flat[i], flat[i + 1]):.0%}" for i in range(1, 5)), "中央", [quant(x)[1] for x in flat.values()])
        print("  7字ずつで気づける割合（平均）", *(f"{sum(play(p)[0] for p, _ in x) / len(x):.0%}" for x in levels.values()))
        print("  1つの漢字だけ10字まで: 当たる割合・外れの数10/50/90", *(f"{a:.0%}・{b}" for a, b in map(narrow_only, levels.values())))
        print("  言葉のなじみ（4語の最小）", *(show([f["familiar"] for _, f in x]) for x in levels.values()))
        print("  頻度の値0.2の揺れ: 変わる/2段以上/当たらない", "/".join(f"{x:.0%}" for x in moved(levels, level_of, noisy)))


def adopted_report():
    levels = sample_levels(adopted, 300)
    kana = {k: min(len(r) for r in a + b) for k, _, a, b in load_kanji_readings()}
    for k in ("first", "second", "lure2", "lure3", "pairs", "fan1", "fan2", "fanSum", "familiar"):
        print(k.ljust(9), *(f"L{lv} {show([f[k] for _, f in x])}" for lv, x in levels.items()))
    print("問題数", [len(x) for x in levels.values()], "答えの字", [len({p[0] for p, _ in x}) for x in levels.values()])
    steps = {lv: [play(p)[1] for p, _ in x] for lv, x in levels.items()}
    print("浮かべた字の数", *(show(s) for s in steps.values()))
    print("上のレベルのほうが多い割合", *(f"{higher(steps[i], steps[i + 1]):.0%}" for i in range(1, 5)))
    print("7字ずつで気づける割合", *(f"{sum(play(p)[0] for p, _ in x) / len(x):.0%}" for x in levels.values()))
    for limit in (7, 10, BIG):
        print(f"1つの漢字だけ{limit}字まで: 当たる割合・外れの数10/50/90", *(f"{a:.0%}・{b}" for a, b in (narrow_only(x, limit) for x in levels.values())))
    often = {c: i for i, c in enumerate(sorted(CENTERS, key=lambda c: (-len(BEFORE_O[c]) * len(AFTER_O[c]), c)))}
    print("よく真ん中になる字から順に入れる: 外れの数", *(show([often[p[0]] for p, _ in x]) for x in levels.values()))
    print("答えの読みの短さ（かなの数）", *(show([kana[p[0]] for p, _ in x]) for x in levels.values()))
    every = [(lv, p, f) for lv, x in levels.items() for p, f in x]
    for k in ("first", "second", "lure2"):
        print("順位相関", k, "と読みの長さ（レベルごと）", *(f"{spearman([f[k] for _, f in x], [kana[p[0]] for p, _ in x]):.2f}" for x in levels.values()),
              "| レベル", f"{spearman([f[k] for _, _, f in every], [lv for lv, _, _ in every]):.2f}",
              "| なじみ", f"{spearman([f[k] for _, _, f in every], [f['familiar'] for _, _, f in every]):.2f}")
    print("順位相関 first と lure2", *(f"{spearman([f['first'] for _, f in x], [f['lure2'] for _, f in x]):.2f}" for x in levels.values()),
          "全体", f"{spearman([f['first'] for _, _, f in every], [f['lure2'] for _, _, f in every]):.2f}")
    print("順位相関 レベルとなじみ", f"{spearman([lv for lv, _, _ in every], [f['familiar'] for _, _, f in every]):.2f}")
    same = {lv: [play(p)[1] for p, f in x if 3.1 <= f["familiar"] < 3.4] for lv, x in levels.items()}
    print("なじみが3.1〜3.4の問題だけで、上のレベルのほうが多い割合", *(f"{higher(same[i], same[i + 1]):.0%}" for i in range(1, 5)), [len(x) for x in same.values()])
    for lv, x in levels.items():
        ordered = sorted(x, key=lambda q: play(q[0])[1])
        pick = ordered[:2] + ordered[len(x) // 2 : len(x) // 2 + 4] + ordered[-2:]
        print(f"L{lv} 軽い2・中ほど4・重い2:", " / ".join(f"{p[1][0]}□ {p[1][1]}□ □{p[2][0]} □{p[2][1]}={p[0]}({f['first']},{f['second']},{f['lure2']})" for p, f in pick))


def order():
    levels = sample_levels(adopted, 300)
    for name, lex in variants():
        print(name, "変わる/2段以上/どのレベルにも当たらない", "/".join(f"{x:.1%}" for x in moved(levels, adopted, lex)),
              "| レベルごとの2段以上", *(f"{moved({lv: x}, adopted, lex)[1]:.0%}" for lv, x in levels.items()))


def model():
    levels = sample_levels(adopted)
    for power in (0, 0.3, 0.7, 1.0):
        for limit in (4, 7, 12):
            steps = {lv: [play(p, power, limit)[1] for p, _ in x] for lv, x in levels.items()}
            print(f"重み{power} 1つの漢字から{limit}字", "中央", [quant(s)[1] for s in steps.values()],
                  "分かれ方", *(f"{higher(steps[i], steps[i + 1]):.0%}" for i in range(1, 5)),
                  "気づける", *(f"{sum(play(p, power, limit)[0] for p, _ in x) / len(x):.0%}" for x in levels.values()))


def supply():
    """組み合わせをすべて数える。"""
    total, states = collections.Counter(), collections.Counter()
    found = collections.defaultdict(lambda: collections.defaultdict(list))
    for c in CENTERS:
        for left in itertools.combinations(sorted(BEFORE_O[c]), 2):
            for right in itertools.combinations(sorted(AFTER_O[c]), 2):
                p = (c, left, right)
                if len(set(left + right)) < 4:
                    states["同じ字が2か所"] += 1
                elif not unique(p):
                    states["答えが1字に決まらない"] += 1
                else:
                    f = analyze(p)
                    lv = adopted(f)
                    if lv:
                        total[lv] += 1
                        found[lv][c].append((left, right))
                    else:
                        states["続く字が1字だけの漢字がある" if f["fan1"] < 2 else "どのレベルにも当たらない"] += 1
    print(dict(states))
    rng = random.Random(SEED)
    for lv in range(1, 6):
        kept_by = {}
        for share in (0, 1):
            kept_by[share] = []
            for c in sorted(found[lv]):
                kept = []
                for left, right in rng.sample(found[lv][c], min(2000, len(found[lv][c]))):
                    s = {(k, 0) for k in left} | {(k, 1) for k in right}
                    if all(len(s & t) <= share for t in kept):
                        kept.append(s)
                kept_by[share].append(len(kept))
        print(f"L{lv} 全部 {total[lv]} 答えの字 {len(found[lv])} 言葉を使い回さない {sum(kept_by[0])} 2問で同じ言葉は1つまで {sum(kept_by[1])}",
              "同じ答えを1・2・3・5問まで（言葉を使い回さない）", [sum(min(m, n) for n in kept_by[0]) for m in (1, 2, 3, 5)])


def ceiling():
    """レベル5の条件のうち、順番の下限だけを上げる。組み合わせはすべて数える。"""
    for low in (8, 10, 12):
        rule = {**STANDARD[5], "first": (low, 19), "second": (low, 25)}
        found, once, every = {}, 0, []
        for c in CENTERS:
            left = [k for k in sorted(BEFORE_O[c]) if LEX.rank[k, "a"][c] >= low]
            right = [k for k in sorted(AFTER_O[c]) if LEX.rank[k, "b"][c] >= low]
            good = []
            for a in itertools.combinations(left, 2):
                for b in itertools.combinations(right, 2):
                    q = (c, a, b)
                    if len(set(a + b)) == 4 and unique(q):
                        f = analyze(q)
                        if all(x <= f[k] <= y for k, (x, y) in rule.items()):
                            good.append(q)
            if good:
                found[c] = len(good)
                every += random.Random(SEED).sample(good, min(3, len(good)))
                used = set()
                for q in random.Random(SEED).sample(good, min(2000, len(good))):
                    s = {(k, 0) for k in q[1]} | {(k, 1) for k in q[2]}
                    if not s & used:
                        used |= s
                        once += 1
        print(f"順番{low}以上 全部 {sum(found.values())} 答えの字 {len(found)} 言葉を使い回さない {once}",
              f"7字ずつで気づける割合 {sum(play(q)[0] for q in every) / len(every):.0%} 12字ずつ {sum(play(q, 0.7, 12)[0] for q in every) / len(every):.0%}")


def lures():
    for name in ("H 順番2つと A と C", "I 順番2つと A（C なし）"):
        levels = sample_levels(PLANS[name], 300)
        print(name, "2つに合う字", *(show([f["lure2"] for _, f in x]) for x in levels.values()),
              "| 2つに合ったら入れる人の外れの数（平均）", *(f"{sum((f['lure2'] + f['lure3']) / 2 for _, f in x) / len(x):.1f}" for x in levels.values()),
              "| L5で2つに合う字が2以下", f"{sum(f['lure2'] <= 2 for _, f in levels[5]) / len(levels[5]):.0%}")


def sounds():
    """濁りと「っ」の変化を戻し、熟語の読みの頭か終わりに当たる、答えの字の読みを選ぶ。"""
    plain = str.maketrans("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ")
    word_reading = {w: r[0] for w, _, r in load_words()}
    single = {k: a for k, _, a, _ in load_kanji_readings()}

    def sound(word, c):
        r, best = word_reading.get(word), None
        for x in single[c]:
            shapes = {x.translate(plain)} | ({x[:-1].translate(plain) + "っ"} if len(x) > 1 else set())
            part = (r or "").translate(plain)
            if any(part.startswith(t) if word[0] == c else part.endswith(t) for t in shapes) and len(x) > len(best or ""):
                best = x
        return best

    for lv, part in sample_levels(adopted, 300).items():
        kinds, skipped = collections.Counter(), 0
        for p, _ in part:
            got = [sound(k + p[0] if d == "a" else p[0] + k, p[0]) for k, d in clues(p)]
            if None in got:
                skipped += 1
            else:
                kinds[len(set(got))] += 1
        n = sum(kinds.values())
        print(f"L{lv} 読みの種類の数", {k: f"{kinds[k] / n:.0%}" for k in sorted(kinds)}, "読みが決められない問題", skipped)


def hidden():
    """矢印の向きを伏せ、各漢字が1字目でも2字目でもよいとしたとき。"""
    both = lambda k: LEX.sets.get((k, "a"), frozenset()) | LEX.sets.get((k, "b"), frozenset())
    for lv, part in sample_levels(adopted).items():
        one, fan = 0, []
        for p, _ in part:
            s = [both(k) for k, _ in clues(p)]
            one += len(s[0] & s[1] & s[2] & s[3]) == 1
            fan.append(min(map(len, s)))
        print(f"L{lv} 答えが1字のまま {one / len(part):.0%} 思い浮かぶ字の最小 {show([f['fan1'] for _, f in part])} → {show(fan)}")


def expected():
    row = lambda p: {"answer": p[0], "left": list(p[1]), "right": list(p[2])}
    levels = sample_levels(adopted, 40)
    none = [q for q in pool()[:2000] if adopted(q[1]) is None][:40]
    rng, bad = random.Random(SEED), set()
    while len(bad) < 20:
        c = rng.choice(CENTERS)
        p = (c, tuple(sorted(rng.sample(sorted(BEFORE_O[c]), 2))), tuple(sorted(rng.sample(sorted(AFTER_O[c]), 2))))
        if len(set(p[1] + p[2])) == 4 and not unique(p):
            bad.add(p)
    head = {"seed": SEED, "fan1Minimum": 2, "standard": {str(lv): {k: list(v) for k, v in r.items()} for lv, r in STANDARD.items()}}
    lines = lambda rows: ",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in rows)
    good = [{**row(p), "level": adopted(f), **f} for p, f in [q for x in levels.values() for q in x] + none]
    text = json.dumps(head, ensure_ascii=False, indent=2)[:-2]
    text += f',\n  "problems": [\n{lines(good)}\n  ],\n  "notUnique": [\n{lines([row(p) for p in sorted(bad)])}\n  ]\n}}\n'
    json.loads(text)
    path = HERE / "wado_kaichin_difficulty.expected.json"
    path.write_text(text, encoding="utf-8")
    print(path.name, len(good), "問", len(bad), "問")


if __name__ == "__main__":
    {"adopted": adopted_report}.get(sys.argv[1], globals().get(sys.argv[1]))()
