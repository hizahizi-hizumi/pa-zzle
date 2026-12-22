"""ぬりかべ 採点の前提の計測（標準ライブラリだけ）。

使い方:
  python3 nurikabe_scoring.py <行> <列> <島の大きさの上限> <盤の数> <seed> [島を育てる割合 0〜1]

ランダムに作った正解盤から、全部の推理規則（強い規則）で最後まで解ける盤だけを残し、次を数える。
  1. 盤の作り: マス数・数字のマス・海・数字の無い島のマス（島の印を付けうるマス）
  2. 操作の量: 印を使わない人（海だけ塗る）と、島のマス全部に印を付ける人（空白→海→印で2回）
  3. 推理の筋で、数字の無いマスを島と決める回数と、決めた時点で海の形からまだ見えない（印でしか残せない）回数
  4. 局所の規則（弱い規則）だけで読み、詰まったら空白を海と試し塗りし、赤い知らせで戻す人
     （試し・戻し・消した海・消した印・違反が出るまでに塗った海・正解と違う海を塗った数）
  5. 推理の筋の途中に、空白だけで海に囲まれた数字の無いまとまり（塗り残し）が出る盤の数

規則: R1 閉じる島の周りは海 / R2 2つの数字の島に接する・つなぐと広すぎるマスは海 / R6 海の2×2を避ける /
R4 出口が1つの島 / R5 出口が1つの海 / R3 どの数字からも届かないマスは海。弱い規則は R1・R2・R6・R4。
赤い知らせの読み方（合意の6つ。この計測での読み方）: 海の2×2、印と数字のまとまりに数字が2つ・数字より広い、
海でないまとまりが数字より狭い・数字が無く印を含む、ほかの海へ出口の無い海。

実行例（リポジトリのルートで）:
  python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_scoring.py 7 7 5 200 1
  python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_scoring.py 10 10 9 200 2
"""

import json
import random
import sys
from collections import deque

UNK, SEA, ISL = 0, 1, 2


class Grid:
    def __init__(self, rows, cols):
        self.rows, self.cols, self.n = rows, cols, rows * cols
        self.nb = []
        for i in range(self.n):
            r, c = divmod(i, cols)
            lst = []
            if r > 0:
                lst.append(i - cols)
            if r < rows - 1:
                lst.append(i + cols)
            if c > 0:
                lst.append(i - 1)
            if c < cols - 1:
                lst.append(i + 1)
            self.nb.append(lst)
        self.blocks = []
        for r in range(rows - 1):
            for c in range(cols - 1):
                i = r * cols + c
                self.blocks.append((i, i + 1, i + cols, i + cols + 1))


def components(g, state, pred):
    seen = [False] * g.n
    comps = []
    for s in range(g.n):
        if seen[s] or not pred(state[s]):
            continue
        q = [s]
        seen[s] = True
        cells = []
        while q:
            x = q.pop()
            cells.append(x)
            for y in g.nb[x]:
                if not seen[y] and pred(state[y]):
                    seen[y] = True
                    q.append(y)
        comps.append(cells)
    return comps


# ---------- 生成 ----------

def sea_connected_without(g, sol, cell):
    seas = [i for i in range(g.n) if sol[i] == SEA and i != cell]
    if not seas:
        return False
    start = seas[0]
    seen = {start}
    q = [start]
    while q:
        x = q.pop()
        for y in g.nb[x]:
            if y != cell and sol[y] == SEA and y not in seen:
                seen.add(y)
                q.append(y)
    return len(seen) == len(seas)


def island_size_if(g, sol, cell):
    seen = {cell}
    q = [cell]
    while q:
        x = q.pop()
        for y in g.nb[x]:
            if sol[y] == ISL and y not in seen:
                seen.add(y)
                q.append(y)
    return len(seen)


def generate(g, cap, rng, grow=0.0):
    sol = [SEA] * g.n
    # 種の島を散らしてから、2×2 の海を崩す。grow の割合で、島に接するマスから崩す（島が大きくなる）
    for _ in range(g.n // (8 if grow == 0 else 16)):
        c = rng.randrange(g.n)
        if sol[c] == SEA and island_size_if(g, sol, c) <= cap and sea_connected_without(g, sol, c):
            sol[c] = ISL
    for _ in range(g.n * 4):
        pools = [b for b in g.blocks if all(sol[i] == SEA for i in b)]
        if not pools:
            break
        b = rng.choice(pools)
        cand = list(b)
        rng.shuffle(cand)
        if grow > 0 and rng.random() < grow:
            cand.sort(key=lambda c: not any(sol[y] == ISL for y in g.nb[c]))
        for c in cand:
            if island_size_if(g, sol, c) <= cap and sea_connected_without(g, sol, c):
                sol[c] = ISL
                break
        else:
            return None
    if any(all(sol[i] == SEA for i in b) for b in g.blocks):
        return None
    clues = {}
    for comp in components(g, sol, lambda v: v == ISL):
        clues[rng.choice(comp)] = len(comp)
    return sol, clues


# ---------- 推理 ----------

def island_comps(g, state, clues):
    out = []
    for cells in components(g, state, lambda v: v == ISL):
        cl = [c for c in cells if c in clues]
        unk = set()
        for x in cells:
            for y in g.nb[x]:
                if state[y] == UNK:
                    unk.add(y)
        out.append({"cells": cells, "clues": cl, "unk": unk})
    return out


class Contradiction(Exception):
    pass


def deduce(g, state, clues, strong):
    """1つの規則で決まるマスを返す。[(マス, 値, 規則)]。矛盾なら Contradiction。"""
    comps = island_comps(g, state, clues)
    comp_of = {}
    for k, cp in enumerate(comps):
        for x in cp["cells"]:
            comp_of[x] = k
        if len(cp["clues"]) > 1:
            raise Contradiction
        if cp["clues"] and len(cp["cells"]) > clues[cp["clues"][0]]:
            raise Contradiction
    # R1 閉じる島: 数字ちょうどの島の周り
    out = []
    for cp in comps:
        if cp["clues"] and len(cp["cells"]) == clues[cp["clues"][0]]:
            out += [(y, SEA, "R1") for y in cp["unk"]]
    if out:
        return dedup(out)
    # R2 2つの島に接する・つなぐと広すぎる
    for i in range(g.n):
        if state[i] != UNK:
            continue
        adj = {comp_of[y] for y in g.nb[i] if y in comp_of}
        clued = [k for k in adj if comps[k]["clues"]]
        if len(clued) >= 2:
            out.append((i, SEA, "R2"))
        elif len(clued) == 1:
            total = 1 + sum(len(comps[k]["cells"]) for k in adj)
            if total > clues[comps[clued[0]]["clues"][0]]:
                out.append((i, SEA, "R2"))
    if out:
        return dedup(out)
    # R6 海の2×2を避ける
    for b in g.blocks:
        vals = [state[i] for i in b]
        if vals.count(SEA) == 3 and vals.count(UNK) == 1:
            out.append((b[vals.index(UNK)], ISL, "R6"))
        if vals.count(SEA) == 4:
            raise Contradiction
    if out:
        return dedup(out)
    # R4 出口が1つの島
    for cp in comps:
        need = (not cp["clues"]) or len(cp["cells"]) < clues[cp["clues"][0]]
        if need:
            if len(cp["unk"]) == 0:
                raise Contradiction
            if len(cp["unk"]) == 1:
                out.append((next(iter(cp["unk"])), ISL, "R4"))
    if out:
        return dedup(out)
    if not strong:
        return []
    # R5 出口が1つの海
    seas = components(g, state, lambda v: v == SEA)
    if len(seas) > 1:
        for cells in seas:
            unk = {y for x in cells for y in g.nb[x] if state[y] == UNK}
            if not unk:
                raise Contradiction
            if len(unk) == 1:
                out.append((next(iter(unk)), SEA, "R5"))
    if out:
        return dedup(out)
    # R3 どの数字からも届かないマス
    reach = [False] * g.n
    for k, cp in enumerate(comps):
        if not cp["clues"]:
            continue
        rem = clues[cp["clues"][0]] - len(cp["cells"])
        if rem <= 0:
            for x in cp["cells"]:
                reach[x] = True
            continue
        dist = {x: 0 for x in cp["cells"]}
        q = deque(cp["cells"])
        while q:
            x = q.popleft()
            reach[x] = True
            if dist[x] >= rem:
                continue
            for y in g.nb[x]:
                if y in dist or state[y] == SEA:
                    continue
                if y in comp_of and comps[comp_of[y]]["clues"] and comp_of[y] != k:
                    continue
                if any(z in comp_of and comps[comp_of[z]]["clues"] and comp_of[z] != k for z in g.nb[y]):
                    continue
                dist[y] = dist[x] + 1
                q.append(y)
    for i in range(g.n):
        if not reach[i]:
            if state[i] == ISL:
                raise Contradiction
            if state[i] == UNK:
                out.append((i, SEA, "R3"))
    return dedup(out)


def dedup(out):
    seen = {}
    for i, v, r in out:
        if i in seen and seen[i][0] != v:
            raise Contradiction
        seen[i] = (v, r)
    return [(i, v, r) for i, (v, r) in seen.items()]


def initial_state(g, clues):
    st = [UNK] * g.n
    for c in clues:
        st[c] = ISL
    return st


def solve_strong(g, sol, clues):
    """強い規則で解く。解けたら手順を返す。"""
    st = initial_state(g, clues)
    steps = []
    solve_strong.pockets = 0
    while UNK in st:
        # 空白だけで海に囲まれた、数字の無いまとまり（塗り残し）があるか
        if any(not any(c in clues for c in cells) and all(st[c] == UNK for c in cells)
               for cells in components(g, st, lambda v: v != SEA)):
            solve_strong.pockets += 1
        try:
            out = deduce(g, st, clues, strong=True)
        except Contradiction:
            raise AssertionError("正解盤で矛盾")
        if not out:
            return None
        for i, v, r in out:
            assert sol[i] == v, "健全でない規則"
            # 決めた時点で、そのマスを含む「海でないまとまり」の大きさ（海の形から見える島の大きさ）
            region = None
            if v == ISL:
                region = nonsea_region_size(g, st, i)
            st[i] = v
            steps.append((i, v, r, region))
    return steps


def nonsea_region_size(g, st, start):
    seen = {start}
    q = [start]
    while q:
        x = q.pop()
        for y in g.nb[x]:
            if st[y] != SEA and y not in seen:
                seen.add(y)
                q.append(y)
    return len(seen)


# ---------- 赤い知らせ（合意の6つの読み方の一つ） ----------

def visible_violation(g, st, clues):
    for b in g.blocks:
        if all(st[i] == SEA for i in b):
            return "海の2×2"
    for cells in components(g, st, lambda v: v == ISL):
        cl = [c for c in cells if c in clues]
        if len(cl) > 1:
            return "数字が2つの島"
        if cl and len(cells) > clues[cl[0]]:
            return "広すぎる島"
    for cells in components(g, st, lambda v: v != SEA):
        cl = [c for c in cells if c in clues]
        if not cl and any(st[x] == ISL for x in cells):
            return "数字の無い閉じた島"
        if len(cl) == 1 and len(cells) < clues[cl[0]]:
            return "狭い閉じた島"
    seas = components(g, st, lambda v: v == SEA)
    if len(seas) > 1:
        for cells in seas:
            if not any(st[y] == UNK for x in cells for y in g.nb[x]):
                return "切れた海"
    return None


# ---------- 試し塗りする人 ----------

def play_guesser(g, sol, clues, rng, node_cap=4000):
    """弱い規則で読み、詰まったら空白を海と試し塗りする。赤が出たら試した所まで待ったで戻し、そのマスに印を付ける。"""
    stats = {"guess": 0, "guess_right": 0, "backtrack": 0, "erased_sea": 0, "erased_sea_correct": 0,
             "erased_dot": 0, "silent_seas": [], "wrong_sea_paint": 0, "paint_sea": 0, "paint_dot": 0,
             "aborted": False, "violations": {}}
    st = initial_state(g, clues)
    stack = []  # (盤面の写し, マス, 試した値, 試してから塗った海の数)
    nodes = 0

    def paint(i, v):
        st[i] = v
        if v == SEA:
            stats["paint_sea"] += 1
            if sol[i] != SEA:
                stats["wrong_sea_paint"] += 1
            if stack:
                stack[-1][3][0] += 1
        else:
            if i not in clues:
                stats["paint_dot"] += 1

    def rollback():
        nonlocal st
        while stack:
            snap, cell, tried, cnt = stack.pop()
            stats["backtrack"] += 1
            stats["silent_seas"].append(cnt[0])
            for i in range(g.n):
                if st[i] != snap[i]:
                    if st[i] == SEA:
                        stats["erased_sea"] += 1
                        if sol[i] == SEA:
                            stats["erased_sea_correct"] += 1
                    elif st[i] == ISL:
                        stats["erased_dot"] += 1
            st = list(snap)
            if tried == SEA:
                stack.append((list(st), cell, ISL, [0]))
                paint(cell, ISL)
                return True
        return False

    while True:
        nodes += 1
        if nodes > node_cap:
            stats["aborted"] = True
            return stats
        viol = visible_violation(g, st, clues)
        bad = viol is not None
        out = []
        if not bad:
            try:
                out = deduce(g, st, clues, strong=False)
            except Contradiction:
                bad = True  # 弱い規則で気づく矛盾は、赤い知らせが出るまで進めないことにする
                out = []
        if bad:
            if viol:
                stats["violations"][viol] = stats["violations"].get(viol, 0) + 1
            if not rollback():
                raise AssertionError("戻る先が無い")
            continue
        if out:
            for i, v, _ in out:
                paint(i, v)
            continue
        if UNK not in st:
            assert st == sol
            return stats
        # 詰まった: 海や島に接する空白を1つ選び、海と試す
        front = [i for i in range(g.n) if st[i] == UNK and any(st[y] != UNK for y in g.nb[i])]
        cell = rng.choice(front or [i for i in range(g.n) if st[i] == UNK])
        stats["guess"] += 1
        if sol[cell] == SEA:
            stats["guess_right"] += 1
        stack.append((list(st), cell, SEA, [0]))
        paint(cell, SEA)


# ---------- 集計 ----------

def pct(xs, p):
    if not xs:
        return None
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(p * (len(xs) - 1) + 0.5))]


def summarize(xs):
    return {"min": min(xs), "p50": pct(xs, 0.5), "p90": pct(xs, 0.9), "max": max(xs), "mean": round(sum(xs) / len(xs), 2)} if xs else None


def main():
    rows, cols, cap, count, seed = map(int, sys.argv[1:6])
    grow = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0
    g = Grid(rows, cols)
    rng = random.Random(seed)
    tried = solved = 0
    rec = []
    while solved < count and tried < count * 200:
        tried += 1
        gen = generate(g, cap, rng, grow)
        if gen is None:
            continue
        sol, clues = gen
        steps = solve_strong(g, sol, clues)
        if steps is None:
            continue
        solved += 1
        n_sea = sol.count(SEA)
        n_isl_free = sol.count(ISL) - len(clues)
        isl_steps = [s for s in steps if s[1] == ISL]
        # 決めた時点で、海でないまとまりがその島より大きい = 海の形からはまだ見えず、印でしか残せない
        hidden = 0
        for i, v, r, region in isl_steps:
            comp = [cells for cells in components(g, sol, lambda x: x == ISL) if i in cells][0]
            isl_size = len(comp)
            if region > isl_size:
                hidden += 1
        pockets = solve_strong.pockets
        rules = {}
        for s in steps:
            rules[s[2]] = rules.get(s[2], 0) + 1
        gst = play_guesser(g, sol, clues, random.Random(seed * 1000003 + solved))
        rec.append({
            "cells": g.n, "clues": len(clues), "sea": n_sea, "island_free": n_isl_free,
            "max_clue": max(clues.values()),
            "taps_no_dot": n_sea, "taps_all_dot": n_sea + 2 * n_isl_free,
            "isl_deduced": len(isl_steps), "isl_hidden": hidden, "rules": rules, "pocket_rounds": pockets,
            "guesser": gst,
        })
    ok = [r for r in rec if not r["guesser"]["aborted"]]
    needed = [r for r in ok if r["guesser"]["guess"] > 0]
    res = {
        "condition": {"rows": rows, "cols": cols, "cap": cap, "seed": seed, "grow": grow, "generated_tried": tried, "kept": len(rec)},
        "board": {k: summarize([r[k] for r in rec]) for k in ["clues", "sea", "island_free", "max_clue"]},
        "taps": {
            "no_dot": summarize([r["taps_no_dot"] for r in rec]),
            "all_dot": summarize([r["taps_all_dot"] for r in rec]),
            "ratio_all_dot_over_no_dot": summarize([round(r["taps_all_dot"] / r["taps_no_dot"], 2) for r in rec]),
        },
        "strong_trace": {
            "isl_deduced": summarize([r["isl_deduced"] for r in rec]),
            "isl_hidden": summarize([r["isl_hidden"] for r in rec]),
            "rule_totals": {k: sum(r["rules"].get(k, 0) for r in rec) for k in ["R1", "R2", "R3", "R4", "R5", "R6"]},
            "boards_with_blank_pocket": sum(1 for r in rec if r["pocket_rounds"] > 0),
            "boards_needing_R3_or_R5": sum(1 for r in rec if r["rules"].get("R3", 0) + r["rules"].get("R5", 0) > 0),
        },
        "guesser": {
            "aborted": len(rec) - len(ok),
            "boards_needing_guess": len(needed),
            "boards_total": len(ok),
            "guess": summarize([r["guesser"]["guess"] for r in needed]),
            "guess_right_share": round(sum(r["guesser"]["guess_right"] for r in needed) / max(1, sum(r["guesser"]["guess"] for r in needed)), 3),
            "boards_needing_guess_without_backtrack": sum(1 for r in needed if r["guesser"]["backtrack"] == 0),
            "backtrack": summarize([r["guesser"]["backtrack"] for r in needed]),
            "erased_sea": summarize([r["guesser"]["erased_sea"] for r in needed]),
            "erased_sea_correct": summarize([r["guesser"]["erased_sea_correct"] for r in needed]),
            "erased_dot": summarize([r["guesser"]["erased_dot"] for r in needed]),
            "wrong_sea_paint": summarize([r["guesser"]["wrong_sea_paint"] for r in needed]),
            "silent_seas_per_backtrack": summarize([x for r in needed for x in r["guesser"]["silent_seas"]]),
            "violations": {},
            "paint_sea_over_sea": summarize([round(r["guesser"]["paint_sea"] / r["sea"], 2) for r in needed]),
        },
    }
    for r in needed:
        for k, v in r["guesser"]["violations"].items():
            res["guesser"]["violations"][k] = res["guesser"]["violations"].get(k, 0) + v
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
