#!/usr/bin/env python3
"""テントと木（ゲーム ID tents）の図鑑と問題の特徴の観点の調査コード。

始めたときの盤面（木の置き方と外の数字）だけから求まる特徴の案を比べる。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。生成・分析・レベル分け（案I）は tents_difficulty.py を import して使う。

コマンド
  gen       木の数を1本きざみで巡回して候補を作り、レベルに当たった問題だけを JSONL に書く
  measure   案ごとに、レベルの中の分かれ方・特徴どうしの順位相関・読みの量との順位相関を出す
  width     採る特徴と比べた特徴を、まとめる幅ごとに、1レベル N 問を抜き出して選択肢の数と偏りを出す
  expected  採る特徴の移植の期待値を書き出す

数値の再現（gen は1コアで1本 1〜15分）
  gen --level 1 --cands 200000 --seed0 200000000000 --out y1
  gen --level 2 --cands 180000 --seed0 300000000000 --out y2
  gen --level 3 --cands 700000 --seed0 400000000000 --out y3
  gen --level 4 --cands 400000 --seed0 500000000000 --out y4
  gen --level 5 --cands 600000 --seed0 600000000000 --out y5a ／ --seed0 700000000000 --out y5b
  measure --all --inp y1 y2 y3 y4 y5a y5b
  measure --all --inp a1 a2 a3 a4 --add 3 c1 c2 c3 c4 --add 5 b1 b2 b3 b4      難易度の観点の候補（木の密度が4通り）での確かめ。
                                                                             a・b・c は tents_difficulty.py の冒頭の手順で作る
  width --inp y1 y2 y3 y4 y5a y5b
  expected --inp y1 y2 y3 y4 y5a y5b --out tents_zukan.expected.json
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import tents_difficulty as td  # noqa: E402

LEVELS = td.LEVELS
# 1辺ごとの木の数の範囲（難易度の観点の密度 0.15〜0.22 の両端に合わせる）
TREE_RANGE = {n: (round(0.15 * n * n), round(0.22 * n * n)) for n in range(6, 11)}

ADOPTED = ("木", "まわりに木の無い木")  # これに盤面の大きさを足す
REJECTED = "0の行・列"  # 難易度の写しになって退けた案。95% 区間も出す

FEATURES = {
    "盤面": "1辺",
    "木": "木の本数（＝テントの数＝行の数字の合計）",
    "木の密度": "木の本数 ÷ マスの数（％の整数）",
    "0の行・列": "外の数字が0の行と列の本数",
    "1の行・列": "外の数字が1の行と列の本数",
    "3以上の行・列": "外の数字が3以上の行と列の本数",
    "最大の数字": "外の数字の最大",
    "木の無い行・列": "木が1本も無い行と列の本数",
    "端の木": "盤の端の行か列にある木",
    "となり合う木": "上下左右のどれかに、ほかの木がある木",
    "はさまれたマス": "2本以上の木の上下左右にあたる、木でないマス",
    "離れた木": "上下左右の空きマスを、ほかの木と1つも分け合わない木",
    "ぽつんと立つ木": "縦横に2歩以内（まわり8マスと、上下左右の2つ先）に、ほかの木が無い木",
    "まわりに木の無い木": "まわり8マスに、ほかの木が無い木",
    "木のかたまり": "空きマスを分け合う木をつないだかたまりの数",
    "最大のかたまり": "そのうち木がいちばん多いものの本数",
    "空きの少ない木": "上下左右の空きマスが2つ以下の木",
}

# 難易度の観点の読みの量: 立ち止まる回数、そのうち組を読む回数、数字と組を合わせる回数、1回に合わせるテントの数、
# 1か所を探す狭さ（小さいほど狭い）、解き始めの広さ、基本の読みの回数（作業量）
READS = ("手詰まり", "組", "数字と組", "合わせるテント", "狭さ", "入口", "基本の回数")


def visible(p):
    """木の置き方と外の数字だけから求める（答えのテントは使わない）。"""
    g, n, trees = p.g, p.n, p.trees
    tl = p.tree_list
    empt = {t: g.orth[t] & ~trees for t in tl}
    edge = sum(1 << i for i in range(n * n) if i // n in (0, n - 1) or i % n in (0, n - 1))
    shared = [i for i in td.bits(p.cand) if (g.orth[i] & trees).bit_count() >= 2]
    group = {t: t for t in tl}

    def root(t):
        while group[t] != t:
            t = group[t]
        return t

    def near2(t):
        m = 0
        for i in td.bits(g.orth[t]):
            m |= g.orth[i]
        return (m | g.orth[t]) & ~(1 << t)

    for i in shared:
        near = list(td.bits(g.orth[i] & trees))
        for t in near[1:]:
            group[root(t)] = root(near[0])
    sizes = Counter(root(t) for t in tl)
    k = len(tl)
    return {
        "盤面": n,
        "木": k,
        "木の密度": round(100 * k / (n * n)),
        "0の行・列": sum(v == 0 for v in p.nums),
        "1の行・列": sum(v == 1 for v in p.nums),
        "3以上の行・列": sum(v >= 3 for v in p.nums),
        "最大の数字": max(p.nums),
        "木の無い行・列": sum(not l & trees for l in g.lines),
        "端の木": (trees & edge).bit_count(),
        "となり合う木": sum(bool(g.orth[t] & trees) for t in tl),
        "はさまれたマス": len(shared),
        "離れた木": sum(1 for t in tl if sizes[root(t)] == 1),
        "ぽつんと立つ木": sum(1 for t in tl if not near2(t) & trees),
        "まわりに木の無い木": sum(1 for t in tl if not g.near[t] & trees),
        "木のかたまり": len(sizes),
        "最大のかたまり": max(sizes.values()),
        "空きの少ない木": sum(empt[t].bit_count() <= 2 for t in tl),
    }


def reads(x):
    f = td.features(x)
    return {"手詰まり": f["stalls"], "組": f["pair"], "数字と組": f["heavy"], "合わせるテント": f["items"],
            "狭さ": f["narrow"], "入口": f["entry"], "基本の回数": f["rounds"]}


def cmd_gen(a):
    lo, hi = td.SIZES["重ねて広げる"][a.level]
    kinds = [(n, k, s) for n in range(lo, hi + 1) for k in range(TREE_RANGE[n][0], TREE_RANGE[n][1] + 1) for s in td.STYLES]
    made = 0
    with open(a.out, "w") as fh:
        for i in range(a.cands):
            n, k, style = kinds[i % len(kinds)]
            seed = a.seed0 + i
            p = td.candidate(n, k / (n * n), style, seed)
            if p is None:
                continue
            assert p.trees.bit_count() == k
            f = td.analyze(p)
            if not f["solved"]:
                continue
            x = {"n": n, "k": k, "style": style, "seed": seed, "status": "solved", **f,
                 "trees": hex(p.trees), "tents": hex(p.answer)}
            if td.classify(x) == a.level:
                fh.write(json.dumps(x) + "\n")
                fh.flush()
                made += 1
    print("レベル", a.level, "候補", a.cands, "問題", made)


def load_levels(inp, add=()):
    """レベルごとの (特徴, 読みの量, 元の行)。add は [レベル, ファイル…] で、そのファイルからはそのレベルだけを取る
    （大きさや読みの種類を絞って書いてあるファイルで、ほかのレベルの大きさの割合を崩さないため）。"""
    by = {v: [] for v in LEVELS}
    for only, paths in [(None, inp)] + [(int(q[0]), q[1:]) for q in add]:
        for x in td.load(paths)[0]:
            v = td.classify(x)
            if v and only in (None, v):
                by[v].append((visible(td.puzzle_of(x)), reads(x), x))
    return by


def interval(a, b, rng, times=400):
    """順位相関のブートストラップ 95% 区間。"""
    out = []
    m = len(a)
    for _ in range(times):
        i = [rng.randrange(m) for _ in range(m)]
        r = td.rank_corr([a[j] for j in i], [b[j] for j in i])
        if r == r:
            out.append(r)
    out.sort()
    return out[int(0.025 * len(out))], out[int(0.975 * len(out))]


def options(values, width):
    """図鑑の絞り込みの選択肢（zukan-filter.ts の listCountOptions と同じ）。返すのは (最小, 最大, 件数)。"""
    c = Counter(values)
    if len(c) <= 8 or width is None:
        return [(v, v, c[v]) for v in sorted(c)]
    out = {}
    for v in sorted(c):
        out.setdefault(v // width, []).append(v)
    return [(vs[0], vs[-1], sum(c[v] for v in vs)) for vs in out.values()]


def cmd_measure(a):
    by = load_levels(a.inp, a.add)
    num = lambda r: "  - " if r != r else f"{r:+.2f}"
    print("問題", {v: len(by[v]) for v in LEVELS})
    print("\n§1 レベルの中の分かれ方: 値の種類 / 最も多い値の割合% / 10・50・90")
    for f in FEATURES:
        row = []
        for v in LEVELS:
            c = [q[0][f] for q in by[v]]
            row.append(f"{len(set(c)):2d}/{100*max(Counter(c).values())/len(c):3.0f}/{td.show(c, 0)}")
        print(f"{f}\t" + "\t".join(row))
    print("\n§2 特徴どうしの順位相関（レベルの中の値。L1〜L5）")
    names = list(FEATURES)
    for i, f in enumerate(names):
        for h in names[i + 1:]:
            r = [td.rank_corr([q[0][f] for q in by[v]], [q[0][h] for q in by[v]]) for v in LEVELS]
            if a.all or f in ("盤面", "木", "0の行・列") or f in ADOPTED or h in ADOPTED:
                print(f"{f} × {h}\t" + " ".join(map(num, r)))
    print("\n§3 読みの量との順位相関（レベルの中の値。L1〜L5。- は片方が1種類）と、全レベルを合わせたレベルとの相関")
    for f in FEATURES:
        for t in READS:
            r = [td.rank_corr([q[0][f] for q in by[v]], [q[1][t] for q in by[v]]) for v in LEVELS]
            print(f"{f} × {t}\t" + " ".join(map(num, r)))
        lv = [(v, q[0][f]) for v in LEVELS for q in by[v]]
        print(f"{f} × レベル\t{num(td.rank_corr([v for v, _ in lv], [z for _, z in lv]))}")
    print("\n§4 採る特徴と、退けた「0の行・列」の 95% 区間（L1〜L5）")
    rng = random.Random(20261223)
    pairs = [(ADOPTED[0], ADOPTED[1], 0)] + [(f, t, 1) for f in (*ADOPTED, REJECTED) for t in READS]
    for f, t, side in pairs:
        row = []
        for v in LEVELS:
            x, y = [q[0][f] for q in by[v]], [q[side][t] for q in by[v]]
            r = td.rank_corr(x, y)
            row.append("-" if r != r else "{}[{:+.2f},{:+.2f}]".format(num(r), *interval(x, y, rng)))
        print(f"{f} × {t}\t" + " ".join(row))
    print("\n§5 同じレベル・同じ大きさの中での、採る特徴の分かれ方と順位相関")
    for v in LEVELS:
        for n in sorted({q[0]["盤面"] for q in by[v]}):
            X = [q for q in by[v] if q[0]["盤面"] == n]
            out = []
            for f in ADOPTED:
                c = [q[0][f] for q in X]
                out.append(f"{f} {min(c)}〜{max(c)} 種類{len(set(c))} 最多{100*max(Counter(c).values())/len(c):.0f}% "
                           + " ".join(f"{t}{num(td.rank_corr(c, [q[1][t] for q in X]))}" for t in READS))
            both = td.rank_corr(*[[q[0][f] for q in X] for f in ADOPTED])
            print(f"L{v} {n}×{n} {len(X)}問 2つの相関{num(both)}\n   " + "\n   ".join(out))


def cmd_width(a):
    by = load_levels(a.inp, a.add)
    for f in a.features:
        for w in a.widths:
            print(f"\n== {f} 幅{w}")
            for v in LEVELS:
                vals = [q[0][f] for q in by[v]]
                o = options(vals, w)
                line = " ".join(f"{lo if lo == hi else f'{lo}〜{hi}'}:{100*m/len(vals):.0f}%" for lo, hi, m in o)
                rng = random.Random(f"{f}{w}{v}")
                sim = []
                for size in a.per:
                    res = [options(rng.choices(vals, k=size), w) for _ in range(200)]
                    cnt = sorted(len(z) for z in res)
                    top = sorted(max(m for *_, m in z) / size for z in res)
                    low = sorted(min(m for *_, m in z) for z in res)
                    sim.append(f"{size}問: {cnt[100]}個 最多{100*top[100]:.0f}% 最少{low[100]}問")
                print(f"L{v} {line} | " + " / ".join(sim))


def cmd_expected(a):
    by = load_levels(a.inp)
    cases = []
    for v in LEVELS:
        X = sorted(by[v], key=lambda q: q[2]["seed"])
        rng = random.Random(100 + v)
        pick = rng.sample(X, min(a.per, len(X)))
        for f in ADOPTED:  # 両端の値も入れる
            pick += [min(X, key=lambda q: q[0][f]), max(X, key=lambda q: q[0][f])]
        seen = set()
        for q in pick:
            x = q[2]
            if x["seed"] in seen:
                continue
            seen.add(x["seed"])
            p = td.puzzle_of(x)
            cases.append({"level": v, "seed": x["seed"], "n": p.n,
                          "rows": td.to_rows(p),
                          "row_numbers": p.nums[: p.n], "column_numbers": p.nums[p.n:],
                          "features": {"board_size": p.n, "tree_count": q[0]["木"], "isolated_tree_count": q[0]["まわりに木の無い木"]}})
    with open(a.out, "w") as fh:
        fh.write('{"note": "T は木、. は木でないマス。特徴は木の置き方と外の数字だけから求める", "cases": [\n')
        fh.write(",\n".join(json.dumps(c, ensure_ascii=False) for c in cases))
        fh.write("\n]}\n")
    print("期待値", len(cases), Counter(c["level"] for c in cases))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("gen")
    s.add_argument("--level", type=int, required=True)
    s.add_argument("--cands", type=int, required=True)
    s.add_argument("--seed0", type=int, required=True)
    s.add_argument("--out", required=True)
    s = sub.add_parser("measure")
    s.add_argument("--inp", nargs="+", required=True)
    s.add_argument("--add", nargs="+", action="append", default=[], metavar="レベル ファイル")
    s.add_argument("--all", action="store_true", help="特徴の案のすべての対を出す")
    s = sub.add_parser("width")
    s.add_argument("--inp", nargs="+", required=True)
    s.add_argument("--add", nargs="+", action="append", default=[], metavar="レベル ファイル")
    s.add_argument("--features", nargs="+", default=list(ADOPTED))
    s.add_argument("--widths", type=int, nargs="+", default=[2, 3, 4, 5])
    s.add_argument("--per", type=int, nargs="+", default=[100, 300, 500])
    s = sub.add_parser("expected")
    s.add_argument("--inp", nargs="+", required=True)
    s.add_argument("--per", type=int, default=20)
    s.add_argument("--out", required=True)
    a = ap.parse_args()
    {"gen": cmd_gen, "measure": cmd_measure, "width": cmd_width, "expected": cmd_expected}[a.cmd](a)


if __name__ == "__main__":
    main()
