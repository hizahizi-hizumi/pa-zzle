#!/usr/bin/env python3
"""ましゅ（アプリの表示名は真珠つなぎ、ゲーム ID pearl-loop）の「図鑑と問題の特徴」の観点の調査コード。

図鑑の問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べる。
標準ライブラリだけを使い、乱数の seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
問題は pearl_loop_difficulty.py の `pool`（案I）が作る。生成・分析・分類の定義は変えない。

盤は文字の行（'W' 白、'B' 黒、'.' 丸なし）で表す。盤の大きさは横×縦で出す。

コマンド:
  measure   特徴の案ごとに、分かれ方・重なり・難易度の写し・まとめる幅・問題を外したときの変化を出す。
            分類の条件が変わったら、新しい束を --inp に渡すだけでやり直せる（条件や問題数はコードに持たない）
  expected  特徴の値を、番号から作り直した問題と端の形について、移植の期待値へ書き出す（束は要らない）

再現（<D> は pearl_loop_difficulty.py、<F> はこのファイル。jsonl は一時の場所に置く）:
  python3 <D> pool --out a13.jsonl --n 650 --deadline 3000 --sizes "1:6x6,6x8;2:6x8,7x8;3:7x8,8x8"
  python3 <D> pool --out a4.jsonl --n 83 --tries 400000 --deadline 9000 --sizes "4:8x8,8x9"
  python3 <D> pool --out a5.jsonl --n 100 --tries 400000 --deadline 9000 --sizes "5:8x9,8x10"
  python3 <F> measure --inp a13.jsonl a4.jsonl a5.jsonl
  python3 <F> expected --out <F のディレクトリ>/pearl_loop_zukan.expected.json
L4・L5 は長くかかるので、--start で番号を分けて作ってよい。番号ごとの候補は同じになる。
"""
from __future__ import annotations

import argparse
import json
import os
import random
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pearl_loop_difficulty as D  # noqa: E402
import pearl_loop_supply as S  # noqa: E402

LEVELS = (1, 2, 3, 4, 5)
# 絞り込みの実装（frontend/src/features/zukan/zukan-filter.ts）と同じ:
# 1レベルの値が8種類以下なら値ごと、9種類以上で幅があれば floor(値 / 幅) でまとめる。
MAX_EXACT = 8
SIDES = ((0, 1), (1, 0), (0, -1), (-1, 0))


# --- 始めたときの盤面で分かる特徴 ---


def groups(cells):
    """縦横につながるまとまりの大きさの一覧"""
    left, out = set(cells), []
    while left:
        st, n = [left.pop()], 0
        while st:
            r, c = st.pop()
            n += 1
            for dr, dc in SIDES:
                p = r + dr, c + dc
                if p in left:
                    left.remove(p)
                    st.append(p)
        out.append(n)
    return out


def runs(rows, ch):
    """縦と横に ch が続く長さの一覧"""
    out = []
    for line in list(rows) + ["".join(x) for x in zip(*rows)]:
        n = 0
        for v in line + " ":
            if v == ch:
                n += 1
            elif n:
                out.append(n)
                n = 0
    return out


def blank_rect(rows):
    """丸の無い長方形のうち最も広いもののマスの数"""
    best, high = 0, [0] * len(rows[0])
    for row in rows:
        high = [h + 1 if v == "." else 0 for h, v in zip(high, row)]
        for i in range(len(high)):
            low = high[i]
            for j in range(i, len(high)):
                low = min(low, high[j])
                best = max(best, low * (j - i + 1))
    return best


def zukan_features(rows):
    H, W = len(rows), len(rows[0])
    at = {(r, c): rows[r][c] for r in range(H) for c in range(W)}
    white, black = ({p for p, v in at.items() if v == ch} for ch in "WB")
    pearl = white | black
    pair = lambda a: sum((r + dr, c + dc) in a for r, c in a for dr, dc in ((0, 1), (1, 0)))
    return {
        "board": (H, W),
        "pearls": len(pearl),
        "black": len(black),
        "white": len(white),
        "share": round(100 * len(black) / len(pearl)) if pearl else 0,  # 黒の割合（%）
        "pairW": pair(white),                                  # 縦横に隣り合う白の組
        "runW": max(runs(rows, "W"), default=0),               # まっすぐ並ぶ白の最長
        "run3W": sum(n >= 3 for n in runs(rows, "W")),         # 白が3つ以上まっすぐ並ぶ所
        "pairB": pair(black),                                  # 縦横に隣り合う黒の組
        "pair": pair(pearl),                                   # 縦横に隣り合う丸の組（色を問わない）
        "cluster": max(groups(pearl), default=0),              # 縦横につながる丸の最も大きいまとまり
        "alone": sum(n == 1 for n in groups(pearl)),           # 上下左右に丸の無い丸
        "edge": sum(r in (0, H - 1) or c in (0, W - 1) for r, c in pearl),  # 盤の端のマスの丸
        "gap": max(groups(set(at) - pearl), default=0),        # 丸の無いマスの、縦横に続く最も大きいまとまり
        "rect": blank_rect(rows),                              # 丸の無い長方形の広さ
        "lines": sum(set(x) == {"."} for x in list(rows) + list(zip(*rows))),  # 丸の無い行と列
    }


FEATS = ("board", "pearls", "black", "white", "share", "pairW", "runW", "run3W", "pairB", "pair", "cluster", "alone", "edge", "gap", "rect", "lines")
PICK = ("pearls", "black", "white", "pairW", "pair", "alone", "edge", "rect")  # 幅を比べる特徴

# 難易度の観点の読みの量（ましゅ難易度.md §3・§11）
READS = {
    "手詰まり": lambda f: len(f["log"]),
    "先読み": lambda f: sum(t == "G" for t, _ in f["log"]),
    "深さ": lambda f: f["dx"],
    "段": lambda f: f["T"],
    "入口": lambda f: f["first"],
    "当てて終わる": lambda f: f["luck"],
    "見つけにくさ": lambda f: f["narrow"],
    "輪の長さ": lambda f: f["length"],
}


def scalar(d, k):
    """順位相関のために、盤面はマスの数で並べる"""
    return d["z"][k][0] * d["z"][k][1] if k == "board" else d["z"][k]


def read(paths):
    """(レベルごとの採った問題, 束にある最後の候補の番号+1, 重複の数)。番号順に並べ、回転・反転で同じ盤は1つにする"""
    got, seen = {}, {}
    for path in paths:
        with open(path) as fp:
            for line in fp:
                try:
                    c = json.loads(line)
                except json.JSONDecodeError:  # 書き込み中のファイルの最後の行
                    continue
                seen[c["want"]] = max(seen.get(c["want"], 0), c["i"] + 1)
                if c["why"] == "ok":
                    got[c["want"], c["i"]] = c
    by, keys = {k: [] for k in LEVELS}, set()
    for (level, _), c in sorted(got.items()):
        key = D.canonical(c["rows"])
        if key not in keys:
            keys.add(key)
            c["z"] = zukan_features(c["rows"])
            by[level].append(c)
    return by, dict(sorted(seen.items())), len(got) - len(keys)


# --- 計測 ---


def options(values, width):
    """zukan-filter.ts の listCountOptions と同じまとめ方。(最小, 最大, 件数)"""
    distinct = sorted(set(values))
    if len(distinct) <= MAX_EXACT or not width:
        return [(v, v, values.count(v)) for v in distinct]
    g = {}
    for v in values:
        g.setdefault(v // width, []).append(v)
    return [(min(x), max(x), len(x)) for _, x in sorted(g.items())]


def show(opts):
    return " ".join((f"{a}" if a == b else f"{a}〜{b}") + f":{n}" for a, b, n in opts)


def brief(values, width):
    n = [x[2] for x in options(values, width)]
    return f"{len(n)}個 最多{max(n) / sum(n):.0%} 最少{min(n)}"


def corr(v, x, y):
    r = D.rho([x(d) for d in v], [y(d) for d in v])
    return "—" if r is None else f"{r:.2f}"


def ci(xs, ys, rng, reps=500):
    n, out = len(xs), []
    for _ in range(reps):
        k = [rng.randrange(n) for _ in range(n)]
        r = D.rho([xs[i] for i in k], [ys[i] for i in k])
        if r is not None:
            out.append(r)
    out.sort()
    return f"［{out[int(.025 * len(out))]:.2f}, {out[int(.975 * len(out)) - 1]:.2f}］" if out else ""


def loop_margin(c):
    """答えの輪が通らない端の行・列の数のうち、最も多い辺のもの"""
    g = D.Geo(c["W"], c["H"])
    sol = int(c["sol"], 16)
    cells = [i for i in range(g.N) if sol & g.inc[i]]
    rs, cs = [i // g.W for i in cells], [i % g.W for i in cells]
    return max(min(rs), min(cs), g.H - 1 - max(rs), g.W - 1 - max(cs))


def cmd_measure(a):
    by, seen, same = read(a.inp)
    picked = S.pick_all(by, a.n)[0]  # 問題供給の規則（近い輪を外す）をかけて、各レベル n 問まで
    by = {k: v[: a.n] for k, v in by.items()}
    Z = lambda k: lambda d: scalar(d, k)
    Y = lambda r: lambda d: READS[r](d["f"])
    vals = lambda v, k: [d["z"][k] for d in v]
    print("問題", {k: len(v) for k, v in by.items()}, "番号の終わり", seen, "回転・反転の重複", same)

    print("\n§1 レベルの中の値の種類・最も多い値の割合・10/50/90（最小〜最大）")
    for k in FEATS:
        out = []
        for lv in LEVELS:
            vs = vals(by[lv], k)
            top = max(map(vs.count, set(vs))) / len(vs)
            tail = " ".join(f"{w}×{h}:{vs.count((h, w))}" for h, w in sorted(set(vs))) if k == "board" else f"{D.pct(vs)}（{min(vs)}〜{max(vs)}）"
            out.append(f"L{lv} {len(set(vs))}種 {top:.0%} {tail}")
        print(f"- {k}: " + " | ".join(out))

    print("\n§2 特徴どうしの順位相関（L1/L2/L3/L4/L5）")
    for i, k in enumerate(FEATS):
        for m in FEATS[i + 1:]:
            print(f"- {k} × {m}: " + " ".join(corr(by[lv], Z(k), Z(m)) for lv in LEVELS))

    print("\n§2b 採る特徴と2番手の、最も多い値の割合・重なりの 95% 区間（ブートストラップ500回）と、広さごとの黒の数")
    rng = random.Random(20261226)
    for lv in LEVELS:
        v = by[lv]
        out = []
        for k, val in (("board", None), ("black", 2)):
            vs = vals(v, k)
            val = val or max(set(vs), key=vs.count)
            got = sorted(sum(x == val for x in rng.choices(vs, k=len(vs))) / len(vs) for _ in range(500))
            out.append(f"{k}={val} {vs.count(val) / len(vs):.0%}［{got[12]:.0%}, {got[487]:.0%}］")
        for x, y in (("board", "black"), ("board", "white"), ("black", "white")):
            p, q = [scalar(d, x) for d in v], [scalar(d, y) for d in v]
            out.append(f"{x}×{y} {D.rho(p, q):.2f}{ci(p, q, rng)}")
        print(f"- L{lv}: " + " | ".join(out))
        for b in sorted(set(vals(v, "board"))):
            print(f"    {b[1]}×{b[0]} 黒 " + show(options([d["z"]["black"] for d in v if d["z"]["board"] == b], 0)))

    print("\n§3 レベルとの順位相関（全体）と、レベルの中の読みの量との順位相関（L1/L2/L3/L4/L5。量が1種類なら —）")
    al = [d for lv in LEVELS for d in by[lv]]
    for k in FEATS:
        print(f"- {k}: レベル {corr(al, Z(k), lambda d: d['want'])} | "
              + " | ".join(f"{r} " + " ".join(corr(by[lv], Z(k), Y(r)) for lv in LEVELS) for r in READS))

    print("\n§3b 95% 区間（ブートストラップ500回）")
    rng = random.Random(20261223)
    for k in ("board",) + PICK:
        out = []
        for r in ("手詰まり", "先読み", "深さ", "段"):
            for lv in LEVELS:
                x, y = [scalar(d, k) for d in by[lv]], [READS[r](d["f"]) for d in by[lv]]
                if len(set(y)) > 1:
                    out.append(f"L{lv} {r} {D.rho(x, y):.2f}{ci(x, y, rng)}")
        print(f"- {k}: " + " ".join(out))

    print("\n§3c 同じ大きさの盤の中だけでの、手詰まり/先読み/入口との順位相関")
    for k in PICK:
        out = []
        for lv in LEVELS:
            for b in sorted(set(vals(by[lv], "board"))):
                v = [d for d in by[lv] if d["z"]["board"] == b]
                out.append(f"L{lv} {b[1]}×{b[0]} " + "/".join(corr(v, Z(k), Y(r)) for r in ("手詰まり", "先読み", "入口")))
        print(f"- {k}: " + " | ".join(out))

    print("\n§4 まとめる幅。選択肢の数・最多の割合・最少の件数")
    for k in PICK:
        for w in (0, 2, 3, 4):
            print(f"- {k} 幅{w or 'なし'}: " + " | ".join(f"L{lv} {brief(vals(by[lv], k), w)}" for lv in LEVELS))
        for w in (2, 3):
            print(f"    幅{w}: " + " | ".join(f"L{lv} " + show(options(vals(by[lv], k), w)) for lv in LEVELS))

    print("\n§4b 件数を変えて抜き出したとき（復元なし、200回）の選択肢の数と最多の割合の中央値")
    rng = random.Random(20261224)
    for k, w in (("pearls", 2), ("pearls", 3), ("white", 2), ("white", 3), ("black", 0)):
        for n in (100, 300):
            out = []
            for lv in LEVELS:
                vs = vals(by[lv], k)
                if len(vs) < n:
                    continue
                o = [options(rng.sample(vs, n), w) for _ in range(200)]
                out.append(f"L{lv} {statistics.median(map(len, o)):g}個 {statistics.median(max(x[2] for x in y) / n for y in o):.0%}")
            print(f"- {k} 幅{w or 'なし'} {n}問: " + " | ".join(out))

    print("\n§5 値ごとの読みの量の中央値（件数: 手詰まり/先読み/入口/輪の長さ）")
    for k in ("board", "pearls", "black", "white"):
        for lv in LEVELS:
            out = []
            for lo, hi, n in options(vals(by[lv], k), 0 if k in ("board", "black") else 2):
                v = [d for d in by[lv] if lo <= d["z"][k] <= hi]
                out.append(f"{lo}〜{hi} {n}問 " + "/".join(f"{statistics.median(map(Y(r), v)):.2g}" for r in ("手詰まり", "先読み", "入口", "輪の長さ")))
            print(f"- {k} L{lv}: " + " | ".join(out))

    print("\n§6 組で選んだとき、問題がある組の数/全部の組、組ごとの件数の中央値")
    for ks in (("board", "black"), ("board", "pearls"), ("board", "white"), ("black", "white"), ("board", "black", "white"), ("board", "black", "pearls")):
        out = []
        for lv in LEVELS:
            cells, total = {}, 1
            opts = [options(vals(by[lv], k), 0 if k in ("board", "black") else 2) for k in ks]
            for o in opts:
                total *= len(o)
            for d in by[lv]:
                key = tuple(next(i for i, (lo, hi, _) in enumerate(o) if lo <= d["z"][k] <= hi) for k, o in zip(ks, opts))
                cells[key] = cells.get(key, 0) + 1
            out.append(f"L{lv} {len(cells)}/{total} {statistics.median(cells.values()):g}")
        print(f"- {'・'.join(ks)}: " + " | ".join(out))

    print("\n§7 問題を外したとき（1つめが問題供給の規則。ほかは仮の外し方）")
    share = lambda v, f: sorted(v, key=lambda d: (-f(d), d["i"]))[round(len(v) * .15):]  # f の大きい方から15%を外す
    ways = {
        "近い輪を外して500問まで（問題供給の規則）": lambda v: picked[v[0]["want"]],
        "外さない": lambda v: v,
        "輪が端の行と列を全部通る盤だけ": lambda v: [d for d in v if loop_margin(d) == 0],
        "空きの長方形が広い方から15%": lambda v: share(v, lambda d: d["z"]["rect"] / d["W"] / d["H"]),
        "丸のまとまりが大きい方から15%": lambda v: share(v, lambda d: d["z"]["cluster"]),
        "黒が多い方から15%": lambda v: share(v, lambda d: d["z"]["black"]),
        "黒2個の盤を半分": lambda v: [d for d in v if d["z"]["black"] > 2 or random.Random(d["seed"]).random() < .5],
    }
    for name, way in ways.items():
        for lv in LEVELS:
            v = way(by[lv])
            boards = vals(v, "board")
            print(f"- {name} L{lv} 残り{len(v)}/{len(by[lv])}: 盤面 最多{max(map(boards.count, set(boards))) / len(v):.0%} | "
                  + " | ".join(f"{k} {brief(vals(v, k), w)} 手詰まり{corr(v, Z(k), Y('手詰まり'))} 先読み{corr(v, Z(k), Y('先読み'))}"
                               for k, w in (("pearls", 2), ("black", 0), ("white", 2)))
                  + f" | board×black {corr(v, Z('board'), Z('black'))} black×white {corr(v, Z('black'), Z('white'))} board×white {corr(v, Z('board'), Z('white'))}")

    print("\n§8 生成の条件（丸の外し方）ごとの、丸の数と黒の数の中央値")
    for lv in LEVELS:
        g = {}
        for d in by[lv]:
            g.setdefault((d["crit"], d["density"]), []).append(d)
        print(f"- L{lv}: " + " | ".join(f"{c}・{x:g} {len(v)}問 丸{statistics.median(vals(v, 'pearls')):g} 黒{statistics.median(vals(v, 'black')):g}" for (c, x), v in sorted(g.items())))


# --- 移植の期待値 ---


# 案I で採った問題の番号（candidate の i）。レベルごとに、2つの広さの、黒が最も少ない問題と最も多い問題
NUMBERS = {1: (0, 7, 98, 517), 2: (8, 33, 904, 2117), 3: (41, 72, 658, 6219), 4: (3004, 8257, 15027, 56846), 5: (556, 7195, 36875, 48288)}
EDGE = (("白だけの横長", ["WWW.", "...."]), ("黒だけの縦長", ["B.", "..", ".B"]), ("丸なし", ["...", "..."]))
MEANING = {"board": "[行の数, 列の数]", "pearls": "丸の数（白と黒）", "black": "黒い丸の数", "white": "白い丸の数"}


def cmd_expected(a):
    """束を使わず、番号から問題を作り直す。レベルが変わっていたら止める"""
    cases = []
    for level, numbers in NUMBERS.items():
        for i in numbers:
            c = D.generate(*D.candidate(level, i, D.SIZES[level]))
            got = D.plan_level("I", D.analyze(c["rows"], int(c["sol"], 16), rich=True)) if c["why"] == "ok" else c["why"]
            if got != level:
                sys.exit(f"L{level} の {i} 番が {got} になった。難易度の条件が変わったので、番号を選び直す")
            cases.append({"level": level, "seed": c["seed"], "rows": c["rows"]})
    cases += [{"shape": name, "rows": rows} for name, rows in EDGE]
    for c in cases:
        z = zukan_features(c["rows"])
        c["features"] = {k: z[k] for k in MEANING}
    head = {"generator": "pearl_loop_zukan.py zukan_features", "source": "pearl_loop_difficulty.py generate（案I の問題。番号は NUMBERS）と、端の形", "features": MEANING}
    with open(a.out, "w") as fp:
        fp.write(json.dumps(head, ensure_ascii=False)[:-1] + ', "cases": [\n')
        fp.write(",\n".join(json.dumps(c, ensure_ascii=False) for c in cases) + "\n]}\n")
    print(len(cases), "件")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    c = sp.add_parser("measure")
    c.add_argument("--inp", nargs="+", required=True)
    c.add_argument("--n", type=int, default=500)
    c = sp.add_parser("expected")
    c.add_argument("--out", required=True)
    args = ap.parse_args()
    {"measure": cmd_measure, "expected": cmd_expected}[args.cmd](args)
