"""ビルディングパズルの図鑑の問題の特徴: 始めたときの盤面で分かる量を、分かれ方・重なり・難易度の写しの3つで比べる。
標準ライブラリだけ。作り方と分類は skyscrapers_difficulty.py の candidate・judge を呼ぶだけで、変えない。

    python3 skyscrapers_zukan.py pool --out pool.jsonl      候補を作り、採った問題を書く（2並列で約5分）
    python3 skyscrapers_zukan.py measure --pool pool.jsonl  特徴の案を比べる
    python3 skyscrapers_zukan.py expected --out <パス>      移植の期待値（難易度の期待値の盤面から数える）
"""

import argparse
import json
import os
import random
import sys
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import skyscrapers_difficulty as D  # noqa: E402

COUNTS = {1: 800, 2: 3300, 3: 2200, 4: 1400, 5: 900}  # レベルごとの候補の数（番号は 0 から）
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT


# ---- 始めたときの盤面で分かる特徴。clues は [行0の左, 行0の右, …, 列0の上, 列0の下, …]、0 は数字なし

def looks(n, clues):
    given = [c for c in clues if c]
    ends = [(clues[2 * i], clues[2 * i + 1]) for i in range(2 * n)]
    sides = [clues[0:2 * n:2], clues[1:2 * n:2], clues[2 * n::2], clues[2 * n + 1::2]]
    per_side = [sum(c > 0 for c in s) for s in sides]
    return {
        "size": n,
        "clues": len(given),
        "bare": sum(not (a or b) for a, b in ends),
        "both": sum(bool(a and b) for a, b in ends),
        "ones": given.count(1),
        "twos": given.count(2),
        "small": sum(c <= 2 for c in given),
        "large": sum(c >= 4 for c in given),
        "max": max(given),
        "kinds": len(set(given)),
        "sum": sum(given),
        "side_max": max(per_side),
        "side_min": min(per_side),
        "side_empty": per_side.count(0),
    }


NAMES = {
    "size": "盤面の一辺", "clues": "外の数字の数", "bare": "両端に数字の無い行・列", "both": "両端に数字のある行・列",
    "ones": "「1」の数", "twos": "「2」の数", "small": "1と2の数", "large": "4以上の数字の数", "max": "最大の数字",
    "kinds": "数字の種類", "sum": "数字の合計", "side_max": "最も多い側の数字の数", "side_min": "最も少ない側の数字の数",
    "side_empty": "数字の無い側の数",
}
READS = ("stalls", "weight", "h7", "cross", "entry", "waste", "last_view")


def turns(n, clues):
    """回転・裏返しの8通りの外の数字。"""
    rows = [(clues[2 * i], clues[2 * i + 1]) for i in range(n)]
    cols = [(clues[2 * n + 2 * i], clues[2 * n + 2 * i + 1]) for i in range(n)]
    out = []
    for a, b in ((rows, cols), (cols, rows)):
        for fa in (0, 1):
            for fb in (0, 1):
                x = [p[::-1] if fb else p for p in (a[::-1] if fa else a)]
                y = [p[::-1] if fa else p for p in (b[::-1] if fb else b)]
                out.append(tuple(c for p in x + y for c in p))
    return out


# ---- 候補

def pool_job(job):
    level, indices = job
    rows, t = [], time.process_time()
    for i in indices:
        n, how, p = D.candidate(level, i)
        if p is None:
            continue
        got, _, f = D.judge(D.geometry(n), p[1])
        if got == level:
            rows.append({"level": level, "index": i, "n": n, "keep": how[2], "clues": p[1], "reads": {k: f[k] for k in READS}})
    return level, rows, time.process_time() - t


def cmd_pool(args):
    jobs = [(lv, range(i, min(i + 20, c))) for lv, c in COUNTS.items() for i in range(0, c, 20)]
    cpu, seen, dup = Counter(), set(), Counter()
    with ProcessPoolExecutor(args.workers) as pool, open(args.out, "w") as fh:
        for lv, rows, sec in pool.map(pool_job, jobs):
            cpu[lv] += sec
            for x in rows:
                key = min(turns(x["n"], x["clues"]))
                if key in seen:
                    dup[lv] += 1
                    continue
                seen.add(key)
                fh.write(json.dumps(x) + "\n")
    print("CPU秒", {k: round(v) for k, v in cpu.items()}, "向きを除いて同じで外した数", dict(dup))


# ---- 測る

def ranks(xs):
    order = sorted(range(len(xs)), key=lambda i: xs[i])
    out = [0.0] * len(xs)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for k in range(i, j + 1):
            out[order[k]] = (i + j) / 2
        i = j + 1
    return out


def rho(xs, ys):
    """Spearman の順位相関。片方が1種類なら None。"""
    a, b = ranks(xs), ranks(ys)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va, vb = sum((x - ma) ** 2 for x in a), sum((y - mb) ** 2 for y in b)
    if not va or not vb:
        return None
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (va * vb) ** 0.5


def show(r):
    return "  -  " if r is None else f"{r:+.2f}"


def options(values, width):
    """図鑑の絞り込みと同じまとめ方の選択肢ごとの数（値の順）。"""
    c = Counter(values)
    if len(c) <= MAX_EXACT or not width:
        return [((k, k), c[k]) for k in sorted(c)]
    groups = {}
    for k in sorted(c):
        groups.setdefault(k // width, []).append(k)
    return [((g[0], g[-1]), sum(c[k] for k in g)) for g in groups.values()]


def spread(values, width=None):
    """(選択肢の数, 最も多い選択肢の割合, 2% 未満の選択肢の数)"""
    o = options(values, width)
    n = len(values)
    return len(o), max(k for _, k in o) / n, sum(k < 0.02 * n for _, k in o)


def median(xs):
    return sorted(xs)[len(xs) // 2]


def cmd_measure(args):
    rows = [json.loads(s) for s in open(args.pool)]
    for x in rows:
        x["f"] = looks(x["n"], x["clues"])
        assert all(looks(x["n"], list(t)) == x["f"] for t in turns(x["n"], x["clues"])), "向きで値が変わる"
    levels = {lv: [x for x in rows if x["level"] == lv] for lv in range(1, 6)}
    layers = {f"L{lv} {n}×{n}": [x for x in xs if x["n"] == n] for lv, xs in levels.items() for n in D.SIZES[lv]}
    col = lambda xs, k: [x["f"][k] for x in xs]
    print("問題の数", {k: len(v) for k, v in levels.items()}, {k: len(v) for k, v in layers.items()})
    print("どの特徴も、回転・裏返しで値が変わらない")

    print("\n## 1 レベルの中の分かれ方: 値の種類 / 最も多い値の割合 / 最小〜最大（中央値）")
    for k, name in NAMES.items():
        print(f"{name}: " + "  ".join(
            f"L{lv} {spread(col(xs, k))[0]}/{spread(col(xs, k))[1]:.2f}/{min(col(xs, k))}〜{max(col(xs, k))}({median(col(xs, k))})"
            for lv, xs in levels.items()))
    print("盤面ごとの、種類 / 最多")
    for k in ("clues", "ones", "bare", "both", "max", "large", "sum"):
        print(f"{NAMES[k]}: " + "  ".join(f"{key} {spread(col(xs, k))[0]}/{spread(col(xs, k))[1]:.2f}" for key, xs in layers.items()))

    print("\n## 2 特徴どうしの順位相関: レベルの中（L1〜L5）")
    keys = [k for k in NAMES if k != "side_empty"]
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if {a, b} & {"size", "clues", "ones"}:
                print(f"{NAMES[a]} × {NAMES[b]}: " + " ".join(show(rho(col(xs, a), col(xs, b))) for xs in levels.values()))

    print("\n## 3 難易度の写しか")
    print("レベルとの順位相関（全体 / 同じ盤面 5×5・6×6・7×7 の中）")
    for k, name in NAMES.items():
        same = [[x for x in rows if x["n"] == n] for n in (5, 6, 7)]
        print(f"{name}: " + " ".join(show(rho(col(xs, k), [x["level"] for x in xs])) for xs in [rows, *same]))
    print("レベルの中の読みの量との順位相関（L1〜L5）")
    for k, name in NAMES.items():
        for r in READS:
            print(f"{name} × {r}: " + " ".join(show(rho(col(xs, k), [x["reads"][r] for x in xs])) for xs in levels.values()))
    print("レベルと盤面をそろえた層の中（" + "・".join(layers) + "）")
    for k in ("clues", "ones", "bare", "both", "max", "large", "sum"):
        for r in ("stalls", "weight", "entry"):
            print(f"{NAMES[k]} × {r}: " + " ".join(show(rho(col(xs, k), [x["reads"][r] for x in xs])) for xs in layers.values()))

    print("\n## 4 まとめる幅: 500問を復元抽出で200回。選択肢の数 / 最多の割合 / 2%未満の選択肢の数（中央値）")
    rng = random.Random(20261223)
    draws = {lv: [[rng.choice(xs) for _ in range(500)] for _ in range(200)] for lv, xs in levels.items()}
    for k in ("clues", "ones", "bare", "both", "large", "sum"):
        for width in (None, 2, 3, 4, 5):
            cells = []
            for lv in levels:
                got = [spread(col(d, k), width) for d in draws[lv]]
                cells.append(f"L{lv} {median([g[0] for g in got])}/{median([g[1] for g in got]):.2f}/{median([g[2] for g in got])}")
            print(f"{NAMES[k]} 幅{width or 'なし'}: " + "  ".join(cells))
    print("実際の選択肢（作った問題のまま）")
    for k, width in (("clues", None), ("clues", 2), ("clues", 3), ("ones", None)):
        for lv, xs in levels.items():
            print(f"{NAMES[k]} 幅{width or 'なし'} L{lv}: " + " ".join(f"{a}〜{b}:{c}" if a != b else f"{a}:{c}" for (a, b), c in options(col(xs, k), width)))

    print("\n## 5 作り方の「残す数字の割合の下限」ごとの外の数字の数: 最小〜最大（中央値）、問題の数")
    for key, xs in layers.items():
        print(f"{key}: " + "  ".join(
            f"下限{q}: {min(v)}〜{max(v)}({median(v)}) {len(v)}問"
            for q in (0.0, 0.4, 0.55) for v in [col([x for x in xs if x["keep"] == q], "clues")] if v))

    print("\n## 6 値ごとの読みの量の中央値（手詰まり/重さ/入口、問題の数）")
    for k in ("clues", "ones"):
        for lv, xs in levels.items():
            print(f"{NAMES[k]} L{lv}: " + "  ".join(
                f"{a}〜{b}: " + "/".join(f"{median([x['reads'][r] for x in ys]):g}" for r in ("stalls", "weight", "entry")) + f" {len(ys)}問"
                for (a, b), _ in options(col(xs, k), 2 if k == "clues" else None)
                for ys in [[x for x in xs if a <= x["f"][k] <= b]]))

    print("\n## 7 主な相関の 95% 区間（ブートストラップ1,000回。L1〜L5）")
    for a, b in (("clues", "stalls"), ("clues", "weight"), ("ones", "stalls"), ("ones", "entry"), ("bare", "stalls"), ("clues", "ones")):
        cells = []
        for xs in levels.values():
            pairs = [(x["f"][a], x["f"][b] if b in x["f"] else x["reads"][b]) for x in xs]
            got = sorted(rho(*zip(*[rng.choice(pairs) for _ in pairs])) for _ in range(1000))
            cells.append(f"{rho(*zip(*pairs)):+.2f} [{got[25]:+.2f}, {got[974]:+.2f}]")
        print(f"{NAMES[a]} × {NAMES.get(b, b)}: " + "  ".join(cells))

    print("\n## 8 作り方の下限をそろえたときの、外の数字の数と手詰まりの相関（下限 0 / 0.4 / 0.55）")
    for key, xs in layers.items():
        print(f"{key}: " + " ".join(show(rho(col(ys, "clues"), [y["reads"]["stalls"] for y in ys]))
                                    for q in (0.0, 0.4, 0.55) for ys in [[x for x in xs if x["keep"] == q]]))

    print("\n## 9 8種類以下でもまとめたときの外の数字の数: 選択肢の数 / 最多の割合")
    for width in (2, 3):
        for name, group in (("レベル", levels), ("盤面を選んだ後", layers)):
            cells = []
            for key, xs in group.items():
                c = Counter(v // width for v in col(xs, "clues"))
                cells.append(f"{key} {len(c)}/{max(c.values()) / len(xs):.2f}")
            print(f"幅{width} {name}: " + "  ".join(cells))


# ---- 移植の期待値

def cmd_expected(args):
    src = json.load(open(os.path.join(HERE, "skyscrapers_difficulty.expected.json")))
    cases = []
    for c in src["cases"]:
        if c["level"]:
            f = looks(c["n"], c["clues"])
            cases.append({"stream": c["stream"], "index": c["index"], "clues": c["clues"],
                          "features": {"board": [c["n"], c["n"]], "clues": f["clues"], "ones": f["ones"]}})
    out = {
        "about": "図鑑の問題の特徴の移植の期待値。skyscrapers_difficulty.expected.json のレベルの付いた盤面から数えた。"
        "clues の並びは同じファイルと同じで、0 は数字なし。board は [行, 列]、clues は外の数字の数、ones は「1」の数。",
        "cases": cases,
    }
    with open(args.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print(len(cases), "盤面")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("pool")
    p.add_argument("--out", required=True)
    p.add_argument("--workers", type=int, default=2)
    p.set_defaults(run=cmd_pool)
    p = sub.add_parser("measure")
    p.add_argument("--pool", required=True)
    p.set_defaults(run=cmd_measure)
    p = sub.add_parser("expected")
    p.add_argument("--out", required=True)
    p.set_defaults(run=cmd_expected)
    a = ap.parse_args()
    a.run(a)
