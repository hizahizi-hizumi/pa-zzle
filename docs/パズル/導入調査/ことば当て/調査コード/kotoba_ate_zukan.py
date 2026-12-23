"""ことば当ての「図鑑と問題の特徴」の調査。始めたときの盤面（最初の1語とその色）から数えられる特徴を比べる。

使い方（標準ライブラリだけ。4並列）:
  python3 kotoba_ate_zukan.py measure                    kotoba_ate_difficulty.py の options と place で置いた4文字の1000問で測る（約1分）
  python3 kotoba_ate_zukan.py expected                   移植の期待値 kotoba_ate_zukan.expected.json を書く

途中の結果は、環境変数 KOTOBA_CACHE のディレクトリ（既定 /tmp）から読む。
"""
import collections
import json
import statistics as st
import sys

import kotoba_ate_difficulty as D

# 特徴の案: 最初の1語と色だけから求まるもの
FEATURES = {
    "場所も合う文字": lambda o, m: m.count(2),
    "場所が違う文字": lambda o, m: m.count(1),
    "色の付いた文字": lambda o, m: len(m) - m.count(0),
    "最初の1語の文字の種類": lambda o, m: len(set(o)),
    "小さい文字": lambda o, m: sum(c in "ぁぃぅぇぉっゃゅょ" for c in o),
    "先頭の文字に色（1/0）": lambda o, m: int(m[0] > 0),
    "のばす音（1/0）": lambda o, m: int("ー" in o),
}
READING = ("残る言葉 n", "かたまり T", "思い付いた順の平均", "目安の回数")


def job(item):
    """1問の読みの量。思い付いた順の人は30回の平均"""
    people = D.PEOPLE
    opener, answer, t, n, target = item
    a, o = people.index[answer], people.index[opener]
    mask = D.make(people, a, [o])
    rng = D.random.Random(f"{D.SEED}-{answer}")
    return n, t, st.mean(D.naive(people, mask, a, rng) for _ in range(30)), target


def spread(values):
    """値ごとの問題の数と、最も多い値の割合"""
    c = collections.Counter(values)
    return f"{dict(sorted(c.items()))} 最多{max(c.values()) / len(values):.0%}"


def cmd_measure():
    levels = json.loads((D.CACHE / "kotoba_ate_set_4.json").read_text(encoding="utf-8"))
    data = {"levels": dict(sorted(levels.items()))}
    D.ready_form(4)
    everything = collections.defaultdict(list)
    table = {}
    for lv, items in data["levels"].items():
        marks = [D.digits(D.judge(o, a), 4) for o, a, *_ in items]
        table[lv] = {name: [f(x[0], m) for x, m in zip(items, marks)] for name, f in FEATURES.items()}
        table[lv].update(zip(READING, map(list, zip(*D.run(job, items)))))
        for name, v in table[lv].items():
            everything[name] += v
        everything["レベル"] += [int(lv)] * len(items)
    for lv, t in table.items():
        print(f"## L{lv} {len(data['levels'][lv])}問")
        for name in FEATURES:
            print(f"  {name}: {spread(t[name])} | 読みの量との順位相関", *[f"{r} {D.spearman(t[name], t[r]):+.2f}" for r in READING])
        names = ["場所も合う文字", "場所が違う文字", "色の付いた文字"]
        print("  特徴どうし", *[f"{a}×{b} {D.spearman(t[a], t[b]):+.2f}" for i, a in enumerate(names) for b in names[i + 1:]])
        for name in names:
            print(f"  {name}の値ごとの、思い付いた順の平均と n の中央値", {v: (sum(x == v for x in t[name]), round(st.median(y for x, y in zip(t[name], t[READING[2]]) if x == v), 1),
                                                       st.median(y for x, y in zip(t[name], t[READING[0]]) if x == v)) for v in sorted(set(t[name]))})
    print("全レベルを通した、レベルとの順位相関", *[f"{name} {D.spearman(everything[name], everything['レベル']):+.2f}" for name in FEATURES])
    firsts = collections.Counter(x[0][0] for v in data["levels"].values() for x in v)
    print("最初の1語の種類", len({x[0] for v in data["levels"].values() for x in v}), "頭の文字の種類", len(firsts), firsts.most_common(4))


def cmd_expected():
    """難易度の期待値の400組から、採られた組の特徴の値を書く"""
    source = json.loads((D.HERE / "kotoba_ate_difficulty.expected.json").read_text(encoding="utf-8"))["results"]
    out = [{"opener": r["opener"], "answer": r["answer"], "level": r["level"], "marks": r["marks"]} for r in source if r["level"]]
    for r in out:
        r["placed"], r["misplaced"] = r["marks"].count(2), r["marks"].count(1)
    path = D.HERE / "kotoba_ate_zukan.expected.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(path, len(out))


if __name__ == "__main__":
    name, *rest = sys.argv[1:]
    globals()["cmd_" + name](*rest)
