#!/usr/bin/env python3
"""戦艦パズル（ゲーム ID fleet-puzzle）の盤面・読むモデル・解の数え上げ・生成。

導入調査の調査コード（製品のコードではない）。標準ライブラリだけを使う。
難易度の計測 `fleet_puzzle_difficulty.py` と、あとの観点（問題供給・図鑑）がここを import する。

盤面: H 行 W 列。マスの番号は r*W+c、マスの集まりは整数の bit で持つ。
最初から見せるマスの種類: L 左端 R 右端 T 上端 B 下端 M 途中（向きは分からない） O 1マスの船 ~ 海。
"""
from __future__ import annotations

import random
from functools import lru_cache
from itertools import combinations
from math import comb

KINDS = "LRTBMO~"


class Contradiction(Exception):
    pass


def bits(m: int):
    while m:
        low = m & -m
        yield low.bit_length() - 1
        m ^= low


class Slot:
    __slots__ = ("cells", "halo", "L", "line", "horizontal", "order")

    def __init__(self, cells, halo, L, line, horizontal, order):
        self.cells, self.halo, self.L, self.line = cells, halo, L, line
        self.horizontal, self.order = horizontal, order


class Geo:
    """盤の大きさだけで決まる表。"""

    def __init__(self, H: int, W: int, maxlen: int):
        self.H, self.W, self.n = H, W, H * W
        self.full = (1 << self.n) - 1
        self.lines = [sum(1 << (r * W + c) for c in range(W)) for r in range(H)]
        self.lines += [sum(1 << (r * W + c) for r in range(H)) for c in range(W)]
        self.right = sum(1 << (r * W + W - 1) for r in range(H))  # 右端の列
        self.left = sum(1 << (r * W) for r in range(H))
        self.slots: dict[int, list[Slot]] = {}
        for L in range(1, maxlen + 1):
            out = []
            for r in range(H):
                for c in range(W):
                    if c + L <= W:
                        out.append(self._slot([(r, c + i) for i in range(L)], r, True))
                    if L > 1 and r + L <= H:
                        out.append(self._slot([(r + i, c) for i in range(L)], H + c, False))
            self.slots[L] = out

    def _slot(self, cells, line, horizontal):
        m = h = 0
        for r, c in cells:
            m |= 1 << (r * self.W + c)
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if 0 <= r + a < self.H and 0 <= c + b < self.W:
                        h |= 1 << ((r + a) * self.W + c + b)
        return Slot(m, h & ~m, len(cells), line, horizontal, tuple(r * self.W + c for r, c in cells))

    def diag(self, S: int) -> int:
        W = self.W
        a = (S & ~self.right) << 1 | (S & ~self.left) >> 1
        return (a << W | a >> W) & self.full

    def side(self, S: int) -> int:
        W = self.W
        return ((S & ~self.right) << 1 | (S & ~self.left) >> 1 | S << W | S >> W) & self.full


@lru_cache(maxsize=None)
def geo(H, W, maxlen):
    return Geo(H, W, maxlen)


def kinds_of(slot: Slot) -> list[tuple[int, str]]:
    if slot.L == 1:
        return [(slot.order[0], "O")]
    a, b = ("L", "R") if slot.horizontal else ("T", "B")
    return [(p, a if i == 0 else b if i == slot.L - 1 else "M") for i, p in enumerate(slot.order)]


class Puzzle:
    """遊ぶ人に見えるもの: 大きさ、船の一覧、外の数字、見せるマス {番号: 種類}。"""

    def __init__(self, H, W, fleet, counts, givens):
        self.H, self.W = H, W
        self.fleet = tuple(sorted(fleet, reverse=True))
        self.counts = tuple(counts)  # 行 H 個、続けて列 W 個
        self.givens = dict(givens)
        self.g = geo(H, W, max(self.fleet))
        self.need = {L: self.fleet.count(L) for L in sorted(set(self.fleet), reverse=True)}
        self.total = sum(self.fleet)

    def key(self) -> str:
        """`H×W|船|行の数字|列の数字|見せるマス`"""
        g = "".join(self.givens.get(i, ".") for i in range(self.H * self.W))
        return "|".join([f"{self.H}x{self.W}", "".join(map(str, self.fleet)),
                         "".join(map(str, self.counts[:self.H])), "".join(map(str, self.counts[self.H:])), g])

    @staticmethod
    def parse(key: str) -> "Puzzle":
        size, fleet, rows, cols, g = key.split("|")
        H, W = map(int, size.split("x"))
        return Puzzle(H, W, tuple(map(int, fleet)), tuple(map(int, rows + cols)),
                      {i: ch for i, ch in enumerate(g) if ch != "."})


# ---------------------------------------------------------------------------
# 読むモデル
#
# 段（低い方から使い切り、止まった所でだけ次の段を使う。段の中では言えることを盤面全体へ同時に当てる）
#   basic  数字（足りた行の残りは海、残り全部が船）と、船の斜めは海、見えている端・1マスのまわり
#   shape  途中のマスの向き（となりが海か縁、数字の残りが2未満なら反対の向き）
#   run    見つけた船があと何マス続くか・残りのどの船も入らないマスは海（一覧を使う）
#   place  長さごとに、残りの船をまとめて置く組（数字を超えないもの）を見比べ、どの組でも同じになるマス（一覧を使う）
#   line   1つの行か列の中で、残りの船の長さと隻数に合う埋め方を並べ、どの埋め方でも同じになるマス（一覧を使う）
#   a1     1手先: 船か海を1つ、または残りで最も長い船を頭の中で置くと、すぐ数字か形が合わない
#   f1     1手先・一覧: 置くと、残りの船が入りきらなくなる。長い船から何隻かをまとめて置き、数字に収まらない組も消す
#   a2,f2  2手先（置いたあと basic を1回進めて合わない）、a3,f3 3手先
TIERS = ("basic", "shape", "run", "place", "line", "a1", "f1", "a2", "f2", "a3", "f3")
FLEET_TIERS = ("run", "place", "line", "f1", "f2", "f3")
LOOK_FROM = TIERS.index("a1")
PAIR_LIMIT = 45  # 同じ長さの船の置き方を見比べる組の数の上限
JOINT_SHIPS, JOINT_LIMIT = 3, 100  # 長さの違う船も一緒に見比べる隻数と、組の数の上限


class Solver:
    """max_tier までの段を使って読む。

    use_fleet=False は一覧を知らない読み（長さの上限も使わない）、use_kind=False は見えている形を
    「船」としか見ない読み。どちらも「その読みが無いと解けないか」を測るために使う。
    """

    def __init__(self, p: Puzzle, max_tier="f3", use_fleet=True, use_kind=True, one_by_one=None, skip=()):
        self.p, self.g = p, p.g
        self.use_fleet, self.use_kind = use_fleet, use_kind
        self.limit = TIERS.index(max_tier)
        self.rng = random.Random(one_by_one) if one_by_one is not None else None
        self.skip = set(skip)
        g = self.g
        S = W = 0
        self.mid = 0
        for i, k in p.givens.items():
            b = 1 << i
            if k == "~":
                W |= b
                continue
            S |= b
            if not use_kind:
                continue
            side = g.side(b)
            if k == "O":
                W |= side
            elif k == "M":
                self.mid |= b
            else:
                n = {"L": (b & ~g.right) << 1, "R": (b & ~g.left) >> 1, "T": b << g.W, "B": b >> g.W}[k]
                S |= n
                W |= side & ~n
        self.S, self.W = S, W
        self.cand: dict[int, list[Slot]] = {}
        if use_fleet:
            sea = sum(1 << i for i, k in p.givens.items() if k == "~")
            shown = {i: k for i, k in p.givens.items() if k != "~"} if use_kind else {}
            shown_m = sum(1 << i for i in shown)
            for L in p.need:
                out = []
                for s in g.slots[L]:
                    if s.cells & sea or s.halo & S:
                        continue
                    if s.cells & shown_m and any(shown.get(i, k) != k for i, k in kinds_of(s)):
                        continue
                    out.append(s)
                self.cand[L] = out
        self.stalls: list[dict] = []
        self.rounds = 0

    # -- basic ---------------------------------------------------------------
    def check(self, S, W):
        if S & W or self.g.diag(S) & S:
            raise Contradiction
        for m, k in zip(self.g.lines, self.p.counts):
            s = (S & m).bit_count()
            if s > k or s + (m & ~S & ~W).bit_count() < k:
                raise Contradiction

    def basic_once(self, S, W):
        """数字と斜めを盤面全体へ同時に1回当てる。合わなければ Contradiction。"""
        nS, nW = S, W | self.g.diag(S)
        for m, k in zip(self.g.lines, self.p.counts):
            s = (S & m).bit_count()
            u = m & ~S & ~W
            if s > k:
                raise Contradiction
            if u:
                if s == k:
                    nW |= u
                elif s + u.bit_count() == k:
                    nS |= u
        if nS & nW:
            raise Contradiction
        return nS, nW

    def shape_once(self, S, W):
        g, p = self.g, self.p
        nS, nW = S, W
        for i in bits(self.mid):
            b = 1 << i
            r, c = divmod(i, g.W)
            h = ((b & ~g.right) << 1) | ((b & ~g.left) >> 1)
            v = (b << g.W | b >> g.W) & g.full
            if (h | v) & ~S & ~W == 0:
                continue
            rm, cm = g.lines[r], g.lines[g.H + c]
            no_h = c in (0, g.W - 1) or h & W or v & S or \
                (S & rm).bit_count() + (h & ~S).bit_count() > p.counts[r]
            no_v = r in (0, g.H - 1) or v & W or h & S or \
                (S & cm).bit_count() + (v & ~S).bit_count() > p.counts[g.H + c]
            if no_h and no_v:
                raise Contradiction
            if no_h:
                nS, nW = nS | v, nW | h
            elif no_v:
                nS, nW = nS | h, nW | v
        if nS & nW:
            raise Contradiction
        return nS, nW

    # -- 一覧 ----------------------------------------------------------------
    def runs(self, S):
        """ひと続きの船のマスごとの (マス, まわり)。"""
        g = self.g
        while S:
            m = S & -S
            while True:
                n = (m | g.side(m)) & S
                if n == m:
                    break
                m = n
            S &= ~m
            yield m

    def halo(self, m):
        return (self.g.side(m) | self.g.diag(m)) & ~m

    def refresh(self, S, W, cand):
        """残りの数と、いま置ける置き場所、端の決まらない船、見つけた船のマス。閉じた船（まわりが全部海）は見つけた船として除く。"""
        g, p = self.g, self.p
        left = dict(p.need)
        done = 0
        opened = []
        for m in self.runs(S):
            h = self.halo(m)
            if h & ~W == 0:
                L = m.bit_count()
                if left.get(L, 0) == 0:
                    raise Contradiction
                left[L] -= 1
                done |= m
            else:
                opened.append((m, h))
        room = [k - (S & m).bit_count() for m, k in zip(g.lines, p.counts)]
        out = {}
        bad = W | done
        for m, k in zip(g.lines, room):
            if not k:
                bad |= m & ~S  # もう足りている行・列には置けない
        for L, k in left.items():
            if not k:
                out[L] = []
                continue
            out[L] = [s for s in cand[L] if not s.cells & bad and not s.halo & S
                      and (s.cells & ~S).bit_count() <= room[s.line]]
            if len(out[L]) < k:
                raise Contradiction
        return left, out, opened, done

    def run_once(self, S, W, left, cand, opened):
        """見つけた船の続き方と、残りのどの船も入らないマス。"""
        nS, nW = S, W
        cover = 0
        for L, ss in cand.items():
            for s in ss:
                cover |= s.cells
        nW |= self.g.full & ~S & ~cover
        for m, h in opened:
            inter, union = -1, 0
            for ss in cand.values():
                for s in ss:
                    if s.cells & m == m:
                        inter &= s.cells
                        union |= s.cells
            if not union:
                raise Contradiction
            nS |= inter
            nW |= h & ~union
        if nS & nW:
            raise Contradiction
        return nS, nW

    def combos(self, S, base, slots, k):
        """base に k 隻を足した (船, まわり) のうち、くっつかず、どの行・列の数字も超えないもの。"""
        if not k:
            yield base
            return
        for i, s in enumerate(slots):
            if (base[0] | base[1]) & s.cells:
                continue
            a = (base[0] | s.cells, base[1] | s.halo)
            if all(((S | a[0]) & m).bit_count() <= c for m, c in zip(self.g.lines, self.p.counts)):
                yield from self.combos(S, a, slots[i + 1:], k - 1)

    def common(self, S, W, combos):
        if not combos:
            raise Contradiction
        cells = halo = self.g.full
        for c, h in combos:
            cells &= c
            halo &= h
        S, W = S | cells, W | halo
        if S & W:
            raise Contradiction
        return S, W

    def place_once(self, S, W, left, cand):
        """長さごとに、残りの船のどの置き方でも同じになるマス。"""
        nS, nW = S, W
        for L, k in left.items():
            if k and comb(len(cand[L]), k) <= PAIR_LIMIT:
                nS, nW = self.common(nS, nW, list(self.combos(S, (0, 0), cand[L], k)))
        return nS, nW

    def line_once(self, S, W, left, cand, done):
        """1つの行か列の中で、残りの船の長さと隻数に合う埋め方のどれでも同じになるマス。"""
        g, p = self.g, self.p
        nS, nW = S, W
        slots = [s for ss in cand.values() for s in ss]
        for i, (m, k) in enumerate(zip(g.lines, p.counts)):
            order = list(bits(m))
            und = [c for c in order if not (S | W) >> c & 1]
            need = k - (S & m).bit_count()
            if not 0 < need < len(und):
                continue
            across = i < g.H
            along = {s.cells: s.L for s in slots if s.cells & ~m == 0 and (s.L == 1 or s.horizontal == across)}
            crossed = 0
            for s in slots:
                if s.L > 1 and s.horizontal != across:
                    crossed |= s.cells & m
            every, some = m, 0
            for pick in combinations(und, need):
                fill = S & m | sum(1 << c for c in pick)
                used: dict[int, int] = {}
                seg = 0
                ok = True
                for c in (*order, None):
                    if c is not None and fill >> c & 1:
                        seg |= 1 << c
                        continue
                    if seg and not seg & done and not (seg & (seg - 1) == 0 and seg & crossed):
                        L = along.get(seg)
                        if L is None:
                            ok = False
                            break
                        used[L] = used.get(L, 0) + 1
                    seg = 0
                if ok and all(n <= left.get(L, 0) for L, n in used.items()):
                    every &= fill
                    some |= fill
            if not some:
                raise Contradiction
            nS |= every
            nW |= m & ~some
        if nS & nW:
            raise Contradiction
        return nS, nW

    def fleet_fits(self, S, W):
        """端の決まらない船がどれも残りの船のどれかになり、長さごとに残りの船を全部置けるか。"""
        left, cand, opened, _ = self.refresh(S, W, self.cand)
        slots = [s for ss in cand.values() for s in ss]
        return all(any(s.cells & m == m for s in slots) for m, _ in opened) and all(
            comb(len(cand[L]), k) > PAIR_LIMIT or next(self.combos(S, (0, 0), cand[L], k), None) is not None
            for L, k in left.items())

    def joint_once(self, S, W, left, cand, longest):
        """長い船から何隻かをまとめて置いた組に共通するマス。最も長い船の場所も、残った組にあるものに絞る。"""
        combos = [(0, 0)]
        ships = 0
        for L, k in left.items():
            if not k:
                continue
            ships += k
            if L == 1 or ships > JOINT_SHIPS or len(combos) * comb(len(cand[L]), k) > JOINT_LIMIT:
                break
            combos = [b for a in combos for b in self.combos(S, a, cand[L], k)]
        if combos == [(0, 0)]:
            return S, W, cand[longest]
        a, b = self.common(S, W, combos)
        return a, b, [s for s in cand[longest] if any(s.cells & c == s.cells for c, _ in combos)]

    # -- 先読み ---------------------------------------------------------------
    def refuted(self, S, W, depth, fleet, top, done):
        """仮に置いた S, W から basic を depth 回進めると合わなくなるか。"""
        try:
            self.check(S, W)
            for _ in range(depth):
                a, b = self.basic_once(S, W)
                self.check(a, b)
                if (a, b) == (S, W):
                    break
                S, W = a, b
            if self.use_fleet:
                for m in self.runs(S & ~done):
                    if m.bit_count() > top:  # 残りのどの船より長い
                        return True
                if fleet and not self.fleet_fits(S, W | self.g.diag(S)):
                    return True
            return False
        except Contradiction:
            return True

    def look_once(self, S, W, left, cand, done, steps, fleet):
        """steps 手先の先読み。船は置いた瞬間のまわりの海までを1手、海はその行の数字を1回進めるまでを1手とする。"""
        g = self.g
        nS, nW = S, W
        hits = 0
        U = g.full & ~S & ~W
        top = next((L for L, k in left.items() if k), 0) if self.use_fleet else 0
        for i in bits(U):
            b = 1 << i
            if self.refuted(S | b, W | g.diag(b), steps - 1, fleet, top, done):
                nW |= b
                hits += 1
            elif self.refuted(S, W | b, steps, fleet, top, done):
                nS |= b
                hits += 1
        if self.use_fleet:
            L = top
            if L > 1:
                keep = [s for s in cand[L] if not self.refuted(S | s.cells, W | s.halo, steps - 1, fleet, top, done)]
                placed = []
                if len(keep) < len(cand[L]):
                    if len(keep) < left[L]:
                        raise Contradiction
                    placed.append(self.place_once(S, W, {L: left[L]}, {L: keep}))
                if fleet:
                    a, b, keep = self.joint_once(S, W, left, {**cand, L: keep}, L)
                    placed.append((a, b))
                for a, b in placed:
                    if (a | b) & U & ~(nS | nW):
                        hits += 1
                    nS, nW = nS | a, nW | b
                self.cand[L] = keep
        if nS & nW:
            raise Contradiction
        return nS, nW, hits

    # -- 本体 ----------------------------------------------------------------
    def step(self):
        """いちばん低い段で1回進める。戻り値は段の名前（進めなければ None）。"""
        S, W = self.S, self.W
        g = self.g

        def moved(a, b):
            return (a, b) != (S, W)

        a, b = self.basic_once(S, W)
        if moved(a, b):
            self.S, self.W = a, b
            return "basic"
        self.check(S, W)
        und = (g.full & ~S & ~W).bit_count()

        def take(tier, a, b, hits=None):
            new = ((a | b) & ~(S | W))
            if self.rng is not None and tier not in ("basic",):
                i = self.rng.choice(list(bits(new)))
                new = 1 << i
                a, b = S | (a & new), W | (b & new)
            self.S, self.W = a, b
            self.stalls.append({"tier": tier, "cells": new.bit_count(), "und": und,
                                "hits": hits if hits is not None else new.bit_count()})
            return tier

        if self.limit >= 1 and self.mid and "shape" not in self.skip:
            a, b = self.shape_once(S, W)
            if moved(a, b):
                return take("shape", a, b)
        left = cand = done = None
        if self.use_fleet:
            left, cand, opened, done = self.refresh(S, W, self.cand)
            self.cand = cand
            if self.limit >= 2 and "run" not in self.skip:
                a, b = self.run_once(S, W, left, cand, opened)
                if moved(a, b):
                    return take("run", a, b)
            if self.limit >= 3 and "place" not in self.skip:
                a, b = self.place_once(S, W, left, cand)
                if moved(a, b):
                    return take("place", a, b)
            if self.limit >= 4 and "line" not in self.skip:
                a, b = self.line_once(S, W, left, cand, done)
                if moved(a, b):
                    return take("line", a, b)
        for t in range(LOOK_FROM, self.limit + 1):
            tier = TIERS[t]
            if tier in self.skip or (tier[0] == "f" and not self.use_fleet):
                continue
            a, b, hits = self.look_once(S, W, left, cand, done, int(tier[1]), tier[0] == "f")
            if moved(a, b):
                return take(tier, a, b, hits)
        return None

    def solved(self):
        return self.S.bit_count() == self.p.total

    def run(self):
        while not self.solved():
            t = self.step()
            if t is None:
                return False
            self.rounds += t == "basic"
        self.check(self.S, self.g.full & ~self.S)
        return True


# ---------------------------------------------------------------------------
# 解の数え上げ（読むモデルとは別に、船を長い順に置く探索。枝ごとに basic と一覧で絞る）


class NodeLimit(Exception):
    pass


def count_solutions(p: Puzzle, limit=2, node_limit=20000, use_kind=True):
    """(解の数（limit まで）, 節の数, 打ち切ったか, 解)。打ち切ったら解の数は「少なくとも」。"""
    base = Solver(p, "place", use_kind=use_kind)
    found: set[int] = set()
    nodes = 0
    cut = False

    def rec(S, W, cand):
        nonlocal nodes
        nodes += 1
        if nodes > node_limit:
            raise NodeLimit
        sv = base
        try:
            while True:
                a, b = sv.basic_once(S, W)
                if use_kind:
                    a, b = sv.shape_once(a, b)
                if (a, b) == (S, W):
                    sv.check(S, W)
                    left, cand, opened, _ = sv.refresh(S, W, cand)
                    a, b = sv.run_once(S, W, left, cand, opened)
                    a, b = sv.place_once(a, b, left, cand)
                    if (a, b) == (S, W):
                        break
                S, W = a, b
        except Contradiction:
            return
        L = next((L for L, k in left.items() if k), None)
        if L is None:
            if S.bit_count() == p.total and all(
                    (S & m).bit_count() == k for m, k in zip(p.g.lines, p.counts)):
                found.add(S)
            return
        cand = {k: list(v) for k, v in cand.items()}
        ss = cand[L]
        # 置き場所が少ない、すでに船のある所から
        while len(ss) >= left[L]:
            s = max(ss, key=lambda s: (s.cells & S).bit_count())
            rec(S | s.cells, W | s.halo, cand)
            if len(found) >= limit:
                return
            ss = cand[L] = [t for t in ss if t is not s]

    try:
        rec(base.S, base.W, base.cand)
    except NodeLimit:
        cut = True
    return len(found), nodes, cut, found


# ---------------------------------------------------------------------------
# 生成


def random_ships(H, W, fleet, rng):
    """船を長い順に、置ける所から一様に選んで置く。置けなくなったら最初から。"""
    g = geo(H, W, max(fleet))
    while True:
        S = block = 0
        out = []
        for L in sorted(fleet, reverse=True):
            ss = [s for s in g.slots[L] if not s.cells & block]
            if not ss:
                break
            s = rng.choice(ss)
            out.append(s)
            S |= s.cells
            block |= s.cells | s.halo
        else:
            return out, S


def make_puzzle(H, W, fleet, rng, max_tier, start=0, prune=True, bias="any", floor=0):
    """答えを作り、読みが止まるたびに未定のマスを1つ見せ、最後に要らない見せるマスを外す。

    max_tier: この段までで解けるようにする。start: 最初に無作為に見せる数。floor: 外してもこの数は残す。
    bias: 見せるマスの選び方。any 未定から一様 / ship 船を優先 / sea 海を優先。
    読むモデルが解き切る盤面は答えが1つ（読みは必ず成り立つことだけを言う）。
    """
    ships, S = random_ships(H, W, fleet, rng)
    g = geo(H, W, max(fleet))
    counts = [(S & m).bit_count() for m in g.lines]
    kind = {i: k for s in ships for i, k in kinds_of(s)}

    def pick(pool):
        a = [i for i in pool if (i in kind) == (bias == "ship")] if bias != "any" else pool
        return rng.choice(a or pool)

    givens = {}
    for _ in range(start):
        i = pick([i for i in range(H * W) if i not in givens])
        givens[i] = kind.get(i, "~")
    while True:
        p = Puzzle(H, W, fleet, counts, givens)
        sv = Solver(p, max_tier)
        if sv.run():
            break
        i = pick(list(bits(g.full & ~sv.S & ~sv.W)))
        givens[i] = kind.get(i, "~")
    if prune:
        for i in rng.sample(sorted(givens), len(givens)):
            if len(givens) <= floor:
                break
            less = {k: v for k, v in givens.items() if k != i}
            if Solver(Puzzle(H, W, fleet, counts, less), max_tier).run():
                givens = less
    return Puzzle(H, W, fleet, counts, givens), S
