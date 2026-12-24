#!/usr/bin/env python3
"""テントと木（ゲーム ID tents）の難易度の観点の調査コード。

`/add-puzzle` の調査で、難易度のつまみの案と盤面の大きさを比べるために書いた。標準ライブラリだけを使い、
seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。採った案はゲームのコードへ移し、
移植の期待値 `tents_difficulty.expected.json` と突き合わせる。

盤面: n×n。マスは行 × n + 列の番号で、集合は int のビットで持つ。

読むモデル（低い段から使い切り、止まった所（手詰まり）で次の段を使う。段の中では盤面全体へ同時に当てる）
  正確な定義は難易度の資料 §2.2。
  B   基本          そろった行・列の残りは草、残り全部がテント、テントのまわりは草、隣にテントが無い木の張れる所が1つ
  P   組            どのテントがどの木のものかを、決まる所から順に決める
  A   1手先と並べ方  木の張れる所を全部ふさぐマスは草。1つの行・列の、くっつかずに張れる数の余裕
  R1  1行と組        1つの行・列で、テントの数を、必ずそこに張る木・そこに届く木と合わせる（並べ方も込み）
  R2  2行の数え      続く2つの行・列をまとめて、張れる数の余裕と、木の本数を数える
  R3  3行以上の数え  続く3つ以上の行・列をまとめて、木の本数を数える
  W   2行の並べ方    続く2つの行・列の並べ方をすべて、木の組と合わせて調べる
  C1  2手先          張る（張らない）と決めて、基本と組の読みを1回進めると行き詰まる
  C2・C3             同じく2回・3回（出題しない）

コマンド（<D> はこのファイルのあるディレクトリ）
  survey    生成条件を巡回して候補を作り、特徴を JSONL に書く
  check     読みの正しさを、読みを使わない数え上げと突き合わせる
  compare   JSONL を読み、案ごとに分類して検査の量を表にする
  sizes     大きさごとの、要る読みと手詰まり
  climb     木とテントを動かして読みを重くし、天井を測る
  naive     素朴な解き方（検査 D1）
  variants  数え方の変種でレベルが変わる割合（検査 A3）
  weight    読みの重さ（2手先で追うマス、2行の並べ方の数）
  quality   重複・近い問題・帯の端・系統の相関
  old       前の案H（まとめて数える読みが無い分類）の問題が、今のどの段で解けるか
  pick      代表・境界・異常な問題を抜く
  boards    独立の確かめに渡す盤面を書き出す
  expected  採った案の移植の期待値を書き出す

調査の数値の再現（1コアで1本 1〜4分）
  a: 案の比べ（無作為の候補 288,000）
    survey --out a1 --size 6 7 8 --reps 4000 --seed0 50000000000
    survey --out a2 --size 9 --reps 4000 --seed0 50000000000
    survey --out a3 --size 10 --reps 4000 --seed0 50000000000
    survey --out a4 --size 10 --reps 4000 --seed0 60000000000
  b: レベル4・5の補い（10×10 の 576,000 候補。R2 より浅い問題は書き出さない）
    survey --out b1 --size 10 --reps 12000 --seed0 110000000000 --min-top 4
    （b2〜b4 は seed0 を 120000000000・130000000000・140000000000 にする）
  c: レベル2・3の補い（8×8 と 9×9 の各 192,000 候補）
    survey --out c1 --size 8 --reps 8000 --seed0 70000000000 --min-top 1
    survey --out c2 --size 8 --reps 8000 --seed0 80000000000 --min-top 1
    survey --out c3 --size 9 --reps 8000 --seed0 70000000000 --min-top 1
    survey --out c4 --size 9 --reps 8000 --seed0 80000000000 --min-top 1
  d: 大きさの比べ
    survey --out d1 --size 5 6 7 8 9 --reps 1000 ／ --out d2 --size 10 11 --reps 1000 ／ --out d3 --size 12 --reps 1000 ／ --out d4 --size 14 --reps 500
  compare --inp a1 a2 a3 a4 --detail ［--plan …］［--sizes 重ねて広げる 早く広げる 全部8 全部10］、compare --inp b1 b2 b3 b4 --plan I
  sizes --inp d1 d2 d3 d4 ／ climb --size 6 7 8 9 10 11 12
  naive・variants・quality・pick・boards・expected は --inp に a・b・c の12本を渡す
  weight --inp（a・b・c の12本）--level 5 ／ weight --inp b1 b2 b3 b4
  check --size 5 6 7 8 --reps 300 ／ check --size 9 10 --reps 300 --seed0 5
"""
from __future__ import annotations

import argparse
import functools
import json
import random
import statistics
import sys
import time

TIERS = ("B", "P", "A", "R1", "R2", "R3", "W", "C1", "C2", "C3")
B, P, A, R1, R2, R3, W, C1, C2, C3 = range(10)
PAIR_TIERS = (P, R1, R2, R3, W)


class Contradiction(Exception):
    pass


def bits(m):
    while m:
        b = m & -m
        yield b.bit_length() - 1
        m ^= b


class Geometry:
    cache: dict = {}

    def __new__(cls, n):
        if n not in cls.cache:
            g = object.__new__(cls)
            g.build(n)
            cls.cache[n] = g
        return cls.cache[n]

    def build(self, n):
        self.n = n
        self.full = (1 << n * n) - 1
        self.orth, self.near = [], []
        for i in range(n * n):
            r, c = divmod(i, n)
            o = k = 0
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if (a or b) and 0 <= r + a < n and 0 <= c + b < n:
                        j = 1 << (r + a) * n + c + b
                        k |= j
                        if not (a and b):
                            o |= j
            self.orth.append(o)
            self.near.append(k)
        idx = [[r * n + c for c in range(n)] for r in range(n)]
        idx += [[r * n + c for r in range(n)] for c in range(n)]
        self.line_cells = idx
        self.lines = [sum(1 << i for i in l) for l in idx]


@functools.lru_cache(maxsize=None)
def room(columns):
    """幅2までの帯で、テントを張れる最大の数。columns は、張れるマスのある列（帯に沿った番号）のビット。

    幅2の帯では、番号の差が1以下のマスどうしは必ずくっつき、差が2以上なら決してくっつかない。
    だから、端から「2列ひとまとまり」を取っていった数が、張れる最大の数になる。
    """
    c = 0
    while columns:
        b = columns & -columns
        c += 1
        columns &= ~(b | b << 1)
    return c


class Puzzle:
    def __init__(self, n, trees, nums, answer=0):
        self.g = Geometry(n)
        self.n, self.trees, self.nums, self.answer = n, trees, nums, answer
        self.tree_list = list(bits(trees))
        cand = 0
        for t in self.tree_list:
            cand |= self.g.orth[t]
        self.cand = cand & ~trees
        self.N0 = self.g.full & ~self.cand  # 木と、木の上下左右でないマス
        self.band_list = {}
        self.unknown = ()  # 知らない読み（数え方の変種でだけ使う）

    @classmethod
    def of(cls, n, trees, tents):
        g = Geometry(n)
        return cls(n, trees, [(l & tents).bit_count() for l in g.lines], tents)

    # ---- 状態の整え方と、見れば分かる矛盾 -------------------------------------

    def normalize(self, T, N):
        """テントのまわり8マスは張れない。"""
        for i in bits(T):
            N |= self.g.near[i]
        if T & N:
            raise Contradiction
        return T, N

    def check(self, T, N):
        for l, m in zip(self.g.lines, self.nums):
            a = (l & T).bit_count()
            if a > m or a + (l & ~T & ~N).bit_count() < m:
                raise Contradiction
        for t in self.tree_list:
            if not self.g.orth[t] & ~N:
                raise Contradiction

    # ---- 組 -----------------------------------------------------------------

    def ties(self, T, N, limit=99):
        """組の決まりを、余りから順に同時に決める。

        返すのは (すんだ木, 組の決まったテント, 張れる所が1つの木のテント)。limit は回数の上限。
        """
        orth, trees = self.g.orth, self.trees
        done = tied = 0
        forced = 0
        for _ in range(limit):
            pairs = {}
            forced = 0
            for i in bits(T & ~tied):
                a = orth[i] & trees & ~done
                if not a:
                    raise Contradiction
                if a & (a - 1) == 0:
                    if pairs.get(a, 1 << i) != 1 << i:
                        raise Contradiction
                    pairs[a] = 1 << i
            for t in self.tree_list:
                if done >> t & 1:
                    continue
                o = orth[t] & ~N & ~tied
                if not o:
                    raise Contradiction
                if o & (o - 1) == 0:
                    if o & T:
                        if pairs.get(1 << t, o) != o:
                            raise Contradiction
                        pairs[1 << t] = o
                    else:
                        forced |= o
            if not pairs:
                break
            used = 0
            for a, i in pairs.items():
                if used & i:
                    raise Contradiction
                used |= i
                done |= a
            tied |= used
        return done, tied, forced

    def tie_deductions(self, T, N, limit=99):
        done, _, forced = self.ties(T, N, limit)
        left = 0
        for t in self.tree_list:
            if not done >> t & 1:
                left |= self.g.orth[t]
        return forced & ~T, self.cand & ~left & ~T & ~N

    def ties_at_a_glance(self, T):
        """1本の木にしか接しないテントの木（一目で分かる組）。"""
        done = 0
        for i in bits(T):
            a = self.g.orth[i] & self.trees
            if a & (a - 1) == 0:
                done |= a
        return done

    # ---- 段ごとの読み。返すのは (新しいテント, 新しい草) ----------------------

    def basic(self, T, N):
        nt = nn = 0
        U = self.g.full & ~T & ~N
        for l, m in zip(self.g.lines, self.nums):
            u = l & U
            if not u:
                continue
            a = (l & T).bit_count()
            if a == m:
                nn |= u
            elif a + u.bit_count() == m:
                nt |= u
        for t in self.tree_list:
            o = self.g.orth[t]
            if not o & T:
                u = o & U
                if u & (u - 1) == 0:
                    nt |= u
        if nt & nn:
            raise Contradiction
        return nt, nn

    def bands(self, k):
        """続く k 本の行・列。(向き, 始まり, マス, 数の和)。向き 0 が行、1 が列。"""
        if k not in self.band_list:
            n, out = self.n, []
            for ax in (0, 1):
                for a in range(n - k + 1):
                    m = q = 0
                    for j in range(a, a + k):
                        m |= self.g.lines[ax * n + j]
                        q += self.nums[ax * n + j]
                    out.append((ax, a, m, q))
            self.band_list[k] = out
        return self.band_list[k]

    def columns(self, ax, a, k, cells):
        n, m = self.n, 0
        if ax == 0:
            row = (1 << n) - 1
            for j in range(a, a + k):
                m |= cells >> j * n & row
            return m
        for i in bits(cells):
            m |= 1 << i // n
        return m

    def blocked_trees(self, T, N, pairs=True):
        """1手先（木）: ここに張ると、まだの木の張れる所が全部まわりに入る。"""
        g, U = self.g, self.g.full & ~T & ~N
        done = tied = 0
        if pairs:
            done, tied, _ = self.ties(T, N)
        out = 0
        for t in self.tree_list:
            if done >> t & 1:
                continue
            o = g.orth[t] & ~N & ~tied
            if o & T:
                continue
            block = U & ~o
            for i in bits(o):
                block &= g.near[i]
            out |= block
        return 0, out

    def spare_room(self, T, N, k, items=None):
        """k（1か2）本の行・列の、くっつかずに張れる最大の数と、残りの数を比べる。

        テント: そのマスを除くと足りない。草: そのマスに張ると、残りに張れる数が足りない（帯の外のマスにも当てる）。
        """
        g, U = self.g, self.g.full & ~T & ~N
        nt = nn = 0
        for ax, a, m, q in self.bands(k):
            u, need = m & U, q - (m & T).bit_count()
            if need <= 0 or not u:
                continue
            most = room(self.columns(ax, a, k, u))
            if most < need:
                raise Contradiction
            reach, here_t, here_n = u, 0, 0
            for i in bits(u):
                reach |= g.near[i]
                if most == need and room(self.columns(ax, a, k, u & ~(1 << i))) < need:
                    here_t |= 1 << i
            for i in bits(reach & U):
                b = 1 << i
                if room(self.columns(ax, a, k, u & ~b & ~g.near[i])) < need - (1 if m & b else 0):
                    here_n |= b
            if here_t | here_n and items is not None:
                items.append(need)
            nt |= here_t
            nn |= here_n
        if nt & nn:
            raise Contradiction
        return nt, nn

    def tree_count(self, T, N, k, items=None):
        """k 本の行・列の残りの数を、必ずそこに張る木・そこに届く木の本数と比べる。

        組の決まったテントとその木は除いて数える。
        必ず張る木の数 = 残りの数: 帯の中で、その木のどれにも接しない未定のマスは草。
        届く木の数 = 残りの数: 帯の外で、届く木とすんだ木にしか接しない未定のマスは草。
        """
        g, U = self.g, self.g.full & ~T & ~N
        done, tied, _ = self.ties(T, N)
        opts = [(t, g.orth[t] & ~N & ~tied) for t in self.tree_list if not done >> t & 1]
        nn = 0
        for _, _, m, q in self.bands(k):
            left = q - (m & tied).bit_count()
            must = may = must_cells = outside = 0
            may_cells = 0
            for t, o in opts:
                if o & m:
                    may += 1
                    may_cells |= o
                    if not o & ~m:
                        must += 1
                        must_cells |= g.orth[t]
                else:
                    outside |= g.orth[t]
            if must > left or may < left:
                raise Contradiction
            new = 0
            if must == left:
                new |= m & U & ~must_cells
            if may == left:
                new |= may_cells & U & ~m & ~outside
            if new and items is not None:
                items.append(left)
            nn |= new
        return 0, nn

    def ways(self, lines, T, N):
        """lines（1本か続く2本の行・列の番号）の残りのテントの、くっつかず数の合う置き方をすべて返す。"""
        g, U = self.g, self.g.full & ~T & ~N
        masks = [g.lines[l] for l in lines]
        left = [self.nums[l] - (g.lines[l] & T).bit_count() for l in lines]
        along = (lambda i: i % self.n) if lines[0] < self.n else (lambda i: i // self.n)
        free = sorted(bits(sum(m & U for m in masks)), key=along)
        out = []

        def rec(j, left, used, blocked):
            if not any(left):
                out.append(used)
                return
            if len(free) - j < sum(left):
                return
            i = free[j]
            if not blocked >> i & 1:
                w = 0 if masks[0] >> i & 1 else 1
                if left[w]:
                    rec(j + 1, [v - (x == w) for x, v in enumerate(left)], used | 1 << i, blocked | g.near[i])
            rec(j + 1, left, used, blocked)

        rec(0, left, 0, 0)
        return out

    def pairable(self, cells, trees, pool):
        """cells のテントを、pool の木へ1対1で組め、かつ trees の木が cells の中に相手を持てるか。"""
        orth = self.g.orth

        def match(items, targets):
            owner = {}

            def find(x, seen):
                for y in bits(orth[x] & targets):
                    if y not in seen:
                        seen.add(y)
                        if y not in owner or find(owner[y], seen):
                            owner[y] = x
                            return True
                return False

            return all(find(x, set()) for x in items)

        return match(bits(cells), pool) and match(bits(trees), cells)

    def arrangement(self, T, N, k, pairs=True, weights=None, items=None):
        """k（1か2）本の行・列の置き方をすべて挙げ、どれでも同じになるマスを決める。

        pairs なら、次の両方を満たす置き方だけを残す: 組の決まっていない帯の中のテントを、まだの木へ1つずつ組にできる。
        帯の中にしか張れる所が無い木が、すべて帯の中のテントと組になれる。
        草は、帯の中でどの置き方でも張らないマスと、帯の外でどの置き方でもテントのまわりになるマス。
        """
        g, U = self.g, self.g.full & ~T & ~N
        nt = nn = 0
        if pairs:
            done, tied, _ = self.ties(T, N)
            pool = self.trees & ~done
        for ax, a, m, q in self.bands(k):
            if not m & U or q == (m & T).bit_count():
                continue
            ways = self.ways([ax * self.n + a + j for j in range(k)], T, N)
            if pairs:
                loose, locked = m & T & ~tied, 0
                for t in bits(pool):
                    if not g.orth[t] & ~N & ~tied & ~m:
                        locked |= 1 << t
                ways = [w for w in ways if self.pairable(w | loose, locked, pool)]
            if not ways:
                raise Contradiction
            both = touch = g.full
            any_ = 0
            for w in ways:
                both &= w
                any_ |= w
                near = 0
                for i in bits(w):
                    near |= g.near[i]
                touch &= near
            x, y = both & U, (m & ~any_ | touch) & U
            if x | y and weights is not None:
                weights.append(len(ways))
            if x | y and items is not None:
                items.append(q - (m & T).bit_count())
            nt |= x
            nn |= y
        return nt, nn & ~nt

    def contradicts(self, T, N, depth, pairs=True):
        """T・N から基本（と組）の読みを depth 回進める間に行き詰まるか。行き詰まった回を返す（無ければ None）。"""
        r = 0
        try:
            while True:
                T, N = self.normalize(T, N)
                self.check(T, N)
                if pairs:
                    pt, pn = self.tie_deductions(T, N)
                else:
                    pt = pn = 0
                if r == depth:
                    return None
                nt, nn = self.basic(T, N)
                nt |= pt
                nn |= pn
                if nt & nn:
                    r += 1
                    raise Contradiction
                if not nt | nn:
                    return None
                T |= nt
                N |= nn
                r += 1
        except Contradiction:
            return r

    def look(self, T, N, depth, pairs=True, first=False, order=None, info=None):
        nt = nn = 0
        cells = order if order is not None else bits(self.g.full & ~T & ~N)
        for i in cells:
            b = 1 << i
            if (T | N) & b:
                continue
            if self.contradicts(T | b, N, depth, pairs) is not None:
                nn |= b
                if info is not None:
                    info["張る"] = info.get("張る", 0) + 1
            elif self.contradicts(T, N | b, depth, pairs) is not None:
                nt |= b
                if info is not None:
                    info["張らない"] = info.get("張らない", 0) + 1
            if first and nt | nn:
                break
        return nt, nn

    def apply(self, tier, T, N, pairs=True, detail=None):
        """1つの段の読みを、盤面全体へ同時に当てる。返すのは (新しいテント, 新しい草)。

        pairs=False は、木とテントが1つずつ組になることを使わない読みだけにする。
        """
        if tier == B:
            return self.basic(T, N)
        if tier >= C1:
            return self.look(T, N, tier - C1 + 1, pairs)
        if tier == P:
            return self.tie_deductions(T, N) if pairs else (0, 0)
        parts, ways, items = [], [], []
        if tier == A:
            parts = [self.blocked_trees(T, N, pairs), self.spare_room(T, N, 1, items)]
            if parts[0][1]:
                items.append(1)
        elif tier == R1 and pairs:
            parts = [self.tree_count(T, N, 1, items)]
            if "1行の並べ方と組" not in self.unknown:
                parts.append(self.arrangement(T, N, 1, items=items))
        elif tier == R2:
            room2 = (0, 0) if "2行の張れる数" in self.unknown else self.spare_room(T, N, 2, items)
            parts = [room2] + ([self.tree_count(T, N, 2, items)] if pairs else [])
        elif tier == R3 and pairs and "3行以上の数え" not in self.unknown:
            parts = [self.tree_count(T, N, k, items) for k in range(3, self.n)]
        elif tier == W:
            parts = [self.arrangement(T, N, 2, pairs, ways, items)]
        if detail is not None:
            detail["parts"] = [i for i, (x, y) in enumerate(parts) if x | y]
            if items:  # 合わせるテントの数。効く読みのうち、いちばん少なくて済むもの
                detail["items"] = min(items)
            if ways:
                detail["ways"] = min(ways)
        nt = nn = 0
        for x, y in parts:
            nt |= x
            nn |= y
        return nt, nn

    # ---- 通しで解く ----------------------------------------------------------

    def solve(self, tiers=range(P, C3 + 1), pairs=True, stalls=None, mode="all", rng=None, start=None):
        """tiers の順に段を使って解く。返すのは (解けたか, T, N, 基本の読みの回数, 入口)。

        入口: 最初の基本の読み1回で決まるマスの割合（木の隣のマスのうち）。
        数え方の変種: mode の one は手詰まりで1マスだけ無作為に当て、merge は tiers を一度に全部当てる。
        """
        full, total = self.g.full, self.cand.bit_count()
        T, N = start or (0, self.N0)
        rounds, entry = 0, None
        while True:
            T, N = self.normalize(T, N)
            self.check(T, N)
            if T | N == full:
                if pairs:
                    self.ties(T, N)
                return True, T, N, rounds, 1.0 if entry is None else entry
            nt, nn = self.basic(T, N)
            if entry is None:
                T1, N1 = self.normalize(T | nt, N | nn)
                entry = 1 - (full & ~T1 & ~N1).bit_count() / total
            if nt | nn:
                rounds += 1
                T |= nt
                N |= nn
                continue
            used, detail = None, {}
            for tier in tiers:
                d = {}
                x, y = self.apply(tier, T, N, pairs, d if stalls is not None else None)
                if x | y:
                    nt |= x
                    nn |= y
                    if used is None:
                        used, detail = tier, d
                    if mode != "merge":
                        break
            if used is None:
                return False, T, N, rounds, entry
            if mode == "one":
                i = rng.choice(list(bits(nt | nn)))
                nt &= 1 << i
                nn &= 1 << i
            if stalls is not None:
                rec = {"t": used, "u": (full & ~T & ~N).bit_count(), "d": (nt | nn).bit_count()}
                if used == P:
                    done = self.ties_at_a_glance(T)
                    left = 0
                    for t in self.tree_list:
                        if not done >> t & 1:
                            left |= self.g.orth[t]
                    rec["glance"] = bool(self.cand & ~left & ~T & ~N)
                rec.update(detail)
                stalls.append(rec)
            T |= nt
            N |= nn

    def solvable_without_pairs(self):
        """木とテントが1つずつ組になることを使わずに、2手先・2行の並べ方までで解けるか。"""
        return self.solve((A, R2, W, C1), pairs=False)[0]


def count_solutions(p, limit=2):
    """読みを使わない数え上げ。行ごとにテントを置き、最後に組めるかを見る。(解の数, 調べた局面の数) を返す。"""
    g, n = p.g, p.n
    row = (1 << n) - 1
    cand = [p.cand >> r * n & row for r in range(n)]
    plain = [w for w in range(1 << n) if not w & w << 1]
    ways = [[w for w in plain if not w & ~cand[r] and w.bit_count() == p.nums[r]] for r in range(n)]
    cols = p.nums[n:]
    nodes = found = 0

    def rec(r, prev, left, T):
        nonlocal nodes, found
        nodes += 1
        if r == n:
            if not any(left):
                try_match = p.pairable(T, p.trees, p.trees)
                if try_match:
                    found += 1
            return
        near = prev | prev << 1 | prev >> 1
        for w in ways[r]:
            if w & near:
                continue
            if any(w >> c & 1 and not left[c] for c in range(n)):
                continue
            T2 = T | w << r * n
            if r and any(not g.orth[t] & T2 for t in bits(p.trees & row << (r - 1) * n)):
                continue
            l2 = [left[c] - (w >> c & 1) for c in range(n)]
            if any(l2[c] > (n - r) // 2 for c in range(n)):
                continue
            rec(r + 1, w, l2, T2)
            if found >= limit:
                return

    rec(0, 0, cols, 0)
    return found, nodes


def pairings(p, tents, limit=2):
    """テントと木の組の付け方の数（limit で打ち切り）。"""
    order = sorted(bits(tents), key=lambda t: (p.g.orth[t] & p.trees).bit_count())

    def rec(k, used):
        if k == len(order):
            return 1
        total = 0
        for t in bits(p.g.orth[order[k]] & p.trees & ~used):
            total += rec(k + 1, used | 1 << t)
            if total >= limit:
                break
        return total

    return rec(0, 0)


# ---- 生成 -------------------------------------------------------------------

DENSITIES = (0.15, 0.175, 0.20, 0.22)
STYLES = ("random", "shared", "apart")


def generate(n, k, style, rng):
    """接しない k 個のテントを無作為に置き、無作為の順に隣へ木を1本ずつ付ける。置けなければ None。

    style: random は空いている隣から無作為。shared はほかのテントにも接する隣を、apart は接しない隣を先に選ぶ。
    """
    g = Geometry(n)
    order = list(range(n * n))
    rng.shuffle(order)
    T = count = 0
    for i in order:
        if not g.near[i] & T:
            T |= 1 << i
            count += 1
            if count == k:
                break
    if count < k:
        return None
    trees = 0
    tl = list(bits(T))
    rng.shuffle(tl)
    for t in tl:
        free = list(bits(g.orth[t] & ~T & ~trees))
        if not free:
            return None
        if style != "random":
            touch = [(g.orth[c] & T).bit_count() for c in free]
            best = max(touch) if style == "shared" else min(touch)
            free = [c for c, v in zip(free, touch) if v == best]
        trees |= 1 << rng.choice(free)
    return Puzzle.of(n, trees, T)


def candidate(n, density, style, seed, tries=400):
    rng = random.Random(seed)
    k = round(density * n * n)
    for _ in range(tries):
        p = generate(n, k, style, rng)
        if p is not None:
            return p
    return None


def analyze(p):
    """問題の特徴。読みは正しいので、解けた問題は答えが1つ。"""
    stalls = []
    solved, T, N, rounds, entry = p.solve(stalls=stalls)
    f = {"solved": solved, "stalls": stalls, "rounds": rounds, "entry": round(entry, 4)}
    if not solved:
        f["left"] = (p.g.full & ~T & ~N).bit_count()
        return f
    assert not p.answer or T == p.answer
    f["top"] = max((s["t"] for s in stalls), default=B)
    f["free"] = f["top"] == B or p.solvable_without_pairs()
    f["pairings"] = pairings(p, T)
    f["cand"] = p.cand.bit_count()
    f["shared"] = sum((p.g.orth[i] & p.trees).bit_count() > 1 for i in bits(T))
    return f


def to_rows(p, tents=0):
    n = p.n
    return ["".join("T" if p.trees >> r * n + c & 1 else "A" if tents >> r * n + c & 1 else "."
                    for c in range(n)) for r in range(n)]


# ---- 特徴と案（レベルの分け方） --------------------------------------------------

ENDGAME = 6  # 未定のマスがこれ以下の手詰まりは、残りを見渡せるので、レベルを名乗る読みに数えない
LEVELS = (1, 2, 3, 4, 5)
SIZES = {
    "重ねて広げる": {1: (6, 7), 2: (7, 8), 3: (8, 9), 4: (9, 10), 5: (10, 10)},
    "早く広げる": {1: (6, 8), 2: (7, 9), 3: (8, 10), 4: (9, 10), 5: (10, 10)},
    "全部8": {v: (8, 8) for v in LEVELS},
    "全部10": {v: (10, 10) for v in LEVELS},
}


def is_pair_stall(s):
    """組の手詰まり: 木とテントが1つずつ組になることを使って進む所。"""
    return s["t"] in (P, R1, R3, W) or s["t"] == R2 and 1 in s["parts"]


def features(x):
    st = x["stalls"]
    big = [s for s in st if s["u"] > ENDGAME]
    return {
        "n": x["n"], "k": x["k"], "top": x["top"], "stalls": len(st), "entry": x["entry"], "rounds": x["rounds"],
        "pair": sum(is_pair_stall(s) for s in st),  # 組の手詰まりの回数
        "heavy": sum(s["t"] >= R1 for s in st),  # 数字と組を合わせる手詰まり（R1 以上）の回数
        "named": any(s["t"] == x["top"] for s in big),  # レベルを名乗る読みが、終盤より前に要る
        "early": any(is_pair_stall(s) for s in big),  # 組の読みが、終盤より前に要る
        "free": x["free"], "one": x["pairings"] == 1,
        "glance": all(s.get("glance", False) for s in st if s["t"] == P),
        "items": max((s.get("items", 1) for s in st), default=0),  # いちばん重い手詰まりで合わせるテントの数
        "narrow": min((s["d"] / s["u"] for s in st), default=1.0),
        "cand": x["cand"], "shared": x["shared"] / x["k"],
    }


def core(f):
    """核がある: 組を使わずには解けず、組が1通りで、名乗る読みと組の読みが終盤より前に要る。"""
    return not f["free"] and f["one"] and f["named"] and f["early"] and f["top"] <= C1


KIND = {P: 1, A: 2, R1: 3, R2: 4, R3: 4, W: 5, C1: 5}


def plan_a(f):
    s = f["stalls"]
    return None if f["top"] > C1 else 1 if s == 0 else 2 if s == 1 else 3 if s <= 3 else 4 if s <= 6 else 5


def plan_b(f):
    if f["top"] == B:
        return 1
    if f["free"]:
        return 2 if f["top"] == A else 3 if R1 <= f["top"] <= C1 else None
    return None if not core(f) else 4 if f["top"] <= A else 5


def plan_c(f):
    return KIND[f["top"]] if core(f) else None


def plan_d(f):
    if not core(f):
        return None
    return (1 if f["glance"] else 2) if f["top"] == P else {A: 3, R1: 4}.get(f["top"], 5)


def plan_e(f):
    t = f["top"]
    if t <= P:
        return 1
    if t == A:
        return 2 if f["stalls"] == 1 else 3
    return 4 if t <= W else 5 if t == C1 else None


def plan_f(f):
    if not core(f):
        return None
    return KIND[f["top"]] if f["top"] <= A else min(5, 2 + f["heavy"])


# 案I（採った案）: 案C に範囲を足す
#   レベル: 手詰まり・組の手詰まり・数字と組を合わせる手詰まり・1回に合わせるテントの数・入口 の (下限, 上限)
MANY = 99
BANDS = {
    1: {"stalls": (1, 2), "pair": (1, MANY), "heavy": (0, MANY), "items": (0, 1), "entry": (0.25, 0.6)},
    2: {"stalls": (2, 4), "pair": (1, MANY), "heavy": (0, MANY), "items": (1, 2), "entry": (0.15, 0.5)},
    3: {"stalls": (3, 6), "pair": (2, MANY), "heavy": (1, MANY), "items": (2, 3), "entry": (0.1, 0.4)},
    4: {"stalls": (4, 9), "pair": (2, MANY), "heavy": (2, MANY), "items": (3, 5), "entry": (0, 0.3)},
    5: {"stalls": (6, 13), "pair": (3, MANY), "heavy": (3, MANY), "items": (4, 8), "entry": (0, 0.3)},
}


def in_band(f, v):
    return all(lo <= f[k] <= hi for k, (lo, hi) in BANDS[v].items())


def plan_i(f):
    v = plan_c(f)
    return v if v and in_band(f, v) else None


def plan_i5(f):
    """案I のレベル5を、2手先が要る問題だけにしたもの。"""
    v = plan_i(f)
    return v if v != 5 or f["top"] == C1 else None


def plan_i4(f):
    """案I のレベル5に、3行以上の数えも入れたもの。"""
    v = 5 if f["top"] == R3 and core(f) else plan_c(f)
    return v if v and in_band(f, v) else None


PLANS = {"A": plan_a, "B": plan_b, "C": plan_c, "D": plan_d, "E": plan_e, "F": plan_f, "I": plan_i, "I-2手先だけ": plan_i5, "I-3行も": plan_i4}
ADOPTED = "I"


def classify(x, plan=ADOPTED, sizes="重ねて広げる"):
    if x.get("status", "solved") != "solved":
        return None
    v = PLANS[plan](features(x))
    if v is None:
        return None
    lo, hi = SIZES[sizes][v]
    return v if lo <= x["n"] <= hi else None


def grouped(R, plan, sizes):
    by = {v: [] for v in LEVELS}
    for x in R:
        v = classify(x, plan, sizes)
        if v:
            by[v].append(x)
    return by


def sample(R, plan, sizes, per, seed=1):
    rng = random.Random(seed)
    return {v: rng.sample(c, min(per, len(c))) for v, c in grouped(R, plan, sizes).items()}


def puzzle_of(x):
    return Puzzle.of(x["n"], int(x["trees"], 16), int(x["tents"], 16))


def pct(v, q):
    v = sorted(v)
    return v[min(len(v) - 1, int(q * len(v)))]


def show(v, d=2):
    return "/".join(f"{round(pct(v, q), d):g}" for q in (0.1, 0.5, 0.9)) if v else "-"


def rank_corr(a, b):
    def ranks(v):
        o = sorted(range(len(v)), key=lambda i: v[i])
        r, i = [0.0] * len(v), 0
        while i < len(o):
            j = i
            while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
                j += 1
            for m in range(i, j + 1):
                r[o[m]] = (i + j) / 2
            i = j + 1
        return r
    if len(a) < 3 or len(set(a)) < 2 or len(set(b)) < 2:
        return float("nan")
    return statistics.correlation(ranks(a), ranks(b))


def cmd_survey(a):
    t0, total = time.time(), {}
    with open(a.out, "w") as fh:
        for n in a.size:
            for rep in range(a.reps):
                for d in a.density:
                    for st in a.style:
                        seed = a.seed0 + rep * 1000 + n * 10 + STYLES.index(st) + round(d * 1000) * 1000000
                        s = time.time()
                        p = candidate(n, d, st, seed)
                        rec = {"n": n, "d": d, "style": st, "seed": seed}
                        if p is None:
                            rec["status"] = "unplaced"
                        else:
                            f = analyze(p)
                            rec["status"] = "solved" if f.pop("solved") else "open"
                            rec.update(f)
                            rec["trees"], rec["tents"], rec["k"] = hex(p.trees), hex(p.answer), p.trees.bit_count()
                        rec["ms"] = round((time.time() - s) * 1000, 2)
                        c = total.setdefault(n, [0, 0, 0.0])
                        c[0] += 1
                        c[1] += rec["status"] == "solved"
                        c[2] += rec["ms"]
                        if rec["status"] == "solved" and rec["top"] >= a.min_top:
                            fh.write(json.dumps(rec) + "\n")
        fh.write(json.dumps({"total": total, "min_top": a.min_top}) + "\n")
    print(a.out, {n: (c[0], c[1], round(c[2] / c[0], 2)) for n, c in total.items()}, f"{time.time()-t0:.0f}秒", flush=True)


def load(paths):
    """(解けた候補, 大きさごとの [候補の数, 解けた数, かかったミリ秒])。"""
    R, total = [], {}
    for path in paths:
        for line in open(path):
            x = json.loads(line)
            if "total" in x:
                for n, c in x["total"].items():
                    t = total.setdefault(int(n), [0, 0, 0.0])
                    for i in range(3):
                        t[i] += c[i]
            else:
                R.append(x)
    return R, total


def cmd_compare(a):
    R, total = load(a.inp)
    for sizes in a.sizes:
        for plan in a.plan:
            by = grouped(R, plan, sizes)
            print(f"\n== 案{plan} / 大きさ {sizes}")
            for v in LEVELS:
                lo, hi = SIZES[sizes][v]
                tried = sum(c[0] for n, c in total.items() if lo <= n <= hi)
                ms = sum(c[2] for n, c in total.items() if lo <= n <= hi)
                F = [features(x) for x in by[v]]
                if not F:
                    print(f"L{v} 0件 / {tried}候補")
                    continue
                g = lambda k: [f[k] for f in F]
                print(f"L{v} {len(F)}件 {tried/len(F):.0f}候補/問 {ms/len(F):.0f}ms/問 | 木 {show(g('k'))} 手詰まり {show(g('stalls'))} 最大{max(g('stalls'))}"
                      f" 組 {show(g('pair'))} 合わせる {show(g('heavy'))} 本数 {show(g('items'))} 狭さ {show(g('narrow'))} 入口 {show(g('entry'))}"
                      f" | 組なしで解ける {sum(g('free'))/len(F):.2f} | 相関 手詰まり×木 {rank_corr(g('stalls'), g('k')):.2f} 手詰まり×入口 {rank_corr(g('stalls'), g('entry')):.2f}"
                      f" 組×木 {rank_corr(g('pair'), g('k')):.2f} 本数×手詰まり {rank_corr(g('items'), g('stalls')):.2f}")
                if a.detail:
                    print("    出る読み", " ".join(f"{TIERS[t]}:{sum(any(s['t'] == t for s in x['stalls']) for x in by[v])/len(F):.2f}" for t in range(P, C2)))
                    print("    大きさ", " ".join(f"{n}:{sum(f['n'] == n for f in F)}(手詰まり {show([f['stalls'] for f in F if f['n'] == n])} 合わせる {show([f['heavy'] for f in F if f['n'] == n])} 木 {show([f['k'] for f in F if f['n'] == n])})" for n in range(lo, hi + 1)))
                    print("    条件", " ".join(f"{d}/{s}:{sum(x['d'] == d and x['style'] == s for x in by[v])}" for d in DENSITIES for s in STYLES))
            lv = [(v, features(x)) for v in LEVELS for x in by[v]]
            print("レベルとの順位相関", {k: round(rank_corr([v for v, _ in lv], [f[k] for _, f in lv]), 2) for k in ("n", "k", "stalls", "pair", "heavy", "items", "narrow", "entry")})


def cmd_sizes(a):
    """無作為の候補で、大きさごとの、要る読みの種類・読みの量・作業量との関係。"""
    R, total = load(a.inp)
    for n in sorted(total):
        s = [x for x in R if x["n"] == n]
        F = [features(x) for x in s]
        solved = total[n][1]
        C = [f for f in F if core(f)]
        kinds = " ".join(f"{TIERS[t]}:{100*sum(f['top'] == t for f in F)/solved:.2f}%" for t in range(P, C3 + 1))
        print(f"{n}: 候補{total[n][0]} 解けた{solved} 1候補{total[n][2]/total[n][0]:.2f}ms | {kinds} | 組が要る {100*sum(not f['free'] for f in F)/solved:.1f}%")
        for name, q in (("1行と組", [f for f in C if f["top"] == R1]), ("2行以上の数え", [f for f in C if f["top"] in (R2, R3)]), ("2行の並べ方・2手先", [f for f in C if f["top"] in (W, C1)])):
            if q:
                print(f"    {name} {len(q)}件（{total[n][0]/len(q):.0f}候補/問） 手詰まり {show([f['stalls'] for f in q])} 木1本あたり {show([f['stalls']/f['k'] for f in q])}"
                      f" 合わせる {show([f['heavy'] for f in q])} 木1本あたり {show([f['heavy']/f['k'] for f in q])} 本数 {show([f['items'] for f in q])}")


# ---- 天井（山登り） -----------------------------------------------------------


def burden(stalls):
    """読みの重さ（天井を測るためだけの点で、分類には使わない）。"""
    return sum((1, 1, 1, 2, 3, 3, 4, 4)[s["t"]] for s in stalls)


def move(p, rng):
    g = p.g
    tents, trees = p.answer, p.trees
    T, R = list(bits(tents)), trees
    t = rng.choice(T)
    adj = list(bits(g.orth[t] & R))
    a = rng.choice(adj)
    R2 = R & ~(1 << a)
    if rng.random() < 0.5:
        spots = list(bits(g.orth[t] & ~tents & ~R))
        if not spots:
            return None
        q = Puzzle.of(p.n, R2 | 1 << rng.choice(spots), tents)
    else:
        T2 = tents & ~(1 << t)
        blocked = T2 | R2
        for i in bits(T2):
            blocked |= g.near[i]
        cells = list(bits(g.full & ~blocked))
        if not cells:
            return None
        c = rng.choice(cells)
        spots = list(bits(g.orth[c] & ~T2 & ~R2))
        if not spots:
            return None
        q = Puzzle.of(p.n, R2 | 1 << rng.choice(spots), T2 | 1 << c)
    return q if q.pairable(q.answer, q.trees, q.trees) else None


def climb(n, density, seed, steps):
    rng, best = random.Random(seed), None
    tiers = range(P, C1 + 1)
    while best is None:
        p = candidate(n, density, "random", rng.randrange(1 << 40))
        st = []
        if p is not None and p.solve(tiers, stalls=st)[0]:
            best = (burden(st), p)
    for _ in range(steps):
        q, st = move(best[1], rng), []
        if q is None or not q.solve(tiers, stalls=st)[0]:
            continue
        if burden(st) >= best[0] and pairings(q, q.answer) == 1:
            best = (burden(st), q)
    return best[1]


def cmd_climb(a):
    for n in a.size:
        t0, F = time.time(), []
        for i in range(a.runs):
            p = climb(n, a.density[i % len(a.density)], a.seed0 + i, a.steps)
            F.append(features({"n": n, "k": p.trees.bit_count(), **analyze(p)}))
        g = lambda k: [f[k] for f in F]
        print(f"{n}: 手詰まり {show(g('stalls'))} 最大{max(g('stalls'))} | 合わせる {show(g('heavy'))} 最大{max(g('heavy'))} | 組 {show(g('pair'))}"
              f" | 木1本あたり 手詰まり {show([f['stalls']/f['k'] for f in F])} 合わせる {show([f['heavy']/f['k'] for f in F])}"
              f" | 2行の並べ方か2手先が要る {sum(f['top'] >= W for f in F)}/{len(F)} 組が要る {sum(not f['free'] for f in F)}/{len(F)} | {(time.time()-t0)/a.runs:.1f}秒/盤", flush=True)


# ---- 素朴な解き方（検査 D1） ---------------------------------------------------


def naive(p, kind, rng, budget):
    """盤面に見える知らせのもとで、試し置きと戻しで解く。返すのは (解けたか, 張った数, 戻した回数)。

    見える知らせ: 数字の超過・テントどうしの接触・木の隣でないテントは赤なので、そこへは張らない。そろった数字は薄くなる。
    四方がふさがった木は赤。テントの数が木の数に達しても組めない木は赤。
    random  張れる所から無作為。どこにも張れなくなるか赤が出たら、最後のテントを外して草にする
    greedy  張れる所がいちばん少ない、隣にテントの無い木のそばに張る
    guess   基本の読み（組は読まない）を進め、止まったら無作為に1つ張る。行き詰まったら、その仮置きまで戻して草にする
    guess+  guess に組の読みを足したもの
    """
    full, T, N = p.g.full, 0, p.N0
    stack, put, back = [], 0, 0
    reading = kind.startswith("guess")
    while True:
        bad = False
        try:
            while True:
                T, N = p.normalize(T, N)
                for l, m in zip(p.g.lines, p.nums):
                    if (l & T).bit_count() == m:
                        N |= l & ~T
                p.check(T, N)
                if not reading:
                    break
                nt, nn = p.basic(T, N)
                if not nt | nn and kind == "guess+":
                    nt, nn = p.tie_deductions(T, N)
                if not nt | nn:
                    break
                T |= nt
                N |= nn
            if T | N == full:
                p.ties(T, N)
                return True, put, back
        except Contradiction:
            bad = True
        if bad:
            if not stack:
                return False, put, back
            T, N, b = stack.pop()
            N |= b
            back += 1
            continue
        if put >= budget:
            return False, put, back
        U = full & ~T & ~N
        if kind == "greedy":
            opts = [p.g.orth[t] & U for t in p.tree_list if not p.g.orth[t] & T and p.g.orth[t] & U]
            if opts:
                low = min(o.bit_count() for o in opts)
                U = rng.choice([o for o in opts if o.bit_count() == low])
        b = 1 << rng.choice(list(bits(U)))
        stack.append((T, N, b))
        T |= b
        put += 1


def cmd_naive(a):
    by = sample(load(a.inp)[0], a.plan, a.sizes, a.per)
    for kind in ("random", "greedy", "guess", "guess+"):
        for v in LEVELS:
            res = []
            for j, x in enumerate(by[v]):
                p = puzzle_of(x)
                for t in range(a.tries):
                    ok, put, back = naive(p, kind, random.Random(j * 100 + t), a.budget * x["k"])
                    res.append((ok, put, back, x["k"]))
            won = [r for r in res if r[0]]
            print(f"{kind} L{v}: 解けた {len(won)/len(res):.2f} 1度も戻さず {sum(r[2] == 0 for r in won)/len(res):.2f}"
                  f" 戻し {show([r[2] for r in won])} 張った数÷木 {show([r[1]/r[3] for r in won])}", flush=True)


# ---- 数え方の変種（検査 A3） ----------------------------------------------------


TURNS = {"転置": lambda n: lambda r, c: (c, r), "90度回転": lambda n: lambda r, c: (c, n - 1 - r), "左右反転": lambda n: lambda r, c: (r, n - 1 - c)}


def turned(p, how):
    n = p.n
    f = TURNS[how](n)
    m = lambda s: sum(1 << (lambda q: q[0] * n + q[1])(f(*divmod(i, n))) for i in bits(s))
    return Puzzle.of(n, m(p.trees), m(p.answer))


def cmd_variants(a):
    """別の数え方で手詰まりを数え直し、同じレベルに残る割合を出す。

    最も深い段（どの段までの読みで解けるか）は、当てる順に依らない（読みを足しても、決まったマスは取り消されない）。
    だから、順だけを変える変種では元の値を使い、回数だけを数え直す。
    """
    global ENDGAME
    by = sample(load(a.inp)[0], a.plan, a.sizes, a.per)
    base_end = ENDGAME
    orders = {"1手先を組より先": (A, P, R1, R2, R3, W, C1), "まとめて数えるを1手先より先": (P, R1, R2, R3, A, W, C1), "2行を1行より先": (P, A, R2, R3, R1, W, C1)}
    unknown = ("1行の並べ方と組", "2行の張れる数", "3行以上の数え")
    for how in ("転置", "90度回転", "左右反転", "1マスずつ1", "1マスずつ2", *orders, "全部同時", "終盤4", "終盤8", *unknown):
        line = []
        for v in LEVELS:
            same = other = up = low = item = 0
            delta = []
            for j, x in enumerate(by[v]):
                p, y, st = puzzle_of(x), dict(x), []
                tiers = [t for t in orders.get(how, range(P, C1 + 1)) if t <= x["top"]]
                if how in TURNS:
                    y.update(analyze(turned(p, how)))
                    st = y["stalls"]
                elif how.startswith("終盤"):
                    ENDGAME, st = int(how[-1]), x["stalls"]
                elif how in unknown:  # その読みを知らない人。最も深い段から測り直す
                    p.unknown = (how,)
                    ok = p.solve(stalls=st)[0]
                    y["top"] = max((s["t"] for s in st), default=B) if ok else C3 + 1
                elif how == "全部同時":
                    p.solve(tiers, stalls=st, mode="merge")
                elif how.startswith("1マス"):
                    p.solve(tiers, stalls=st, mode="one", rng=random.Random(j + 1000 * int(how[-1])))
                else:
                    p.solve(tiers, stalls=st)
                y["stalls"] = st
                w = classify(y, a.plan, a.sizes)
                ENDGAME = base_end
                same += w == v
                other += w not in (v, None)
                if w is None:
                    f = features(y)
                    up += f["stalls"] > BANDS[v]["stalls"][1]
                    low += any(f[k] < BANDS[v][k][0] for k in ("stalls", "pair", "heavy"))
                    item += not BANDS[v]["items"][0] <= f["items"] <= BANDS[v]["items"][1]
                delta.append(len(st) - len(x["stalls"]))
            line.append(f"L{v} {same}/{len(by[v])}（別のレベル {other}、上限超え {up}、下限割れ {low}、本数 {item}、増減 {show(delta)}）")
        print(how, "|", " | ".join(line), flush=True)


# ---- 読みの重さ ---------------------------------------------------------------


def followed(p, T, N, cell, tent):
    """cell を仮に決めてから行き詰まるまでに、（張った所のまわりの草を除いて）決まるマスの数。"""
    seen = 0
    T, N = (T | 1 << cell, N) if tent else (T, N | 1 << cell)
    try:
        for _ in range(3):
            T, N = p.normalize(T, N)
            p.check(T, N)
            pt, pn = p.tie_deductions(T, N)
            nt, nn = p.basic(T, N)
            nt |= pt
            nn |= pn
            seen += (nt | nn).bit_count()
            if nt & nn:
                return seen
            T |= nt
            N |= nn
    except Contradiction:
        pass
    return seen


def cmd_weight(a):
    """2手先・3手先で追うマスの数と、2行の並べ方の数（どれも、効く読みのうちいちばん軽いもの）。"""
    R = load(a.inp)[0]
    out, ways, items = {C1: [], C2: []}, [], {t: [] for t in range(A, W + 1)}
    for x in R:
        if a.level and classify(x) != a.level:
            continue
        for s in x["stalls"]:
            if s["t"] == W:
                ways.append(s["ways"])
            if s["t"] in items:
                items[s["t"]].append(s.get("items", 1))
        if not C1 <= x["top"] <= C2:
            continue
        p = puzzle_of(x)
        T, N = 0, p.N0
        while True:
            T, N = p.normalize(T, N)
            if T | N == p.g.full:
                break
            for tier in range(B, C2 + 1):
                nt, nn = p.apply(tier, T, N)
                if nt | nn:
                    break
            if tier >= C1:
                out[tier].append(min([followed(p, T, N, i, True) for i in bits(nn)] + [followed(p, T, N, i, False) for i in bits(nt)]))
            T |= nt
            N |= nn
    for t in out:
        print(TIERS[t], "か所", len(out[t]), "追うマス", show(out[t]), "最大", max(out[t], default=0))
    print("W か所", len(ways), "並べ方の数", show(ways), "最大", max(ways, default=0))
    print("合わせるテントの数", {TIERS[t]: (len(v), show(v), max(v, default=0)) for t, v in items.items()})


# ---- 問題の質 ----------------------------------------------------------------


def symmetries(n, m):
    cells = [divmod(i, n) for i in bits(m)]
    out = []
    for k in range(8):
        c = cells
        if k & 1:
            c = [(b, a) for a, b in c]
        if k & 2:
            c = [(n - 1 - a, b) for a, b in c]
        if k & 4:
            c = [(a, n - 1 - b) for a, b in c]
        out.append(sum(1 << a * n + b for a, b in c))
    return out


def cmd_quality(a):
    by = grouped(load(a.inp)[0], a.plan, a.sizes)
    for v in LEVELS:
        X = by[v][: a.per]
        F = [features(x) for x in X]
        keys = {(x["n"], min(symmetries(x["n"], int(x["trees"], 16)))) for x in X}
        near = 0
        for i, x in enumerate(X):
            sy = symmetries(x["n"], int(x["trees"], 16))
            for y in X[i + 1:]:
                if y["n"] == x["n"] and abs(y["k"] - x["k"]) <= a.near:
                    near += min((q ^ int(y["trees"], 16)).bit_count() for q in sy) <= a.near
        g = lambda k: [f[k] for f in F]
        rng = lambda k: f"{min(g(k)):g}〜{max(g(k)):g}"
        print(f"L{v} {len(X)}問 重複 {len(X)-len(keys)} 木の違い{a.near}マス以下の組 {near} | 最小〜最大: 木 {rng('k')} 手詰まり {rng('stalls')} 組 {rng('pair')}"
              f" 合わせる {rng('heavy')} 本数 {rng('items')} 入口 {rng('entry')} | 基本の回数 {show(g('rounds'))}（{rng('rounds')}） 木の隣のマス {show(g('cand'))} 2本以上に接するテント {show(g('shared'))}"
              f" | 相関 組×入口 {rank_corr(g('pair'), g('entry')):.2f} 合わせる×木 {rank_corr(g('heavy'), g('k')):.2f} 本数×木 {rank_corr(g('items'), g('k')):.2f} 本数×合わせる {rank_corr(g('items'), g('heavy')):.2f}")
        for k in sorted({f["k"] for f in F if f["n"] == 10}) if v >= 4 else ():
            q = [f for f in F if f["n"] == 10 and f["k"] == k]
            print(f"    10×10 木{k}: {len(q)}問 手詰まり {show([f['stalls'] for f in q])} 合わせる {show([f['heavy'] for f in q])} 本数 {show([f['items'] for f in q])}")


# ---- 代表・境界・異常 ----------------------------------------------------------


def chosen(paths, plan=ADOPTED, sizes="重ねて広げる"):
    by = grouped(load(paths)[0], plan, sizes)
    keys = ("stalls", "pair", "heavy", "items", "narrow", "entry", "k")

    def middle(X):
        F = [features(x) for x in X]
        med = {k: statistics.median(f[k] for f in F) for k in keys}
        sd = {k: statistics.pstdev([f[k] for f in F]) or 1 for k in keys}
        return min(zip(X, F), key=lambda q: (sum(abs(q[1][k] - med[k]) / sd[k] for k in keys), q[0]["seed"]))[0]

    low = lambda x: (features(x)["heavy"], len(x["stalls"]), -features(x)["narrow"], x["seed"])
    out = [(f"レベル{v} 代表", middle(by[v])) for v in LEVELS]
    out.append(("レベル5 最弱", min(by[5], key=low)))
    for v in LEVELS[:-1]:
        n = SIZES[sizes][v][1]
        out += [(f"境界 {n}×{n} レベル{w}", middle([x for x in by[w] if x["n"] == n])) for w in (v, v + 1)]
    out.append(("レベル5 最も重い", max(by[5], key=low)))
    out.append(("レベル4 最も重い", max(by[4], key=low)))
    out.append(("レベル1 入口最狭", min(by[1], key=lambda x: (x["entry"], x["seed"]))))
    return out


def claim(x):
    return " ".join(f"{TIERS[s['t']]}({s['u']})" for s in x["stalls"])


def drawing(x, answer):
    p = puzzle_of(x)
    return ["  " + " ".join(map(str, p.nums[p.n:]))] + [f"{p.nums[r]} {' '.join(row)}" for r, row in enumerate(to_rows(p, p.answer if answer else 0))]


def cmd_pick(a):
    for name, x in chosen(a.inp):
        f = features(x)
        print(f"[{name}] {x['n']}×{x['n']} 密度 {x['d']} 付け方 {x['style']} seed {x['seed']} 木{x['k']} 入口{f['entry']:.2f} 合わせる{f['heavy']} 手詰まり {claim(x)}")
        print("\n".join(drawing(x, True)))


def cmd_boards(a):
    for name, x in chosen(a.inp)[:6]:
        print(f"### {name}\n分類が主張する手詰まり: {claim(x)}\n\n```text\n" + "\n".join(drawing(x, False)) + "\n```\n")


# ---- 移植の期待値 --------------------------------------------------------------


def case_of(p, meta):
    f = analyze(p)
    sols, nodes = count_solutions(p)
    c = {**meta, "n": p.n, "rows": to_rows(p, p.answer), "row_numbers": p.nums[: p.n], "column_numbers": p.nums[p.n:],
         "solutions": sols, "count_nodes": nodes, "solved": f["solved"], "level": "none"}
    if not f["solved"]:
        return {**c, "left": f["left"]}
    x = {"n": p.n, "k": p.trees.bit_count(), **f}
    g = features(x)
    c["level"] = classify(x) or "none"
    c["features"] = {"deepest": TIERS[f["top"]], "solvable_without_pairing": g["free"], "pairing_unique": g["one"], "stalls": g["stalls"],
                     "pair_stalls": g["pair"], "combining_stalls": g["heavy"], "tents_per_reading": g["items"], "basic_rounds": f["rounds"], "entry": f["entry"], "candidates": f["cand"]}
    c["stalls"] = [{"tier": TIERS[s["t"]], "undecided": s["u"], "decided": s["d"], "pairing": is_pair_stall(s), "tents": s.get("items", 1)} for s in f["stalls"]]
    return c


def cmd_expected(a):
    cases = []
    for i in range(a.n):
        n, d, st, seed = 6 + i % 5, DENSITIES[i // 5 % 4], STYLES[i // 20 % 3], 900000 + i
        cases.append(case_of(candidate(n, d, st, seed), {"source": "generated", "seed": seed, "density": d, "style": st}))
    R = load(a.inp)[0]
    by = sample(R, ADOPTED, "重ねて広げる", a.per, seed=7)
    pick = lambda name, X: [cases.append(case_of(puzzle_of(x), {"source": name, "seed": x["seed"], "density": x["d"], "style": x["style"]})) for x in X]
    for v in LEVELS:
        pick("classified", by[v])
    for t in range(R1, C3 + 1):  # 段ごとの読みの確かめ。C2・C3 は推理の外で、提供範囲外になる
        pick("tier", [x for x in R if x["top"] == t][:4])
    pick("two_pairings", [x for x in R if x["pairings"] > 1 and not x["free"]][:4])
    names = {"stalls": "stalls", "pair": "pair_stalls", "heavy": "combining_stalls", "items": "tents_per_reading", "entry": "entry"}
    doc = {"generator": "tents_difficulty.candidate（seed ごとに乱数を作り、置けるまで最大400回）", "plan": ADOPTED, "endgame": ENDGAME,
           "level_of_deepest": {TIERS[t]: v for t, v in KIND.items()},
           "size_ranges": {str(v): list(SIZES["重ねて広げる"][v]) for v in LEVELS},
           "bands": {str(v): {names[k]: [lo, None if hi == MANY else hi] for k, (lo, hi) in BANDS[v].items()} for v in LEVELS}, "cases": cases}
    with open(a.out, "w") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    c = {}
    for x in cases:
        k = (x["source"], x["level"], x["solutions"])
        c[k] = c.get(k, 0) + 1
    print(len(cases), c)


def cmd_check(a):
    """読みの正しさ: 解けた問題は数え上げでも答えが1つ。どの段で決めたマスも、数え上げで見つかった答えと食い違わない。"""
    rng = random.Random(a.seed0)
    c = dict(tested=0, solved=0, multi=0, unique_open=0, bad=0, applied=0)
    for n in a.size:
        for _ in range(a.reps):
            p = candidate(n, rng.choice(DENSITIES), rng.choice(STYLES), rng.randrange(1 << 40))
            if p is None:
                continue
            c["tested"] += 1
            k = count_solutions(p)[0]
            ok, T, N, _, _ = p.solve()
            c["solved"] += ok
            c["multi"] += k > 1
            c["unique_open"] += k == 1 and not ok
            c["bad"] += bool(T & ~p.answer or N & p.answer or ok and k != 1)
            # 途中の局面（答えの一部だけを置いた盤）で、段ごと・組なしの読みが答えと食い違わないか
            for _ in range(4):
                keep = sum(1 << i for i in bits(p.answer) if rng.random() < rng.random())
                grass = sum(1 << i for i in bits(p.cand & ~p.answer) if rng.random() < rng.random() * 0.7)
                T, N = p.normalize(keep, p.N0 | grass)
                for t in range(B, C2 + 1):
                    for pairs in (True, False):
                        nt, nn = p.apply(t, T, N, pairs)
                        c["applied"] += (nt | nn).bit_count()
                        c["bad"] += bool(nt & ~p.answer or nn & p.answer)
    print(json.dumps(c))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("survey")
    s.add_argument("--out", required=True)
    s.add_argument("--size", type=int, nargs="+", required=True)
    s.add_argument("--reps", type=int, default=20)
    s.add_argument("--seed0", type=int, default=0)
    s.add_argument("--density", type=float, nargs="+", default=list(DENSITIES))
    s.add_argument("--style", nargs="+", default=list(STYLES))
    s.add_argument("--min-top", type=int, default=0, help="この段より浅い問題は書き出さない")
    s = sub.add_parser("check")
    s.add_argument("--size", type=int, nargs="+", default=[5, 6, 7, 8])
    s.add_argument("--reps", type=int, default=200)
    s.add_argument("--seed0", type=int, default=1)
    s = sub.add_parser("climb")
    s.add_argument("--size", type=int, nargs="+", required=True)
    s.add_argument("--runs", type=int, default=24)
    s.add_argument("--steps", type=int, default=400)
    s.add_argument("--seed0", type=int, default=1)
    s.add_argument("--density", type=float, nargs="+", default=[0.15, 0.175, 0.2])
    for name in ("compare", "sizes", "naive", "variants", "weight", "quality", "pick", "boards", "expected"):
        s = sub.add_parser(name)
        s.add_argument("--inp", nargs="+", required=True)
        if name == "compare":
            s.add_argument("--plan", nargs="+", default=list(PLANS))
            s.add_argument("--sizes", nargs="+", default=["重ねて広げる"])
            s.add_argument("--detail", action="store_true")
        elif name in ("naive", "variants", "quality"):
            s.add_argument("--plan", default=ADOPTED)
            s.add_argument("--sizes", default="重ねて広げる")
            s.add_argument("--per", type=int, default=500 if name == "quality" else 100)
            s.add_argument("--near", type=int, default=2)
            s.add_argument("--tries", type=int, default=3)
            s.add_argument("--budget", type=int, default=5)
        elif name == "weight":
            s.add_argument("--level", type=int, default=0)
        elif name == "expected":
            s.add_argument("--out", required=True)
            s.add_argument("--n", type=int, default=60)
            s.add_argument("--per", type=int, default=6)
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
