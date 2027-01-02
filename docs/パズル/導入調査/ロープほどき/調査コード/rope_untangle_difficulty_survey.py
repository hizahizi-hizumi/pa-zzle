#!/usr/bin/env python3
"""ロープほどきの難易度の調査: 条件ごとに盤を作り、特徴と素朴な解き方の結果を1行1盤の JSON で書き出す。

python3 rope_untangle_difficulty_survey.py <出力.jsonl> <穴> <空き> <始めの番号> <件数> [pins=本数] [walls=本数] [reach=穴の数] [climb=回数] [least=手数] [secs=秒]
  pins  = 片方の端が動かせないロープの本数（足す要素の案）
  walls = 両方の端が動かせないロープの本数（足す要素の案）
  reach = ロープが届く穴の数の上限（足す要素の案）
  climb = でたらめな盤から、ロープの端か上下を1か所ずつ変えて、重い盤へ登る回数（作り方の案）
  least = 先読みの手数がこれより少ない盤は、番号だけ数えて特徴を測らない（重い盤を多く集めるとき）
  secs  = この秒数を過ぎたら、次の盤を始めない（既定 55）
番号 i の盤の乱数は seed「rope-untangle:<条件>:<i>」だけで決まる。
"""
import json
import sys
import time

from rope_untangle_difficulty import (Board, TooHeavy, features, horizon, naive, random_state, seeded_random, shuffle,
                                      solvable)

RUNS = 20
WAYS = ("random", "greedy", "loose", "probe", "look2", "look3")


def weight(board, s):
    """登るときの重さ: 最短手数と、1手先・2手先まで読む人が余分なしで解けない度合い。"""
    from rope_untangle_difficulty import Reader
    board.forget()
    d = board.distance(s)
    reader = Reader(board)
    return d + 3 * (1 - reader.chance(s, 1)) + 3 * (1 - reader.chance(s, 2))


def change(board, s, rnd):
    """ロープの端を別の穴へ移すか、2本の穴を組み替えるか、上下を入れ替える。"""
    m, s = board.M, list(s)
    kind = int(rnd() * 3)
    i, j = (shuffle(range(len(s)), rnd))[:2]
    if kind == 0:
        free = [h for h in range(m) if all(h not in divmod(r, m) for r in s)]
        ends = list(divmod(s[i], m))
        ends[int(rnd() * 2)] = free[int(rnd() * len(free))]
        s[i] = min(ends) * m + max(ends)
    elif kind == 1:
        a, b = divmod(s[i], m)
        c, d = divmod(s[j], m)
        if rnd() < 0.5:
            c, d = d, c
        s[i], s[j] = min(a, c) * m + max(a, c), min(b, d) * m + max(b, d)
    else:
        s.insert(j, s.pop(i))
    return board.norm(s)


def main():
    path, holes, empty, start, count = sys.argv[1], *map(int, sys.argv[2:6])
    extra = dict(a.split("=") for a in sys.argv[6:])
    opt = {k: int(extra.get(k, 0)) for k in ("pins", "walls", "reach", "climb")}
    least = int(extra.get("least", 0))
    secs = float(extra.get("secs", 55))
    ropes = (holes - empty) // 2
    cond = f"{holes}/{empty}" + "".join(f":{k}{v}" for k, v in opt.items() if v)
    began, done = time.time(), 0
    plain = Board(holes, (), opt["reach"])
    with open(path, "w") as out:
        for i in range(start, start + count):
            if time.time() - began > secs:
                break
            rnd = seeded_random(f"rope-untangle:{cond}:{i}")
            t0 = time.time()
            board = plain
            board.forget()
            s = random_state(board, ropes, rnd)
            if opt["reach"]:
                while any(min((b - a) % holes, (a - b) % holes) > opt["reach"] for a, b in (divmod(r, holes) for r in s)):
                    s = random_state(board, ropes, rnd)
            if opt["pins"] or opt["walls"]:
                order = shuffle(s, rnd)
                pins = [h for r in order[:opt["walls"]] for h in divmod(r, holes)]
                pins += [divmod(r, holes)[int(rnd() * 2)] for r in order[opt["walls"]:opt["walls"] + opt["pins"]]]
                board = Board(holes, pins)
            row = {"cond": cond, "i": i, "holes": holes, "empty": empty, "ropes": ropes, **opt}
            done += 1
            try:
                if opt["climb"]:
                    w = weight(board, s) if board.crossings(s) else 0
                    for _ in range(opt["climb"]):
                        t = change(board, s, rnd)
                        if board.crossings(t) == 0:
                            continue
                        v = weight(board, t)
                        if v >= w:
                            s, w = t, v
                    board.forget()
                row["s"] = s
                if least and solvable(board, s, lambda *a: True, 20_000) <= 0:
                    row["status"] = "no-crossing" if board.crossings(s) == 0 else "unsolved"
                    out.write(json.dumps({"cond": cond, "i": i, "status": row["status"]}) + "\n")
                    continue
                if least and horizon(board, s, board.tangle) < least:
                    row["status"] = "light"
                    out.write(json.dumps({"cond": cond, "i": i, "status": "light"}) + "\n")
                    continue
                if board.crossings(s) == 0:
                    row["status"] = "no-crossing"
                else:
                    if opt["pins"] or opt["walls"] or opt["reach"]:
                        row["pinned"] = sorted(board.pins)
                        if solvable(board, s, lambda *a: True, 20_000) <= 0:
                            raise ArithmeticError
                    row.update(features(board, s))
                    limit = 3 * row["d"]
                    for way in WAYS:
                        runs = [naive(board, s, rnd, way, limit) for _ in range(RUNS)]
                        row[way] = [round(sum(ok and n <= k * row["d"] for n, ok, _ in runs) / RUNS, 2) for k in (1, 1.5, 2, 3)]
                        row[way].append(round(sum(n for n, _, _ in runs) / RUNS / row["d"], 2))
                    row["status"] = "ok"
            except TooHeavy:
                row["status"] = "heavy"
            except ArithmeticError:
                row["status"] = "unsolved"
            row["ms"] = round(1000 * (time.time() - t0))
            out.write(json.dumps(row) + "\n")
    print(f"{cond} 番号{start}〜{start + done - 1} {time.time() - began:.0f}秒")


if __name__ == "__main__":
    main()
