"""消灯パズルの、図鑑と問題の特徴の計測。標準ライブラリだけ。

問題は、難易度の観点が決めた作り方と分類(lights_off_levels.py の candidate・classify・picked)をそのまま使って作る。
当たった候補番号だけを lights_off_zukan.expected.json の pool に残し、計測のたびに同じ番号から作り直す。

使い方: python3 lights_off_zukan.py <計測> [引数]
  build レベル N [秒]  レベルに当たる候補番号を N 問ぶんまで pool に書き足す。秒で区切り、次は続きから
  spread              特徴の案ごとの、レベルの中の値の種類・いちばん多い値の割合・分布
  copy                難易度の写しか。レベルの中の読みの量との順位相関と、レベルとの順位相関
  overlap             特徴どうしの順位相関と、特徴の組で選んだときの散らばり
  hints               答えの手がかりを余分に教えないか
  width               数をまとめる幅ごとの、絞り込みの選択肢
  even                大きさ・穴の数・押す数の組に同じ数ずつ割り当てたときの、採る特徴の分かれ方と相関
  moves               押すマスの数を「最短手数」に使えるか
  expected            移植の期待値(採る特徴の値)を書く
"""
import json
import random
import statistics
import sys
import time
from collections import Counter
from itertools import combinations
from multiprocessing import Pool
from pathlib import Path

sys.dont_write_bytecode = True
from lights_off_difficulty import SEED, rho  # noqa: E402
from lights_off_levels import candidate, canonical, classify, draw, picked, procedure_solves  # noqa: E402
from lights_off_model import popcount  # noqa: E402
from lights_off_reading import Reader, bits  # noqa: E402

WORKERS = 1
PATH = Path(__file__).with_suffix(".expected.json")
LEVELS = range(1, 6)
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT
BOOT = 500


# ---- 始めたときの盤面(穴と明かり)だけから数える特徴の案 ----

def clumps(cells, diagonal=False):
    """つながった組の大きさ。diagonal なら斜めもつながりに数える。"""
    left, out = set(cells), []
    steps = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a, b) != (0, 0) and (diagonal or not a * b)]
    while left:
        todo, size = [left.pop()], 0
        while todo:
            r, c = todo.pop()
            size += 1
            for a, b in steps:
                if (r + a, c + b) in left:
                    left.remove((r + a, c + b))
                    todo.append((r + a, c + b))
        out.append(size)
    return out


def symmetric(grid):
    """回転か反転のどれかで、穴と明かりの並びが自分に重なるか。"""
    turned, same = [list(row) for row in grid], False
    for i in range(4):
        same |= i > 0 and turned == [list(row) for row in grid]
        same |= [row[::-1] for row in turned] == [list(row) for row in grid]
        turned = [list(row) for row in zip(*turned[::-1])]
    return int(same)


def visible(grid):
    """grid は行の文字列。'1' 点いている、'0' 消えている、'.' 穴。"""
    size = len(grid)
    on = {(r, c) for r in range(size) for c in range(size) if grid[r][c] == "1"}
    gone = {(r, c) for r in range(size) for c in range(size) if grid[r][c] == "."}
    lines = list(grid) + ["".join(col) for col in zip(*grid)]
    near = {(r, c): [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)] for r in range(size) for c in range(size)}
    around = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a, b) != (0, 0)]
    four = clumps(on)
    return {
        "大きさ": size,
        "点いた明かり": len(on),
        "穴": len(gone),
        "かたまり": len(four),
        "かたまり(斜めも)": len(clumps(on, True)),
        "最大のかたまり": max(four),
        "1つだけの明かり": sum(not any(q in on for q in near[p]) for p in on),
        "1つだけの明かり(斜めも)": sum(not any((r + a, c + b) in on for a, b in around) for r, c in on),
        "点いた明かりの無い行と列": sum("1" not in line for line in lines),
        "いちばん長い並び": max(len(run) for line in lines for run in line.replace(".", "0").split("0")),
        "いちばん多い行か列": max(line.count("1") for line in lines),
        "四隅の明かり": sum((r, c) in on for r in (0, size - 1) for c in (0, size - 1)),
        "外側の明かり": sum(r in (0, size - 1) or c in (0, size - 1) for r, c in on),
        "十字に見える所": sum(p not in gone and p in on and all(q in on or q in gone or q not in near for q in near[p]) for p in near),
        "2×2の明かり": sum(all((r + a, c + b) in on for a in (0, 1) for b in (0, 1)) for r in range(size - 1) for c in range(size - 1)),
        "対称": symmetric(grid),
    }


NAMES = ("大きさ", "最少の数", "点いた明かり", "穴", "かたまり", "かたまり(斜めも)", "最大のかたまり", "1つだけの明かり", "1つだけの明かり(斜めも)",
         "点いた明かりの無い行と列", "いちばん長い並び", "いちばん多い行か列", "四隅の明かり", "外側の明かり",
         "十字に見える所", "2×2の明かり", "対称")
EFFORT = (("重さ", "cost"), ("合計", "total"), ("深い読み", "deep2"), ("固まりとの差", "hidden"), ("入口", "entry"), ("段の数", "steps"))
ADOPTED = {"board": "大きさ", "lights": "点いた明かり", "lone": "1つだけの明かり", "holes": "穴"}


# ---- 問題 ----

def load():
    return json.loads(PATH.read_text(encoding="utf-8")) if PATH.exists() else {"seed": SEED, "pool": {}, "cases": []}


def save(data):
    pool = ",\n".join(f'  "{lv}": ' + json.dumps(v) for lv, v in sorted(data["pool"].items()))
    cases = ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in data["cases"])
    head = {k: v for k, v in data.items() if k not in ("pool", "cases")}
    PATH.write_text(json.dumps(head, ensure_ascii=False, indent=1)[:-2]
                    + ',\n "pool": {\n' + pool + '\n },\n "cases": [\n' + cases + "\n ]\n}\n", encoding="utf-8")


def grid_of(board, mask):
    size = len(board.rows)
    return ["".join("." if (r, c) not in board.index else str(mask >> board.index[r, c] & 1) for c in range(size))
            for r in range(size)]


def hit_job(job):
    level, index = job
    board, presses, _ = draw(level, index, SEED)
    if procedure_solves(level, board, presses):
        return index, False
    _, _, f = candidate(level, index, SEED)
    return index, classify(f)[1] == level and picked(level, f)


def build(level, count, seconds=50):
    data = load()
    entry = data["pool"].setdefault(str(level), {"next": 0, "indices": []})
    start = time.time()
    with Pool(WORKERS) as pool:
        while len(entry["indices"]) < count and time.time() - start < seconds:
            first = entry["next"]
            for index, hit in pool.map(hit_job, ((level, i) for i in range(first, first + 240)), 4):
                if hit and len(entry["indices"]) < count:
                    entry["indices"].append(index)
                entry["next"] = index + 1
                if len(entry["indices"]) == count:
                    entry["next"] = entry["indices"][-1] + 1
                    break
    save(data)
    print(f"L{level}: {len(entry['indices'])} 問、候補 {entry['next']}、{time.time() - start:.0f}秒")


def problem_job(job):
    level, index = job
    board, presses, f = candidate(level, index, SEED)
    lights = board.lights(presses)
    grid = grid_of(board, lights)
    shown = {**visible(grid), "最少の数": f["k"]}
    crosses = [q for q in range(board.n) if board.footprint[q] & lights == board.footprint[q]]
    sizes = sorted(popcount(presses ^ k) for k in board.coset)
    lone = [q for q in bits(lights) if board.footprint[q] & lights == 1 << q]
    return {**f, "level": level, "index": index, "grid": grid, "key": canonical(board, lights), "shown": shown,
            "groups": Reader(board).groups(lights), "crosses": len(crosses), "true_crosses": sum(presses >> q & 1 for q in crosses),
            "corner_presses": sum(presses >> board.index[p] & 1 for p in board.cells
                                  if p[0] in (0, len(grid) - 1) and p[1] in (0, len(grid) - 1)),
            "lone_pressed": sum(presses >> q & 1 for q in lone), "lit_pressed": popcount(lights & presses),
            "next_answer": sizes[1] - sizes[0] if len(sizes) > 1 else None}


def problems():
    data = load()
    jobs = [(int(lv), i) for lv, v in sorted(data["pool"].items()) for i in v["indices"]]
    with Pool(WORKERS) as pool:
        got = pool.map(problem_job, jobs, 8)
    seen, out = set(), {level: [] for level in LEVELS}
    for p in got:
        if p["key"] not in seen:
            seen.add(p["key"])
            out[p["level"]].append(p)
    print("問題:", {f"L{lv}": len(v) for lv, v in out.items()}, "回転・反転の重複を除いた数", len(got) - len(seen))
    return out


def column(v, name):
    return [p["shown"][name] for p in v]


def text(x, sign=True):
    return "—" if x is None else f"{x:+.2f}"


def interval(a, b, seed):
    """順位相関の再標本による 95% 区間。"""
    rng, out = random.Random(f"zukan/{seed}"), []
    for _ in range(BOOT):
        pick = [rng.randrange(len(a)) for _ in a]
        value = rho([a[i] for i in pick], [b[i] for i in pick])
        if value is not None:
            out.append(value)
    out.sort()
    return f"[{out[int(.025 * len(out))]:+.2f}, {out[int(.975 * len(out))]:+.2f}]" if out else ""


def options(values, width=None):
    """絞り込みの選択肢: (最小, 最大, 数)。zukan-filter.ts の listCountOptions と同じ決め方。"""
    tally = Counter(values)
    if len(tally) <= MAX_EXACT or width is None:
        return [(x, x, n) for x, n in sorted(tally.items())]
    groups = {}
    for x, n in sorted(tally.items()):
        groups.setdefault(x // width, []).append((x, n))
    return [(g[0][0], g[-1][0], sum(n for _, n in g)) for g in groups.values()]


# ---- 計測 ----

def spread():
    pool = problems()
    for name in NAMES:
        kinds, most, rows = [], [], []
        for lv, v in pool.items():
            tally = Counter(column(v, name))
            kinds.append(str(len(tally)))
            most.append(f"{100 * max(tally.values()) / len(v):.0f}")
            rows.append(f"L{lv} " + " ".join(f"{x}:{n}" for x, n in sorted(tally.items())))
        print(f"\n{name}  値の種類 {'/'.join(kinds)}  最も多い値 {'/'.join(most)}%")
        print("   " + "\n   ".join(rows))


def copy():
    pool = problems()
    flat = [(lv, p) for lv, v in pool.items() for p in v]
    for name in NAMES:
        print(f"{name}  レベルと {text(rho([lv for lv, _ in flat], [p['shown'][name] for _, p in flat]))}")
        for label, key in EFFORT:
            print(f"    {label}", " / ".join(text(rho(column(v, name), [p[key] for p in v])) for v in pool.values()))
    print("\n採る特徴の 95% 区間")
    for name in (*ADOPTED.values(), "最少の数", "かたまり", "四隅の明かり"):
        for label, key in EFFORT[:2]:
            print(f"{name} × {label}", " ".join(
                f"L{lv} {text(rho(column(v, name), [p[key] for p in v]))}{interval(column(v, name), [p[key] for p in v], (name, key, lv))}"
                for lv, v in pool.items()))
    print("\n選択肢ごとの、重さ / 合計の中央値(件数)")
    for name, width in (("大きさ", None), ("最少の数", None), ("点いた明かり", 3), ("1つだけの明かり", None), ("穴", None), ("四隅の明かり", None)):
        for lv, v in pool.items():
            cells = []
            for low, high, n in options(column(v, name), width):
                x = [p for p in v if low <= p["shown"][name] <= high]
                cells.append(f"{low}〜{high}: {statistics.median(p['cost'] for p in x):.0f}/{statistics.median(p['total'] for p in x):.0f}({n})")
            print(f"  {name} L{lv}", " ".join(cells))


def overlap():
    pool = problems()
    for a, b in combinations([n for n in NAMES if n != "対称"], 2):
        values = [rho(column(v, a), column(v, b)) for v in pool.values()]
        print(f"{a} × {b}", " / ".join(map(text, values)))
    print("\n組で選んだとき(点いた明かりは幅3): 組の数 / いちばん多い組の割合 / 1つの組の問題の数の中央値")
    for names in (("大きさ", "点いた明かり"), ("大きさ", "最少の数"), ("大きさ", "点いた明かり", "1つだけの明かり"),
                  tuple(ADOPTED.values()), ("大きさ", "点いた明かり", "四隅の明かり"),
                  ("大きさ", "最少の数", "点いた明かり"), ("大きさ", "点いた明かり", "かたまり"), ("大きさ", "点いた明かり", "点いた明かりの無い行と列")):
        cells = []
        for lv, v in pool.items():
            tally = Counter(tuple(p["shown"][n] // 3 if n == "点いた明かり" else p["shown"][n] for n in names) for p in v)
            cells.append(f"L{lv} {len(tally)}/{100 * max(tally.values()) / len(v):.0f}%/{statistics.median(tally.values()):.0f}")
        print("  ", "・".join(names), " ".join(cells))


def hints():
    pool = problems()

    def rate(v, test):
        return f"{100 * sum(map(test, v)) / len(v):.0f}%"
    for label, test in (
            ("かたまり(上下左右)の数 = 読みで数える離れた組の数", lambda p: p["shown"]["かたまり"] == p["groups"]),
            ("かたまり(斜めも)の数 = 読みで数える離れた組の数", lambda p: p["shown"]["かたまり(斜めも)"] == p["groups"]),
            ("かたまり(上下左右)の数 = 最少の数", lambda p: p["shown"]["かたまり"] == p["k"]),
            ("かたまり(上下左右)の数 > 最少の数", lambda p: p["shown"]["かたまり"] > p["k"]),
            ("1つだけの明かり = 読みで数える離れた組の数", lambda p: p["shown"]["1つだけの明かり"] == p["groups"]),
            ("1つだけの明かり = 最少の数", lambda p: p["shown"]["1つだけの明かり"] == p["k"]),
            ("十字に見える所が1つ以上ある", lambda p: p["crosses"] > 0),
            ("四隅の明かりが0", lambda p: p["shown"]["四隅の明かり"] == 0),
            ("四隅の明かりが0なのに、四隅のどれかを押す", lambda p: p["shown"]["四隅の明かり"] == 0 and p["corner_presses"] > 0)):
        print(label, " / ".join(rate(v, test) for v in pool.values()))
    print("十字に見える所のうち、答えで押すマスの割合", " / ".join(
        f"{100 * sum(p['true_crosses'] for p in v) / max(1, sum(p['crosses'] for p in v)):.0f}%" for v in pool.values()))
    for name in ("かたまり", "1つだけの明かり"):
        print(name, "と、読みで数える離れた組の数の順位相関", " / ".join(
            text(rho(column(v, name), [p["groups"] for p in v])) for v in pool.values()))
    print("1つだけの明かりのうち、答えで自分のマスを押す割合", " / ".join(
        f"{100 * sum(p['lone_pressed'] for p in v) / max(1, sum(p['shown']['1つだけの明かり'] for p in v)):.0f}%" for v in pool.values()),
        " 点いた明かり全体では", " / ".join(f"{100 * sum(p['lit_pressed'] for p in v) / sum(p['lit'] for p in v):.0f}%" for v in pool.values()))
    print("四隅の明かりの数と、答えで押す四隅の数の順位相関", " / ".join(
        text(rho(column(v, "四隅の明かり"), [p["corner_presses"] for p in v])) for v in pool.values()))
    print("点いた明かり ÷ 最少の数 の中央値", " / ".join(f"{statistics.median(p['lit'] / p['k'] for p in v):.1f}" for v in pool.values()))


def width():
    pool = problems()
    rng = random.Random(f"zukan/width/{SEED}")
    for name, widths in (("点いた明かり", (None, 2, 3, 4, 5)), ("1つだけの明かり", (None, 2)), ("穴", (None,)), ("最少の数", (None,))):
        for w in widths:
            for count in (100, 300, 500):
                cells = []
                for lv, v in pool.items():
                    got = [options(rng.choices(column(v, name), k=count), w) for _ in range(200)]
                    cells.append(f"L{lv} {statistics.median(len(g) for g in got):.0f}個"
                                 f" 最多{100 * statistics.median(max(n for *_, n in g) for g in got) / count:.0f}%")
                print(f"{name} 幅{w or '値ごと'} {count}問", "  ".join(cells))
    for w in (3, 4):
        print(f"\n今ある問題での選択肢(点いた明かり、幅{w})")
        for lv, v in pool.items():
            print(f"  L{lv}", " ".join(f"{a}〜{b}:{n}" if a < b else f"{a}:{n}" for a, b, n in options(column(v, "点いた明かり"), w)))


def even(count=500, times=200, least=5):
    """問題供給の割り当て(大きさ・穴の数・押す数の組に同じ数ずつ)に近づけて抜き出す。least 問に満たない組は使わない。"""
    pool = problems()
    rng = random.Random(f"zukan/even/{SEED}")
    draws = {}
    for lv, v in pool.items():
        cells = {}
        for p in v:
            cells.setdefault((p["size"], p["holes"], p["k"]), []).append(p)
        cells = [x for x in cells.values() if len(x) >= least]
        draws[lv] = [[rng.choice(cells[i % len(cells)]) for i in range(count)] for _ in range(times)]
        print(f"L{lv} 使った組 {len(cells)}")

    def middle(v, value):
        got = [x for x in map(value, v) if x is not None]
        return statistics.median(got) if got else None
    for name in ADOPTED.values():
        most = [middle(v, lambda x: max(n for *_, n in options(column(x, name), 3 if name == "点いた明かり" else None)) / count)
                for v in draws.values()]
        print(name, "最も多い選択肢", "/".join(f"{100 * x:.0f}" for x in most) + "%", *(
            f"{label} " + " / ".join(text(middle(v, lambda x: rho(column(x, name), [p[key] for p in x]))) for v in draws.values())
            for label, key in EFFORT[:2]))
    for a, b in combinations(ADOPTED.values(), 2):
        print(a, "×", b, " / ".join(text(middle(v, lambda x: rho(column(x, a), column(x, b)))) for v in draws.values()))


def moves():
    for lv, v in problems().items():
        gaps = Counter(p["next_answer"] for p in v)
        only = gaps.pop(None, 0)
        near = sum(n for gap, n in gaps.items() if gap <= 2)
        print(f"L{lv} 答えが1通り(消せば必ず最少) {100 * only / len(v):.0f}%  次に少ない答えが最少+2以内 {100 * near / len(v):.0f}%"
              f"  最少との差ごとの数 {dict(sorted(gaps.items()))}")


def expected(per_level=12):
    data = load()
    pool = problems()
    cases = []
    for lv, v in pool.items():
        step = len(v) / per_level
        for p in (v[int(i * step)] for i in range(per_level)):
            cases.append({"level": lv, "index": p["index"], "lights": p["grid"],
                          "features": {key: p["shown"][name] for key, name in ADOPTED.items()}})
    for grid in (["11111"] * 5, ["10001", "00000", "00000", "00000", "10001"], ["00000", "00000", "00100", "00000", "00000"],
                 ["000001", "0.0000", "000000", "0000.0", "000000", "100000"]):
        cases.append({"level": None, "index": None, "lights": grid,
                      "features": {key: visible(grid)[name] for key, name in ADOPTED.items()}})
    data.update(note="pool は採った候補番号(next は次に調べる番号)。cases は移植の突き合わせ用。lights は '1' 点いている、'0' 消えている、'.' 穴",
                features={"board": "一辺のマスの数", "lights": "始めたときに点いている明かりの数",
                          "lone": "点いている明かりのうち、上下左右の隣がどれも点いていない(消えている・穴・盤の外)ものの数",
                          "holes": "明かりが無くて押せない所の数"}, cases=cases)
    save(data)
    print(len(cases), "問")


if __name__ == "__main__":
    commands = {"build": build, "spread": spread, "copy": copy, "overlap": overlap, "hints": hints, "width": width, "even": even,
                "moves": moves, "expected": expected}
    commands[sys.argv[1]](*map(int, sys.argv[2:]))
