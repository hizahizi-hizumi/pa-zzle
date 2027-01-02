"""パイプパズルの難易度の調査。標準ライブラリだけで動く。

使い方: python3 pipe_puzzle_difficulty.py <check|unique|sizes|assign|levels|plans|variants|kinds|naive|extras|supply|hand|all|expected>

マスは左上から右へ、上から下へ 0, 1, 2… と数える。
向きは4ビットで、上=1・右=2・下=4・左=8。種類は行き止まり d・まっすぐ s・曲がり c・三つまた t。
パイプの最初の向きは読みに関係しないので、問題は種類の並びだけで表す。
"""

from __future__ import annotations

import json
import random
import sys
import time
from collections import Counter
from multiprocessing import Pool
from pathlib import Path
from statistics import median

SEED = 20270102
STEP = ((0, -1), (1, 0), (0, 1), (-1, 0))
TURNS = {"d": (1, 2, 4, 8), "s": (5, 10), "c": (3, 6, 12, 9), "t": (7, 14, 13, 11)}
DEG = {"d": 1, "s": 2, "c": 2, "t": 3}
START = {k: sum(1 << m for m in v) for k, v in TURNS.items()}
ON = [sum(1 << m for m in range(16) if m >> d & 1) for d in range(4)]
OFF = [sum(1 << m for m in range(16) if not m >> d & 1) for d in range(4)]
KIND = {m: k for k, v in TURNS.items() for m in v}


class Info(dict):
    """向きの候補の集まりから (必ず開く口, 開きうる口, 候補の一覧) を引く。"""

    def __missing__(self, c: int):
        ms = [m for m in range(16) if c >> m & 1]
        must, may = 15, 0
        for m in ms:
            must &= m
            may |= m
        self[c] = (must, may, ms)
        return self[c]


INFO = Info()


class Topo:
    cache: dict[tuple[int, int], "Topo"] = {}

    def __init__(self, cols: int, rows: int):
        self.cols, self.rows, self.n = cols, rows, cols * rows
        self.nb = []
        for i in range(self.n):
            x, y = i % cols, i // cols
            row = []
            for dx, dy in STEP:
                a, b = x + dx, y + dy
                row.append(b * cols + a if 0 <= a < cols and 0 <= b < rows else -1)
            self.nb.append(row)

    @classmethod
    def of(cls, cols: int, rows: int) -> "Topo":
        if (cols, rows) not in cls.cache:
            cls.cache[cols, rows] = cls(cols, rows)
        return cls.cache[cols, rows]


# ---------------------------------------------------------------- 生成


def grow(t: Topo, rng: random.Random, newest: float) -> list[int]:
    """枝の先から伸ばす割合 newest を変えて、三つまたまでの全域木を作る。0 は丸く広がり、1 に近いほど長い管になる。"""
    while True:
        mask = [0] * t.n
        first = rng.randrange(t.n)
        seen = {first}
        live = [first]
        while live and len(seen) < t.n:
            k = len(live) - 1 if rng.random() < newest else rng.randrange(len(live))
            i = live[k]
            ways = [d for d in range(4) if t.nb[i][d] >= 0 and t.nb[i][d] not in seen]
            if not ways or mask[i].bit_count() == 3:
                live.pop(k)
                continue
            d = rng.choice(ways)
            j = t.nb[i][d]
            mask[i] |= 1 << d
            mask[j] |= 1 << (d + 2) % 4
            seen.add(j)
            live.append(j)
        if len(seen) == t.n:
            return mask


def kinds(mask: list[int]) -> str:
    return "".join(KIND[m] for m in mask)


# ---------------------------------------------------------------- 読むモデル


class Bad(Exception):
    pass


class State:
    """分かっている口と、つながったまとまり。まとまりの残りの口の数は、種類を見れば数えられる。"""

    __slots__ = ("t", "cand", "on", "off", "comp", "mem", "opn")

    def __init__(self, t: Topo, kind: str, walls: tuple[tuple[int, int], ...] = ()):
        self.t = t
        self.cand = [START[k] for k in kind]
        self.on = [0] * t.n
        self.off = [0] * t.n
        self.comp = list(range(t.n))
        self.mem = [[i] for i in range(t.n)]
        self.opn = [DEG[k] for k in kind]
        for i in range(t.n):
            for d in range(4):
                if t.nb[i][d] < 0:
                    self.off[i] |= 1 << d
        for i, d in walls:
            self.off[i] |= 1 << d
            self.off[t.nb[i][d]] |= 1 << (d + 2) % 4

    def copy(self) -> "State":
        s = State.__new__(State)
        s.t, s.cand, s.on, s.off = self.t, self.cand[:], self.on[:], self.off[:]
        s.comp, s.mem, s.opn = self.comp[:], self.mem[:], self.opn[:]
        return s

    def put(self, i: int, d: int, val: bool) -> bool:
        """口 (i, d) を開く・閉じると決める。新しく決まったら True。"""
        b = 1 << d
        if (self.on[i] | self.off[i]) & b:
            if bool(self.on[i] & b) != val:
                raise Bad
            return False
        j = self.t.nb[i][d]
        c = 1 << (d + 2) % 4
        if not val:
            self.off[i] |= b
            self.off[j] |= c
            return True
        self.on[i] |= b
        self.on[j] |= c
        p, q = self.comp[i], self.comp[j]
        if p == q:
            raise Bad
        if len(self.mem[p]) < len(self.mem[q]):
            p, q = q, p
        for k in self.mem[q]:
            self.comp[k] = p
        self.mem[p] = self.mem[p] + self.mem[q]
        self.opn[p] += self.opn[q] - 2
        if not self.opn[p] and len(self.mem[p]) < self.t.n:
            raise Bad
        return True

    def closes(self, i: int, m: int) -> str | None:
        """向き m がすぐに輪か閉じた形を作るか。"""
        new = m & ~self.on[i]
        if not new:
            return None
        nb, comp = self.t.nb[i], self.comp
        home = comp[i]
        seen = [home]
        left, size = self.opn[home], len(self.mem[home])
        for d in range(4):
            if new >> d & 1:
                q = comp[nb[d]]
                if q in seen:
                    return "loop"
                seen.append(q)
                left += self.opn[q] - 2
                size += len(self.mem[q])
        return "shut" if not left and size < self.t.n else None


def look(s: State, i: int) -> int:
    """端と、分かっている口だけで残る候補。"""
    c = s.cand[i]
    a, b = s.on[i], s.off[i]
    for d in range(4):
        if a >> d & 1:
            c &= ON[d]
        elif b >> d & 1:
            c &= OFF[d]
    if not c:
        raise Bad
    return c


PART = True  # 向きが決まる前のパイプの、必ず開く口・必ず閉じる口も手がかりにするか


def news(s: State, i: int) -> list[tuple[int, int, bool]]:
    """候補がそろって開く口・閉じる口のうち、まだ分かっていないもの。"""
    if not PART and s.cand[i] & (s.cand[i] - 1):
        return []
    must, may, _ = INFO[s.cand[i]]
    got = []
    for d in range(4):
        if not (s.on[i] | s.off[i]) >> d & 1:
            if must >> d & 1:
                got.append((i, d, True))
            elif not may >> d & 1:
                got.append((i, d, False))
    return got


def local(s: State, first=None, log: list | None = None) -> bool:
    """端と隣だけで決まる所を、同時に決まる段ごとに最後まで決める。log には段ごとの決まったマスを足す。"""
    dirty = range(s.t.n) if first is None else first
    any_new = False
    while True:
        out = []
        fixed = []
        for i in dirty:
            c = look(s, i)
            if c != s.cand[i]:
                s.cand[i] = c
                any_new = True
                if not c & (c - 1):
                    fixed.append(i)
            out += news(s, i)
        if fixed and log is not None:
            log.append(fixed)
        if not out:
            return any_new
        any_new = True
        nxt = set()
        for i, d, v in out:
            if s.put(i, d, v):
                nxt.add(i)
                nxt.add(s.t.nb[i][d])
        dirty = sorted(nxt)


def shapes(s: State) -> tuple[list[int], Counter]:
    """輪か閉じた形をすぐ作る向きを、盤面全体で1回ずつ外す。"""
    hit, why = [], Counter()
    for i in range(s.t.n):
        c = s.cand[i]
        if not c & (c - 1):
            continue
        keep = c
        for m in INFO[c][2]:
            r = s.closes(i, m)
            if r:
                keep &= ~(1 << m)
                why[r] += 1
        if keep != c:
            hit.append((i, keep))
    for i, keep in hit:
        if not keep:
            raise Bad
        s.cand[i] = keep
    return [i for i, _ in hit], why


def settle(s: State, log: list | None = None, why: Counter | None = None, first=None) -> int:
    """端・隣・輪・閉じた形で決まる所を最後まで決める。返すのは、輪か閉じた形が要った回数。"""
    local(s, first, log)
    times = 0
    while True:
        hit, w = shapes(s)
        if not hit:
            return times
        times += 1
        if why is not None:
            why.update(w)
        if log is not None:
            done = [i for i in hit if not s.cand[i] & (s.cand[i] - 1)]
            if done:
                log.append(done)
        local(s, hit, log)


def assume(s0: State, i0: int, m0: int, deep: int, shape: bool = True, want: bool = False):
    """i0 を m0 に向けたと仮に考え、決まる所を段ごとに追う。

    食い違いが見つかれば (段の数, 頭に置くパイプの数)。見つからなければ None（want なら、そこまでに決まった口）。
    頭に置くパイプは、食い違いの理由をたどって要るものだけを数え、仮に向けた1本と、食い違った1本も入れる。
    """
    s = s0.copy()
    nbs, n = s.t.nb, s.t.n
    s.cand[i0] = 1 << m0
    esup: dict[tuple[int, int], int] = {}
    rs: dict[int, int] = {i0: 1 << i0}
    csup: dict[int, int] = {}
    todo = [(i, d, v, 1 << i0) for i, d, v in news(s, i0)]
    found: dict[tuple[int, int], bool] = {}
    for layer in range(1, deep + 1):
        bad = []
        cells, comps = set(), set()
        for i, d, v, sup in todo:
            b = 1 << d
            j = nbs[i][d]
            e = (i, d) if i < j else (j, (d + 2) % 4)
            if (s.on[i] | s.off[i]) & b:
                if bool(s.on[i] & b) != v:
                    bad.append(sup | esup.get(e, 0))
                elif e in esup and sup.bit_count() < esup[e].bit_count():
                    esup[e] = sup
                continue
            esup[e] = sup
            found[e] = v
            cells.add(i)
            cells.add(j)
            c = 1 << (d + 2) % 4
            if not v:
                s.off[i] |= b
                s.off[j] |= c
                continue
            s.on[i] |= b
            s.on[j] |= c
            p, q = s.comp[i], s.comp[j]
            ps = csup.get(p, 0) | csup.get(q, 0) | sup
            if p == q:
                bad.append(ps)
                continue
            if len(s.mem[p]) < len(s.mem[q]):
                p, q = q, p
            for k in s.mem[q]:
                s.comp[k] = p
            s.mem[p] = s.mem[p] + s.mem[q]
            s.opn[p] += s.opn[q] - 2
            csup[p] = ps
            comps.add(p)
            if not s.opn[p] and len(s.mem[p]) < n:
                bad.append(ps)
        if bad:
            return layer, min(x.bit_count() for x in bad)
        if shape:
            for p in {s.comp[s.mem[q][0]] for q in comps}:
                for k in s.mem[p]:
                    free = 15 & ~(s.on[k] | s.off[k])
                    if free:
                        cells.add(k)
                        for d in range(4):
                            if free >> d & 1:
                                cells.add(nbs[k][d])
        todo = []
        for j in sorted(cells):
            c = s.cand[j]
            if not c & (c - 1):
                m = INFO[c][2][0]
                if m & s.off[j] or s.on[j] & ~m:
                    x = [esup.get((j, d) if j < nbs[j][d] else (nbs[j][d], (d + 2) % 4), 0) for d in range(4) if (m & s.off[j] | s.on[j] & ~m) >> d & 1]
                    bad.append(rs.get(j, 0) | 1 << j | min(x, key=int.bit_count))
                    continue
                keep, why = c, rs.get(j, 0)
            else:
                keep, why = c, rs.get(j, 0)
                for m in INFO[c][2]:
                    clash = m & s.off[j] | s.on[j] & ~m
                    opts = []
                    if clash:
                        for d in range(4):
                            if clash >> d & 1:
                                k = nbs[j][d]
                                opts.append(esup.get((j, d) if j < k else (k, (d + 2) % 4), 0) if k >= 0 else 0)
                    elif shape and s.closes(j, m):
                        x = csup.get(s.comp[j], 0)
                        for d in range(4):
                            if (m & ~s.on[j]) >> d & 1:
                                x |= csup.get(s.comp[nbs[j][d]], 0)
                        opts.append(x)
                    if opts:
                        keep &= ~(1 << m)
                        why |= min(opts, key=int.bit_count)
            if not keep:
                bad.append(why | 1 << j)
                continue
            s.cand[j] = keep
            rs[j] = why
            todo += [(a, d, v, why | 1 << j) for a, d, v in news(s, j)]
        if bad:
            return layer, min(x.bit_count() for x in bad)
        if not todo:
            break
    return found if want else None


def gates(s: State) -> list[tuple[int, int]]:
    """開きうる口だけで盤面をつないだとき、閉じると盤面が2つに割れる所（まだ分かっていない口）。"""
    t = s.t
    num = [0] * t.n
    low = [0] * t.n
    got, clock = [], 1
    num[0] = low[0] = 1
    stack = [(0, -1, 0)]
    while stack:
        i, back, d = stack.pop()
        if d == 4:
            if back >= 0:
                p = t.nb[i][back]
                low[p] = min(low[p], low[i])
                if low[i] > num[p] and not s.on[i] >> back & 1:
                    got.append((i, back))
            continue
        stack.append((i, back, d + 1))
        j = t.nb[i][d]
        if j < 0 or d == back or s.off[i] >> d & 1:
            continue
        if num[j]:
            low[i] = min(low[i], num[j])
        else:
            clock += 1
            num[j] = low[j] = clock
            stack.append((j, (d + 2) % 4, 0))
    return got


DEEP = 8


def read(t: Topo, kind: str, key: str = "depth", deep: int = DEEP, gate: bool = False, both: bool = False, shape: bool = True, walls=(), pick_by: str = "few") -> dict:
    """読むモデル。1つの問題の読みを測る。

    端・隣 → 輪・閉じた形 → 仮に向ける、の順に、浅い読みで進めなくなったときだけ次を使う。
    仮に向けるときは、残ったパイプの全部の向きを試し、いちばん浅い読みで外れるものを同時に外す。
    """
    s = State(t, kind, walls)
    f: dict = {"kind": kind, "cols": t.cols, "rows": t.rows}
    log: list[list[int]] = []
    why: Counter = Counter()
    edge = sum(1 for i in range(t.n) if not (c := look(s, i)) & (c - 1))
    local(s, None, log)
    f["edge"] = edge
    f["local"] = sum(map(len, log))
    f["shape_times"] = settle(s, log, why)
    f["shape"] = sum(map(len, log)) - f["local"]
    f["loop"], f["shut"] = why["loop"], why["shut"]
    f["stuck"] = t.n - sum(map(len, log))
    hyp: list[tuple[int, int, int]] = []
    f["gate"] = 0
    f["both"] = 0
    while any(c & (c - 1) for c in s.cand):
        if gate:
            g = gates(s)
            if g:
                f["gate"] += 1
                for i, d in g:
                    s.put(i, d, True)
                local(s, None, log)
                f["shape_times"] += settle(s, log, why)
                continue
        best, outs = None, []
        for i in range(t.n):
            c = s.cand[i]
            if not c & (c - 1):
                continue
            for m in INFO[c][2]:
                limit = best[0] if best and key == "depth" else deep
                r = assume(s, i, m, limit, shape)
                if r is None:
                    continue
                k = r if key == "depth" else (r[1], r[0])
                k0 = k[0]
                if best is None or k0 < best[0]:
                    best, outs = (k0,), []
                if k0 == best[0]:
                    outs.append((i, m, r))
        if both and (best is None or best[0] > 1):
            agreed = agree(s, best[0] - 1 if best else deep)
            if agreed:
                f["both"] += 1
                for i, d, v in agreed:
                    s.put(i, d, v)
                f["shape_times"] += settle(s, log, why)
                continue
        if best is None:
            f["ok"] = False
            f["hyp"] = hyp
            f["left"] = sum(1 for c in s.cand if c & (c - 1))
            return f
        # 同じ段で外れるもののうち、頭に置く数がいちばん少ないものから当てる
        few = min(r[1] for _, _, r in outs)
        pick = [(i, m, r) for i, m, r in outs if r[1] == few or pick_by == "all"]
        if pick_by in ("first", "last"):
            pick = [pick[0 if pick_by == "first" else -1]]
        hyp.append((pick[0][2][0], few, len(pick)))
        hit = []
        for i, m, _ in pick:
            s.cand[i] &= ~(1 << m)
            hit.append(i)
        done = [i for i in sorted(set(hit)) if not s.cand[i] & (s.cand[i] - 1)]
        if done:
            log.append(done)
        local(s, sorted(set(hit)), log)
        f["shape_times"] += settle(s, log, why)
    f["ok"] = True
    f["hyp"] = hyp
    f["left"] = 0
    f["steps"] = len(log)
    f["depth"] = max((h[0] for h in hyp), default=0)
    f["hold"] = max((h[1] for h in hyp), default=1)
    f["times"] = len(hyp)
    f["answer"] = [INFO[c][2][0] for c in s.cand]
    return f


def agree(s: State, deep: int) -> list[tuple[int, int, bool]]:
    """残ったどの向きでも同じになる口。"""
    got = {}
    for i in range(s.t.n):
        c = s.cand[i]
        if not c & (c - 1):
            continue
        common = None
        for m in INFO[c][2]:
            r = assume(s, i, m, deep, True, True)
            if not isinstance(r, dict):
                continue
            common = dict(r) if common is None else {e: v for e, v in common.items() if r.get(e) == v}
            if not common:
                break
        got.update(common or {})
    return [(i, d, v) for (i, d), v in got.items()]


# ---------------------------------------------------------------- 素朴な解き方


def trial(t: Topo, kind: str, rng: random.Random, tier: int, cap: int = 60, src: int | None = None) -> tuple[bool, int, int, int]:
    """水の出る所から順に、水が広がる向きへ回し、行き詰まったら戻す。

    tier 0: 端と隣の食い違いだけを見る。1: 輪と閉じた形も見る。2: 2段先までの仮置きもする。
    返すのは (cap 回までの戻しで解けたか, 戻した回数, 選んだ回数, 戻すときに向け直すパイプの数の合計)。
    """
    src = (t.rows // 2) * t.cols + t.cols // 2 if src is None else src
    back = picks = undone = 0

    def tidy(s: State) -> None:
        if tier == 0:
            local(s)
            return
        settle(s)
        while tier >= 2:
            hit = []
            for i in range(t.n):
                c = s.cand[i]
                if c & (c - 1):
                    for m in INFO[c][2]:
                        if assume(s, i, m, 2):
                            hit.append((i, m))
            if not hit:
                return
            for i, m in hit:
                s.cand[i] &= ~(1 << m)
                if not s.cand[i]:
                    raise Bad
            settle(s)

    def go(s: State) -> bool:
        nonlocal back, picks, undone
        try:
            tidy(s)
        except Bad:
            return False
        loose = [i for i in range(t.n) if s.cand[i] & (s.cand[i] - 1)]
        if not loose:
            return len(s.mem[s.comp[0]]) == t.n
        wet = set(s.mem[s.comp[src]])
        near = [i for i in loose if i in wet] or [i for i in loose if any(j in wet for j in t.nb[i])] or loose
        i = rng.choice(near)
        picks += 1
        ways = []
        for m in INFO[s.cand[i]][2]:
            gain = sum(len(s.mem[s.comp[t.nb[i][d]]]) for d in range(4) if (m & ~s.on[i]) >> d & 1)
            ways.append((-gain, rng.random(), m))
        for _, _, m in sorted(ways):
            u = s.copy()
            u.cand[i] = 1 << m
            if go(u):
                return True
            back += 1
            undone += sum(1 for a, b in zip(s.cand, u.cand) if a & (a - 1) and not b & (b - 1))
            if back > cap:
                return False
        return False

    ok = go(State(t, kind))
    return ok and back <= cap, back, picks, undone


def flood(t: Topo, face: list[int], src: int) -> int:
    seen = 1 << src
    stack = [src]
    k = 1
    while stack:
        i = stack.pop()
        for d in range(4):
            if face[i] >> d & 1:
                j = t.nb[i][d]
                if j >= 0 and face[j] >> (d + 2) % 4 & 1 and not seen >> j & 1:
                    seen |= 1 << j
                    k += 1
                    stack.append(j)
    return k


def spin(m: int, k: int = 1) -> int:
    for _ in range(k):
        m = (m << 1 | m >> 3) & 15
    return m


def taps(face: list[int], answer: list[int]) -> int:
    return sum(next(k for k in range(4) if spin(a, k) == b) for a, b in zip(face, answer))


def pour(t: Topo, answer: list[int], rng: random.Random, times: int = 3) -> tuple[bool, float]:
    """何も読まず、水がいちばん広がる回し方だけを選ぶ。広がらなければ水の隣を適当に回す。必要な回数の times 倍まで。"""
    src = (t.rows // 2) * t.cols + t.cols // 2
    face = [spin(m, rng.randrange(4)) for m in answer]
    need = max(1, taps(face, answer))
    used, best = 0, flood(t, face, src)
    peak = best
    while used < need * times and best < t.n:
        seen, stack = {src}, [src]
        while stack:
            i = stack.pop()
            for d in range(4):
                if face[i] >> d & 1:
                    j = t.nb[i][d]
                    if j >= 0 and face[j] >> (d + 2) % 4 & 1 and j not in seen:
                        seen.add(j)
                        stack.append(j)
        near = sorted(seen | {j for i in seen for j in t.nb[i] if j >= 0})
        opts = []
        for i in near:
            old = face[i]
            for k in range(1, 2 if old in (5, 10) else 4):
                face[i] = spin(old, k)
                v = flood(t, face, src)
                if v > best:
                    opts.append(((v - best) / k, rng.random(), i, k))
            face[i] = old
        if opts:
            _, _, i, k = max(opts)
        else:
            i, k = rng.choice(near), rng.randrange(1, 4)
        face[i] = spin(face[i], k)
        used += k
        best = flood(t, face, src)
        peak = max(peak, best)
    return best == t.n, peak / t.n


# ---------------------------------------------------------------- 表


def pct(v: list[float], p: float) -> float:
    v = sorted(v)
    return v[min(len(v) - 1, int(p * len(v)))] if v else float("nan")


def trio(v: list[float], digits: int = 0) -> str:
    return "/".join(f"{pct(v, p):.{digits}f}" for p in (0.1, 0.5, 0.9)) if v else "-"


def rank(a: list[float], b: list[float]) -> float:
    def order(v):
        idx = sorted(range(len(v)), key=v.__getitem__)
        r = [0.0] * len(v)
        k = 0
        while k < len(idx):
            e = k
            while e + 1 < len(idx) and v[idx[e + 1]] == v[idx[k]]:
                e += 1
            for q in range(k, e + 1):
                r[idx[q]] = (k + e) / 2
            k = e + 1
        return r

    if len(a) < 3:
        return float("nan")
    x, y = order(a), order(b)
    mx, my = sum(x) / len(x), sum(y) / len(y)
    u = sum((p - mx) * (q - my) for p, q in zip(x, y))
    v = (sum((p - mx) ** 2 for p in x) * sum((q - my) ** 2 for q in y)) ** 0.5
    return u / v if v else float("nan")


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for r in rows:
        print("| " + " | ".join(map(str, r)) + " |")
    print()


# ---------------------------------------------------------------- 水を追う解き方（採点の前提の観点の模型と同じ動き）


def chase(t: Topo, kind: str, answer: list[int], rng: random.Random, seen_shapes: bool = False, stop: int | None = None) -> tuple[bool, int, int, int]:
    """先に読める所を合わせ、残りは水の先のパイプを、水を受けて隣と食い違わない向きで止める。合わなくなったら1つ前へ戻る。

    先に読む範囲は、端と隣だけか、seen_shapes なら輪と閉じた形も。
    stop 周を超えたらやめる。返すのは (解けたか, 余分な周, 回した回数, 必要な回数)。
    """
    s = State(t, kind)
    settle(s) if seen_shapes else local(s)
    face = [spin(m, rng.randrange(4)) for m in answer]
    size = [len(TURNS[k]) for k in kind]
    need = [next(k for k in range(4) if spin(a, k) == b) for a, b in zip(face, answer)]
    used = [0] * t.n
    st = [0] * t.n
    src = rng.randrange(t.n)
    total = 0
    cap = 30 * t.n

    def turn(i: int, m: int) -> None:
        nonlocal total
        while face[i] != m:
            face[i] = spin(face[i])
            used[i] += 1
            total += 1

    for i, c in enumerate(s.cand):
        if not c & (c - 1):
            st[i] = answer[i]
            turn(i, answer[i])

    def options(i: int) -> list[int]:
        got, m = [], face[i]
        for _ in range(size[i]):
            for d in range(4):
                j = t.nb[i][d]
                if j < 0:
                    if m >> d & 1:
                        break
                elif st[j] and (m >> d & 1) != (st[j] >> (d + 2) % 4 & 1):
                    break
            else:
                got.append(m)
            m = spin(m)
        return got

    def front() -> list[int]:
        if not st[src]:
            return [src]
        seen, q, got = {src}, [src], []
        while q:
            i = q.pop()
            for d in range(4):
                if st[i] >> d & 1:
                    j = t.nb[i][d]
                    if not st[j]:
                        got.append(j)
                    elif j not in seen:
                        seen.add(j)
                        q.append(j)
        return got

    stack: list[tuple[int, list[int]]] = []
    ok = False
    while total <= cap:
        if stop is not None and sum(max(0, u - w) // z for u, w, z in zip(used, need, size)) > stop:
            break
        f = front()
        if f:
            i = rng.choice(f)
            ways = options(i)
        elif all(st):
            ok = True
            break
        else:
            i, ways = -1, []
        while not ways and stack:
            if i >= 0:
                st[i] = 0
            i, ways = stack.pop()
        if not ways:
            break
        m = ways.pop(0)
        turn(i, m)
        st[i] = m
        stack.append((i, ways))
    laps = sum(max(0, u - w) // z for u, w, z in zip(used, need, size))
    return ok, laps, total, sum(need)


def pushed(t: Topo, kind: str, answer: list[int], runs: int = 20, seen_shapes: bool = False, laps: int = 2) -> float:
    """余分が laps 周までで解けた割合。問題ごとに決まった乱数で測る。"""
    rng = random.Random(f"{kind}-{t.cols}")
    return sum(chase(t, kind, answer, rng, seen_shapes, laps)[0] for _ in range(runs)) / runs


# ---------------------------------------------------------------- 作り変え


def swap(t: Topo, mask: list[int], rng: random.Random) -> list[int]:
    """つなぎ目を1か所外し、2つに分かれた木を別の所でつなぎ直す。"""
    while True:
        i = rng.randrange(t.n)
        d = rng.choice([d for d in range(4) if mask[i] >> d & 1])
        j = t.nb[i][d]
        m = mask[:]
        m[i] &= ~(1 << d)
        m[j] &= ~(1 << (d + 2) % 4)
        side, q = {i}, [i]
        while q:
            a = q.pop()
            for e in range(4):
                b = t.nb[a][e]
                if m[a] >> e & 1 and b not in side:
                    side.add(b)
                    q.append(b)
        opts = [
            (a, e, b)
            for a in sorted(side)
            if m[a].bit_count() < 3
            for e in range(4)
            if (b := t.nb[a][e]) >= 0 and b not in side and m[b].bit_count() < 3 and (a, b) != (i, j)
        ]
        if not opts:
            continue
        a, e, b = rng.choice(opts)
        m[a] |= 1 << e
        m[b] |= 1 << (e + 2) % 4
        if all(m):
            return m


# ---------------------------------------------------------------- レベルの基準と、狙った作り変え

INF = 999
# 特徴: (下限, 上限)。割合の特徴は盤のマスの数に対する割合
LEVELS = {
    1: {"depth": (0, 0), "shape_times": (0, 0)},
    2: {"depth": (0, 0), "shape_times": (2, INF), "shape_share": (0.15, 1)},
    3: {"depth": (1, 2), "hold": (2, 3), "times": (2, 4), "stuck_share": (0.2, 1), "straight_share": (0.08, 1), "luck": (0, 0.5)},
    4: {"depth": (2, 2), "hold": (4, 5), "heavy": (2, INF), "times": (3, 9), "stuck_share": (0.35, 1), "straight_share": (0.08, 1), "luck": (0, 0.35)},
    5: {"depth": (3, 4), "hold": (5, 8), "far": (2, INF), "times": (4, 14), "stuck_share": (0.5, 1), "straight_share": (0.08, 1), "luck": (0, 0.25)},
}
WEIGHT = {"shape_share": 20, "stuck_share": 20, "straight_share": 20, "depth": 3}


def features(f: dict) -> dict:
    n = f["cols"] * f["rows"]
    f["shape_share"] = f["shape"] / n
    f["stuck_share"] = f["stuck"] / n
    f["local_share"] = f["local"] / n
    f["straight_share"] = f["kind"].count("s") / n
    f["heavy"] = sum(h[1] >= 4 for h in f["hyp"])
    f["far"] = sum(h[0] >= 3 for h in f["hyp"])
    return f


def gap(f: dict, spec: dict) -> float:
    """基準からの離れ具合。当てて通る見込み（luck）だけは、測るのが重いので別に見る。"""
    d = 0.0
    for k, (lo, hi) in spec.items():
        if k != "luck":
            v = f[k]
            d += (lo - v if v < lo else v - hi if v > hi else 0) * WEIGHT.get(k, 1)
    return d


def luck(f: dict) -> float:
    """端・隣・輪・閉じた形だけを読み、残りを当てずっぽうで決める人が、1回も外さずに解ける見込み。

    残った候補がいちばん少ないパイプから1本、向きを1つ、どちらも均等に選び、決まる所を全部進めて、また選ぶ。
    答えは1つなので、外さないのは毎回答えの向きを選んだとき。乱数は使わず、全部の選び方を足し合わせる。
    """
    if "luck" in f:
        return f["luck"]
    memo: dict[tuple[int, ...], float] = {}

    def go(s: State) -> float:
        key = tuple(s.cand)
        if key not in memo:
            loose = [(c.bit_count(), i) for i, c in enumerate(s.cand) if c & (c - 1)]
            total = 0.0
            few = [i for k, i in loose if k == min(loose)[0]]
            for i in few:
                u = s.copy()
                u.cand[i] = 1 << f["answer"][i]
                settle(u, first=[i])
                total += go(u) / s.cand[i].bit_count()
            memo[key] = total / len(few) if few else 1.0
        return memo[key]

    s = State(Topo.of(f["cols"], f["rows"]), f["kind"])
    settle(s)
    f["luck"] = round(go(s), 6)
    return f["luck"]


def level_of(f: dict) -> int | None:
    """どのレベルの組み合わせにも当たらなければ None（提供範囲外）。"""
    for k, spec in LEVELS.items():
        if gap(f, spec) == 0:
            return k if "luck" not in spec or luck(f) <= spec["luck"][1] else None
    return None


def turn_kind(cols: int, rows: int, kind: str) -> list[tuple[int, int, str]]:
    """回転・反転の8通り。"""
    got = []
    grid = [list(kind[y * cols : (y + 1) * cols]) for y in range(rows)]
    for _ in range(4):
        for g in (grid, [row[::-1] for row in grid]):
            got.append((len(g[0]), len(g), "".join("".join(row) for row in g)))
        grid = [list(row) for row in zip(*grid[::-1])]
    return got


def steady(f: dict, spec: dict) -> bool:
    """盤を回しても裏返しても、食い違いを1つずつ左上から・右下から外しても、同じレベルの基準に入るか。"""
    forms = [(c, r, k, "few") for c, r, k in turn_kind(f["cols"], f["rows"], f["kind"])[1:]]
    forms += [(f["cols"], f["rows"], f["kind"], way) for way in ("first", "last")]
    return all(gap(features(read(Topo.of(c, r), k, pick_by=way)), spec) == 0 for c, r, k, way in forms)


def make(t: Topo, spec: dict, rng: random.Random, tries: int = 0, deep: int = 0) -> tuple[dict | None, int]:
    """乱数の木から始め、基準に近づくか同じ近さの作り変えだけを受け入れる。返すのは (問題, 読んだ候補の数)。"""
    deep = deep or spec["depth"][1]
    cap = spec["luck"][1] if "luck" in spec else None
    used = 0

    def far(f: dict) -> tuple[float, float]:
        g = gap(f, spec)
        return g, max(0.0, luck(f) - cap) if cap is not None and not g else 0.0

    while True:
        mask = grow(t, rng, rng.choice((0, 0.5, 0.9)))
        f = read(t, kinds(mask), deep=deep)
        used += 1
        if f["ok"]:
            break
    f = features(f)
    g = far(f)
    tries = tries or 30 * t.n
    while True:
        if g == (0, 0) and steady(f, spec):
            return f, used
        if used >= tries:
            return None, used
        m = mask
        for _ in range(rng.choice((1, 1, 2))):
            m = swap(t, m, rng)
        h = read(t, kinds(m), deep=deep)
        used += 1
        if h["ok"]:
            h = features(h)
            k = far(h)
            if k <= g:
                mask, f, g = m, h, k


# ---------------------------------------------------------------- 問題の集まり（seed ごとに決まる）

POOL = Path(__file__).with_name("pipe_puzzle_difficulty.expected.json")
SPAN = {
    1: ((5, 5), (6, 6), (7, 7)),
    2: ((6, 6), (7, 7), (7, 9), (8, 10)),
    3: ((6, 6), (7, 7), (7, 9), (8, 10)),
    4: ((5, 5), (6, 6), (7, 7), (8, 8), (7, 9), (8, 10), (9, 11)),
    5: ((5, 5), (6, 6), (7, 7), (8, 8), (7, 9), (8, 10), (9, 11)),
}
KEEP = ("depth", "hold", "times", "heavy", "far", "shape_times", "edge", "local", "shape", "stuck", "steps", "luck", "hyp")


def build(a: tuple[int, int, int, int]) -> dict:
    level, cols, rows, k = a
    f, used = make(Topo.of(cols, rows), LEVELS[level], random.Random(f"{SEED}-{level}-{cols}x{rows}-{k}"))
    row = {"level": level, "cols": cols, "rows": rows, "seed": k, "read": used, "kind": None}
    if f:
        luck(f)
        row |= {"kind": f["kind"], "answer": "".join(f"{m:x}" for m in f["answer"])} | {x: f[x] for x in KEEP}
    return row


def cmd_expected(counts: dict[int, int] | None = None) -> None:
    """採った案の問題を seed ごとに作り、移植の期待値に書く。4並列で数分かかる。"""
    counts = counts or {1: 30, 2: 30, 3: 30, 4: 24, 5: 24}
    jobs = [(lv, c, r, k) for lv, sizes in SPAN.items() for c, r in sizes for k in range(counts[lv] if lv < 4 or 36 < c * r < 99 else 12)]
    jobs.sort(key=lambda j: -j[0] * j[1] * j[2])
    began = time.time()
    with Pool(4) as p:
        rows = p.map(build, jobs, chunksize=1)
    rows.sort(key=lambda r: (r["level"], r["cols"] * r["rows"], r["cols"], r["seed"]))
    head = {
        "version": 1,
        "about": "乱数の木を作り変えて採った、難易度の案の問題。kind は左上から右へのパイプの種類、answer は答えの向き（16進）",
        "randomness": f"random.Random('{SEED}-<level>-<cols>x<rows>-<seed>')（Python の乱数。移植では kind を入力にして読みの量を突き合わせる）",
        "levels": {str(k): v for k, v in LEVELS.items()},
        "deep": DEEP,
        "tries": "30 × マスの数",
    }
    text = json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "problems": [\n' + ",\n".join("  " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n ]\n}\n"
    POOL.write_text(text)
    print(f"{len(rows)} 回、できた問題 {sum(1 for r in rows if r['kind'])}、{time.time() - began:.0f} 秒")


def load() -> list[dict]:
    got = [features(dict(r)) for r in json.loads(POOL.read_text())["problems"] if r["kind"]]
    for f in got:
        f["answer"] = [int(x, 16) for x in f["answer"]]
    return got


# ---------------------------------------------------------------- 答えの数（読むモデルとは別の方法）


def count_answers(cols: int, rows: int, kind: str) -> int:
    """マスを左上から1つずつ決め、切り口のつながり方ごとにまとめて数える。読むモデルとは別の方法で、答えの数が分かる。"""
    states = {(0,) * (cols + 1): 1}  # 列ごとの下向きの口のまとまりの番号と、最後に右向きの口
    for i, k in enumerate(kind):
        x, y = i % cols, i // cols
        last = i == len(kind) - 1
        nxt: dict[tuple[int, ...], int] = {}
        for st, ways in states.items():
            up, left = st[x], st[cols]
            for m in TURNS[k]:
                if bool(m & 1) != bool(up) or bool(m & 8) != bool(left):
                    continue
                if m & 2 and x == cols - 1 or m & 4 and y == rows - 1:
                    continue
                if up and up == left:
                    continue  # 輪
                a = list(st)
                a[x] = a[cols] = 0
                mine = up or left or cols + 2
                if up and left:
                    a = [up if v == left else v for v in a]
                if m & 4:
                    a[x] = mine
                if m & 2:
                    a[cols] = mine
                if any(a) if last else mine not in a:
                    continue  # ほかとつながらないまま閉じた
                ids: dict[int, int] = {0: 0}
                key = tuple(ids.setdefault(v, len(ids)) for v in a)
                nxt[key] = nxt.get(key, 0) + ways
        states = nxt
    return sum(states.values())


def cmd_unique(count: int = 300) -> None:
    """無作為の問題で、答えが1つかどうかと、読むモデルで解けるかどうかが合うか。"""
    rows = []
    for c, r in ((5, 5), (7, 7), (7, 9), (8, 10), (9, 11)):
        t, rng, box = Topo.of(c, r), random.Random(f"{SEED}u{c}x{r}"), Counter()
        for _ in range(count):
            mask = grow(t, rng, rng.choice((0, 0.5, 0.9)))
            one, ok = count_answers(c, r, kinds(mask)) == 1, False
            f = read(t, kinds(mask))
            ok = f["ok"]
            assert not ok or f["answer"] == mask
            box[one, ok] += 1
        rows.append([f"{c}×{r}", count, box[True, True], box[True, False], box[False, False], box[False, True]])
    table(["盤", "候補", "答え1つ・読める", "答え1つ・読めない", "答え複数・読めない", "答え複数・読めた（あってはならない）"], rows)
    pool = load()
    good = sum(count_answers(f["cols"], f["rows"], f["kind"]) == 1 for f in pool)
    print(f"期待値の問題 {len(pool)} のうち答えが1つ: {good}\n")


# ---------------------------------------------------------------- 盤の大きさ

SIZES = ((5, 5), (6, 6), (7, 7), (7, 9), (8, 8), (8, 10), (9, 9), (9, 11), (10, 12))


def need_taps(t: Topo, answer: list[int], rng: random.Random) -> float:
    return median(taps([spin(m, rng.randrange(4)) for m in answer], answer) for _ in range(9))


def load_sum(f: dict) -> int:
    """仮に向けた回ごとの、頭に置くパイプの数の合計。"""
    return sum(h[1] for h in f["hyp"])


def raw_size(a: tuple[int, int, int]) -> list[object]:
    c, r, count = a
    t, rng = Topo.of(c, r), random.Random(f"{SEED}r{c}x{r}")
    got = [read(t, kinds(grow(t, rng, rng.choice((0, 0.5, 0.9))))) for _ in range(count)]
    ok = [f for f in got if f["ok"]]
    n, m = t.n, len(ok)
    return [
        f"{c}×{r}",
        f"{100 * m / count:.0f}%",
        trio([100 * f["edge"] / n for f in ok]),
        f"{100 * sum(not f['shape_times'] and not f['hyp'] for f in ok) / m:.0f}%",
        f"{100 * sum(bool(f['shape_times']) and not f['hyp'] for f in ok) / m:.0f}%",
        f"{100 * sum(bool(f['hyp']) for f in ok) / m:.1f}%",
        f"{100 * sum(f['depth'] >= 3 for f in ok) / m:.1f}%",
        trio([f["steps"] for f in ok]),
        trio([need_taps(t, f["answer"], rng) for f in ok[:60]]),
    ]


def worth(f: dict) -> float:
    n = f["cols"] * f["rows"]
    return f["depth"] * 3 + f["hold"] + 20 * f["stuck"] / n + 10 * f["shape"] / n + 40 * f["times"] / n


def climb(a: tuple[int, int, int, float]) -> dict:
    """大きさに合わせて同じ割合の回数だけ作り変え、読みが重くなる方へ進める。"""
    c, r, k, effort = a
    t, rng = Topo.of(c, r), random.Random(f"{SEED}c{c}x{r}-{k}-{effort}")
    while True:
        mask = grow(t, rng, rng.choice((0, 0.5, 0.9)))
        f = read(t, kinds(mask))
        if f["ok"]:
            break
    for _ in range(int(effort * t.n)):
        m = mask
        for _ in range(rng.choice((1, 1, 2))):
            m = swap(t, m, rng)
        h = read(t, kinds(m))
        if h["ok"] and worth(h) >= worth(f):
            mask, f = m, h
    return f


def weigh(f: dict) -> dict:
    """問題1つの、素朴な解き方と手間を測る。"""
    t, rng = Topo.of(f["cols"], f["rows"]), random.Random(f["kind"])
    f["push"] = pushed(t, f["kind"], f["answer"])
    f["taps"] = need_taps(t, f["answer"], rng)
    got = [trial(t, f["kind"], random.Random(f"{f['kind']}{i}"), 1) for i in range(7)]
    f["back"] = median(g[1] for g in got)
    f["undone"] = median(g[3] for g in got)
    luck(f)
    return f


def cmd_sizes(each: int = 16) -> None:
    with Pool(4) as p:
        raw = p.map(raw_size, [(c, r, 1200) for c, r in SIZES], chunksize=1)
        jobs = [(c, r, k, 5.0) for c, r in reversed(SIZES) for k in range(each)]
        got = p.map(weigh, p.map(climb, jobs, chunksize=1), chunksize=1)
    print("無作為に作った問題（1,200 候補ずつ。割合は答えが1つの問題に対して）\n")
    table(["盤", "答えが1つ", "端だけで決まる割合 %", "端と隣だけで解ける", "輪・閉じた形も要る", "仮に向ける所がある", "3つ先以上", "決まる段の数", "必要なタップ"], raw)
    print("同じ割合（マスの数 × 5 回）だけ作り変えて、読みを重くした問題\n")
    rows = []
    for c, r in SIZES:
        g = [f for f in got if (f["cols"], f["rows"]) == (c, r)]
        n = c * r
        rows.append([
            f"{c}×{r}",
            len(g),
            trio([f["depth"] for f in g]),
            trio([f["hold"] for f in g]),
            trio([f["times"] for f in g]),
            trio([10 * f["times"] / n for f in g], 1),
            trio([load_sum(f) for f in g]),
            trio([100 * (f["local"] + f["shape"]) / n for f in g]),
            trio([f["taps"] for f in g]),
            f"{median(10 * load_sum(f) / f['taps'] for f in g):.1f}",
            trio([100 * f["luck"] for f in g]),
            trio([f["undone"] for f in g]),
        ])
    table(["盤", "問", "何段先まで", "頭に置く数", "仮に向ける回", "10マスあたりの回", "頭に置く数の合計", "見ただけで決まる割合 %", "必要なタップ", "10タップあたりの頭に置く数", "当てて通る見込み %", "当てて進む人が向け直すパイプ"], rows)
    print("同じレベルの基準で作った問題（期待値）\n")
    cmd_assign(False)


def cmd_assign(full: bool = True) -> None:
    """同じレベルの中で、盤の大きさごとの読みの量（検査 B2・C2）。"""
    pool = load()
    with Pool(4) as p:
        pool = p.map(weigh, pool, chunksize=4)
    rows = []
    for lv in LEVELS:
        for c, r in SPAN[lv]:
            g = [f for f in pool if (f["level"], f["cols"], f["rows"]) == (lv, c, r)]
            if g:
                n = c * r
                rows.append([
                    lv, f"{c}×{r}", len(g), trio([f["depth"] for f in g]), trio([f["hold"] for f in g]), trio([f["times"] for f in g]), trio([load_sum(f) for f in g]),
                    trio([100 * f["edge"] / n for f in g]), trio([100 * (f["local"]) / n for f in g]), trio([100 * f["shape"] / n for f in g]), trio([100 * f["stuck"] / n for f in g]),
                    trio([f["steps"] for f in g]), trio([min((h[2] for h in f["hyp"]), default=0) for f in g]), trio([f["taps"] for f in g]), trio([100 * f["luck"] for f in g]), trio([f["undone"] for f in g]),
                ])
    table(["L", "盤", "問", "何段先まで", "頭に置く数", "仮に向ける回", "頭に置く数の合計", "端だけ %", "端と隣 %", "輪・閉じた形 %", "仮に向けないと残る %", "決まる段", "いちばん狭い回で外せる向きの数", "タップ", "当てて通る見込み %", "向け直し"], rows)
    if not full:
        return
    plans = {
        "全部 7×7": {lv: ((7, 7),) for lv in LEVELS},
        "重ねて広げる（L5 は 8×10 まで。採用）": ADOPTED,
        "重ねて広げる（L5 は 9×11 まで）": ADOPTED | {5: ((8, 10), (9, 11))},
        "レベルごとに1つの大きさ": {1: ((5, 5),), 2: ((6, 6),), 3: ((7, 7),), 4: ((7, 9),), 5: ((8, 10),)},
    }
    data = json.loads(POOL.read_text())["problems"]
    rows = []
    for name, plan in plans.items():
        g = [f for f in pool if (f["cols"], f["rows"]) in plan[f["level"]]]
        mids = [[f for f in g if f["level"] == lv] for lv in LEVELS]
        tried = [x for x in data if x["level"] == 5 and (x["cols"], x["rows"]) in plan[5]]
        rows.append([
            name,
            f"{rank([f['level'] for f in g], [f['cols'] * f['rows'] for f in g]):.2f}",
            " → ".join(f"{median(f['cols'] * f['rows'] for f in m):.0f}" for m in mids),
            " → ".join(f"{median(f['taps'] for f in m):.0f}" for m in mids),
            " → ".join(f"{median(load_sum(f) for f in m):.0f}" for m in mids),
            " → ".join(f"{median(100 * f['luck'] for f in m):.0f}" for m in mids),
            f"{sum(x['read'] for x in tried) / sum(1 for x in tried if x['kind']):.0f}",
            sum(len(set(plan[a]) & set(plan[a + 1])) for a in (1, 2, 3, 4)),
        ])
    table(["割り当て", "レベルとマスの数の順位相関", "マスの数 L1→5", "タップの中央値", "頭に置く数の合計", "当てて通る見込み %", "L5 の1問あたり読んだ候補", "隣のレベルと重なる大きさの数"], rows)


def cmd_levels() -> None:
    """採った大きさの割り当てでの、レベルごとの量（検査 A5・B1・B2・C1 と、下流に渡す量）。"""
    with Pool(4) as p:
        pool = p.map(weigh, [f for f in load() if (f["cols"], f["rows"]) in ADOPTED[f["level"]]], chunksize=4)
    by = {lv: [f | {"sum": load_sum(f), "cells": f["cols"] * f["rows"]} for f in pool if f["level"] == lv] for lv in LEVELS}
    names = {
        "cells": "マスの数", "taps": "必要なタップ", "edge": "端だけで決まる数", "shape_times": "輪・閉じた形の回", "depth": "何段先まで", "hold": "頭に置く数", "times": "仮に向ける回",
        "sum": "頭に置く数の合計", "stuck": "仮に向けないと残る数", "steps": "決まる段", "luck": "当てて通る見込み",
    }
    rows = []
    for k, name in names.items():
        row = [name]
        for lv in LEVELS:
            v = [f[k] for f in by[lv]]
            d = 2 if k == "luck" else 0
            row.append(f"{trio(v, d)}（{min(v):.{d}f}〜{max(v):.{d}f}）")
        rows.append(row)
    table(["量"] + [f"L{lv}（{len(by[lv])}問）" for lv in LEVELS], rows)
    rows = []
    for a in (1, 2, 3, 4):
        x, y = by[a], by[a + 1]
        both = {(f["cols"], f["rows"]) for f in x} & {(f["cols"], f["rows"]) for f in y}
        row = [f"L{a} と L{a + 1}"]
        for k in ("hold", "sum", "times"):
            row.append(f"{100 * sum(f[k] >= g[k] for f in x for g in y) / len(x) / len(y):.0f}%")
        row.append("、".join(f"{c}×{r}: {median(f['sum'] for f in x if (f['cols'], f['rows']) == (c, r)):.0f} → {median(f['sum'] for f in y if (f['cols'], f['rows']) == (c, r)):.0f}" for c, r in sorted(both)))
        rows.append(row)
    table(["隣のレベル", "頭に置く数が同じか逆の組", "頭に置く数の合計が同じか逆の組", "仮に向ける回が同じか逆の組", "同じ盤での頭に置く数の合計（中央値）"], rows)
    table(["レベルの中での順位相関"] + [f"L{lv}" for lv in LEVELS], [
        [f"{names[a]}と{names[b]}"] + [f"{rank([f[a] for f in by[lv]], [f[b] for f in by[lv]]):.2f}" for lv in LEVELS]
        for a, b in (("sum", "taps"), ("hold", "taps"), ("luck", "taps"), ("hold", "times"), ("sum", "cells"))
    ])


ADOPTED = {1: ((5, 5), (6, 6)), 2: ((6, 6), (7, 7)), 3: ((7, 7), (7, 9)), 4: ((7, 9), (8, 8), (8, 10)), 5: ((8, 8), (8, 10))}


# ---------------------------------------------------------------- つまみの案


def snap(a: tuple[int, int, int]) -> dict:
    """案に寄らない問題の集まり。作り変える回数を 0 から 8 × マスの数までまんべんなく変える。"""
    c, r, k = a
    return weigh(features(climb((c, r, k, 8 * (k % 20) / 19))))


def cut(v: float, marks: tuple[float, ...]) -> int:
    return 1 + sum(v >= m for m in marks)


PLANS = {
    "A 決まる段の数（2026-09 の案）": lambda f: cut(f["steps"], (7, 11, 16, 22)),
    "B 要る読みの種類だけ": lambda f: 1 + (bool(f["shape_times"]) if not f["depth"] else 1 + min(f["depth"], 3)),
    "C 種類・段・頭に置く数・回数・残る割合（採用）": lambda f: level_of(f),
    "D 水を追って押し切れる割合": lambda f: 6 - cut(f["push"], (0.001, 0.101, 0.5, 0.95)),
    "E 当てて通る見込み": lambda f: 1 + (bool(f["shape_times"]) if not f["depth"] else 4 - sum(f["luck"] > x for x in (0.25, 0.4))),
    "F 当てて進む人の向け直し": lambda f: cut(f["undone"], (1, 10, 25, 50)),
}
VARIANTS = {
    "同じ段の食い違いを全部同時に外す": {"pick_by": "all"},
    "1つずつ、左上から": {"pick_by": "first"},
    "1つずつ、右下から": {"pick_by": "last"},
    "頭に置く数が少ない順に探す": {"key": "hold"},
    "どの向きでも同じになる口も使う": {"both": True},
    "閉じると盤が割れる口も使う": {"gate": True},
}


def vary(f: dict) -> list[dict]:
    t = Topo.of(f["cols"], f["rows"])
    got = []
    for kw in VARIANTS.values():
        g = features(read(t, f["kind"], **kw))
        g |= {k: f[k] for k in ("push", "undone", "luck") if k in f}
        got.append(g)
    return got


def cmd_plans(count: int = 400) -> None:
    c, r = 7, 7
    with Pool(4) as p:
        pool = p.map(snap, [(c, r, k) for k in range(count)], chunksize=2)
        alt = p.map(vary, pool, chunksize=4)
    print(f"{c}×{r}、作り変える回数を変えた {count} 問。案ごとに同じ問題を分ける\n")
    rows, moves = [], []
    for name, rule in PLANS.items():
        lv = [rule(f) for f in pool]
        by = {k: [f for f, v in zip(pool, lv) if v == k] for k in range(1, 6)}
        for k in range(1, 6):
            g = by[k]
            if g:
                rows.append([
                    name[0], k, len(g), trio([f["depth"] for f in g]), trio([f["hold"] for f in g]), trio([f["times"] for f in g]), trio([load_sum(f) for f in g]), trio([f["shape_times"] for f in g]),
                    trio([100 * f["push"] for f in g]), trio([100 * f["luck"] for f in g]), trio([f["undone"] for f in g]), f"{rank([load_sum(f) + f['shape_times'] for f in g], [f['taps'] for f in g]):.2f}",
                ])
            else:
                rows.append([name[0], k, 0] + ["-"] * 9)
        over = []
        for k in range(1, 5):
            a, b = [(f["depth"], load_sum(f), f["shape_times"]) for f in by[k]], [(f["depth"], load_sum(f), f["shape_times"]) for f in by[k + 1]]
            over.append(f"{100 * sum(x >= y for x in a for y in b) / len(a) / len(b):.0f}%" if a and b else "-")
        moves.append([name, " / ".join(over), sum(v is None for v in lv)] + [
            f"{100 * sum(rule(g[i]) != v for g, v in zip(alt, lv) if v) / max(1, sum(v is not None for v in lv)):.0f}%" for i in range(len(VARIANTS))
        ])
    table(["案", "L", "問", "何段先まで", "頭に置く数", "仮に向ける回", "頭に置く数の合計", "輪・閉じた形の回", "水を追って押し切れる %", "当てて通る見込み %", "向け直し", "読みの量とタップの順位相関"], rows)
    print("上のレベルの問題の読みが、下のレベルの問題と同じか浅い組の割合（L1と2 / 2と3 / 3と4 / 4と5）、どこにも入らない問題の数、読み方を変えるとレベルが変わる割合\n")
    table(["案", "逆転", "範囲外"] + list(VARIANTS), moves)
    hyp = [f for f in pool if f["depth"]]
    print("仮に向ける所がある問題での順位相関（検査 B4）\n")
    names = ("depth", "hold", "times", "stuck", "steps", "edge", "push", "luck", "undone", "taps")
    table([""] + list(names), [[a] + [f"{rank([f[a] for f in hyp], [f[b] for f in hyp]):.2f}" for b in names] for a in names])


def cmd_variants() -> None:
    """採った基準で選んだ問題を、読み方と盤の向きを変えて測り直す（検査 A3）。"""
    pool = load()
    with Pool(4) as p:
        alt = p.map(vary, [f | {"push": 0, "undone": 0} for f in pool], chunksize=4)
        turned = p.map(turns_of, pool, chunksize=4)
    rows = []
    for i, name in enumerate(VARIANTS):
        row = [name]
        for lv in LEVELS:
            got = [level_of(a[i]) for f, a in zip(pool, alt) if f["level"] == lv]
            row.append(f"{100 * sum(v is None for v in got) / len(got):.0f}% / {100 * sum(v is not None and v != lv for v in got) / len(got):.0f}%")
        rows.append(row)
    table(["読み方の変種（範囲外になる / 別のレベルになる）"] + [f"L{k}" for k in LEVELS], rows)
    print("回転・反転の8通りで、読みの量が1つでも変わる問題:", sum(turned), "/", len(pool), "\n")
    for name in ("頭に置く数が少ない順に探す",):
        i = list(VARIANTS).index(name)
        print(name, "の変わり方:", Counter((f["level"], a[i]["depth"] - f["depth"], a[i]["hold"] - f["hold"]) for f, a in zip(pool, alt) if level_of(a[i]) != f["level"]).most_common(8), "\n")


def turns_of(f: dict) -> bool:
    return any(any(read(Topo.of(c, r), k)[x] != f[x] for x in ("depth", "hold", "times", "stuck")) for c, r, k in turn_kind(f["cols"], f["rows"], f["kind"]))


# ---------------------------------------------------------------- 素朴な解き方


def naive(f: dict) -> dict:
    t, k = Topo.of(f["cols"], f["rows"]), f["kind"]
    ans = f["answer"]
    rng = random.Random(k)
    got = [pour(t, ans, rng) for _ in range(3)]
    f["pour"] = sum(a for a, _ in got) / 3
    f["peak"] = median(b for _, b in got)
    for name, see in (("edge", False), ("shape", True)):
        runs = [chase(t, k, ans, rng, see) for _ in range(12)]
        f["c_" + name] = sum(a and laps <= 2 for a, laps, _, _ in runs) / 12
        f["l_" + name] = [laps if a else INF for a, laps, _, _ in runs]
        f["r_" + name] = median(u / w for _, _, u, w in runs)
    for tier in (1, 2):
        runs = [trial(t, k, random.Random(f"{k}{i}"), tier) for i in range(5)]
        f[f"b{tier}"] = median(g[1] for g in runs)
        f[f"u{tier}"] = median(g[3] for g in runs)
    f["corner"] = median(trial(t, k, random.Random(f"{k}{i}"), 1, src=0)[3] for i in range(5))
    return f


def cmd_naive() -> None:
    pool = [f for f in load() if (f["cols"], f["rows"]) in ADOPTED[f["level"]]]
    with Pool(4) as p:
        pool = p.map(naive, pool, chunksize=2)
    rows = []
    for lv in LEVELS:
        g = [f for f in pool if f["level"] == lv]
        rows.append([
            lv, len(g), f"{100 * sum(f['pour'] for f in g) / len(g):.0f}%", trio([100 * f["peak"] for f in g]),
            f"{100 * sum(f['c_edge'] for f in g) / len(g):.0f}%", trio([x for f in g for x in f["l_edge"]]), trio([f["r_edge"] for f in g], 1),
            f"{100 * sum(f['c_shape'] for f in g) / len(g):.0f}%", trio([x for f in g for x in f["l_shape"]]),
            f"{100 * sum(f['c_edge'] >= 0.5 for f in g) / len(g):.0f}%",
            trio([f["b1"] for f in g]), trio([f["u1"] for f in g]), trio([f["corner"] for f in g]), trio([f["b2"] for f in g]), trio([f["u2"] for f in g]),
        ])
    print("採った大きさの割り当ての問題。999 は、マスの数の30倍回しても解けなかった\n")
    table([
        "L", "問", "水が広がる回し方だけ: 解けた（必要な回数の3倍まで）", "届いた割合の最大 %",
        "端と隣＋水を追う: 2周以内で解けた", "余分な周", "回した／必要",
        "輪・閉じた形も読む＋水を追う: 2周以内", "余分な周", "端と隣＋水を追うと半分以上の回で2周以内の問題",
        "当てて決まる所を全部進める: 戻した回数", "向け直し", "向け直し（水の出る所が角）", "2段先まで読んで、残りを当てる: 戻した回数", "向け直し",
    ], rows)


# ---------------------------------------------------------------- ルールの要素を足す案


def wall(f: dict) -> list[dict]:
    """答えで閉じている隣どうしの間に、仕切りを見せる。"""
    t, rng = Topo.of(f["cols"], f["rows"]), random.Random(f["kind"])
    ans = f["answer"]
    shut = [(i, d) for i in range(t.n) for d in (1, 2) if t.nb[i][d] >= 0 and not ans[i] >> d & 1]
    rng.shuffle(shut)
    return [features(read(t, f["kind"], walls=tuple(shut[:k]))) for k in (0, 2, 4, 8)]


def cmd_extras() -> None:
    pool = [f for f in load() if f["level"] >= 4 and (f["cols"], f["rows"]) in ADOPTED[f["level"]]]
    with Pool(4) as p:
        got = p.map(wall, pool, chunksize=2)
    rows = []
    for lv in (4, 5):
        for i, k in enumerate((0, 2, 4, 8)):
            g = [x[i] for f, x in zip(pool, got) if f["level"] == lv]
            rows.append([lv, k, trio([f["depth"] for f in g]), trio([f["hold"] for f in g]), trio([f["times"] for f in g]), trio([100 * f["stuck_share"] for f in g]), f"{100 * sum(level_of(f) == lv for f in g) / len(g):.0f}%"])
    table(["L", "仕切りの数", "何段先まで", "頭に置く数", "仮に向ける回", "仮に向けないと残る %", "同じレベルのまま"], rows)


# ---------------------------------------------------------------- 供給と問題の顔


def cmd_supply() -> None:
    data = json.loads(POOL.read_text())["problems"]
    rows = []
    for lv in LEVELS:
        for c, r in SPAN[lv]:
            g = [x for x in data if (x["level"], x["cols"], x["rows"]) == (lv, c, r)]
            ok = [x for x in g if x["kind"]]
            if not ok:
                rows.append([lv, f"{c}×{r}", len(g), 0] + ["-"] * 7)
                continue
            share = {k: [100 * x["kind"].count(k) / (c * r) for x in ok] for k in "dsct"}
            keys = {min(turn_kind(c, r, x["kind"])) for x in ok}
            near = []
            for i, x in enumerate(ok):
                for y in ok[i + 1 :]:
                    near.append(min(sum(p != q for p, q in zip(x["kind"], k)) for a, b, k in turn_kind(c, r, y["kind"]) if (a, b) == (c, r)) / (c * r) * 100)
            rows.append([
                lv, f"{c}×{r}", len(g), len(ok), f"{sum(x['read'] for x in g) / len(ok):.0f}", len(ok) - len(keys),
                trio(share["d"]), trio(share["s"]), trio(share["c"]), trio(share["t"]), f"{min(near):.0f} / {median(near):.0f}" if near else "-",
            ])
    table(["L", "盤", "始めた木", "できた問題", "1問あたり読んだ候補", "重複", "行き止まり %", "まっすぐ %", "曲がり %", "三つまた %", "種類が違うマスの割合 %（最も近い組 / 中央値）"], rows)


def draw(f: dict) -> str:
    ans = f["answer"]
    glyph = dict(zip(range(1, 16), "╵╶└╷│┌├╴┘─┴┐┤┬┼"))
    c = f["cols"]
    left = [f["kind"][i : i + c] for i in range(0, len(f["kind"]), c)]
    right = ["".join(glyph[m] for m in ans[i : i + c]) for i in range(0, len(ans), c)]
    return "\n".join(f"{a}   {b}" for a, b in zip(left, right))


def used_kinds(f: dict) -> dict:
    """その問題に、どの読みが現れるか。"""
    global PART
    t = Topo.of(f["cols"], f["rows"])
    full = read(t, f["kind"])
    PART = False
    bare = read(t, f["kind"])
    PART = True
    steps = {h[0] for h in full["hyp"]}
    order = lambda g: (not g["ok"], g.get("depth", 9), g["shape_times"] > 0 if not g["hyp"] else 1)
    return {
        "level": f["level"],
        "輪": full["loop"] > 0,
        "閉じた形": full["shut"] > 0,
        **{f"{k}段先": k in steps for k in (1, 2, 3, 4)},
        "口の1つだけ決まる推理が無いと、より深い読みが要る": order(bare) > order(full),
        "口の1つだけ決まる推理が無いと、解けない": not bare["ok"],
    }


def cmd_kinds() -> None:
    """レベルごとに、読みの種類が現れる問題の割合（検査 B5）。"""
    pool = [f for f in load() if (f["cols"], f["rows"]) in ADOPTED[f["level"]]]
    with Pool(4) as p:
        got = p.map(used_kinds, pool, chunksize=2)
    names = [k for k in got[0] if k != "level"]
    table(["L"] + names, [[lv] + [f"{100 * sum(g[k] for g in got if g['level'] == lv) / sum(g['level'] == lv for g in got):.0f}%" for k in names] for lv in LEVELS])


def cmd_hand() -> None:
    """レベルごとの代表（頭に置く数の合計が中央値）を、種類と答えの絵で出す。"""
    pool = [f for f in load() if (f["cols"], f["rows"]) in ADOPTED[f["level"]]]
    for lv in LEVELS:
        g = sorted((f for f in pool if f["level"] == lv), key=lambda f: (load_sum(f), f["steps"], f["kind"]))
        for name, f in (("最も弱い", g[0]), ("代表", g[len(g) // 2]), ("最も強い", g[-1])):
            print(f"L{lv} {name} {f['cols']}×{f['rows']} seed {f['seed']} 仮に向ける所 {f['hyp']} 輪・閉じた形 {f['shape_times']} 回")
            print(draw(f), "\n")


def cmd_check() -> None:
    """期待値の全問を、種類だけから読み直して一致を見る。"""
    data = [x for x in json.loads(POOL.read_text())["problems"] if x["kind"]]
    bad = 0
    for x in data:
        f = features(read(Topo.of(x["cols"], x["rows"]), x["kind"]))
        luck(f)
        same = all(json.loads(json.dumps(f[k])) == x[k] for k in KEEP) and "".join(f"{m:x}" for m in f["answer"]) == x["answer"]
        bad += not (same and level_of(f) == x["level"])
    print(f"読み直し {len(data)} 問、不一致 {bad}")


def main() -> None:
    names = sys.argv[1:] or ["check"]
    every = ["check", "unique", "sizes", "assign", "levels", "plans", "variants", "kinds", "naive", "extras", "supply", "hand"]
    for name in every if names == ["all"] else names:
        began = time.time()
        print(f"## {name}\n")
        globals()["cmd_" + name]()
        print(f"（{name}: {time.time() - began:.0f} 秒）\n")


if __name__ == "__main__":
    main()
