"""詰めリバーシの導入調査「図鑑と問題の特徴」の計測。

標準ライブラリだけで動く。問題の作り方・レベルの分け方・読みの量は tsume_reversi_difficulty.py をそのまま使う。

    python3 <このファイル> collect <束.json> [打ち方ごとの対局数]   # 問題を作って、レベルごとに採る（2プロセス）
    python3 <このファイル> measure <束.json>                       # 特徴の分かれ方・重なり・難易度との結びつき
    python3 <このファイル> examples                                # 難易度の資料の代表の盤で、特徴の値を書く

特徴は始めの盤の文字列だけから数える。相関はすべて順位相関で、レベルの中で測る（図鑑の絞り込みは開いているレベルの中でかけるため）。
"""

from __future__ import annotations

import json
import random
import sys
import time
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tsume_reversi_difficulty as base  # noqa: E402

WORKERS = 2
TARGET = 500  # レベルごとに採る問題の上限。件数は問題供給の観点で決めるので、ここでは比べるための条件
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT
LEVELS = range(1, 6)
SIZE = base.SIZE
SIDES = (set(range(SIZE)), set(range(SIZE * (SIZE - 1), SIZE * SIZE)), set(range(0, SIZE * SIZE, SIZE)), set(range(SIZE - 1, SIZE * SIZE, SIZE)))
CORNERS = (0, SIZE - 1, SIZE * (SIZE - 1), SIZE * SIZE - 1)


# ---- 特徴 ----


def groups(cells: set[int], diagonal: bool) -> list[int]:
    """つながったマスのまとまりの大きさ。diagonal なら斜めもつながるとみなす"""
    left, sizes = set(cells), []
    while left:
        stack, size = [left.pop()], 0
        while stack:
            y, x = divmod(stack.pop(), SIZE)
            size += 1
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if (a or b) and (diagonal or not (a and b)) and 0 <= y + a < SIZE and 0 <= x + b < SIZE:
                        cell = (y + a) * SIZE + x + b
                        if cell in left:
                            left.remove(cell)
                            stack.append(cell)
        sizes.append(size)
    return sizes


def longest(cells: set[int]) -> int:
    """縦・横・斜めにまっすぐ続く、いちばん長い並びの石の数"""
    best = 0
    for cell in cells:
        for a, b in ((0, 1), (1, 0), (1, 1), (1, -1)):
            y, x = divmod(cell, SIZE)
            run = 0
            while 0 <= y < SIZE and 0 <= x < SIZE and y * SIZE + x in cells:
                run, y, x = run + 1, y + a, x + b
            best = max(best, run)
    return best


def features(board_text: str) -> dict:
    cells = board_text.replace("/", "")
    where = {color: {i for i, c in enumerate(cells) if c == color} for color in "BW."}
    edge = {i for i in range(SIZE * SIZE) if i // SIZE in (0, SIZE - 1) or i % SIZE in (0, SIZE - 1)}
    moves = base.BOARDS[SIZE].moves(*base.parse(board_text))
    return {
        "空きマス": len(where["."]),
        "白い石": len(where["W"]),
        "黒い石": len(where["B"]),
        "空いている角": sum(i in where["."] for i in CORNERS),
        "空きのまとまり": len(groups(where["."], False)),
        "空きのまとまり(斜めも)": len(groups(where["."], True)),
        "最大の空き": max(groups(where["."], False)),
        "白のまとまり(斜めも)": len(groups(where["W"], True)),
        "端の白": len(where["W"] & edge),
        "端の空き": len(where["."] & edge),
        "白の最長の並び": longest(where["W"]),
        "白のある行": len({i // SIZE for i in where["W"]}),
        "中央4マスの白": sum(i in where["W"] for i in (14, 15, 20, 21)),
        "空きのある辺": sum(bool(where["."] & side) for side in SIDES),
        "始めに置ける所": len(moves),
        "最多で返る数": max(f.bit_count() for _, f in moves),
    }


NAMES = list(features("....../....../..WB../..BW../....../......"))
WIDTHS = {"空きマス": (None, 2), "白い石": (None, 2, 3, 4), "黒い石": (None, 2, 3, 4), "端の白": (None, 2)}
# 難易度の量: 読む局面、外れを全部外すのに読む手数（full）、解く手数、読み（L5 だけ2種類）、まぐれで解ける割合、白が必ず打つ回数、正しい1手目の割合
AMOUNTS = {
    "読む局面": lambda r: r["read"],
    "外すのに読む手数": lambda r: r["full"],
    "手数": lambda r: r["turns"],
    "読み": lambda r: r["depth"],
    "まぐれ": lambda r: r["random"],
    "白が打つ": lambda r: r["replies"],
    "正しい手の割合": lambda r: r["right"] / r["choices"],
}


# ---- 道具 ----


def options(values, width):
    """図鑑の絞り込みの選択肢（zukan-filter.ts の listCountOptions と同じ）。(最小, 最大, 問題の割合)"""
    count = Counter(values)
    kinds = sorted(count)
    if len(kinds) <= MAX_EXACT or width is None:
        bands = [[v] for v in kinds]
    else:
        by = {}
        for v in kinds:
            by.setdefault(v // width, []).append(v)
        bands = list(by.values())
    return [(g[0], g[-1], sum(count[v] for v in g) / len(values)) for g in bands]


def written(found):
    return " ".join(f"{a if a == b else f'{a}〜{b}'}:{100 * s:.0f}%" for a, b, s in found)


def interval(left, right, seed, times=500):
    """順位相関の 95% 区間（問題を選び直す）"""
    rng = random.Random(seed)
    found = []
    for _ in range(times):
        at = [rng.randrange(len(left)) for _ in left]
        found.append(base.correlation([left[i] for i in at], [right[i] for i in at]))
    found.sort()
    return f"[{found[int(times * 0.025)]:.2f},{found[int(times * 0.975)]:.2f}]"


def inside(rows, left, right, key):
    """key の値が同じ問題どうしの順位相関を、問題の数で重み付けて平均する（15問以上ある値だけ）"""
    by = {}
    for r in rows:
        by.setdefault(key(r), []).append(r)
    parts = [(base.correlation([left(r) for r in g], [right(r) for r in g]), len(g)) for g in by.values() if len(g) >= 15]
    return f"{sum(c * n for c, n in parts) / sum(n for _, n in parts):.2f}({sum(n for _, n in parts)})" if parts else "-"


# ---- 集める ----


def collect(path, games):
    step = 200
    jobs = [(SIZE, s, i, min(games, i + step), base.MAX_EMPTY, 0) for i in range(0, games, step) for s in base.STYLE_NAMES]
    rows, seconds, overrun = [], 0.0, 0
    with Pool(WORKERS) as pool:
        for got, tally in pool.imap(base.collect, jobs):
            rows += got
            seconds += tally["seconds"]
            overrun += tally["overrun"]
    # 製品と同じく、打ち方6通りを1局ずつ順に回した並びにしてから採る
    order = {s: i for i, s in enumerate(base.STYLE_NAMES)}
    rows.sort(key=lambda r: (int(r["seed"].rsplit(":", 1)[1]), order[r["style"]]))
    rows = base.unique(rows)
    chosen, dropped = base.pick(rows, TARGET)
    for level in chosen:
        for r in chosen[level]:
            solver = base.Solver(base.BOARDS[SIZE])
            b, w = base.parse(r["board"])
            right = [p for p, _, t in solver.judged(b, w) if t < base.NEVER]
            r["corner_right"] = sum(bool(p & solver.board.corner) for p in right)
    data = {
        "games": games * len(base.STYLE_NAMES),
        "problems": len(rows),
        "seconds": round(seconds),
        "overrun": overrun,
        "dropped": dict(dropped),
        "chosen": {str(k): chosen[k] for k in LEVELS},
    }
    Path(path).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print({k: data[k] for k in data if k != "chosen"}, {k: len(chosen[k]) for k in LEVELS})


# ---- 測る ----


def measure(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    by = {k: data["chosen"][str(k)] for k in LEVELS}
    wrong = 0
    for rows in by.values():
        for r in rows:
            r["f"] = features(r["board"])
            wrong += (r["f"]["空きマス"], r["f"]["白い石"], r["f"]["始めに置ける所"]) != (r["empty"], r["whites"], r["choices"])
    print({k: data[k] for k in data if k != "chosen"}, "採った数", {k: len(v) for k, v in by.items()}, "難易度のコードの値との食い違い", wrong)

    print("\n## 1. レベルの中の値の種類と、各値の問題の割合")
    for name in NAMES:
        for width in WIDTHS.get(name, (None,)):
            print(f"- {name}" + (f" 幅{width}" if width else ""))
            for k in LEVELS:
                values = [r["f"][name] for r in by[k]]
                found = options(values, width)
                print(f"   L{k} 種類 {len(set(values))} 選択肢 {len(found)} 最多 {100 * max(s for *_, s in found):.0f}%  {written(found)}")

    print("\n## 2. 特徴どうしの順位相関（L1/L2/L3/L4/L5）")
    for i, a in enumerate(NAMES):
        for b in NAMES[i + 1 :]:
            print(f"   {a} × {b}: " + "/".join(f"{base.correlation([r['f'][a] for r in by[k]], [r['f'][b] for r in by[k]]):.2f}" for k in LEVELS))

    print("\n## 3. 難易度の量との順位相関（L1/L2/L3/L4/L5）。値が1種類しか無い量は 0.00 になる")
    every = [(k, r) for k in LEVELS for r in by[k]]
    for name in NAMES:
        line = [f"レベル {base.correlation([r['f'][name] for _, r in every], [k for k, _ in every]):.2f}"]
        for amount, read in AMOUNTS.items():
            line.append(f"{amount} " + "/".join(f"{base.correlation([r['f'][name] for r in by[k]], [read(r) for r in by[k]]):.2f}" for k in LEVELS))
        print(f"- {name}: " + " | ".join(line))

    print("\n## 4. 主な案の 95% 区間と、空きマスの数をそろえたときの相関（かっこ内は使えた問題の数）")
    for name in ("空きマス", "白い石", "空いている角", "空きのまとまり", "空きのまとまり(斜めも)", "端の白", "白の最長の並び", "中央4マスの白"):
        for amount in ("読む局面", "外すのに読む手数", "手数"):
            read = AMOUNTS[amount]
            print(
                f"- {name} × {amount}: "
                + " ".join(f"L{k} {interval([r['f'][name] for r in by[k]], [read(r) for r in by[k]], f'{name}{amount}{k}')}" for k in LEVELS)
                + " | 空きをそろえて "
                + " ".join(f"L{k} {inside(by[k], lambda r: r['f'][name], read, lambda r: r['empty'])}" for k in LEVELS)
            )
    for a, b in (("空いている角", "中央4マスの白"), ("白い石", "空いている角"), ("白い石", "空きマス"), ("空いている角", "空きマス"), ("白い石", "空きのまとまり"), ("空いている角", "空きのまとまり")):
        print(f"- {a} × {b}: " + " ".join(f"L{k} {interval([r['f'][a] for r in by[k]], [r['f'][b] for r in by[k]], f'{a}{b}{k}')}" for k in LEVELS))

    print("\n## 5. 値ごとの 読む局面の中央値・手数の中央値・正しい1手目に角がある割合（問題の数）")
    for name, width in (("空きマス", None), ("白い石", 3), ("空いている角", None), ("空きのまとまり", None), ("中央4マスの白", None)):
        for k in LEVELS:
            line = []
            for low, high, _ in options([r["f"][name] for r in by[k]], width):
                part = [r for r in by[k] if low <= r["f"][name] <= high]
                line.append(
                    f"{low if low == high else f'{low}〜{high}'}: {base.spread([r['read'] for r in part], (0.5,))}"
                    f"・{base.spread([r['turns'] for r in part], (0.5,))}・{base.share(part, lambda r: r['corner_right'] > 0)}({len(part)})"
                )
            print(f"- {name} L{k} " + " / ".join(line))

    print("\n## 6. 2つの特徴で選んだときの、問題がある組の数と、組ごとの問題の数の中央値")
    for (a, x), (b, y) in ((("空いている角", None), ("中央4マスの白", None)), (("白い石", 3), ("空いている角", None)), (("白い石", 3), ("空きマス", None)), (("白い石", 3), ("空きのまとまり", None))):
        line = []
        for k in LEVELS:
            first, second = options([r["f"][a] for r in by[k]], x), options([r["f"][b] for r in by[k]], y)
            count = Counter(
                (next(i for i, o in enumerate(first) if o[0] <= r["f"][a] <= o[1]), next(i for i, o in enumerate(second) if o[0] <= r["f"][b] <= o[1]))
                for r in by[k]
            )
            line.append(f"L{k} {len(count)}/{len(first) * len(second)}・{base.spread(list(count.values()), (0.5,))}問")
        print(f"- {a} × {b}: " + " ".join(line))

    print("\n## 7. そのほかの確かめ")
    upper = [r for k in (3, 4, 5) for r in by[k]]
    print("- L3〜L5 をまとめたときの、読み（2〜5手先）との順位相関（手数と空きの範囲は3つのレベルで同じ）: " + " ".join(f"{n} {base.correlation([r['f'][n] for r in upper], [r['depth'] for r in upper]):.2f}" for n in NAMES))
    print("- 空きのまとまりの数が、斜めをつなげるかで変わる問題: " + " ".join(f"L{k} {base.share(by[k], lambda r: r['f']['空きのまとまり'] != r['f']['空きのまとまり(斜めも)'])}" for k in LEVELS))
    for name in ("白い石", "空いている角", "空きのまとまり", "中央4マスの白"):
        line = []
        for test, label in ((lambda r: r["replies"] > 0, "白が必ず打つ"), (lambda r: r["replies"] == 0, "白が打たずに済む")):
            part = [r for r in by[3] if test(r)]
            line.append(f"{label} {base.correlation([r['f'][name] for r in part], [r['read'] for r in part]):.2f}({len(part)})")
        print(f"- L3 を白の打ち返しで分けた {name} × 読む局面: " + " ".join(line))
    rng = random.Random("half")
    replied, quiet = ([r for r in by[3] if (r["replies"] > 0) == flag] for flag in (True, False))
    half = rng.sample(replied, len(quiet)) + quiet if len(quiet) < len(replied) else by[3]
    print(f"- L3 を半分ずつにそろえた {len(half)}問 × 読む局面: " + " ".join(f"{n} {base.correlation([r['f'][n] for r in half], [r['read'] for r in half]):.2f}" for n in ("白い石", "空いている角", "空きのまとまり", "中央4マスの白")))
    # 角が手がかりになるか: 始めに置ける所のうち、角とそれ以外で、正しい手の割合を比べる
    line = []
    for k in LEVELS:
        tally = Counter()
        for r in by[k]:
            solver = base.Solver(base.BOARDS[SIZE])
            for p, _, t in solver.judged(*base.parse(r["board"])):
                corner = bool(p & solver.board.corner)
                tally[corner] += 1
                tally[corner, "right"] += t < base.NEVER
        line.append(f"L{k} 角 {100 * tally[True, 'right'] / tally[True]:.0f}%({tally[True]}) 角以外 {100 * tally[False, 'right'] / tally[False]:.0f}%")
    print("- 置ける所のうち正しい手の割合: " + " / ".join(line))

    print("\n## 8. 問題の数を減らしたとき（50問を200回選び直す）の、選択肢の数と最多の割合の中央値")
    for name, width in (("空きマス", None), ("白い石", 3), ("空いている角", None), ("空きのまとまり", None), ("中央4マスの白", None)):
        line = []
        for k in LEVELS:
            rng, found = random.Random(f"{name}{k}"), []
            for _ in range(200):
                found.append(options([r["f"][name] for r in rng.sample(by[k], min(50, len(by[k])))], width))
            line.append(f"L{k} {base.spread([len(o) for o in found], (0.5,))}・{base.spread([round(100 * max(s for *_, s in o)) for o in found], (0.5, 0.95))}%")
        print(f"- {name}: " + " ".join(line))


def examples():
    for board in (
        "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
        ".....B/B.WWBB/.WWWBB/WBBWBB/WBBBBB/BBBBBB",
        "BW.B../BBWW../BBWW.W/BBBBW./BBBBW./BBBBB.",
        ".BBBBB/...BBB/..WBWB/..BBBB/WWWBBB/B..BBB",
        ".WBBBB/BBBBB./BBWWBW/BWBWW./WW.WW./.W....",
    ):
        print(board, features(board))


if __name__ == "__main__":
    started = time.time()
    command, *rest = sys.argv[1:] or ["examples"]
    if command == "collect":
        collect(rest[0], int(rest[1]) if len(rest) > 1 else 24000)
    elif command == "measure":
        measure(rest[0])
    else:
        examples()
    print(f"[{command} {time.time() - started:.0f}秒]")
