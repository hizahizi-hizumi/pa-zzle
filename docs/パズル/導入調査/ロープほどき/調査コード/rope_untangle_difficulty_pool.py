#!/usr/bin/env python3
"""ロープほどきの難易度の調査: 採った案の基準表で、レベルごとの小さな問題集を作り、検査に要る量を1行1問で書き出す。

python3 rope_untangle_difficulty_pool.py <出力.jsonl> <レベル> <始めの番号> <目標の問題数> [secs=秒] [sizes=13/1,15/1] [pins=0] [plan=F]
  sizes・pins を渡すと、基準表の大きさと動かせない端の数の代わりに使う（大きさの割り当ての比較用）。plan=F は2番手の案
番号 i の候補の乱数は seed「rope-untangle:v1:<レベル>:<i>」だけで決まる。作る条件（大きさ・動かせない端の数）は番号順に巡回する。
"""
import itertools
import json
import sys
import time
from collections import Counter

import rope_untangle_difficulty as core
from rope_untangle_difficulty import (Reader, analyze, classify, lures, naive, path_counts, pinned_state, pressed_depth,
                                      seeded_random, symmetric_key)

RUNS = 20
WAYS = ("random", "greedy", "loose", "probe", "look2", "look3")


def conditions(level):
    band = core.LEVELS[level]
    return [(h, e, p) for (h, e), p in itertools.product(band["sizes"], range(band["pins"][0], band["pins"][1] + 1))]


def candidate(level, i, conds):
    rnd = seeded_random(f"rope-untangle:v1:{level}:{i}")
    holes, empty, pins = conds[i % len(conds)]
    board, s = pinned_state(holes, empty, pins, rnd)
    return board, s, rnd


def main():
    path, level, start, goal = sys.argv[1], *map(int, sys.argv[2:5])
    extra = dict(a.split("=") for a in sys.argv[5:])
    if extra.get("plan") == "F":
        core.LEVELS.update(core.SECOND)
    if "sizes" in extra:
        core.LEVELS[level]["sizes"] = tuple(tuple(map(int, x.split("/"))) for x in extra["sizes"].split(","))
    if "pins" in extra:
        core.LEVELS[level]["pins"] = (int(extra["pins"]),) * 2
    secs, conds = float(extra.get("secs", 55)), conditions(level)
    began, count, spent, got, i, seen = time.time(), Counter(), [], 0, start, set()
    tried, hit = Counter(), Counter()
    with open(path, "w") as out:
        while got < goal and time.time() - began < secs:
            t0 = time.time()
            board, s, rnd = candidate(level, i, conds)
            cond = "%d/%d:%d" % conds[i % len(conds)]
            status, f = analyze(board, s)
            result = classify(f) if status == "analyzed" else status
            spent.append(time.time() - t0)
            count[str(result)] += 1
            tried[cond] += 1
            i += 1
            if result != level:
                continue
            key = symmetric_key(board.M, s, board.norm, board.pins)
            if key in seen:
                count["duplicate"] += 1
                continue
            seen.add(key)
            hit[cond] += 1
            got += 1
            row = {"level": level, "i": i - 1, "cond": cond, "s": s, "pinned": sorted(board.pins), **f}
            reader = Reader(board)
            row["p"] = [round(reader.chance(s, k), 4) for k in (1, 2, 3)]
            row["lure"] = lures(board, reader, s)
            row.update(path_counts(board, s))
            row.update(x=board.crossings(s), legal=len(board.moves(s)), near=len(board.nearer(s)), press=pressed_depth(board, s),
                       top=sum(not any(board.X[r][q] for q in s[j + 1:]) for j, r in enumerate(s)), cover=board.cover(s),
                       again=core.again(board, s), bare=core.unpressed_distance(board, s), nodes=board.nodes)
            for way in WAYS:
                runs = [naive(board, s, rnd, way, 3 * f["moves"]) for _ in range(RUNS)]
                row[way] = [round(sum(ok and n <= k * f["moves"] for n, ok, _ in runs) / RUNS, 2) for k in (1, 1.5, 2, 3)]
                row[way].append(round(sum(n for n, _, _ in runs) / RUNS / f["moves"], 2))
                row[way].append(round(sum(x for _, _, x in runs) / RUNS, 2))
            out.write(json.dumps(row) + "\n")
        spent.sort()
        out.write(json.dumps({"summary": level, "start": start, "tried": i - start, "got": got, "result": count,
                              "by": {c: [hit[c], tried[c]] for c in sorted(tried)}, "analyze_s": round(sum(spent), 1),
                              "p50_ms": round(1000 * spent[len(spent) // 2], 1), "p95_ms": round(1000 * spent[int(len(spent) * .95)], 1)}) + "\n")
    print(level, extra, f"候補{i - start} 採用{got} {time.time() - began:.0f}秒", dict(count))


if __name__ == "__main__":
    main()
