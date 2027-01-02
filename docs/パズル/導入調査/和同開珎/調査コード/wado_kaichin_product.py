"""決めた案を製品へ渡す一覧と期待値を書き出し、製品の問題集を、頻度の値を使う量で測る。標準ライブラリだけで動く。

使い方: python3 wado_kaichin_product.py <サブコマンド>
- lists      製品の生成が読む一覧（accepted-words.txt・recall-words.txt・problem-words.txt・ten-stroke-kanji.txt）を書き出す
- reference  製品のテストが読む期待値（research-reference.json）を書き出す
- pool       製品の問題集（problem-pool.json）の、遊び方の模型での分かれ方・なじみ・数え方での揺れ・代表の問題

調査の後に足した熟語（wado_kaichin_added_words.tsv）と、見慣れない熟語の一覧（製品の wide-words.txt）を、調査の一覧に重ねて数える。
頻度の値は、製品へ渡すファイルには書かない。
"""
import collections
import itertools
import json
import sys
from pathlib import Path

import wado_kaichin_difficulty as D
import wado_kaichin_supply as S

PROBLEM = D.HERE.parents[4] / "frontend/src/games/wado-kaichin/problem"
GENERATION = PROBLEM / "generation"
# 候補の数を突き合わせる答えの字。よく真ん中になる字から、めったにならない字まで
COUNTED = "人定水過温球宿"

ADDED = [r.split("\t") for r in (D.HERE / "wado_kaichin_added_words.tsv").read_text(encoding="utf-8").splitlines()[1:]]
D.ACCEPTED |= {w for w, _ in ADDED}
RECALLED = [(w, float(z)) for w, z in ADDED if z]
D.ZIPF.update(RECALLED)
D.THOUGHT |= {w for w, _ in RECALLED}
D.JUDGED += [(w, z, "d", "") for w, z in RECALLED]
D.LEX.__init__(D.THOUGHT, D.ZIPF)
WIDE = set((GENERATION / "wide-words.txt").read_text(encoding="utf-8").split())
# 答えが1字に決まるかは、見慣れない熟語も入れて確かめる
D.OK_AFTER, D.OK_BEFORE = D.links(D.ACCEPTED | WIDE)

# 調査の案ではレベル5に上限が無い。製品の判定に合わせる
D.STANDARD[5].update(lure2=(3, 20), fan1=(12, 30))
D.adopted = D.table(D.STANDARD)


def usable():
    return sorted(w for w, (j, _) in S.second_reader().items() if j == "o")


def write(name, text):
    (GENERATION / name).write_text(text, encoding="utf-8")
    print(name, len(text.splitlines()), "行")


def lists():
    """並びは、頻度の値の高い順（同じなら文字コード順）。漢字ごとに抜き出しても、調査の「続く字」と同じ順になる。"""
    write("accepted-words.txt", "\n".join(sorted(D.ACCEPTED)) + "\n")
    recall = sorted(D.THOUGHT, key=lambda w: (-D.ZIPF[w], w))
    write("recall-words.txt", "\n".join(recall) + "\n")
    write("problem-words.txt", "\n".join(usable()) + "\n")
    rows = (D.HERE / "wado_kaichin_ten_strokes.tsv").read_text(encoding="utf-8").splitlines()[1:]
    many = sorted(k for k, n in (r.split("\t") for r in rows) if n == "1")
    write("ten-stroke-kanji.txt", "\n".join("".join(many[i : i + 40]) for i in range(0, len(many), 40)) + "\n")


def reference():
    """調査の240問と、答えが1字に決まらない20問を、今の一覧で測り直す。1字に決まらなくなった問題は notUnique に移す。"""
    source = json.loads((D.HERE / "wado_kaichin_difficulty.expected.json").read_text(encoding="utf-8"))
    given = [(q["answer"], tuple(q["left"]), tuple(q["right"])) for q in source["problems"] + source["notUnique"]]
    row = lambda p: "".join(p[1] + p[2])
    measured = [(p, D.analyze(p)) for p in given if D.unique(p)]
    keys = ("first", "second", "narrow", "fan1", "lure2", "lure3", "pairs")
    words = set(usable())
    counts = {}
    for c in COUNTED:
        left = [k for k in sorted(D.BEFORE_O[c]) if k + c in words]
        right = [k for k in sorted(D.AFTER_O[c]) if c + k in words]
        found = collections.Counter()
        for a in itertools.combinations(left, 2):
            for b in itertools.combinations(right, 2):
                p = (c, a, b)
                if len(set(a + b)) == 4 and D.unique(p):
                    found[D.adopted(D.analyze(p))] += 1
        counts[c] = [found[lv] for lv in D.STANDARD]
    lines = lambda rows: ",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in rows)
    each = ",\n".join(f'    "{c}": {json.dumps(n)}' for c, n in counts.items())
    about = (
        "導入調査の調査コード wado_kaichin_product.py が、wado_kaichin_difficulty.expected.json の問題を今の一覧で測り直した期待値。"
        "problems は、答え・まわりの4字（左・上・右・下）・レベル（どのレベルにも入らなければ null）・"
        "答えの順番の最小・2番目・続く字がいちばん少ない漢字での順番・続く字の数の最小・2つに合う字・3つに合う字・漢字2つでは決まらない組。"
        "notUnique は、答えが1字に決まらない4字。candidateCounts は、答えの字ごとの、レベル1〜5の候補の数。"
    )
    write("research-reference.json", "{\n" + f'  "about": {json.dumps(about, ensure_ascii=False)},\n  "problems": [\n'
          + lines([p[0], row(p), D.adopted(f), *(f[k] for k in keys)] for p, f in measured)
          + '\n  ],\n  "notUnique": [\n' + lines(row(p) for p in given if not D.unique(p))
          + f'\n  ],\n  "candidateCounts": {{\n{each}\n  }}\n}}\n')


def product():
    """製品の問題集。まわりの4字から、正解と認める語の範囲で答えを求める。"""
    levels = json.loads((PROBLEM / "problem-pool.json").read_text(encoding="utf-8"))["levels"]
    out = {}
    for lv, rows in levels.items():
        out[int(lv)] = part = []
        for around, *_ in rows:
            a, b, x, y = around
            (c,) = D.OK_AFTER[a] & D.OK_AFTER[b] & D.OK_BEFORE[x] & D.OK_BEFORE[y]
            p = (c, (a, b), (x, y))
            part.append((p, D.analyze(p)))
    return out


def pool():
    levels = product()
    print("問題数", [len(x) for x in levels.values()], "分類が同じ", all(D.adopted(f) == lv for lv, x in levels.items() for _, f in x))
    steps = {lv: [D.play(p)[1] for p, _ in x] for lv, x in levels.items()}
    flat = {lv: [D.play(p, 0)[1] for p, _ in x] for lv, x in levels.items()}
    print("浮かべた字の数", *(D.show(s) for s in steps.values()))
    print("上のレベルのほうが多い割合", *(f"{D.higher(steps[i], steps[i + 1]):.0%}" for i in range(1, 5)),
          "| よく使う言葉ほど浮かびやすいと仮定しない", *(f"{D.higher(flat[i], flat[i + 1]):.0%}" for i in range(1, 5)))
    print("7字ずつで気づける割合", *(f"{sum(D.play(p)[0] for p, _ in x) / len(x):.0%}" for x in levels.values()))
    print("なじみ（4語の最小）", *(D.show([f["familiar"] for _, f in x]) for x in levels.values()),
          "レベルとの順位相関", f"{D.spearman([lv for lv, x in levels.items() for _ in x], [f['familiar'] for x in levels.values() for _, f in x]):.2f}")
    same = {lv: [D.play(p)[1] for p, f in x if 3.1 <= f["familiar"] < 3.4] for lv, x in levels.items()}
    print("なじみが3.1〜3.4の問題だけで", *(f"{D.higher(same[i], same[i + 1]):.0%}" for i in range(1, 5)), [len(x) for x in same.values()])
    kana = {k: min(len(r) for r in a + b) for k, _, a, b in D.load_kanji_readings()}
    print("答えの読みの短さとの順位相関", {k: [round(D.spearman([f[k] for _, f in x], [kana[p[0]] for p, _ in x]), 2) for x in levels.values()] for k in ("first", "second", "fan1", "lure2")})
    print("順位相関 first と lure2", *(f"{D.spearman([f['first'] for _, f in x], [f['lure2'] for _, f in x]):.2f}" for x in levels.values()),
          "first と fan1", *(f"{D.spearman([f['first'] for _, f in x], [f['fan1'] for _, f in x]):.2f}" for x in levels.values()))
    often = {c: i for i, c in enumerate(sorted(D.CENTERS, key=lambda c: (-len(D.BEFORE_O[c]) * len(D.AFTER_O[c]), c)))}
    print("よく真ん中になる字から順に入れる: 外れの数", *(D.show([often[p[0]] for p, _ in x]) for x in levels.values()))
    for name, lex in D.variants():
        print(name, "変わる/2段以上/どのレベルにも当たらない", "/".join(f"{x:.1%}" for x in D.moved(levels, D.adopted, lex)))
    print("番号と重さの順位相関", *(f"{D.spearman(list(range(len(s))), s):.2f}" for s in steps.values()))
    for lv, x in levels.items():
        ordered = sorted(x, key=lambda q: (D.play(q[0])[1], q[0]))
        pick = ordered[:3] + ordered[len(x) // 2 : len(x) // 2 + 6] + ordered[-3:]
        print(f"L{lv} 軽い3・中ほど6・重い3:", " / ".join(f"{''.join(p[1] + p[2])}={p[0]}({f['first']},{f['second']},{f['fan1']},{f['lure2']})" for p, f in pick))


if __name__ == "__main__":
    {"pool": pool, "lists": lists, "reference": reference}[sys.argv[1]]()
