#!/usr/bin/env python3
"""ロープほどき（ゲーム ID rope-untangle）の難易度の観点の調査コード: ルール・解探索・読むモデル・試すモデル・特徴。

`/add-puzzle` の調査で、難易度のつまみの案を比べるために書いた。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。計測のコマンドは rope_untangle_difficulty_survey.py・
rope_untangle_difficulty_compare.py、移植の期待値は rope_untangle_difficulty_expected.py。

盤: 輪に並ぶ M 個の穴（0..M-1）。ロープは a*M+b（a<b）の1つの数。状態は、ロープを下から上へ並べた組で、
重ならない2本の上下は区別しない（`Board.norm` が並びを1つに決める）。
"""
from __future__ import annotations

NODE_CAP = 60_000  # 最短手数の探索で開く盤の数の上限。計算の都合で、人の能力ではない


class TooHeavy(Exception):
    """探索が上限を超えた。評価不能として数える。"""


def seeded_random(seed: str):
    """frontend/src/games/problem-seed.ts の createProblemSeededRandom と同じ乱数列。"""
    state = 0x811C9DC5
    for ch in seed:
        state = ((state ^ ord(ch)) * 0x01000193) & 0xFFFFFFFF

    def step() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & 0xFFFFFFFF
        v = state
        v = ((v ^ (v >> 15)) * (v | 1)) & 0xFFFFFFFF
        v ^= (v + (((v ^ (v >> 7)) * (v | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((v ^ (v >> 14)) & 0xFFFFFFFF) / 0x100000000

    return step


def shuffle(values, rnd):
    """shuffleProblemValues と同じ混ぜ方。"""
    out = list(values)
    for i in range(len(out) - 1, 0, -1):
        j = int(rnd() * (i + 1))
        out[i], out[j] = out[j], out[i]
    return out


class Board:
    """穴の数と、足す要素の案（pins = 動かせない端の穴、reach = ロープが届く穴の数の上限）で決まる盤。

    reach は案を比べるときだけ使う。採った案は pins をレベル4・5で使う。
    """

    def __init__(self, holes: int, pins=(), reach: int = 0):
        self.M, self.pins, self.reach = holes, frozenset(pins), reach
        m = holes
        self.X = [[False] * (m * m) for _ in range(m * m)]
        chords = [(a, b) for a in range(m) for b in range(a + 1, m)]
        for a, b in chords:
            row = self.X[a * m + b]
            for c, d in chords:
                if len({a, b, c, d}) == 4:
                    row[c * m + d] = (a < c < b) != (a < d < b)
        self.forget()

    def with_pins(self, pins):
        """同じ大きさで、動かせない端だけが違う盤。"""
        other = object.__new__(Board)
        other.M, other.X, other.reach, other.pins = self.M, self.X, self.reach, frozenset(pins)
        other.forget()
        return other

    def forget(self):
        """問題ごとに覚えたことを捨てる（問題をまたぐと記憶が増えすぎる）。"""
        self._next, self._cnt, self._cover, self._low, self._dist, self._tangle = {}, {}, {}, {}, {}, {}
        self.nodes = 0  # 最短手数の探索で開いた盤の数
        self.opened = {}  # 先読みの手数・どける手・解けるかの探索で開いた盤の数（移植の突き合わせ用）

    # ---- ルール ----

    def norm(self, ropes) -> tuple:
        """重ならない2本の上下を区別しないよう、下から置ける中でいちばん小さい数を順に選ぶ。"""
        X, left, out = self.X, list(ropes), []
        while left:
            best = -1
            for i, r in enumerate(left):
                if best < 0 or r < left[best]:
                    row = X[r]
                    for q in left[:i]:
                        if row[q]:
                            break
                    else:
                        best = i
            out.append(left.pop(best))
        return tuple(out)

    def crossings(self, s) -> int:
        v = self._cnt.get(s)
        if v is None:
            X = self.X
            v = 0
            for i, r in enumerate(s):
                row = X[r]
                for q in s[:i]:
                    v += row[q]
            self._cnt[s] = v
        return v

    def moves(self, s) -> dict:
        """{次の盤: (動かしたロープ, 動いた先のロープ)}。並びは、盤の下から上のロープ、残す端、行き先の穴の順。"""
        got = self._next.get(s)
        if got is not None:
            return got
        m, X, out = self.M, self.X, {}
        used = {h for r in s for h in divmod(r, m)}
        free = [h for h in range(m) if h not in used]
        for i, r in enumerate(s):
            row = X[r]
            if any(row[q] for q in s[i + 1:]):
                continue
            rest = s[:i] + s[i + 1:]
            a, b = divmod(r, m)
            for keep, gone in ((a, b), (b, a)):
                if gone in self.pins:
                    continue
                for h in free:
                    if self.reach and min((keep - h) % m, (h - keep) % m) > self.reach:
                        continue
                    n = keep * m + h if keep < h else h * m + keep
                    t = self.norm(rest + (n,))
                    if t not in out:
                        out[t] = (r, n)
        self._next[s] = out
        return out

    def tangle(self, s) -> int:
        """進み具合の細かい測り方: 重なりの数を先に比べ、同じなら、ほどけていないロープの数を比べる。"""
        v = self._tangle.get(s)
        if v is None:
            v = self._tangle[s] = 100 * self.crossings(s) + len(s) - self.loose(s)
        return v

    def obstruction(self, s) -> int:
        """重なり・ほどけていないロープ・上に何か乗っているロープの数の和。"""
        X = self.X
        covered = sum(any(X[r][q] for q in s[i + 1:]) for i, r in enumerate(s))
        return self.crossings(s) + len(s) - self.loose(s) + covered

    def loose(self, s) -> int:
        """どのロープとも重ならないロープの数（色が変わって見える）。"""
        X = self.X
        return sum(not any(X[r][q] for q in s) for r in s)

    # ---- 最短手数 ----

    def cover(self, s) -> int:
        """必ず動かすロープの最少の本数。重なる2本は、どちらかを動かさないと離れない。最短手数の下限。"""
        v = self._cover.get(s)
        if v is None:
            X = self.X
            edges = [(i, j) for i in range(len(s)) for j in range(i) if X[s[i]][s[j]]]
            v = self._cover[s] = _cover(edges, len(s))
        return v

    def within(self, s, k: int) -> bool:
        """k 手以内で解けるか。"""
        if self.cover(s) > k or self._low.get(s, 0) > k:
            return False
        if self.crossings(s) == 0:
            return True
        self.nodes += 1
        if self.nodes > NODE_CAP:
            raise TooHeavy
        for t in sorted(self.moves(s), key=self.crossings):
            if self.within(t, k - 1):
                return True
        self._low[s] = k + 1
        return False

    def distance(self, s, limit: int = 99) -> int:
        d = self._dist.get(s)
        if d is None:
            d = self.cover(s)
            while not self.within(s, d):
                d += 1
                if d > limit:
                    raise TooHeavy
            self._dist[s] = d
        return d

    def nearer(self, s) -> list:
        """最短の解き方が次に打つ手（打つと最短手数が1減る手）の行き先。"""
        d = self.distance(s)
        out = [t for t in self.moves(s) if self.within(t, d - 1)]
        for t in out:
            self._dist[t] = d - 1
        return out


def _cover(edges, limit) -> int:
    if not edges:
        return 0
    best = limit
    count = {}
    for i, j in edges:
        count[i] = count.get(i, 0) + 1
        count[j] = count.get(j, 0) + 1
    top = max(count, key=lambda i: (count[i], -i))
    if count[top] == 1:
        return len(edges)
    best = 1 + _cover([e for e in edges if top not in e], limit)
    near = {i if j == top else j for i, j in edges if top in (i, j)}
    if len(near) < best:
        best = min(best, len(near) + _cover([e for e in edges if e[0] not in near and e[1] not in near], limit))
    return best


# ---- 読むモデル ----

class Reader:
    """k 手先まで読む人のモデル。k 手以内に作れる、重なりが最も少ない盤（同じなら早く作れる盤）へ向かう手を選ぶ。

    同じ良さの手が複数あるときは、どれも同じ確率で選ぶものとして確率で計算するので、乱数も手の並びも要らない。
    """

    def __init__(self, board: Board):
        self.b = board
        self._v, self._p = {}, {}

    def value(self, s, k):
        c = self.b.crossings(s)
        if k == 0 or c == 0:
            return (c, 0)
        got = self._v.get((s, k))
        if got is None:
            got = (c, 0)
            for t in self.b.moves(s):
                x, n = self.value(t, k - 1)
                if (x, n + 1) < got:
                    got = (x, n + 1)
            self._v[s, k] = got
        return got

    def picks(self, s, k) -> list:
        """この人が選びうる手の行き先。"""
        scored = [(self.value(t, k - 1), t) for t in self.b.moves(s)]
        best = min(v for v, _ in scored)
        return [t for v, t in scored if v == best]

    def chance(self, s, k) -> float:
        """始めから終わりまで、1手も余分に打たずに解ける確率。"""
        if self.b.crossings(s) == 0:
            return 1.0
        got = self._p.get((s, k))
        if got is None:
            near = set(self.b.nearer(s))
            picks = self.picks(s, k)
            got = self._p[s, k] = sum(self.chance(t, k) for t in picks if t in near) / len(picks)
        return got


def lures(board: Board, reader: Reader, s, k: int = 1) -> int:
    """誘いの所の数。k 手先まで読む人が選びうる手が、どれも最短の道から外れる所が、最短の解き方の途中に何回あるか。

    最短の解き方が複数あるときは、最も少ないものを数える。
    """
    memo = {}

    def go(t):
        if board.crossings(t) == 0:
            return 0
        if t not in memo:
            near = board.nearer(t)
            here = not (set(near) & set(reader.picks(t, k)))
            memo[t] = here + min(go(u) for u in near)
        return memo[t]

    return go(s)


def path_counts(board: Board, s) -> dict:
    """最短の解き方の中で、それぞれの手が最も少ない回数（特徴ごとに最も少ないものを取る）と、同じ解の上で取った組。"""
    memo = {}

    def go(t):
        if board.crossings(t) == 0:
            return ((0, 0), (0, 0), 0)
        if t not in memo:
            c = board.crossings(t)
            flat, up, free = (9, 9), (9, 9), 9
            for u in board.nearer(t):
                r, _ = board.moves(t)[u]
                e = board.crossings(u)
                f = not any(board.X[r][q] for q in t)
                (a, b), (b2, a2), g = go(u)
                flat = min(flat, (a + (e >= c), b + (e > c)))  # 減らない手を最少にし、その中で増やす手を最少に
                up = min(up, (b2 + (e > c), a2 + (e >= c)))
                free = min(free, g + f)
            memo[t] = (flat, up, free)
        return memo[t]

    flat, up, free = go(s)
    return {"flat": flat[0], "up": up[0], "free": free}


def solvable(board: Board, s, allowed, cap=40_000):
    """allowed(減る前の重なり, 後の重なり, 動かしたロープの重なりの前, 後) の手だけで解ける最少手数。解けなければ 0。"""
    seen, line, d, X = {s}, [s], 0, board.X
    while line:
        d += 1
        ahead = []
        for t in line:
            c = board.crossings(t)
            for u, (r, n) in board.moves(t).items():
                if u in seen:
                    continue
                was = sum(X[r][q] for q in t)
                now = sum(X[n][q] for q in u)
                if not allowed(c, board.crossings(u), was, now):
                    continue
                if board.crossings(u) == 0:
                    return d
                seen.add(u)
                ahead.append(u)
        board.opened["solve", getattr(allowed, "__name__", "")] = len(seen)
        if len(seen) > cap:
            return -1
        line = ahead
    return 0


def ANY(c, e, was, now):
    return True


REDUCE = lambda c, e, was, now: e < c          # 重なりが減る手だけ
OUT = lambda c, e, was, now: was > 0 and now == 0  # 重ならない穴へ外す手だけ
LEVEL_OR_LESS = lambda c, e, was, now: e <= c  # 重なりを増やさない手だけ


def detours(board: Board, s, score, most: int = 4, cap: int = 60_000) -> int:
    """どける手（score が減らない手）が、どんな長さの解き方でも最低何回要るか。上限を超えたら -1。

    score は進み具合の測り方で、board.crossings（重なりの数）か board.tangle（ほどけたロープの数も見る）。

    最短の解き方に限らないので、遠回りの解き方を見つけても値は変わらない。
    同じ回数で行ける盤を、減る手で行ける所まで全部広げてから、どける手を1回足す。
    """
    seen, line = {s}, [s]
    for used in range(most + 1):
        todo, edge = list(line), []
        while todo:
            t = todo.pop()
            c = score(t)
            for u in board.moves(t):
                if u in seen:
                    continue
                e = score(u)
                if e < c:
                    if e == 0:
                        return used
                    seen.add(u)
                    todo.append(u)
                else:
                    edge.append(u)
            board.opened["detour", score.__name__] = len(seen)
            if len(seen) > cap:
                return -1
        line = []
        for u in edge:
            if u not in seen:
                seen.add(u)
                line.append(u)
    return most + 1


def horizon(board: Board, s, score, most: int = 5, cap: int = 60_000) -> int:
    """先読みの手数: 盤を今より良くするのに、続けて何手先まで読む必要があるか。score は detours と同じ。

    「h 手以内で、score が今より小さい盤へ着く」ことだけを繰り返して解けるときの、最も小さい h。
    1 なら減る手だけで解ける。最短の解き方に限らず、手を選ぶ順や同点の扱いにも依らない。上限を超えたら -1。
    """
    work = 0
    for h in range(1, most + 1):
        seen, todo, done = {s}, [s], False
        while todo and not done:
            t = todo.pop()
            c = score(t)
            near, line = {t}, [t]
            for _ in range(h):
                ahead = []
                for u in line:
                    for v in board.moves(u):
                        if v in near:
                            continue
                        near.add(v)
                        e = score(v)
                        if e < c:
                            if e == 0:
                                done = True
                            if v not in seen:
                                seen.add(v)
                                todo.append(v)
                        ahead.append(v)  # 良い盤を通り過ぎて、今よりは良い別の盤へ着く道も数える
                line = ahead
            work += len(near)
            board.opened["horizon", score.__name__] = work
            if work > cap:
                return -1
        if done:
            return h
    return most + 1


def pressed_depth(board: Board, s) -> int:
    """押さえの連なりの長さ。上に乗るロープをたどって、いちばん長い連なりの本数。"""
    X, depth = board.X, []
    for i in range(len(s) - 1, -1, -1):
        above = [depth[len(s) - 1 - j] for j in range(i + 1, len(s)) if X[s[i]][s[j]]]
        depth.append(1 + max(above, default=0))
    return max(depth)


def trial_share(board: Board, s, k: int, limit: int) -> float:
    """k 手先までを試す人（naive の look）が、limit 手以内に解く確率。乱数を使わず、盤ごとに着く確率を1手ずつ送って求める。"""
    reader, standing, solved = Reader(board), {(s, None): 1.0}, 0.0
    for rest in range(limit - 1, -1, -1):
        ahead = {}
        for (now, prev), share in standing.items():
            options = [t for t in board.moves(now) if t != prev] or list(board.moves(now))
            scored = [(reader.value(t, k - 1), t) for t in options]
            best = min(v for v, _ in scored)
            if best[0] < board.crossings(now):
                options = [t for v, t in scored if v == best]
            for t in options:
                if board.crossings(t) == 0:
                    solved += share / len(options)
                elif board.cover(t) <= rest:
                    ahead[t, now] = ahead.get((t, now), 0.0) + share / len(options)
        standing = ahead
    return solved


def out_any_order(board: Board, s) -> bool:
    """重ならない穴へ外す手だけを、どの順で、どの穴へ打っても解けるか。"""
    X, memo = board.X, {}

    def go(t):
        if board.crossings(t) == 0:
            return True
        if t not in memo:
            ahead = [u for u, (r, n) in board.moves(t).items()
                     if any(X[r][q] for q in t) and not any(X[n][q] for q in u)]
            memo[t] = bool(ahead) and all(go(u) for u in ahead)
        return memo[t]

    return go(s)


def again(board: Board, s, cap: int = 20_000) -> int:
    """一度動かしたロープをもう一度動かす手の数。最短の解き方の中で最も少ないもの。上限を超えたら -1。"""
    memo = {}

    def go(t, moved):
        if board.crossings(t) == 0:
            return 0
        key = (t, moved)
        if key not in memo:
            if len(memo) > cap:
                raise TooHeavy
            best = 99
            for u in board.nearer(t):
                r, n = board.moves(t)[u]
                best = min(best, (r in moved) + go(u, moved - {r} | {n}))
            memo[key] = best
        return memo[key]

    try:
        return go(s, frozenset())
    except TooHeavy:
        return -1


def unpressed_distance(board: Board, s, cap: int = 60_000) -> int:
    """「上に乗っているロープがあると動かせない」を外したときの最短手数。上限を超えたら -1。"""
    m, X = board.M, board.X
    low, nodes = {}, 0

    def cross(t):
        return sum(X[a][b] for i, a in enumerate(t) for b in t[:i])

    def within(t, k):
        nonlocal nodes
        if low.get(t, 0) > k or _cover([(i, j) for i in range(len(t)) for j in range(i) if X[t[i]][t[j]]], len(t)) > k:
            return False
        if cross(t) == 0:
            return True
        nodes += 1
        if nodes > cap:
            raise TooHeavy
        used = {h for r in t for h in divmod(r, m)}
        ahead = set()
        for i, r in enumerate(t):
            a, b = divmod(r, m)
            for keep, gone in ((a, b), (b, a)):
                if gone in board.pins:
                    continue
                for h in range(m):
                    if h not in used:
                        ahead.add(tuple(sorted(t[:i] + t[i + 1:] + (min(keep, h) * m + max(keep, h),))))
        for u in sorted(ahead, key=lambda u: (cross(u), u)):
            if within(u, k - 1):
                return True
        low[t] = k + 1
        return False

    t, k = tuple(sorted(s)), 0
    try:
        while not within(t, k):
            k += 1
    except TooHeavy:
        return -1
    return k


def features(board: Board, s, deep: int = 3) -> dict:
    b = board
    d = b.distance(s)
    reader = Reader(b)
    first = b.nearer(s)
    out = {"d": d, "cover": b.cover(s), "x": b.crossings(s), "legal": len(b.moves(s)), "near": len(first),
           "top": sum(not any(b.X[r][q] for q in s[i + 1:]) for i, r in enumerate(s)),
           "press": pressed_depth(b, s)}
    out.update(path_counts(b, s))
    out["p"] = [round(reader.chance(s, k), 4) for k in range(1, deep + 1)]
    out["lure"] = [lures(b, reader, s, k) for k in range(1, deep + 1)]
    out["out"] = solvable(b, s, OUT)
    out["red"] = solvable(b, s, REDUCE)
    out["noup"] = solvable(b, s, LEVEL_OR_LESS) if not out["red"] else out["red"]
    out["detour"], out["detour_x"] = detours(b, s, b.tangle), detours(b, s, b.crossings)
    out["horizon"], out["horizon_x"] = horizon(b, s, b.tangle), horizon(b, s, b.crossings)
    out["any"] = out["out"] > 0 and out_any_order(b, s)
    out["again"] = again(b, s)
    out["bare"] = unpressed_distance(b, s)
    out["nodes"] = b.nodes
    return out


# ---- 試すモデル（素朴な解き方） ----

def naive(board: Board, s, rnd, way: str, limit: int):
    """補助（重なりの有無の色）と待ったのもとで、先を読まずに解く人。(手数, 解けたか, 手詰まりででたらめに動かした回数)。

    random: 打てる手からでたらめに選ぶ
    greedy: 重なりがいちばん減る手。減る手が無ければでたらめ。直前の逆の手は打たない
    loose: 色の変わった（ほどけた）ロープがいちばん増える手。増える手が無ければでたらめ。直前の逆の手は打たない
    probe: greedy に、一度見た盤へは戻らないことを足したもの（1手ずつ試して戻し、覚えておく人）
    look2・look3: 2手先・3手先までを試し、重なりが今より減る道があれば（いちばん減る、早い道の）最初の手を打つ。
                  無ければでたらめ。直前の逆の手は打たない。1手ごとに見直す
    """
    if way in ("look2", "look3"):
        return _look(board, s, rnd, int(way[-1]), limit)
    prev, seen, moved, stuck = None, {s}, 0, 0
    while board.crossings(s) and moved < limit:
        options = list(board.moves(s))
        if way != "random":
            fresh = [t for t in options if t != prev] or options
            if way == "probe":
                fresh = [t for t in options if t not in seen] or fresh
            score = (lambda t: -board.loose(t)) if way == "loose" else board.crossings
            best = min(map(score, fresh))
            if best < score(s):
                fresh = [t for t in fresh if score(t) == best]
            else:
                stuck += 1
            options = fresh
        prev, s = s, options[int(rnd() * len(options))]
        seen.add(s)
        moved += 1
    return moved, board.crossings(s) == 0, stuck


def _look(board: Board, s, rnd, k: int, limit: int):
    reader = Reader(board)
    prev, moved, stuck = None, 0, 0
    while board.crossings(s) and moved < limit:
        options = [t for t in board.moves(s) if t != prev] or list(board.moves(s))
        scored = [(reader.value(t, k - 1), t) for t in options]
        best = min(v for v, _ in scored)
        if best[0] < board.crossings(s):
            options = [t for v, t in scored if v == best]
        else:
            stuck += 1
        prev, s = s, options[int(rnd() * len(options))]
        moved += 1
    return moved, board.crossings(s) == 0, stuck


# ---- 盤を作る ----

def random_state(board: Board, ropes: int, rnd) -> tuple:
    ends = shuffle(range(board.M), rnd)
    m = board.M
    return board.norm([min(ends[2 * i:2 * i + 2]) * m + max(ends[2 * i:2 * i + 2]) for i in range(ropes)])


def pinned_state(holes: int, empty: int, pins: int, rnd):
    """でたらめな盤。pins 本のロープは、片方の端だけを動かせなくする。(盤, 状態)。"""
    plain = _plain(holes)
    s = random_state(plain, (holes - empty) // 2, rnd)
    if not pins:
        plain.forget()
        return plain, s
    fixed = [divmod(r, holes)[int(rnd() * 2)] for r in shuffle(s, rnd)[:pins]]
    return plain.with_pins(fixed), s


_boards: dict = {}


def _plain(holes: int) -> Board:
    if holes not in _boards:
        _boards[holes] = Board(holes)
    return _boards[holes]


# ---- 採った案のレベルごとの基準表（検討時点の暫定値） ----

# horizon = 先読みの手数、detour = どける手の回数。どちらも、進み具合を重なりの数だけで測った値（_x）と、ほどけたロープの数も
# 見て測った値の両方が範囲に入る問題だけを採る（人がどちらで進み具合を見ていても、レベルの一言が成り立つように）。moves = 最短手数、pins = 動かせない端の数、sizes = (穴, 空いた穴)
# open = 進み具合を「重なり＋ほどけていないロープ＋上に何か乗っているロープ」の数で見たときの先読みの手数の下限（じゃまなロープの上が
# 空いただけで良くなったと見る人にも、それだけ先を読ませる）。trial = 2手先までを試す人が最短の2倍以内で解く確率の上限（これ未満だけを採る。None は問わない）
# out = 重ならない穴へ外す手だけで解けるか（L1 は解ける、L2 は解けない、L3 以上は horizon から必ず解けない）
LEVELS = {
    1: {"out": True, "horizon": (1, 1), "open": 1, "trial": None, "detour": (0, 0), "moves": (3, 4), "pins": (0, 0), "sizes": ((10, 2), (12, 2), (13, 1), (14, 2))},
    2: {"out": False, "horizon": (1, 1), "open": 1, "trial": None, "detour": (0, 0), "moves": (4, 6), "pins": (0, 0), "sizes": ((12, 2), (13, 1), (14, 2))},
    3: {"out": False, "horizon": (2, 2), "open": 1, "trial": None, "detour": (1, 1), "moves": (4, 7), "pins": (0, 0), "sizes": ((13, 1), (14, 2), (15, 1))},
    4: {"out": False, "horizon": (3, 3), "open": 3, "trial": 0.7, "detour": (2, 9), "moves": (5, 9), "pins": (1, 2), "sizes": ((13, 1), (15, 1))},
    5: {"out": False, "horizon": (4, 5), "open": 4, "trial": 0.7, "detour": (2, 9), "moves": (6, 12), "pins": (1, 3), "sizes": ((13, 1), (15, 1))},
}
# 2番手の案（動かせない端を足さない）。レベル1〜3は同じ
SECOND = {
    4: {"out": False, "horizon": (2, 2), "open": 1, "trial": None, "detour": (2, 9), "moves": (5, 9), "pins": (0, 0), "sizes": ((13, 1), (15, 1))},
    5: {"out": False, "horizon": (3, 5), "open": 1, "trial": None, "detour": (2, 9), "moves": (6, 12), "pins": (0, 0), "sizes": ((13, 1), (15, 1))},
}
SOLVE_CAP = 20_000


def analyze(board: Board, s):
    """(状態, 特徴)。状態は analyzed / invalid（重なりが無い・解けない）/ unsupported（上限を超えて測れない）。"""
    board.forget()
    if board.crossings(s) == 0:
        return "invalid", {}
    if board.pins:
        found = solvable(board, s, ANY, SOLVE_CAP)
        if found <= 0:
            return ("invalid" if found == 0 else "unsupported"), {}
    f = {"pins": len(board.pins), "holes": board.M, "empty": board.M - 2 * len(s)}
    f["horizon_x"] = horizon(board, s, board.crossings)
    # 細かい測り方は、重なりの数で測った値より大きくならない。1 なら同じ
    f["horizon"] = f["horizon_x"] if f["horizon_x"] <= 1 else horizon(board, s, board.tangle)
    f["detour_x"] = 0 if f["horizon_x"] == 1 else detours(board, s, board.crossings)
    f["detour"] = 0 if f["horizon"] == 1 else detours(board, s, board.tangle)
    f["horizon_open"] = horizon(board, s, board.obstruction)
    if min(f["horizon"], f["horizon_x"], f["horizon_open"], f["detour"], f["detour_x"]) < 0:
        return "unsupported", f
    out = solvable(board, s, OUT) if f["horizon_x"] == 1 else 0
    if out < 0:
        return "unsupported", f
    f["out"] = out > 0
    f["any"] = f["out"] and out_any_order(board, s)
    try:
        f["moves"] = board.distance(s)
    except TooHeavy:
        return "unsupported", f
    # どれかの見方で2手先までに良くなるなら、この人を分けるまでもなく L4・L5 にならないので測らない
    deep = min(f["horizon"], f["horizon_x"], f["horizon_open"]) >= 3
    f["trial"] = trial_share(board, s, 2, 2 * f["moves"]) if deep else None
    return "analyzed", f


def classify(f: dict):
    """レベル（1〜5）か、提供範囲外の理由。"""
    if f["any"] or f["moves"] < 3:
        return "too-light"
    if f["horizon_x"] > 5 or f["moves"] > 12:
        return "too-heavy"
    for level, band in LEVELS.items():
        if (f["out"] == band["out"] and (f["holes"], f["empty"]) in band["sizes"]
                and all(band[k][0] <= f[k] <= band[k][1] for k in ("horizon", "detour", "moves", "pins"))
                and all(band[k][0] <= f[k + "_x"] <= band[k][1] for k in ("horizon", "detour"))
                and f["horizon_open"] >= band["open"]
                and (band["trial"] is None or f["trial"] is not None and f["trial"] < band["trial"])):
            return level
    return "unlisted-combination"


def symmetric_key(holes: int, s, norm, pins=()) -> tuple:
    """回転と裏返しで同じになる盤をまとめる鍵。"""
    best = None
    for flip in (1, -1):
        for turn in range(holes):
            t = []
            for r in s:
                a, b = divmod(r, holes)
                a, b = (flip * a + turn) % holes, (flip * b + turn) % holes
                t.append(min(a, b) * holes + max(a, b))
            t = (norm(t), tuple(sorted((flip * h + turn) % holes for h in pins)))
            if best is None or t < best:
                best = t
    return best
