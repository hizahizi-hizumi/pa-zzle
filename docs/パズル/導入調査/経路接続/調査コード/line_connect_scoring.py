"""経路接続の採点の前提を確かめる計測。標準ライブラリだけを使う。

使い方: python3 line_connect_scoring.py <幅> <高さ> <組> <問題数> <seed>
        python3 line_connect_scoring.py check   （解の数え上げを総当たりと突き合わせる）

盤面は全マスを通る路を切り分け、路のつなぎ替えで解を1つに減らして作る。
大きさと組の数は比べるための試作の条件で、レベルの設計ではない。
数えるのは盤の上の出来事だけで、人の時間は測らない。
"""

import itertools
import math
import random
import statistics
import sys
from collections import deque

TRIAL_CELLS = 64  # これより広い盤では、時間のかかる試し引きの模型を省く
MIN_LENGTH = 3  # 1本の線の最小のマス数
ANNEAL_STEPS = 4000
DRAW_CAP = 20000  # 試し引きの模型の打ち切り（引いた線の本数）


class Board:
    def __init__(self, width, height):
        self.w, self.h, self.n = width, height, width * height
        self.adj = [[] for _ in range(self.n)]
        for i in range(self.n):
            r, c = divmod(i, width)
            if r:
                self.adj[i].append(i - width)
            if c:
                self.adj[i].append(i - 1)
            if c + 1 < width:
                self.adj[i].append(i + 1)
            if r + 1 < height:
                self.adj[i].append(i + width)
        self.edges = [(a, b) for a in range(self.n) for b in self.adj[a] if a < b]
        self.inc = [[] for _ in range(self.n)]
        for k, (a, b) in enumerate(self.edges):
            self.inc[a].append(k)
            self.inc[b].append(k)


# ---------- 解の数え上げ（1マスずつ進める DP） ----------


def normalize(state):
    seen, out = {}, []
    for x in state:
        if x < 0:
            if x not in seen:
                seen[x] = -len(seen) - 1
            x = seen[x]
        out.append(x)
    return tuple(out)


def count_solutions(b, ends):
    w, h = b.w, b.h
    cur = {(0,) * (w + 1): 1}
    for i in range(b.n):
        r, c = divmod(i, w)
        col, right, down = ends[i], c + 1 < w, r + 1 < h
        nxt = {}

        def put(base, d, rr, ways):
            t = list(base)
            t[c], t[w] = d, rr
            t = normalize(t)
            nxt[t] = nxt.get(t, 0) + ways

        for s, ways in cur.items():
            up, left = s[c], s[w]
            if col:
                if up and left:
                    continue
                x = up or left
                if x > 0:
                    if x == col:
                        put(s, 0, 0, ways)
                elif x < 0:
                    put([col if y == x else y for y in s], 0, 0, ways)
                else:
                    if down:
                        put(s, col, 0, ways)
                    if right:
                        put(s, 0, col, ways)
            elif up and left:
                if up > 0 and left > 0:
                    if up == left:
                        put(s, 0, 0, ways)
                elif up != left:
                    a, z = (left, up) if up > 0 else (up, left)
                    put([z if y == a else y for y in s], 0, 0, ways)
            elif up or left:
                x = up or left
                if down:
                    put(s, x, 0, ways)
                if right:
                    put(s, 0, x, ways)
            elif down and right:
                put(s, -99, -99, ways)
        cur = nxt
        if not cur:
            return 0
    return cur.get((0,) * (w + 1), 0)


# ---------- 問題の生成 ----------


def ends_of(b, paths):
    e = [0] * b.n
    for k, p in enumerate(paths, 1):
        e[p[0]] = e[p[-1]] = k
    return e


def initial_paths(b, pairs, rng):
    path = [r * b.w + (b.w - 1 - c if r % 2 else c) for r in range(b.h) for c in range(b.w)]
    for _ in range(b.n * 30):
        if rng.random() < 0.5:
            path.reverse()
        near = set(b.adj[path[0]])
        cand = [j for j in range(2, b.n) if path[j] in near]
        if cand:
            j = rng.choice(cand)
            path[:j] = path[:j][::-1]
    while True:
        cut = [0, *sorted(rng.sample(range(1, b.n), pairs - 1)), b.n]
        if all(y - x >= MIN_LENGTH for x, y in zip(cut, cut[1:])):
            return [path[x:y] for x, y in zip(cut, cut[1:])]


def rewire(b, paths, rng):
    paths = [p[::-1] if rng.random() < 0.5 else p[:] for p in paths]
    i, j = rng.randrange(len(paths)), rng.randrange(len(paths))
    p, q = paths[i], paths[j]
    near = set(b.adj[q[0]])
    if i == j:
        cand = [k for k in range(2, len(p)) if p[k] in near]
        if not cand:
            return None
        k = rng.choice(cand)
        paths[i] = p[:k][::-1] + p[k:]
        return paths
    cand = [k for k in range(len(p)) if p[k] in near and len(p) - k - 1 >= MIN_LENGTH]
    if not cand:
        return None
    k = rng.choice(cand)
    paths[j], paths[i] = p[: k + 1] + q, p[k + 1 :]
    return paths


def generate(b, pairs, rng):
    while True:
        paths = initial_paths(b, pairs, rng)
        n = count_solutions(b, ends_of(b, paths))
        for _ in range(ANNEAL_STEPS):
            if n == 1:
                return paths
            q = rewire(b, paths, rng)
            if q is None:
                continue
            m = count_solutions(b, ends_of(b, q))
            if m <= n or rng.random() < math.exp(-(math.log(m) - math.log(n)) / 0.25):
                paths, n = q, m


# ---------- 局所の決まり（線の本数・輪・違う色） ----------


def propagate(b, ends, state, log=None):
    """state[辺] は None・True・False。矛盾なら False を返す。"""
    while True:
        root = list(range(b.n))

        def find(x):
            while root[x] != x:
                root[x] = root[root[x]]
                x = root[x]
            return x

        for k, (x, y) in enumerate(b.edges):
            if state[k]:
                x, y = find(x), find(y)
                if x == y:
                    return False
                root[x] = y
        color = {}
        for i in range(b.n):
            if ends[i] and color.setdefault(find(i), ends[i]) != ends[i]:
                return False
        changed = False
        for i in range(b.n):
            need = 1 if ends[i] else 2
            on = [k for k in b.inc[i] if state[k]]
            free = [k for k in b.inc[i] if state[k] is None]
            if len(on) > need or len(on) + len(free) < need:
                return False
            if free and (len(on) == need or len(on) + len(free) == need):
                value = len(on) != need
                for k in free:
                    state[k] = value
                    if value and log is not None:
                        # この辺が、丸から続く線の先に付くか（輪・色の判定に使う組は直前のもの）
                        x, y = b.edges[k]
                        log.append((k, find(x) in color or find(y) in color))
                changed = True
                break
        if changed:
            continue
        for k, (x, y) in enumerate(b.edges):
            if state[k] is None:
                x, y = find(x), find(y)
                if x == y or (x in color and y in color and color[x] != color[y]):
                    state[k] = False
                    changed = True
        if not changed:
            return True


# ---------- 盤に見える行き詰まり ----------


def glance(b, ends, owner, done):
    """引いた線の後の盤に、見て分かる行き詰まりがあるか。

    owner は線の通ったマス、done はつなぎ終えた組。行き詰まりは次の3つ。
    空きマスに入って出る隣が足りない・丸から出られない・組の2つの丸や空きの区画が切り離された。
    """
    open_cell = [owner[i] == 0 and (ends[i] == 0 or ends[i] not in done) for i in range(b.n)]
    for i in range(b.n):
        if open_cell[i]:
            around = sum(open_cell[j] for j in b.adj[i])
            if around < (1 if ends[i] else 2):
                return True
    seen = [False] * b.n
    for s in range(b.n):
        if not open_cell[s] or seen[s]:
            continue
        seen[s], queue, dots = True, deque([s]), {}
        while queue:
            x = queue.popleft()
            if ends[x]:
                dots[ends[x]] = dots.get(ends[x], 0) + 1
            for y in b.adj[x]:
                if open_cell[y] and not seen[y]:
                    seen[y] = True
                    queue.append(y)
        if not dots or any(v == 1 for v in dots.values()):
            return True
    return False


def lines_by_length(b, ends, owner, k, rng):
    """組 k の線の引き方を、短い順（同じ長さは無作為な向きの順）に1本ずつ返す。"""
    a, z = [i for i in range(b.n) if ends[i] == k]
    free = [owner[i] == 0 and (ends[i] in (0, k)) for i in range(b.n)]
    dist = [None] * b.n
    dist[z] = 0
    queue = deque([z])
    while queue:
        x = queue.popleft()
        for y in b.adj[x]:
            if free[y] and dist[y] is None:
                dist[y] = dist[x] + 1
                queue.append(y)
    if dist[a] is None:
        return
    path, used = [a], {a}

    def walk(budget):
        x = path[-1]
        if x == z:
            if len(path) - 1 == budget:
                yield path[:]
            return
        near = b.adj[x][:]
        rng.shuffle(near)
        for y in near:
            if free[y] and y not in used and dist[y] is not None and len(path) + dist[y] <= budget:
                path.append(y)
                used.add(y)
                yield from walk(budget)
                path.pop()
                used.discard(y)

    for budget in range(dist[a], sum(free), 2):
        yield from walk(budget)


def paths_by_length(b, ends, owner, k, rng, limit):
    return list(itertools.islice(lines_by_length(b, ends, owner, k, rng), limit))


def same(p, q):
    return p == q or p == q[::-1]


# ---------- 計測 ----------


def measure_expressible(b, ends):
    """1. 局所の決まりで決まった線のうち、決まった時に丸から続く線の先に付かないもの。"""
    log, state = [], [None] * len(b.edges)
    propagate(b, ends, state, log)
    detached = sum(1 for _, attached in log if not attached)
    return len(log), detached, sum(1 for s in state if s is not None) / len(state)


def shortest(b, ends, k):
    p = paths_by_length(b, ends, [0] * b.n, k, random.Random(0), 1)
    return len(p[0])


KINDS = ("見える", "局所", "先")


def measure_wrong_line(b, ends, solution, rng, tries=30):
    """2. 正しい線を何本か引いた盤で、答えと違う線を1本つないだとき、いつ誤りが分かるか。"""
    tally = {(early, kind): 0 for early in (True, False) for kind in KINDS}
    pairs = len(solution)
    for _ in range(tries):
        order = rng.sample(range(1, pairs + 1), pairs)
        drawn, k = order[: rng.randrange(0, pairs - 1)], order[-1]
        owner = [0] * b.n
        for d in drawn:
            for x in solution[d - 1]:
                owner[x] = d
        wrong = [p for p in paths_by_length(b, ends, owner, k, rng, 12) if not same(p, solution[k - 1])]
        if not wrong:
            continue
        line = rng.choice(wrong)
        for x in line:
            owner[x] = k
        early = 2 * len(drawn) < pairs
        if glance(b, ends, owner, {*drawn, k}):
            tally[early, "見える"] += 1
            continue
        state = [None] * len(b.edges)
        index = {e: i for i, e in enumerate(b.edges)}
        for p in [solution[d - 1] for d in drawn] + [line]:
            for x, y in zip(p, p[1:]):
                state[index[min(x, y), max(x, y)]] = True
        tally[early, "先" if propagate(b, ends, state) else "局所"] += 1
    return tally


def trial_player(b, ends, rng, reads):
    """3. 近い組から短い順に引いて試し、行き詰まりが見えたら引き直す模型。

    引いた線の本数を返す（解けたか、引いた本数、見て駄目と分かる線を除いた本数）。
    reads=True なら、盤に見える行き詰まりに加えて、局所の決まりで分かる矛盾でも引き直す。
    """
    owner, count = [0] * b.n, [0, 0]
    pairs = max(ends)
    index = {e: i for i, e in enumerate(b.edges)}
    lines = {}

    class Stop(Exception):
        pass

    def rec():
        rest = [k for k in range(1, pairs + 1) if k not in lines]
        if not rest:
            return all(owner)
        k = min(rest, key=lambda x: (shortest_len[x], x))
        for p in lines_by_length(b, ends, owner[:], k, rng):
            count[0] += 1
            if count[0] >= DRAW_CAP:
                raise Stop
            for x in p:
                owner[x] = k
            lines[k] = p
            ok = not glance(b, ends, owner, set(lines))
            if ok:
                count[1] += 1
                if reads:
                    state = [None] * len(b.edges)
                    for q in lines.values():
                        for x, y in zip(q, q[1:]):
                            state[index[min(x, y), max(x, y)]] = True
                    ok = propagate(b, ends, state)
            if ok and rec():
                return True
            for x in p:
                owner[x] = 0
            del lines[k]
        return False

    shortest_len = {k: shortest(b, ends, k) for k in range(1, pairs + 1)}
    try:
        solved = rec()
    except Stop:
        solved = False
    return solved, count[0], count[1]


def measure_correction(b, ends, solution, rng, orders=20):
    """4. 近道で全部引いてから答えの線へ引き直すとき、切れる線の本数が引き直す順でどう変わるか。"""
    pairs = len(solution)
    owner, lines = [0] * b.n, {}
    for k in sorted(range(1, pairs + 1), key=lambda x: (shortest(b, ends, x), rng.random())):
        p = paths_by_length(b, ends, owner, k, rng, 1)
        if p:
            lines[k] = p[0]
            for x in p[0]:
                owner[x] = k
    connected = len(lines) == pairs
    wrong = [k for k in range(1, pairs + 1) if k not in lines or not same(lines[k], solution[k - 1])]
    results = []
    for _ in range(orders):
        own, live, cuts = owner[:], {k: p[:] for k, p in lines.items()}, 0
        for k in rng.sample(wrong, len(wrong)):
            for x in live.pop(k, []):
                own[x] = 0
            for x in solution[k - 1]:
                other = own[x]
                if other and other != k:
                    cuts += 1
                    path = live[other]
                    at = path.index(x)
                    for y in path[at:]:
                        own[y] = 0
                    live[other] = path[:at]
                own[x] = k
            live[k] = solution[k - 1]
        results.append(cuts)
    return connected, not all(owner), len(wrong), min(results), max(results)


# ---------- 数え上げの確かめ ----------


def brute_force(b, ends):
    """組ごとに線を1本ずつ伸ばす総当たり。DP とは別の作り。"""
    pairs = max(ends)
    where = {k: [i for i in range(b.n) if ends[i] == k] for k in range(1, pairs + 1)}
    used = [False] * b.n

    def extend(k, x):
        used[x] = True
        total = 0
        if x == where[k][1]:
            total = extend(k + 1, where[k + 1][0]) if k < pairs else int(all(used))
        else:
            for y in b.adj[x]:
                if not used[y] and ends[y] in (0, k):
                    total += extend(k, y)
        used[x] = False
        return total

    return extend(1, where[1][0])


def check():
    rng, bad, counts = random.Random(1), 0, []
    for w, h, k in [(4, 4, 3), (5, 4, 3), (5, 5, 4)]:
        b = Board(w, h)
        for _ in range(30):
            e = ends_of(b, initial_paths(b, k, rng))
            n = count_solutions(b, e)
            counts.append(n)
            bad += n != brute_force(b, e)
    print(f"数え上げの突き合わせ: 90盤中の不一致 {bad}、解の数の範囲 {min(counts)}〜{max(counts)}")


def quantiles(values):
    v = sorted(values)
    return f"p10 {v[len(v) // 10]} / 中央値 {statistics.median(v)} / p90 {v[len(v) * 9 // 10]}"


def main():
    if sys.argv[1] == "check":
        check()
        return
    w, h, pairs, number, seed = map(int, sys.argv[1:6])
    b, rng = Board(w, h), random.Random(seed)
    sys.setrecursionlimit(10000)
    fixed = detached = hits = 0
    fractions, tally, plain, reader, fix = [], {}, [], [], []
    for _ in range(number):
        solution = generate(b, pairs, rng)
        ends = ends_of(b, solution)
        a, d, f = measure_expressible(b, ends)
        fixed, detached = fixed + a, detached + d
        fractions.append(f)
        hits += sum(shortest(b, ends, k) == len(solution[k - 1]) for k in range(1, pairs + 1))
        for key, v in measure_wrong_line(b, ends, solution, rng).items():
            tally[key] = tally.get(key, 0) + v
        if b.n <= TRIAL_CELLS:
            plain.append(trial_player(b, ends, rng, False))
            reader.append(trial_player(b, ends, rng, True))
        fix.append(measure_correction(b, ends, solution, rng))
    print(f"== {w}x{h} {pairs}組 {number}問 seed {seed}")
    print(f"最短の長さでつなぐのが答えの組: {hits / number / pairs:.2f}")
    print(f"局所の決まりで決まる辺の割合（平均）: {statistics.mean(fractions):.2f}")
    print(f"決まった線 {fixed} のうち、決まった時に丸から続かないもの: {detached / max(1, fixed):.2f}")
    for early, name in ((True, "引いた線が半分未満"), (False, "半分以上")):
        total = sum(tally[early, k] for k in KINDS)
        print(f"答えと違う線を1本つないだ（{name}）{total} 例:", {k: round(tally[early, k] / total, 2) for k in KINDS})
    for name, runs in (("盤に見える行き詰まりだけで直す", plain), ("局所の決まりも読んで直す", reader)):
        if not runs:
            continue
        print(f"試し引き・{name}: 解けた {sum(r[0] for r in runs)}/{number}")
        print("   引いた線:", quantiles([r[1] for r in runs]))
        print("   見て駄目と分かる線を除く:", quantiles([r[2] for r in runs]))
    print(f"近道で全部つながった盤: {sum(x[0] for x in fix)}/{number}、うちマスが余った盤: {sum(x[0] and x[1] for x in fix)}")
    print("近道で引いて違っていた線（引けなかった線を含む）:", quantiles([x[2] for x in fix]))
    print("答えへ直す間に線が切れた回数（引き直す順で最少）:", quantiles([x[3] for x in fix]))
    print("                                （引き直す順で最多）:", quantiles([x[4] for x in fix]))
    print("順だけで回数が2倍以上変わる盤:", sum(x[4] >= 2 * max(1, x[3]) for x in fix), "/", number)


if __name__ == "__main__":
    main()
