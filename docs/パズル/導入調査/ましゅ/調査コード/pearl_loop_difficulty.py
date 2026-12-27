#!/usr/bin/env python3
"""ましゅ（アプリの表示名は真珠つなぎ、ゲーム ID pearl-loop）の難易度の観点の調査コード。

標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。

盤は文字の行（'W' 白、'B' 黒、'.' 丸なし）で表す。辺は線・×（通らない）・未定のどれか。
辺の番号は、横 r*W+c（右のマスとの間）、縦 W*H+r*W+c（下のマスとの間）。

読み（どの読みも、盤の上で決まった辺が増えて言えることが減らない。だから、どの順に使っても止まる所は同じ）
  基本      丸1つと、そのすぐ前・すぐ次のマスの通り方を全部並べ、共通する辺を決める。マスを通る線は0本か2本
  R 輪      1本につながった線の両端をつないで、輪を早く閉じない（丸の通り方が輪を閉じる場合も除く。M が除いた通り方とは合わせない）
  M 組み合わせ  丸の通り方のうち、近くの丸のどれかが通れなくなるものを除く
  N 連なり    M で除いた通り方を、その先の丸へ次々に伝える
  C 囲み     入って出てこられない所は通らない。両側に丸か線があり、出口が2本しか無ければ両方通る
  K 内と外    線をまたぐと輪の内と外が入れ替わることから決める
  D 白の斜め   K に、白い丸の斜めに向かい合う2面は必ず内と外に分かれることを足す
  P つながり   輪の内側どうし、外側どうしは、線をまたがずにつながっている（1回だけ塗り足す）
  G 先読み    辺を線（×）と仮に決め、基本の読みと、R のうち線の両端をつなぐ辺の読みを、盤全体に同時に n 回まで進めると行き詰まる（n 手先）

ほかの観点からは次を import して使う（採った案は plan='I'）:
  candidate(level, i, SIZES[level])   レベルの流れの i 番目の生成条件（generate の引数の組）
  generate(*candidate(...))           候補を1つ作る（'why' が 'ok' なら 'rows' と 'sol'）
  analyze(rows, sol, rich=True)       読むモデルで特徴を測る。案I の分類には rich=True が要る
  plan_level('I', features)           1〜5。当たらなければ None
  count_loops(rows)                   答えの数（読みを使わない。2 で打ち切り）

調査の数値の再現（<F> はこのファイル。jsonl は一時の場所に置く。--procs の既定は 4。PyPy でも同じ結果になる）:
  python3 <F> check                                                # 読みの正しさ（4×4・5×4・5×5 の輪の全数え上げ）
  python3 <F> survey --out s.jsonl --reps 24 --rich                # 案を比べる候補 6,912
  python3 <F> compare --inp s.jsonl --plans A,B,C,D,E,F,G,H,I      # 案の表
  python3 <F> pool --out p1.jsonl --n 240 --deadline 1200 --sizes "1:6x6,6x8;2:6x8,7x8;3:7x8,8x8"
  python3 <F> pool --out p2.jsonl --n 500 --tries 400000 --deadline 9000 --sizes "4:8x8,8x9"    # 分けて流すときは --start
  python3 <F> pool --out p3.jsonl --n 500 --tries 400000 --deadline 9000 --sizes "5:8x9,8x10"
  python3 <F> pool --out p4.jsonl --start 200000 --n 500 --deadline 580 --sizes "5:9x11,10x12"  # 広さの比べ
  python3 <F> pool --known K --out k.jsonl --n 500 --tries 400000 --sizes "4:8x8,8x9;5:8x9,8x10"  # D・P を知らない前提の束
  python3 <F> knowledge --inp k.jsonl --names K,Kd,KD,KDP,KD+,KDP+ # 知っている読みを替えると、束がどれだけ残るか
  python3 <F> stats --inp p1.jsonl,p2.jsonl,...                    # レベルごと・広さごとの分布、素朴な解き方、相関
  python3 <F> variants --inp p1.jsonl,p2.jsonl,... --n 60          # 数え方の変種
  python3 <F> verify --inp p1.jsonl,p2.jsonl,...                   # 答えが1つか、特徴が同じか
  python3 <F> reps --inp p1.jsonl,p2.jsonl,...                     # 代表・最も弱い・最も重い
  python3 <F> expected --inp p1.jsonl,p2.jsonl,... --n 4 --out <F のディレクトリ>/pearl_loop_difficulty.expected.json
  python3 <F> port --inp <F のディレクトリ>/pearl_loop_difficulty.expected.json --out <frontend/src/games/pearl-loop/problem/generation>/research-candidate-cases.json  # 移植した生成の期待値（製品の乱数列）
時間で打ち切るので、pool の問題数は機械の速さで変わる。番号ごとの候補は同じになる。
"""
from __future__ import annotations

import argparse
import json
import multiprocessing
import os
import random
import sys
import time

DIR = ((-1, 0), (0, 1), (1, 0), (0, -1))  # 上・右・下・左
MAX_DEPTH = 12  # 先読みで基本の読みを進める回の上限（人の能力ではなく、調べる範囲の上限）


OPTIONS = {"pair": "near", "loop": "full", "one": "full"}  # 数え方の変種（variants）だけが変える


class Bad(Exception):
    """行き詰まり"""


class Solved(Exception):
    """1つの輪が閉じ、全部の丸が決まりどおりに通った"""

    def __init__(self, on, last=None):
        self.on = on
        self.last = last  # 閉じると完成すると見て引いた辺。×にした先に解が無ければ、答えは1つ


def bits(x):
    while x:
        low = x & -x
        yield low.bit_length() - 1
        x ^= low


# ---------------------------------------------------------------- 盤の形


class Geo:
    """盤の広さだけで決まる形。辺の番号は、横 r*W+c（右のマスとの間）、縦 W*H+r*W+c（下のマスとの間）"""

    cache: dict = {}

    def __new__(cls, W, H):
        g = cls.cache.get((W, H))
        if g is None:
            g = super().__new__(cls)
            g._build(W, H)
            cls.cache[W, H] = g
        return g

    def _build(self, W, H):
        self.W, self.H, self.N = W, H, W * H
        self.SH = 2 * self.N
        self.edge = [[-1] * 4 for _ in range(self.N)]
        self.nb = [[-1] * 4 for _ in range(self.N)]
        self.ends, self.adj, self.faces = {}, {}, {}
        # 面は、4つのマスの中心で囲まれた四角。外は番号 (W-1)*(H-1)
        out = (W - 1) * (H - 1)
        face = lambda r, c: r * (W - 1) + c if 0 <= r < H - 1 and 0 <= c < W - 1 else out
        for i in range(self.N):
            r, c = divmod(i, W)
            for d, (a, b) in enumerate(DIR):
                r2, c2 = r + a, c + b
                if not (0 <= r2 < H and 0 <= c2 < W):
                    continue
                j = r2 * W + c2
                e = min(i, j) + (0 if d in (1, 3) else self.N)
                self.edge[i][d], self.nb[i][d] = e, j
                self.adj[i, j] = e
                if d in (1, 2):
                    self.ends[e] = (i, j)
                    self.faces[e] = (face(r - 1, c), face(r, c)) if d == 1 else (face(r, c - 1), face(r, c))
        self.nfaces = out + 1
        self.around = [(face(r - 1, c - 1), face(r - 1, c), face(r, c), face(r, c - 1)) for r in range(H) for c in range(W)]
        self.edges = sorted(self.ends)
        self.all = sum(1 << e for e in self.edges)
        self.inc = [sum(1 << e for e in es if e >= 0) for es in self.edge]
        self.cells: dict = {}
        self.pairs: dict = {}

    def shapes(self, i, must=-1):
        """マス i の通り方。must の向きを必ず含む"""
        out = []
        for a in range(4):
            for b in range(a + 1, 4):
                if self.edge[i][a] >= 0 and self.edge[i][b] >= 0 and must in (-1, a, b):
                    on = 1 << self.edge[i][a] | 1 << self.edge[i][b]
                    out.append((b - a == 2, on, self.inc[i] & ~on))
        return out

    def cell(self, i, t):
        """マス1つの読みの表: (触れる辺, 通り方の一覧, 覚え書き)。丸は、すぐ前とすぐ次のマスの通り方まで含む"""
        got = self.cells.get((i, t))
        if got:
            return got
        pats = []
        if t is None:
            pats = [(0, self.inc[i])] + [(on, off) for _, on, off in self.shapes(i)]
        else:
            for a in range(4):
                for b in range(a + 1, 4):
                    if self.edge[i][a] < 0 or self.edge[i][b] < 0 or (b - a == 2) != (t == "W"):
                        continue
                    on = 1 << self.edge[i][a] | 1 << self.edge[i][b]
                    off = self.inc[i] & ~on
                    for sa, ona, offa in self.shapes(self.nb[i][a], (a + 2) % 4):
                        for sb, onb, offb in self.shapes(self.nb[i][b], (b + 2) % 4):
                            if OPTIONS["one"] == "shape":  # 隣のマスの曲がる先が空いているかを見ない
                                o = on | (1 << self.edge[self.nb[i][a]][a] if sa else 0) | (1 << self.edge[self.nb[i][b]][b] if sb else 0)
                                x = off | sum(1 << e for e, st in ((self.edge[self.nb[i][a]][a], sa), (self.edge[self.nb[i][b]][b], sb)) if not st and e >= 0)
                                if ((t == "B" and sa and sb) or (t == "W" and not (sa and sb))) and (o, x) not in pats:
                                    pats.append((o, x))
                                continue
                            if (t == "B" and sa and sb) or (t == "W" and not (sa and sb)):
                                o, f = on | ona | onb, off | offa | offb
                                if not o & f:
                                    pats.append((o, f))
        mask = 0
        for o, f in pats:
            mask |= o | f
        got = (mask or self.inc[i], pats, {}, {})
        self.cells[i, t] = got
        return got

    def common(self, cell, live):
        """通り方の集まり live に共通する辺"""
        got = cell[3].get(live)
        if got is None:
            o = f = self.all
            for k in bits(live):
                o &= cell[1][k][0]
                f &= cell[1][k][1]
            got = cell[3][live] = (o, f)
        return got

    def look(self, cell, on, off):
        """今の盤に合う通り方の集まりと、共通する辺。合う通り方が無ければ None"""
        mask = cell[0]
        key = (on & mask) | ((off & mask) << self.SH)
        memo = cell[2]
        if key in memo:
            return memo[key]
        live = 0
        for k, (o, f) in enumerate(cell[1]):
            if not (o & off or f & on):
                live |= 1 << k
        got = memo[key] = (*self.common(cell, live), live) if live else None
        return got

    def compat(self, i, t, j, u):
        """丸 i の通り方ごとに、同時に成り立つ丸 j の通り方の集まり"""
        got = self.pairs.get((i, t, j, u))
        if got is None:
            P, Q = self.cell(i, t)[1], self.cell(j, u)[1]
            got = [sum(1 << k for k, (o2, f2) in enumerate(Q) if not (o & f2 or f & o2)) for o, f in P]
            self.pairs[i, t, j, u] = got
        return got


class Board:
    """丸の並び。rows は文字の行（'W' 白、'B' 黒、'.' なし）"""

    def __init__(self, rows):
        self.rows = ["".join(r) for r in rows]
        W, H = len(rows[0]), len(rows)
        self.g = g = Geo(W, H)
        self.type = [None if ch == "." else ch for r in rows for ch in r]
        self.pearls = [i for i, t in enumerate(self.type) if t]
        self.whites = [i for i in self.pearls if self.type[i] == "W"]
        self.cell = [g.cell(i, t) for i, t in enumerate(self.type)]
        near = {e: set(g.ends[e]) for e in g.edges}
        for i in self.pearls:
            for e in bits(self.cell[i][0]):
                near[e].add(i)
        self.near = {e: tuple(sorted(s)) for e, s in near.items()}
        self.buddies = {}
        for i in self.pearls:
            m = self.cell[i][0]
            self.buddies[i] = [(j, g.compat(i, self.type[i], j, self.type[j]))
                               for j in self.pearls if j != i and self.cell[j][0] & m]


# ---------------------------------------------------------------- 読み


def completes(b, on, x, y):
    """線の両端 x・y をつなぐと、1つの輪で全部の丸が決まりどおりになるか"""
    g = b.g
    n, at, prev = 0, x, -1
    while at != y or n == 0:
        for e, j in zip(g.edge[at], g.nb[at]):
            if e >= 0 and on >> e & 1 and j != prev:
                prev, at = at, j
                n += 1
                break
        else:
            return False
    if n != on.bit_count():
        return False
    on |= 1 << g.adj[x, y]
    off = g.all & ~on
    return all(g.look(b.cell[i], on, off) for i in b.pearls)


class State:
    """盤の状態。on は線、off は×、E は線の端から反対の端への対応"""

    def __init__(self, b):
        self.b = b
        self.on = self.off = 0
        self.E = list(range(b.g.N))
        self.dirty = set(range(b.g.N))
        self.rounds = 0
        self.last = None

    def copy(self):
        s = State.__new__(State)
        s.b, s.on, s.off, s.E, s.dirty, s.rounds, s.last = self.b, self.on, self.off, self.E[:], set(self.dirty), self.rounds, None
        return s

    def put(self, on, off):
        """同時に決まった辺を入れる"""
        b, g = self.b, self.b.g
        on &= ~self.on
        off &= ~self.off
        if on & (off | self.off) or off & self.on:
            raise Bad
        self.on |= on
        self.off |= off
        for e in bits(on | off):
            self.dirty.update(b.near[e])
        E = self.E
        for e in bits(on):
            x, y = g.ends[e]
            if (self.on & g.inc[x]).bit_count() > 2 or (self.on & g.inc[y]).bit_count() > 2:
                raise Bad
            p, q = E[x], E[y]
            if p == y:
                rest = self.on & ~(1 << e)
                if completes(b, rest, x, y):
                    raise Solved(self.on)
                raise Bad
            E[p], E[q] = q, p

    def basic(self):
        """基本の読み（丸1つと、マスは0本か2本）を、決まらなくなるまで進める"""
        g, cell = self.b.g, self.b.cell
        while self.dirty:
            on = off = 0
            for i in self.dirty:
                v = g.look(cell[i], self.on, self.off)
                if v is None:
                    raise Bad
                on |= v[0]
                off |= v[1]
            self.dirty = set()
            if (on & ~self.on) | (off & ~self.off):
                self.rounds += 1
                self.put(on, off)

    # ---- 組み合わせ・輪・内外・囲み。どれも、今の盤から同時に言えることを (線, ×) で返す

    def by_pair(self, chain=False):
        """丸の組み合わせ: 近くの丸のどれかが通れなくなる通り方を除く

        chain=True は、除いた通り方を次の丸を見るときにも使い、丸から丸へ伝わる分まで全部言う。
        """
        b, g = self.b, self.b.g
        live = {}
        for i in b.pearls:
            v = g.look(b.cell[i], self.on, self.off)
            if v is None:
                raise Bad
            live[i] = v[2]
        first = dict(live)
        while True:
            seen = dict(live) if not chain else live
            moved = False
            for i in b.pearls:
                left = live[i]
                if not left & (left - 1):
                    continue
                for j, compat in b.buddies[i]:
                    if OPTIONS["pair"] == "adjacent" and j not in g.nb[i]:
                        continue
                    other = seen[j]
                    for k in bits(left):
                        if not compat[k] & other:
                            left ^= 1 << k
                if not left:
                    raise Bad
                if left != live[i]:
                    live[i] = left
                    moved = True
            if not chain or not moved:
                break
        on = off = 0
        for i, left in live.items():
            if left != first[i]:
                o, f = g.common(b.cell[i], left)
                on |= o
                off |= f
        return on & ~self.on, off & ~self.off

    def by_pair_chain(self):
        return self.by_pair(True)

    def chains(self):
        g = self.b.g
        for x in range(g.N):
            y = self.E[x]
            if y > x and (self.on & g.inc[x]).bit_count() == 1:
                yield x, y

    def by_loop(self):
        """輪を早く閉じない: 1本の線の両端をつなぐ辺と、輪を閉じてしまう丸の通り方を除く"""
        b, g = self.b, self.b.g
        on = off = 0
        for x, y in self.chains():
            e = g.adj.get((x, y))
            if e is not None and not (self.on | self.off) >> e & 1:
                if completes(b, self.on, x, y):
                    raise Solved(self.on | 1 << e, e)
                off |= 1 << e
        if OPTIONS["loop"] == "edge":
            return 0, off
        for i in b.pearls:
            v = g.look(b.cell[i], self.on, self.off)
            left = v[2]
            if not left & (left - 1):
                continue
            for k in bits(left):
                end = {}
                new = b.cell[i][1][k][0] & ~self.on
                for e in bits(new):
                    x, y = g.ends[e]
                    p, q = end.get(x, self.E[x]), end.get(y, self.E[y])
                    if p == y:
                        whole = self.on | new
                        rest = whole & ~(1 << e)
                        if not completes(b, rest, x, y):
                            left ^= 1 << k
                        break
                    end[p], end[q] = q, p
            if not left:
                raise Bad
            if left != v[2]:
                o, f = g.common(b.cell[i], left)
                on |= o
                off |= f
        return on & ~self.on, off & ~self.off

    def sides(self, white):
        """面の内外のつながりをたどる関数。面から (根, 根と逆の側か) を返す

        線をまたぐと内外が入れ替わり、×をまたぐと同じ。white=True は白い丸も使う: 斜めに向かい合う2面は、
        縦に通っても横に通っても線の反対側になるので、通り方が決まる前から内外が逆になる。
        """
        b, g = self.b, self.b.g
        up, par = list(range(g.nfaces)), [0] * g.nfaces

        def find(x):
            p = 0
            while up[x] != x:
                p ^= par[x]
                x = up[x]
            return x, p

        def join(a, c, v):
            (x, p), (y, q) = find(a), find(c)
            if x == y:
                if p ^ q != v:
                    raise Bad
            else:
                up[x], par[x] = y, p ^ q ^ v

        for e in bits(self.on | self.off):
            join(*g.faces[e], self.on >> e & 1)
        if white:
            for i in b.whites:
                nw, ne, se, sw = g.around[i]
                join(nw, se, 1)
                join(ne, sw, 1)
        return find

    def by_side(self, white=False):
        """内と外: 面の内外がつながった辺を決める"""
        g = self.b.g
        find = self.sides(white)
        on = off = 0
        for e in bits(g.all & ~(self.on | self.off)):
            (x, p), (y, q) = find(g.faces[e][0]), find(g.faces[e][1])
            if x == y:
                if p ^ q:
                    on |= 1 << e
                else:
                    off |= 1 << e
        return on, off

    def by_white(self):
        """白の斜め: 白い丸も使った内と外"""
        return self.by_side(True)

    def by_short_white(self, most=4):
        """白の斜めを、渡る面の数 most までの鎖だけで使う"""
        b, g = self.b, self.b.g
        link = [[] for _ in range(g.nfaces)]
        for e in bits(self.on | self.off):
            x, y = g.faces[e]
            v = self.on >> e & 1
            link[x].append((y, v))
            link[y].append((x, v))
        for i in b.whites:
            nw, ne, se, sw = g.around[i]
            for x, y in ((nw, se), (ne, sw)):
                link[x].append((y, 1))
                link[y].append((x, 1))
        on = off = 0
        start: dict = {}
        for e in bits(g.all & ~(self.on | self.off)):
            start.setdefault(g.faces[e][0], []).append(e)
        for x, es in start.items():
            seen = {(x, 0)}
            front = [(x, 0)]
            for _ in range(most):
                nxt = []
                for f, p in front:
                    for y, v in link[f]:
                        k = (y, p ^ v)
                        if k not in seen:
                            seen.add(k)
                            nxt.append(k)
                front = nxt
            for e in es:
                y = g.faces[e][1]
                on |= ((y, 1) in seen) << e
                off |= ((y, 0) in seen) << e
        if on & off:
            raise Bad
        return on, off

    def by_region(self):
        """つながり: 輪の内側どうし、外側どうしは、線をまたがずにつながっている。1回だけ塗り足す

        線と×をたどって外とのちがいが分かる面だけを使う（白の斜めは使わない）。同じ側の面から行き着けない面は反対側。
        そこを通らないと同じ側どうしがつながらない面は、同じ側。
        """
        g = self.b.g
        find = self.sides(False)
        root, base = find(g.nfaces - 1)
        side = [None] * g.nfaces  # 0 外 1 内 None 未定
        for f in range(g.nfaces):
            r, p = find(f)
            if r == root:
                side[f] = p ^ base
        link = [[] for _ in range(g.nfaces)]
        for e in bits(g.all & ~self.on):
            x, y = g.faces[e]
            if x != y:
                link[x].append(y)
                link[y].append(x)
        new: dict = {}
        for col in (0, 1):
            known = [f for f in range(g.nfaces) if side[f] == col]
            if not known:
                continue
            num, low, below = [0] * g.nfaces, [0] * g.nfaces, [0] * g.nfaces
            top = known[0]
            num[top] = low[top] = cnt = 1
            below[top] = 1
            todo = [(top, -1, iter(link[top]))]
            while todo:
                x, via, it = todo[-1]
                for y in it:
                    if side[y] == 1 - col or y == via:
                        continue
                    if num[y]:
                        low[x] = min(low[x], num[y])
                        continue
                    cnt += 1
                    num[y] = low[y] = cnt
                    below[y] = side[y] == col
                    todo.append((y, x, iter(link[y])))
                    break
                else:
                    todo.pop()
                    if todo:
                        p = todo[-1][0]
                        low[p] = min(low[p], low[x])
                        below[p] += below[x]
                        if low[x] >= num[p] and below[x] and side[p] is None:
                            if new.get(p, col) != col:
                                raise Bad
                            new[p] = col
            for f in range(g.nfaces):
                if not num[f]:
                    if side[f] == col:
                        raise Bad
                    if side[f] is None:
                        if new.get(f, 1 - col) != 1 - col:
                            raise Bad
                        new[f] = 1 - col
        if not new:
            return 0, 0
        root_side: dict = {root: base}  # 根の面の側
        for f, col in new.items():
            r, p = find(f)
            if root_side.get(r, col ^ p) != col ^ p:
                raise Bad
            root_side[r] = col ^ p
        on = off = 0
        for e in bits(g.all & ~(self.on | self.off)):
            (x, p), (y, q) = find(g.faces[e][0]), find(g.faces[e][1])
            if x in root_side and y in root_side:
                if root_side[x] ^ p ^ root_side[y] ^ q:
                    on |= 1 << e
                else:
                    off |= 1 << e
        return on, off

    def by_pocket(self):
        """囲み: 入って出てこられない所は通らない。両側に丸か線があり、出口が2本しか無ければ両方通る"""
        b, g = self.b, self.b.g
        open_ = g.all & ~self.off
        need = [bool(b.type[i]) or bool(self.on & g.inc[i]) for i in range(g.N)]
        # 同じマスを2度通らずに行き来できるまとまり（2重連結成分）
        num, low, cnt = [0] * g.N, [0] * g.N, 0
        blocks, stack = [], []
        for root in range(g.N):
            if num[root] or not open_ & g.inc[root]:
                continue
            cnt += 1
            num[root] = low[root] = cnt
            todo = [(root, -1, iter([(e, j) for e, j in zip(g.edge[root], g.nb[root]) if e >= 0 and open_ >> e & 1]))]
            while todo:
                x, via, it = todo[-1]
                for e, j in it:
                    if e == via:
                        continue
                    if not num[j]:
                        stack.append(e)
                        cnt += 1
                        num[j] = low[j] = cnt
                        todo.append((j, e, iter([(e2, k) for e2, k in zip(g.edge[j], g.nb[j]) if e2 >= 0 and open_ >> e2 & 1])))
                        break
                    if num[j] < num[x]:
                        stack.append(e)
                        low[x] = min(low[x], num[j])
                else:
                    todo.pop()
                    if todo:
                        p = todo[-1][0]
                        low[p] = min(low[p], low[x])
                        if low[x] >= num[p]:
                            block = 0
                            while True:
                                e = stack.pop()
                                block |= 1 << e
                                if e == via:
                                    break
                            blocks.append(block)
        must = {i for i in range(g.N) if need[i]}
        good = [k for k in blocks if all(k & g.inc[i] for i in must) and not self.on & ~k]
        if not good:
            raise Bad
        keep = 0
        for k in good:
            keep |= k
        off = open_ & ~keep
        if off & self.on:
            raise Bad
        # 出口が2本だけの所
        up = list(range(g.nfaces))

        def find(x):
            while up[x] != x:
                up[x] = up[up[x]]
                x = up[x]
            return x

        for e in bits(self.off):
            up[find(g.faces[e][0])] = find(g.faces[e][1])
        between: dict = {}
        for e in bits(open_):
            x, y = find(g.faces[e][0]), find(g.faces[e][1])
            between.setdefault((min(x, y), max(x, y)), []).append(e)
        on = 0
        for es in between.values():
            for a in range(len(es)):
                for c in range(a + 1, len(es)):
                    if self.on >> es[a] & 1 and self.on >> es[c] & 1:
                        continue
                    cut = open_ & ~(1 << es[a]) & ~(1 << es[c])
                    seen, todo = {g.ends[es[a]][0]}, [g.ends[es[a]][0]]
                    while todo:
                        x = todo.pop()
                        for e, j in zip(g.edge[x], g.nb[x]):
                            if e >= 0 and cut >> e & 1 and j not in seen:
                                seen.add(j)
                                todo.append(j)
                    inside = sum(1 for i in must if i in seen)
                    if 0 < inside < len(must):
                        on |= 1 << es[a] | 1 << es[c]
        if on & off:
            raise Bad
        return on & ~self.on, off

    # ---- 先読み

    def suppose(self, e, val, n, loop=True):
        """辺 e を線（×）と仮に決め、基本の読みを同時に n 回まで進める。行き詰まった回を返す（行き詰まらなければ 0）"""
        b, g = self.b, self.b.g
        cell, near, ends, look, adj, inc = b.cell, b.near, g.ends, g.look, g.adj, g.inc
        on, off, E = self.on, self.off, None
        new_on, new_off = (1 << e, 0) if val else (0, 1 << e)
        for r in range(n + 1):
            # 決まった辺を入れる
            pend = 0
            on |= new_on
            off |= new_off
            if new_on:
                if E is None:
                    E = self.E[:]
                x = new_on
                while x:
                    lowbit = x & -x
                    x ^= lowbit
                    i, j = ends[lowbit.bit_length() - 1]
                    if (on & inc[i]).bit_count() > 2 or (on & inc[j]).bit_count() > 2:
                        return max(r, 1)
                    p, q = E[i], E[j]
                    if p == j:
                        if not loop:
                            return 0
                        return 0 if completes(b, on & ~lowbit, i, j) else max(r, 1)
                    E[p], E[q] = q, p
                    if loop:
                        k = adj.get((p, q))
                        if k is not None and not (on | off) >> k & 1:
                            pend |= 1 << k
            if r == n:
                return 0
            dirty = set()
            x = new_on | new_off
            while x:
                lowbit = x & -x
                x ^= lowbit
                dirty.update(near[lowbit.bit_length() - 1])
            a = f = 0
            for i in dirty:
                c = cell[i]
                m = c[0]
                key = (on & m) | ((off & m) << g.SH)
                v = c[2].get(key, 0)
                if v == 0:
                    v = look(c, on, off)
                if v is None:
                    return r + 1
                a |= v[0]
                f |= v[1]
            for k in bits(pend & ~on):
                i, j = ends[k]
                if E[i] == j and not completes(b, on, i, j):
                    f |= 1 << k
            new_on, new_off = a & ~on, f & ~off
            if new_on & new_off or new_on & off or new_off & on:
                return r + 1
            if not new_on | new_off:
                return 0
        return 0

    def by_look(self, n, loop=True):
        """先読み: 仮に決めて n 回以内に行き詰まる辺。(線, ×, 回の最小)。最も浅い回で言えることだけを返す"""
        g = self.b.g
        best, on, off = n + 1, 0, 0
        for e in bits(g.all & ~(self.on | self.off)):
            for val in (1, 0):
                r = self.suppose(e, val, min(best, n), loop)
                if r:
                    if r < best:
                        best, on, off = r, 0, 0
                    if val:
                        off |= 1 << e
                    else:
                        on |= 1 << e
        if on & off:
            raise Bad
        return on, off, best


TIERS = {"R": State.by_loop, "M": State.by_pair, "N": State.by_pair_chain, "C": State.by_pocket, "K": State.by_side, "P": State.by_region,
         "D": State.by_white, "d": State.by_short_white}


def close(b, use, depth=0, s=None, log=None, loop=True):
    """use の読みと depth 手先までの先読みで進め切る。戻り値は (状態, 解けたか)。行き詰まれば Bad

    同じ手筋の範囲なら、どの順に使っても同じ所で止まる（どの読みも、決まった辺が増えて言えることが減らない）。
    loop=False は、頭の中で仮に進めるときだけ、輪が早く閉じることを見ない。
    """
    s = s or State(b)
    try:
        while True:
            s.basic()
            if s.on | s.off == b.g.all:
                return s, True
            for t in use:
                on, off = TIERS[t](s)
                if on | off:
                    if log is not None:
                        log.append((t, 0, (on | off).bit_count()))
                    s.put(on, off)
                    break
            else:
                if not depth:
                    return s, False
                on, off, d = s.by_look(depth, loop)
                if not on | off:
                    return s, False
                if log is not None:
                    log.append(("G", d, (on | off).bit_count()))
                s.put(on, off)
    except Solved as done:
        s.last = None if done.last is None else (s.on, s.off, done.last)
        s.on = done.on
        s.off = b.g.all & ~done.on
        return s, True


def proves(b, use, depth=0, loop=True):
    """use の読みだけで、答えが1つと言い切れるか。輪を閉じて終わったときは、閉じない場合に行き詰まることも要る"""
    try:
        s, ok = close(b, use, depth, loop=loop)
        if not ok or s.last is None:
            return ok
        on, off, e = s.last
        t = State(b)
        t.put(on, off | 1 << e)
        close(b, use, depth, t, loop=loop)
        return False
    except Bad:
        return True
    except Solved:
        return False


# ---------------------------------------------------------------- 答えの数（読むモデルと別の計算）


def count_loops(rows, cap=2):
    """左上のマスから順に、線の切り口のつながりを持って輪を数える。cap 個で止める。読みは使わない

    切り口は 1 + 4*(閉じ括弧か) + 印。印: 0 まっすぐ来た、1 曲がって来た、
    2 白をまっすぐ通って来て次で曲がる、3 黒を曲がって来て次はまっすぐ。
    """
    W, H = len(rows[0]), len(rows)
    cells = "".join(rows)
    last = max((i for i, ch in enumerate(cells) if ch != "."), default=-1)
    total = 0
    states = {(0,) * (W + 1): 1}  # 列0〜W-1 の縦の切り口と、最後に横の切り口
    for i, ch in enumerate(cells):
        r, c = divmod(i, W)
        nxt: dict = {}

        def add(s, n):
            nxt[s] = nxt.get(s, 0) + n

        right_ok, down_ok = c < W - 1, r < H - 1
        for s, n in states.items():
            l, u = s[W], s[c]
            if not l and not u:
                if ch == ".":
                    add(s, n)
                if ch != "W" and right_ok and down_ok:
                    f = 3 if ch == "B" else 1
                    add(s[:c] + (1 + f,) + s[c + 1:W] + (5 + f,), n)
            elif not l or not u:
                p = (l or u) - 1
                side, g = p >> 2, p & 3
                if ch != "W" and g != 3 and (ch != "B" or g in (0, 2)):  # 曲がる
                    v = 1 + 4 * side + (3 if ch == "B" else 1)
                    if l and down_ok:
                        add(s[:c] + (v,) + s[c + 1:W] + (0,), n)
                    if u and right_ok:
                        add(s[:c] + (0,) + s[c + 1:W] + (v,), n)
                if ch != "B" and g != 2:  # まっすぐ
                    v = 1 + 4 * side + (2 if ch == "W" and g == 0 else 0)
                    if l and right_ok:
                        add(s[:W] + (v,), n)
                    if u and down_ok:
                        add(s[:c] + (v,) + s[c + 1:], n)
            else:
                p, q = l - 1, u - 1
                if ch == "W" or p & 3 == 3 or q & 3 == 3 or (ch == "B" and not (p & 1 == 0 and q & 1 == 0)):
                    continue
                t = list(s)
                t[W] = t[c] = 0
                a, z = p >> 2, q >> 2
                if a == 0 and z == 1:
                    if not any(t) and i >= last:
                        total += n
                        if total >= cap:
                            return total
                    continue
                if a == z:
                    # 切り口の並びは 列0..c-1、横、列c.. の順
                    k, deep = (c + 1, 1) if a == 0 else (c - 1, 1)
                    step = 1 if a == 0 else -1
                    while True:
                        if t[k]:
                            deep += 1 if (t[k] - 1) >> 2 == a else -1
                            if deep == 0:
                                t[k] += -4 if a == 0 else 4
                                break
                        k += step
                add(tuple(t), n)
        states = nxt
    return total


# ---------------------------------------------------------------- 輪と盤を作る


def ring_ok(inside, W, H, f):
    """面 f の内外を入れ替えても、輪が1つのままで、マスを2度通らないか。inside は面の集まり（横 W、縦 H）"""
    r, c = divmod(f, W)
    ring = [0 <= r + a < H and 0 <= c + b < W and (r + a) * W + c + b in inside
            for a, b in ((-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1))]
    turns = sum(ring[k] != ring[k - 1] for k in range(8))
    return turns == 2 and any(ring[::2]) and not all(ring[::2])


def loop_of(inside, g):
    return sum(1 << e for e in g.edges if (g.faces[e][0] in inside) != (g.faces[e][1] in inside))


def grow(rng, g, share):
    """内側の面を、輪が1つのまま share まで増やす"""
    W, H = g.W - 1, g.H - 1
    inside = {rng.randrange(W * H)}
    goal = round(share * W * H)
    for _ in range(40 * W * H):
        if len(inside) >= goal:
            break
        f = rng.randrange(W * H)
        if f not in inside and ring_ok(inside, W, H, f):
            inside.add(f)
    return inside


def pearls_of(g, loop):
    """輪に置ける丸を全部置く"""
    out = []
    for i in range(g.N):
        ds = [d for d in range(4) if g.edge[i][d] >= 0 and loop >> g.edge[i][d] & 1]
        if not ds:
            out.append(".")
            continue
        straight = [loop >> g.edge[g.nb[i][d]][d] & 1 if g.edge[g.nb[i][d]][d] >= 0 else 0 for d in ds]
        if ds[1] - ds[0] == 2:
            out.append("." if all(straight) else "W")
        else:
            out.append("B" if all(straight) else ".")
    return out


def rows_of(cells, W):
    return ["".join(cells[k:k + W]) for k in range(0, len(cells), W)]


def reshape(rng, g, inside, use, depth, steps):
    """答えが1つに決まらない所の輪を組み替える。全部の丸を置いて読み、決まらない辺が減る（か同じ）向きへ動かす"""
    W, H = g.W - 1, g.H - 1

    def left_of(inside):
        cells = pearls_of(g, loop_of(inside, g))
        s, ok = close(Board(rows_of(cells, g.W)), use, depth)
        return 0 if ok and s.last is None else g.all & ~(s.on | s.off) if not ok else 1 << s.last[2]

    left = left_of(inside)
    for n in range(steps):
        if not left:
            return inside, n
        es = list(bits(left))
        new = set(inside)
        for _ in range(rng.choice((1, 1, 2, 3))):
            f = rng.choice(g.faces[rng.choice(es)])
            if f == W * H or rng.random() < 0.3:
                f = rng.randrange(W * H)
            if ring_ok(new, W, H, f):
                new ^= {f}
        if new == inside or not new:
            continue
        got = left_of(new)
        if got.bit_count() <= left.bit_count():
            inside, left = new, got
    return None, steps


def thin(rng, cells, W, crit, stop=0, floor=2):
    """crit の読みで解けるあいだ、丸を1つずつ無作為の順に外す。白も黒も floor 個は残す"""
    cells = list(cells)
    order = [i for i, ch in enumerate(cells) if ch != "."]
    rng.shuffle(order)
    left = len(order)
    for i in order:
        if left <= stop:
            break
        ch = cells[i]
        if cells.count(ch) <= floor:
            continue
        cells[i] = "."
        if proves(Board(rows_of(cells, W)), *crit):
            left -= 1
        else:
            cells[i] = ch
    return cells


# ---------------------------------------------------------------- 特徴

FULL = "RMNCKDP"  # 盤の上で知っている読み: 輪・丸の組み合わせ・連なり・囲み・内と外・白の斜め・つながり
ALONE = "RCKDP"  # 丸の組み合わせと連なりだけを知らない
HEAD = "RNCK"  # 頭の中で同時に当てる読み（N は M を含む）。白の斜めとつながりを仮の盤で尽くすことは求めない


def rich_round(s, use):
    """use の読みを全部同時に1回だけ当てる。(線, ×)"""
    b, g = s.b, s.b.g
    on = off = 0
    for i in s.dirty:
        v = g.look(b.cell[i], s.on, s.off)
        if v is None:
            raise Bad
        on |= v[0]
        off |= v[1]
    s.dirty = set()
    for t in use:
        o, f = TIERS[t](s)
        on |= o
        off |= f
    return on & ~s.on, off & ~s.off


def rich_suppose(s, e, val, n, use):
    """仮に決めた後にも use の読みを使う人の先読み。行き詰まった回を返す（行き詰まらなければ 0）"""
    t = s.copy()
    r = 1
    try:
        t.put(*((1 << e, 0) if val else (0, 1 << e)))
        for r in range(1, n + 1):
            on, off = rich_round(t, use)
            if not on | off:
                return 0
            t.put(on, off)
    except Bad:
        return r
    except Solved:
        return 0
    return 0


def rich_depth(b, know, inner, limit=6):
    """know の読みを知り、頭の中でも inner の読みを使う人に要る先読みの (深さ, 段の数の最小)。解けなければ (99, 99)

    段は、limit 手先までに言えることを全部同時に入れて数える。
    """
    s, ok = close(b, know)
    t = s.copy()
    depth = 0
    while not ok:
        for n in range(1, limit + 1):
            on = off = 0
            for e in bits(b.g.all & ~(s.on | s.off)):
                if rich_suppose(s, e, 1, n, inner):
                    off |= 1 << e
                elif rich_suppose(s, e, 0, n, inner):
                    on |= 1 << e
            if on | off:
                break
        else:
            return 99, 99
        depth = max(depth, n)
        try:
            s.put(on, off)
        except Solved:
            break
        s, ok = close(b, know, 0, s)
    s, ok, count = t, not depth, 0
    while not ok:
        on = off = 0
        for e in bits(b.g.all & ~(s.on | s.off)):
            if rich_suppose(s, e, 1, depth, inner):
                off |= 1 << e
            elif rich_suppose(s, e, 0, depth, inner):
                on |= 1 << e
        if not on | off:
            return 99, 99
        count += 1
        try:
            s.put(on, off)
        except Solved:
            break
        s, ok = close(b, know, 0, s)
    return depth, count


def depth_of(b, use, limit=MAX_DEPTH, loop=True):
    """use の読みを知る人が、解き切るのに要る先読みの深さの最小。解けなければ 99"""
    s, ok = close(b, use)
    n = 0
    while not ok:
        n += 1
        if n > limit:
            return 99
        s.dirty = set()
        s, ok = close(b, use, n, s, loop=loop)
    return n


def head_load(s, e, val, n):
    """仮に決めてから行き詰まるまでに、頭の中で決まる辺の数"""
    t = s.copy()
    k = 1
    try:
        t.put(*((1 << e, 0) if val else (0, 1 << e)))
        for _ in range(n):
            on = off = 0
            for i in t.dirty:
                v = t.b.g.look(t.b.cell[i], t.on, t.off)
                if v is None:
                    return k
                on |= v[0]
                off |= v[1]
            t.dirty = set()
            for x, y in t.chains():
                a = t.b.g.adj.get((x, y))
                if a is not None and not (t.on | t.off) >> a & 1:
                    off |= 1 << a
            k += ((on & ~t.on) | (off & ~t.off)).bit_count()
            t.put(on, off)
    except (Bad, Solved):
        pass
    return k


def stages(b, use, depth):
    """先読みの段: 言えることを全部同時に入れても、少なくとも何回は先読みをし直すか（読みの順に依らない）

    段ごとに、(行き詰まりの浅さ, 効く仮置きの数, 未定の辺, 頭の中で決まる辺の最小) を返す。解けなければ None
    """
    s, ok = close(b, use)
    out = []
    while not ok:
        un = b.g.all & ~(s.on | s.off)
        on = off = hits = 0
        best, load = 99, 999
        for e in bits(un):
            for val in (1, 0):
                r = s.suppose(e, val, depth)
                if r:
                    hits += 1
                    if val:
                        off |= 1 << e
                    else:
                        on |= 1 << e
                    if r <= best:
                        load = min(load if r == best else 999, head_load(s, e, val, r))
                        best = r
        if not on | off:
            return None
        out.append([best, hits, un.bit_count(), load])
        try:
            s.put(on, off)
        except Solved:
            break
        s, ok = close(b, use, 0, s)
    return out


def lucky(b, sol, use):
    """当てて終わる割合: use の読みで止まった所で、答えの線を1本だけ当てると、残りが先読みなしで最後まで決まる線の割合"""
    s, ok = close(b, use)
    if ok:
        return 1.0
    un = list(bits(sol & ~s.on))
    hit = 0
    for e in un:
        t = s.copy()
        try:
            t.put(1 << e, 0)
            hit += close(b, use, 0, t)[1]
        except Solved:
            hit += 1
    return round(hit / len(un), 3)


SETS = ("", "R", "M", "RM", ALONE, FULL)


def set_known(extra):
    """盤の上で知っている読みのうち、内と外の仲間を差し替える（knowledge で比べるときだけ使う）"""
    global FULL, ALONE, SETS
    FULL, ALONE = "RMNC" + extra, "RC" + extra
    SETS = ("", "R", "M", "RM", ALONE, FULL)


def analyze(rows, sol=None, rich=False):
    """読むモデルで特徴を測る。sol は答えの線（無ければ読みで求める）"""
    b = Board(rows)
    g = b.g
    f = {"W": g.W, "H": g.H, "pearls": len(b.pearls), "black": b.type.count("B")}
    f["dx"] = depth_of(b, FULL)
    if sol is None:
        if f["dx"] == 99:
            return {**f, "status": "unsupported"}
        sol = close(b, FULL, MAX_DEPTH)[0].on
    L = f["length"] = sol.bit_count()
    f["status"] = "analyzed"
    f["cover"] = round(L / g.N, 3)
    f["density"] = round(len(b.pearls) / L, 3)
    s = State(b)
    on = off = hit = 0
    for i in b.pearls:
        o, x, _ = g.look(b.cell[i], 0, 0)
        on |= o
        off |= x
        hit += bool(o)
    f["first"] = round((on & sol).bit_count() / L, 3)  # 丸を1つずつ見ただけで決まる線
    f["entry"] = round(hit / max(1, len(b.pearls)), 3)  # 見ただけで線が決まる丸の割合
    for use in SETS:
        s, ok = close(b, use)
        f["r_" + (use or "B")] = 0.0 if ok else round((sol & ~s.on).bit_count() / L, 3)
    f["d0"] = depth_of(b, "R")
    f["d"] = depth_of(b, "RM")
    f["dl"] = depth_of(b, FULL, loop=False) if f["dx"] else 0  # 輪が早く閉じることを、頭の中では見ない
    f["dq"] = depth_of(b, "RM", loop=False)  # 囲みと内外を知らず、頭の中では輪が閉じることも見ない人
    st = stages(b, FULL, 4) if f["dx"] <= 4 else None
    f["stages"] = st
    f["T"] = len(st) if st is not None else 99
    f["load"] = max((x[3] for x in st), default=0) if st is not None else 0
    f["narrow"] = round(min((x[1] / x[2] for x in st), default=1), 3) if st is not None else 0
    f["luck"] = lucky(b, sol, FULL)
    log = []
    s, _ = close(b, FULL, min(f["dx"], MAX_DEPTH), log=log)
    f["rounds"] = s.rounds
    f["log"] = [[t, d] for t, d, _ in log]
    if rich:
        f["dm"], f["Tm"] = rich_depth(b, FULL, "RM") if f["dx"] else (0, 0)
        f["dr"], f["Tr"] = rich_depth(b, FULL, HEAD) if f["dx"] else (0, 0)
    return f


# ---------------------------------------------------------------- 素朴な解き方


def naive_draw(rng, b, sol, limit):
    """読まずに置く: 赤くならない線を無作為に置く。置いた数を返す（解けなければ 0）"""
    g = b.g
    s = State(b)
    n = 0
    while n < limit:
        ends = [i for i in range(g.N) if (s.on & g.inc[i]).bit_count() == 1] or b.pearls
        can = []
        for i in ends:
            for e in g.edge[i]:
                if e < 0 or s.on >> e & 1:
                    continue
                t = s.copy()
                t.dirty = set()
                try:
                    t.put(1 << e, 0)
                except Bad:
                    continue
                except Solved:
                    return n + 1
                if all(g.look(b.cell[k], t.on, 0) for k in b.near[e]):
                    can.append(t)
        if not can:
            return 0
        s = rng.choice(can)
        n += 1
    return 0


def naive_guess(rng, b, use, cap=60):
    """use の読みと当てずっぽう: 止まったら線の端か丸のそばの1本を引いてみて、行き詰まったら戻して×にする

    戻り値は (解けたか, 引いてみた数, 戻した数)。行き詰まりは見落とさない。
    """
    g = b.g
    tries = backs = 0
    saved = []
    s = State(b)
    while True:
        try:
            s, ok = close(b, use, 0, s)
            if ok:
                return True, tries, backs
        except Bad:
            backs += 1
            if backs >= cap or not saved:
                return False, tries, backs
            s, e = saved.pop()
            try:
                s.put(0, 1 << e)
            except Bad:
                s.dirty = set(range(g.N))
            continue
        un = g.all & ~(s.on | s.off)
        near = [e for i in range(g.N) if (s.on & g.inc[i]).bit_count() == 1 or (b.type[i] and not s.on & g.inc[i])
                for e in bits(un & g.inc[i])]
        e = rng.choice(near or list(bits(un)))
        tries += 1
        saved.append((s.copy(), e))
        try:
            s.put(1 << e, 0)
        except Bad:
            s, e = saved.pop()
            backs += 1
            s.put(0, 1 << e)
        except Solved:
            return True, tries, backs


# ---------------------------------------------------------------- 候補

CRITS = {  # 丸を外すときに使ってよい読み: (知っている読み, 先読みの深さ, 頭の中で輪が閉じることを見るか)
    "B": ("", 0), "R": ("R", 0), "M": ("M", 0), "RM": ("RM", 0), "RMC": ("RMC", 0), "X": (FULL, 0),
    "P1": ("RM", 1, False), "P2": ("RM", 2, False), "RM1": ("RM", 1), "RM2": ("RM", 2), "X2": (FULL, 2), "RM3": ("RM", 3), "RM4": ("RM", 4), "X4": (FULL, 4), "X9": (FULL, 9),
}


def spread_ok(rows_sol, g):
    """輪がどの端からも1列以内まで来る"""
    cells = [i for i in range(g.N) if rows_sol & g.inc[i]]
    rs, cs = [i // g.W for i in cells], [i % g.W for i in cells]
    return min(rs) <= 1 and min(cs) <= 1 and max(rs) >= g.H - 2 and max(cs) >= g.W - 2


class ProductRandom(random.Random):
    """製品の乱数列（`frontend/src/games/problem-seed.ts` の createProblemSeededRandom）。port だけが使う"""

    def seed(self, text=None, version=2):
        h = 0x811C9DC5
        for ch in str(text):
            h = (h ^ ord(ch)) * 0x01000193 & 0xFFFFFFFF
        self.state = h

    def random(self):
        self.state = self.state + 0x6D2B79F5 & 0xFFFFFFFF
        v = self.state
        v = (v ^ v >> 15) * (v | 1) & 0xFFFFFFFF
        v ^= v + (v ^ v >> 7) * (v | 61) & 0xFFFFFFFF
        return (v ^ v >> 14) / 0x1_0000_0000

    def _randbelow(self, n):
        return int(self.random() * n)


def generate(seed, W, H, share, crit, density=0.0, floor=2, base="RM", rng=None):
    """候補を1つ作る。why が 'ok' のときだけ rows と sol を持つ"""
    rng = rng or random.Random(seed)
    g = Geo(W, H)
    out = {"seed": seed, "W": W, "H": H, "share": share, "crit": crit, "density": density}
    use, depth = CRITS[base]
    inside, n = reshape(rng, g, grow(rng, g, share), use, depth, 1500)
    if inside is None:
        return {**out, "why": "unsettled"}
    sol = loop_of(inside, g)
    if not spread_ok(sol, g):
        return {**out, "why": "narrow-loop"}
    cells = pearls_of(g, sol)
    if cells.count("B") < floor or cells.count("W") < floor:
        return {**out, "why": "one-colour"}
    if not proves(Board(rows_of(cells, W)), *CRITS[crit]):
        return {**out, "why": "criterion"}
    cells = thin(rng, cells, W, CRITS[crit], round(density * sol.bit_count()), floor)
    return {**out, "why": "ok", "steps": n, "rows": rows_of(cells, W), "sol": f"{sol:x}"}


def quick(rows, level):
    """そのレベルに当たりえない候補を、重い計測の前に落とす"""
    b = Board(rows)
    if level <= 3:
        return close(b, "R" if level == 1 else "RM")[1] and (level == 1 or not close(b, "R")[1])
    s, ok = close(b, FULL)
    if ok or close(b, ALONE)[0].on.bit_count() == s.on.bit_count():
        return False
    if level == 4:
        s = close(b, "RM", 2, loop=False)
        return s[1] and lucky(b, s[0].on, FULL) <= LUCK[4] and not close(b, FULL, 1)[1]
    sol = close(b, "RM", 4)[0].on
    if close(b, "RM", 2)[1] or lucky(b, sol, FULL) > LUCK[5]:
        return False
    return rich_depth(b, FULL, HEAD)[0] >= 2


STREAMS = {1: (("B", 0.36), ("B", 0.42), ("R", 0.36)), 2: (("RM", 0.0), ("M", 0.0), ("RM", 0.35)),
           3: (("RM", 0.0), ("RM", 0.33)), 4: (("P2", 0.0), ("P2", 0.32)), 5: (("RM4", 0.0),)}
SHARES = (0.45, 0.52, 0.6)
SIZES = {1: ((6, 6), (6, 8)), 2: ((6, 8), (7, 8)), 3: ((7, 8), (8, 8)), 4: ((8, 8), (8, 9)), 5: ((8, 9), (8, 10))}


def candidate(level, i, sizes):
    """レベルの流れの i 番目の生成条件。広さ・外し方・内側の割合を順に回す"""
    W, H = sizes[i % len(sizes)]
    i2 = i // len(sizes)
    crit, dens = STREAMS[level][i2 % len(STREAMS[level])]
    share = SHARES[i2 // len(STREAMS[level]) % len(SHARES)]
    return (10_000_000 * level + i, W, H, share, crit, dens)


def _pool_one(a):
    level, i, sizes, plan, known = a
    set_known(known)
    t = time.process_time()
    c = generate(*candidate(level, i, sizes))
    c.update(want=level, i=i)
    if c["why"] == "ok":
        if not quick(c["rows"], level):
            c["why"] = "quick"
        else:
            c["f"] = analyze(c["rows"], int(c["sol"], 16), rich=True)
            c["level"] = plan_level(plan, c["f"])
            if c["level"] != level:
                c["why"] = "other-level"
    c["t"] = round(time.process_time() - t, 3)
    if c["why"] != "ok":
        for k in ("rows", "sol", "f"):
            c.pop(k, None)
    return c


def parse_sizes(text):
    """'1:6x6,6x7;2:6x8' をレベルごとの広さに直す"""
    return {int(k): [tuple(map(int, z.split("x"))) for z in v.split(",")] for k, v in (p.split(":") for p in text.split(";"))}


def cmd_pool(a):
    """レベルごとの流れから、n 問ずつ（番号の若い順に）採る"""
    start = time.time()
    if os.path.exists(a.out):
        os.remove(a.out)
    with multiprocessing.Pool(a.procs) as pool, open(a.out, "a") as fp:
        for level, sizes in parse_sizes(a.sizes).items():
            got = seen = 0
            cpu = 0.0
            why: dict = {}
            t0 = time.time()
            for c in pool.imap(_pool_one, ((level, i, sizes, a.plan, a.known) for i in range(a.start, a.start + a.tries)), 4):
                seen += 1
                cpu += c["t"]
                why[c["why"]] = why.get(c["why"], 0) + 1
                fp.write(json.dumps(c, ensure_ascii=False) + "\n")
                got += c["why"] == "ok"
                if got >= a.n or time.time() - t0 > a.deadline / len(parse_sizes(a.sizes)):
                    break
            pool.terminate()
            pool.join()
            pool = multiprocessing.Pool(a.procs)
            print(f"L{level}: {got}問 / {seen}候補 CPU {cpu:.0f}秒 {why}", flush=True)
        pool.terminate()


def _survey_one(a):
    t = time.process_time()
    c = generate(*a[:7], base=a[7])
    c["base"] = a[7]
    c["gen_t"] = round(time.process_time() - t, 3)
    if c["why"] == "ok":
        t = time.process_time()
        c["f"] = analyze(c["rows"], int(c["sol"], 16), rich=a[8])
        c["an_t"] = round(time.process_time() - t, 3)
    return c


def run_pool(fn, jobs, procs, deadline, out):
    """並列に回し、終わった順ではなく仕事の順に書く"""
    start = time.time()
    n = 0
    with multiprocessing.Pool(procs) as pool, open(out, "a") as fp:
        for c in pool.imap(fn, jobs, 2):
            fp.write(json.dumps(c, ensure_ascii=False) + "\n")
            fp.flush()
            n += 1
            if time.time() - start > deadline:
                pool.terminate()
                break
    print(f"{n}/{len(jobs)} 件 {time.time() - start:.0f}秒", file=sys.stderr)


SURVEY_SIZES = ((6, 6), (6, 7), (7, 7), (6, 8), (7, 8), (8, 8), (7, 9), (8, 9), (9, 9), (8, 10), (9, 11), (10, 12))


def cmd_survey(a):
    sizes = SURVEY_SIZES if not a.sizes else [tuple(map(int, s.split("x"))) for s in a.sizes.split(",")]
    crits = a.crits.split(",")
    jobs = []
    k = 0
    for rep in range(a.reps):
        for W, H in sizes:
            for crit in crits:
                for share in (0.45, 0.6):
                    dens = (0.0, 0.4)[rep % 2] if crit in ("B", "R", "M", "RM") else 0.0
                    jobs.append((a.seed + k, W, H, share, crit, dens, 2, a.base, a.rich))
                    k += 1
    done = sum(1 for _ in open(a.out)) if os.path.exists(a.out) else 0
    run_pool(_survey_one, jobs[done:], a.procs, a.deadline, a.out)


# ---------------------------------------------------------------- つまみの案

PART = 0.2
ENTRY = {1: (0.3, 0.65), 2: (0.0, 0.45), 3: (0.0, 0.4), 4: (0.0, 0.4), 5: (0.0, 0.36)}
LUCK = {4: 0.5, 5: 0.15}
ONE_LOOP = 0.25
MAX_STAGES = 5
UPPER_PAIR = 0.1


def plan_level(plan, f, part=PART):
    """案ごとの分類。盤の広さは見ない。どのレベルにも当たらなければ None"""
    if f["status"] != "analyzed":
        return None
    r = lambda k: f["r_" + k]
    one = r("R") == 0 and r("B") <= ONE_LOOP  # 丸1つの読みで解ける
    pair = r("RM") == 0 and r("R") >= part  # 丸の組み合わせが要る
    loop = r("RM") == 0 and r("M") >= part  # 離れた線の輪を早く閉じないことが要る
    look = r(FULL) >= part  # 囲みと内外を知っていても先読みが要る
    if plan == "A":  # 立ち止まる回数だけ
        n = len(f["log"])
        return None if f["d"] > 4 else 1 if n <= 1 else 2 if n <= 4 else 3 if n <= 7 else 4 if n <= 11 else 5
    if plan == "B":  # ループパズルと同じ階段: 輪、そのあとは先読みの深さだけ（丸の組み合わせを数えない）
        if r("R") == 0:
            return 1 if r("B") <= 0.05 else 2 if r("B") >= part else None
        return {1: 3, 2: 3, 3: 4, 4: 5}.get(f["d0"])
    if plan == "E":  # 読みの種類を分けず、先読みの深さだけ
        return f["d0"] + 1 if f["d0"] <= 4 else None
    if plan == "I":  # 案G に、上のレベルでも丸の組み合わせが要ること、見ただけで決まる線の割合、当てて終わる割合の上限を足す
        n = plan_level("G", f, part)
        if n is None or not ENTRY[n][0] <= f["first"] <= ENTRY[n][1] or f["luck"] > LUCK.get(n, 1):
            return None
        if n >= 2 and round(r(ALONE) - r(FULL), 3) < (part if n <= 3 else UPPER_PAIR):
            return None
        if n in (2, 3) and f["d0"] > 2:
            return None
        return None if n == 5 and f["T"] > MAX_STAGES else n
    if one:
        return 1
    if plan == "H":  # 輪を先、丸の組み合わせを後
        if r("R") == 0:
            return 2 if r("B") >= part else None
        if pair:
            return 3
    elif pair:
        return 3 if loop else 2
    if plan == "D":  # 囲みと内外を要ることにする
        return 4 if r(FULL) == 0 and r("RM") >= part else 5 if look and f["dx"] <= 4 else None
    if not look:
        return None
    if plan == "F":  # 上を、先読みの段の数で分ける
        return None if f["dx"] > 4 else 4 if f["T"] == 1 else 5
    if plan == "G":
        # 4 は、輪が閉じることを頭の中で見なくても、2手先で足りる。5 は、知っている読みを頭の中で全部使っても2手先が2段要る
        if f["dx"] == 2 and f["dq"] == 2:
            return 4
        return 5 if 3 <= f["d"] <= 4 and f["dr"] >= 2 and f["Tr"] >= 2 else None
    return 4 if f["d"] <= 2 else 5 if 3 <= f["dx"] <= 4 else None  # 案C・H


# ---------------------------------------------------------------- 集計


def pct(v, nd=2):
    """10/50/90 パーセンタイル"""
    if not v:
        return "-"
    v = sorted(v)
    return "/".join(f"{round(v[min(len(v) - 1, int(len(v) * p))], nd):g}" for p in (0.1, 0.5, 0.9))


def rho(a, b):
    """順位相関"""
    def rank(v):
        idx = sorted(range(len(v)), key=lambda i: v[i])
        out = [0.0] * len(v)
        i = 0
        while i < len(idx):
            j = i
            while j + 1 < len(idx) and v[idx[j + 1]] == v[idx[i]]:
                j += 1
            for k in range(i, j + 1):
                out[idx[k]] = (i + j) / 2
            i = j + 1
        return out

    if len(a) < 3:
        return None
    a, b = rank(a), rank(b)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    d = (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** 0.5
    return round(sum((x - ma) * (y - mb) for x, y in zip(a, b)) / d, 2) if d else None


def load(paths):
    return [c for p in paths.split(",") for c in map(json.loads, open(p))]


def _naive_one(a):
    c, tries, draw = a
    b = Board(c["rows"])
    sol = int(c["sol"], 16)
    out = {}
    for name, use in (("one", ""), ("pair", "RM"), ("all", FULL)):
        out[name] = [naive_guess(random.Random(c["seed"] * 10 + t), b, use) for t in range(tries)]
    if draw:
        out["draw"] = [naive_draw(random.Random(c["seed"] * 10 + t), b, sol, 5 * c["f"]["length"]) for t in range(tries)]
    return out


def with_naive(rows, a, draw=True):
    with multiprocessing.Pool(a.procs) as pool:
        return pool.map(_naive_one, [(c, a.runs, draw) for c in rows], 4)


FIELDS = ("d0", "d", "dx", "dm", "dr", "T", "Tr", "load", "narrow", "first", "luck", "density", "length")


def show(name, rows, naive):
    fs = [c["f"] for c in rows]
    n = [len(f["log"]) for f in fs]
    g = [sum(t == "G" for t, _ in f["log"]) for f in fs]
    line = [f"{k} {pct([f[k] for f in fs])}" for k in FIELDS]
    line += [f"手詰まり {pct(n)}", f"先読み {pct(g)}", f"黒の割合 {pct([f['black'] / f['pearls'] for f in fs])}"]
    for k in ("one", "pair", "all"):
        v = [x for c in naive for x in c[k]]
        line.append(f"当てずっぽう[{k}] 解けた {sum(x[0] for x in v) / len(v):.2f} 戻し {pct([x[2] for x in v])}")
    if naive and "draw" in naive[0]:
        v = [x for c in naive for x in c["draw"]]
        line.append(f"読まずに引く 解けた {sum(x > 0 for x in v) / len(v):.3f}")
    print(f"{name} n={len(rows)} | " + " | ".join(line))


def cmd_stats(a):
    """レベルごと・広さごとの分布と、素朴な解き方"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    naive = with_naive(rows, a)
    for L in range(1, 6):
        at = [i for i, c in enumerate(rows) if c["level"] == L]
        if not at:
            continue
        show(f"L{L}", [rows[i] for i in at], [naive[i] for i in at])
        for z in sorted({(rows[i]["W"], rows[i]["H"]) for i in at}, key=lambda z: z[0] * z[1]):
            sub = [i for i in at if (rows[i]["W"], rows[i]["H"]) == z]
            show(f"  {z[0]}x{z[1]}", [rows[i] for i in sub], [naive[i] for i in sub])
        fs = [rows[i]["f"] for i in at]
        backs = [sum(x[2] for x in naive[i]["pair"]) for i in at]
        n = [len(f["log"]) for f in fs]
        g = [sum(t == "G" for t, _ in f["log"]) for f in fs]
        print("  線の長さとの順位相関:", {k: rho(v, [f["length"] for f in fs]) for k, v in
              (("深さ", [f["dx"] for f in fs]), ("段", [f["T"] for f in fs]), ("先読み", g), ("手詰まり", n), ("当てて終わる割合", [f["luck"] for f in fs]), ("戻し", backs))})
        print("  特徴どうし:", {f"{x}-{y}": rho([f[x] for f in fs], [f[y] for f in fs])
              for x, y in (("first", "luck"), ("first", "T"), ("T", "luck"), ("dx", "T"), ("density", "first"))},
              "戻しとの順位相関", {k: rho([f[k] for f in fs], backs) for k in ("luck", "T", "first", "narrow", "length")})
        used = lambda t: sum(any(x == t for x, _ in f["log"]) for f in fs) / len(fs)
        deep = lambda d: sum(any(x == "G" and y == d for x, y in f["log"]) for f in fs) / len(fs)
        print("  読みの出方:", {"輪": round(used("R"), 2), "組み合わせ": round(used("M"), 2), "連なり": round(used("N"), 2), "囲み": round(used("C"), 2), "内外": round(used("K"), 2), "白の斜め": round(used("D"), 2), "つながり": round(used("P"), 2),
              **{f"{d}手先": round(deep(d), 2) for d in (1, 2, 3, 4)}, "頭の中で輪が要る": round(sum(f["dl"] > f["dx"] for f in fs) / len(fs), 2)})
    size = [c["W"] * c["H"] for c in rows]
    print("マスの数とレベルの順位相関", rho(size, [c["level"] for c in rows]))
    seen: dict = {}
    for c in rows:
        seen.setdefault(canonical(c["rows"]), []).append(c["seed"])
    print("回転・反転でそろえた重複", sum(len(v) - 1 for v in seen.values()))


def cmd_compare(a):
    """つまみの案ごとの表"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    for plan in a.plans.split(","):
        print("案", plan)
        for L in range(1, 6):
            r = [c for c in rows if plan_level(plan, c["f"]) == L]
            if r:
                pick = r[:: max(1, len(r) // 60)][:60]
                show(f"  L{L} 全{len(r)}", pick, with_naive(pick, a, False))


def turned(rows, k):
    """盤を回転・反転した8通りの k 番目"""
    for _ in range(k % 4):
        rows = ["".join(r[c] for r in rows[::-1]) for c in range(len(rows[0]))]
    return [r[::-1] for r in rows] if k >= 4 else list(rows)


def canonical(rows):
    return min("/".join(turned(rows, k)) for k in range(8))


def _verify_one(c):
    f = analyze(c["rows"], int(c["sol"], 16), rich=True)
    return count_loops(c["rows"]), f == c["f"]


def cmd_verify(a):
    """答えが1つかを、読みを使わない数え上げで確かめる。特徴も測り直して比べる"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    with multiprocessing.Pool(a.procs) as pool:
        got = pool.map(_verify_one, rows, 4)
    print(len(rows), "問。答えが1つ", sum(n == 1 for n, _ in got), "、特徴が同じ", sum(ok for _, ok in got))


def cmd_check(a):
    """小さい盤の輪を全部数え上げ、答えの数・読みの結論・解と突き合わせる"""
    rng = random.Random(1)
    for W, H in ((4, 4), (5, 4), (5, 5)):
        g = Geo(W, H)
        loops = set()

        def walk(s, at, seen, on):
            for e, j in zip(g.edge[at], g.nb[at]):
                if e < 0:
                    continue
                if j == s and len(seen) > 2:
                    loops.add(on | 1 << e)
                elif j > s and j not in seen:
                    walk(s, j, seen | {j}, on | 1 << e)

        for s in range(g.N):
            walk(s, s, {s}, 0)
        full = [(on, pearls_of(g, on)) for on in sorted(loops)]
        wrong = unique = solved = 0
        for t in range(1500):
            share = rng.choice((0.2, 0.4, 0.6, 1))
            cells = [ch if rng.random() < share else "." for ch in rng.choice(full)[1]]
            if t % 5 == 0:
                cells[rng.randrange(g.N)] = rng.choice("WB")
            if set(cells) == {"."}:
                continue
            answers = [on for on, f in full if all(c in (".", x) for c, x in zip(cells, f))]
            rows = rows_of(cells, W)
            wrong += count_loops(rows, 10**9) != len(answers)
            unique += len(answers) == 1
            b = Board(rows)
            for use, depth in (("", 0), ("R", 0), ("RM", 0), ("N", 0), (FULL, 0), (FULL, 3), (FULL, MAX_DEPTH)):
                try:
                    s, ok = close(b, use, depth)
                    if answers and not ok:
                        wrong += any(on & s.off or s.on & ~on for on in answers)
                    elif len(answers) == 1:
                        wrong += s.on != answers[0]
                        solved += depth == MAX_DEPTH
                except Bad:
                    wrong += bool(answers)
                wrong += proves(b, use, depth) and len(answers) != 1 and bool(answers)
        print(f"{W}x{H}: 輪 {len(loops)}（別の計算で {count_loops(['.' * W] * H, 10**9)}）。答えが1つの盤 {unique}、読みで解けた {solved}、食い違い {wrong}")


# ---- 数え方の変種

def set_option(**kw):
    OPTIONS.update({"pair": "near", "loop": "full", "one": "full"}, **kw)
    Geo.cache.clear()


def strict_depth(b, use):
    for d in range(MAX_DEPTH + 1):
        if proves(b, use, d):
            return d
    return 99


def _variant_one(a):
    c, plan, names = a
    rows, f = c["rows"], c["f"]
    sol = int(c["sol"], 16)
    base = plan_level(plan, f)
    out = {}
    for name in names:
        if name == "turn":
            got = {plan_level(plan, analyze(turned(rows, k), None, True)) for k in (1, 2, 4)}
            out[name] = base if got == {base} else sorted(map(str, got))
        elif name == "strict":  # 輪を閉じて終わりにせず、閉じない場合の行き詰まりまで確かめる
            b = Board(rows)
            out[name] = plan_level(plan, {**f, "d": strict_depth(b, "RM"), "dx": strict_depth(b, FULL)})
        elif name in ("part15", "part25"):
            out[name] = plan_level(plan, f, int(name[4:]) / 100)
        elif name == "expert":  # 囲みと内外を知っている人から見て、丸の組み合わせが要るか
            out[name] = plan_level(plan, {**f, "r_R": f["r_" + ALONE]}) if base in (2, 3) else base
        elif name == "novice":  # 囲みと内外を知らない人から見て、先読みの深さ
            out[name] = plan_level(plan, {**f, "dx": f["d"], "r_" + FULL: f["r_RM"], "r_" + ALONE: f["r_R"]}) if base >= 4 else base
        else:
            set_option(**{"adjacent": {"pair": "adjacent"}, "edge": {"loop": "edge"}, "shape": {"one": "shape"}}[name])
            out[name] = plan_level(plan, analyze(rows, sol, True))
            set_option()
    return base, out


def cmd_variants(a):
    """意味を変えない数え方の違いで、レベルが変わる問題の数"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    names = a.names.split(",")
    for plan in a.plans.split(","):
        pick = []
        for L in range(1, 6):
            r = [c for c in rows if plan_level(plan, c["f"]) == L]
            pick += r[:: max(1, len(r) // a.n)][: a.n]
        with multiprocessing.Pool(a.procs) as pool:
            got = pool.map(_variant_one, [(c, plan, names) for c in pick], 2)
        for name in names:
            moves: dict = {}
            for base, out in got:
                if out[name] != base:
                    key = f"{base}→{out[name]}"
                    moves[key] = moves.get(key, 0) + 1
            print(f"案{plan} {name}: {sum(moves.values())}/{len(got)}", dict(sorted(moves.items())), flush=True)


def _knowledge_one(a):
    c, extra, head = a
    set_known(extra)
    f = analyze(c["rows"], int(c["sol"], 16), rich=c["level"] >= 4)
    if head and f["dx"]:
        f["dr"], f["Tr"] = rich_depth(Board(c["rows"]), FULL, HEAD + "".join(t for t in extra if t != "K"))
    return c["level"], plan_level("I", f), f["dx"], f["dr"] if c["level"] >= 4 else 0


def cmd_knowledge(a):
    """盤の上で知っている読みを差し替えると、束の問題がどれだけ同じレベルに残るか。末尾の + は、頭の中でも使う"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    for name in a.names.split(","):
        with multiprocessing.Pool(a.procs) as pool:
            got = pool.map(_knowledge_one, [(c, name.rstrip("+"), name.endswith("+")) for c in rows], 4)
        for level in range(2, 6):
            v = [x for x in got if x[0] == level]
            if v:
                print(f"{name} L{level}: 残る {sum(x[1] == level for x in v)}/{len(v)}、先読みが要らない {sum(x[2] == 0 for x in v) if level >= 4 else '-'}", flush=True)


def cmd_reps(a):
    """代表・境界・異常な問題"""
    rows = [c for c in load(a.inp) if c["why"] == "ok"]
    naive = with_naive(rows, a, False)
    for c, n in zip(rows, naive):
        c["back"] = sum(x[2] for x in n["pair"]) / len(n["pair"])

    def tell(tag, c):
        f = c["f"]
        print(f"{tag} L{c['level']} {c['W']}x{c['H']} seed {c['seed']} 番号 {c['i']}", {k: f[k] for k in FIELDS}, "stages", f["stages"], "log", "".join(t if t != "G" else str(d) for t, d in f["log"]), "back", round(c["back"], 1))
        print("   ", " / ".join(c["rows"]))
        print("     sol", c["sol"])

    def middle(rs):
        keys = ("first", "luck", "T", "length", "density")
        rank = {k: sorted(c["f"][k] for c in rs) for k in keys}
        return min(rs, key=lambda c: sum(abs(rank[k].index(c["f"][k]) / len(rs) - 0.5) for k in keys) + abs(sorted(x["back"] for x in rs).index(c["back"]) / len(rs) - 0.5))

    for L in range(1, 6):
        r = [c for c in rows if c["level"] == L]
        if not r:
            continue
        tell("代表", middle(r))
        for z in sorted({(c["W"], c["H"]) for c in r}, key=lambda z: z[0] * z[1]):
            tell("  広さの代表", middle([c for c in r if (c["W"], c["H"]) == z]))
        weight = lambda c: (c["back"], len(c["f"]["log"]), -c["f"]["first"])
        tell("最も弱い", min(r, key=weight))
        tell("最も重い", max(r, key=weight))


def cmd_expected(a):
    """移植の期待値。レベルごとに、番号の若い順の候補（採否を問わない）と、採った問題"""
    cases = []
    for level, sizes in SIZES.items():
        for i in range(a.n):
            c = generate(*candidate(level, i, sizes))
            if c["why"] == "ok":
                c["f"] = analyze(c["rows"], int(c["sol"], 16), rich=True)
                c["level"] = plan_level("I", c["f"])
                c["count"] = count_loops(c["rows"])
            cases.append(c)
    if a.inp:
        rows = [c for c in load(a.inp) if c["why"] == "ok"]
        for level in range(1, 6):
            for c in [c for c in rows if c["level"] == level][: a.n]:
                cases.append({k: c[k] for k in ("seed", "W", "H", "share", "crit", "density", "why", "steps", "rows", "sol", "f", "level")}
                             | {"count": count_loops(c["rows"])})
    head = {
        "generator": "pearl_loop_difficulty.py generate / analyze / plan_level", "plan": "I",
        "sizes": SIZES, "streams": STREAMS, "shares": SHARES, "crits": CRITS, "part": PART, "one_loop": ONE_LOOP, "entry": ENTRY,
        "luck": LUCK, "max_stages": MAX_STAGES, "upper_pair": UPPER_PAIR,
        "edge_order": "横 r*W+c（右のマスとの間）、縦 W*H+r*W+c（下のマスとの間）。sol は辺の番号を桁とする16進",
        "log": "[読み（R 輪・M 組み合わせ・N 連なり・C 囲み・K 内外・D 白の斜め・P つながり・G 先読み）, 先読みの深さ]",
        "stages": "[浅さ, 効く仮置き, 未定の辺, 頭の中で決まる辺の最小]",
    }
    text = json.dumps(head, ensure_ascii=False)[:-1] + ', "cases": [\n' + ",\n".join(json.dumps(c, ensure_ascii=False) for c in cases) + "\n]}\n"
    with open(a.out, "w") as fp:
        fp.write(text)


def cmd_port(a):
    """移植した生成の期待値。expected と同じ番号の候補を、製品の乱数列で作る"""
    with open(a.inp) as fp:
        seeds = list(dict.fromkeys(c["seed"] for c in json.load(fp)["cases"]))
    cases = []
    for seed in seeds:
        level, i = divmod(seed, 10_000_000)
        c = generate(*candidate(level, i, SIZES[level]), rng=ProductRandom(f"pearl-loop:{seed}"))
        cases.append({k: c[k] for k in ("seed", "share", "crit", "density", "why", "steps", "rows", "sol") if k in c})
    with open(a.out, "w") as fp:
        json.dump({"about": "導入調査の調査コード pearl_loop_difficulty.py の port が書き出した、生成の移植の期待値。製品と同じ乱数列で作った候補。why は候補が落ちた理由（ok は盤になった候補）、steps は輪を組み替えた回数、sol は辺の番号（横 r*W+c、縦 W*H+r*W+c）を桁とする16進。", "cases": cases}, fp, ensure_ascii=False, indent=2)


def main():
    p = argparse.ArgumentParser()
    q = p.add_subparsers(dest="cmd", required=True)
    s = q.add_parser("survey")
    s.add_argument("--out", required=True)
    s.add_argument("--reps", type=int, default=6)
    s.add_argument("--seed", type=int, default=1_000_000)
    s.add_argument("--sizes", default="")
    s.add_argument("--crits", default="B,R,M,RM,RMC,X,P2,RM2,X2,RM4,X4,X9")
    s.add_argument("--base", default="RM")
    s.add_argument("--rich", action="store_true")
    s.set_defaults(fn=cmd_survey)
    s = q.add_parser("pool")
    s.add_argument("--out", required=True)
    s.add_argument("--n", type=int, default=120)
    s.add_argument("--tries", type=int, default=100_000)
    s.add_argument("--start", type=int, default=0)
    s.add_argument("--known", default="KDP", help="盤の上で知っている読みのうち、内と外の仲間（比べる束を作るときは K）")
    s.add_argument("--plan", default="I")
    s.add_argument("--sizes", default=";".join(f"{k}:" + ",".join(f"{w}x{h}" for w, h in v) for k, v in SIZES.items()))
    s.set_defaults(fn=cmd_pool)
    for name, fn in (("check", cmd_check), ("stats", cmd_stats), ("compare", cmd_compare), ("verify", cmd_verify), ("variants", cmd_variants), ("knowledge", cmd_knowledge), ("reps", cmd_reps), ("expected", cmd_expected), ("port", cmd_port)):
        s = q.add_parser(name)
        s.add_argument("--inp", default="", help="pool か survey の出力。カンマで並べられる")
        s.add_argument("--runs", type=int, default=3, help="素朴な解き方を1問に当てる回数")
        s.add_argument("--n", type=int, default=30)
        s.add_argument("--plans", default="I")
        s.add_argument("--names", default="turn,strict,expert,novice,adjacent,edge,shape,part15,part25")
        s.add_argument("--out", default="")
        s.set_defaults(fn=fn)
    for s in q.choices.values():
        s.add_argument("--procs", type=int, default=4)
        s.add_argument("--deadline", type=float, default=560)
    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
