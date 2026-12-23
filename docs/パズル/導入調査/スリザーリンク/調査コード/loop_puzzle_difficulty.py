#!/usr/bin/env python3
"""スリザーリンク（アプリの表示名はループパズル、ゲーム ID loop-puzzle）の難易度の観点の調査コード。

標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。

盤面は数字の行（'.' は数字なし、'0'〜'3'）で表す。辺は線・×（引かない）・未定のどれか。
辺の番号は、横の辺を上の段から左→右、続けて縦の辺を上の段から左→右。

ほかの観点からは次を import して使う（採った案は plan='C'・ladder='step'。どちらも既定値）:
  candidate(level, i)                       レベルの流れの i 番目の生成条件（generate の引数の組）
  generate(seed, W, H, dens, crit, target)  候補を1つ作る（'why' が 'ok' なら 'rows' と 'sol'）
  analyze(rows)                             読むモデルで特徴を測る
  classify(features)                        1〜5、または範囲外の理由・分析の状態の文字列

調査の数値の再現（<F> はこのファイル。jsonl は一時の場所に置く。2プロセス）:
  python3 <F> survey --out s.jsonl --reps 6 --deadline 860        # 案を比べる候補 2,772（途中から再開できる）
  python3 <F> pool --out p.jsonl --n 120 --deadline 580           # 採った案の生成の流れで各レベル120問（再開はできない）
  python3 <F> compare --inp s.jsonl                               # 案の表
  python3 <F> compare --inp p.jsonl --plans C --by-size           # 採った案の分布
  python3 <F> extra --inp s.jsonl ／ --inp p.jsonl                # 相関・手筋の出方・天井
  python3 <F> naive --inp p.jsonl --n 30                          # 素朴な解き方
  python3 <F> naive --inp p.jsonl --n 120 --tries 2 --by-size     # レベル5を広さごとに
  python3 <F> variants --inp p.jsonl --n 40                       # 数え方の変種
  python3 <F> variants --inp s.jsonl --plans A,B,F,G --n 25 --variants one,corner1,expert
  python3 <F> verify --inp p.jsonl --n 120                        # 答えが1つかを別の数え上げで確かめる
  python3 <F> full --n 60                                         # 数字の多さと点の読み
  python3 <F> reps --inp p.jsonl --n 120                          # 代表・境界・異常な問題
  python3 <F> expected --inp p.jsonl --n 4 --out <F のディレクトリ>/loop_puzzle_difficulty.expected.json
"""
from __future__ import annotations

import argparse
import json
import multiprocessing
import os
import random
import sys
import time

MAX_DEPTH = 12  # 先読みで基本の読みを進める回の上限（人の能力ではなく、調べる範囲の上限）


class Bad(Exception):
    """行き詰まり（数字か点か輪が成り立たない）"""


class Solved(Exception):
    """1つの輪が閉じ、数字が全部合った"""

    def __init__(self, L, alt=None, rounds=0):
        self.L = L
        self.rounds = rounds  # 完成した回（基本の読みの中で完成したとき）
        self.alt = alt  # つなぐと完成する辺を×にした状態。ここに解が無ければ答えは1つ


class Geo:
    """盤面の広さだけで決まる形"""

    cache: dict = {}

    def __new__(cls, W, H):
        g = cls.cache.get((W, H))
        if g is None:
            g = super().__new__(cls)
            g.build(W, H)
            cls.cache[(W, H)] = g
        return g

    def build(self, W, H):
        self.W, self.H, self.NC = W, H, W * H
        self.EP = []
        P = lambda r, c: r * (W + 1) + c
        hid, vid = {}, {}
        for r in range(H + 1):
            for c in range(W):
                hid[r, c] = len(self.EP)
                self.EP.append((P(r, c), P(r, c + 1)))
        for r in range(H):
            for c in range(W + 1):
                vid[r, c] = len(self.EP)
                self.EP.append((P(r, c), P(r + 1, c)))
        self.NE = len(self.EP)
        self.full = (1 << self.NE) - 1
        # マスの辺: 上・右・下・左
        self.CE = [(hid[r, c], vid[r, c + 1], hid[r + 1, c], vid[r, c]) for r in range(H) for c in range(W)]
        self.CM = [sum(1 << e for e in es) for es in self.CE]
        np = (W + 1) * (H + 1)
        self.PM = [0] * np
        for e, (a, b) in enumerate(self.EP):
            self.PM[a] |= 1 << e
            self.PM[b] |= 1 << e
        self.M = self.CM + self.PM
        self.adj = [[] for _ in range(self.NE)]
        for k, m in enumerate(self.M):
            for e in bits(m):
                self.adj[e].append(k)
        # 辺の両側のマス（盤の外は NC）
        self.side = []
        for e in range(self.NE):
            cs = [k for k in self.adj[e] if k < self.NC]
            self.side.append((cs[0], cs[1] if len(cs) == 2 else self.NC))
        # マスの角: 左上(上,左)・右上(上,右)・右下(下,右)・左下(下,左)。角の外側の2辺と、斜め隣のマスとその角
        self.corner = []
        for r in range(H):
            for c in range(W):
                k = r * W + c
                rec = []
                for i, (dr, dc) in enumerate(((0, 0), (0, 1), (1, 1), (1, 0))):
                    p = P(r + dr, c + dc)
                    rr, cc = r + (1 if dr else -1), c + (1 if dc else -1)
                    dk = rr * W + cc if 0 <= rr < H and 0 <= cc < W else -1
                    rec.append((self.PM[p] & ~self.CM[k], dk, (i + 2) % 4))
                self.corner.append(rec)


def bits(m):
    while m:
        b = m & -m
        yield b.bit_length() - 1
        m ^= b


def parse(rows):
    return Geo(len(rows[0]), len(rows)), [-1 if ch == '.' else int(ch) for r in rows for ch in r]


def to_rows(g, cl):
    return [''.join('.' if cl[r * g.W + c] < 0 else str(cl[r * g.W + c]) for c in range(g.W)) for r in range(g.H)]


def trace(g, L, e):
    """辺 e を通る輪があれば輪の辺の集合、無ければ 0。枝のある輪は、どの盤面の線とも等しくならない値を返す。
    枝のある輪を次の回の点の行き詰まりまで待つと、決まった辺が多いほど気づくのが遅れ、深さが読む順に依る"""
    a, cur = g.EP[e]
    prev = loop = 1 << e
    while True:
        nx = L & g.PM[cur] & ~prev
        if nx & (nx - 1):
            return branched_loop(g, L, e)
        if nx == 0:
            return 0
        loop |= nx
        x, y = g.EP[nx.bit_length() - 1]
        cur = y if x == cur else x
        if cur == a:
            return loop if (L & g.PM[a]).bit_count() == 2 else -1
        prev = nx


def branched_loop(g, L, e):
    """辺 e の一方の端から、ほかの線だけを通って、もう一方の端へ着けば -1、着かなければ 0"""
    a, b = g.EP[e]
    left, todo = L & ~(1 << e), [b]
    while todo:
        p = todo.pop()
        if p == a:
            return -1
        for x in bits(left & g.PM[p]):
            left &= ~(1 << x)
            u, v = g.EP[x]
            todo.append(v if u == p else u)
    return 0


def satisfied(g, cl, L):
    for k in range(g.NC):
        if cl[k] >= 0 and (L & g.CM[k]).bit_count() != cl[k]:
            return False
    return True


def basic(g, cl, L, X, dirty, limit=10 ** 9):
    """基本の読み（数字と点）を回ごとに盤面全体へ同時に当てる。戻り値 (L, X, 回数)。
    行き詰まりは Bad（.args[0] が回）、完成は Solved。"""
    M, NC, adj = g.M, g.NC, g.adj
    rounds = 0
    while dirty and rounds < limit:
        rounds += 1
        nl = nx = 0
        for k in dirty:
            m = M[k]
            on = (L & m).bit_count()
            u = m & ~(L | X)
            if k < NC:
                n = cl[k]
                if n < 0:
                    continue
                if on > n:
                    raise Bad(rounds, (L | X).bit_count())
                if u:
                    if on == n:
                        nx |= u
                    else:
                        t = on + u.bit_count()
                        if t == n:
                            nl |= u
                        elif t < n:
                            raise Bad(rounds, (L | X).bit_count())
                elif on != n:
                    raise Bad(rounds, (L | X).bit_count())
            elif on > 2:
                raise Bad(rounds, (L | X).bit_count())
            elif u:
                if on == 2:
                    nx |= u
                elif u & (u - 1) == 0:
                    if on:
                        nl |= u
                    else:
                        nx |= u
            elif on == 1:
                raise Bad(rounds, (L | X).bit_count())
        if nl & nx:
            raise Bad(rounds, (L | X).bit_count())
        L |= nl
        X |= nx
        for e in bits(nl):
            lp = trace(g, L, e)
            if lp:
                if lp == L and satisfied(g, cl, L):
                    raise Solved(L, None, rounds)
                raise Bad(rounds, (L | X).bit_count())
        dirty = set()
        for e in bits(nl | nx):
            dirty.update(adj[e])
    return L, X, rounds


# --- 定石（数字の角の読み）。角の2辺の線の本数 a（0〜2）を、角の外側の2辺と、斜め隣の数字から絞る ---

_CONF = [(0, 0, 0, 0)] * 16
for _s in range(16):
    _b = [(_s >> i) & 1 for i in range(4)]  # 上右下左
    _CONF[_s] = (_b[0] + _b[3], _b[0] + _b[1], _b[2] + _b[1], _b[2] + _b[3])
_memo: dict = {}


def local(n, on, off, doms):
    """数字 n、線 on・× off（4bit）、角ごとの許す本数の集合 → (必ず線, 必ず×, 角ごとの許す本数)"""
    key = (n, on, off, doms)
    r = _memo.get(key)
    if r is None:
        al, orr, nd, hit = 15, 0, [0, 0, 0, 0], False
        for s in range(16):
            if s.bit_count() != n or s & off or on & ~s:
                continue
            a = _CONF[s]
            if all(doms[i] >> a[i] & 1 for i in range(4)):
                hit = True
                al &= s
                orr |= s
                for i in range(4):
                    nd[i] |= 1 << a[i]
        r = (al & ~on, 15 & ~orr & ~off, tuple(nd)) if hit else None
        _memo[key] = r if r is not None else False
    return r or None


_OUT = {}
for _o in range(3):
    for _u in range(3):
        d = 0
        for a in range(3):
            if any((a + _o + x) in (0, 2) for x in range(_u + 1)):
                d |= 1 << a
        _OUT[_o, _u] = d
# 角の内側の本数 → 外側の本数（点を通る線は 0 か 2）
_FLIP = [0] * 8
for _d in range(8):
    _FLIP[_d] = (5 if _d & 1 else 0) | (2 if _d & 2 else 0) | (1 if _d & 4 else 0)


def corner_read(g, cl, L, X, hops):
    """数字の角の読み。hops=0 は数字1つ、1 は斜め隣の数字まで（隣り合う3も含む）、大きければ斜めの連なり全部"""
    doms = {}
    known = L | X
    for k in range(g.NC):
        if cl[k] < 0:
            continue
        doms[k] = tuple(_OUT[(L & o).bit_count(), (o & ~known).bit_count()] for o, _, _ in g.corner[k])
    nl = nx = 0
    if hops:  # 隣り合う3
        for k in range(g.NC):
            if cl[k] != 3:
                continue
            for d, dk, ok in ((1, k + 1, (k + 1) % g.W != 0), (2, k + g.W, k + g.W < g.NC)):
                if not ok or cl[dk] != 3:
                    continue
                both = g.CM[k] ^ g.CM[dk]
                if satisfied(g, cl, both):
                    continue
                e = g.CE[k][d]
                nl |= 1 << e | 1 << g.CE[k][(d + 2) % 4] | 1 << g.CE[dk][d]
                for p in g.EP[e]:
                    nx |= g.PM[p] & ~(g.CM[k] | g.CM[dk])
    for h in range(hops + 1):
        res, change = {}, False
        for k, dm in doms.items():
            es = g.CE[k]
            on = sum(1 << i for i in range(4) if L >> es[i] & 1)
            off = sum(1 << i for i in range(4) if X >> es[i] & 1)
            r = local(cl[k], on, off, dm)
            if r is None:
                raise Bad(0)
            res[k] = r[2]
            for i in range(4):
                if r[0] >> i & 1:
                    nl |= 1 << es[i]
                if r[1] >> i & 1:
                    nx |= 1 << es[i]
                o = g.corner[k][i][0] & ~known
                if o:
                    lo = (L & g.corner[k][i][0]).bit_count()
                    xs = {x for a in range(3) if r[2][i] >> a & 1 for x in range(o.bit_count() + 1) if a + lo + x in (0, 2)}
                    if xs == {0}:
                        nx |= o
                    elif xs == {o.bit_count()}:
                        nl |= o
        if h == hops:
            break
        for k in doms:
            nd = tuple(res[k][i] & (_FLIP[res[dk][j]] if dk >= 0 and cl[dk] >= 0 else 7)
                       for i, (_, dk, j) in enumerate(g.corner[k]))
            if nd != doms[k]:
                doms[k] = nd
                change = True
        if not change:
            break
    if hops:  # 端で隣り合う 1 と 3。間の辺の端の点から外へ向かう辺が×か盤の外なら、間が線でも×でも決まる
        for e, (a, b) in enumerate(g.side):
            if b == g.NC or {cl[a], cl[b]} != {1, 3}:
                continue
            one, three = (a, b) if cl[a] == 1 else (b, a)
            for p in g.EP[e]:
                if g.PM[p] & ~(g.CM[one] | g.CM[three] | X) == 0:
                    nl |= g.CM[three] & g.PM[p] & ~(1 << e)
                    nx |= g.CM[one] & ~g.PM[p]
    if nl & nx or nl & X or nx & L:
        raise Bad(0)
    return nl & ~L, nx & ~X


def cell_loop_read(g, cl, L, X):
    """1マスを囲むだけの輪を、線が引かれる前に見つける読み。マスの角で外へ向かう辺が全部×なら、角の2辺は両方線か両方×。
    ×の無いマスで、残りの未定の辺がそうしてひと続きなら、1本引くと輪が閉じるので全部×"""
    nx = 0
    for k in range(g.NC):
        u = g.CM[k] & ~(L | X)
        if g.CM[k] & X or u & (u - 1) == 0:
            continue
        es, un = g.CE[k], u.bit_count()
        link = sum(1 for (i, j), (o, _, _) in zip(((0, 3), (0, 1), (2, 1), (2, 3)), g.corner[k])
                   if u >> es[i] & 1 and u >> es[j] & 1 and o & ~X == 0)
        if link >= un - 1 and not (L & ~g.CM[k] == 0 and satisfied(g, cl, g.CM[k])):
            nx |= u
    return nx


def loop_read(g, cl, L, X, longest=10 ** 9):
    """輪を早く閉じない読み。1本の線の両端が隣り合う点なら、その間は×（つなぐと完成するなら線で完成）。
    longest=3 なら、1マスを囲むだけの小さな輪だけを見る。
    戻り値 (×, その線の長さの最大)"""
    nx, far, seen = 0, 0, 0
    un = g.full & ~(L | X)
    for e0 in bits(L):
        if seen >> e0 & 1:
            continue
        path, ends = 1 << e0, []
        for side in (0, 1):
            cur, prev = g.EP[e0][side], 1 << e0
            while True:
                n = L & g.PM[cur] & ~prev
                if not n:
                    ends.append(cur)
                    break
                path |= n
                x, y = g.EP[n.bit_length() - 1]
                cur = y if x == cur else x
                prev = n
        seen |= path
        c = g.PM[ends[0]] & g.PM[ends[1]] & un
        if c and path.bit_count() > 1:
            if path == L and satisfied(g, cl, L | c):
                raise Solved(L | c, (L, X | nx | c))
            if path.bit_count() <= longest:
                nx |= c
                far = max(far, path.bit_count())
    return nx, far


def color_read(g, cl, L, X, use_numbers=True, connect=False):
    """内と外の読み。線をまたぐと内外が入れ替わる。同じ側か反対側かが分かっているマスどうしの間の辺を決める。
    use_numbers なら、数字のマスの隣どうしの内外の関係も使う。
    connect なら、内側どうし・外側どうしが線をまたがずに必ずつながることから、組が内か外かも決める"""
    N = g.NC + 1
    par, sgn = list(range(N)), [0] * N

    def find(x):
        s = 0
        while par[x] != x:
            s ^= sgn[x]
            x = par[x]
        return x, s

    def union(a, b, d):
        ra, sa = find(a)
        rb, sb = find(b)
        if ra == rb:
            if sa ^ sb != d:
                raise Bad(0)
            return False
        if ra > rb:
            ra, rb = rb, ra
        par[rb], sgn[rb] = ra, sa ^ sb ^ d
        return True

    for e in bits(L | X):
        a, b = g.side[e]
        union(a, b, L >> e & 1)
    nl = nx = 0
    while True:
        ch = False
        if use_numbers:
            for k in range(g.NC):
                n = cl[k]
                if n < 1:
                    continue
                nb = []
                for e in g.CE[k]:
                    a, b = g.side[e]
                    nb.append(b if a == k else a)
                f = [find(x) for x in nb]
                for i in range(4):
                    for j in range(i + 1, 4):
                        if f[i][0] != f[j][0]:
                            continue
                        rest = [x for t, x in enumerate(nb) if t not in (i, j)]
                        if f[i][1] == f[j][1]:  # 同じ側: 2辺とも線か2辺とも×
                            if n == 1:
                                ch |= union(k, nb[i], 0)
                            elif n == 3:
                                ch |= union(k, nb[i], 1)
                            elif n == 2:
                                ch |= union(rest[0], rest[1], 0)
                                ch |= union(rest[0], nb[i], 1)
                        else:  # 反対側: ちょうど1本
                            if n == 1:
                                ch |= union(k, rest[0], 0)
                                ch |= union(k, rest[1], 0)
                            elif n == 3:
                                ch |= union(k, rest[0], 1)
                                ch |= union(k, rest[1], 1)
                            elif n == 2:
                                ch |= union(rest[0], rest[1], 1)
        if not ch:
            break
    if connect:
        at = [find(x) for x in range(N)]
        out = at[g.NC]
        near = [[] for _ in range(N)]
        for e in bits(g.full & ~L):
            a, b = g.side[e]
            near[a].append(b)
            near[b].append(a)

        def whole(col, c):
            """c の側と分かっているマスが、反対側を通らずに全部つながりうるか"""
            todo = {x for x in range(N) if col[x] == c}
            if len(todo) < 2:
                return True
            stack = [todo.pop()]
            seen = set(stack)
            while stack and todo:
                for y in near[stack.pop()]:
                    if y not in seen and col[y] != 1 - c:
                        seen.add(y)
                        todo.discard(y)
                        stack.append(y)
            return not todo

        fixed = []
        for r in {x for x, _ in at} - {out[0]}:
            can = []
            for v in (0, 1):
                col = [s ^ out[1] if x == out[0] else s ^ v if x == r else 2 for x, s in at]
                can.append(whole(col, 0) and whole(col, 1))
            if not any(can):
                raise Bad(0)
            if can[0] != can[1]:
                fixed.append((r, 0 if can[0] else 1))
        for r, v in fixed:
            union(g.NC, r, v)
    for e in bits(g.full & ~(L | X)):
        a, b = g.side[e]
        ra, sa = find(a)
        rb, sb = find(b)
        if ra == rb:
            if sa ^ sb:
                nl |= 1 << e
            else:
                nx |= 1 << e
    return nl, nx


def refute(g, cl, L, X, e, line, limit, rich=False):
    """辺 e を線（line）か×と仮に決めて基本の読みを進め、行き詰まるまでの回と、その間に決まった辺の数。
    行き詰まらなければ (0, 0)。rich: 仮に決めた後の読みに角の定石も使う変種"""
    b, base = 1 << e, (L | X).bit_count() + 1
    if line:
        L2, X2 = L | b, X
        lp = trace(g, L2, e)
        if lp:
            return (0, 0) if lp == L2 and satisfied(g, cl, L2) else (1, 0)
    else:
        L2, X2 = L, X | b
    try:
        if not rich:
            basic(g, cl, L2, X2, g.adj[e], limit)
        else:
            for r in range(1, limit + 1):
                try:
                    a, c, _ = basic(g, cl, L2, X2, range(len(g.M)), 1)
                    p, q = corner_read(g, cl, L2, X2, 1)
                except Bad:
                    return r, (L2 | X2).bit_count() - base
                if a & q or c & p:
                    return r, (L2 | X2).bit_count() - base
                if (a | p, c | q) == (L2, X2):
                    break
                L2, X2 = a | p, c | q
                for x in bits(p):
                    lp = trace(g, L2, x)
                    if lp and not (lp == L2 and satisfied(g, cl, L2)):
                        return r, (L2 | X2).bit_count() - base
                    if lp:
                        return 0, 0
    except Bad as x:
        return x.args[0], x.args[1] - base
    except Solved:
        pass
    return 0, 0


ORDER = ('S', 'P', 'R')  # 小さな輪・角の定石・輪。続けて先読み
EXPERT = ('S', 'P', 'R', 'D', 'K', 'C', 'N')  # 知っていると早い読みも足す: 斜めの連なり・内外・内外と数字・内外のつながり


def human(g, cl, tiers=ORDER, depth=MAX_DEPTH, sol=0, fast=False, one=None, mix=False, hops=1, check=False, rich=False):
    """読むモデル。基本の読みを使い切って止まるたびに、tiers の順で最初に効く読みを盤面全体に当て、
    どれも効かなければ先読み（最も浅い回で行き詰まる仮置きを全部）を当てる。
    fast: 解けるかだけを知りたいとき（先読みは見つけ次第当てる。閉包は同じ）。
    one: 乱数。先読みの結論を1つずつ当てる変種。mix: 深さを混ぜて全部当てる変種。
    check: 輪をつないで完成したとき、つながない側に別の解が無いかも確かめる（読みはどれも正しい推論なので、これで一意が言える）。
    戻り値 (解けたか, L, X, 手詰まりの記録, 基本の回数)"""
    stalls, L, X, rounds = [], 0, 0, 0
    dirty = range(len(g.M))
    try:
        while True:
            L, X, r = basic(g, cl, L, X, dirty)
            rounds += r
            un = g.full & ~(L | X)
            if not un:
                return False, L, X, stalls, rounds
            nl = nx = 0
            name, dep, far = None, 0, 0
            for t in tiers:
                if t == 'P':
                    nl, nx = corner_read(g, cl, L, X, hops)
                elif t == 'D':
                    nl, nx = corner_read(g, cl, L, X, 99)
                elif t == 'S':
                    nx, far = loop_read(g, cl, L, X, 3)
                    nx |= cell_loop_read(g, cl, L, X)
                elif t == 'R':
                    nx, far = loop_read(g, cl, L, X)  # つなぐと完成するなら Solved（輪の読みには数えない）
                elif t == 'K':
                    nl, nx = color_read(g, cl, L, X, False)
                elif t == 'C':
                    nl, nx = color_read(g, cl, L, X, True)
                elif t == 'N':
                    nl, nx = color_read(g, cl, L, X, True, True)
                if nl | nx:
                    name = t
                    break
            cand = 0
            if name is None and depth:
                best, hits = depth, []
                for e in bits(un):
                    done = False
                    for line in (True, False):
                        d, w = refute(g, cl, L, X, e, line, depth if (fast or mix) else best, rich)
                        if d:
                            if fast:
                                nl, nx = (0, 1 << e) if line else (1 << e, 0)
                                done = True
                                break
                            if not mix and d < best:
                                best, hits = d, []
                            if d <= best or mix:
                                hits.append((e, line, d, w))
                    if done:
                        break
                if hits:
                    cand = len(hits)
                    if one is not None:
                        hits = [one.choice(hits)]
                    dep, far = max(h[2] for h in hits), min(h[3] for h in hits)
                    for e, line, _, _ in hits:
                        if line:
                            nx |= 1 << e
                        else:
                            nl |= 1 << e
                if nl | nx:
                    name = 'G'
            if name is None:
                return False, L, X, stalls, rounds
            if not fast:
                stalls.append({'t': name, 'd': dep, 'far': far, 'n': (nl | nx).bit_count(), 'cand': cand,
                               'un': un.bit_count(), 'rest': (sol & ~L).bit_count()})
            L |= nl
            X |= nx
            if nl & nx or L & X:
                raise Bad(0)
            for e in bits(nl):
                lp = trace(g, L, e)
                if lp:
                    if lp == L and satisfied(g, cl, L):
                        raise Solved(L)
                    raise Bad(0)
            dirty = set()
            for e in bits(nl | nx):
                dirty.update(g.adj[e])
    except Solved as s:
        if check and s.alt and count(g, cl, *s.alt, lim=1):
            return False, L, X, stalls, rounds
        return True, s.L, X, stalls, rounds + s.rounds


class Cut(Exception):
    pass


def count(g, cl, L=0, X=0, dirty=None, lim=2, bud=None):
    """解の数（lim まで）。bud は局面の上限 [残り]。上限に達したら Cut"""
    if bud is not None:
        bud[0] -= 1
        if bud[0] < 0:
            raise Cut
    found = 0
    try:
        L, X, _ = basic(g, cl, L, X, range(len(g.M)) if dirty is None else dirty)
        try:
            nx, _ = loop_read(g, cl, L, X)
        except Solved as s:
            # つなぐと完成する解を1つ数え、つながない側も調べる
            c = s.L & ~L
            return min(lim, 1 + count(g, cl, L, X | c, g.adj[c.bit_length() - 1], lim - 1, bud)) if lim > 1 else 1
        if nx:
            d = set()
            for e in bits(nx):
                d.update(g.adj[e])
            return count(g, cl, L, X | nx, d, lim, bud)
    except Bad:
        return 0
    except Solved:
        # 決まっている線が1つの輪で完成した。ほかの線を足すと輪が2つになるので解はこの1つ
        return 1
    un = g.full & ~(L | X)
    if not un:
        return 0
    best, be = -1, 0
    for e in bits(un):
        a, b = g.EP[e]
        s = 3 * (((L & g.PM[a]) != 0) + ((L & g.PM[b]) != 0)) + sum(1 for k in g.adj[e] if k < g.NC and cl[k] >= 0)
        if s > best:
            best, be = s, e
    b = 1 << be
    for line in (True, False):
        if line:
            lp = trace(g, L | b, be)
            if lp:
                if lp == L | b and satisfied(g, cl, lp):
                    found += 1
                if found >= lim:
                    return found
                continue
            found += count(g, cl, L | b, X, g.adj[be], lim - found, bud)
        else:
            found += count(g, cl, L, X | b, g.adj[be], lim - found, bud)
        if found >= lim:
            break
    return found


# --- 生成 ---------------------------------------------------------------


def region(g, rng, dens):
    """内側のマスを、内も外も一続きのまま1マスずつ増やす。戻り値はマスの集合"""
    W, H = g.W, g.H
    ins = {(rng.randrange(H), rng.randrange(W))}
    target, fail = round(W * H * dens), 0
    while len(ins) < target and fail < 4000:
        r, c = rng.randrange(H), rng.randrange(W)
        if (r, c) in ins:
            fail += 1
            continue
        ring = [(r - 1, c - 1) in ins, (r - 1, c) in ins, (r - 1, c + 1) in ins, (r, c + 1) in ins,
                (r + 1, c + 1) in ins, (r + 1, c) in ins, (r + 1, c - 1) in ins, (r, c - 1) in ins]
        sides = ring[1] + ring[3] + ring[5] + ring[7]
        if sides == 0 or sum(ring[i] != ring[i - 1] for i in range(8)) != 2 or (sides >= 2 and rng.random() < .75):
            fail += 1
            continue
        ins.add((r, c))
    return ins


# 数字を外すときの確かめ方: 使ってよい読みと、先読みの深さの上限
CRITS = {
    'basic': (('S',), 0),
    'basic+loop': (('S', 'R'), 0),
    'corner': (('S', 'P'), 0),
    'loop': (ORDER, 0),
    'look1': (ORDER, 1),
    'look2': (ORDER, 2),
    'look3': (ORDER, 3),
    'look4': (ORDER, 4),
    'look6': (ORDER, 6),
    'color': (EXPERT, 0),
    'expert': (EXPERT, MAX_DEPTH),
}


def solvable(g, cl, crit):
    tiers, depth = CRITS[crit]
    ok, L, X, _, _ = human(g, cl, tiers, depth, fast=True, check=True)
    return L if ok else 0


def generate(seed, W, H, dens, crit, target):
    """候補を1つ作る。数字を全部付けた盤面が確かめ方を満たさなければ why='rejected'"""
    g, rng = Geo(W, H), random.Random(seed)
    ins = region(g, rng, dens)
    sol = 0
    for e in range(g.NE):
        a, b = g.side[e]
        ia = divmod(a, W) in ins
        ib = b < g.NC and divmod(b, W) in ins
        if ia != ib:
            sol |= 1 << e
    cl = [(sol & g.CM[k]).bit_count() for k in range(g.NC)]
    out = {'seed': seed, 'W': W, 'H': H, 'dens': dens, 'crit': crit, 'target': target}
    if max(cl) > 3 or solvable(g, cl, crit) != sol:
        return {**out, 'why': 'rejected'}
    left, floor = g.NC, max(1, int(-(-target * g.NC // 1)))
    order = list(range(g.NC))
    rng.shuffle(order)
    for k in order:
        if left <= floor:
            break
        n, cl[k] = cl[k], -1
        if solvable(g, cl, crit) == sol:
            left -= 1
        else:
            cl[k] = n
    return {**out, 'why': 'ok', 'rows': to_rows(g, cl), 'sol': format(sol, 'x')}


# --- 分析 ---------------------------------------------------------------


def closure_rest(g, cl, L, tiers, depth, **kw):
    """tiers と深さ depth までの読みだけで進めたとき、決まらずに残る線の数（0 なら解ける）。読みの順に依らない"""
    ok, L1, *_ = human(g, cl, tiers, depth, fast=True, **kw)
    return 0 if ok else (L & ~L1).bit_count()


def need_depth(g, cl, tiers, top=MAX_DEPTH, **kw):
    """tiers の読みに足して要る先読みの深さ（0 は先読み無しで解ける、99 は top まででは解けない）"""
    return next((d for d in range(top + 1) if human(g, cl, tiers, d, fast=True, **kw)[0]), 99)


def number_rest(g, cl, L):
    """点の読み（行き止まりと枝分かれを作らない）を使わず、数字の読みだけで進めたとき、決まらずに残る線の数"""
    A = X = 0
    while True:
        a, x = A, X
        for k in range(g.NC):
            if cl[k] >= 0:
                u = g.CM[k] & ~(A | X)
                on = (A & g.CM[k]).bit_count()
                if u and on == cl[k]:
                    X |= u
                elif u and on + u.bit_count() == cl[k]:
                    A |= u
        if (a, x) == (A, X):
            return (L & ~A).bit_count()


def solve_exact(g, cl, bud=200000):
    """(解の数 0〜2, 調べた局面の数)。上限に達したら (None, bud)"""
    b = [bud]
    try:
        return count(g, cl, bud=b), bud - b[0]
    except Cut:
        return None, bud


def analyze(rows, bud=200000, base=ORDER, hops=1, rich=False, **kw):
    """特徴。status は solved / unread（読むモデルで解けない。評価不能） / invalid（解が1つでない） / cut。
    base・hops・rich と kw（one・mix）は、数え方の変種を測るときだけ変える"""
    g, cl = parse(rows)
    f = {'W': g.W, 'H': g.H, 'cells': g.NC, 'clues': sum(n >= 0 for n in cl),
         'zeros': sum(n == 0 for n in cl), 'threes': sum(n == 3 for n in cl)}
    f['share'] = f['clues'] / g.NC
    # 読みはどれも正しい推論なので、読むモデルで解ければ答えは1つと言える。解けないときだけ数え上げる
    ok, sol, *_ = human(g, cl, EXPERT, fast=True, check=True)
    if not ok:
        n, _ = solve_exact(g, cl, bud)
        return {**f, 'status': 'cut' if n is None else 'unread' if n == 1 else 'invalid'}
    f['status'], f['length'] = 'solved', sol.bit_count()
    o = {'hops': hops, 'rich': rich}
    rest = lambda tiers, depth=0: closure_rest(g, cl, sol, tiers, depth, **o)
    f['depth'] = need_depth(g, cl, base, **o)      # 角と輪の読みに足して要る先読みの深さ
    f['depth_x'] = need_depth(g, cl, EXPERT, **o)  # 斜めの連なりと内外も知っている人に要る深さ
    f['depth_0'] = need_depth(g, cl, ('S',), **o)  # 定石を知らず、先読みだけで解く人に要る深さ
    # 仮に決めた後の読みにも角の定石を使う人に要る深さ（内外を知らない人・知っている人）。先読みが要る問題でだけ測る
    look = 0 < f['depth'] <= 4
    f['depth_r'] = need_depth(g, cl, base, 4, hops=hops, rich=True) if look else f['depth']
    f['depth_rx'] = need_depth(g, cl, EXPERT, 4, hops=hops, rich=True) if look else f['depth_x']
    f['r_num'] = number_rest(g, cl, sol)           # 点の読みが要る線の数
    f['r_basic'] = rest(('S',))
    f['r_corner'] = rest(('S', 'P'))
    f['r_sr'] = rest(('S', 'R'))
    f['r_loop'] = rest(base)
    f['r_look1'] = rest(base, 1)
    f['r_look2'] = rest(base, 2)
    f['r_color'] = rest(EXPERT)
    f['r_look2_x'] = rest(EXPERT, 2)
    # 手詰まりの記録（浅い読みから使う数え方）。
    # [読み, 深さ, 輪の読みでは線の長さ・先読みでは行き詰まるまでに頭の中で決まる辺の数の最小, 決まった辺, 効く仮置き, 未定の辺, 残りの線]
    ok, _, _, st, f['rounds'] = human(g, cl, base if f['depth'] < 99 else EXPERT, sol=sol, **o, **kw)
    f['stalls'] = [[x['t'], x['d'], x['far'], x['n'], x['cand'], x['un'], x['rest']] for x in st]
    # 行き詰まる仮置きを、深さを問わず同時に当てて解いたときの、先読みの回数
    f['mix'] = sum(x['t'] == 'G' for x in human(g, cl, base if f['depth'] < 99 else EXPERT, **{**o, **kw, 'mix': True})[3]) if f['depth'] else 0
    L1, X1, _ = basic(g, cl, 0, 0, range(len(g.M)), 1)
    f['first'] = (L1 | X1).bit_count() / g.NE  # 最初の1回の基本の読みで決まる辺の割合
    return f


SIZES = ((5, 6), (6, 7), (6, 8), (7, 8), (7, 9), (8, 9), (8, 10))

# --- 分類 ---------------------------------------------------------------

LADDERS = {
    # 隣のレベルと1つずつ重ねる。採った並び
    'step': {1: ((5, 6), (6, 7)), 2: ((6, 7), (6, 8)), 3: ((6, 8), (7, 8)), 4: ((7, 8), (7, 9)), 5: ((7, 9), (8, 10))},
    # レベル5を 8×10 だけにする
    'wide': {1: ((5, 6), (6, 7)), 2: ((6, 7), (7, 8)), 3: ((7, 8), (8, 9)), 4: ((8, 9), (8, 10)), 5: ((8, 10),)},
    # レベル5を 7×9 だけにする
    'small': {1: ((5, 6),), 2: ((5, 6), (6, 7)), 3: ((6, 7), (6, 8)), 4: ((7, 8), (7, 9)), 5: ((7, 9),)},
}
# 数字の割合の帯。上のレベルほど上限も下限も上げない
BANDS = {1: (.45, .65), 2: (.42, .55), 3: (.38, .5), 4: (.34, .46), 5: (.3, .43)}
PART = .2       # 「その読みが要る」と言うのに要る、下の読みだけでは決まらない線の割合
L1_FIRST = (.13, .35)     # レベル1の入口（最初の1回の基本の読みで決まる辺の割合）
SELF_DEPTH = {2: 3, 3: 4}  # レベル2・3で、角の定石と輪の読みを知らない人が先読みだけで解くときの深さの上限
L45_STALLS = 8  # レベル4・5で要る手詰まりの回数の下限（この下限を置く前のレベル3の中央値7回を、1つ上回る所）
L5_LOOKS = 2    # レベル5で要る先読みの回数の下限（深さを問わず同時に当てる数え方）
L1_LOOP = .25   # レベル1で、輪の読みが要ってよい線の割合の上限


def kind_level(f):
    """読みの種類を1つずつ足す入れ子。どの組にも当たらなければ 0"""
    n = f['length']
    if f['r_sr'] == 0:
        return 1 if f['r_basic'] <= L1_LOOP * n else 0
    if f['r_corner'] == 0:
        return 2 if f['r_sr'] >= PART * n else 0
    if f['r_loop'] == 0:
        return 3 if min(f['r_corner'], f['r_sr']) >= PART * n else 0
    if f['depth'] <= 2:
        return 4 if min(f['r_loop'], f['r_color']) >= PART * n else 0  # 内外を知っていても先読みが要る
    if f['depth'] <= 4 and f['depth_x'] >= 3:
        return 5 if min(f['r_look2'], f['r_look2_x']) >= PART * n else 0
    return 0


def n_stalls(f, *names):
    return sum(st[0] in names for st in f['stalls'])


def plan_level(f, plan):
    n = f['length']
    total, looks = len(f['stalls']), n_stalls(f, 'G')
    if plan == 'A':    # 手詰まりの回数だけ
        if f['depth'] > 4:
            return 0
        return 1 if total == 0 else 2 if total <= 3 else 3 if total <= 7 else 4 if total <= 11 else 5
    if plan in 'CH':   # 読みの種類 × 数字の割合（C）× 入口の狭さ（H）
        k = kind_level(f)
        if not k or not BANDS[k][0] <= f['share'] <= BANDS[k][1]:
            return 0
        # レベル4は「2手先が要る」にそろえる（1手先で済む所が大半の問題を除く）
        if k == 4 and not (f['depth'] == f['depth_x'] == 2 and f['r_look1'] >= PART * n):
            return 0
        # 仮に決めた後にも角の定石を使う数え方でも、レベル4は1手先、レベル5は2手先以上になるようにする
        if k == 4 and f['depth_r'] != 1 or k == 5 and f['depth_rx'] < 2:
            return 0
        # 先読みが1か所混ざるだけで、手詰まりがレベル3の典型より少ない問題を除く
        if k >= 4 and total < L45_STALLS:
            return 0
        # 先読みが1回だけのレベル5は、当てずっぽうの戻しがレベル4の典型より少ない
        if k == 5 and f['mix'] < L5_LOOKS:
            return 0
        if k == 1 and not L1_FIRST[0] <= f['first'] <= L1_FIRST[1] or f['depth_0'] > SELF_DEPTH.get(k, 99):
            return 0
        if plan == 'H' and f['first'] > {1: .3, 2: .22, 3: .18, 4: .15, 5: .12}[k]:
            return 0
        return k
    if plan == 'B':    # 読みの種類だけ
        return kind_level(f)
    if plan == 'D':    # レベル4を内外の読み、レベル5を先読みにする
        k = kind_level(f)
        if k in (1, 2, 3):
            return k
        if f['r_loop'] < PART * n:
            return 0
        if f['depth_x'] == 0:
            return 4
        return 5 if f['depth_x'] <= 4 and f['r_color'] >= PART * n else 0
    if plan == 'E':    # 先読みを使わない（レベル4・5とも内外）
        k = kind_level(f)
        if k in (1, 2, 3):
            return k
        if f['depth_x'] or f['r_loop'] < PART * n:
            return 0
        return 4 if f['r_loop'] < .5 * n else 5
    if plan == 'F':    # 定石を数えず、先読みの深さだけ
        d = f['depth_0']
        return 0 if d > 6 else 1 if d == 0 else 2 if d <= 2 else 3 if d == 3 else 4 if d == 4 else 5
    if plan == 'G':    # レベル4・5を先読みの回数で分ける
        k = kind_level(f)
        if k in (1, 2, 3):
            return k
        if not 1 <= f['depth'] <= 4 or f['r_loop'] < PART * n:
            return 0
        return 4 if looks <= 2 else 5 if looks >= 4 else 0
    if plan == 'I':    # レベル1から輪の読みを必ず要る形にし、先読みの深さを3段に分ける
        if f['r_basic'] == 0 or f['depth'] > 6:
            return 0
        if f['r_sr'] == 0:
            return 1
        if f['r_loop'] == 0:
            return 2 if f['r_sr'] >= PART * n else 0
        if f['r_loop'] < PART * n:
            return 0
        return 3 if f['depth'] <= 2 else 4 if f['depth'] <= 4 else 5
    raise ValueError(plan)


def classify(f, plan='C', ladder='step'):
    """1〜5、または範囲外の理由（requires-trial / unlisted-combination）、分析の状態（invalid / unread / cut）"""
    if f['status'] != 'solved':
        return f['status']
    if f['depth_x'] > 4:
        return 'requires-trial'
    k = plan_level(f, plan)
    if not k or (ladder and (f['W'], f['H']) not in LADDERS[ladder][k]):
        return 'unlisted-combination'
    return k


# --- 生成の流れ（採った案） ----------------------------------------------

GEN = {1: (('basic', 'basic+loop'), (.45, .55)), 2: (('corner',), (.42, .48)), 3: (('loop',), (.38, .44)),
       4: (('look2',), (.34, .4)), 5: (('look4',), (.3, .37))}
DENS = (.45, .55, .65)


def candidate(level, i, ladder='step'):
    """レベルの流れの i 番目の生成条件。seed = レベル × 1,000,000 + i"""
    combos = [(sz, c, t, d) for d in DENS for t in GEN[level][1] for c in GEN[level][0] for sz in LADDERS[ladder][level]]
    (W, H), crit, target, dens = combos[i % len(combos)]
    return level * 1000000 + i, W, H, dens, crit, target


def survey_job(job):
    seed, W, H, dens, crit, target = job
    t = time.process_time()
    d = generate(*job)
    t1 = time.process_time()
    if d['why'] == 'ok':
        d['f'] = analyze(d['rows'])
    d['gen'], d['ana'] = round(t1 - t, 4), round(time.process_time() - t1, 4)
    return d


def cmd_survey(a):
    sizes = [tuple(map(int, s.split('x'))) for s in a.sizes.split(',')]
    crits, targets = a.crit.split(','), [float(x) for x in a.targets.split(',')]
    done = set()
    if os.path.exists(a.out):
        done = {json.loads(x)['seed'] for x in open(a.out)}
    jobs, seed = [], a.seed0
    for _ in range(a.reps):
        for (W, H) in sizes:
            for crit in crits:
                for tg in targets:
                    for dens in (.45, .55, .65):
                        if seed not in done:
                            jobs.append((seed, W, H, dens, crit, tg))
                        seed += 1
    t = time.time()
    with multiprocessing.Pool(a.jobs) as p, open(a.out, 'a') as o:
        for i, d in enumerate(p.imap(survey_job, jobs)):
            o.write(json.dumps(d, ensure_ascii=False) + '\n')
            if time.time() - t > a.deadline:
                p.terminate()
                break
    print('jobs', len(jobs), 'done', i + 1, 'sec', round(time.time() - t, 1))


def read(paths):
    out = []
    for p in paths:
        with open(p) as fh:
            for x in fh:
                try:
                    out.append(json.loads(x))
                except ValueError:
                    pass  # 途中で区切ったときの最後の行
    return out


def q(x, ps=(.1, .5, .9), fmt='%.2f'):
    x = sorted(x)
    return '-' if not x else '/'.join((fmt % x[int((len(x) - 1) * p)]).rstrip('0').rstrip('.') if '.' in fmt % x[0] else fmt % x[int((len(x) - 1) * p)] for p in ps)


def rank_corr(a, b):
    """順位相関（同順位は平均の順位）"""
    def rk(v):
        o = sorted(range(len(v)), key=v.__getitem__)
        r, i = [0] * len(v), 0
        while i < len(o):
            j = i
            while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
                j += 1
            for t in range(i, j + 1):
                r[o[t]] = (i + j) / 2
            i = j + 1
        return r
    if len(a) < 5:
        return float('nan')
    a, b = rk(a), rk(b)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va, vb = sum((x - ma) ** 2 for x in a), sum((y - mb) ** 2 for y in b)
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (va * vb) ** .5 if va and vb else float('nan')


FEATS = {
    'cells': lambda f: f['cells'], 'length': lambda f: f['length'], 'share': lambda f: f['share'],
    'first': lambda f: f['first'], 'stalls': lambda f: len(f['stalls']),
    'nP': lambda f: n_stalls(f, 'P'), 'nR': lambda f: n_stalls(f, 'R'), 'nG': lambda f: n_stalls(f, 'G'),
    'nG3+': lambda f: sum(x[0] == 'G' and x[1] >= 3 for x in f['stalls']),
    'depth': lambda f: f['depth'], 'depth_x': lambda f: f['depth_x'], 'depth_0': lambda f: f['depth_0'], 'depth_r': lambda f: f['depth_r'], 'depth_rx': lambda f: f['depth_rx'],
    'far': lambda f: max([x[2] for x in f['stalls'] if x[0] == 'R'] or [0]),
    'inhead': lambda f: max([x[2] for x in f['stalls'] if x[0] == 'G'] or [0]),
    'narrow': lambda f: min([x[4] / 2 / x[5] if x[0] == 'G' else x[3] / x[5] for x in f['stalls']] or [1]),
    'zero_share': lambda f: f['zeros'] / f['clues'], 'r_num': lambda f: f['r_num'] / f['length'],
}


def cmd_compare(a):
    """案 × 量の表（検査 B1・C2・D2・E1）"""
    R = read(a.inp)
    F = [d['f'] for d in R if d['why'] == 'ok']
    cpu = sum(d['gen'] + d.get('ana', 0) for d in R)
    print('候補', len(R), '数字を全部付けて確かめ方を満たした', len(F), 'CPU秒/候補', round(cpu / len(R), 3))
    stat = {}
    for f in F:
        stat[f['status']] = stat.get(f['status'], 0) + 1
    print('状態', stat)
    for plan in a.plans.split(','):
        g = {}
        for f in F:
            g.setdefault(classify(f, plan, a.ladder), []).append(f)
        print(f'== 案{plan}', {str(k): len(v) for k, v in sorted(g.items(), key=lambda x: str(x[0]))})
        for k in range(1, 6):
            v = g.get(k, [])
            print(' L%d' % k, len(v), ' '.join(f'{n}={q([fn(f) for f in v])}' for n, fn in FEATS.items()))
        if a.by_size:
            for k in range(1, 6):
                for sz in SIZES:
                    v = [f for f in g.get(k, []) if (f['W'], f['H']) == sz]
                    if v:
                        print('   L%d %dx%d' % (k, *sz), len(v), ' '.join(f'{n}={q([FEATS[n](f) for f in v])}' for n in ('share', 'stalls', 'nG', 'nG3+', 'depth', 'inhead', 'narrow', 'first')))


def cmd_pool(a):
    """採った案の生成の流れで、レベルごとに n 問たまるまで候補を番号順に見る（検査 E1）"""
    t0 = time.time()
    levels = [int(x) for x in a.levels.split(',')]
    with multiprocessing.Pool(a.jobs) as p, open(a.out, 'a') as o:
        for lv in levels:
            got = seen = 0
            other, cpu = {}, 0.
            for d in p.imap(survey_job, (candidate(lv, i, a.ladder) for i in range(a.limit)), 4):
                seen += 1
                cpu += d['gen'] + d.get('ana', 0)
                c = classify(d['f'], a.plan, a.ladder) if d['why'] == 'ok' else 'rejected'
                d['stream'], d['level'] = lv, c
                other[str(c)] = other.get(str(c), 0) + 1
                got += c == lv
                o.write(json.dumps(d, ensure_ascii=False) + '\n')
                if got >= a.n or time.time() - t0 > a.deadline:
                    break
            p.terminate()
            p.join()
            p = multiprocessing.Pool(a.jobs)
            print(f'L{lv} 見た候補 {seen} 採れた {got} 候補/問 {seen / max(got, 1):.1f} CPU秒/問 {cpu / max(got, 1):.2f} 内訳 {other}', flush=True)
        p.terminate()


def pick(R, plan, ladder, n):
    """分類済みをレベルごとに番号順に n 問。流れのレベルと同じものだけ（流れの無い survey は全部）"""
    out = {k: [] for k in range(1, 6)}
    for d in sorted(R, key=lambda d: d['seed']):
        if d['why'] != 'ok':
            continue
        k = classify(d['f'], plan, ladder)
        if k in out and len(out[k]) < n and d.get('stream', k) == k:
            out[k].append(d)
    return out


# --- 素朴な解き方（検査 D1） ---------------------------------------------


def naive_place(rows, sol_len, rng, how, budget):
    """読まずに線を置く。引きすぎの数字・枝分かれ・途中で閉じる輪は赤く見えるので置かない。置ける所が無くなったら待った"""
    g, cl = parse(rows)
    L, hist, ban, moves, undo = 0, [], [0], 0, 0
    while moves < budget * sol_len:
        opts = []
        for e in bits(g.full & ~L & ~ban[-1]):
            a, b = g.EP[e]
            if (L & g.PM[a]).bit_count() > 1 or (L & g.PM[b]).bit_count() > 1:
                continue
            if any(k < g.NC and cl[k] >= 0 and (L & g.CM[k]).bit_count() >= cl[k] for k in g.adj[e]):
                continue
            lp = trace(g, L | 1 << e, e)
            if lp:
                if lp == L | 1 << e and satisfied(g, cl, lp):
                    return True, moves + 1, undo
                continue
            ends = ((L & g.PM[a]) != 0) + ((L & g.PM[b]) != 0)
            nums = sum(cl[k] - (L & g.CM[k]).bit_count() for k in g.adj[e] if k < g.NC and cl[k] > 0)
            opts.append((ends * 2 + nums if how == 'greedy' else 0, rng.random(), e))
        if opts:
            e = max(opts)[2]
            L |= 1 << e
            hist.append(e)
            ban.append(0)
            moves += 1
        else:
            if not hist:
                return False, moves, undo
            for _ in range(min(len(hist), 1 + int(rng.expovariate(.5)))):
                e = hist.pop()
                L &= ~(1 << e)
                ban.pop()
            ban[-1] |= 1 << e
            undo += 1
    return False, moves, undo


def naive_guess(rows, rng, tiers, cap=60):
    """tiers までの読みを使い、止まったら線の端から当てずっぽうに線を引いてみる。行き詰まったら最後の仮置きまで戻し、×にする。
    戻り値 (解けたか, 仮置き, 戻し)"""
    g, cl = parse(rows)
    stack, L, X, guess, back = [], 0, 0, 0, 0
    while back <= cap:
        try:
            # いまの盤面から、使える読みを使い切る
            while True:
                L, X, _ = basic(g, cl, L, X, range(len(g.M)))
                nl, nx = 0, loop_read(g, cl, L, X, 3)[0]
                if not nx and 'P' in tiers:
                    nl, nx = corner_read(g, cl, L, X, 1)
                if not nl | nx and 'R' in tiers:
                    nx = loop_read(g, cl, L, X)[0]
                if not nl | nx:
                    break
                if nl & nx:
                    raise Bad(0)
                L |= nl
                X |= nx
                for e in bits(nl):
                    lp = trace(g, L, e)
                    if lp:
                        if lp == L and satisfied(g, cl, L):
                            raise Solved(L)
                        raise Bad(0)
            un = g.full & ~(L | X)
            if not un:
                raise Bad(0)
            near = [e for e in bits(un) if any((L & g.PM[p]).bit_count() == 1 for p in g.EP[e])]
            e = rng.choice(near or list(bits(un)))
            stack.append((L, X, e))
            guess += 1
            L |= 1 << e
            if trace(g, L, e):
                raise Bad(0)
        except Bad:
            if not stack:
                return False, guess, back
            back += 1
            L, X, e = stack.pop()
            X |= 1 << e
        except Solved:
            return True, guess, back
    return False, guess, back


def cmd_naive(a):
    P = pick(read(a.inp), a.plan, a.ladder, a.n)
    for how in ('random', 'greedy', 'guess-basic', 'guess-loop'):
        groups = {'L%d' % k: v for k, v in P.items()}
        if a.by_size:
            groups = {'L5 %dx%d' % sz: [d for d in P[5] if (d['W'], d['H']) == sz] for sz in LADDERS[a.ladder][5]}
        for k, v in groups.items():
            res = []
            for i, d in enumerate(v):
                for t in range(a.tries):
                    rng = random.Random(f"{d['seed']}:{t}:{how}")
                    if how in ('random', 'greedy'):
                        ok, m, u = naive_place(d['rows'], d['f']['length'], rng, how, a.budget)
                        res.append((ok, m / d['f']['length'], u))
                    else:
                        ok, m, u = naive_guess(d['rows'], rng, ('S',) if how == 'guess-basic' else ORDER)
                        res.append((ok, m, u))
            if res:
                print(how, k, '試行', len(res), '解けた %.2f' % (sum(r[0] for r in res) / len(res)),
                      '戻し無しで解けた %.2f' % (sum(r[0] and r[2] == 0 for r in res) / len(res)),
                      '戻し', q([r[2] for r in res]), '手数比か仮置き', q([r[1] for r in res]), flush=True)


# --- 数え方の変種（検査 A3） ---------------------------------------------


def turn(rows, how):
    if how == 'transpose':
        return [''.join(r[c] for r in rows) for c in range(len(rows[0]))]
    if how == 'rot180':
        return [r[::-1] for r in rows[::-1]]
    if how == 'mirror':
        return [r[::-1] for r in rows]
    return rows


VARIANTS = ('transpose', 'rot180', 'mirror', 'one', 'mix', 'corner1', 'corner_all', 'expert', 'part.15', 'part.25', 'noloop')


def variant_job(job):
    global PART, L1_LOOP
    rows, seed, how, plan, ladder = job
    kw = {}
    if how == 'one':
        kw['one'] = random.Random(seed)
    elif how == 'mix':
        kw['mix'] = True
    elif how == 'corner1':
        kw['hops'] = 0
    elif how == 'corner_all':
        kw['hops'] = 99
    elif how == 'expert':
        kw['base'] = EXPERT
    save = PART, L1_LOOP
    if how.startswith('part'):
        PART = float(how[4:])
    if how == 'noloop':
        L1_LOOP = 0
    f = analyze(turn(rows, how), **kw)
    if how == 'transpose':
        f['W'], f['H'] = f['H'], f['W']
    c = classify(f, plan, ladder)
    PART, L1_LOOP = save
    return c


def cmd_variants(a):
    R = read(a.inp)
    with multiprocessing.Pool(a.jobs) as p:
        for plan in a.plans.split(','):
            P = pick(R, plan, a.ladder, a.n)
            for how in a.variants.split(','):
                jobs = [(k, (d['rows'], d['seed'], how, plan, a.ladder)) for k, v in P.items() for d in v]
                got = p.map(variant_job, [j for _, j in jobs], 4)
                mv = {}
                for (k, _), c in zip(jobs, got):
                    if c != k:
                        key = f"L{k}→{c if isinstance(c, int) else {'unlisted-combination': '外', 'requires-trial': '深い'}.get(c, c)}"
                        mv[key] = mv.get(key, 0) + 1
                print(f'案{plan} {how}: 変わった {sum(mv.values())}/{len(jobs)}', dict(sorted(mv.items())), flush=True)


# --- 表に無い集計 ---------------------------------------------------------


def cmd_extra(a):
    R = read(a.inp)
    F = [d['f'] for d in R if d['why'] == 'ok' and d['f']['status'] == 'solved']
    print('[時間] 候補の生成', q([d['gen'] for d in R], (.5, .95, 1), '%.3f'), '分析', q([d.get('ana', 0) for d in R], (.5, .95, 1), '%.3f'))
    print('[使う読みを広げたとき] depth → depth_x の件数')
    t = {}
    for f in F:
        t[min(f['depth'], 13), min(f['depth_x'], 13)] = t.get((min(f['depth'], 13), min(f['depth_x'], 13)), 0) + 1
    for d in sorted({k[0] for k in t}):
        print('  depth', d if d < 13 else '12超', {(x if x < 13 else '12超'): t[d, x] for x in range(14) if (d, x) in t})
    print('[頭の中で決まる辺] 先読みの深さごと（最小の反証）')
    for d in range(1, 9):
        w = [x[2] for f in F for x in f['stalls'] if x[0] == 'G' and x[1] == d]
        if w:
            print('  深さ', d, len(w), q(w, (0, .1, .5, .9, 1), '%d'))
    print('[天井] 数字を外せるだけ外した候補（crit=expert, target=0）の depth_x と先読みの手詰まり')
    for sz in SIZES:
        v = [d['f'] for d in R if d['crit'] == 'expert' and d['target'] == 0 and (d['W'], d['H']) == sz and d['why'] == 'ok' and d['f']['status'] == 'solved']
        if v:
            print('  %dx%d' % sz, len(v), 'depth_x', q([f['depth_x'] for f in v], (.1, .5, .9, 1), '%d'), 'nG', q([n_stalls(f, 'G') for f in v], (.1, .5, .9, 1), '%d'), '4以内', sum(f['depth_x'] <= 4 for f in v))
    print('[案%s のレベルごと]' % a.plan)
    P = pick(R, a.plan, a.ladder, 10 ** 9)
    for k, v in P.items():
        v = [d['f'] for d in v]
        if not v:
            continue
        has = lambda fn: '%.2f' % (sum(map(fn, v)) / len(v))
        print(f'  L{k} {len(v)}問 [B5] 角 {has(lambda f: n_stalls(f, "P") > 0)} 輪 {has(lambda f: n_stalls(f, "R") > 0)}',
              *(f'深さ{d} {has(lambda f: any(x[0] == "G" and x[1] == d for x in f["stalls"]))}' for d in range(1, 5)),
              '内外で先読みが減る', has(lambda f: f['depth_x'] < f['depth']))
        ks = ('stalls', 'nG', 'depth', 'narrow', 'share', 'first')
        print('     [A5] 線の長さとの順位相関', *(f'{n} {rank_corr([FEATS[n](f) for f in v], [f["length"] for f in v]):.2f}' for n in ks))
        print('     [B4] 数字の割合との順位相関', *(f'{n} {rank_corr([FEATS[n](f) for f in v], [f["share"] for f in v]):.2f}' for n in ks if n != 'share'))
    for sz in SIZES:
        v = [f for f in F if (f['W'], f['H']) == sz]
        print('[B4] %dx%d %d件 数字の割合と' % (*sz, len(v)), *(f'{n} {rank_corr([min(FEATS[n](f), 13) for f in v], [f["share"] for f in v]):.2f}' for n in ('depth', 'nG', 'stalls', 'first')),
              '/ 深さと入口 %.2f' % rank_corr([min(f['depth'], 13) for f in v], [f['first'] for f in v]))
    al = [(k, d['f']) for k, v in P.items() for d in v]
    print('[B2] マスの数とレベルの順位相関 %.2f' % rank_corr([f['cells'] for _, f in al], [k for k, _ in al]))
    keys = {}
    for k, v in P.items():
        for d in v:
            r = d['rows']
            vs = [turn(r, h) for h in ('', 'mirror', 'rot180')] + [r[::-1]]
            keys.setdefault(min(map(tuple, vs)), []).append(k)
    print('[E3] 回転・反転でそろえた重複', sum(len(v) - 1 for v in keys.values()))


def cmd_full(a):
    """数字を全部付けた盤と減らした盤で、点の読みがどれだけ要るか（数字を読むだけの手ごたえに近づくか）"""
    for W, H in ((5, 6), (6, 7)):
        for target in (1, .8, .65, .55, .45):
            v = []
            for i in range(a.n):
                d = generate(7000000 + i, W, H, DENS[i % 3], 'basic', target)
                if d['why'] == 'ok':
                    g, cl = parse(d['rows'])
                    sol = int(d['sol'], 16)
                    v.append((number_rest(g, cl, sol) / sol.bit_count(), sum(c >= 0 for c in cl) / g.NC))
            print(f'{W}x{H} 残す割合の目安 {target}', len(v), '点の読みが要る線の割合', q([x[0] for x in v]), '数字の割合', q([x[1] for x in v]))


def nearest(v, keys):
    """keys の量がどれも中央値に最も近い問題（順位で比べる）"""
    n = len(v)
    pos = [0.] * n
    for key in keys:
        x = [FEATS[key](d['f']) for d in v]
        for i in range(n):
            pos[i] += abs(sum(y < x[i] for y in x) + sum(y == x[i] for y in x) / 2 - n / 2) / n
    return v[min(range(n), key=pos.__getitem__)]


def cmd_reps(a):
    """代表（中央値に近い）・境界（同じ広さで隣のレベル）・最も弱い問題と最も重い問題"""
    P = pick(read(a.inp), a.plan, a.ladder, a.n)
    keys = ('share', 'stalls', 'nP', 'nR', 'nG', 'depth', 'first', 'narrow')

    def show(name, d):
        f = d['f']
        print(f"{name} seed {d['seed']} {d['W']}×{d['H']} 数字 {f['share']:.2f} 入口 {f['first']:.2f} 角 {FEATS['nP'](f)} 輪 {FEATS['nR'](f)} 先読み {FEATS['nG'](f)}"
              f"（深さ {[x[1] for x in f['stalls'] if x[0] == 'G']}） depth {f['depth']}/{f['depth_x']} rich {f['depth_r']}/{f['depth_rx']} 定石無し {f['depth_0']} 線 {f['length']}")
        print('  ' + ' / '.join(d['rows']))
    for k in range(1, 6):
        show(f'L{k} 代表', nearest(P[k], keys))
    for k in range(1, 5):
        sz = LADDERS[a.ladder][k][-1]
        for j in (k, k + 1):
            show(f'境界 {sz[0]}×{sz[1]} L{j}', nearest([d for d in P[j] if (d['W'], d['H']) == sz], keys))
    w = lambda d: (FEATS['depth_x'](d['f']), FEATS['nG'](d['f']), len(d['f']['stalls']), -d['f']['first'])
    for k in range(1, 6):
        show(f'L{k} 最も弱い', min(P[k], key=w))
    show('L5 最も重い', max(P[5], key=w))


def cmd_verify(a):
    """分類済みの問題の解を、読むモデルと別の数え上げ（count）で確かめる。上限 bud に達したら未確認と数える"""
    P = pick(read(a.inp), a.plan, a.ladder, a.n)
    res = {}
    for k, v in P.items():
        for d in v:
            c = solve_exact(*parse(d['rows']), 20000)[0]
            res[k, c] = res.get((k, c), 0) + 1
    print('（レベル, 解の数。None は上限で未確認）', res)


def cmd_expected(a):
    P = pick(read(a.inp), a.plan, a.ladder, a.n)
    cases = []
    for k in range(1, 6):
        for d in P[k]:
            cases.append((d['seed'], d['W'], d['H'], d['dens'], d['crit'], d['target']))
        cases += [candidate(k, 900000 + i, a.ladder) for i in range(a.n)]  # 範囲外も含む、選ばない候補
    out = []
    for c in cases:
        d = generate(*c)
        if d['why'] == 'ok':
            d['f'] = {**analyze(d['rows'])}
            d['f'] = {n: round(v, 6) if isinstance(v, float) else v for n, v in d['f'].items()}
            d['level'] = classify(d['f'], a.plan, a.ladder)
        out.append(d)
    head = {'generator': 'loop_puzzle_difficulty.py generate / analyze / classify', 'plan': a.plan,
            'sizes': LADDERS[a.ladder], 'share_bands': BANDS, 'part': PART, 'l1_loop': L1_LOOP, 'l1_first': L1_FIRST, 'self_depth': SELF_DEPTH, 'l45_stalls': L45_STALLS, 'l5_looks': L5_LOOKS, 'depths': {'4': [2, 2], '5': [3, 4]}, 'depths_rich': {'4': [1, 1], '5': [2, 4]},
            'edge_order': '横の辺を上の段から左→右、続けて縦の辺を上の段から左→右。sol は辺の番号を桁とする16進',
            'stall': ['読み', '深さ', '輪: 線の長さ / 先読み: 頭の中で決まる辺の数の最小', '決まった辺', '効く仮置き', '未定の辺', '残りの線']}
    with open(a.out, 'w') as fh:
        fh.write(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"cases": [\n')
        fh.write(',\n'.join(json.dumps(d, ensure_ascii=False) for d in out) + '\n]}\n')
    print(len(out), {str(c): sum(str(d.get('level', d['why'])) == str(c) for d in out) for c in {d.get('level', d['why']) for d in out}})


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    c = sp.add_parser('survey')
    c.add_argument('--out', required=True)
    c.add_argument('--reps', type=int, default=1)
    c.add_argument('--sizes', default=','.join(f'{w}x{h}' for w, h in SIZES))
    c.add_argument('--crit', default=','.join(CRITS))
    c.add_argument('--targets', default='0,0.45')
    c.add_argument('--seed0', type=int, default=0)
    c.add_argument('--jobs', type=int, default=2)
    c.add_argument('--deadline', type=float, default=500)
    names = {'compare': cmd_compare, 'pool': cmd_pool, 'naive': cmd_naive, 'variants': cmd_variants, 'extra': cmd_extra,
             'full': cmd_full, 'verify': cmd_verify, 'reps': cmd_reps, 'expected': cmd_expected, 'survey': cmd_survey}
    for n in names:
        if n == 'survey':
            continue
        c = sp.add_parser(n)
        c.add_argument('--inp', nargs='+', default=[])
        c.add_argument('--out')
        c.add_argument('--plan', default='C')
        c.add_argument('--plans', default='C' if n == 'variants' else 'A,B,C,D,E,F,G,H,I')
        c.add_argument('--ladder', default='step', choices=LADDERS)
        c.add_argument('--levels', default='1,2,3,4,5')
        c.add_argument('--variants', default=','.join(VARIANTS))
        c.add_argument('--n', type=int, default=100)
        c.add_argument('--limit', type=int, default=100000)
        c.add_argument('--tries', type=int, default=3)
        c.add_argument('--budget', type=float, default=5)
        c.add_argument('--jobs', type=int, default=2)
        c.add_argument('--deadline', type=float, default=500)
        c.add_argument('--by-size', action='store_true')
    args = ap.parse_args()
    names[args.cmd](args)
