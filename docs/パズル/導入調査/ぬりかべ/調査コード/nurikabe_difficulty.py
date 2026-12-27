#!/usr/bin/env python3
"""ぬりかべ 難易度の調査コード（標準ライブラリだけ）。

導入調査の難易度の観点で、つまみの案を比べるための使い捨ての計測。
製品の実装はこのファイルに依存しない（`.claude/rules/research-artifacts.md`）。

構成:
- Geo: 盤面の幾何（隣・2×2）
- gen_solution（版1）/ gen_solution2（版2・版3）/ gen_solution_grow（版4）: 答えの盤面を作る
- make_problem_repaired: 読むモデルで解き切れるまで答えを直す生成（採った作り方は版1）
- make_problem: 直さない生成（A1 の確かめ用）
- Reader: 人の手筋を6つの段に分けた読むモデル（人間向け解法器）
- count_solutions: 答えの数を数える（段1〜3で絞り、分岐で数える）
- 素朴な解き方（試すモデル）: naive_random / naive_trial（違反の知らせは visible_violation）
- コマンド: gen（直しつき生成）/ refeat（特徴の求め直し）/ a3（回転反転と数え方の変種）/
  d1（素朴な解き方）/ survey（直さない生成と答えの数）/ show
- 案の比べと移植の期待値は nurikabe_difficulty_compare.py

状態の値: UNK=0（空白）, SEA=1（海）, ISL=2（島）。
"""

from __future__ import annotations

import argparse
import heapq
import json
import os
import random
import sys
import time
from collections import Counter

UNK, SEA, ISL = 0, 1, 2

# ---------------------------------------------------------------- 幾何

_GEO_CACHE: dict = {}


class Geo:
    def __init__(self, w: int, h: int):
        self.w, self.h, self.n = w, h, w * h
        n = self.n
        self.nb = []
        for i in range(n):
            r, c = divmod(i, w)
            lst = []
            if r > 0:
                lst.append(i - w)
            if r < h - 1:
                lst.append(i + w)
            if c > 0:
                lst.append(i - 1)
            if c < w - 1:
                lst.append(i + 1)
            self.nb.append(tuple(lst))
        self.blocks = []
        for r in range(h - 1):
            for c in range(w - 1):
                i = r * w + c
                self.blocks.append((i, i + 1, i + w, i + w + 1))
        self.cell_blocks = [[] for _ in range(n)]
        for b, blk in enumerate(self.blocks):
            for x in blk:
                self.cell_blocks[x].append(b)


def geo(w: int, h: int) -> Geo:
    g = _GEO_CACHE.get((w, h))
    if g is None:
        g = Geo(w, h)
        _GEO_CACHE[(w, h)] = g
    return g


class Contradiction(Exception):
    pass


# ---------------------------------------------------------------- 生成

# 生成条件: (幅, 高さ, 島の大きさの上限, 既存の島を伸ばす確率)
# 盤の大きさと島の大きさの上限を巡回する。レベルへ直結させない。
CONDITIONS = [
    (w, w, cap, grow)
    for w in (5, 6, 7, 8, 9, 10, 12)
    for cap in (4, 7, 12)
    for grow in (0.6, 0.85)
]


def _sea_connected_without(g: Geo, island: list, c: int) -> bool:
    """c を島にしても海が1つにつながるか。"""
    n = g.n
    start = -1
    total = 0
    for i in range(n):
        if not island[i] and i != c:
            total += 1
            if start < 0:
                start = i
    if total == 0:
        return False
    seen = bytearray(n)
    seen[start] = 1
    stack = [start]
    cnt = 1
    while stack:
        x = stack.pop()
        for y in g.nb[x]:
            if not seen[y] and not island[y] and y != c:
                seen[y] = 1
                cnt += 1
                stack.append(y)
    return cnt == total


def _merged_size(g: Geo, island: list, c: int) -> int:
    seen = {c}
    stack = [c]
    while stack:
        x = stack.pop()
        for y in g.nb[x]:
            if island[y] and y not in seen:
                seen.add(y)
                stack.append(y)
    return len(seen)


def gen_solution(rng: random.Random, w: int, h: int, cap: int, grow: float):
    """海が1つにつながり、2×2 の海が無く、島が cap 以下の盤面を作る。"""
    g = geo(w, h)
    n = g.n
    target = rng.uniform(0.30, 0.42)
    for _attempt in range(50):
        island = [False] * n
        ok = True
        while True:
            pools = [b for b in g.blocks if not any(island[x] for x in b)]
            frac = sum(island) / n
            if not pools and frac >= target:
                break
            if pools:
                blk = rng.choice(pools)
                cands = list(blk)
            else:
                cands = [i for i in range(n) if not island[i]]
            # 伸ばす候補（既存の島に隣り合う）と新しく置く候補に分ける
            adj = [c for c in cands if any(island[y] for y in g.nb[c])]
            fresh = [c for c in cands if c not in adj]
            rng.shuffle(adj)
            rng.shuffle(fresh)
            order = adj + fresh if (rng.random() < grow) else fresh + adj
            placed = False
            for c in order:
                if _merged_size(g, island, c) > cap:
                    continue
                if not _sea_connected_without(g, island, c):
                    continue
                island[c] = True
                placed = True
                break
            if not placed:
                if pools:
                    ok = False
                    break
                else:
                    break
        if ok:
            return island
    return None


def gen_solution2(rng: random.Random, w: int, h: int, cap: int, grow: float):
    """島の大きさを先に決めて伸ばす作り方（版2）。

    1. 島の大きさを引く（grow の割合で cap の半分〜cap、残りは 1〜cap の半分）
    2. ほかの島と辺で接しないマスに種を置き、海が切れない範囲で目標の大きさまで伸ばす
    3. 島のマスが目標の割合（0.36〜0.46）に届くまで 1〜2 を繰り返す
    4. 残った 2×2 の海を、隣の島を1マス伸ばすか（cap まで）、1マスの島を置いて消す
    """
    g = geo(w, h)
    n = g.n
    target = rng.uniform(0.36, 0.46)
    for _attempt in range(50):
        island = [False] * n
        owner = [-1] * n
        k = 0
        fails = 0
        while sum(island) < target * n and fails < 30:
            if rng.random() < grow:
                size = rng.randint(max(2, (cap + 1) // 2), cap)
            else:
                size = rng.randint(1, max(1, (cap + 1) // 2))
            free = [i for i in range(n) if not island[i]
                    and not any(island[y] for y in g.nb[i])]
            if not free:
                break
            s = rng.choice(free)
            if not _sea_connected_without(g, island, s):
                fails += 1
                continue
            island[s] = True
            owner[s] = k
            cells = [s]
            while len(cells) < size:
                cands = set()
                for x in cells:
                    for y in g.nb[x]:
                        if island[y]:
                            continue
                        if any(island[z] and owner[z] != k for z in g.nb[y]):
                            continue
                        cands.add(y)
                cands = sorted(cands)
                rng.shuffle(cands)
                placed = False
                for y in cands:
                    if _sea_connected_without(g, island, y):
                        island[y] = True
                        owner[y] = k
                        cells.append(y)
                        placed = True
                        break
                if not placed:
                    break
            k += 1
        ok = True
        for _ in range(4 * n):
            pools = [b for b in g.blocks if not any(island[x] for x in b)]
            if not pools:
                break
            blk = rng.choice(pools)
            cands = list(blk)
            rng.shuffle(cands)
            cands.sort(key=lambda c: 0 if any(island[y] for y in g.nb[c]) else 1)
            placed = False
            for c in cands:
                if _merged_size(g, island, c) > cap:
                    continue
                if not _sea_connected_without(g, island, c):
                    continue
                island[c] = True
                placed = True
                break
            if not placed:
                ok = False
                break
        if ok and all(any(island[x] for x in b) for b in g.blocks):
            return island
    return None


# 生成器の版: 答えの盤面の作り方と、直しの操作の重み（数字を動かす, 島を分ける。残りは島を伸ばす）
def gen_solution_grow(rng: random.Random, w: int, h: int, cap: int, grow: float):
    """版1 の作り方で、2×2 を消すときに既存の島を伸ばす確率を 0.97 にしたもの（1 の島を減らす）。"""
    return gen_solution(rng, w, h, cap, 0.97)


GENERATOR_VERSIONS = {
    "v1": (gen_solution, 0.3, 0.4),
    "v4": (gen_solution_grow, 0.35, 0.3),
    "v2": (gen_solution2, 0.45, 0.15),
    "v3": (gen_solution2, 0.3, 0.4),
}
GENERATOR = "v1"


def islands_of(g: Geo, island: list):
    n = g.n
    cid = [-1] * n
    comps = []
    for i in range(n):
        if island[i] and cid[i] < 0:
            k = len(comps)
            cid[i] = k
            stack = [i]
            cells = []
            while stack:
                x = stack.pop()
                cells.append(x)
                for y in g.nb[x]:
                    if island[y] and cid[y] < 0:
                        cid[y] = k
                        stack.append(y)
            comps.append(sorted(cells))
    return comps


def make_problem(seed: int, cond=None):
    """seed から問題を作る。返り値 dict(w,h,clues={cell:n},solution=[0/1 島])。"""
    rng = random.Random(seed)
    if cond is None:
        cond = CONDITIONS[seed % len(CONDITIONS)]
    w, h, cap, grow = cond
    island = gen_solution(rng, w, h, cap, grow)
    if island is None:
        return None
    g = geo(w, h)
    clues = {}
    for cells in islands_of(g, island):
        c = rng.choice(cells)
        clues[c] = len(cells)
    return {
        "seed": seed,
        "cond": list(cond),
        "w": w,
        "h": h,
        "clues": clues,
        "solution": [ISL if island[i] else SEA for i in range(g.n)],
    }


def _clues_for(g: Geo, island: list, old_clues: dict, rng: random.Random):
    clues = {}
    for cells in islands_of(g, island):
        have = [c for c in cells if c in old_clues]
        c = rng.choice(have) if have else rng.choice(cells)
        clues[c] = len(cells)
    return clues


def make_problem_repaired(seed: int, cond=None, max_iters=40, max_tier=6):
    """答えの盤面を作り、読むモデルで解き切れるまで直す。

    読むモデルが止まった所（決まらない空白）の近くで、次のどれかを無作為に1つ行う。
    - 数字の位置を島の中で動かす
    - 島を分ける（決まらない島のマスを海にする。海が切れず 2×2 ができないときだけ）
    - 島を伸ばす（決まらない海のマスを島にする。cap を超えず海が切れないときだけ）
    返り値: (問題 or None, 直した回数)
    """
    rng = random.Random(seed)
    if cond is None:
        cond = CONDITIONS[seed % len(CONDITIONS)]
    w, h, cap, grow = cond
    g = geo(w, h)
    gen_fn, p_move, p_split = GENERATOR_VERSIONS[GENERATOR]
    island = gen_fn(rng, w, h, cap, grow)
    if island is None:
        return None, 0
    clues = _clues_for(g, island, {}, rng)
    for it in range(max_iters + 1):
        prob = {
            "seed": seed,
            "cond": list(cond),
            "w": w,
            "h": h,
            "clues": dict(clues),
            "solution": [ISL if island[i] else SEA for i in range(g.n)],
        }
        rd = Reader(w, h, clues)
        feats, st = rd.solve(solution=prob["solution"], max_tier=max_tier)
        if feats["status"] == "solved":
            prob["repairs"] = it
            prob["feats"] = feats
            return prob, it
        if it == max_iters:
            break
        unk = [x for x in range(g.n) if st[x] == UNK]
        uset = set(unk)
        comps = islands_of(g, island)
        cid = {}
        for k, cells in enumerate(comps):
            for x in cells:
                cid[x] = k
        near = set()
        for x in unk:
            if island[x]:
                near.add(cid[x])
            for y in g.nb[x]:
                if island[y]:
                    near.add(cid[y])
        for _try in range(20):
            op = rng.random()
            if op < p_move and near:
                k = rng.choice(sorted(near))
                cells = comps[k]
                if len(cells) == 1:
                    continue
                old = [c for c in cells if c in clues][0]
                new = rng.choice([c for c in cells if c != old])
                del clues[old]
                clues[new] = len(cells)
                break
            elif op < p_move + p_split:
                xs = [x for x in unk if island[x]]
                if not xs:
                    continue
                x = rng.choice(xs)
                if not any(not island[y] for y in g.nb[x]):
                    continue
                island[x] = False
                pool = any(all(not island[z] for z in g.blocks[b]) for b in g.cell_blocks[x])
                if pool:
                    island[x] = True
                    continue
                clues.pop(x, None)
                clues = _clues_for(g, island, clues, rng)
                break
            else:
                xs = [x for x in unk if not island[x]]
                if not xs:
                    continue
                x = rng.choice(xs)
                if _merged_size(g, island, x) > cap:
                    continue
                if not _sea_connected_without(g, island, x):
                    continue
                island[x] = True
                clues = _clues_for(g, island, clues, rng)
                break
    return None, max_iters


# ---------------------------------------------------------------- 読むモデル

TIER_NAMES = {
    1: "基本（完成した島の周り・2つの数字に挟まれたマス・出口が1つ・2×2）",
    2: "届く範囲（どの数字からも届かないマスは海、届くマスがちょうど残りの数ならすべて島。1つの数字しか届かない島のかけらはその数字のもの）",
    3: "つながりの急所（塞ぐと海が切れるマス・島が足りなくなるマス）",
    4: "島の形を数える（あり得る形すべてに共通するマス）",
    5: "短い仮置き（仮に塗ると、段1〜2を1段当てるまでに矛盾が見える）",
    6: "長い仮置き（仮に塗り、段1〜2を何段も当てて矛盾を見る）",
}
SHORT_TRIAL_ROUNDS = 1

SHAPE_LIMIT = 4000  # 1つの数字で数える形の上限（人の能力ではなく計算の打ち切り）
SHAPE_NODE_LIMIT = 60000
TRIAL_ROUND_LIMIT = 40  # 仮置き後の伝播の段数の上限（計算の打ち切り）
LONG_TRIAL_ROUNDS = 4  # 長い仮置きで推理に含める、矛盾までの段の数の上限（案A の L5 の「2〜4手先」）


class Reader:
    """手筋の段ごとに、今の盤面から確実に決まるマスを求める。"""

    def __init__(self, w, h, clues, tier_map=None, trial_tiers=(1, 2)):
        self.g = geo(w, h)
        self.w, self.h = w, h
        self.clue = [0] * self.g.n
        for c, v in clues.items():
            self.clue[int(c)] = v
        self.sum_clues = sum(clues.values())
        self.sea_total = self.g.n - self.sum_clues
        # 数え方の変種（A3）: 手筋の段の割り当てを変えられる
        self.tier_map = tier_map or {}
        self.trial_tiers = trial_tiers
        # 打ち切りに関わる量（F2 で移植と突き合わせる）
        self.shape_aborts = 0
        self.shape_nodes = 0

    def initial(self):
        return [ISL if self.clue[i] else UNK for i in range(self.g.n)]

    # ---- 島のかたまり
    def comps(self, st):
        g = self.g
        n = g.n
        cid = [-1] * n
        comps = []
        for i in range(n):
            if st[i] == ISL and cid[i] < 0:
                k = len(comps)
                cid[i] = k
                stack = [i]
                cells = []
                clues = []
                front = set()
                while stack:
                    x = stack.pop()
                    cells.append(x)
                    if self.clue[x]:
                        clues.append(x)
                    for y in g.nb[x]:
                        s = st[y]
                        if s == ISL:
                            if cid[y] < 0:
                                cid[y] = k
                                stack.append(y)
                        elif s == UNK:
                            front.add(y)
                comps.append({"cells": cells, "clues": clues, "front": front})
        return cid, comps

    # ---- 見える矛盾（段に依らず、盤面から直接分かるもの）
    def basic_check(self, st, cid, comps):
        g = self.g
        for cp in comps:
            if len(cp["clues"]) >= 2:
                raise Contradiction("two-clues")
            if cp["clues"]:
                v = self.clue[cp["clues"][0]]
                if len(cp["cells"]) > v:
                    raise Contradiction("too-big")
                if len(cp["cells"]) < v and not cp["front"]:
                    raise Contradiction("closed-small")
            elif not cp["front"]:
                raise Contradiction("closed-no-clue")
        for b in g.blocks:
            if st[b[0]] == SEA and st[b[1]] == SEA and st[b[2]] == SEA and st[b[3]] == SEA:
                raise Contradiction("pool")
        # 海が 海∪空白 でつながるか
        seas = [i for i in range(g.n) if st[i] == SEA]
        if len(seas) > self.sea_total:
            raise Contradiction("sea-count")
        if seas:
            seen = bytearray(g.n)
            seen[seas[0]] = 1
            stack = [seas[0]]
            cnt = 0
            while stack:
                x = stack.pop()
                if st[x] == SEA:
                    cnt += 1
                for y in g.nb[x]:
                    if not seen[y] and st[y] != ISL:
                        seen[y] = 1
                        stack.append(y)
            if cnt != len(seas):
                raise Contradiction("sea-cut")

    # ---- 段1: 基本
    def tier1(self, st, cid, comps):
        g = self.g
        out = {}

        def put(x, v):
            if out.get(x, v) != v:
                raise Contradiction("t1-conflict")
            out[x] = v

        for cp in comps:
            size = len(cp["cells"])
            if cp["clues"]:
                v = self.clue[cp["clues"][0]]
                if size == v:
                    for y in cp["front"]:
                        put(y, SEA)
                elif len(cp["front"]) == 1:
                    put(next(iter(cp["front"])), ISL)
            else:
                if len(cp["front"]) == 1:
                    put(next(iter(cp["front"])), ISL)
        # 2つの数字の島に隣り合う / つなぐと大きすぎる
        for x in range(g.n):
            if st[x] != UNK:
                continue
            ks = set()
            for y in g.nb[x]:
                if st[y] == ISL:
                    ks.add(cid[y])
            if not ks:
                if all(st[y] == SEA for y in g.nb[x]):
                    put(x, SEA)  # 海に囲まれたマスは島にできない
                continue
            clued = [k for k in ks if comps[k]["clues"]]
            if len(clued) >= 2:
                put(x, SEA)
                continue
            if clued:
                v = self.clue[comps[clued[0]]["clues"][0]]
                total = 1 + sum(len(comps[k]["cells"]) for k in ks)
                if total > v:
                    put(x, SEA)
        # 出口が1つの海
        seen = bytearray(g.n)
        for i in range(g.n):
            if st[i] == SEA and not seen[i]:
                seen[i] = 1
                stack = [i]
                size = 0
                front = set()
                while stack:
                    x = stack.pop()
                    size += 1
                    for y in g.nb[x]:
                        if st[y] == SEA and not seen[y]:
                            seen[y] = 1
                            stack.append(y)
                        elif st[y] == UNK:
                            front.add(y)
                if size < self.sea_total and len(front) == 1:
                    put(next(iter(front)), SEA)
        # 2×2 の3マスが海
        for b in g.blocks:
            cnt_sea = 0
            unk = -1
            n_unk = 0
            for x in b:
                if st[x] == SEA:
                    cnt_sea += 1
                elif st[x] == UNK:
                    unk = x
                    n_unk += 1
            if cnt_sea == 3 and n_unk == 1:
                put(unk, ISL)
        return out

    # ---- 段2: 届く範囲
    def reach(self, st, cid, comps, owner=None):
        """数字のかたまりごとに、届く空白・数字の無い島と残りの数を返す。"""
        g = self.g
        n = g.n
        owner = owner or {}
        # 数字のある（または持ち主の決まった）かたまりの印
        claim = {}  # comp -> clue comp
        for k, cp in enumerate(comps):
            if cp["clues"]:
                claim[k] = k
        for j, k in owner.items():
            claim[j] = k
        # 空白マスごとに隣の「持ち主のある」かたまりの持ち主の集合
        adj_owner = [None] * n
        for x in range(n):
            if st[x] != UNK:
                continue
            s = set()
            for y in g.nb[x]:
                if st[y] == ISL:
                    o = claim.get(cid[y])
                    if o is not None:
                        s.add(o)
            adj_owner[x] = s
        res = {}
        for k, cp in enumerate(comps):
            if not cp["clues"]:
                continue
            v = self.clue[cp["clues"][0]]
            base = len(cp["cells"]) + sum(len(comps[j]["cells"]) for j, o in owner.items() if o == k)
            r = v - len(cp["cells"])
            dist = {}  # 空白マス -> 費用 / ("c", j) -> 費用
            heap = []
            own_set = {k} | {j for j, o in owner.items() if o == k}
            # 始点: 自分のかたまり（持ち主が自分のかたまりは、届いたときに数える）
            def expand_from(cells, d):
                for x in cells:
                    for y in g.nb[x]:
                        s = st[y]
                        if s == UNK:
                            ao = adj_owner[y]
                            if any(o != k for o in ao):
                                continue
                            nd = d + 1
                            if nd <= r and nd < dist.get(y, 1 << 30):
                                dist[y] = nd
                                heapq.heappush(heap, (nd, 0, y))
                        elif s == ISL:
                            j = cid[y]
                            if j == k:
                                continue
                            o = claim.get(j)
                            if o is not None and o != k:
                                continue  # 起こらない（隣り合う別の島は無い）
                            nd = d + len(comps[j]["cells"])
                            key = ("c", j)
                            if nd <= r and nd < dist.get(key, 1 << 30):
                                dist[key] = nd
                                heapq.heappush(heap, (nd, 1, j))

            expand_from(cp["cells"], 0)
            done = set()
            while heap:
                d, typ, node = heapq.heappop(heap)
                key = node if typ == 0 else ("c", node)
                if key in done or dist.get(key) != d:
                    continue
                done.add(key)
                if typ == 0:
                    expand_from((node,), d)
                else:
                    expand_from(comps[node]["cells"], d)
            cells = {x for x in done if not isinstance(x, tuple)}
            cj = {x[1] for x in done if isinstance(x, tuple)}
            # 持ち主が自分の島に届かないなら矛盾
            for j, o in owner.items():
                if o == k and j not in cj:
                    raise Contradiction("owned-unreachable")
            cap = len(cells) + sum(len(comps[j]["cells"]) for j in cj)
            if cap < r:
                raise Contradiction("capacity")
            res[k] = {"r": r, "cells": cells, "cj": cj, "dist": dist}
        return res

    def reach_fix(self, st, cid, comps):
        owner = {}
        for _ in range(10):
            res = self.reach(st, cid, comps, owner)
            new_owner = {}
            for j, cp in enumerate(comps):
                if cp["clues"]:
                    continue
                ks = [k for k, rr in res.items() if j in rr["cj"]]
                if not ks:
                    raise Contradiction("orphan-island")
                if len(ks) == 1:
                    new_owner[j] = ks[0]
            if new_owner == owner:
                return res, owner
            owner = new_owner
        return res, owner

    def tier2(self, st, cid, comps):
        res, owner = self.reach_fix(st, cid, comps)
        covered = set()
        out = {}
        for k, rr in res.items():
            covered |= rr["cells"]
            # 届く空白と島のかけらがちょうど残りの数なら、全部この島
            cap = len(rr["cells"]) + sum(len(comps[j]["cells"]) for j in rr["cj"])
            if rr["r"] > 0 and cap == rr["r"]:
                for x in rr["cells"]:
                    out[x] = ISL
        for x in range(self.g.n):
            if st[x] == UNK and x not in covered:
                if out.get(x, SEA) != SEA:
                    raise Contradiction("t2-conflict")
                out[x] = SEA
        return out

    # ---- 段3: つながりの急所
    def tier3(self, st, cid, comps):
        g = self.g
        n = g.n
        out = {}
        res, owner = self.reach_fix(st, cid, comps)
        # (a) 海の急所: 島にすると海が切れる空白マス（Tarjan）
        seas = [i for i in range(n) if st[i] == SEA]
        if seas:
            root = seas[0]
            disc = [-1] * n
            low = [0] * n
            seacnt = [0] * n
            parent = [-1] * n
            t = 0
            disc[root] = low[root] = t
            t += 1
            seacnt[root] = 1
            stack = [(root, iter(g.nb[root]))]
            while stack:
                v, it = stack[-1]
                pushed = False
                for u in it:
                    if st[u] == ISL:
                        continue
                    if disc[u] < 0:
                        parent[u] = v
                        disc[u] = low[u] = t
                        t += 1
                        seacnt[u] = 1 if st[u] == SEA else 0
                        stack.append((u, iter(g.nb[u])))
                        pushed = True
                        break
                    elif u != parent[v]:
                        if disc[u] < low[v]:
                            low[v] = disc[u]
                if pushed:
                    continue
                stack.pop()
                if stack:
                    p = stack[-1][0]
                    if low[v] < low[p]:
                        low[p] = low[v]
                    seacnt[p] += seacnt[v]
                    if p != root and st[p] == UNK and low[v] >= disc[p] and seacnt[v] > 0:
                        out[p] = SEA
        # (b) 島の急所: 海にすると島が足りなくなる / 持ち主の島に届かなくなる
        for k, rr in res.items():
            r = rr["r"]
            if r <= 0:
                continue
            owned = [j for j, o in owner.items() if o == k]
            for x in rr["cells"]:
                if x in out:
                    continue
                st[x] = SEA
                try:
                    try:
                        sub = self.reach(st, cid, comps, owner)
                        bad = False
                    except Contradiction:
                        bad = True
                    if not bad:
                        sr = sub[k]
                        cap = len(sr["cells"]) + sum(len(comps[j]["cells"]) for j in sr["cj"])
                        if cap < r or any(j not in sr["cj"] for j in owned):
                            bad = True
                finally:
                    st[x] = UNK
                if bad:
                    if out.get(x, ISL) != ISL:
                        raise Contradiction("t3-conflict")
                    out[x] = ISL
        return out

    # ---- 段4: 島の形を数える
    def tier4(self, st, cid, comps):
        g = self.g
        n = g.n
        res, owner = self.reach_fix(st, cid, comps)
        claim = {}
        for k, cp in enumerate(comps):
            if cp["clues"]:
                claim[k] = k
        for j, k in owner.items():
            claim[j] = k
        out = {}
        coverage = set()

        def put(x, v):
            if out.get(x, v) != v:
                raise Contradiction("t4-conflict")
            out[x] = v

        for k, rr in res.items():
            r = rr["r"]
            cp = comps[k]
            if r <= 0:
                continue
            target = len(cp["cells"]) + r
            allowed = set(rr["cells"])
            for j in rr["cj"]:
                allowed.update(comps[j]["cells"])
            owned_cells = set()
            for j, o in owner.items():
                if o == k:
                    owned_cells.update(comps[j]["cells"])
            seed = list(cp["cells"])
            shape = list(seed)
            shape_set = set(seed)
            seen = set(seed)
            untried0 = []
            for x in seed:
                for y in g.nb[x]:
                    if y in allowed and y not in seen:
                        seen.add(y)
                        untried0.append(y)
            shapes_inter = None
            front_inter = None
            union = set()
            count = 0
            nodes = 0
            aborted = False

            def valid(shape_set):
                # 島のマスと隣り合うなら、その島ごと入っていること
                front = set()
                for x in shape_set:
                    for y in g.nb[x]:
                        if y in shape_set:
                            continue
                        if st[y] == ISL:
                            return None
                        if st[y] == UNK:
                            front.add(y)
                if not owned_cells <= shape_set:
                    return None
                # 周りを海にして 2×2 の海ができないこと
                for y in front:
                    for b in g.cell_blocks[y]:
                        ok = False
                        for z in g.blocks[b]:
                            if z in shape_set:
                                ok = True
                                break
                            if st[z] != SEA and z not in front:
                                ok = True
                                break
                        if not ok:
                            return None
                return front

            # Redelmeier の列挙（種のかたまりを含む連結集合）
            stack = [(untried0, 0)]
            # 再帰を明示的なスタックで書くと長くなるので、再帰で書く
            sys.setrecursionlimit(10000)

            def rec(untried):
                nonlocal shapes_inter, front_inter, count, nodes, aborted
                untried = list(untried)
                while untried:
                    if aborted:
                        return
                    c = untried.pop()
                    nodes += 1
                    if nodes > SHAPE_NODE_LIMIT:
                        aborted = True
                        return
                    shape.append(c)
                    shape_set.add(c)
                    if len(shape) == target:
                        front = valid(shape_set)
                        if front is not None:
                            count += 1
                            if count > SHAPE_LIMIT:
                                aborted = True
                            if shapes_inter is None:
                                shapes_inter = set(shape_set)
                                front_inter = set(front)
                            else:
                                shapes_inter &= shape_set
                                front_inter &= front
                            union.update(shape_set)
                    else:
                        new = []
                        for y in g.nb[c]:
                            if y in allowed and y not in seen:
                                seen.add(y)
                                new.append(y)
                        rec(untried + new)
                        for y in new:
                            seen.discard(y)
                    shape.pop()
                    shape_set.discard(c)

            rec(untried0)
            self.shape_nodes += nodes
            if aborted:
                self.shape_aborts += 1
                coverage |= rr["cells"]
                continue
            if count == 0:
                raise Contradiction("no-shape")
            for x in shapes_inter:
                if st[x] == UNK:
                    put(x, ISL)
            for x in front_inter:
                put(x, SEA)
            coverage |= {x for x in union if st[x] == UNK}
        for x in range(n):
            if st[x] == UNK and x not in coverage:
                put(x, SEA)
        return out

    # ---- 段の適用
    def deduce_tier(self, st, tier, cid=None, comps=None):
        if cid is None:
            cid, comps = self.comps(st)
        if tier == 1:
            return self.tier1(st, cid, comps)
        if tier == 2:
            return self.tier2(st, cid, comps)
        if tier == 3:
            return self.tier3(st, cid, comps)
        if tier == 4:
            return self.tier4(st, cid, comps)
        if tier == 5:
            return self.tier_trial(st, SHORT_TRIAL_ROUNDS)
        if tier == 6:
            # 矛盾まで LONG_TRIAL_ROUNDS 段以内のマスだけを決める。それが1つも無いときだけ、もっと長い読みで決め、
            # その段の長さ（LONG_TRIAL_ROUNDS を超える）で問題を提供範囲外にする。
            return self.tier_trial(st, LONG_TRIAL_ROUNDS) or self.tier_trial(st, TRIAL_ROUND_LIMIT)
        raise ValueError(tier)

    def propagate(self, st, tiers, limit=None):
        """tiers の段を、低い段から、決まらなくなるまで当てる。返り値は段数。矛盾なら Contradiction。"""
        rounds = 0
        while True:
            cid, comps = self.comps(st)
            self.basic_check(st, cid, comps)
            found = None
            for t in tiers:
                d = self.deduce_tier(st, t, cid, comps)
                d = {x: v for x, v in d.items() if st[x] == UNK}
                if d:
                    found = d
                    break
            if not found:
                return rounds
            for x, v in found.items():
                st[x] = v
            rounds += 1
            if limit is not None and rounds >= limit:
                cid, comps = self.comps(st)
                self.basic_check(st, cid, comps)
                return rounds

    # ---- 段5・段6: 仮置き
    def trial(self, st, x, v, max_rounds):
        """x を v と仮に置き、trial_tiers の段を1段ずつ当てる。

        矛盾が見えたら、それまでに当てた段の数（矛盾までの長さ）を返す。max_rounds 段で見えなければ None。
        """
        s2 = list(st)
        s2[x] = v
        steps = 0
        while True:
            try:
                cid, comps = self.comps(s2)
                self.basic_check(s2, cid, comps)
                found = None
                for t in self.trial_tiers:
                    d = self.deduce_tier(s2, t, cid, comps)
                    d = {y: w for y, w in d.items() if s2[y] == UNK}
                    if d:
                        found = d
                        break
            except Contradiction:
                return steps
            if not found or steps >= max_rounds:
                return None
            for y, w in found.items():
                s2[y] = w
            steps += 1

    def tier_trial(self, st, max_rounds):
        """仮置きで矛盾が見える空白を集める。矛盾までの長さは TRIAL_ROUND_LIMIT まで一度だけ求めて覚える。"""
        g = self.g
        out = {}
        chains = []
        key = bytes(st)
        cache = getattr(self, "_trial_cache", None)
        if cache is None or cache[0] != key:
            found = {}
            cands = [x for x in range(g.n) if st[x] == UNK and any(st[y] != UNK for y in g.nb[x])]
            for x in cands:
                for v in (SEA, ISL):
                    found[(x, v)] = self.trial(st, x, v, TRIAL_ROUND_LIMIT)
            cache = (key, cands, found)
            self._trial_cache = cache
        _, cands, found = cache
        for x in cands:
            for v in (SEA, ISL):
                ch = found[(x, v)]
                if ch is not None and ch > max_rounds:
                    ch = None
                if ch is not None:
                    other = ISL if v == SEA else SEA
                    if out.get(x, other) != other:
                        raise Contradiction("trial-both")
                    out[x] = other
                    chains.append(ch)
                    break
        self.last_chains = chains
        return out

    # ---- 人の読み方で解く
    def solve(self, solution=None, max_tier=6, tiers_order=None):
        """低い段から当て、決まったマスを同時に置く段を重ねる。

        返り値 dict: status solved/stuck, 特徴。
        solution があれば、各段の結論が答えと食い違わないことを確かめる（健全性）。
        """
        g = self.g
        st = self.initial()
        tiers = tiers_order or list(range(1, max_tier + 1))
        rounds = []
        chains = []
        first_unknown = sum(1 for x in st if x == UNK)
        while True:
            if all(x != UNK for x in st):
                break
            cid, comps = self.comps(st)
            self.basic_check(st, cid, comps)
            found = None
            used = None
            for t in tiers:
                # t が組（数え方の変種: 2つの段を1つの段として数える）なら、結論を合わせる
                group = t if isinstance(t, tuple) else (t,)
                d = {}
                for tt in group:
                    for x, v in self.deduce_tier(st, tt, cid, comps).items():
                        if st[x] == UNK:
                            if d.get(x, v) != v:
                                raise Contradiction("group-conflict")
                            d[x] = v
                if d:
                    found = d
                    used = self.tier_map.get(t, t if isinstance(t, int) else min(t))
                    if 6 in group:
                        chains.append(max(self.last_chains) if self.last_chains else 0)
                    break
            if not found:
                break
            if solution is not None:
                for x, v in found.items():
                    if solution[x] != v:
                        raise AssertionError(f"unsound tier {used} at {x}")
            for x, v in found.items():
                st[x] = v
            rounds.append((used, len(found)))
        solved = all(x != UNK for x in st)
        feats = self.features(rounds, chains, first_unknown, st)
        feats["status"] = "solved" if solved else "stuck"
        return feats, st

    def features(self, rounds, chains, first_unknown, st):
        clues = [v for v in self.clue if v]
        tier_rounds = Counter(t for t, _ in rounds)
        tier_cells = Counter()
        for t, c in rounds:
            tier_cells[t] += c
        max_tier = max((t for t, _ in rounds), default=0)
        entry = rounds[0][1] if rounds else 0
        thin = sum(1 for t, c in rounds if c <= 2)
        # 上の段（3以上）が要る段の数
        hard = sum(1 for t, _ in rounds if t >= 3)
        return {
            "w": self.w,
            "h": self.h,
            "cells": self.g.n,
            "clue_count": len(clues),
            "sum_clues": self.sum_clues,
            "max_clue": max(clues) if clues else 0,
            "big_clues": sum(1 for v in clues if v >= 5),
            "mean_clue": round(sum(clues) / len(clues), 3) if clues else 0,
            "ones": sum(1 for v in clues if v == 1),
            "max_tier": max_tier,
            "rounds": len(rounds),
            "tier_rounds": {str(k): v for k, v in sorted(tier_rounds.items())},
            "tier_cells": {str(k): v for k, v in sorted(tier_cells.items())},
            "entry": entry,
            "entry_ratio": round(entry / first_unknown, 4) if first_unknown else 0,
            "thin": thin,
            "hard_rounds": hard,
            "t4_rounds": tier_rounds.get(4, 0),
            "t5_rounds": tier_rounds.get(5, 0),
            "t6_rounds": tier_rounds.get(6, 0),
            "t6_chain_max": max(chains) if chains else 0,
            "unknown0": first_unknown,
            "shape_aborts": self.shape_aborts,
            "shape_nodes": self.shape_nodes,
        }


# ---------------------------------------------------------------- 一意解の確かめ


def count_solutions(prob, limit=2, budget=20000):
    """段1〜3で絞って分岐し、解の数を limit まで数える。打ち切りなら None。"""
    rd = Reader(prob["w"], prob["h"], prob["clues"])
    g = rd.g
    nodes = 0
    sols = []

    def full_ok(st):
        cid, comps = rd.comps(st)
        for cp in comps:
            if len(cp["clues"]) != 1:
                return False
            if len(cp["cells"]) != rd.clue[cp["clues"][0]]:
                return False
        try:
            rd.basic_check(st, cid, comps)
        except Contradiction:
            return False
        return True

    def rec(st):
        nonlocal nodes
        nodes += 1
        if nodes > budget:
            raise TimeoutError
        try:
            rd.propagate(st, (1, 2, 3))
        except Contradiction:
            return 0
        unk = [x for x in range(g.n) if st[x] == UNK]
        if not unk:
            if full_ok(st):
                sols.append(list(st))
                return 1
            return 0
        # 島に隣り合う空白を優先
        best = None
        for x in unk:
            if any(st[y] == ISL for y in g.nb[x]):
                best = x
                break
        if best is None:
            best = unk[0]
        total = 0
        for v in (SEA, ISL):
            s2 = list(st)
            s2[best] = v
            total += rec(s2)
            if total >= limit:
                return total
        return total

    try:
        cnt = rec(rd.initial())
    except TimeoutError:
        return None, nodes
    return min(cnt, limit), nodes


# ---------------------------------------------------------------- 分析（1問）


def analyze(prob, check_unique=True, max_tier=6):
    rd = Reader(prob["w"], prob["h"], prob["clues"])
    t0 = time.process_time()
    feats, st = rd.solve(solution=prob["solution"], max_tier=max_tier)
    feats["sec"] = round(time.process_time() - t0, 3)
    if feats["status"] == "solved":
        if st != prob["solution"]:
            raise AssertionError("solved state differs from planted solution")
        feats["state"] = "analyzed"
    else:
        feats["state"] = "stuck"
        if check_unique:
            cnt, nodes = count_solutions(prob)
            feats["solutions"] = cnt
            feats["solver_nodes"] = nodes
            if cnt is None:
                feats["state"] = "timeout"
            elif cnt >= 2:
                feats["state"] = "invalid"  # 答えが2つ以上
            else:
                feats["state"] = "unsupported"  # 一意だが段1〜5で解き切れない
    feats["seed"] = prob["seed"]
    feats["cond"] = prob["cond"]
    return feats


def board_text(prob, st=None):
    w, h = prob["w"], prob["h"]
    lines = []
    for r in range(h):
        row = []
        for c in range(w):
            i = r * w + c
            v = prob["clues"].get(i) or prob["clues"].get(str(i))
            if v:
                row.append(f"{v:>2}")
            else:
                s = (st or [UNK] * (w * h))[i]
                row.append(" #" if s == SEA else (" ." if s == ISL else " _"))
        lines.append("".join(row))
    return "\n".join(lines)


# ---------------------------------------------------------------- 素朴な解き方（試すモデル）


def visible_violation(g: Geo, clue, marks):
    """合意の状態の知らせ（違反だけ赤くする）で見える違反があるか。

    marks: UNK 空白 / SEA 海 / ISL 島の印。数字マスは島。
    - 海の2×2
    - 島の印と数字のかたまりに数字が2つ / 数字より大きい
    - 海で閉じた（周りがすべて海か盤の端の）空白・島のかたまりが、数字より狭い
    - 海で閉じた数字の無いかたまりに島の印がある
    - 海が、島の印と数字で切られている（空白を通っても海どうしがつながらない）
    空白だけの数字の無い閉じたかたまりは、遊ぶ人の誤りではない（どれも海になるマス）ので違反にせず、
    pockets に返す（画面が赤くするなら、遊ぶ人はそこを海にできる）。
    返り値: (違反があるか, pockets)
    """
    pockets = []
    n = g.n
    for b in g.blocks:
        if marks[b[0]] == SEA and marks[b[1]] == SEA and marks[b[2]] == SEA and marks[b[3]] == SEA:
            return True, pockets
    isl = [marks[i] == ISL or clue[i] > 0 for i in range(n)]
    seen = bytearray(n)
    for i in range(n):
        if isl[i] and not seen[i]:
            # 島の印と数字のかたまり
            seen[i] = 1
            stack = [i]
            cells = 0
            cl = []
            while stack:
                x = stack.pop()
                cells += 1
                if clue[x]:
                    cl.append(clue[x])
                for y in g.nb[x]:
                    if isl[y] and not seen[y]:
                        seen[y] = 1
                        stack.append(y)
            if len(cl) >= 2:
                return True, pockets
            if cl and cells > cl[0]:
                return True, pockets
    # 閉じた領域（海以外のかたまりで、周りが海か端）
    seen = bytearray(n)
    for i in range(n):
        if marks[i] != SEA and not seen[i]:
            seen[i] = 1
            stack = [i]
            cells = []
            cl = []
            while stack:
                x = stack.pop()
                cells.append(x)
                if clue[x]:
                    cl.append(clue[x])
                for y in g.nb[x]:
                    if marks[y] != SEA and not seen[y]:
                        seen[y] = 1
                        stack.append(y)
            # このかたまりは周りが全部海か端（定義上いつも閉じている）
            if not cl:
                if any(marks[x] == ISL for x in cells):
                    return True, pockets
                pockets.extend(cells)
            elif len(cl) == 1 and len(cells) < cl[0]:
                return True, pockets
    seas = [i for i in range(n) if marks[i] == SEA]
    if seas:
        seen = bytearray(n)
        seen[seas[0]] = 1
        stack = [seas[0]]
        cnt = 0
        while stack:
            x = stack.pop()
            if marks[x] == SEA:
                cnt += 1
            for y in g.nb[x]:
                if not seen[y] and not isl[y]:
                    seen[y] = 1
                    stack.append(y)
        if cnt != len(seas):
            return True, pockets
    return False, pockets


def _is_solved(prob, marks):
    sol = prob["solution"]
    return all((marks[i] == SEA) == (sol[i] == SEA) for i in range(len(sol)))


def naive_random(prob, rng, legal_only=True):
    """補助ありの合法手の無作為（戻さない）。空白を1つずつ、見える違反を作らない色で塗る。"""
    g = geo(prob["w"], prob["h"])
    clue = [0] * g.n
    for c, v in prob["clues"].items():
        clue[int(c)] = v
    marks = [ISL if clue[i] else UNK for i in range(g.n)]
    cells = [i for i in range(g.n) if not clue[i]]
    rng.shuffle(cells)
    moves = 0
    for x in cells:
        opts = [SEA, ISL]
        rng.shuffle(opts)
        placed = False
        for v in opts:
            marks[x] = v
            moves += 1
            if not legal_only or not visible_violation(g, clue, marks)[0]:
                placed = True
                break
        if not placed:
            return False, moves
    return _is_solved(prob, marks), moves


def naive_trial(prob, rng, cap_factor=3, use_basic=True):
    """定石（段1）＋試し置きと戻し。

    段1で決まるマスを塗り、決まらなくなったら空白を1つ無作為に選んで無作為な色で試し置きし、
    続けて段1を当てる。見える違反が出たら、試し置きまで戻して反対の色にする（深さ優先）。
    塗った回数が cap_factor × マス数 を超えたら打ち切る。
    返り値: (解けたか, 塗った回数, 戻した回数, 試し置きの回数)
    """
    g = geo(prob["w"], prob["h"])
    rd = Reader(prob["w"], prob["h"], prob["clues"])
    clue = rd.clue
    cap = cap_factor * g.n
    paints = 0
    undos = 0
    guesses = 0

    def basic(marks):
        nonlocal paints
        # 人が使う段1（盤面の島の印と海だけを見る）。違反が見えたら False
        while True:
            bad, pockets = visible_violation(g, clue, marks)
            if bad:
                return False
            if pockets:
                for x in pockets:
                    marks[x] = SEA
                    paints += 1
                continue
            try:
                cid, comps = rd.comps(marks)
                d = rd.tier1(marks, cid, comps) if use_basic else {}
            except Contradiction:
                return False
            d = {x: v for x, v in d.items() if marks[x] == UNK}
            if not d:
                return True
            for x, v in d.items():
                marks[x] = v
                paints += 1

    marks = rd.initial()
    if not basic(marks):
        return False, paints, undos, guesses
    stack = []  # (marks before guess, cell, tried values)
    while True:
        if paints > cap:
            return False, paints, undos, guesses
        unk = [x for x in range(g.n) if marks[x] == UNK]
        if not unk:
            if _is_solved(prob, marks):
                return True, paints, undos, guesses
            # 違反の見えない完成盤面は答え（一意）なので、ここには来ない
            ok = False
        else:
            x = rng.choice(unk)
            v = rng.choice((SEA, ISL))
            stack.append((list(marks), x, [v]))
            marks[x] = v
            paints += 1
            guesses += 1
            ok = basic(marks)
            if ok:
                continue
        # 戻す
        while stack:
            prev, x, tried = stack[-1]
            undos += 1
            if len(tried) == 1:
                v = SEA if tried[0] == ISL else ISL
                tried.append(v)
                marks = list(prev)
                marks[x] = v
                paints += 1
                if basic(marks):
                    break
                if paints > cap:
                    return False, paints, undos, guesses
            else:
                stack.pop()
        else:
            return False, paints, undos, guesses


# ---------------------------------------------------------------- コマンド


def cmd_survey(args):
    out = open(args.out, "a")
    done = set()
    if os.path.exists(args.out):
        with open(args.out) as f:
            for line in f:
                try:
                    done.add(json.loads(line)["seed"])
                except Exception:
                    pass
    t0 = time.time()
    for seed in range(args.start, args.start + args.count):
        if seed in done:
            continue
        prob = make_problem(seed)
        if prob is None:
            rec = {"seed": seed, "state": "gen-fail", "cond": list(CONDITIONS[seed % len(CONDITIONS)])}
        else:
            try:
                rec = analyze(prob, check_unique=not args.no_unique)
            except Contradiction as e:
                rec = {"seed": seed, "state": "bug-contradiction", "msg": str(e)}
        out.write(json.dumps(rec, ensure_ascii=False) + "\n")
        out.flush()
    out.close()
    print(f"done {args.count} in {time.time()-t0:.1f}s", file=sys.stderr)


def cmd_gen(args):
    """直しつきの生成で候補を流し、特徴を JSONL に追記する（途中から再開できる）。"""
    global GENERATOR
    GENERATOR = args.gen
    done = set()
    if os.path.exists(args.out):
        with open(args.out) as f:
            for line in f:
                try:
                    done.add(json.loads(line)["seed"])
                except Exception:
                    pass
    out = open(args.out, "a")
    t0 = time.time()
    for seed in range(args.start, args.start + args.count):
        if seed in done:
            continue
        c0 = time.process_time()
        prob, it = make_problem_repaired(seed, max_iters=args.iters)
        sec = round(time.process_time() - c0, 3)
        cond = list(CONDITIONS[seed % len(CONDITIONS)])
        if prob is None:
            rec = {"seed": seed, "state": "gen-fail", "cond": cond, "repairs": it, "gen_sec": sec}
        else:
            rec = dict(prob["feats"])
            rec.update({"seed": seed, "state": "analyzed", "cond": cond, "repairs": it, "gen_sec": sec,
                        "clues": {str(k): v for k, v in sorted(prob["clues"].items())}})
        out.write(json.dumps(rec, ensure_ascii=False) + "\n")
        out.flush()
    out.close()
    print(f"done {args.count} in {time.time()-t0:.1f}s", file=sys.stderr)


def load_problem(rec):
    """JSONL の行から問題を作り直す（答えは読むモデルで解いて得る）。"""
    clues = {int(k): v for k, v in rec["clues"].items()}
    w, h = rec["cond"][0], rec["cond"][1]
    rd = Reader(w, h, clues)
    feats, st = rd.solve()
    assert feats["status"] == "solved"
    return {"seed": rec["seed"], "cond": rec["cond"], "w": w, "h": h, "clues": clues, "solution": st}


def transform_clues(w, h, clues, t):
    """正方形の盤の回転・反転（t=0..7）。"""
    out = {}
    for c, v in clues.items():
        r, q = divmod(int(c), w)
        for _ in range(t % 4):
            r, q = q, w - 1 - r
        if t >= 4:
            q = w - 1 - q
        out[r * w + q] = v
    return out


VARIANTS = {
    # 名前: (tiers_order, trial_tiers, short_rounds, tier_map)
    # tier_map は、段の順を入れ替えたときに「何番目に易しい段か」で数え直すための付け替え
    "base": (None, (1, 2), 1, None),
    "merge12": ([(1, 2), 3, 4, 5, 6], (1, 2), 1, None),  # 届く範囲を基本に含める
    "merge23": ([1, (2, 3), 4, 5, 6], (1, 2), 1, None),  # 急所を届く範囲と同じ段に
    "swap34": ([1, 2, 4, 3, 5, 6], (1, 2), 1, {4: 3, 3: 4}),  # 形を数えるのを急所より易しいとする
    "swap45": ([1, 2, 3, 5, 4, 6], (1, 2), 1, {5: 4, 4: 5}),  # 短い仮置きを形を数えるより易しいとする
    "trial123": (None, (1, 2, 3), 1, None),  # 仮置きの後に急所まで当てる
    "short0": (None, (1, 2), 0, None),  # 短い仮置き = 置いた途端に矛盾
    "short2": (None, (1, 2), 2, None),  # 短い仮置き = 2段まで
}


def features_variant(w, h, clues, name):
    global SHORT_TRIAL_ROUNDS
    order, ttiers, short, tmap = VARIANTS[name]
    keep = SHORT_TRIAL_ROUNDS
    SHORT_TRIAL_ROUNDS = short
    try:
        rd = Reader(w, h, clues, tier_map=tmap, trial_tiers=ttiers)
        feats, _ = rd.solve(tiers_order=order)
    finally:
        SHORT_TRIAL_ROUNDS = keep
    return feats


def _read_jsonl(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def _done_seeds(path):
    if not os.path.exists(path):
        return set()
    return {r["seed"] for r in _read_jsonl(path)}


def cmd_a3(args):
    """回転・反転と数え方の変種で特徴を求め直す。"""
    recs = [r for p in args.inp for r in _read_jsonl(p) if r.get("state") == "analyzed"]
    recs = [r for r in recs if r["seed"] % args.mod == args.rem]
    done = _done_seeds(args.out)
    out = open(args.out, "a")
    keys = ["max_tier", "rounds", "tier_rounds", "entry", "entry_ratio", "thin", "t6_chain_max", "status"]
    for r in recs:
        if r["seed"] in done:
            continue
        w, h = r["cond"][0], r["cond"][1]
        clues = {int(k): v for k, v in r["clues"].items()}
        res = {"seed": r["seed"]}
        for t in range(1, 8):
            f, _ = Reader(w, h, transform_clues(w, h, clues, t)).solve()
            res[f"sym{t}"] = {k: f[k] for k in keys}
        for name in VARIANTS:
            if name == "base":
                continue
            f = features_variant(w, h, clues, name)
            res[name] = {k: f[k] for k in keys}
        out.write(json.dumps(res, ensure_ascii=False) + "\n")
        out.flush()


def cmd_d1(args):
    """素朴な解き方を各問 k 回ずつ当てる。乱数は Random(seed*1009+k)。"""
    recs = [r for p in args.inp for r in _read_jsonl(p) if r.get("state") == "analyzed"]
    recs = [r for r in recs if r["seed"] % args.mod == args.rem]
    done = _done_seeds(args.out)
    out = open(args.out, "a")
    for r in recs:
        if r["seed"] in done:
            continue
        prob = load_problem(r)
        res = {"seed": r["seed"]}
        rnd = []
        for k in range(args.k):
            ok, mv = naive_random(prob, random.Random(r["seed"] * 1009 + k))
            rnd.append(ok)
        res["random_solved"] = sum(rnd)
        trials = []
        for k in range(args.k):
            ok, paints, undos, guesses = naive_trial(prob, random.Random(r["seed"] * 1009 + 100 + k), cap_factor=args.cap)
            trials.append({"ok": ok, "paints": paints, "undos": undos, "guesses": guesses})
        res["trial"] = trials
        res["k"] = args.k
        res["cap"] = args.cap
        out.write(json.dumps(res, ensure_ascii=False) + "\n")
        out.flush()


def cmd_refeat(args):
    """生成の記録の問題（数字の組）に、今の読むモデルで特徴を求め直す。"""
    recs = [r for p in args.inp for r in _read_jsonl(p) if r.get("state") == "analyzed"]
    recs = [r for r in recs if r["seed"] % args.mod == args.rem]
    done = _done_seeds(args.out)
    out = open(args.out, "a")
    for r in recs:
        if r["seed"] in done:
            continue
        w, h = r["cond"][0], r["cond"][1]
        clues = {int(k): v for k, v in r["clues"].items()}
        c0 = time.process_time()
        f, st = Reader(w, h, clues).solve()
        f["sec"] = round(time.process_time() - c0, 3)
        assert f["status"] == "solved", r["seed"]
        keep = {k: r[k] for k in ("seed", "cond", "repairs", "gen_sec", "clues")}
        keep["state"] = "analyzed"
        f.update(keep)
        out.write(json.dumps(f, ensure_ascii=False) + "\n")
        out.flush()


def cmd_show(args):
    prob = make_problem(args.seed)
    rd = Reader(prob["w"], prob["h"], prob["clues"])
    feats, st = rd.solve(solution=prob["solution"])
    print(board_text(prob))
    print()
    print(board_text(prob, prob["solution"]))
    print(json.dumps({k: v for k, v in feats.items()}, ensure_ascii=False))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("survey")
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--count", type=int, default=100)
    p.add_argument("--out", required=True)
    p.add_argument("--no-unique", action="store_true")
    p.set_defaults(fn=cmd_survey)
    p = sub.add_parser("gen")
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--count", type=int, default=100)
    p.add_argument("--iters", type=int, default=40)
    p.add_argument("--gen", default="v1")
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_gen)
    for name, fn in (("a3", cmd_a3), ("d1", cmd_d1), ("refeat", cmd_refeat)):
        p = sub.add_parser(name)
        p.add_argument("--inp", nargs="+", required=True)
        p.add_argument("--out", required=True)
        p.add_argument("--mod", type=int, default=1)
        p.add_argument("--rem", type=int, default=0)
        p.add_argument("--k", type=int, default=5)
        p.add_argument("--cap", type=int, default=3)
        p.set_defaults(fn=fn)
    p = sub.add_parser("show")
    p.add_argument("seed", type=int)
    p.set_defaults(fn=cmd_show)
    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
