#!/usr/bin/env python3
"""経路接続（ゲーム ID line-connect）の難易度の観点の調査コード: 盤面・読むモデル・解探索・生成。

`/add-puzzle` の調査で、難易度のつまみの案を比べるために書いた。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。集計とコマンドは line_connect_difficulty_survey.py。

盤面: W×H のマス。path は線（マス番号の列）、terms は {マス: 色 1..K}（丸）。マス番号は 行*W+列。
辺: 隣り合う2マスの間。状態は 1=線が通る / 0=通らない / -1=未定。
"""
from __future__ import annotations

import random

DEAD, JOIN, CUT, CROSS, NECK, UNIQ = "dead", "join", "cut", "cross", "neck", "uniq"
TIER = {DEAD: 0, JOIN: 0, UNIQ: 0, CUT: 1, CROSS: 2, NECK: 3}
TIER_NAMES = ("dead", "cut", "cross", "neck")


class Grid:
    """盤面の形。holes は線の通れないマス（足す要素の案を測るときだけ使う）。"""

    _cache: dict = {}

    def __new__(cls, W, H, holes=()):
        key = (W, H, tuple(sorted(holes)))
        g = cls._cache.get(key)
        if g is None:
            g = super().__new__(cls)
            g._init(W, H, set(holes))
            if len(cls._cache) > 200:
                cls._cache.clear()
            cls._cache[key] = g
        return g

    def _init(self, W, H, holes):
        self.W, self.H, self.n = W, H, W * H
        self.holes = holes
        self.E = []
        self.inc = [[] for _ in range(self.n)]  # (辺, 隣のマス)
        self.eid = {}
        for c in range(self.n):
            if c in holes:
                continue
            for d in ([c + 1] if c % W + 1 < W else []) + ([c + W] if c + W < self.n else []):
                if d in holes:
                    continue
                k = len(self.E)
                self.E.append((c, d))
                self.inc[c].append((k, d))
                self.inc[d].append((k, c))
                self.eid[(c, d)] = self.eid[(d, c)] = k
        self.m = len(self.E)
        self.nb = [[d for _, d in self.inc[c]] for c in range(self.n)]
        self.windows = None

    def make_windows(self):
        """答えが1通りの近道（検査 D3）で見る 2×4・3×3・3×4 の窓。"""
        if self.windows is None:
            self.windows = []
            self.edge_windows = [[] for _ in range(self.m)]
            for (w, h) in ((4, 2), (2, 4), (3, 3), (4, 3), (3, 4)):
                shape_edges, _ = window_table(w, h)
                for r in range(self.H - h + 1):
                    for c in range(self.W - w + 1):
                        cells = [(r + i) * self.W + c + j for i in range(h) for j in range(w)]
                        if any(x in self.holes for x in cells):
                            continue
                        es = tuple(self.eid[(cells[a], cells[b])] for a, b in shape_edges)
                        k = len(self.windows)
                        self.windows.append((es, window_table(w, h)[1]))
                        for e in es:
                            self.edge_windows[e].append(k)
        return self.windows


_window_tables: dict = {}


def window_table(w, h):
    """窓の中の辺の組のうち、外との出入り口とつながり方を変えずに引き方を替えられるもの。

    そういう窓を含む完成形は答えが2通りになるので、「答えは1通り」を知る人は除ける。
    """
    if (w, h) in _window_tables:
        return _window_tables[(w, h)]
    n = w * h
    es = []
    for c in range(n):
        if c % w + 1 < w:
            es.append((c, c + 1))
        if c + w < n:
            es.append((c, c + w))
    groups: dict = {}
    m = len(es)

    def rec(k, deg, mate, mask):
        if k == m:
            key = (tuple(deg), tuple(mate[c] if deg[c] == 1 else -1 for c in range(n)))
            groups.setdefault(key, []).append(mask)
            return
        rec(k + 1, deg, mate, mask)
        a, b = es[k]
        if deg[a] < 2 and deg[b] < 2 and mate[a] != b:
            d2, m2 = deg[:], mate[:]
            d2[a] += 1
            d2[b] += 1
            x, y = mate[a], mate[b]
            m2[x], m2[y] = y, x
            rec(k + 1, d2, m2, mask | 1 << k)

    rec(0, [0] * n, list(range(n)), 0)
    bad = set()
    for g in groups.values():
        if len(g) > 1:
            bad.update(g)
    _window_tables[(w, h)] = (es, bad)
    return _window_tables[(w, h)]


class State:
    """辺の状態と、引いた線のまとまり（両端 other・色 col）。trail で巻き戻す。"""

    __slots__ = ("g", "st", "need", "un", "other", "col", "trail", "left", "why", "uniq", "cross", "neck", "terms")

    def __init__(self, g: Grid, terms: dict, uniq=False):
        self.g = g
        self.st = [-1] * g.m
        self.need = [0 if c in g.holes else (1 if c in terms else 2) for c in range(g.n)]
        self.un = [len(g.inc[c]) for c in range(g.n)]
        self.other = list(range(g.n))
        self.col = [terms.get(c, 0) for c in range(g.n)]
        self.trail = []
        self.left = g.m
        self.why = None
        self.uniq = uniq
        self.cross = False
        self.neck = False
        self.terms = terms
        if uniq:
            g.make_windows()

    def undo(self, mark):
        st, need, un, other, col, tr = self.st, self.need, self.un, self.other, self.col, self.trail
        E = self.g.E
        while len(tr) > mark:
            t = tr.pop()
            e = t[0]
            a, b = E[e]
            un[a] += 1
            un[b] += 1
            st[e] = -1
            self.left += 1
            if len(t) > 1:
                _, x, y, cx, cy = t
                need[a] += 1
                need[b] += 1
                other[x], other[y] = a, b
                other[a], other[b] = x, y
                col[x] = col[a] = cx
                col[y] = col[b] = cy

    def put(self, e, v, front):
        """辺を決める。見えている決まりに反したら False（why に理由）。"""
        st = self.st
        if st[e] >= 0:
            if st[e] == v:
                return True
            self.why = DEAD
            return False
        a, b = self.g.E[e]
        un, need = self.un, self.need
        if v:
            other, col = self.other, self.col
            if need[a] == 0 or need[b] == 0:
                self.why = DEAD
                return False
            x, y = other[a], other[b]
            cx, cy = col[a], col[b]
            if x == b or (cx and cy and cx != cy):
                self.why = JOIN
                return False
            st[e] = 1
            self.left -= 1
            un[a] -= 1
            un[b] -= 1
            need[a] -= 1
            need[b] -= 1
            c = cx or cy
            other[x], other[y] = y, x
            col[x] = col[y] = c
            self.trail.append((e, x, y, cx, cy))
            front.update((a, b, x, y))
        else:
            st[e] = 0
            self.left -= 1
            un[a] -= 1
            un[b] -= 1
            self.trail.append((e,))
            front.add(a)
            front.add(b)
        if un[a] < need[a] or un[b] < need[b]:
            self.why = DEAD
            return False
        return True

    def close(self, front):
        """通れなくなる所を閉じる: 線の通ったマスの残りの辺、輪になる辺、ちがう色どうしになる辺。"""
        st, need, un, other, col, inc = self.st, self.need, self.un, self.other, self.col, self.g.inc
        for c in list(front):
            if not un[c]:
                continue
            k = need[c]
            if k and un[c] == k and not col[c] and other[c] == c:
                continue  # 線の来ていないマスは、色も輪も関係しない
            cc, o = col[c], other[c]
            for e, x in inc[c]:
                if st[e] < 0 and (k == 0 or x == o or (cc and col[x] and need[x] and col[x] != cc)):
                    if not self.put(e, 0, front):
                        return False
        return True

    def forced(self, front):
        """通り道が要る数しか残っていないマスの辺。"""
        st, need, un, inc = self.st, self.need, self.un, self.g.inc
        out = set()
        for c in front:
            k = need[c]
            if k and un[c] == k:
                for e, _ in inc[c]:
                    if st[e] < 0:
                        out.add(e)
        return out

    def cut_ok(self):
        """切り離しの読み: どの色も両端が残りのマスでつながり、どの残りのマスのまとまりも、両端が届く色がある。"""
        st, need, col, other, g = self.st, self.need, self.col, self.other, self.g
        inc = g.inc
        comp = [0] * g.n
        ncomp = 0
        colored = {}
        for s in range(g.n):
            if not need[s]:
                continue
            if col[s]:
                colored.setdefault(col[s], []).append(s)
                continue
            if comp[s]:
                continue
            ncomp += 1
            comp[s] = ncomp
            q = [s]
            while q:
                c = q.pop()
                o = other[c]
                if not comp[o]:
                    comp[o] = ncomp
                    q.append(o)
                for e, x in inc[c]:
                    if st[e] < 0 and not comp[x] and not col[x] and need[x]:
                        comp[x] = ncomp
                        q.append(x)
        served = 0
        for ends in colored.values():
            if len(ends) != 2:
                self.why = CUT
                return False
            a, b = ends
            ma = mb = 0
            direct = False
            for e, x in inc[a]:
                if st[e] < 0:
                    if x == b:
                        direct = True
                    else:
                        ma |= 1 << comp[x]
            for e, x in inc[b]:
                if st[e] < 0 and x != a:
                    mb |= 1 << comp[x]
            both = ma & mb & ~1
            served |= both
            if not both and not direct:
                self.why = CUT
                return False
        if served != (1 << (ncomp + 1)) - 2:
            self.why = CUT
            return False
        return True

    def cross_ok(self):
        """横切りの読み: 線を引ける所の縁を1周ずつたどり、2本の線の両端が互い違いに並ぶ縁があれば False。

        線を引ける所 = 未定の辺と、まだ色の決まらない引いた線。両端が同じ縁にある線は、縁の内側を2つに分ける。
        """
        g, st, eid = self.g, self.st, self.g.eid
        owner = [0] * g.n
        for t, k in self.terms.items():
            c = t
            while c is not None:
                owner[c] = k
                c = next((x for e, x in g.inc[c] if st[e] == 1 and not owner[x]), None)
        steps = (-g.W, 1, g.W, -1)  # 上・右・下・左

        def drawable(c, d):
            e = eid.get((c, c + steps[d]))
            return e is not None and (st[e] < 0 or st[e] == 1 and not owner[c])
        seen = set()
        for c0 in range(g.n):
            for d0 in range(4):
                if (c0, d0) in seen or not drawable(c0, d0):
                    continue
                around = []
                c, d = c0, d0
                while (c, d) not in seen:
                    seen.add((c, d))
                    if owner[c] and owner[c] not in around[-1:]:
                        around.append(owner[c])
                    c += steps[d]
                    d = next(x % 4 for x in (d + 1, d, d + 3, d + 2) if drawable(c, x % 4))
                # 挟まれた色を内側から消していく。互い違いの色だけが残る。
                while True:
                    k = next((k for k in set(around) if around.count(k) == 1), None)
                    if k is None:
                        k = next((x for x, y in zip(around, around[1:]) if x == y), None)
                        if k is None:
                            break
                        i = next(i for i in range(len(around) - 1) if around[i] == around[i + 1] == k)
                        around.pop(i)
                    else:
                        around.remove(k)
                if around:
                    self.why = CROSS
                    return False
        return True

    def neck_ok(self):
        """くびれの読み: 1マスを除くと空きが分かれる所は、線が1本しか通れない。

        そのマスを通らないとつながらない色が2つ以上あるか、残るまとまりを埋められる色が無ければ False。
        """
        g, st, need, col, other = self.g, self.st, self.need, self.col, self.other
        W, n = g.W, g.n
        R = B = 0
        for e in range(g.m):
            if st[e] < 0:
                a, b = g.E[e]
                if b == a + 1:
                    R |= 1 << a
                if b == a + W:
                    B |= 1 << a
        opened = 0
        mates = []
        ends = {}
        for c in range(n):
            if need[c]:
                if col[c]:
                    ends.setdefault(col[c], []).append(1 << c)
                else:
                    opened |= 1 << c
                    if other[c] > c:
                        mates.append(1 << c | 1 << other[c])

        def grow(f):
            return f | (f & R) << 1 | (f >> 1) & R | (f & B) << W | (f >> W) & B

        def flood(f, allowed):
            while True:
                x = grow(f) & allowed
                for p in mates:
                    if x & p:
                        x |= p & allowed
                if x == f:
                    return f
                f = x
        cols = [(a, b, grow(a), grow(b)) for a, b in ends.values()]
        rest = opened
        while rest:
            x = rest & -rest
            rest ^= x
            for p in mates:
                if p & x:
                    x = p
                    rest &= ~p
            left = opened & ~x
            comps = []
            while left:
                f = flood(left & -left, opened & ~x)
                comps.append(f)
                left &= ~f
            if len(comps) == 1 and all(ga & comps[0] and gb & comps[0] or ga & b for a, b, ga, gb in cols):
                continue
            served = 0
            touch = []
            crossing = []
            for a, b, ga, gb in cols:
                ta = tb = 0
                for i, f in enumerate(comps):
                    if ga & f:
                        ta |= 1 << i
                    if gb & f:
                        tb |= 1 << i
                touch.append(ta | tb)
                served |= ta & tb
                if not (ta & tb or ga & b):
                    crossing.append(ta | tb)
            un = (1 << len(comps)) - 1 & ~served
            if len(crossing) > 1 or un and not any(un & ~t == 0 for t in (crossing or touch)):
                self.why = NECK
                return False
        if self.neck == "wide" and len(cols) > 2:  # 検査 F1 の変種: 隣り合う（斜めも）2マスを除くと3色以上がつながらない
            for c in range(n):
                if not opened >> c & 1:
                    continue
                for d in ([c + 1] if c % W + 1 < W else []) + [y for y in (c + W - 1, c + W, c + W + 1)
                                                               if y < n and abs(y % W - c % W) < 2]:
                    if not opened >> d & 1:
                        continue
                    allowed = opened & ~(1 << c | 1 << d)
                    if len([1 for a, b, ga, gb in cols if not ga & b and not flood(ga & allowed, allowed) & gb]) > 2:
                        self.why = NECK
                        return False
        return True

    def uniq_ok(self, mark):
        """答えが1通りの近道: 引き替えられる窓ができたら除く。"""
        g, st = self.g, self.st
        seen = set()
        for t in self.trail[mark:]:
            for k in g.edge_windows[t[0]]:
                if k in seen:
                    continue
                seen.add(k)
                es, bad = g.windows[k]
                mask = 0
                for i, e in enumerate(es):
                    v = st[e]
                    if v < 0:
                        break
                    if v:
                        mask |= 1 << i
                else:
                    if mask in bad:
                        self.why = UNIQ
                        return False
        return True

    def run(self, front, limit=10**9, cut=True, each_cut=True):
        """基本の読みを段ごとに進める。1段 = 閉じる所を閉じ、通り道の決まった線を盤面へ同時に1つずつ延ばす。

        矛盾が見えた段（0 = 仮に決めた直後、k = 線を k 回延ばした後。limit まで）か、矛盾が無ければ -1 を返す。
        """
        r = 0
        mark = 0
        while True:
            if not self.close(front):
                return r
            if cut and each_cut and not self.cut_ok():
                return r
            if self.cross and not self.cross_ok():
                return r
            if self.neck and not self.neck_ok():
                return r
            if self.uniq and not self.uniq_ok(mark):
                return r
            mark = len(self.trail)
            if r >= limit:
                return -1
            on = self.forced(front)
            if not on:
                if cut and not each_cut and not self.cut_ok():
                    return r
                return -1
            front = set()
            r += 1
            for e in sorted(on):
                if not self.put(e, 1, front):
                    return r


def ends_of(paths):
    t = {}
    for i, p in enumerate(paths):
        t[p[0]] = t[p[-1]] = i + 1
    return t


def edges_of(g, paths):
    s = [0] * g.m
    for p in paths:
        for a, b in zip(p, p[1:]):
            s[g.eid[(a, b)]] = 1
    return s


# ---------------------------------------------------------------- 解探索（2つ目の解）

class Budget(Exception):
    pass


def _pick(S):
    """枝分かれの少ない色つきの線の端を選ぶ。"""
    best, bc = 99, -1
    need, col, un = S.need, S.col, S.un
    for c in range(S.g.n):
        if need[c] and un[c]:
            k = un[c] * 2 + (0 if col[c] else 3)
            if k < best:
                best, bc = k, c
    return bc


def _search(S, budget):
    """解が1つあれば True（S は解の状態のまま）。"""
    budget[0] -= 1
    if budget[0] < 0:
        raise Budget
    if S.left == 0:
        return True
    c = _pick(S)
    e = next(k for k, _ in S.g.inc[c] if S.st[k] < 0)
    for v in (1, 0):
        mark = len(S.trail)
        f = set()
        if S.put(e, v, f) and S.run(f, each_cut=False) < 0 and _search(S, budget):
            return True
        S.undo(mark)
    return False


def second_solution(g, paths, nodes=4000):
    """paths と違う解の辺を返す。無ければ None（一意解）。局面の上限に達したら Budget。返り値の2つ目は調べた局面の数。"""
    P = edges_of(g, paths)
    S = State(g, ends_of(paths))
    budget = [nodes]
    if S.run(set(range(g.n)), each_cut=False) >= 0:
        raise AssertionError("解のある盤面で矛盾")
    while S.left:
        c = _pick(S)
        e = next((k for k, _ in g.inc[c] if S.st[k] < 0 and P[k]), None)
        if e is None:
            e = next(k for k, _ in g.inc[c] if S.st[k] < 0)
        mark = len(S.trail)
        f = set()
        if S.put(e, 1 - P[e], f) and S.run(f, each_cut=False) < 0 and _search(S, budget):
            return S.st[:], nodes - budget[0]
        S.undo(mark)
        f = set()
        S.put(e, P[e], f)
        if S.run(f, each_cut=False) >= 0:
            raise AssertionError("解の側で矛盾")
    return None, nodes - budget[0]


# ---------------------------------------------------------------- 読むモデル

def human_solve(g, terms, max_depth=12, neck=True, order="tier", one=False, on_only=False, tips=False,
                cut=True, uniq=False, cross=True):
    """人の読み方で解く（読むモデル）。

    基本の読み（通り道の数・ちがう色と輪）を進め、止まった所（手詰まり）で「ここを通すと／通さないと行き詰まる」を、
    次の順でいちばん易しい段だけ、見つかるものを全部同時に当てる。
      dead  すぐ見える行き止まり（通り道の足りないマス、ちがう色どうし・輪）
      cut   すぐ見える切り離し（丸か空きが取り残される）
      cross すぐ見える横切り（同じ縁に両端のある2本の線が、互い違いに並ぶ）
      neck  すぐ見えるくびれ（1マス幅の所を2本以上が通ることになる、など）
      chain 決まる線を d 回延ばした先で、上のどれかになる（いちばん浅い d だけ）
    検査 A3 の変種: order="all0" は dead・cut・cross・neck を同時に、"rev" は neck・cross・cut・dead の順。one=True は先頭の1つだけ当てる。
    on_only=True は「通すと」だけ、tips=True は色の決まった線の先につながる辺だけを仮に決める。
    cut=False / cross=False / neck=False はその読みを使わない。neck="wide" は幅2のくびれも読む（検査 F1）。検査 D3: uniq=True は「答えは1通り」の近道を足す。
    返り値: solved, stalls（手詰まりごとの tier・深さ d・見つかった数 k・未定のマス open）、entry（最初に決まる辺の割合）、open。
    """
    S = State(g, terms, uniq)
    m, E = g.m, g.E
    out = {"solved": False, "stalls": [], "entry": 0.0, "bad": False}
    if S.run(set(range(g.n)), cut=False) >= 0:
        out["bad"] = True
        return out, S
    out["entry"] = 1 - S.left / m

    def scan(limit, use_neck):
        best, found = limit, []
        S.cross, S.neck = cross, use_neck
        for e in range(m):
            if S.st[e] >= 0 or tips and not any(S.need[c] and S.col[c] for c in E[e]):
                continue
            for v in ((1,) if on_only else (1, 0)):
                mark = len(S.trail)
                f = set()
                d = S.run(f, best, cut=cut) if S.put(e, v, f) else 0
                S.undo(mark)
                if d >= 0:
                    if d < best:
                        best, found = d, []
                    found.append((e, 1 - v, S.why))
        S.cross = S.neck = False
        return best, found

    while S.left:
        open_now = sum(1 for c in range(g.n) if S.un[c])
        best, found = scan(0, neck and order != "tier")
        if found and order != "all0":
            pick = (min if order == "tier" else max)(TIER[x[2]] for x in found)
            found = [x for x in found if TIER[x[2]] == pick]
        if not found and neck and order == "tier":
            best, found = scan(0, True)
        if not found and max_depth:
            best, found = scan(max_depth, neck)
        if not found:
            out["open"] = open_now
            return out, S
        tier = "chain" if best else TIER_NAMES[max(TIER[x[2]] for x in found)]
        out["stalls"].append({"tier": tier, "d": best, "k": len(found), "open": open_now,
                              "uniq": sum(1 for x in found if x[2] == UNIQ)})
        f = set()
        for e, v, _ in (found[:1] if one else found):
            if not S.put(e, v, f):
                out["bad"] = True
                return out, S
        if S.run(f, cut=False) >= 0:
            out["bad"] = True
            return out, S
    out["solved"] = True
    out["open"] = 0
    return out, S


# ---------------------------------------------------------------- 生成

def hamilton(g, rng, sweeps=30):
    """蛇行の路から、端のつなぎ替えをくり返した全マスの路。穴のある盤面は None になることがある。"""
    W, H = g.W, g.H
    if g.holes:
        return None
    h = []
    for r in range(H):
        row = [r * W + c for c in range(W)]
        h += row if r % 2 == 0 else row[::-1]
    pos = {c: i for i, c in enumerate(h)}
    for _ in range(g.n * sweeps // 4):
        if rng.random() < 0.5:
            h.reverse()
            for i, c in enumerate(h):
                pos[c] = i
        o = [pos[x] for x in g.nb[h[0]] if pos[x] > 1]
        if o:
            j = rng.choice(o)
            h[:j] = h[:j][::-1]
            for i in range(j):
                pos[h[i]] = i
    return h


def initial_paths(g, K, mn, rng):
    if g.holes:
        return initial_with_holes(g, K, mn, rng)
    h = hamilton(g, rng)
    while True:
        cuts = [0] + sorted(rng.sample(range(1, g.n), K - 1)) + [g.n]
        if all(b - a >= mn for a, b in zip(cuts, cuts[1:])):
            return [h[a:b] for a, b in zip(cuts, cuts[1:])]


def initial_with_holes(g, K, mn, rng):
    """穴のある盤面: 1マスの路から、端どうしをつなぐ・つなぎ替えるをくり返して K 本まで減らす。"""
    paths = [[c] for c in range(g.n) if c not in g.holes]
    for _ in range(200000):
        if len(paths) <= K and all(len(p) >= mn for p in paths):
            return paths if len(paths) == K else None
        i, j = rng.randrange(len(paths)), rng.randrange(len(paths))
        if rng.random() < 0.5:
            paths[i].reverse()
        if rng.random() < 0.5:
            paths[j].reverse()
        if i != j and paths[j][0] in g.nb[paths[i][-1]] and len(paths) > K:
            paths[i] += paths[j]
            paths.pop(j)
        else:
            q = move(g, paths, 1, rng)
            if q:
                paths = q
    return None


def move(g, paths, mn, rng):
    """線の端を1か所つなぎ替える。線の本数は変わらない。"""
    i, j = rng.randrange(len(paths)), rng.randrange(len(paths))
    pi, pj = paths[i], paths[j]
    if rng.random() < 0.5:
        pi = pi[::-1]
    if i == j:
        nb = g.nb[pi[0]]
        o = [k for k in range(2, len(pi)) if pi[k] in nb]
        if not o:
            return None
        k = rng.choice(o)
        new = paths[:]
        new[i] = pi[:k][::-1] + pi[k:]
        return new
    if rng.random() < 0.5:
        pj = pj[::-1]
    nb = g.nb[pj[0]]
    o = [k for k in range(len(pi)) if pi[k] in nb and len(pi) - k - 1 >= mn]
    if not o:
        return None
    k = rng.choice(o)
    new = paths[:]
    new[j] = pi[:k + 1] + pj
    new[i] = pi[k + 1:]
    return new


def open_cells(g, terms, depth, stop=10**9):
    """読むモデルが深さ depth までで決められないマスの数（つなぎ替えの評価に使う速い版。手詰まりは数えない）。"""
    S = State(g, terms)
    if S.run(set(range(g.n)), cut=False) >= 0:
        return g.n
    m, st = g.m, S.st
    last = -1  # 最後に何か決まった辺。1周して何も決まらなければ終わり
    e = 0
    while S.left:
        if st[e] < 0:
            for v in (1, 0):
                mark = len(S.trail)
                f = set()
                bad = not S.put(e, v, f) or S.run(f, depth) >= 0
                S.undo(mark)
                if bad:
                    f = set()
                    if not S.put(e, 1 - v, f) or S.run(f, cut=False) >= 0:
                        return g.n
                    last = e
                    break
        e = (e + 1) % m
        if e == max(last, 0):
            break
    un = S.un
    return sum(1 for c in range(g.n) if un[c])


def climb(g, K, mn, depth, rng, steps=1500, temp=0.6, start=None):
    """つなぎ替えで「読むモデルが深さ depth までで決められないマスの数」を減らし、0（一意で、先を読めば解ける）にする。

    0 になった線の組か None と、試したつなぎ替えの数を返す。
    """
    paths = start or initial_paths(g, K, mn, rng)
    if paths is None:
        return None, 0
    cur = open_cells(g, ends_of(paths), depth)
    n = 0
    while cur and n < steps:
        q = move(g, paths, mn, rng)
        if q is None or len(q[0]) < 1:
            continue
        n += 1
        v = open_cells(g, ends_of(q), depth)
        if v <= cur or rng.random() < pow(2.718281828, -(v - cur) / (temp * 4)):
            paths, cur = q, v
    return (paths if cur == 0 else None), n
