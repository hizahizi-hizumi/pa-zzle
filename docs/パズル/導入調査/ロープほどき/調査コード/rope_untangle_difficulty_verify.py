#!/usr/bin/env python3
"""ロープほどきの難易度の調査: 最短手数と先読みの手数を、別の書き方の探索で確かめる（約2分）。

python3 rope_untangle_difficulty_verify.py
状態の持ち方を変え（ロープの集合と「どちらが上か」の組の集合）、ルールも書き直して、rope_untangle_difficulty.py の結果と比べる。
"""
import time

import rope_untangle_difficulty as core
from rope_untangle_difficulty_pool import candidate, conditions


def cross(a, b):
    return (a[0] < b[0] < a[1]) != (a[0] < b[1] < a[1])


def start(s, m):
    ropes = [divmod(r, m) for r in s]
    return frozenset(ropes), frozenset((ropes[i], ropes[j]) for i in range(len(ropes)) for j in range(i) if cross(ropes[i], ropes[j]))


def moves(state, m, pins):
    ropes, over = state  # over は (上, 下) の組
    used = {h for r in ropes for h in r}
    for r in ropes:
        if any(low == r for _, low in over):
            continue
        for keep, gone in (r, r[::-1]):
            if gone in pins:
                continue
            for h in range(m):
                if h not in used:
                    n = (min(keep, h), max(keep, h))
                    rest = ropes - {r}
                    yield rest | {n}, frozenset(p for p in over if p[0] != r) | {(n, q) for q in rest if cross(n, q)}


def shortest(state, m, pins):
    """幅優先の最短手数。解けなければ -1。"""
    if not state[1]:
        return 0
    seen, line, d = {state}, [state], 0
    while line:
        d += 1
        ahead = []
        for t in line:
            for u in moves(t, m, pins):
                if u not in seen:
                    if not u[1]:
                        return d
                    seen.add(u)
                    ahead.append(u)
        line = ahead
        if len(seen) > 60_000:
            return None
    return -1


def ahead_needed(state, m, pins):
    """先読みの手数。h 手以内に着く盤を全部並べてから、今より良い盤を選ぶ。"""
    score = lambda t: (len(t[1]), sum(any(r in p for p in t[1]) for r in t[0]))
    for h in range(1, 6):
        seen, todo = {state}, [state]
        while todo:
            t = todo.pop()
            if not t[1]:
                return h
            ball, line = {t}, [t]
            for _ in range(h):
                new = []
                for u in line:
                    for v in moves(u, m, pins):
                        if v not in ball:
                            ball.add(v)
                            new.append(v)
                line = new
            for v in ball:
                if score(v) < score(t) and v not in seen:
                    seen.add(v)
                    todo.append(v)
    return 6


def main():
    wrong = boards = heavy = skipped = 0
    began = time.time()
    for level in range(1, 6):
        for i in range(300_000, 300_120):
            board, s, _ = candidate(level, i, conditions(level))
            status, f = core.analyze(board, s)
            if status == "unsupported":
                skipped += 1
                continue
            state = start(s, board.M)
            d = shortest(state, board.M, board.pins)
            if d is None:
                skipped += 1
                continue
            boards += 1
            wrong += d != (f["moves"] if status == "analyzed" else 0 if board.crossings(s) == 0 else -1)
            if status == "analyzed" and f["horizon"] > 1 and time.time() - began < 100:
                heavy += 1
                wrong += ahead_needed(state, board.M, board.pins) != f["horizon"]
    print(f"最短手数を比べた盤 {boards}、先読みの手数も比べた盤 {heavy}、食い違い {wrong}、どちらかの探索が上限を超えた盤 {skipped}")


if __name__ == "__main__":
    main()
