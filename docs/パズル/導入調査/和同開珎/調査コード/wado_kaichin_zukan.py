"""和同開珎の図鑑の「問題の特徴」の計測。標準ライブラリだけで動く。seed 1350。

使い方: python3 wado_kaichin_zukan.py <サブコマンド> <画数の表>

spread    案ごとに、レベルの中で値が分かれるか（値の種類と、いちばん多い値の割合）
copy      難易度の写しにならないか（レベル、模型の「思い浮かべる字の数」、難易度の条件の量との順位相関）
overlap   案どうしの重なり（レベルの中の順位相関）
robust    採る特徴を、別の選び方の問題と、画数の数え違いがあるときで測り直す
leak      図鑑で漢字を何字見せると、始める前に答えがどこまで分かるか
expected  移植の期待値 wado_kaichin_zukan.expected.json を書く

問題は wado_kaichin_difficulty.py の決めた分け方で、各レベル300問（同じ答えは5問まで）。
画数の表は kanji-data の kanji.json（{"漢字": {"strokes": 画数}}）。リポジトリには置かない。取得元は https://github.com/davidluzgouveia/kanji-data 。
採った特徴（10画以上）だけなら、同じ値を wado_kaichin_ten_strokes.tsv に持つ。
"""
import collections
import itertools
import json
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
import wado_kaichin_difficulty as D

HERE = Path(__file__).resolve().parent
LEVELS = (1, 2, 3, 4, 5)
STROKES = {k: v["strokes"] for k, v in json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")).items()}
READINGS = D.load_kanji_readings()
GRADE = {k: int(g) for k, g, _, _ in READINGS}
OKURIGANA = {k for k, _, _, okurigana in READINGS if okurigana}
GROUPS = {
    "数": set("一二三四五六七八九十百千万億半"),
    "向きと場所": set("上下左右東西南北前後内外中表裏横"),
    "自然": set("日月火水木土山川海空天雨雪風星花草林森石田池地野原谷島岩砂光雲氷波湖河"),
    "体": set("目耳口手足体頭首顔毛血骨歯舌鼻腹胸腰背肩心肉皮指"),
}


def counter(test):
    return lambda c: sum(test(k) for k in c)


# 始めたときの4つの漢字だけで決まる案。値はどれも数
FEATURES = {
    **{f"{n}画以上": counter(lambda k, n=n: STROKES[k] >= n) for n in (9, 10, 11, 12)},
    "5画以下": counter(lambda k: STROKES[k] <= 5),
    "画数の合計": lambda c: sum(STROKES[k] for k in c),
    "いちばん多い画数": lambda c: max(STROKES[k] for k in c),
    "中学校からの漢字": counter(lambda k: GRADE[k] > 6),
    "小学1・2年の漢字": counter(lambda k: GRADE[k] <= 2),
    "小学1〜3年の漢字": counter(lambda k: GRADE[k] <= 3),
    "送りがなの付く漢字": counter(lambda k: k in OKURIGANA),
    **{f"{name}の漢字": counter(lambda k, s=s: k in s) for name, s in GROUPS.items()},
    "漢字どうしの熟語": lambda c: sum(a + b in D.USABLE for a, b in itertools.permutations(c, 2)),
}
CHOSEN = "10画以上"


def around(p):
    return p[1] + p[2]


def column(part, name):
    return [FEATURES[name](around(p)) for p, _ in part]


def most(values):
    return max(collections.Counter(values).values()) / len(values)


def rhos(part, name):
    """模型の「思い浮かべる字の数」、答えの順番の最小、続く字の最小、2つに合う字との順位相関"""
    xs = column(part, name)
    return [D.spearman(xs, ys) for ys in ([D.play(p)[1] for p, _ in part], *([f[k] for _, f in part] for k in ("first", "fan1", "lure2")))]


def level_rho(levels, name):
    return D.spearman([v for lv in LEVELS for v in column(levels[lv], name)], [lv for lv in LEVELS for _ in levels[lv]])


def spread(levels):
    for name in FEATURES:
        cells = []
        for lv in LEVELS:
            xs = column(levels[lv], name)
            c = collections.Counter(xs)
            kinds = "/".join(str(c[v]) for v in range(5)) if max(c) <= 4 else f"{len(c)}種類"
            cells.append(f"L{lv} {kinds} 最多{most(xs):.0%}")
        print(name, "|", " | ".join(cells))


def copy(levels):
    for name in FEATURES:
        table = [rhos(levels[lv], name) for lv in LEVELS]
        print(name, f"| レベル {level_rho(levels, name):+.2f}", *(
            f"| {label} " + " ".join(f"{row[i]:+.2f}" for row in table)
            for i, label in enumerate(("思い浮かべる字の数", "順番", "続く字", "2つに合う字"))))


def overlap(levels):
    for a, b in itertools.combinations(FEATURES, 2):
        r = [D.spearman(column(levels[lv], a), column(levels[lv], b)) for lv in LEVELS]
        print(a, "×", b, " ".join(f"{x:+.2f}" for x in r))


def strict_levels(seed, limit=300):
    """同じ熟語を使い回さず、同じ答えを2問までにして選ぶ。"""
    rows = list(D.pool())
    random.Random(seed).shuffle(rows)
    out, used, words = {lv: [] for lv in LEVELS}, collections.Counter(), {lv: set() for lv in LEVELS}
    for p, f in rows:
        lv = D.adopted(f)
        mine = {k + p[0] for k in p[1]} | {p[0] + k for k in p[2]}
        if lv and len(out[lv]) < limit and used[lv, p[0]] < 2 and not mine & words[lv]:
            used[lv, p[0]] += 1
            words[lv] |= mine
            out[lv].append((p, f))
    return out


def robust(levels):
    def line(label, rows):
        print(label, "問題数", [len(rows[lv]) for lv in LEVELS], "最多", *(f"{most(column(rows[lv], CHOSEN)):.0%}" for lv in LEVELS),
              f"| レベル {level_rho(rows, CHOSEN):+.2f} | 思い浮かべる字の数", *(f"{rhos(rows[lv], CHOSEN)[0]:+.2f}" for lv in LEVELS))

    for seed in range(D.SEED, D.SEED + 5):
        line(f"熟語を使い回さない seed {seed}", strict_levels(seed))
    original = dict(STROKES)
    rng = random.Random(D.SEED)
    for k in sorted(original):
        STROKES[k] = original[k] + (rng.choice((-1, 1)) if rng.random() < 0.05 else 0)
    line("5%の漢字の画数が1ずれる", levels)
    STROKES.update(original)


def leak(levels):
    """見せる字数ごとに、全部の見せ方を均等に数える。続く字は、思い浮かべる語のよく使う順。"""
    for shown in (1, 2, 3, 4):
        for lv in LEVELS:
            n = one = 0
            hit = {3: 0, 7: 0}
            for p, _ in levels[lv]:
                for cl in itertools.combinations(D.clues(p), shown):
                    n += 1
                    fit = frozenset.intersection(*(D.LEX.sets[k] for k in cl))
                    one += len(fit) == 1
                    order = sorted(fit, key=lambda c: (-sum(D.LEX.weight(k, c) for k in cl), c))
                    for m in hit:
                        hit[m] += p[0] in order[:m]
            print(f"{shown}字見せる L{lv} 合う字が答えだけ {one / n:.0%} 合う字の上位3つに答え {hit[3] / n:.0%} 上位7つ {hit[7] / n:.0%}")
    for lv in LEVELS:
        worst = [max(D.LEX.rank[k][p[0]] for k in D.clues(p)) for p, _ in levels[lv]]
        print(f"答えがいちばん浮かびにくい1字だけを見せる L{lv} 上位3つ {sum(w <= 3 for w in worst) / len(worst):.0%} 上位7つ {sum(w <= 7 for w in worst) / len(worst):.0%}")


def expected(levels):
    rows = [{"answer": p[0], "left": list(p[1]), "right": list(p[2]), "level": lv, "tenOrMoreStrokeKanjiCount": FEATURES[CHOSEN](around(p))}
            for lv in LEVELS for p, _ in levels[lv][:40]]
    body = ",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in rows)
    text = f'{{\n  "seed": {D.SEED},\n  "problems": [\n{body}\n  ]\n}}\n'
    json.loads(text)
    path = HERE / "wado_kaichin_zukan.expected.json"
    path.write_text(text, encoding="utf-8")
    print(path.name, len(rows), "問")


if __name__ == "__main__":
    globals()[sys.argv[1]](D.sample_levels(D.adopted, 300))
