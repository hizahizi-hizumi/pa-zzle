"""消灯パズルの難易度の計測。標準ライブラリだけ。

使い方: python3 lights_off_difficulty.py <計測> [引数]
  check            読むモデルの確かめ(答えとの突き合わせ、回転・反転で変わらないか、同じ seed で同じ結果か)
  schemes [N]      つまみの案の比較(条件ごとに N 問)
  readable [N]     押す数ごとに、3手先までで読み切れる割合(条件ごとに N 問)
  sizes [N]        盤の大きさと穴の数の比較(条件ごとに N 問)
  small [N]        L1・L2 を広い盤で作った場合の比較
  levels [N]       採った案の5レベルを N 問ずつ作り、検査の表を出す
  compare [N]      L5 を穴ありと穴なし(ほかの条件は同じ)で N 問ずつ作って並べる
  gates 番号 [N]   L4(と L3)の穴の数と、形のままの手順が効く向きの上限の案を1つ、N 問作って表にする(番号は GATES の順)
  top [N]          L5 の条件のまま、盤の大きさだけを変えて N 問ずつ作って並べる
  supply           L1 の 5×5 を全部数え上げる
  expected         移植の期待値 lights_off_difficulty.expected.json を書き出す
"""
import json
import random
import statistics
import sys
import time
from collections import Counter, defaultdict
from itertools import combinations
from multiprocessing import Pool
from pathlib import Path

from lights_off_levels import (CLUSTERS, SCHEMES, STANDARDS, analyze, candidate, canonical, classify, conditions, draw, make_board,
                               make_presses, picked, procedure_solves, reading_features, run_trials, scheme_adopted, scheme_mixed, summarize)
from lights_off_model import DIRECTIONS, Board, Chase, popcount
from lights_off_reading import TRIALS, ClueReader, Reader, bits, chase_first_pass, chase_fixed_form, procedure_clues

SEED = 20261227
WORKERS = 3
VARIANTS = {"離れた組を数えない": {"separated": False}, "1か所ずつ押す": {"one_by_one": True},
            "押さないマスを覚える": {"remember": True}, "2か所の跡も見分ける": {"pairs": True}}


def spread(values, digits=0):
    values = sorted(values)
    if not values:
        return "-"
    return "/".join(f"{values[int((len(values) - 1) * x)]:.{digits}f}" for x in (0.1, 0.5, 0.9))


def share(values):
    values = list(values)
    return f"{100 * sum(values) / len(values):.0f}%" if values else "-"


def rank(values):
    order = sorted(range(len(values)), key=lambda i: values[i])
    out, i = [0.0] * len(values), 0
    while i < len(order):
        j = i
        while j < len(order) and values[order[j]] == values[order[i]]:
            j += 1
        for t in range(i, j):
            out[order[t]] = (i + j - 1) / 2
        i = j
    return out


def rho(a, b):
    """順位相関。片方が1つの値だけなら None。"""
    if len(set(a)) < 2 or len(set(b)) < 2:
        return None
    a, b = rank(a), rank(b)
    ma, mb = statistics.mean(a), statistics.mean(b)
    top = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    return round(top / (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** 0.5, 2)


# ---- check ----

def turned(board, presses):
    """90度回した盤と押すマス。"""
    size = len(board.rows)
    rows = ["".join(row) for row in zip(*board.rows[::-1])]
    new = Board(rows)
    moved = sum(1 << new.index[c, size - 1 - r] for i in bits(presses) for r, c in [board.cells[i]])
    return new, moved


def check():
    rng = random.Random(SEED)
    wrong = turned_wrong = ambiguous_read = ambiguous = read = total = 0
    names = ("k", "done", "depth", "deep2", "deep3", "cost", "total", "entry", "hidden", "pass1", "intact", "best_wrong")
    for _ in range(1500):
        board = make_board(rng.choice((5, 6, 7)), rng.choice((0, 2, 4)), rng)
        presses = make_presses(board, rng.randint(3, 9), rng.choice(CLUSTERS), rng)
        f = analyze(board, presses)
        if f is None:
            continue
        total += 1
        ambiguous += f["ways"] > 1
        ambiguous_read += f["ways"] > 1 and f["done"]
        if f["done"]:
            read += 1
            steps = Reader(board).read(board.lights(presses), f["k"])["steps"]
            wrong += sum(1 << p for s in steps for p in s["presses"]) != presses
        g = analyze(*turned(board, presses))
        turned_wrong += any(f.get(n) != g.get(n) for n in names) or abs(f.get("greedy", 0) - g.get("greedy", 0)) > 1e-9
    print(f"{total} 問。読み切れた {read}、そのうち答えと違うマスを押した {wrong}")
    print(f"最少の消し方が2通り以上 {ambiguous}、そのうち読み切れた {ambiguous_read}(0 が正しい)")
    print(f"90度回して特徴が変わった {turned_wrong}(0 が正しい)")
    again = [candidate(5, i, SEED)[1:] for i in range(60)]
    print("同じ seed で同じ結果:", again == [candidate(5, i, SEED)[1:] for i in range(60)])


# ---- schemes ----

def scheme_job(job):
    size, holes, k, cluster, count = job
    rng = random.Random(f"schemes/{SEED}/{size}/{holes}/{k}/{cluster}")
    out = []
    for i in range(count):
        board = make_board(size, holes, rng)
        presses = make_presses(board, k, cluster, rng)
        f = analyze(board, presses) or {"done": False}
        f.update(size=size, holes=holes)
        if f["done"]:
            lights = board.lights(presses)
            f["trial"] = run_trials(board, lights, k, f"{job}/{i}")
            f["variant"] = {n: reading_features(board, lights, k, **o) for n, o in VARIANTS.items()}
        out.append(f)
    return out


def schemes(count=20):
    grid = ((5, (0, 2), range(3, 8)), (6, (0, 2, 4, 6), range(3, 10)), (7, (0, 3, 6, 9), range(4, 12)),
            (8, (0, 4, 8), range(5, 13)))
    jobs = [(s, h, k, c, count) for s, hs, ks in grid for h in hs for k in ks for c in CLUSTERS]
    with Pool(WORKERS) as pool:
        everything = [f for out in pool.map(scheme_job, jobs, 1) for f in out]
    pool_ = [f for f in everything if f["done"]]
    print(f"候補 {len(everything)}、読み切れた {len(pool_)}")
    for name, scheme in SCHEMES.items():
        levels = [scheme(f) for f in pool_]
        print(f"\n== {name}")
        for level in range(1, 6):
            v = [f for f, x in zip(pool_, levels) if x == level]
            if not v:
                print(level, "無し")
                continue
            print(f"L{level} {len(v)}問 当たり{100 * len(v) / len(everything):.1f}%",
                  "k", spread([f["k"] for f in v]), "重さ", spread([f["cost"] for f in v]),
                  "合計", spread([f["total"] for f in v]), "固まりとの差", spread([f["hidden"] for f in v]),
                  "手順1回目", share(f["pass1"] > 0 for f in v),
                  *(f"{n} {100 * statistics.mean(f['trial'][n][0] for f in v):.0f}%" for n in TRIALS))
        keep = [(f, x) for f, x in zip(pool_, levels) if x]
        xs = [x for _, x in keep]
        print("順位相関 レベルと", {n: rho(xs, [f[m] for f, _ in keep]) for n, m in
                              (("押す数", "k"), ("大きさ", "size"), ("重さ", "cost"), ("合計", "total"))})
        same_k = defaultdict(list)
        for f, x in keep:
            same_k[f["k"]].append((x, f["cost"]))
        print("押す数をそろえた、レベルと重さの順位相関", {k: rho([a for a, _ in v], [b for _, b in v]) for k, v in sorted(same_k.items())})
        for variant in VARIANTS:
            tally = Counter()
            for f, x in keep:
                new = f["variant"][variant]
                y = scheme({**f, **new}) if new["done"] else None
                tally["同じ" if y == x else "読めない" if y is None else "どれにも当たらない" if y == 0
                      else f"{abs(x - y)}段"] += 1
            print("  ", variant, {n: f"{100 * c / len(keep):.1f}%" for n, c in sorted(tally.items())})


# ---- readable ----

def readable_job(job):
    size, k, cluster, count = job
    rng = random.Random(f"readable/{SEED}/{size}/{k}/{cluster}")
    board = make_board(size, 0, rng)
    out = []
    for _ in range(count):
        f = analyze(board, make_presses(board, k, cluster, rng))
        if f is not None:
            out.append((size, k, f["lit"], f["ways"], f["depth"] if f["done"] else 0))
    return out


def readable(count=40):
    grid = ((4, range(3, 7)), (5, range(3, 10)), (6, range(4, 12)), (7, range(5, 14)), (8, range(6, 14)))
    jobs = [(s, k, c, count) for s, ks in grid for k in ks for c in CLUSTERS]
    jobs.sort(key=lambda j: -j[0] * j[1])
    table, few = defaultdict(list), defaultdict(list)
    with Pool(WORKERS) as pool:
        for out in pool.imap_unordered(readable_job, jobs):
            for size, k, lit, ways, depth in out:
                table[size, k].append((ways, depth))
                if size >= 6 and 6 <= k <= 9:
                    few[min(3, lit // k)].append(depth)
    for (size, k), v in sorted(table.items()):
        print(f"{size}×{size} 押す数{k} {len(v)}問 読み切れない{share(d == 0 for _, d in v)}",
              "1手先/2手先/3手先", "/".join(share(d == x for _, d in v) for x in (1, 2, 3)),
              "最少の消し方が2通り以上", share(w > 1 for w, _ in v))
    print("6×6〜8×8・押す数6〜9 を、点いた明かり÷押す数 で分ける")
    for ratio, v in sorted(few.items()):
        print(f"   {ratio}以上{'' if ratio == 3 else f'{ratio + 1}未満'} {len(v)}問 読み切れない{share(d == 0 for d in v)} 3手先{share(d == 3 for d in v)}")


# ---- sizes ----

def size_job(job):
    size, holes, k, cluster, count = job
    rng = random.Random(f"sizes/{SEED}/{size}/{holes}/{k}/{cluster}")
    out = []
    for i in range(count):
        board = make_board(size, holes, rng)
        presses = make_presses(board, k, cluster, rng)
        start = time.process_time()
        f = analyze(board, presses) or {"done": False, "pass1": 0}
        f.update(size=size, holes=holes, time=time.process_time() - start)
        f["mixed"] = scheme_mixed(f) if f["done"] else 0
        f["level"] = scheme_adopted(f) if f["done"] else 0
        out.append(f)
    return out


def sizes(count=50):
    grid = ((5, (0, 1, 2, 3), range(4, 8)), (6, (0, 2, 4, 6), range(5, 10)), (7, (0, 3, 6, 9), range(6, 12)),
            (8, (0, 4, 8, 12), range(7, 14)), (9, (0, 6, 12, 16), range(8, 14)))
    jobs = [(s, h, k, c, count if s < 9 else count // 2) for s, hs, ks in grid for h in hs for k in ks for c in CLUSTERS]
    jobs.sort(key=lambda j: -j[0] * j[2])
    table = defaultdict(list)
    with Pool(WORKERS) as pool:
        for out in pool.imap_unordered(size_job, jobs):
            for f in out:
                table[f["size"], f["holes"]].append(f)
    for level in (3, 4, 5):
        print(f"\n== L{level} の読み")
        for (size, holes), v in sorted(table.items()):
            mixed = [f for f in v if f["mixed"] == level]
            got = [f for f in v if f["level"] == level]
            print(f"{size}×{size} 穴{holes} 候補{len(v)} 読みが当たる{100 * len(mixed) / len(v):.1f}%",
                  f"うち手順1回目で消える{share(f['pass1'] > 0 for f in mixed)} 採れる{100 * len(got) / len(v):.1f}%", end=" ")
            if len(got) < 5:
                print("(5問未満)")
                continue
            print("k", spread([f["k"] for f in got]), "重さ", spread([f["cost"] for f in got]),
                  "合計", spread([f["total"] for f in got]), "深い読み", spread([f["deep2"] for f in got]),
                  f"合計÷k {statistics.median(f['total'] / f['k'] for f in got):.1f}",
                  "形のままの手順で消せる", share(f["fixed"] > 0 for f in got),
                  f"1問 {sum(f['time'] for f in v) / len(got):.1f}秒")


def small(count=400):
    """L1・L2 の読みを、同じ押す数で大きさだけ変えて比べる。"""
    for level, ks in ((1, (3, 4)), (2, (5, 6))):
        for size in (5, 6, 7, 8):
            rng = random.Random(f"small/{SEED}/{level}/{size}")
            board = make_board(size, 0, rng)
            v = []
            for i in range(count):
                f = analyze(board, make_presses(board, ks[i % 2], CLUSTERS[i % 3], rng))
                if f and f["done"] and scheme_adopted(f) == level:
                    v.append(f)
            print(f"L{level} {size}×{size} 押す数{ks} 当たり{100 * len(v) / count:.0f}%",
                  "十字のまま残る跡÷押す数", spread([f["intact"] / f["k"] for f in v], 2),
                  "全部が十字のまま", share(f["intact"] == f["k"] for f in v),
                  "重さ", spread([f["cost"] for f in v]), "読む段の数", spread([f["steps"] for f in v]))


# ---- levels / compare ----

def level_job(job):
    level, index, holes = job
    start = time.process_time()
    board, presses, _ = draw(level, index, SEED, holes)
    if procedure_solves(level, board, presses, holes_matter=holes is None):
        return index, board.rows, presses, None, "手順で消える", 0, time.process_time() - start
    f = candidate(level, index, SEED, holes)[2]
    state, got = classify(f, holes_matter=holes is None)
    return index, board.rows, presses, f, state, got, time.process_time() - start


def build(level, count, pool, holes=None, limit=200000):
    """候補番号の順に、レベルに当たる問題を count 問とる。"""
    chosen, states, seconds, seen, double = [], Counter(), [], set(), 0
    # まとめて流し、足りたら止める。count 問目より後の候補は数えない
    for first in range(0, limit, 256):
        for index, rows, presses, f, state, got, spent in pool.map(
                level_job, ((level, i, holes) for i in range(first, first + 256)), 4):
            seconds.append(spent)
            states[state if state != "classified" else f"L{got}"] += 1
            if got != level:
                continue
            if not picked(level, f):
                states["弱すぎる・重すぎる"] += 1
                continue
            board = Board(rows)
            key = canonical(board, board.lights(presses))
            if key in seen:
                double += 1
                continue
            seen.add(key)
            chosen.append({**f, "index": index, "rows": rows, "presses": presses, "key": key})
            if len(chosen) == count:
                return chosen, states, seconds, double
    return chosen, states, seconds, double


def chase_effort(board, lights, k):
    """当てはめ直した手順(決めるマスが最も少ない向き)。[試しの数, 順に試す回数, 対応表の回数]。"""
    chase = min((Chase(board, d, table=False) for d in DIRECTIONS), key=lambda c: c.s)
    chase._build_table()
    trial, taps, table_taps, _, _ = chase.solve(lights)
    return trial, taps, table_taps


def extra_job(problem):
    board = Board(problem["rows"])
    lights = board.lights(problem["presses"])
    k = problem["k"]
    problem["trial"] = run_trials(board, lights, k, problem["key"])
    problem["near"] = run_trials(board, lights, k, problem["key"], factor=3)
    problem["chase"] = chase_effort(board, lights, k)
    problem["variant"] = {n: reading_features(board, lights, k, **o) for n, o in VARIANTS.items()}
    return problem


COLUMNS = (("押す数", "k"), ("重さ", "cost"), ("合計", "total"), ("深い読み", "deep2"), ("3手先", "deep3"),
           ("固まりとの差", "hidden"), ("入口", "entry"), ("段の数", "steps"), ("点いた明かり", "lit"),
           ("十字のまま", "intact"), ("惜しいマス", "decoy"))


def report(label, v):
    print(f"\n-- {label} {len(v)}問")
    print("  ", " ".join(f"{n} {spread([f[m] for f in v])}({min(f[m] for f in v)}〜{max(f[m] for f in v)})" for n, m in COLUMNS))
    print("   大きさ", dict(sorted(Counter(f["size"] for f in v).items())), "穴", dict(sorted(Counter(f["holes"] for f in v).items())),
          "寄せ方", dict(sorted(Counter(f["cluster"] for f in v).items())), "押す数", dict(sorted(Counter(f["k"] for f in v).items())))
    print("   深さの出る割合", {d: share(f["depth"] >= d for f in v) for d in (1, 2, 3)},
          "点いた明かり÷マス", spread([f["lit"] / sum(row.count("#") for row in f["rows"]) for f in v], 2))
    for name in TRIALS:
        print(f"   {name}: 最少の3倍まで {100 * statistics.mean(f['near'][name][0] for f in v):.0f}%"
              f" 10倍まで {100 * statistics.mean(f['trial'][name][0] for f in v):.0f}%"
              f" 1.5倍以内 {100 * statistics.mean(f['trial'][name][1] for f in v):.0f}%"
              f" 戻した回数 {statistics.mean(f['trial'][name][3] for f in v):.0f}")
    print("   答えが1通りの盤の割合", share(f["answers"] == 1 for f in v), "答えの数", dict(sorted(Counter(f["answers"] for f in v).items())))
    print("   手順: 1回目で消える", share(f["pass1"] > 0 for f in v), "形のままで消せる(どれかの向き)", share(f["fixed"] > 0 for f in v),
          "当てはめ直して5回以内", share(f["chase"][0] <= 5 for f in v), "試しの数", spread([f["chase"][0] for f in v]),
          "押す回数÷最少: 順に試す", spread([f["chase"][1] / f["k"] for f in v], 1),
          "対応表", spread([f["chase"][2] / f["k"] for f in v], 1))
    print("   順位相関(帯の中)", {f"{a}と{b}": rho([f[x] for f in v], [f[y] for f in v]) for a, x, b, y in (
        ("重さ", "cost", "押す数", "k"), ("合計", "total", "押す数", "k"), ("深い読み", "deep2", "押す数", "k"),
        ("固まりとの差", "hidden", "押す数", "k"), ("固まりとの差", "hidden", "重さ", "cost"))})
    by = defaultdict(list)
    for f in v:
        by[f["size"]].append(f)
    print("   大きさごと", {s: f"{len(x)}問 k{spread([f['k'] for f in x])} 重さ{spread([f['cost'] for f in x])} 合計{spread([f['total'] for f in x])}"
                       for s, x in sorted(by.items())})


def levels(count=100):
    everything = {}
    with Pool(WORKERS) as pool:
        for level in range(1, 6):
            v, states, seconds, double = build(level, count, pool)
            everything[level] = v = pool.map(extra_job, v, 4)
            report(f"L{level}", v)
            seconds.sort()
            print("   候補", len(seconds), "状態", dict(states), f"当たり {100 * len(v) / len(seconds):.1f}% 重複 {double}",
                  f"1候補 p50 {1000 * seconds[len(seconds) // 2]:.1f}ms p95 {1000 * seconds[int(len(seconds) * .95)]:.0f}ms"
                  f" 1問あたり {sum(seconds) / len(v):.2f}秒", flush=True)
            tally = {}
            for name in VARIANTS:
                c = Counter()
                for f in v:
                    new = f["variant"][name]
                    state, got = classify({**f, **new})
                    c[f"L{got}" if got else state] += 1
                tally[name] = dict(c)
            print("   数え方を変えたときのレベル", tally, flush=True)
    keys = Counter(f["key"] for v in everything.values() for f in v)
    print("\nレベルをまたぐ重複", sum(c > 1 for c in keys.values()))
    flat = [(level, f) for level, v in everything.items() for f in v]
    print("レベルとの順位相関", {n: rho([x for x, _ in flat], [f[m] for _, f in flat]) for n, m in COLUMNS + (("大きさ", "size"),)})
    for low in range(1, 5):
        cost, total = (statistics.median(f[n] for f in everything[low]) for n in ("cost", "total"))
        weak = [f for f in everything[low + 1] if f["cost"] < cost and f["total"] < total]
        print(f"L{low + 1} のうち、重さも合計も L{low} の中央値より軽い問題 {len(weak)}")
    print("押す数をそろえた、レベルごとの重さと合計の中央値")
    for k in range(3, 12):
        cells = []
        for level, v in everything.items():
            x = [f for f in v if f["k"] == k]
            if len(x) >= 5:
                cells.append(f"L{level} {statistics.median(f['cost'] for f in x):.0f}/{statistics.median(f['total'] for f in x):.0f}({len(x)}問)")
        print("  ", k, " ".join(cells))
    print("\n最も弱い問題と代表(合計が中央)と最も重い問題")
    for level, v in everything.items():
        order = sorted(v, key=lambda f: (f["total"], f["cost"], f["index"]))
        for label, f in (("弱", order[0]), ("代表", order[len(order) // 2]), ("重", order[-1])):
            print(f"L{level} {label} 候補{f['index']} k{f['k']} 重さ{f['cost']} 合計{f['total']} 差{f['hidden']}")
            board = Board(f["rows"])
            lights = board.lights(f["presses"])
            for r, row in enumerate(f["rows"]):
                print("     " + "".join(" " if ch == "." else "*" if lights >> board.index[r, c] & 1 else "-" for c, ch in enumerate(row))
                      + "   " + "".join(" " if ch == "." else "#" if f["presses"] >> board.index[r, c] & 1 else "-" for c, ch in enumerate(row)))


def compare(count=60):
    with Pool(WORKERS) as pool:
        for label, holes in (("L5 穴あり", None), ("L5 穴なし(ほかの条件は同じ)", (0, 0))):
            v, states, seconds, _ = build(5, count, pool, holes)
            v = pool.map(extra_job, v, 4)
            report(label, v)
            print("   候補", len(seconds), dict(states), f"1問あたり {sum(seconds) / len(v):.1f}秒", flush=True)
            for k in range(7, 12):
                x = [f for f in v if f["k"] == k]
                if x:
                    print(f"   押す数{k} {len(x)}問 重さ {statistics.median(f['cost'] for f in x):.0f} 合計 {statistics.median(f['total'] for f in x):.0f}"
                          f" 対応表の回数 {statistics.median(f['chase'][2] for f in x):.0f}")


# 案: (名前, 読みのレベル, 穴の数の範囲, 形のままの手順で消せる向きの数の上限)
GATES = (("a 初めの案 穴2〜4・条件なし", 4, (2, 4), 4), ("b1 穴2〜4・効く向き0", 4, (2, 4), 0), ("b2 穴3〜5・効く向き0", 4, (3, 5), 0),
         ("b3 穴4〜6・効く向き0", 4, (4, 6), 0), ("c1 穴2〜4・効く向き1以下", 4, (2, 4), 1),
         ("c2 穴3〜5・効く向き1以下", 4, (3, 5), 1), ("d L4 は穴なし", 4, (0, 0), 4),
         ("L3 穴なし", 3, (0, 0), 4), ("L3 穴1〜3・条件なし", 3, (1, 3), 4), ("L3 穴2〜3・効く向き0", 3, (2, 3), 0),
         ("L5 穴4〜6・効く向き0", 5, (4, 6), 0), ("b4 穴3〜4・効く向き0", 4, (3, 4), 0))


def gate_job(job):
    """案の条件のうち、読まずに分かるものを先に確かめる。戻り値は (状態, 問題, かかった時間)。"""
    level, holes, limit, index = job
    turn = conditions(level, holes)
    size, hole, k, cluster = turn[index % len(turn)]
    rng = random.Random(f"gates/{SEED}/{level}/{holes}/{limit}/{index}")
    start = time.process_time()

    def out(state, f=None):
        return state, f, time.process_time() - start
    board = make_board(size, hole, rng)
    presses = make_presses(board, k, cluster, rng)
    if board.minimum(presses) != presses or any(popcount(presses ^ v) == k for v in board.coset[1:]):
        return out("最少でないか、2通り以上")
    lights = board.lights(presses)
    if chase_first_pass(board, lights):
        return out("手順の1回目で消える")
    fixed = chase_fixed_form(board, lights)
    if fixed > limit:
        return out("形のままの手順が効く")
    f = analyze(board, presses)
    if not f["done"]:
        return out("読み切れない")
    if scheme_adopted(f) != level:
        return out("ほかの読み")
    if not picked(level, f):
        return out("弱すぎる・重すぎる")
    f.update(size=size, holes=hole, cluster=cluster, index=index, rows=board.rows, presses=presses, key=canonical(board, lights))
    return out("当たり", f)


def layout(rows):
    """穴の形。回転・反転をまとめる。"""
    board = Board(rows)
    return canonical(board, 0)


def beside_hole(f):
    """(答えのうち穴の隣にあるマスの割合, 盤のうち穴の隣にあるマスの割合)。"""
    board = Board(f["rows"])
    size = len(f["rows"])
    near = [any(0 <= r + a < size and 0 <= c + b < size and (r + a, c + b) not in board.index
                for a, b in DIRECTIONS.values()) for r, c in board.cells]
    return sum(near[p] for p in bits(f["presses"])) / f["k"], sum(near) / board.n


def clue_job(f):
    """手順では消えない問題しか出ないと気づいた人の読みでの、(正しいか, 特徴)。"""
    board = Board(f["rows"])
    lights = board.lights(f["presses"])
    clues = procedure_clues(board, f["fixed"] == 0)
    result = ClueReader(board, clues).read(lights, f["k"], 3)
    pressed = sum(1 << p for s in result["steps"] for p in s["presses"])
    return pressed & ~f["presses"] == 0 and result["done"], summarize(result, f["k"])


def gates(number, count=100):
    name, level, holes, limit = GATES[number]
    v, states, seconds, seen = [], Counter(), 0.0, set()
    with Pool(WORKERS) as pool:
        first = 0
        while len(v) < count and first < 200000:
            for state, f, spent in pool.map(gate_job, ((level, holes, limit, i) for i in range(first, first + 1500)), 25):
                if len(v) == count:
                    break
                seconds += spent
                states[state] += 1
                if f and f["key"] not in seen:
                    seen.add(f["key"])
                    v.append(f)
            first += 1500
        v = pool.map(extra_job, v, 4)
        clued = pool.map(clue_job, v, 4)
    report(name, v)
    print("   選び方に気づいた人の読み: 誤り", sum(not ok for ok, _ in clued), "重さ", spread([g["cost"] for _, g in clued]),
          "合計", spread([g["total"] for _, g in clued]), "入口が1以上", share(g["entry"] > 0 for _, g in clued),
          "読みが元のレベルのまま", share(scheme_mixed({**f, **g}) == level for f, (_, g) in zip(v, clued)),
          "穴の数ごと", {h: share(scheme_mixed({**f, **g}) == level for f, (_, g) in zip(v, clued) if f["holes"] == h)
                    for h in range(holes[0], holes[1] + 1)})
    total = sum(states.values())
    print("   候補", total, dict(states), f"当たり {100 * len(v) / total:.2f}% 1問あたり {seconds / len(v):.2f}秒")
    print("   効く向きの数", dict(sorted(Counter(f["fixed"] for f in v).items())),
          f"下向きだけなら {100 * statistics.mean(chase_fixed_form(Board(f['rows']), Board(f['rows']).lights(f['presses']), ('下',)) for f in v):.0f}%")
    if holes[1]:
        shapes = Counter(layout(f["rows"]) for f in v)
        print("   穴の形", len(shapes), "種類、1つの形の最多", max(shapes.values()),
              "組ごと(問題の数/形の数/1つの形の最多)", {f"{s}×{s}穴{h}": f"{len(x)}/{len(set(x))}/{max(Counter(x).values())}"
              for s in (6, 7) for h in range(holes[0], holes[1] + 1)
              for x in [[layout(f["rows"]) for f in v if f["size"] == s and f["holes"] == h]] if x})
        near = [beside_hole(f) for f in v]
        print(f"   穴の隣のマス: 答えのうち {100 * statistics.mean(a for a, _ in near):.0f}%、盤のうち {100 * statistics.mean(b for _, b in near):.0f}%")
    print("   押す数ごとの重さ/合計", {k: f"{statistics.median(f['cost'] for f in x):.0f}/{statistics.median(f['total'] for f in x):.0f}({len(x)}問)"
                            for k in range(6, 12) for x in [[f for f in v if f["k"] == k]] if len(x) >= 5})
    print("   合計÷対応表を覚えた人の押す回数", spread([f["total"] / f["chase"][2] for f in v], 2),
          "対応表を覚えた人の押す回数", spread([f["chase"][2] for f in v]))
    for n in VARIANTS:
        c = Counter()
        for f in v:
            g = {**f, **f["variant"][n]}
            got = scheme_adopted(g) if g["done"] else None
            c["読み切れない" if got is None else f"L{got}" if got else "どれにも当たらない"] += 1
        print("  ", n, dict(c))


def top(count=60):
    """L5 の条件(読み・見た目・手順)のまま、大きさを変える。穴の割合は 10〜17%、押す数はその大きさで読み切れる範囲。"""
    for size, holes, ks in ((6, (4, 6), (6, 9)), (7, (5, 7), (7, 11)), (8, (6, 9), (8, 13))):
        # 子プロセスへ基準表を引き継ぐため、書き替えてから Pool を作る
        STANDARDS[5] = {"size": (size, size), "holes": holes, "k": ks}
        with Pool(WORKERS) as pool:
            v, _, seconds, _ = build(5, count, pool)
            v = pool.map(extra_job, v, 4)
        report(f"L5 を {size}×{size} 穴{holes} 押す数{ks} で", v)
        print("   候補", len(seconds), f"1問あたり {sum(seconds) / len(v):.1f}秒", "合計÷押す数の中央値",
              f"{statistics.median(f['total'] / f['k'] for f in v):.1f}", flush=True)


def supply():
    board = Board(["#####"] * 5)
    for k in (3, 4, 5):
        keys, total = set(), 0
        for combo in combinations(range(25), k):
            total += 1
            presses = sum(1 << i for i in combo)
            f = analyze(board, presses)
            if f:
                f.update(size=5, holes=0)
                if classify(f)[1] == 1 and picked(1, f):
                    keys.add(canonical(board, board.lights(presses)))
        print(f"5×5 押す数{k}: 押し方 {total} 通りのうち L1 は回転・反転をまとめて {len(keys)} 問")


# ---- expected ----

FEATURES = ("k", "answers", "ways", "done", "depth", "steps", "deep2", "deep3", "cost", "total", "entry", "hidden",
            "intact", "lit", "pass1", "fixed", "greedy", "cross")


def dump(level, index, board, presses, f, state, got):
    lights = board.lights(presses)

    def grid(mask):
        return ["".join("." if (r, c) not in board.index else str(mask >> board.index[r, c] & 1)
                        for c in range(len(board.rows))) for r in range(len(board.rows))]
    out = {"stream": level, "index": index, "lights": grid(lights), "presses": grid(presses), "state": state, "level": got,
           "picked": bool(got) and picked(got, f)}
    if f is not None:
        out["features"] = {n: round(f[n], 9) if isinstance(f[n], float) else f[n] for n in FEATURES if n in f}
        if f["done"]:
            out["reading"] = [{"depth": s["depth"], "cost": s["cost"], "presses": [list(board.cells[p]) for p in s["presses"]]}
                              for s in Reader(board).read(lights, f["k"])["steps"]]
    return out


# 難易度の資料 §7 の問題(弱い・代表・重い)の候補番号
SHOWN = {1: (1, 316, 357), 2: (10, 82, 1696), 3: (30, 597, 3592), 4: (11886, 23642, 515), 5: (502, 1729, 3401)}


def expected(count=12):
    cases, summary = [], {}
    for level in range(1, 6):
        states, got_count, other, index = Counter(), 0, Counter(), 0
        while got_count < count:
            board, presses, _ = draw(level, index, SEED)
            solved = procedure_solves(level, board, presses)
            if solved and other[solved] >= 3:
                states["手順で消える"] += 1
                index += 1
                continue
            f = candidate(level, index, SEED)[2]
            state, got = classify(f)
            states["手順で消える" if solved else f"L{got}" if got else state] += 1
            kind = solved or (state, got)
            if got == level and picked(level, f):
                got_count += 1
                cases.append(dump(level, index, board, presses, f, state, got))
            elif other[kind] < 3:
                other[kind] += 1
                cases.append(dump(level, index, board, presses, f, state, got))
            index += 1
        summary[f"L{level}"] = {"candidates": index, "states": dict(states)}
        for shown in SHOWN[level]:
            if all((c["stream"], c["index"]) != (level, shown) for c in cases):
                board, presses, f = candidate(level, shown, SEED)
                cases.append(dump(level, shown, board, presses, f, *classify(f)))
    path = Path(__file__).with_suffix(".expected.json")
    head = {"seed": SEED, "note": "探索の打ち切りは無い(深さ3までを全部調べる)。穴は '.'、明かり・押すマスは '1'。"
            " 生成は Python の乱数に依るので、盤から特徴とレベルを求め直して突き合わせる。",
            "supply": summary}
    body = ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in cases)
    path.write_text(json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "cases": [\n' + body + "\n ]\n}\n", encoding="utf-8")
    json.loads(path.read_text(encoding="utf-8"))
    print(path.name, len(cases), "問", summary)


if __name__ == "__main__":
    commands = {"check": check, "schemes": schemes, "readable": readable, "sizes": sizes, "small": small, "levels": levels,
                "compare": compare, "gates": gates, "top": top, "supply": supply, "expected": expected}
    commands[sys.argv[1]](*map(int, sys.argv[2:]))
