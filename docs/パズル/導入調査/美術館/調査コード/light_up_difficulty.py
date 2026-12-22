#!/usr/bin/env python3
"""美術館（Light Up, ゲーム ID light-up）の難易度の観点の調査コード。

`/add-puzzle` の調査で、難易度のつまみの案を比べるために書いた。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。採った案は TS へ移し、
移植の期待値 `light_up_difficulty.expected.json` と突き合わせる（検査 F2）。

盤面は文字列の行で表す。'.' は白いマス、'#' は数字の無い黒いマス、'0'〜'4' は数字のある黒いマス。

コマンド:
  survey   生成条件を巡回して候補を作り、特徴を JSONL に書く（並列。途中から再開できる）
  compare  JSONL を読み、案ごとに分類して検査の量を表にする
  naive    素朴な解き方（試し置きと戻し）を案のレベルごとに当てる（検査 D1）
  variants 数え方の変種でレベルが変わる割合（検査 A3）
  extra    資料に書いた、compare の表に無い集計（時間・終盤・天井・B5・正方形だけ・作業量との相関・1つずつ当てた増減）
  expected 採った案の seed ごとの結果を移植の期待値に書き出す

調査の数値の再現（<D> はこのファイルのあるディレクトリ。採った案は H）:
  python3 <D>/light_up_difficulty.py survey --out s3.jsonl --reps 20 --crit human,unique,human0
  python3 <D>/light_up_difficulty_climb.py --out climb_s10x10_c2.jsonl --size 10x10 --runs 24 --steps 300 --max-chain 2 --seed0 1000
  python3 <D>/light_up_difficulty_climb.py --out climb_s9x9_c2.jsonl --size 9x9 --runs 16 --steps 300 --max-chain 2 --seed0 1016
  python3 <D>/light_up_difficulty_climb.py --out climb_s8x8_c2.jsonl --size 8x8 --runs 16 --steps 300 --max-chain 2 --seed0 1032
  python3 <D>/light_up_difficulty_climb.py --out climb_s10x10_c0.jsonl --size 10x10 --runs 16 --steps 300 --max-chain 0 --seed0 1048
  python3 <D>/light_up_difficulty.py compare --inp s3.jsonl --dump d3.json                 # 無作為の候補だけ
  python3 <D>/light_up_difficulty.py compare --inp s3.jsonl climb_*.jsonl --dump dp.json   # 山登りを含む
  python3 <D>/light_up_difficulty.py naive --dump dp.json --plan H --per-level 20 --tries 3 --budget 5
  python3 <D>/light_up_difficulty.py variants --dump dp.json --plans H --n 200 \\
      --variants one_per_stall,merge0,clue_first,light_first,transpose,rot180,endgame4,endgame8
  python3 <D>/light_up_difficulty_ends.py --dump dp.json --plan H
  python3 <D>/light_up_difficulty.py extra --inp s3.jsonl climb_*.jsonl --dump dp.json
  python3 <D>/light_up_difficulty.py expected --out <D>/light_up_difficulty.expected.json --n 60 --dump dp.json
"""
from __future__ import annotations

import argparse
import json
import math
import os
import random
import statistics
import sys
import time
from typing import Iterable

DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def bits(m: int) -> Iterable[int]:
    while m:
        low = m & -m
        yield low.bit_length() - 1
        m ^= low


def pc(m: int) -> int:
    return m.bit_count()


class Contradiction(Exception):
    pass


class Board:
    """白いマスを番号で持ち、各マスから見える範囲（自分を含む）と数字の隣を bit で持つ。"""

    def __init__(self, rows: list[str]):
        self.rows = rows
        self.H = len(rows)
        self.W = len(rows[0])
        self.idx: dict[tuple[int, int], int] = {}
        self.cells: list[tuple[int, int]] = []
        for r in range(self.H):
            for c in range(self.W):
                if rows[r][c] == '.':
                    self.idx[(r, c)] = len(self.cells)
                    self.cells.append((r, c))
        self.n = len(self.cells)
        self.full = (1 << self.n) - 1
        self.sight = [0] * self.n
        for i, (r, c) in enumerate(self.cells):
            m = 1 << i
            for dr, dc in DIRS:
                rr, cc = r + dr, c + dc
                while 0 <= rr < self.H and 0 <= cc < self.W and rows[rr][cc] == '.':
                    m |= 1 << self.idx[(rr, cc)]
                    rr += dr
                    cc += dc
            self.sight[i] = m
        self.clues: list[tuple[int, int, int, int]] = []  # (mask, n, r, c)
        self.blacks = 0
        for r in range(self.H):
            for c in range(self.W):
                ch = rows[r][c]
                if ch == '.':
                    continue
                self.blacks += 1
                if ch.isdigit():
                    m = 0
                    for dr, dc in DIRS:
                        rr, cc = r + dr, c + dc
                        if (rr, cc) in self.idx:
                            m |= 1 << self.idx[(rr, cc)]
                    self.clues.append((m, int(ch), r, c))

    def lit(self, B: int) -> int:
        L = 0
        for i in bits(B):
            L |= self.sight[i]
        return L


# ---------------------------------------------------------------------------
# 状態: B = 電球と決まったマス、N = 置かないと決まったマス、L = 照らされたマス。
# 照らされたマスに電球は置けない（照らし合う）ので、L は常に N に入れる（盤面が照らしを見せる補助に当たる）。


def normalize(bd: Board, B: int, N: int) -> tuple[int, int, int]:
    L = bd.lit(B)
    N |= L & ~B
    if B & N:
        raise Contradiction
    return B, N, L


def is_contradiction(bd: Board, B: int, N: int, L: int) -> bool:
    for i in bits(B):
        if bd.sight[i] & B != (1 << i):
            return True
    U = bd.full & ~B & ~N
    for m, n, _, _ in bd.clues:
        b = pc(B & m)
        if b > n or b + pc(U & m) < n:
            return True
    for z in bits(bd.full & ~L):
        if bd.sight[z] & U == 0:
            return True
    return False


def basic_round(bd: Board, B: int, N: int, L: int) -> tuple[int, int, int]:
    """基本の読みを盤面全体へ同時に当てる。返すのは (数字で決まる電球, 数字で決まる置かない, 照らしで決まる電球)。

    - 数字: 足りた数字の残りの隣は置かない。残りの隣の数と足りない数が同じなら全部電球。
    - 照らし: まだ照らされていないマスを照らせる候補（自分を含め、見える範囲の未定のマス）が1つだけなら、そこが電球。
    """
    U = bd.full & ~B & ~N
    cB = cN = lB = 0
    for m, n, _, _ in bd.clues:
        u = U & m
        if not u:
            continue
        need = n - pc(B & m)
        if need == 0:
            cN |= u
        elif need == pc(u):
            cB |= u
    for z in bits(bd.full & ~L):
        c = bd.sight[z] & U
        if c and c & (c - 1) == 0:
            lB |= c
    return cB, cN, lB


def fix_basic(bd: Board, B: int, N: int, L: int, max_rounds: int | None = None, log: list | None = None,
              order: str = 'sim'):
    """基本の読みを止まるまで（または max_rounds 回）当てる。矛盾したら Contradiction。

    order='sim' は数字と照らしを同時に当てる（既定）。'clue_first' は数字で止まるまで数字だけを当ててから照らし、
    'light_first' はその逆（検査 A3 の変種。照らしで決まる電球の割合が変わる）。
    """
    rounds = 0
    while max_rounds is None or rounds < max_rounds:
        if is_contradiction(bd, B, N, L):
            raise Contradiction
        cB, cN, lB = basic_round(bd, B, N, L)
        if order == 'clue_first' and ((cB & ~B) or (cN & ~N)):
            lB = 0
        elif order == 'light_first' and (lB & ~B):
            cB = cN = 0
        newB = (cB | lB) & ~B
        newN = cN & ~N
        if not newB and not newN:
            break
        rounds += 1
        if log is not None:
            log.append({'clueB': pc(cB & ~B), 'clueN': pc(cN & ~N), 'lightB': pc(lB & ~B & ~cB)})
        B, N, L = normalize(bd, B | newB, N | newN)
    if is_contradiction(bd, B, N, L):
        raise Contradiction
    return B, N, L, rounds


def lookahead0(bd: Board, B: int, N: int, L: int, x: int):
    """1手の先読み（深さ0）: x に電球を置くと、照らされたマスに置けなくなるだけで矛盾するか。

    返すのは矛盾の種類の集合（'k' 数字が足りなくなる / 'l' 照らせないマスができる）と、
    'l' のとき x から最も近い照らせないマスまでのマンハッタン距離（無ければ None）。
    """
    sx = bd.sight[x]
    U = bd.full & ~B & ~N
    B2 = B | (1 << x)
    U2 = U & ~sx
    L2 = L | sx
    kinds = set()
    for m, n, _, _ in bd.clues:
        b = pc(B2 & m)
        if b > n or b + pc(U2 & m) < n:
            kinds.add('k')
            break
    dist = None
    xr, xc = bd.cells[x]
    for z in bits(bd.full & ~L2):
        if bd.sight[z] & U2 == 0:
            kinds.add('l')
            zr, zc = bd.cells[z]
            d = abs(zr - xr) + abs(zc - xc)
            dist = d if dist is None else min(dist, d)
    return kinds, dist


def lookahead_chain(bd: Board, B: int, N: int, x: int, v: int, max_depth: int) -> int | None:
    """連鎖の先読み: x を v（1 電球 / 0 置かない）と仮に決め、基本の読みを1回ずつ当てて、何回目で矛盾するか。

    0 回目（仮に決めて照らしを入れただけ）の矛盾は深さ0。max_depth 回まで当てても矛盾しなければ None。
    """
    try:
        if v:
            B2, N2, L2 = normalize(bd, B | (1 << x), N)
        else:
            B2, N2, L2 = normalize(bd, B, N | (1 << x))
    except Contradiction:
        return 0
    for d in range(0, max_depth + 1):
        if is_contradiction(bd, B2, N2, L2):
            return d
        if d == max_depth:
            break
        cB, cN, lB = basic_round(bd, B2, N2, L2)
        newB = (cB | lB) & ~B2
        newN = cN & ~N2
        if not newB and not newN:
            return None
        try:
            B2, N2, L2 = normalize(bd, B2 | newB, N2 | newN)
        except Contradiction:
            return d + 1
    return None


def human_solve(bd: Board, max_chain: int = 3, one_per_stall: bool = False,
                rng: random.Random | None = None, order: str = 'sim', split0: bool = True) -> dict:
    """人間向け解法器（読むモデル）。

    低い段から使い切り、止まった所（手詰まり）で次の段を使う。段の中では、言えることを盤面全体へ同時に当てる。
    段（tier）:
      basic 基本の読み（数字・照らし。fix_basic）
      k0    数字の先読み: ここに電球を置くと、照らされて置けなくなるマスのせいで、ある数字の電球が足りなくなる
      l0    照らしの先読み: ここに電球を置くと、照らせなくなるマス（候補がすべて照らされる）ができる
      c1〜  連鎖の先読み: 仮に置く（置かない）と決め、基本の読みを d 回（同時に）当てると矛盾する。最も浅い d だけを当てる
    split0=False は k0 と l0 を同じ段で当てる変種、one_per_stall=True は先読みの結論を1つずつ当てる変種（検査 A3）。
    """
    B, N, L = normalize(bd, 0, 0)
    stalls: list[dict] = []
    basic_log: list[dict] = []
    first_round = None
    first_fix = None
    while True:
        rlog: list[dict] = []
        try:
            B, N, L, _ = fix_basic(bd, B, N, L, log=rlog, order=order)
        except Contradiction:
            return {'status': 'contradiction'}
        if first_round is None:
            first_round = rlog[0] if rlog else {'clueB': 0, 'clueN': 0, 'lightB': 0}
            first_fix = pc(B | N)
        basic_log.extend(rlog)
        U = bd.full & ~B & ~N
        if U == 0:
            break
        decided_before = pc(B | N) / bd.n
        # 1手の先読み（深さ0）
        found = []
        for x in bits(U):
            kinds, dist = lookahead0(bd, B, N, L, x)
            if kinds:
                found.append((x, kinds, dist))
        if found:
            ks = [f for f in found if 'k' in f[1]]
            if split0 and ks:
                tier, use = 'k0', ks
            elif split0:
                tier, use = 'l0', found
            else:
                tier, use = ('l0' if any(f[1] == {'l'} for f in found) else 'k0'), found
            if one_per_stall:
                use = [rng.choice(use)]
            refuted = 0
            for x, _, _ in use:
                refuted |= 1 << x
            dists = [f[2] for f in use if f[2] is not None]
            stalls.append({'tier': tier, 'depth': 0, 'cells': len(use), 'cand': pc(U),
                           'mindist': min(dists) if dists else None,
                           'decided_before': decided_before})
            try:
                B, N, L = normalize(bd, B, N | refuted)
            except Contradiction:
                return {'status': 'contradiction'}
            continue
        # 連鎖の先読み
        res = []
        for x in bits(U):
            for v in (1, 0):
                d = lookahead_chain(bd, B, N, x, v, max_chain)
                if d is not None and d >= 1:
                    res.append((d, x, v))
        if not res:
            return {'status': 'needs-trial', 'stalls': stalls, 'decided': pc(B | N) / bd.n,
                    **base_features(bd, B, basic_log, first_round, first_fix)}
        best = min(r[0] for r in res)
        chosen = [r for r in res if r[0] == best]
        if one_per_stall:
            chosen = [rng.choice(chosen)]
        nb = nn = 0
        for _, x, v in chosen:
            if v:
                nn |= 1 << x  # 電球と仮定して矛盾 → 置かない
            else:
                nb |= 1 << x  # 置かないと仮定して矛盾 → 電球
        stalls.append({'tier': f'c{best}', 'depth': best, 'cells': len({c[1] for c in chosen}), 'cand': pc(U),
                       'mindist': None, 'decided_before': decided_before,
                       'bulb_side': sum(1 for c in chosen if c[2] == 0)})
        try:
            B, N, L = normalize(bd, B | nb, N | nn)
        except Contradiction:
            return {'status': 'contradiction'}
    if is_contradiction(bd, B, N, L):
        return {'status': 'contradiction'}
    return {'status': 'solved', 'solution': B, 'stalls': stalls,
            **base_features(bd, B, basic_log, first_round, first_fix)}


ENDGAME = 6


def stall_features(st: list[dict]) -> dict:
    """手詰まりの記録から分類に使う量を出す。一か所の気づき = 先読みで決まるマスが1〜2の手詰まり。"""
    f = {}
    f['n_k0'] = sum(1 for s in st if s['tier'] == 'k0')
    f['n_l0'] = sum(1 for s in st if s['tier'] == 'l0')
    f['n_c1'] = sum(1 for s in st if s['tier'] == 'c1')
    f['n_c2'] = sum(1 for s in st if s['depth'] >= 2)
    f['n_chain'] = f['n_c1'] + f['n_c2']
    f['n_la'] = len(st)
    f['max_depth'] = max((s['depth'] for s in st), default=-1)
    f['sharp_la'] = sum(1 for s in st if s['cells'] <= 2)
    f['sharp_l0'] = sum(1 for s in st if s['tier'] == 'l0' and s['cells'] <= 2)
    f['sharp_chain'] = sum(1 for s in st if s['depth'] >= 1 and s['cells'] <= 2)
    f['narrow'] = min((s['cells'] / s['cand'] for s in st), default=1.0)
    f['last_la_pos'] = max((s['decided_before'] for s in st), default=0.0)
    f['first_la_pos'] = min((s['decided_before'] for s in st), default=1.0)
    f['far_l0'] = sum(1 for s in st if s['tier'] == 'l0' and s['mindist'] is not None and s['mindist'] >= 3)
    # 終盤（未定のマスが ENDGAME 以下）の先読みは、残りを全部見渡せるので、レベルを分ける読みに数えない（記録だけ）
    real = [s for s in st if s['cand'] > ENDGAME]
    f['n_la_r'] = len(real)
    f['n_k0_r'] = sum(1 for s in real if s['tier'] == 'k0')
    f['n_l0_r'] = sum(1 for s in real if s['tier'] == 'l0')
    f['n_chain_r'] = sum(1 for s in real if s['depth'] >= 1)
    f['n_c2_r'] = sum(1 for s in real if s['depth'] >= 2)
    f['n_endgame'] = len(st) - len(real)
    order = {'k0': 1, 'l0': 2, 'c1': 3}
    f['top_tier'] = max((order.get(s['tier'], 4) for s in st), default=0)
    return f


def base_features(bd, B, basic_log, first_round, first_fix):
    clueB = sum(r['clueB'] for r in basic_log)
    lightB = sum(r['lightB'] for r in basic_log)
    return {
        'basic_rounds': len(basic_log),
        'clueB': clueB,
        'lightB': lightB,
        'entry': (first_round['clueB'] + first_round['clueN'] + first_round['lightB']) / bd.n if first_round else 0,
        'first_fix': first_fix / bd.n if first_fix is not None else 0,
    }


# ---------------------------------------------------------------------------
# 完全解法器（一意性の確かめ）


class NodeLimit(Exception):
    pass


def count_solutions(bd: Board, limit: int = 2, node_limit: int = 200_000) -> tuple[int, int, bool]:
    """解の数（limit まで）、調べた局面の数、打ち切ったか。"""
    nodes = 0
    found = 0

    def rec(B, N, L):
        nonlocal nodes, found
        nodes += 1
        if nodes > node_limit:
            raise NodeLimit
        try:
            B, N, L, _ = fix_basic(bd, B, N, L)
        except Contradiction:
            return
        U = bd.full & ~B & ~N
        if U == 0:
            found += 1
            return
        best = None
        bestc = 99
        for z in bits(bd.full & ~L):
            c = pc(bd.sight[z] & U)
            if c < bestc:
                bestc = c
                best = z
        cands = list(bits(bd.sight[best] & U))
        acc = 0
        for c in cands:
            if found >= limit:
                return
            try:
                B2, N2, L2 = normalize(bd, B | (1 << c), N | acc)
            except Contradiction:
                acc |= 1 << c
                continue
            rec(B2, N2, L2)
            acc |= 1 << c

    try:
        B, N, L = normalize(bd, 0, 0)
        rec(B, N, L)
    except NodeLimit:
        return found, nodes, True
    return found, nodes, False


# ---------------------------------------------------------------------------
# 生成


def make_blacks(H, W, density, sym, rng):
    g = [['.'] * W for _ in range(H)]
    for r in range(H):
        for c in range(W):
            if rng.random() < density:
                g[r][c] = '#'
                if sym:
                    g[H - 1 - r][W - 1 - c] = '#'
    return g


def generate(H: int, W: int, density: float, sym: bool, target: float, crit: str, seed: int,
             max_chain: int = 3):
    """1候補を作る。target は数字を残す黒いマスの割合の目安（ここまで外す）。

    crit='human': 外したあとも読むモデル（max_chain まで）で解けるときだけ外す。
    crit='human0': 外したあとも、連鎖の先読みを使わず（1手先の読みまでで）解けるときだけ外す。
    crit='unique': 外したあとも一意なら外す（推理だけで解けるかは問わない）。
    """
    rng = random.Random(seed)
    g = make_blacks(H, W, density, sym, rng)
    rows = [''.join(r) for r in g]
    bd = Board(rows)
    if bd.n == 0:
        return None, 'empty'
    order = list(range(bd.n))
    rng.shuffle(order)
    B = 0
    L = 0
    for i in order:
        if not (L >> i) & 1:
            B |= 1 << i
            L |= bd.sight[i]
    for r in range(H):
        for c in range(W):
            if g[r][c] == '#':
                k = 0
                for dr, dc in DIRS:
                    rr, cc = r + dr, c + dc
                    if (rr, cc) in bd.idx and (B >> bd.idx[(rr, cc)]) & 1:
                        k += 1
                g[r][c] = str(k)
    rows = [''.join(r) for r in g]
    bd = Board(rows)

    def ok(rows_):
        b = Board(rows_)
        if crit == 'human':
            return human_solve(b, max_chain=max_chain)['status'] == 'solved'
        if crit == 'human0':
            return human_solve(b, max_chain=0)['status'] == 'solved'
        cnt, _, cut = count_solutions(b)
        return cnt == 1 and not cut

    if not ok(rows):
        return None, 'not-unique-full'
    nums = [(r, c) for r in range(H) for c in range(W) if g[r][c].isdigit()]
    rng.shuffle(nums)
    keep = len(nums)
    for r, c in nums:
        if keep <= target * len(nums):
            break
        old = g[r][c]
        g[r][c] = '#'
        if ok([''.join(x) for x in g]):
            keep -= 1
        else:
            g[r][c] = old
    return [''.join(x) for x in g], 'ok'


def conditions():
    """巡回する生成条件。盤面 6〜10 の正方形と、7×10・8×10 の長方形。"""
    sizes = [(6, 6), (7, 7), (8, 8), (9, 9), (10, 10), (7, 10), (8, 10)]
    out = []
    for (H, W) in sizes:
        for density in (0.15, 0.2, 0.25, 0.3):
            for sym in (True, False):
                for target in (0.0, 0.3, 0.6):
                    out.append((H, W, density, sym, target))
    return out


def features(rows: list[str], max_chain: int = 3) -> dict:
    bd = Board(rows)
    cnt, nodes, cut = count_solutions(bd)
    f = {'H': bd.H, 'W': bd.W, 'whites': bd.n, 'blacks': bd.blacks, 'clues': len(bd.clues),
         'unique': cnt == 1 and not cut, 'exact_nodes': nodes, 'exact_cut': cut}
    f['unnumbered'] = (bd.blacks - len(bd.clues)) / bd.blacks if bd.blacks else 0
    f['zeros'] = sum(1 for _, n, _, _ in bd.clues if n == 0)
    f['bigclue'] = sum(1 for _, n, _, _ in bd.clues if n >= 3)
    hs = human_solve(bd, max_chain=max_chain)
    f['status'] = hs['status']
    st = hs.get('stalls', [])
    f['bulbs'] = pc(hs['solution']) if hs['status'] == 'solved' else None
    f.update(stall_features(st))
    for k in ('basic_rounds', 'clueB', 'lightB', 'entry', 'first_fix'):
        f[k] = hs.get(k)
    if f['bulbs']:
        f['light_share'] = f['lightB'] / f['bulbs']
    else:
        f['light_share'] = None
    f['stalls'] = st
    return f


def survey_worker(args):
    ci, cond, rep, crit = args
    H, W, density, sym, target = cond
    seed = (ci * 1000 + rep) * 4 + {'human': 0, 'unique': 1, 'human0': 2}[crit]
    t0 = time.time()
    rows, why = generate(H, W, density, sym, target, crit, seed)
    gen_t = time.time() - t0
    rec = {'ci': ci, 'rep': rep, 'crit': crit, 'seed': seed, 'H': H, 'W': W, 'density': density, 'sym': sym,
           'target': target, 'gen_time': gen_t, 'why': why}
    if rows is None:
        return rec
    rec['rows'] = rows
    t1 = time.time()
    rec['f'] = features(rows)
    rec['feat_time'] = time.time() - t1
    return rec


def cmd_survey(a):
    from multiprocessing import Pool
    conds = conditions()
    done = set()
    if os.path.exists(a.out):
        with open(a.out) as fh:
            for line in fh:
                r = json.loads(line)
                done.add((r['ci'], r['rep'], r['crit']))
    jobs = []
    for rep in range(a.reps_from, a.reps):
        for ci, cond in enumerate(conds):
            for crit in a.crit.split(','):
                if (ci, rep, crit) not in done:
                    jobs.append((ci, cond, rep, crit))
    t0 = time.time()
    with Pool(a.procs) as pool, open(a.out, 'a') as fh:
        for rec in pool.imap_unordered(survey_worker, jobs):
            fh.write(json.dumps(rec) + '\n')
            fh.flush()
            if a.deadline and time.time() - t0 > a.deadline:
                pool.terminate()
                break
    print(f'jobs {len(jobs)} elapsed {time.time() - t0:.1f}s', file=sys.stderr)


# ---------------------------------------------------------------------------
# 案ごとの分類（仮の境目。compare で比べる）


def size_ok(f, lo, hi):
    return lo <= max(f['H'], f['W']) <= hi


def pct(xs, ps=(10, 50, 90)):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return '-'
    out = []
    for p in ps:
        k = (len(xs) - 1) * p / 100
        lo = math.floor(k)
        hi = math.ceil(k)
        v = xs[lo] + (xs[hi] - xs[lo]) * (k - lo)
        out.append(f'{v:.2f}' if isinstance(v, float) and not v.is_integer() else f'{int(v)}' if float(v).is_integer() else f'{v:.2f}')
    return '/'.join(out)


# 規模の範囲は案に共通（隣と1つ重ねる。一辺は長い方）
SIZE = {1: (6, 7), 2: (7, 8), 3: (8, 9), 4: (9, 10), 5: (10, 10)}


def _ok(f):
    return f['status'] == 'solved' and f['unique']


def plan_A(f):
    """案A 先読みの回数だけ（読みの種類を問わない）。"""
    if not _ok(f):
        return None
    la = f['n_la_r']
    lv = []
    if la == 0:
        lv.append(1)
    if la == 1:
        lv.append(2)
    if 2 <= la <= 3:
        lv.append(3)
    if 4 <= la <= 6:
        lv.append(4)
    if la >= 7:
        lv.append(5)
    return pick(f, lv)


def plan_B(f):
    """案B 先読みの回数 × 数字の少なさ（数字の無い黒いマスの割合）。"""
    if not _ok(f):
        return None
    la, u = f['n_la_r'], f['unnumbered']
    lv = []
    if la == 0 and u < 0.5:
        lv.append(1)
    if la <= 1 and u >= 0.4:
        lv.append(2)
    if 2 <= la <= 3 and u >= 0.5:
        lv.append(3)
    if 4 <= la <= 6 and u >= 0.55:
        lv.append(4)
    if la >= 7 and u >= 0.55:
        lv.append(5)
    return pick(f, lv)


def plan_C(f):
    """案C 読みの種類を1つずつ足す: 基本 → 数字の先読み → 照らしの先読み → 連鎖の先読み → 連鎖を何か所も。"""
    if not _ok(f):
        return None
    lv = []
    k0, l0, ch, c2 = f['n_k0_r'], f['n_l0_r'], f['n_chain_r'], f['n_c2_r']
    if f['n_la_r'] == 0:
        lv.append(1)
    if k0 >= 1 and l0 == 0 and ch == 0:
        lv.append(2)
    if l0 >= 1 and ch == 0:
        lv.append(3)
    if 1 <= ch <= 2 and c2 == 0:
        lv.append(4)
    if ch >= 3 and f['max_depth'] <= 2:
        lv.append(5)
    return pick(f, lv)


def plan_D(f):
    """案D 読みの種類 × 入口の狭さ（解き始めの基本の読みで止まるまでに決まるマスの割合 first_fix）。"""
    if not _ok(f):
        return None
    lv = []
    k0, l0, ch, c2, e = f['n_k0_r'], f['n_l0_r'], f['n_chain_r'], f['n_c2_r'], f['first_fix']
    if f['n_la_r'] == 0 and f['entry'] >= 0.2:
        lv.append(1)
    if k0 >= 1 and l0 == 0 and ch == 0 and e <= 0.8:
        lv.append(2)
    if l0 >= 1 and ch == 0 and e <= 0.6:
        lv.append(3)
    if 1 <= ch <= 2 and c2 == 0 and e <= 0.5:
        lv.append(4)
    if ch >= 3 and f['max_depth'] <= 2 and e <= 0.4:
        lv.append(5)
    return pick(f, lv)


def plan_E(f):
    """案E 連鎖の先読みを使わない: 基本 → 数字の先読み → 照らしの先読み1か所 → 2〜3か所 → 4か所以上。"""
    if not _ok(f):
        return None
    if f['n_chain_r']:
        return 'unlisted'
    lv = []
    k0, l0 = f['n_k0_r'], f['n_l0_r']
    if f['n_la_r'] == 0:
        lv.append(1)
    if k0 >= 1 and l0 == 0:
        lv.append(2)
    if l0 == 1:
        lv.append(3)
    if 2 <= l0 <= 3:
        lv.append(4)
    if l0 >= 4:
        lv.append(5)
    return pick(f, lv)


def plan_F(f):
    """案F 先読みの深さ × 場所の数: 基本 → 1手先1か所 → 1手先を何か所も → 2手先1〜2か所 → 2手先3か所以上。"""
    if not _ok(f):
        return None
    lv = []
    la, ch, c2 = f['n_la_r'], f['n_chain_r'], f['n_c2_r']
    if la == 0:
        lv.append(1)
    if la == 1 and ch == 0:
        lv.append(2)
    if la >= 2 and ch == 0:
        lv.append(3)
    if 1 <= ch <= 2 and c2 == 0:
        lv.append(4)
    if ch >= 3 and f['max_depth'] <= 2:
        lv.append(5)
    return pick(f, lv)


# 案G の数字の無い黒いマスの割合の帯（上のレベルほど下げない。隣と重ねる）
UNNUMBERED_G = {1: (0.0, 0.5), 2: (0.3, 0.65), 3: (0.4, 0.8), 4: (0.45, 1.0), 5: (0.55, 1.0)}


def plan_G(f):
    """案G 案F × 数字の少なさ（数字の無い黒いマスの割合の帯を上のレベルほど下げない。合意のレベルの説明に合わせる）。"""
    lv = plan_F(f)
    if not isinstance(lv, int):
        return lv
    lo, hi = UNNUMBERED_G[lv]
    return lv if lo <= f['unnumbered'] <= hi else 'unlisted'


def plan_H(f):
    """案H 案C（読みの種類を1つずつ足す）× 数字の少なさ（案G と同じ帯）。"""
    lv = plan_C(f)
    if not isinstance(lv, int):
        return lv
    lo, hi = UNNUMBERED_G[lv]
    return lv if lo <= f['unnumbered'] <= hi else 'unlisted'


def pick(f, lv):
    lv = [x for x in lv if size_ok(f, *SIZE[x])]
    if not lv:
        return 'unlisted'
    return max(lv)


PLANS = {'A': plan_A, 'B': plan_B, 'C': plan_C, 'D': plan_D, 'E': plan_E, 'F': plan_F, 'G': plan_G, 'H': plan_H}


def canon(rows):
    """回転・反転の8通りのうち最小の文字列。"""
    g = [list(r) for r in rows]
    outs = []
    for _ in range(4):
        g = [list(r) for r in zip(*g[::-1])]
        outs.append('/'.join(''.join(r) for r in g))
        outs.append('/'.join(''.join(r[::-1]) for r in g))
    return min(outs)


def load(paths):
    """survey の JSONL と light_up_difficulty_climb.py の JSONL を読む（climb は crit を climb<max_chain> にする）。"""
    if isinstance(paths, str):
        paths = [paths]
    recs = []
    for path in paths:
        recs.extend(_load_one(path))
    return recs


def _load_one(path):
    recs = []
    with open(path) as fh:
        for line in fh:
            r = json.loads(line)
            if 'steps' in r and 'ci' not in r:
                r = {'ci': -1, 'rep': r['seed'], 'crit': 'climb%d' % r['max_chain'], 'seed': 10 ** 6 + r['seed'],
                     'H': r['H'], 'W': r['W'], 'density': r['density'], 'sym': r['sym'], 'target': -1, 'why': 'ok',
                     'rows': r['rows'], 'f': r['f'], 'climb_file': os.path.basename(path), 'climb_time': r['time']}
            if 'f' in r:
                r['f'].update(stall_features(r['f'].get('stalls', [])))  # 手詰まりの記録から数え直す
                recs.append(r)
    return recs


def spearman(xs, ys):
    n = len(xs)
    if n < 3:
        return float('nan')

    def rank(v):
        order = sorted(range(n), key=lambda i: v[i])
        r = [0.0] * n
        i = 0
        while i < n:
            j = i
            while j + 1 < n and v[order[j + 1]] == v[order[i]]:
                j += 1
            for k in range(i, j + 1):
                r[order[k]] = (i + j) / 2
            i = j + 1
        return r
    rx, ry = rank(xs), rank(ys)
    mx, my = statistics.mean(rx), statistics.mean(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    return num / den if den else float('nan')


def cmd_compare(a):
    recs = load(a.inp)
    print(f'candidates with features: {len(recs)}')
    # 状態
    st = {}
    for r in recs:
        f = r['f']
        key = f['status'] if f['unique'] else ('not-unique' if not f['exact_cut'] else 'cut')
        st[key] = st.get(key, 0) + 1
    print('status:', st)
    by_crit = {}
    for r in recs:
        by_crit.setdefault(r['crit'], {}).setdefault(r['f']['status'], 0)
        by_crit[r['crit']][r['f']['status']] += 1
    print('status by crit:', by_crit)
    plans = a.plans.split(',')
    for p in plans:
        fn = PLANS[p]
        print(f'\n=== plan {p}: {fn.__doc__.strip()}')
        levels = {}
        for r in recs:
            lv = fn(r['f'])
            r.setdefault('lv', {})[p] = lv
            levels.setdefault(lv, []).append(r)
        print('counts:', {k: len(v) for k, v in sorted(levels.items(), key=lambda kv: str(kv[0]))})
        keys = ['whites', 'unnumbered', 'n_la_r', 'n_k0_r', 'n_l0_r', 'n_chain_r', 'n_c2_r', 'n_endgame', 'sharp_la', 'light_share',
                'first_fix', 'entry', 'narrow', 'last_la_pos', 'bulbs', 'far_l0']
        print('| L | n | ' + ' | '.join(keys) + ' |')
        for lv in (1, 2, 3, 4, 5):
            rs = levels.get(lv, [])
            print(f'| {lv} | {len(rs)} | ' + ' | '.join(pct([x["f"][k] for x in rs]) for k in keys) + ' |')
        # 収率（全候補に対する割合、条件の内訳）
        total = len(recs)
        print('yield per level: ' + ', '.join(f'L{lv} {len(levels.get(lv, [])) / total:.3f}' for lv in (1, 2, 3, 4, 5)))
        # 収率と時間（E1）: 1候補の時間（生成＋特徴）と、1問あたりの候補の数
        tt = [x.get('gen_time', 0) + x.get('feat_time', 0) for x in recs if x['crit'] in ('human', 'unique', 'human0')]
        if tt:
            print('time per candidate (s) p50/p95: %s' % pct(tt, (50, 95)))
        for lv in (1, 2, 3, 4, 5):
            rs = levels.get(lv, [])
            byc = {}
            for x in rs:
                byc[x['crit']] = byc.get(x['crit'], 0) + 1
            print(f'  L{lv} by crit {byc}  candidates per problem {total / len(rs):.1f}' if rs else f'  L{lv} none')
        # 重複（E3）: 回転・反転で正規化した盤面のキー
        seen = {}
        dup = 0
        for lv in (1, 2, 3, 4, 5):
            for x in levels.get(lv, []):
                k = canon(x['rows'])
                if k in seen:
                    dup += 1
                seen[k] = lv
        print(f'  duplicates (rotation/reflection, across levels): {dup}')
        # 同じ規模での分かれ方（B2）
        for s in (7, 8, 9, 10):
            parts = []
            for lv in (1, 2, 3, 4, 5):
                rs = [x for x in levels.get(lv, []) if max(x['f']['H'], x['f']['W']) == s]
                if rs:
                    parts.append(f'L{lv} n={len(rs)} la={pct([x["f"]["n_la_r"] for x in rs], (50,))} '
                                 f'ch={pct([x["f"]["n_chain_r"] for x in rs], (50,))} '
                                 f'ls={pct([x["f"]["light_share"] for x in rs], (50,))} '
                                 f'u={pct([x["f"]["unnumbered"] for x in rs], (50,))}')
            print(f'  size {s}: ' + '; '.join(parts))
        cl = [r for r in recs if isinstance(r['lv'][p], int)]
        if cl:
            print('spearman(level, side)=%.2f  (level, whites)=%.2f  (level, bulbs)=%.2f' % (
                spearman([r['lv'][p] for r in cl], [max(r['f']['H'], r['f']['W']) for r in cl]),
                spearman([r['lv'][p] for r in cl], [r['f']['whites'] for r in cl]),
                spearman([r['lv'][p] for r in cl], [r['f']['bulbs'] for r in cl])))
        # E2: 生成条件の内訳
        for lv in (1, 2, 3, 4, 5):
            rs = levels.get(lv, [])
            if not rs:
                continue
            tg = {}
            for x in rs:
                k = f"t{x['target']}/{x['crit'][0]}"
                tg[k] = tg.get(k, 0) + 1
            dn = {}
            for x in rs:
                dn[x['density']] = dn.get(x['density'], 0) + 1
            print(f'  L{lv} gen: target/crit {tg} density {dn}')
    # 特徴どうしの相関（B4。解けた一意の候補）
    ok = [r for r in recs if r['f']['status'] == 'solved' and r['f']['unique']]
    feats = ['n_la_r', 'n_k0_r', 'n_l0_r', 'n_chain_r', 'light_share', 'unnumbered', 'first_fix', 'entry', 'whites', 'bulbs']
    print('\nSpearman among solved-unique candidates (n=%d)' % len(ok))
    print('| | ' + ' | '.join(feats) + ' |')
    for f1 in feats:
        print(f'| {f1} | ' + ' | '.join('%.2f' % spearman([r['f'][f1] or 0 for r in ok], [r['f'][f2] or 0 for r in ok]) for f2 in feats) + ' |')
    if a.dump:
        with open(a.dump, 'w') as fh:
            json.dump([{'seed': r['seed'], 'crit': r['crit'], 'rows': r['rows'], 'lv': r['lv']} for r in recs], fh)


# ---------------------------------------------------------------------------
# 素朴な解き方（試すモデル）


def naive_play(rows, policy: str, rng: random.Random, budget_factor: float, assist: str = 'full') -> dict:
    """1手ずつの試し置きと戻し。

    合意した補助のもとで見える手だけを打つ: まだ照らされていないマスに電球を置く。assist='full' では、
    ちょうど（薄い表示）か多すぎ（赤）の数字の隣にも置かない。取り消しの手（電球を外す）は、行き詰まったときの
    待った（直前に置いた電球を外す）だけ。行き詰まり = 打てる手が無いのに解けていない。
    policy='random' は打てる手から無作為、'greedy' はまだ照らされていないマスを最も多く照らす手（同点は無作為）。
    手数の上限は「置く・外す」の合計で、解の電球の数 × budget_factor。
    """
    bd = Board(rows)
    clues = bd.clues

    def legal_moves(B, L):
        m = bd.full & ~L & ~B
        if assist == 'full':
            for cm, n, _, _ in clues:
                if pc(B & cm) >= n:
                    m &= ~cm
        return m

    def solved(B, L):
        if L != bd.full:
            return False
        for cm, n, _, _ in clues:
            if pc(B & cm) != n:
                return False
        return True

    target = None
    hs = human_solve(bd, max_chain=6)
    nb = pc(hs['solution']) if hs['status'] == 'solved' else max(1, bd.n // 4)
    budget = int(nb * budget_factor)
    moves = 0
    undos = 0
    stack = []  # (B, L, remaining_moves list)

    def order(B, L, m):
        xs = list(bits(m))
        rng.shuffle(xs)
        if policy == 'greedy':
            xs.sort(key=lambda x: -pc(bd.sight[x] & ~L))
        return xs

    B, L = 0, 0
    first_try = None
    stack.append([B, L, order(B, L, legal_moves(B, L))])
    while True:
        B, L, rest = stack[-1]
        if solved(B, L):
            return {'solved': True, 'moves': moves, 'undos': undos, 'ratio': moves / nb,
                    'first_try': first_try if first_try is not None else True}
        if moves >= budget:
            return {'solved': False, 'moves': moves, 'undos': undos, 'ratio': moves / nb,
                    'first_try': False if first_try is None else first_try}
        if not rest:
            # 行き詰まり: 待ったで直前の電球を外す
            if first_try is None:
                first_try = False
            stack.pop()
            if not stack:
                return {'solved': False, 'moves': moves, 'undos': undos, 'ratio': moves / nb, 'first_try': False,
                        'exhausted': True}
            moves += 1
            undos += 1
            continue
        x = rest.pop(0)
        B2 = B | (1 << x)
        L2 = L | bd.sight[x]
        moves += 1
        stack.append([B2, L2, order(B2, L2, legal_moves(B2, L2))])


def guess_play(rows, rng: random.Random, budget_factor: float) -> dict:
    """基本の読み＋当てずっぽうの試し置き: 基本の読み（数字・照らし）で止まるまで進め、止まったら未定のマスに
    無作為に電球を仮に置く。基本の読みで矛盾が見えたら、最後の仮置きまで戻してそのマスに印（置かない）を付ける。
    先読みをしない遊び方で、上のレベルほど当てずっぽうと戻しが増えるかを見る。
    手数の上限は「仮置き・戻し」の合計で、解の電球の数 × budget_factor。
    """
    bd = Board(rows)
    hs = human_solve(bd, max_chain=6)
    nb = pc(hs['solution']) if hs['status'] == 'solved' else max(1, bd.n // 4)
    budget = int(nb * budget_factor)
    guesses = undos = 0
    stack = []  # (B, N, x) 仮置きの前の状態と置いたマス
    B, N, L = normalize(bd, 0, 0)
    while True:
        try:
            B, N, L, _ = fix_basic(bd, B, N, L)
            U = bd.full & ~B & ~N
            if U == 0:
                return {'solved': True, 'moves': guesses + undos, 'undos': undos, 'guesses': guesses,
                        'ratio': (guesses + undos) / nb, 'first_try': undos == 0}
            if guesses + undos >= budget:
                return {'solved': False, 'moves': guesses + undos, 'undos': undos, 'guesses': guesses,
                        'ratio': (guesses + undos) / nb, 'first_try': False}
            x = rng.choice(list(bits(U)))
            stack.append((B, N, x))
            guesses += 1
            B, N, L = normalize(bd, B | (1 << x), N)
        except Contradiction:
            while True:
                if not stack:
                    return {'solved': False, 'moves': guesses + undos, 'undos': undos, 'guesses': guesses,
                            'ratio': (guesses + undos) / nb, 'first_try': False, 'exhausted': True}
                B0, N0, x = stack.pop()
                undos += 1
                try:
                    B, N, L = normalize(bd, B0, N0 | (1 << x))
                    break
                except Contradiction:
                    continue


def cmd_naive(a):
    data = json.load(open(a.dump))
    rng0 = random.Random(a.seed)
    out = {}
    for lv in (1, 2, 3, 4, 5):
        rs = [d for d in data if d['lv'].get(a.plan) == lv]
        rng0.shuffle(rs)
        rs = rs[:a.per_level]
        for policy in a.policies.split(','):
            res = []
            for i, d in enumerate(rs):
                for t in range(a.tries):
                    rng = random.Random(a.seed * 7919 + d['seed'] * 31 + t)
                    if policy == 'guess':
                        res.append(guess_play(d['rows'], rng, a.budget))
                    else:
                        res.append(naive_play(d['rows'], policy, rng, a.budget, a.assist))
            n = len(res)
            if not n:
                continue
            solved = [r for r in res if r['solved']]
            out[(lv, policy)] = res
            print(f'L{lv} {policy:6s} problems={len(rs)} runs={n} first_try={sum(1 for r in res if r["solved"] and r["first_try"]) / n:.2f} '
                  f'solved={len(solved) / n:.2f} ratio(solved)={pct([r["ratio"] for r in solved])} '
                  f'undos(all)={pct([r["undos"] for r in res])}')


# ---------------------------------------------------------------------------
# 数え方の変種（A3）


def variant_features(rows, variant: str, seed: int = 0):
    """数え方の変種で特徴を測り直す（検査 A3）。"""
    if variant == 'transpose':
        return features([''.join(rows[r][c] for r in range(len(rows))) for c in range(len(rows[0]))])
    if variant == 'rot180':
        return features([r[::-1] for r in rows[::-1]])
    global ENDGAME
    if variant.startswith('endgame'):
        f = features(rows)
        old = ENDGAME
        ENDGAME = int(variant[len('endgame'):])
        try:
            f.update(stall_features(f['stalls']))
        finally:
            ENDGAME = old
        return f
    bd = Board(rows)
    f = features(rows)
    if variant == 'one_per_stall':
        hs = human_solve(bd, one_per_stall=True, rng=random.Random(seed))
    elif variant in ('clue_first', 'light_first'):
        hs = human_solve(bd, order=variant)
    elif variant == 'merge0':
        hs = human_solve(bd, split0=False)
    else:
        raise ValueError(variant)
    f['status'] = hs['status']
    f.update(stall_features(hs.get('stalls', [])))
    if hs['status'] == 'solved':
        f['light_share'] = (hs['lightB'] / f['bulbs']) if f['bulbs'] else 0
        f['first_fix'] = hs['first_fix']
        f['entry'] = hs['entry']
    return f


def cmd_variants(a):
    data = json.load(open(a.dump))
    rng = random.Random(a.seed)
    for p in a.plans.split(','):
        fn = PLANS[p]
        cl = [d for d in data if isinstance(d['lv'].get(p), int)]
        rng.shuffle(cl)
        cl = cl[:a.n]
        print(f'plan {p}: n={len(cl)}')
        for v in a.variants.split(','):
            changed = 0
            two = 0
            moves = {}
            for d in cl:
                f2 = variant_features(d['rows'], v, seed=d['seed'])
                f2['unique'] = True
                lv2 = fn(f2)
                lv = d['lv'][p]
                if lv2 != lv:
                    changed += 1
                    if not isinstance(lv2, int) or abs(lv2 - lv) >= 2:
                        two += 1
                    moves[f'{lv}->{lv2}'] = moves.get(f'{lv}->{lv2}', 0) + 1
            print(f'  {v}: changed {changed}/{len(cl)}  (2+ or out {two})  {moves}')


# ---------------------------------------------------------------------------
# 移植の期待値


def cmd_extra(a):
    """資料に書いた、compare の表に無い集計（調査の中で一時に数えたものをここにまとめた）。

    --inp は survey と light_up_difficulty_climb.py の JSONL（compare と同じ）。survey の候補（crit が human・unique・
    human0）を「無作為の候補」、そのうち H = W を「正方形」とする。--dump は compare の --dump（1つずつ当てる変種の標本用）。
    """
    recs = load(a.inp)
    rand = [r for r in recs if r['crit'] in ('human', 'unique', 'human0')]
    climbs = [r for r in recs if r['crit'].startswith('climb')]
    sq = [r for r in rand if r['H'] == r['W']]
    print(f'random candidates {len(rand)}  square {len(sq)}  climbs {len(climbs)}')

    # 1候補の時間（E1）
    tt = sorted(r['gen_time'] + r['feat_time'] for r in rand)
    print('\n[time] gen+features per candidate (s): mean %.4f p50 %.4f p95 %.4f max %.3f' % (
        statistics.mean(tt), tt[len(tt) // 2], tt[int(len(tt) * 0.95)], tt[-1]))

    # 終盤の線の根拠: 照らしの先読み（l0）の手詰まりで、未定のマスの数
    c = [st['cand'] for r in rand for st in r['f']['stalls'] if st['tier'] == 'l0']
    print(f'\n[endgame] l0 stalls {len(c)}  undecided cells 10/50/90 {pct(c)}  share <= {ENDGAME}: '
          f'{sum(1 for x in c if x <= ENDGAME) / len(c):.2f}')

    # 天井（D2）: 無作為の 10×10
    r10 = [r for r in sq if r['H'] == 10]
    print(f'\n[random10] 10x10 {len(r10)}  n_la_r 50/90/99/max {pct([r["f"]["n_la_r"] for r in r10], (50, 90, 99, 100))}'
          f'  n_chain_r {pct([r["f"]["n_chain_r"] for r in r10], (50, 90, 99, 100))}')

    # 天井（D2）: 山登り
    groups = {}
    for r in climbs:
        groups.setdefault(r['climb_file'], []).append(r)
    for name, rs in sorted(groups.items()):
        lv = {}
        for r in rs:
            k = str(plan_H(r['f']))
            lv[k] = lv.get(k, 0) + 1
        print(f'[climb] {name} n={len(rs)} n_la_r 10/50/90/max {pct([r["f"]["n_la_r"] for r in rs], (10, 50, 90, 100))} '
              f'n_chain_r {pct([r["f"]["n_chain_r"] for r in rs], (10, 50, 90, 100))} '
              f'n_c2_r max {max(r["f"]["n_c2_r"] for r in rs)} n_l0_r max {max(r["f"]["n_l0_r"] for r in rs)} '
              f'unnumbered {pct([r["f"]["unnumbered"] for r in rs])} H-levels {lv} '
              f'time p50/p90 {pct([r["climb_time"] for r in rs], (50, 90))}')

    # 推論の種類（B5）: 案H の各レベルで、各読みが要る問題の割合（山登りを含む）
    by = {}
    for r in recs:
        lv = plan_H(r['f'])
        if isinstance(lv, int):
            by.setdefault(lv, []).append(r['f'])
    print('\n[B5] | L | n | k0 | l0 | c1 | c2+ | endgame | bulb-side chain |')
    for lv in (1, 2, 3, 4, 5):
        fs = by.get(lv, [])
        if not fs:
            continue

        def share(fn):
            return '%.2f' % (sum(1 for f in fs if fn(f)) / len(fs))
        print(f"| {lv} | {len(fs)} | {share(lambda f: f['n_k0_r'] > 0)} | {share(lambda f: f['n_l0_r'] > 0)} | "
              f"{share(lambda f: f['n_chain_r'] - f['n_c2_r'] > 0)} | {share(lambda f: f['n_c2_r'] > 0)} | "
              f"{share(lambda f: f['n_endgame'] > 0)} | "
              f"{share(lambda f: any(st.get('bulb_side', 0) > 0 and st['cand'] > ENDGAME for st in f['stalls']))} |")

    # 正方形だけの案H
    sby = {}
    for r in sq:
        lv = plan_H(r['f'])
        if isinstance(lv, int):
            sby.setdefault(lv, []).append(r)
    keys = ['whites', 'unnumbered', 'n_la_r', 'n_chain_r', 'n_c2_r', 'entry', 'first_fix', 'narrow', 'bulbs']
    print('\n[square] plan H on square random candidates')
    for lv in (1, 2, 3, 4, 5):
        rs = sby.get(lv, [])
        if rs:
            print(f'  L{lv} n={len(rs)} candidates/problem {len(sq) / len(rs):.0f} ' +
                  ' '.join(f"{k}={pct([x['f'][k] for x in rs])}" for k in keys))
    for r in sorted(sby.get(5, []), key=lambda r: (r['f']['n_chain_r'], r['f']['n_la_r'], r['crit'], r['seed'])):
        f = r['f']
        print(f"  L5 {r['crit']}:{r['seed']} {f['H']}x{f['W']} la={f['n_la_r']} k0={f['n_k0_r']} l0={f['n_l0_r']} "
              f"chain={f['n_chain_r']} c2={f['n_c2_r']} u={f['unnumbered']:.2f} entry={f['entry']:.2f}")

    # 3手先が要る問題（正方形）
    c2 = [r for r in sq if r['f']['n_c2_r'] >= 1 and r['f']['max_depth'] <= 2]
    c2t = [r for r in c2 if r['H'] == 10]
    print(f'\n[c2] square with 3-step read {len(c2)}  of which 10x10 {len(c2t)}  and unnumbered>=0.55 '
          f'{sum(1 for r in c2t if r["f"]["unnumbered"] >= 0.55)}')

    # 2手先の数と作業量（正方形 10×10 で2手先が要る候補）
    cw = [r for r in r10 if r['f']['n_chain_r'] >= 1 and r['f']['max_depth'] <= 2]
    ch = [r['f']['n_chain_r'] for r in cw]
    print(f'\n[chain_vs_work] 10x10 square with chain {len(cw)}  spearman(chain, bulbs) '
          f'{spearman(ch, [r["f"]["bulbs"] for r in cw]):.2f}  (chain, whites) {spearman(ch, [r["f"]["whites"] for r in cw]):.2f}')
    for lo, hi in ((1, 2), (3, 99)):
        g = [r for r in cw if lo <= r['f']['n_chain_r'] <= hi]
        print(f'  chain {lo}-{hi}: n={len(g)} bulbs {pct([r["f"]["bulbs"] for r in g])} '
              f'whites {pct([r["f"]["whites"] for r in g])} narrow {pct([r["f"]["narrow"] for r in g])}')

    # 1つずつ当てたときの増減（案H の分類済みから、(crit, seed) 順に並べて乱数 2 で 200問）
    if a.dump:
        data = json.load(open(a.dump))
        cl = sorted((d for d in data if isinstance(d['lv'].get('H'), int)), key=lambda d: (d['crit'], d['seed']))
        random.Random(2).shuffle(cl)
        cl = cl[:a.n]
        dec = inc = dec_la = 0
        for d in cl:
            f = features(d['rows'])
            f2 = variant_features(d['rows'], 'one_per_stall', seed=d['seed'])
            dec += f2['n_chain_r'] < f['n_chain_r']
            inc += f2['n_chain_r'] > f['n_chain_r']
            dec_la += f2['n_la_r'] < f['n_la_r']
        print(f'\n[one_per_stall] n={len(cl)} chain decreased {dec} increased {inc}  n_la_r decreased {dec_la}')


def cmd_expected(a):
    """生成条件の巡回から seed を選び、生成の結果と特徴・分類を書き出す。TS の移植で同じ値になることを確かめる。"""
    conds = conditions()
    out = {'generator': 'light_up_difficulty.generate（crit を human・unique・human0 の順に巡回、max_chain=3）',
           'plan': a.plan, 'endgame': ENDGAME, 'unnumbered_bands': UNNUMBERED_G, 'size_ranges': SIZE, 'cases': []}
    fn = PLANS[a.plan]
    crits = ('human', 'unique', 'human0')
    for k in range(a.n):
        ci = (k * 7) % len(conds)
        H, W, density, sym, target = conds[ci]
        seed = 900000 + k
        crit = crits[k % 3]
        rows, why = generate(H, W, density, sym, target, crit, seed)
        case = {'seed': seed, 'H': H, 'W': W, 'density': density, 'sym': sym, 'target': target, 'crit': crit,
                'why': why}
        if rows:
            f = features(rows)
            bd = Board(rows)
            cnt, nodes, cut = count_solutions(bd)
            case.update({'rows': rows, 'solutions': cnt, 'exact_nodes': nodes, 'exact_cut': cut,
                         'level': fn(f),
                         'features': {k2: f[k2] for k2 in ('status', 'bulbs', 'clues', 'unnumbered', 'n_la', 'n_k0',
                                                            'n_l0', 'n_c1', 'n_c2', 'max_depth', 'sharp_la',
                                                            'n_la_r', 'n_k0_r', 'n_l0_r', 'n_chain_r', 'n_c2_r',
                                                            'light_share', 'first_fix', 'entry', 'basic_rounds',
                                                            'clueB', 'lightB')},
                         'stalls': [{k2: s[k2] for k2 in ('tier', 'depth', 'cells', 'cand')} for s in f['stalls']]})
        out['cases'].append(case)
    # 分析だけの期待値: compare --dump の問題から、レベルごとに数問（seed 順）。生成の移植と別に、読むモデルと分類の移植を確かめる
    out['analysis_cases'] = []
    if a.dump:
        data = json.load(open(a.dump))
        for lv in (1, 2, 3, 4, 5):
            rs = sorted((d for d in data if d['lv'].get(a.plan) == lv), key=lambda d: (d['crit'], d['seed']))
            for d in rs[:a.per_level]:
                f = features(d['rows'])
                out['analysis_cases'].append({
                    'source': f"{d['crit']}:{d['seed']}", 'rows': d['rows'], 'level': fn(f),
                    'features': {k2: f[k2] for k2 in ('status', 'bulbs', 'unnumbered', 'n_la_r', 'n_k0_r', 'n_l0_r',
                                                       'n_chain_r', 'n_c2_r', 'max_depth', 'first_fix', 'entry')},
                    'stalls': [{k2: s[k2] for k2 in ('tier', 'depth', 'cells', 'cand')} for s in f['stalls']]})
    with open(a.out, 'w') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print('wrote', a.out, len(out['cases']), len(out['analysis_cases']))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    s = sp.add_parser('survey')
    s.add_argument('--out', required=True)
    s.add_argument('--reps', type=int, default=2)
    s.add_argument('--reps-from', type=int, default=0)
    s.add_argument('--crit', default='human,unique')
    s.add_argument('--procs', type=int, default=4)
    s.add_argument('--deadline', type=float, default=0)
    c = sp.add_parser('compare')
    c.add_argument('--inp', required=True, nargs='+')
    c.add_argument('--plans', default='A,B,C,D,E,F,G,H')
    c.add_argument('--dump')
    n = sp.add_parser('naive')
    n.add_argument('--dump', required=True)
    n.add_argument('--plan', default='C')
    n.add_argument('--per-level', type=int, default=20)
    n.add_argument('--tries', type=int, default=3)
    n.add_argument('--budget', type=float, default=5)
    n.add_argument('--assist', default='full')
    n.add_argument('--seed', type=int, default=1)
    n.add_argument('--policies', default='random,greedy,guess')
    v = sp.add_parser('variants')
    v.add_argument('--dump', required=True)
    v.add_argument('--plans', default='C,E')
    v.add_argument('--variants', default='one_per_stall,merge0,clue_first,light_first,transpose,rot180')
    v.add_argument('--n', type=int, default=80)
    v.add_argument('--seed', type=int, default=2)
    x = sp.add_parser('extra')
    x.add_argument('--inp', required=True, nargs='+')
    x.add_argument('--dump')
    x.add_argument('--n', type=int, default=200)
    e = sp.add_parser('expected')
    e.add_argument('--out', required=True)
    e.add_argument('--plan', default='H')
    e.add_argument('--n', type=int, default=30)
    e.add_argument('--dump')
    e.add_argument('--per-level', type=int, default=4)
    a = ap.parse_args()
    {'survey': cmd_survey, 'compare': cmd_compare, 'naive': cmd_naive, 'variants': cmd_variants, 'extra': cmd_extra,
     'expected': cmd_expected}[a.cmd](a)


if __name__ == '__main__':
    main()
