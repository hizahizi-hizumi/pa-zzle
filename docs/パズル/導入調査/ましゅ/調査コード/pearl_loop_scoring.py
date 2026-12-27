"""ましゅ（pearl-loop）採点の前提の調査。

称えたい解き方を選ぶために、盤の知らせが当て推量の答え合わせになるか、当て推量で進む人の時間が
読む人よりどれだけかかるか、消した糸から遊び方を見分けられるかを測る。
採点項目・計測方法・配点は決めない。標準ライブラリだけで動く。seed は固定。
盤は試作で、レベルの設計でも完成仕様でもない。

    python3 docs/パズル/導入調査/ましゅ/調査コード/pearl_loop_scoring.py [6x6e|6x6|8x8|check]

引数なしなら check と3条件を続けて行う。所要の目安は check 数秒、6x6e 40秒、6x6 1分、8x8 6〜7分。

辺の番号は、横 r*W+c（右のマスとの間）、縦 W*H+r*W+c（下のマスとの間）。盤の状態は (糸, 通らない) の2つのビット集合。

基本の読み（1巡回 = 今の盤から同時に決まる辺を全部決める）
  マスごとに、決まりに合う通り方を全部並べ、どれでも同じになる辺を決める。
    白: まっすぐで、すぐ前かすぐ次の少なくとも片方で曲がる／黒: 曲がり、すぐ前とすぐ次はまっすぐ／
    丸なし: 通らないか、2本通る
  輪が全部の丸を通る前に閉じる辺は、通らない。
形だけの読み（慣れない人の模型）
  丸は「白はまっすぐ・黒は曲がる」だけを見て、となりのマスの通り方と、早く閉じる輪は読まない。

赤の決まりは、認識合わせの見本（align/page.js）の判定と同じにした。
"""

from __future__ import annotations

import random
import statistics
import sys
import time

DIR = ((-1, 0), (0, 1), (1, 0), (0, -1))
SHAPES = ((), (0, 2), (1, 3), (0, 1), (1, 2), (2, 3), (3, 0))
CONDITIONS = {
    # 名前: 横, 縦, 輪が囲む割合, 仮定が要ること, 盤の数
    "6x6e": (6, 6, 0.55, False, 40),
    "6x6": (6, 6, 0.55, True, 40),
    "8x8": (8, 8, 0.55, True, 30),
}
RUNS = 3
STEP_CAP = 20_000
GUT_CAP = 10_000


class Board:
    def __init__(self, w, h, pearls):
        self.w, self.h, self.n = w, h, w * h
        self.pearls = pearls
        self.edge = [[self._edge(i, d) for d in range(4)] for i in range(self.n)]
        self.ends = {e: (i, i + DIR[d][0] * w + DIR[d][1])
                     for i in range(self.n) for d, e in enumerate(self.edge[i]) if e >= 0 and d in (1, 2)}
        self.edges = sorted(self.ends)
        self.inc = [sum(1 << e for e in es if e >= 0) for es in self.edge]
        self.all = sum(1 << e for e in self.edges)
        self.full = [self._patterns(i, pearls.get(i), True) for i in range(self.n)]
        self.shape = [self._patterns(i, pearls.get(i), False) for i in range(self.n)]

    def _edge(self, i, d):
        r, c = divmod(i, self.w)
        r2, c2 = r + DIR[d][0], c + DIR[d][1]
        if not (0 <= r2 < self.h and 0 <= c2 < self.w):
            return -1
        return (r * self.w + c, r * self.w + c, r * self.w + c, r * self.w + c - 1)[d] + (
            (self.n - self.w, 0, self.n, 0)[d])

    def step(self, i, d):
        return i + DIR[d][0] * self.w + DIR[d][1]

    def _patterns(self, i, kind, neighbours):
        out = []
        for shape in SHAPES:
            straight = bool(shape) and (shape[1] - shape[0]) == 2
            if kind and (not shape or straight != (kind == "W")):
                continue
            if any(self.edge[i][d] < 0 for d in shape):
                continue
            on = sum(1 << self.edge[i][d] for d in shape)
            off = self.inc[i] & ~on
            nexts = [self.edge[self.step(i, d)][d] for d in shape] if kind and neighbours else None
            if nexts is None:
                out.append((on, off))
            elif kind == "B":
                if all(e >= 0 for e in nexts):
                    out.append((on | sum(1 << e for e in nexts), off))
            else:
                out += [(on, off | (1 << e if e >= 0 else 0)) for e in nexts]
        return out


def bits(x):
    while x:
        low = x & -x
        yield low.bit_length() - 1
        x ^= low


def components(b, on):
    parent = list(range(b.n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    closed = 0
    for e in bits(on):
        x, y = find(b.ends[e][0]), find(b.ends[e][1])
        if x == y:
            closed += 1
        else:
            parent[x] = y
    return find, closed


# ---- 盤の知らせ（見本の判定） --------------------------------------------

def used(b, on, i):
    return [d for d in range(4) if b.edge[i][d] >= 0 and on >> b.edge[i][d] & 1]


def pearl_state(b, on, i):
    p, kind = used(b, on, i), b.pearls[i]
    if len(p) > 2:
        return "bad"
    around = [used(b, on, b.step(i, d)) for d in p]
    if any(len(q) > 2 for q in around) or (len(p) < 2 and kind == "W"):
        return ""
    nexts = ["" if len(q) < 2 else "straight" if d in q else "turn" for d, q in zip(p, around)]
    straight = len(p) == 2 and p[1] - p[0] == 2
    if kind == "B":
        if straight or "turn" in nexts:
            return "bad"
        return "ok" if len(p) == 2 and nexts == ["straight"] * 2 else ""
    if not straight or nexts == ["straight"] * 2:
        return "bad"
    return "ok" if "turn" in nexts else ""


def reds(b, on):
    """赤になっている理由の集合"""
    out = set()
    if any((on & b.inc[i]).bit_count() > 2 for i in range(b.n)):
        out.add("枝分かれ")
    if any(pearl_state(b, on, i) == "bad" for i in b.pearls):
        out.add("丸の決まり")
    find, closed = components(b, on)
    if closed:
        groups = {}
        for i in range(b.n):
            if on & b.inc[i]:
                groups.setdefault(find(i), []).append(i)
        for cells in groups.values():
            if all((on & b.inc[i]).bit_count() == 2 for i in cells) and not set(b.pearls) <= set(cells):
                out.add("早く閉じた輪")
    return out


def won(b, on):
    if not on or any((on & b.inc[i]).bit_count() not in (0, 2) for i in range(b.n)):
        return False
    if any(pearl_state(b, on, i) != "ok" for i in b.pearls):
        return False
    find, _ = components(b, on)
    return len({find(b.ends[e][0]) for e in bits(on)}) == 1


# ---- 読み ----------------------------------------------------------------

def one_round(b, on, off, basic=True):
    """(新しく決まる糸, 新しく決まる通らない所, 行き詰まったか)"""
    new_on = new_off = 0
    bad = False
    for options in (b.full if basic else b.shape):
        a, z = -1, -1
        for p_on, p_off in options:
            if not (p_on & off or p_off & on):
                a &= p_on
                z &= p_off
        if a == -1:
            bad = True
            continue
        new_on |= a
        new_off |= z
    if basic:
        find, closed = components(b, on)
        if closed:
            if closed > 1 or not won(b, on):
                bad = True
            else:
                new_off |= b.all & ~on
        else:
            roots = {find(i) for i in b.pearls} | {find(b.ends[e][0]) for e in bits(on)}
            if len(roots) > 1:
                for e in bits(b.all & ~(on | off)):
                    x, y = b.ends[e]
                    if find(x) == find(y):
                        new_off |= 1 << e
    elif reds(b, on):
        bad = True
    new_on &= ~on
    new_off &= ~off
    return new_on, new_off, bad or bool(new_on & new_off) or bool(new_on & off) or bool(new_off & on)


def read_on(b, on, off, basic=True):
    """止まるか行き詰まるまで読む。(糸, 通らない, 行き詰まり, 巡回数, 決めた辺の数)"""
    rounds = steps = 0
    while True:
        a, z, bad = one_round(b, on, off, basic)
        if bad:
            return on | a, off, True, rounds, steps
        if not (a or z):
            return on, off, False, rounds, steps
        rounds += 1
        steps += (a | z).bit_count()
        on |= a
        off |= z


def assume(b, on, off, e, v, basic=True):
    return read_on(b, on | (1 << e if v else 0), off | (0 if v else 1 << e), basic)


def solve_reading(b, limit=1):
    """1段の仮定までで解く。(糸, 仮定の回数) か None。ここで解ければ答えは1つ"""
    on, off, bad, _, _ = read_on(b, 0, 0)
    count = 0
    while not bad and b.all & ~(on | off):
        if count and not limit:
            return None
        for e in bits(b.all & ~(on | off)):
            v = next((v for v in (1, 0) if assume(b, on, off, e, v)[2]), None)
            if v is not None:
                break
        else:
            return None
        if not limit:
            return None
        count += 1
        on, off, bad, _, _ = read_on(b, on | (0 if v else 1 << e), off | (1 << e if v else 0))
    return None if bad else (on, count)


# ---- 盤の作成 ------------------------------------------------------------

def random_loop(w, h, density, rng):
    """マスの中心どうしを結ぶ格子の升目を1つずつ広げ、その縁を輪にする"""
    fw, fh = w - 1, h - 1
    inside, fail = {(rng.randrange(fh), rng.randrange(fw))}, 0
    while len(inside) < int(fw * fh * density) and fail < 3000:
        r, c = rng.randrange(fh), rng.randrange(fw)
        ring = [(r-1, c-1), (r-1, c), (r-1, c+1), (r, c+1), (r+1, c+1), (r+1, c), (r+1, c-1), (r, c-1)]
        v = [p in inside for p in ring]
        near = sum(v[i] for i in (1, 3, 5, 7))
        turns = sum(v[i] != v[(i + 1) % 8] for i in range(8))
        if (r, c) in inside or not near or turns != 2 or (near >= 2 and rng.random() < 0.75):
            fail += 1
            continue
        inside.add((r, c))
    n, on = w * h, 0
    for r in range(h):
        for c in range(w):
            if c + 1 < w and ((r - 1, c) in inside) != ((r, c) in inside):
                on |= 1 << (r * w + c)
            if r + 1 < h and ((r, c - 1) in inside) != ((r, c) in inside):
                on |= 1 << (n + r * w + c)
    return on


def make_board(w, h, density, need_guess, rng):
    answer = random_loop(w, h, density, rng)
    bare = Board(w, h, {})
    pearls = {}
    for i in range(w * h):
        p = used(bare, answer, i)
        if not p:
            continue
        nexts = [d in used(bare, answer, bare.step(i, d)) for d in p]
        if p[1] - p[0] == 2 and not all(nexts):
            pearls[i] = "W"
        elif p[1] - p[0] != 2 and all(nexts):
            pearls[i] = "B"
    limit = 1 if need_guess else 0
    if solve_reading(Board(w, h, pearls), limit) is None:
        return None
    order = list(pearls)
    rng.shuffle(order)
    for i in order:
        fewer = {k: v for k, v in pearls.items() if k != i}
        if fewer and solve_reading(Board(w, h, fewer), limit):
            pearls = fewer
    b = Board(w, h, pearls)
    on, count = solve_reading(b, limit)
    assert on == answer and won(b, answer)
    return (b, answer) if bool(count) == need_guess else None


# ---- 測るもの -------------------------------------------------------------

def stalled_states(b, basic):
    """読みが止まった局面の列。止まったら、いちばん短い仮定で1か所決めて続ける。
    形だけの読みで仮定が見つからないときは、答えの糸を渡さず、基本の読みの1巡回を借りて進める"""
    out = []
    on, off, _, _, _ = read_on(b, 0, 0, basic)
    while b.all & ~(on | off):
        out.append((on, off))
        if not basic:
            a, z, _ = one_round(b, on, off)
            if a or z:
                on, off, bad, _, _ = read_on(b, on | a, off | z, basic)
                assert not bad
                continue
        _, e, v = shortest(b, on, off)
        on, off, _, _, _ = read_on(b, on | (0 if v else 1 << e), off | (1 << e if v else 0), basic)
    return out


def shortest(b, on, off):
    best = []
    for e in bits(b.all & ~(on | off)):
        for v in (1, 0):
            r = assume(b, on, off, e, v)
            if r[2]:
                best.append((r[4], e, v))
    return min(best)


def wrong_lines(b, answer, on, off, basic, out):
    """決まっていない辺に1本引いたとき。間違いなら、赤が出るまでの巡回数を数える"""
    for e in bits(b.all & ~(on | off)):
        out["引いた"] = out.get("引いた", 0) + 1
        if answer >> e & 1:
            out["当たり"] = out.get("当たり", 0) + 1
            continue
        if reds(b, on | 1 << e):
            out["赤:1本目"] = out.get("赤:1本目", 0) + 1
            for k in reds(b, on | 1 << e):
                out["理由:" + k] = out.get("理由:" + k, 0) + 1
            continue
        end, _, bad, rounds, _ = assume(b, on, off, e, 1, basic)
        if not bad:
            key = "行き詰まらない"
        else:
            key = ("0巡回" if rounds == 0 else "1巡回" if rounds == 1 else "2巡回" if rounds == 2 else "3巡回以上")
            seen = "赤が出る" if reds(b, end) else "赤は出ない"
            out["形:" + seen] = out.get("形:" + seen, 0) + 1
        out[key] = out.get(key, 0) + 1


def wrong_passes(b, answer, on, off, out):
    """まだ決まっていない丸に、決まりどおりの通り方を1つ、まとめて引いたとき"""
    for i in b.pearls:
        zone = b.inc[i]
        cells = [b.step(i, d) for d in range(4) if b.edge[i][d] >= 0]
        for c in cells:
            zone |= b.inc[c]
        seen = set()
        for shape in SHAPES[1:]:
            if any(b.edge[i][d] < 0 for d in shape):
                continue
            exits = []
            for d in shape:
                j = b.step(i, d)
                exits.append([b.edge[j][x] for x in range(4) if x != (d + 2) % 4 and b.edge[j][x] >= 0])
            for x in exits[0]:
                for y in exits[1]:
                    draw = sum(1 << b.edge[i][d] for d in shape) | 1 << x | 1 << y
                    now = on | draw
                    if draw in seen or not draw & ~on or draw & off:
                        continue
                    seen.add(draw)
                    if (now & b.inc[i]).bit_count() != 2 or pearl_state(b, now, i) != "ok":
                        continue
                    right = not draw & ~answer
                    red = bool(reds(b, now))
                    key = ("正しい" if right else "間違い") + ("・どこかが赤" if red else "・合った印だけ")
                    out[key] = out.get(key, 0) + 1


def pick_guess(b, on, off, rng):
    """引きかけの糸の先、次に丸のとなりを優先して、仮に引く辺を選ぶ"""
    def weight(e):
        x, y = b.ends[e]
        tips = sum((on & b.inc[i]).bit_count() == 1 for i in (x, y))
        return 3 * tips + sum(i in b.pearls for i in (x, y))
    op = list(bits(b.all & ~(on | off)))
    ws = [weight(e) for e in op]
    return rng.choice([e for e, k in zip(op, ws) if k == max(ws)])


def play_testing(b, rng, how):
    """止まるたびに1か所を仮定し、行き詰まったものだけを確定する。
    best = 最も短い仮定を一目で見つける / deep = 手当たり次第に、行き詰まるか止まるまで追う"""
    on, off, _, _, steps = read_on(b, 0, 0)
    erased = []

    def attempt(e, v):
        nonlocal steps
        end, _, bad, _, n = assume(b, on, off, e, v)
        steps += 1 + n
        lines = (end & ~on).bit_count()
        if lines:
            erased.append(lines)
        return bad

    while b.all & ~(on | off):
        if how == "best":
            _, e, v = shortest(b, on, off)
            attempt(e, v)
        else:
            op = list(bits(b.all & ~(on | off)))
            rng.shuffle(op)
            op.sort(key=lambda e: all((on & b.inc[i]).bit_count() != 1 for i in b.ends[e]))
            e, v = next((e, v) for e in op for v in (1, 0) if attempt(e, v))
        on, off, bad, _, n = read_on(b, on | (0 if v else 1 << e), off | (1 << e if v else 0))
        assert not bad
        steps += n
    return steps, erased


def play_guessing(b, rng, basic):
    """止まったら確かめずに引いて進み、行き詰まったら直前の当て推量まで戻る。打ち切りなら None"""
    steps, erased, stack = 0, [], []
    on, off, bad, _, n = read_on(b, 0, 0, basic)
    steps += n
    while True:
        if not bad and not b.all & ~(on | off):
            if won(b, on):
                return steps, erased
            bad = True
        if not bad:
            e = pick_guess(b, on, off, rng)
            stack.append((on, off, e))
            on |= 1 << e
        else:
            before, off, e = stack.pop()
            erased.append((on & ~before).bit_count())
            on, off = before, off | 1 << e
        on, off, bad, _, n = read_on(b, on, off, basic)
        steps += 1 + n
        if steps > STEP_CAP:
            return None


def play_gut(b, rng):
    """読まずに、丸の1つから糸の先を延ばし、赤が出たら1本戻る。引いた延べ本数か、打ち切りなら None"""
    start = rng.choice(list(b.pearls))
    on, drawn, seen = 0, 0, {start}

    def choices(i):
        ds = [d for d in range(4) if b.edge[i][d] >= 0 and not on >> b.edge[i][d] & 1]
        rng.shuffle(ds)
        return ds

    stack = [(start, None, choices(start))]
    while stack:
        i, via, ds = stack[-1]
        if not ds:
            stack.pop()
            if via is not None:
                on &= ~(1 << via)
                seen.discard(i)
            continue
        d = ds.pop()
        j, e = b.step(i, d), b.edge[i][d]
        if j in seen and j != start:
            continue
        on |= 1 << e
        drawn += 1
        if j == start and won(b, on):
            return drawn
        if drawn >= GUT_CAP:
            return None
        if j == start or reds(b, on):
            on &= ~(1 << e)
            continue
        seen.add(j)
        stack.append((j, e, choices(j)))
    return None


# ---- まとめ ---------------------------------------------------------------

def q(values, p):
    v = sorted(values)
    return v[min(len(v) - 1, int(p * len(v)))]


def spread(values):
    return (f"中央 {statistics.median(values):.4g} / p10 {q(values, 0.1):.4g} / p90 {q(values, 0.9):.4g}"
            f" / 最大 {max(values):.4g}")


def best_split(a, b):
    """1つの境目で a と b を分けるときの正解率（両者を同じ重み）の最良値"""
    best = 0.5
    for t in sorted(set(a + b)):
        rate = (sum(x <= t for x in a) / len(a) + sum(x > t for x in b) / len(b)) / 2
        best = max(best, rate, 1 - rate)
    return best


def speed_points(ratio, zero):
    """読む人の時間を満点、その zero 倍を0点にした線形の点（既存ゲームの速さの式の形を借りた目安）"""
    return 100 * min(1, max(0, (zero - ratio) / (zero - 1)))


def report(name):
    w, h, density, need_guess, count = CONDITIONS[name]
    rng = random.Random(f"pearl-loop-scoring-{name}")
    t0, boards, tried = time.time(), [], 0
    while len(boards) < count:
        tried += 1
        made = make_board(w, h, density, need_guess, rng)
        if made:
            boards.append(made)
    length = [a.bit_count() for _, a in boards]
    print(f"\n== {name} == {w}×{h}  盤 {count}（試した {tried}） 作成 {time.time() - t0:.0f}秒")
    print(f"輪の長さ {spread(length)}")
    print(f"丸の数 {spread([len(b.pearls) for b, _ in boards])}  "
          f"白い丸の割合 {statistics.mean(sum(k == 'W' for k in b.pearls.values()) / len(b.pearls) for b, _ in boards):.2f}")

    for basic, label in ((True, "基本の読みで止まった局面"), (False, "形だけの読みで止まった局面")):
        lines, passes, states = {}, {}, 0
        for b, answer in boards:
            for on, off in stalled_states(b, basic):
                states += 1
                wrong_lines(b, answer, on, off, basic, lines)
                wrong_passes(b, answer, on, off, passes)
        if not states:
            continue
        wrong = lines["引いた"] - lines.get("当たり", 0)
        print(f"[1] {label} {states}")
        print(f"    当てずっぽうの1本が答えに当たる {lines.get('当たり', 0) / lines['引いた']:.1%}（{lines['引いた']}本）")
        keys = ("赤:1本目", "0巡回", "1巡回", "2巡回", "3巡回以上", "行き詰まらない")
        print(f"    間違った1本 {wrong}本: " + "  ".join(f"{k} {lines.get(k, 0) / wrong:.1%}" for k in keys))
        print("      1本目の赤の理由: " + "  ".join(
            f"{k[3:]} {v}" for k, v in sorted(lines.items()) if k.startswith("理由:")))
        stuck = lines.get("形:赤が出る", 0) + lines.get("形:赤は出ない", 0)
        if stuck:
            print(f"      1本目は赤くなく、後で行き詰まったもの {stuck}本のうち、赤が出る形 {lines.get('形:赤が出る', 0) / stuck:.1%}")
        good = sum(v for k, v in passes.items() if k.startswith("正しい"))
        bad = sum(v for k, v in passes.items() if k.startswith("間違い"))
        only = passes.get("間違い・合った印だけ", 0)
        print(f"    [1b] 丸に決まりどおりの通り方を引いた {good + bad}通り: 答えと違う {bad}、"
              f"そのうち印が付いてどこも赤くない {only / max(1, bad):.1%}")
        print(f"         合った印だけが出た通り方が答えである割合 "
              f"{passes.get('正しい・合った印だけ', 0) / max(1, only + passes.get('正しい・合った印だけ', 0)):.1%}")

    reader = {"best": [], "deep": []}
    erased = {"best": [], "deep": [], "guess": []}
    times = {"best": [], "deep": [], "guess": []}
    guess, novice, waste, novice_waste = [], [], [], []
    for b, _ in boards:
        for _ in range(RUNS):
            for how in reader:
                s, er = play_testing(b, rng, how)
                reader[how].append(s)
                erased[how] += er
                times[how].append(len(er))
            r = play_guessing(b, rng, True)
            assert r is not None
            guess.append(r[0])
            waste.append(sum(r[1]))
            erased["guess"] += r[1]
            times["guess"].append(len(r[1]))
            r = play_guessing(b, rng, False)
            novice.append(r and r[0])
            novice_waste.append(r and sum(r[1]))
    loops = [n for n in length for _ in range(RUNS)]
    print(f"    仮定が要る回数（いちばん短い仮定で進めたとき） {spread(times['best'])}")
    print("[2] 歩数（仮定の中で決めた辺も1歩）")
    print(f"    最短の仮定を見つける人 {spread(reader['best'])}")
    print(f"    手当たり次第に追い切る人 {spread(reader['deep'])}")
    print(f"    基本の読みで進み、止まると当て推量する人 {spread(guess)}")
    ok = [s for s in novice if s is not None]
    print(f"    形だけの読みで当て推量する人 解けた {len(ok)}/{len(novice)}（{STEP_CAP}歩で打ち切り） {spread(ok)}")
    for sec, hand in ((0.5, 0.3), (1.0, 0.3), (0.3, 0.3)):
        base = [sec * s + hand * n for s, n in zip(reader["best"], loops)]
        rows = (("手当たり次第に追い切る人（頭の中）", reader["deep"], [0] * len(loops)),
                ("当て推量する人", guess, waste),
                ("形だけの読みで当て推量する人", novice, novice_waste))
        print(f"    時間の比（読み1歩 {sec}秒・糸1本の操作 {hand}秒と仮定）÷ 最短の仮定を見つける人")
        for label, steps, extra in rows:
            rate = [float("inf") if s is None else (sec * s + hand * (n + 2 * x)) / t
                    for s, x, n, t in zip(steps, extra, loops, base)]
            points = {z: [speed_points(r, z) for r in rate] for z in (2, 3)}
            print(f"      {label}: {spread(rate)}  " + "  ".join(
                f"0点が{z}倍なら 中央 {statistics.median(p):.0f}点・80点以上 {sum(x >= 80 for x in p) / len(p):.0%}"
                for z, p in points.items()))
    print("    仮定が要る回数ごとの、当て推量する人 ÷ 最短の仮定を見つける人（読み1歩 0.5秒・糸1本 0.3秒と仮定）")
    for lo, hi in ((1, 2), (3, 5), (6, 99)):
        at = [k for k, n in enumerate(times["best"]) if lo <= n <= hi]
        if at:
            rate = [(0.5 * guess[k] + 0.3 * (loops[k] + 2 * waste[k])) / (0.5 * reader["best"][k] + 0.3 * loops[k])
                    for k in at]
            print(f"      {lo}〜{hi if hi < 99 else ''}回（{len(at) // RUNS}盤）: {spread(rate)}  0点が3倍なら80点以上 "
                  f"{sum(speed_points(x, 3) >= 80 for x in rate) / len(rate):.0%}  "
                  f"一度も消さずに解けた {sum(times['guess'][k] == 0 for k in at) / len(at):.0%}")
    print("[3] 盤の上で確かめた場合に消す回数 と 1回に消す糸の数")
    for key, label in (("best", "最短の仮定を見つける人"), ("deep", "手当たり次第に追い切る人"), ("guess", "当て推量する人")):
        if not erased[key]:
            print(f"    {label}: 消さない")
            continue
        line = f"    {label}: 回数 {spread(times[key])}  1回に消す糸 {spread(erased[key])}"
        if key != "guess" and erased["guess"]:
            line += (f"  当て推量する人と見分ける正解率の最良 回数 {best_split(times[key], times['guess']):.2f}"
                     f"・本数 {best_split(erased[key], erased['guess']):.2f}")
        print(line)
    runs = [play_gut(b, rng) for b, _ in boards for _ in range(RUNS)]
    rel = [r / n for r, n in zip(runs, loops) if r]
    print(f"[4] 読まずに糸の先を延ばし、赤だけで戻る: 延べ {GUT_CAP}本以内で解けた {len(rel)}/{len(runs)}"
          + (f"  延べ本数 ÷ 輪の長さ {spread(rel)}" if rel else ""))
    if rel:
        base = [0.5 * s + 0.3 * n for s, n in zip(reader["best"], loops)]
        rate = [0.3 * r / t for r, t in zip(runs, base) if r]
        print(f"    時間の比（1本 0.3秒・考える時間なし、読む人は1歩 0.5秒と仮定。解けた回だけ）÷ 最短の仮定を見つける人 {spread(rate)}")
    again = [0.3 * n / (0.5 * s + 0.3 * n) for s, n in zip(reader["best"], loops)]
    print(f"[5] 覚えた答えをなぞる時間 ÷ 最短の仮定を見つける人の1回目（同じ仮定の秒数） {spread(again)}")
    print(f"  所要 {time.time() - t0:.0f}秒", flush=True)


def check():
    """5×5 の輪を全部数え上げ、読みで解けた盤の答えが1つであることを確かめる"""
    w = h = 5
    bare = Board(w, h, {})
    loops = []

    def walk(start, i, on, seen):
        for d in range(4):
            e = bare.edge[i][d]
            if e < 0 or on >> e & 1:
                continue
            j = bare.step(i, d)
            if j == start:
                if e > first[0]:
                    loops.append(on | 1 << e)
            elif j > start and j not in seen:
                walk(start, j, on | 1 << e, seen | {j})

    for start in range(w * h):
        for d in (1, 2):
            if bare.edge[start][d] >= 0:
                first = [bare.edge[start][d]]
                j = bare.step(start, d)
                walk(start, j, 1 << first[0], {start, j})
    loops = sorted(set(loops))
    assert len(loops) == 9349, len(loops)
    rng, n = random.Random("pearl-loop-scoring-check"), 0
    while n < 40:
        made = make_board(w, h, 0.55, bool(n % 2), rng)
        if made:
            b, answer = made
            assert [on for on in loops if won(b, on)] == [answer]
            n += 1
    print(f"[0] 5×5 の輪 {len(loops)}通りの全数え上げと、作った {n}盤の答えが一致（どれも答えは1つ）", flush=True)


if __name__ == "__main__":
    names = sys.argv[1:] or ["check", *CONDITIONS]
    for name in names:
        check() if name == "check" else report(name)
