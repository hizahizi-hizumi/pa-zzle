"""Hidato（ナンバースネーク）の難易度の計測: 候補を作って特徴を測り、案と大きさを比べる。

使い方:
  python3 number_snake_difficulty_report.py pool <キャッシュの置き場所>   候補を作って測る（4プロセス）
  python3 number_snake_difficulty_report.py <表の名前> <キャッシュの置き場所>
"""

import json
import os
import sys
import time
from collections import Counter
from multiprocessing import Pool
from statistics import mean, median

from number_snake_difficulty import (
    CONDITIONS, LEVELS, Board, Rand, bits, canonical, classify, facts, facts_of, features, generate, held,
    kind_of, make, mixed_path, naive_order, naive_try, read, read_answer, solve, strong_ahead,
)

# (行, 列): 条件ごとの候補の数
SIZES = {(4, 4): 25, (5, 5): 40, (6, 6): 40, (8, 6): 40, (7, 7): 40, (10, 7): 20,
         (8, 8): 40, (11, 8): 20, (9, 9): 20, (11, 9): 12}
KEEPS = [0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0]
LONGESTS = [3, 5, 8, 99]
VARIANTS = {
    "数字とマスを一緒に数える": {"merge": 1},
    "マスの読みを先にする": {"cell_first": 1},
    "まっすぐの歩数で届くかを見る": {"straight": 1},
    "見えている数字の隣だけ決める": {"ends_only": 1},
    "仮置きでマスの側から見ない": {"no_cell_target": 1},
    "間の途中の数字にも仮置きする": {"middle": 1},
    "候補4つまでの数字だけ仮置きする": {"alts": 3},
    "1か所ずつ決める": {"one": 1},
    "2つの数字が2マスを分け合う読みを足す": {"pair": 1},
    "3つの数字が3マスを使い切る読みを足す": {"triple": 1},
    "2マスに入る数字が同じ2つだけの読みを足す": {"two": 1},
    "2つ組・3つ組・同じ2つの読みを全部足す": {"pair": 1, "triple": 1, "two": 1},
    "マスの側で3つまで消す": {"cell_alts": 3},
    "マスの側で5つまで消す": {"cell_alts": 5},
    "同じマスを2度通る置き方を、置く数字を決める読みで見ない": {"no_exit": 1},
    "行き止まりだけを、置く数字を決める読みで見る": {"rules": ("back",)},
}


def essence(log, left):
    if left:
        return None
    st = [e for e in log if e["stage"] >= 3]
    return [max((e["depth"] for e in st), default=-1), len(st),
            sum(e["depth"] >= 1 for e in st), sum(e["depth"] >= 2 for e in st),
            int(any(e["stage"] == 2 for e in log))]


def measure(job):
    rows, cols, keep, longest, seed, walls, vary = job
    t0 = time.perf_counter()
    board, path, given, over = make(rows, cols, seed, keep, longest, walls=walls)
    t1 = time.perf_counter()
    log, left = read(board, given)
    t2 = time.perf_counter()
    f = features(board, given, log, left)
    f.update(rows=rows, cols=cols, keep=keep, longest=longest, seed=seed, walls=walls, over=over[0],
             gen=t1 - t0, readtime=t2 - t1, path=path, given=given)
    f["seq"] = [e["stage"] for e in log]
    f["stallkinds"] = [[e["depth"], e["load"], e["kinds"], e["spots"], e["open"]] for e in log if e["stage"] >= 3]
    f["strong"] = strong_ahead(board, given) if f["s1"] and not left else 0
    f["near3"] = read(board, given, {"near": 3, "depth": -1})[1] == 0
    rng = Rand(f"naive:{job[:6]}")
    f["var"], f["adopted"] = {}, {}
    for name, o in VARIANTS.items() if vary else ():
        log2 = read(board, given, dict(o, one=rng) if "one" in o else o)
        f["var"][name] = essence(*log2)
        g = facts_of(board, given, *log2, f["strong"])
        f["adopted"][name] = kind_of(g) if g else "不能"
    if not left:
        assert read_answer(board, given, log) == path
        f["held"] = held(board, given, log)
    else:
        mlog, mleft = read(board, given, {"memo": 1})
        f["memo"] = [mleft == 0, max((e.get("notes", 0) for e in mlog), default=0),
                     read(board, given, {"memo": 1, "middle": 1, "alts": 20})[1] == 0]
    h = f["hidden"]
    f["naive_red"] = [naive_order(board, given, rng, False, 4 * h) for _ in range(3)]
    f["naive_count"] = [naive_order(board, given, rng, True, 4 * h) for _ in range(3)]
    f["naive_try"] = [naive_try(board, given, rng, 60) for _ in range(5)]
    w = board.width
    steps = [abs(a // w - b // w) + abs(a % w - b % w) for a, b in zip(path, path[1:])]
    links = {frozenset(p) for p in zip(path, path[1:])}
    f["diag"] = sum(s == 2 for s in steps) / len(steps)
    f["cross"] = sum(1 for a, b in zip(path, path[1:]) if abs(a - b) == w + 1
                     and frozenset((min(a, b) + 1, max(a, b) - 1)) in links)
    f["straight"] = sum(b - a == c - b for a, b, c in zip(path, path[1:], path[2:])) / (len(path) - 2)
    return f


def cache(folder, name):
    return os.path.join(folder, f"number_snake_{name}.jsonl")


def build(folder, name, jobs):
    t = time.time()
    with Pool(4) as pool, open(cache(folder, name), "w") as out:
        for f in pool.imap(measure, jobs, chunksize=4):
            out.write(json.dumps(f, ensure_ascii=False) + "\n")
    print(name, len(jobs), "件", round(time.time() - t, 1), "秒")


def load(folder, name):
    with open(cache(folder, name)) as fp:
        return [json.loads(line) for line in fp]


def count_answers(rows, cols, given, limit=2):
    """部品を使わない別の数え上げ。1から順に隣へ進み、答えを limit まで数える。"""
    n, w = rows * cols, cols + 1
    seen = {k: divmod(c, w) for k, c in enumerate(given) if c >= 0}
    after = [min(j for j in seen if j >= k) for k in range(n)]
    used, count = set(seen.values()), 0

    def go(k, r, c):
        nonlocal count
        if count >= limit:
            return
        if k == n:
            count += 1
            return
        if k in seen:
            y, x = seen[k]
            if max(abs(y - r), abs(x - c)) == 1:
                go(k + 1, y, x)
            return
        ty, tx = seen[after[k]]
        for y in range(max(0, r - 1), min(rows, r + 2)):
            for x in range(max(0, c - 1), min(cols, c + 2)):
                if (y, x) not in used and max(abs(y - ty), abs(x - tx)) <= after[k] - k:
                    used.add((y, x))
                    go(k + 1, y, x)
                    used.discard((y, x))

    go(1, *seen[0])
    return count


def count_solved(board, given, limit=2):
    """部品の探索で数えた答えの数と、調べた局面の数。"""
    free = board.full
    for c in given:
        if c >= 0:
            free ^= 1 << c
    budget, found = [10 ** 6], []
    solve(board, given, free, budget, found, limit)
    return len(found), 10 ** 6 - budget[0]


ANSWER_LIMIT = 50


def hide_more(given, more, seed):
    """答えが2つ以上ある盤面も作るため、見えている数字をさらに more 個隠す（1と最後は残す）。"""
    out, rng = given[:], Rand(f"more:{seed}")
    for _ in range(more):
        out[rng.choice([k for k in range(1, len(out) - 1) if out[k] >= 0])] = -1
    return out


def check(job):
    side, number, more = job
    board, _, given, _ = make(side, side, number, KEEPS[number % len(KEEPS)], 99)
    given = hide_more(given, more, number)
    return side, more, count_answers(side, side, given, ANSWER_LIMIT), count_solved(board, given, ANSWER_LIMIT)[0]


def cmd_check(folder):
    """別の数え上げと、部品の探索が数えた答えの数を比べる。"""
    jobs = [(5, n, m) for n in range(200) for m in (0, 1, 2, 3)] + [(6, n, m) for n in range(80) for m in (0, 1, 2)]
    with Pool(4) as pool:
        got = pool.map(check, jobs, chunksize=4)
    for key in sorted({g[:2] for g in got}):
        some = [g for g in got if g[:2] == key]
        print(f"{key[0]}×{key[0]} さらに隠した数 {key[1]}: {len(some)}盤、数が違う盤 {sum(g[2] != g[3] for g in some)}、"
              f"答えの数 {q(g[2] for g in some)}（{ANSWER_LIMIT} で止める）、答えが1つ {sum(g[2] == 1 for g in some)}")


def cmd_walls(folder):
    for w in (0.1, 0.2, 0.3):
        build(folder, f"7x7wall{w}", [(7, 7, k, g, s, w, 0) for s in range(20) for k in KEEPS for g in LONGESTS])


def cmd_deep(folder):
    """数字の少ない盤面だけを、大きさごとに同じ数だけ作る（上限を比べるため）。"""
    for r, c in [(5, 5), (6, 6), (8, 6), (7, 7), (10, 7), (8, 8), (11, 8), (9, 9)]:
        build(folder, f"deep{r}x{c}",
              [(r, c, k, g, s, 0, 0) for s in range(1000, 1100) for k in (0, 0.35, 0.4) for g in (5, 8, 99)])


def cmd_pool(folder):
    for (r, c), n in SIZES.items():
        build(folder, f"{r}x{c}", [(r, c, k, g, s, 0, int(r == c)) for s in range(n) for k in KEEPS for g in LONGESTS])


def pct(values, p):
    v = sorted(values)
    return v[min(len(v) - 1, int(p * len(v)))]


def q(values):
    """10 / 50 / 90 パーセンタイル。"""
    v = list(values)
    return "/".join(f"{pct(v, p):.3g}" for p in (0.1, 0.5, 0.9)) if v else "-"


def rank(v):
    order = sorted(range(len(v)), key=lambda i: v[i])
    r, i = [0] * len(v), 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2
        i = j + 1
    return r


def rho(a, b):
    """順位相関。どちらかが一定なら None。"""
    a, b = rank(a), rank(b)
    ma, mb = mean(a), mean(b)
    d = (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** 0.5
    return round(sum((x - ma) * (y - mb) for x, y in zip(a, b)) / d, 2) if d else None


def tries(f):
    """基本の読みに試し置きを足した解き方で、外れた試しの数（5回の中央値。60 で打ち切り）。"""
    return median(w[0] if w else 60 for w in f["naive_try"])


def pushed(f):
    """外れた試し3回以内、戻した数字が置く数字の数以内で解けた割合。"""
    return mean(w is not None and w[0] <= 3 and w[1] <= f["hidden"] for w in f["naive_try"])


def walked(f, name="naive_count"):
    """1から順に置く解き方で、戻した数字が置く数字の数以内で解けた割合。"""
    return mean(x is not None and x <= f["hidden"] for x in f[name])


def top_held(f):
    return max((h[0] for h in f.get("held", [])), default=0)


def plan_reads(f, e):
    return (1 if (f["cellreads"] == 0) else 2) if e[0] < 0 else min(e[0] + 3, 5)


def plan_scale(f, e):
    side, shown = f["rows"], f["shown"]
    if side == 5 and shown >= 0.55:
        return 1
    if side == 6 and shown >= 0.48:
        return 2
    if side == 7:
        return 3 if shown >= 0.42 else 4
    return 5 if side == 8 and shown < 0.42 else None


def plan_long(f, e):
    x = f["long"]
    return 1 if x <= 2 else 2 if x == 3 else 3 if x == 4 else 4 if x <= 6 else 5


def plan_entry(f, e):
    if e[0] < 0:
        return 1 if f["entry"] >= 0.45 else 2
    return 3 if f["before"] >= 0.6 else 4 if f["before"] >= 0.25 else 5


def plan_count(f, e):
    if e[0] < 0:
        return 1 if (f["cellreads"] == 0) else 2
    return 3 if e[2] == 0 else 4 if e[2] <= 2 else 5


def plan_contest(f, e):
    if e[0] < 0:
        return 1 if (f["cellreads"] == 0) else 2
    if e[2] == 0:
        return 3
    x = sum(1 for d, _, kinds, _, _ in f["stallkinds"] if d >= 1 and "gap" in kinds)
    return None if x == 0 else 4 if x <= 2 else 5


def plan_adopted(f, e):
    held_ = top_held(f)
    return kind_of({"now": e[1] - e[2], "ahead": e[2], "held": held_, "cells": f["cellreads"],
                    "strong": f["strong"], "longest": f["long"], "entry": f["entry"], "ordered": f["order"] == 1})


PLANS = {
    "A 読みの種類と深さ": plan_reads, "B 広さと数字の少なさ": plan_scale, "C 間の長さ": plan_long,
    "D 入口の狭さ": plan_entry, "E 読みの種類と先読みの回数": plan_count,
    "F 別の道との取り合いの回数": plan_contest, "G E＋頭に置く数（採用）": plan_adopted,
}


def table(rows, plan, note=""):
    ok = [f for f in rows if not f["left"]]
    groups = {}
    for f in ok:
        level = plan(f, [f["depth"], f["stalls"], f["s1"], f["s2"], 0])
        if level:
            groups.setdefault(level, []).append(f)
    print(f"## {note}: 候補 {len(rows)}、評価不能 {len(rows) - len(ok)}")
    for level in sorted(groups):
        g = groups[level]
        print(f"  L{level} {len(g)}件 1問あたり{len(rows) / len(g):.0f}候補"
              f" 置く数{q(f['hidden'] for f in g)} 見える割合{q(f['shown'] for f in g)}"
              f" すぐ{q(f['s0'] for f in g)} 先{q(f['s1'] for f in g)} 頭{q(top_held(f) for f in g)}"
              f" 候補の多さ{q(f['width'] for f in g)} 止まる前{q(f['before'] for f in g)}"
              f" 外れ{q(tries(f) for f in g)} 押し切り{mean(map(pushed, g)):.2f}"
              f" 1から{mean(map(walked, g)):.2f} 先0の割合{mean(f['s1'] == 0 for f in g):.2f}"
              f" ρ先-置く数{rho([f['s1'] for f in g], [f['hidden'] for f in g])}")
    return groups


def cmd_plans(folder):
    """案の比較。同じ候補（5×5〜8×8、各 1,280）に全案を当てる。壁の案は 7×7 で比べる。"""
    rows = [f for n in ("5x5", "6x6", "7x7", "8x8") for f in load(folder, n)]
    for name, plan in PLANS.items():
        table(rows, plan, name)
        base = [(f, plan(f, [f["depth"], f["stalls"], f["s1"], f["s2"], 0])) for f in rows if not f["left"]]
        if plan in (plan_reads, plan_count, plan_adopted) and base[0][0]["var"]:
            for v in VARIANTS:
                moved = Counter()
                for f, level in base:
                    if plan is plan_adopted:  # 頭に置く数も、その数え方で測り直す
                        new = f["adopted"][v]
                    else:
                        new = plan(f, f["var"][v]) if f["var"][v] else "不能"
                    if new != level:
                        moved[level, new] += 1
                tops = sum(level == 5 for _, level in base)
                print(f"    数え方: {v} 変わる {sum(moved.values()) / len(base):.3f}"
                      f" L5 のうち {sum(n for (old, _), n in moved.items() if old == 5) / max(1, tops):.3f} {dict(moved)}")
    for n in ("7x7", "7x7wall0.1", "7x7wall0.2", "7x7wall0.3"):
        table(load(folder, n), plan_count, "E " + n)


def cmd_sizes(folder):
    """大きさの比較。数字の少ない盤面を大きさごとに 900 候補。小さい側の端は全条件の候補で見る。"""
    for n in ("4x4", "5x5"):
        ok = [f for f in load(folder, n) if not f["left"]]
        print(f"{n}（全条件）先が要る{mean(f['s1'] > 0 for f in ok):.3f} 置く数{q(f['hidden'] for f in ok)}"
              f" 1から歩数も{mean(map(walked, ok)):.2f} 押し切り{mean(map(pushed, ok)):.2f}")
    for n in ("5x5", "6x6", "8x6", "7x7", "10x7", "8x8", "9x9", "11x8"):
        rows = load(folder, "deep" + n)
        ok = [f for f in rows if not f["left"]]
        rate = [f["s1"] / f["hidden"] for f in ok]
        se = (sum((x - mean(rate)) ** 2 for x in rate) / len(rate)) ** 0.5 / len(rate) ** 0.5
        top = [f for f in ok if plan_adopted(f, [f["depth"], f["stalls"], f["s1"], f["s2"], 0]) == 5]
        print(f"{n} 評価不能{1 - len(ok) / len(rows):.3f} 置く数{q(f['hidden'] for f in ok)}"
              f" 先の平均{mean(f['s1'] for f in ok):.2f} 置く数100個あたり{100 * mean(rate):.2f}±{100 * se:.2f}"
              f" 先3回以上{mean(f['s1'] >= 3 for f in ok) * len(ok) / len(rows):.3f}"
              f" ρ先-置く数{rho([f['s1'] for f in ok], [f['hidden'] for f in ok])}"
              f" | L5の形 {len(top)}件 先{q(f['s1'] for f in top)} 置く数{q(f['hidden'] for f in top)}"
              f" 外れ{q(tries(f) for f in top)} 押し切り{mean(map(pushed, top)):.2f}"
              f" | 生成ms{q(1000 * f['gen'] for f in rows)} 読みms{q(1000 * f['readtime'] for f in rows)}"
              f" 打ち切り{mean(f['over'] > 0 for f in rows):.2f}")


def cmd_kinds(folder):
    """仮置きが行き詰まる理由の内訳と、メモの要る量。"""
    for n in ("5x5", "6x6", "7x7", "8x8"):
        rows = [f for f in load(folder, n) + load(folder, "deep" + n)]
        ok = [f for f in rows if not f["left"]]
        for name, test in (("すぐ", lambda d: d == 0), ("先", lambda d: d >= 1)):
            ks = [k for f in ok for d, _, k, _, _ in f["stallkinds"] if test(d)]
            print(n, name, len(ks), {x: round(mean(x in k for k in ks), 2) for x in ("cell", "gap", "own")},
                  "cellだけ", round(mean(k == ["cell"] for k in ks), 2), "gapだけ", round(mean(k == ["gap"] for k in ks), 2))
        loads = [x[1] for f in ok for x in f["stallkinds"]]
        hs = [h for f in ok for h in f["held"]]
        bad = [f for f in rows if f["left"]]
        print("   消す候補", Counter(loads), "頭に置く数の最大", sorted(Counter(h[0] for h in hs).items()),
              "合計", q(h[1] for h in hs))
        print("   評価不能", len(bad), "/", len(rows), "メモで解ける", sum(f["memo"][0] for f in bad),
              "仮置きする数字も広げると", sum(f["memo"][2] for f in bad), "書く候補の数", q(f["memo"][1] for f in bad if f["memo"][0]))


def cmd_shape(folder):
    """道の混ぜ方ごとの形と、道どうしの似かた（8×8 で 60 本）。"""
    board = Board(8, 8)
    w = board.width
    for mix in (0, 1, 3, 10, 30, 100):
        paths = [mixed_path(board, Rand(f"shape:{mix}:{s}"), mix) for s in range(60)]
        diag, straight, cross, corner = [], [], [], []
        for p in paths:
            links = {frozenset(x) for x in zip(p, p[1:])}
            diag.append(mean(abs(a - b) in (w - 1, w + 1) for a, b in zip(p, p[1:])))
            straight.append(mean(b - a == c - b for a, b, c in zip(p, p[1:], p[2:])))
            cross.append(sum(abs(a - b) == w + 1 and frozenset((min(a, b) + 1, max(a, b) - 1)) in links
                             for a, b in zip(p, p[1:])))
            corner.append(any(x // w in (0, 7) and x % w in (0, 7) for x in (p[0], p[-1])))
        near = []
        for i, a in enumerate(paths):
            ea = {frozenset((x // w, x % w) for x in e) for e in zip(a, a[1:])}
            for b in paths[i + 1:]:
                eb = [((x // w, x % w), (y // w, y % w)) for x, y in zip(b, b[1:])]
                best = 0
                for t in range(8):
                    def turn(c):
                        r, k = (c[1], c[0]) if t & 1 else c
                        return (7 - r if t & 2 else r, 7 - k if t & 4 else k)
                    best = max(best, sum(frozenset((turn(x), turn(y))) in ea for x, y in eb))
                near.append(best / 63)
        print(f"混ぜ{mix}: 斜め{q(diag)} まっすぐ{q(straight)} 交差{q(cross)} 端が角{mean(corner):.2f}"
              f" 似かた{q(near)} 最大{max(near):.2f}")


def turned(board, given, t, back):
    w, n, s = board.width, board.size, board.rows
    out = []
    for c in given:
        if c < 0:
            out.append(-1)
            continue
        r, k = divmod(c, w)
        r, k = (k, r) if t & 1 else (r, k)
        out.append((s - 1 - r if t & 2 else r) * w + (s - 1 - k if t & 4 else k))
    return out[::-1] if back else out


def one(job):
    """採った案の生成で1候補を作り、レベルが合えば全部の特徴も測る。"""
    level, number, sides, want = job
    t = time.perf_counter()
    board, path, given, over, cond = generate(level, number, sides)
    f = facts(board, given)
    got = classify(board, f)
    kind = kind_of(f) if f else None
    out = {"level": level, "number": number, "got": got, "kind": kind, "side": board.rows, "cond": cond,
           "over": over[0], "facts": f, "ms": 1000 * (time.perf_counter() - t)}
    if kind == level and want:
        job = (board.rows, board.cols, cond[0], cond[1], number, 0, 0)
        out["f"] = measure(job)
        out["key"] = canonical(board.rows, board.cols, given)
        rng = Rand(f"variants:{number}")
        out["var"] = {}
        for name, o in VARIANTS.items():
            g = facts(board, given, dict(o, one=rng) if "one" in o else o, f["strong"])
            out["var"][name] = kind_of(g) if g else "不能"
        out["turn"] = all((facts(board, turned(board, given, t, b)) == f) for t, b in ((3, 0), (5, 1), (0, 1)))
    return out


SHARES = {
    "同じ広さ（全部 7×7）": {n: (7, 7) for n in LEVELS},
    "重ねて広げる（採用）": {n: LEVELS[n]["sides"] for n in LEVELS},
    "重ねて広げる・上限 7×7": {1: (5, 5), 2: (5, 6), 3: (6, 6), 4: (6, 7), 5: (7, 7)},
}
SAMPLE = 80


def cmd_final(folder):
    """採った案で小さな問題集を作り、大きさの割り当て方を比べ、検査に要る量を出す。"""
    with Pool(4) as pool:
        for name, share in SHARES.items():
            print("#", name)
            groups = {}
            for level, sides in share.items():
                took, seen, kept, states, start = 0, [], [], Counter(), time.time()
                while len(kept) < SAMPLE and took < 12000:
                    batch = [(level, n, sides, 1) for n in range(took, took + 400)]
                    took += 400
                    for x in pool.map(one, batch, chunksize=10):
                        seen.append(x)
                        states[str(x["kind"] if x["facts"] else "評価不能")] += 1
                        if x["kind"] == level:
                            kept.append(x)
                if name.endswith("（採用）"):
                    print(f" L{level} 候補{took} 当たり{len(kept)} 1問あたり{took / max(1, len(kept)):.1f}"
                          f" ms{q(x['ms'] for x in seen)} {time.time() - start:.1f}秒 {dict(states)}"
                          f" 打ち切り{mean(x['over'] > 0 for x in seen):.2f}")
                groups[level] = kept
            report(groups, full=name.endswith("（採用）"))


def cmd_top(folder):
    """レベル5を 7×7 と 8×8 で150問ずつ作り、広さの差を小さな問題集より細かく比べる。"""
    with Pool(4) as pool:
        for side in (7, 8):
            took, kept = 0, []
            while len(kept) < 150 and took < 40000:
                batch = [(5, n, (side, side), 0) for n in range(took, took + 400)]
                took += 400
                kept += [x["number"] for x in pool.map(one, batch, chunksize=10) if x["kind"] == 5]
            kept = kept[:150]
            fs = [x["f"] for x in pool.map(one, [(5, n, (side, side), 1) for n in kept], chunksize=5)]
            push = [pushed(f) for f in fs]
            share = mean(push)
            error = (mean((x - share) ** 2 for x in push) / len(push)) ** 0.5
            print(f"{side}×{side} 候補{took} {len(fs)}問 押し切り{share:.3f}±{error:.3f} 外れ{q(tries(f) for f in fs)}"
                  f" 外れの平均{mean(tries(f) for f in fs):.1f} 先{q(f['s1'] for f in fs)} 先の平均{mean(f['s1'] for f in fs):.2f}"
                  f" 頭{q(top_held(f) for f in fs)} 置く数{q(f['hidden'] for f in fs)}", flush=True)


def report(groups, full):
    every = [(level, x["f"]) for level, g in groups.items() for x in g]
    print(" ρ 広さとレベル", rho([f["size"] for _, f in every], [level for level, _ in every]))
    for level, g in groups.items():
        fs = [x["f"] for x in g]
        if not fs:
            print(f" L{level} 0件")
            continue
        for side in sorted({f["rows"] for f in fs}) if full else [None]:
            h = [f for f in fs if side in (None, f["rows"])]
            print(f" L{level} {side or ''} {len(h)}件 置く数{q(f['hidden'] for f in h)} 見える{q(f['shown'] for f in h)}"
                  f" すぐ{q(f['s0'] for f in h)} 先{q(f['s1'] for f in h)} 頭{q(top_held(f) for f in h)}"
                  f" 消す候補{q(f['load'] for f in h)} 候補の多さ{q(f['width'] for f in h)} 場所{q(f['spots'] for f in h)}"
                  f" 入口{q(f['entry'] for f in h)} 止まる前{q(f['before'] for f in h)} 最長の間{q(f['long'] for f in h)}")
            print(f"      外れ{q(tries(f) for f in h)} 押し切り{mean(map(pushed, h)):.2f}"
                  f" 1から赤だけ{mean(walked(f, 'naive_red') for f in h):.2f} 1から歩数も{mean(map(walked, h)):.2f}"
                  f" 端から順だけで解ける{mean(f['order'] == 1 for f in h):.2f} 順に置ける割合{q(f['order'] for f in h)}"
                  f" 連番{q(f['run'] for f in h)} 最大{max(f['run'] for f in h)} 斜め{q(f['diag'] for f in h)} 交差{q(f['cross'] for f in h)}")
        if not full:
            continue
        ks = [x[2] for f in fs for x in f["stallkinds"] if x[0] >= 1] or [x[2] for f in fs for x in f["stallkinds"]]
        print("     理由", {k: round(mean(k in x for x in ks), 2) for k in ("cell", "gap", "own")} if ks else "-",
              "別の道が出る問題", round(mean(any("gap" in x[2] for x in f["stallkinds"]) for f in fs), 2),
              "マスの読みが要る問題", round(mean(f["cellreads"] > 0 for f in fs), 2),
              "2段以上", round(mean(f["s2"] > 0 for f in fs), 2),
              "ρ(先,置く数)", rho([f["s1"] for f in fs], [f["hidden"] for f in fs]),
              "ρ(先,頭)", rho([f["s1"] for f in fs], [top_held(f) for f in fs]),
              "ρ(見える,先)", rho([f["shown"] for f in fs], [f["s1"] for f in fs]),
              "ρ(最長,先)", rho([f["long"] for f in fs], [f["s1"] for f in fs]))
        for v in VARIANTS:
            moved = Counter(str(x["var"][v]) for x in g if x["var"][v] != level)
            print(f"     数え方 {v}: {sum(moved.values())}/{len(g)} {dict(moved)}")
        print("     向きを変えて同じ", mean(x["turn"] for x in g), "条件", dict(Counter(str(x["cond"]) for x in g)))
        weak = sorted(g, key=lambda x: (x["f"]["s1"], x["f"]["s0"], tries(x["f"])))
        for label, x in (("弱い", weak[0]), ("代表", weak[len(weak) // 2]), ("強い", weak[-1])):
            print(f"     {label} 番号{x['number']} {x['side']}×{x['side']} {x['facts']} 外れ{tries(x['f'])}")
    keys = [x["key"] for g in groups.values() for x in g]
    print(" 同型の重なり", len(keys) - len(set(keys)))


def show(board, given):
    names = {c: str(k + 1) for k, c in enumerate(given) if c >= 0}
    w = board.width
    return [" ".join(names.get(r * w + c, "·").rjust(2) for c in range(board.cols)) for r in range(board.rows)]


def cmd_expected(folder):
    """移植の期待値。レベルごとに候補番号 0〜11 と、当たった最初の3問。"""
    cases = []
    for level in LEVELS:
        hits, number = 0, 0
        while hits < 3 or number < 12:
            board, path, given, over, cond = generate(level, number)
            f = facts(board, given)
            got = classify(board, f)
            if number < 12 or (got == level and hits < 3):
                log, left = read(board, given)
                cases.append({
                    "level": level, "number": number, "side": board.rows, "keep": cond[0], "longest": cond[1],
                    "answer": [c // board.width * board.cols + c % board.width for c in path],
                    "shown": [k for k, c in enumerate(given) if c >= 0], "cutoffs": over[0], "nodes": over[1],
                    "answers": count_solved(board, given)[0], "result": got, "facts": f,
                    "steps": [[e["stage"], len(e["moves"])] for e in log], "left": left,
                    "grid": show(board, given),
                })
            hits += got == level
            number += 1
    counts = []
    for level, number in [(1, n) for n in range(6)] + [(2, n) for n in range(6)]:
        board, _, given, _, _ = generate(level, number)
        given = hide_more(given, 2, number)
        count, nodes = count_solved(board, given, ANSWER_LIMIT)
        assert count == count_answers(board.rows, board.cols, given, ANSWER_LIMIT)
        counts.append({"level": level, "number": number, "shown": [k for k, c in enumerate(given) if c >= 0],
                       "answers": count, "nodes": nodes})
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "number_snake_difficulty.expected.json")
    with open(out, "w") as fp:
        head = {"note": "番号は 0 始まり。answer は番号ごとのマス（行×列数＋列）。乱数は problem-seed.ts と同じ。"
                        "cutoffs は答えの確かめを打ち切った回数、nodes は答えの確かめで調べた局面の合計。"
                        f"answerCounts は、数字をさらに隠した盤面の答えの数（{ANSWER_LIMIT} で止める）と、調べた局面の数。",
                "levels": LEVELS, "conditions": CONDITIONS, "answerCounts": counts}
        body = ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in cases)
        fp.write(json.dumps(head, ensure_ascii=False)[:-1] + ',\n "cases": [\n' + body + "\n]}\n")
    print(len(cases), "件", Counter(str(c["result"]) for c in cases))


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](sys.argv[2])
