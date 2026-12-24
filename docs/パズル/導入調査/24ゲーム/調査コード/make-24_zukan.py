"""24ゲーム（make-24）の図鑑の「問題の特徴」の計測。標準ライブラリだけで動く。乱数は seed 固定。

使い方: python3 make-24_zukan.py <サブコマンド> [引数]

spread          案ごとに、レベルの中で値が分かれるか（値の種類、いちばん多い値、幅ごとの選択肢）
overlap         案どうしの重なり（レベルの中の順位相関）
copy [CSV]      難易度の写しにならないか（レベル・形の段・入口の狭さ・人の時間との順位相関）
options         採る特徴の、レベルごとの選択肢と問題数
hint [CSV]      特徴の値ごとの読みの量と、値の組から4つの数がどこまで絞れるか
why [CSV]       数の種類が入口の狭さと重なる理由
wider           使う数を 1〜15・1〜20 に広げたとき
sample          件数で絞ったときに割合が保たれるか
pool            決まった問題集（make-24_supply.expected.json の801問）で、採る特徴を測り直す
expected        移植の期待値を make-24_zukan.expected.json に書く

対象は、難易度の期待値 make-24_difficulty.expected.json でレベル1〜5 に分類された 1,080 問の全部。
CSV は人が解いた時間の表（任意。make-24_difficulty.py と同じもの）。リポジトリには置かない。
"""

import importlib
import json
import random
import statistics
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
D = importlib.import_module("make-24_difficulty")

SEED = 20261223
LEVELS = (1, 2, 3, 4, 5)
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT

# 始めたときの盤面（4つの数）だけで決まる案。値はどれも数（count）で持てる。
FEATURES = {
    "最大": max,
    "最小": min,
    "合計": sum,
    "差(最大-最小)": lambda p: max(p) - min(p),
    "数の種類": lambda p: len(set(p)),
    "ぞろ目あり": lambda p: int(len(set(p)) < 4),
    "2けたの枚数": lambda p: sum(n >= 10 for n in p),
    "奇数の枚数": lambda p: sum(n % 2 for n in p),
    "1の枚数": lambda p: p.count(1),
    "1あり": lambda p: int(1 in p),
    "24の約数の枚数": lambda p: sum(24 % n == 0 for n in p),
    "3の倍数の枚数": lambda p: sum(n % 3 == 0 for n in p),
    "続き番号の長さ": lambda p: max(k for k in (1, 2, 3, 4) for a in p if all(a + i in p for i in range(k))),
}
CHOSEN = {"two-digit-count": "2けたの枚数", "odd-count": "奇数の枚数"}
RUNNER_UP = "数の種類"
WIDTHS = {"最大": (2, 3, 4, 5), "合計": (5, 8, 10), "差(最大-最小)": (2, 3, 4), "最小": (2, 3)}


def load():
    data = json.loads((HERE / "make-24_difficulty.expected.json").read_text(encoding="utf-8"))
    pool = defaultdict(list)
    for a, b, c, d, form, good, total, level, _ in data["problems"]:
        if level > 0:
            pool[level].append({"p": (a, b, c, d), "form": form, "misses": D.misses(good, total), "good": good, "total": total, "level": level})
    return pool


def options(values, width=None):
    """アプリの絞り込みと同じまとめ方。[(最小, 最大, 問題数)]"""
    count = Counter(values)
    if len(count) <= MAX_EXACT or width is None:
        return [(v, v, count[v]) for v in sorted(count)]
    groups = defaultdict(list)
    for v in sorted(count):
        groups[v // width].append(v)
    return [(g[0], g[-1], sum(count[v] for v in g)) for g in groups.values()]


def column(rows, name):
    return [FEATURES[name](r["p"]) for r in rows]


def cmd_spread(_):
    pool = load()
    print("問題数", {k: len(pool[k]) for k in LEVELS})
    for name in FEATURES:
        for width in (None, *WIDTHS.get(name, ())):
            cells = []
            for k in LEVELS:
                o = options(column(pool[k], name), width)
                n = [c for *_, c in o]
                cells.append(f"{len(o)}択 最多{max(n) / sum(n):.0%} 最少{min(n)}問")
            print(name, f"幅{width}" if width else "値ごと", "|", " | ".join(cells))


def cmd_overlap(_):
    pool = load()
    for a, b in combinations(FEATURES, 2):
        rho = [D.spearman(column(pool[k], a), column(pool[k], b)) for k in LEVELS]
        print(f"{a} × {b}", " ".join(f"{r:+.2f}" for r in rho), f"最大|ρ| {max(abs(r) for r in rho if r == r):.2f}")


def cmd_copy(args):
    pool = load()
    human = D.human_times(args[0]) if args else None
    every = [r for k in LEVELS for r in pool[k]]
    for name in FEATURES:
        xs = column(every, name)
        print(name, f"| レベル {D.spearman(xs, [r['level'] for r in every]):+.2f}", end=" ")
        for label, read in (("入口", "misses"), ("形の段", "form")):
            print(f"| {label}", " ".join(f"{D.spearman(column(pool[k], name), [r[read] for r in pool[k]]):+.2f}" for k in LEVELS), end=" ")
        if human:
            print("| 人の時間", " ".join(f"{D.spearman(column(pool[k], name), [human[r['p']][0] for r in pool[k]]):+.2f}" for k in LEVELS), end="")
        print()


def cmd_options(_):
    pool = load()
    for name in (*CHOSEN.values(), RUNNER_UP):
        for k in LEVELS:
            o = options(column(pool[k], name))
            print(name, f"L{k}", " ".join(f"{a}:{n}({n / len(pool[k]):.0%})" for a, _, n in o))


def cmd_hint(args):
    pool = load()
    human = D.human_times(args[0]) if args else None
    for name in (*CHOSEN.values(), RUNNER_UP):
        for k in LEVELS:
            cells = defaultdict(list)
            for r in pool[k]:
                cells[FEATURES[name](r["p"])].append(r)
            print(name, f"L{k}", " / ".join(
                f"{v}: 外す {statistics.median(r['misses'] for r in g):.1f}"
                + (f" 人 {statistics.median(human[r['p']][0] for r in g):.1f}秒" if human else "")
                + f" ({len(g)}問)" for v, g in sorted(cells.items())))
    sets = {
        "採る2つ": tuple(CHOSEN.values()),
        "採る2つと数の種類": (*CHOSEN.values(), RUNNER_UP),
        "種類・最大": ("数の種類", "最大"),
        "種類・合計": ("数の種類", "合計"),
        "最大・最小・種類・奇数": ("最大", "最小", "数の種類", "奇数の枚数"),
    }
    for label, names in sets.items():
        out = []
        for k in LEVELS:
            keys = [tuple(FEATURES[n](r["p"]) for n in names) for r in pool[k]]
            size = Counter(keys)
            mates = sorted(size[x] for x in keys)
            out.append(f"組 {len(size)}・同じ値の問題の中央 {mates[len(mates) // 2]}・1問に決まる {sum(m == 1 for m in mates) / len(mates):.0%}")
        print(label, "|", " | ".join(out))


def cmd_why(args):
    """数の種類が入口の狭さと重なる理由。最初の計算の数との相関と、形の段・入口をそろえた中での相関。"""
    pool = load()
    human = D.human_times(args[0]) if args else None
    for name in (*CHOSEN.values(), RUNNER_UP):
        for k in LEVELS:
            rows = pool[k]
            out = [f"{label} {D.spearman(column(rows, name), [r[key] for r in rows]):+.2f}" for label, key in (("選べる最初の計算", "total"), ("24に届く最初の計算", "good"))]
            for form in sorted({r["form"] for r in rows}):
                for tight in (False, True):
                    cell = [r for r in rows if r["form"] == form and D.is_narrow(form, r["misses"]) == tight]
                    if len(cell) >= 10:
                        text = f"段{form}{'狭' if tight else '広'}({len(cell)}問) 外す {D.spearman(column(cell, name), [r['misses'] for r in cell]):+.2f}"
                        if human:
                            text += f" 人 {D.spearman(column(cell, name), [human[r['p']][0] for r in cell]):+.2f}"
                        out.append(text)
            print(name, f"L{k}", " | ".join(out))


def cmd_wider(_):
    """使う数を 1〜15・1〜20 に広げたときも、採る特徴が分かれ、写しにならないか。"""
    for top in (15, 20):
        pool = defaultdict(list)
        for p in D.puzzles(top):
            i = D.analyse(p)
            if i["level"] > 0:
                pool[i["level"]].append({"p": p, "misses": i["misses"], "level": i["level"]})
        for name in CHOSEN.values():
            print(f"1〜{top}", name, " | ".join(
                f"L{k} {len(pool[k])}問 " + "/".join(f"{n / len(pool[k]):.0%}" for *_, n in options(column(pool[k], name)))
                + f" 入口 {D.spearman(column(pool[k], name), [r['misses'] for r in pool[k]]):+.2f}" for k in LEVELS))


def shares(rows, name):
    count = Counter(column(rows, name))
    return {v: n / len(rows) for v, n in count.items()}


def cmd_sample(_):
    """ならした標本（小さい順・入口の順に並べて等間隔に取る）と、でたらめな標本を全部の問題と比べる。"""
    pool = load()
    rng = random.Random(SEED)
    for k in LEVELS:
        rows = pool[k]
        for n in (50, 100, 150, 200, 300, 500):
            if n >= len(rows):
                break
            ways = {
                "小さい順に等間隔": [sorted(rows, key=lambda r: r["p"])[int((i + 0.5) * len(rows) / n)] for i in range(n)],
                "入口の順に等間隔": [sorted(rows, key=lambda r: (r["misses"], r["p"]))[int((i + 0.5) * len(rows) / n)] for i in range(n)],
            }
            draws = [rng.sample(rows, n) for _ in range(300)]
            for name in (*CHOSEN.values(), RUNNER_UP):
                full = shares(rows, name)

                def gap(sample):
                    part = shares(sample, name)
                    return max(abs(part.get(v, 0) - s) for v, s in full.items())

                gaps = sorted(gap(d) for d in draws)
                kinds = min(len(shares(d, name)) for d in draws)
                rho = sorted(abs(D.spearman(column(d, name), [r["misses"] for r in d])) for d in draws)
                print(f"L{k} {n}/{len(rows)}問 {name} |",
                      " ".join(f"{w} ずれ{gap(s):.0%}" for w, s in ways.items()),
                      f"| でたらめ ずれ中央{gaps[150]:.0%} 95%点{gaps[285]:.0%} 値の種類の最少{kinds}/{len(full)} |ρ|の95%点{rho[285]:.2f}")


def cmd_pool(_):
    """決まった問題集だけに絞って、分かれ方・重なり・入口の狭さとの重なり・全問との割合のずれを測る。"""
    full = load()
    chosen = json.loads((HERE / "make-24_supply.expected.json").read_text(encoding="utf-8"))["levels"]
    pool = {}
    for k in LEVELS:
        rows = {r["p"]: r for r in full[k]}
        pool[k] = [rows[tuple(map(int, text.split(".")))] for text in chosen[str(k)]]
    every = [r for k in LEVELS for r in pool[k]]
    print("問題数", {k: len(pool[k]) for k in LEVELS}, "計", len(every))
    for name in (*CHOSEN.values(), RUNNER_UP):
        print(f"\n{name} レベルとの ρ {D.spearman(column(every, name), [r['level'] for r in every]):+.2f}")
        for k in LEVELS:
            o = options(column(pool[k], name))
            before, now = shares(full[k], name), shares(pool[k], name)
            gap = max(abs(now.get(v, 0) - s) for v, s in before.items())
            rho = [D.spearman(column(pool[k], name), [r[key] for r in pool[k]]) for key in ("misses", "form")]
            print(f"  L{k}", " ".join(f"{a}:{n}" for a, _, n in o), f"| 最多 {max(n for *_, n in o) / len(pool[k]):.0%}",
                  f"| 入口 {rho[0]:+.2f} 形の段 {rho[1]:+.2f} | 絞る前からのずれ {gap * 100:.1f}ポイント")
    a, b = CHOSEN.values()
    print(f"\n{a} × {b}", " ".join(f"L{k} {D.spearman(column(pool[k], a), column(pool[k], b)):+.2f}" for k in LEVELS))
    for k in LEVELS:
        size = Counter(tuple(FEATURES[n](r["p"]) for n in CHOSEN.values()) for r in pool[k])
        mates = sorted(n for n in size.values() for _ in range(n))
        print(f"L{k} 2つの値が同じ問題の中央 {mates[len(mates) // 2]}、1問に決まる {sum(m == 1 for m in mates) / len(mates):.0%}")


def cmd_expected(_):
    pool = load()
    rows = [[*r["p"], k, *(FEATURES[n](r["p"]) for n in CHOSEN.values())] for k in LEVELS for r in pool[k]]
    output = {
        "version": 3,
        "source": "make-24_difficulty.expected.json のレベル1〜5 の全問",
        "columns": ["a", "b", "c", "d", "level", *CHOSEN],
        "features": {
            "two-digit-count": "10 以上の数の枚数",
            "odd-count": "奇数の枚数",
        },
        "optionCounts": {
            axis: {str(k): {str(v): n for v, _, n in options(column(pool[k], name))} for k in LEVELS}
            for axis, name in CHOSEN.items()
        },
    }
    head = json.dumps(output, ensure_ascii=False, indent=1)
    body = ",\n".join("  " + json.dumps(r, separators=(",", ":")) for r in rows)
    text = head[:-2] + ',\n "problems": [\n' + body + "\n ]\n}\n"
    json.loads(text)
    target = HERE / "make-24_zukan.expected.json"
    target.write_text(text, encoding="utf-8")
    print(target, len(rows))


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](sys.argv[2:])
