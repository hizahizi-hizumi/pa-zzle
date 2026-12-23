"""スリザーリンク（loop-puzzle）採点の前提の調査。

称えたい解き方を選ぶための、試し引きの安さ・消した線の意味・×の付け方・答えのなぞり直しを測る。
採点項目・計測方法・配点は決めない。標準ライブラリだけで動く。seed は固定。
盤は認識合わせの見本に近い作り方の試作で、レベルの設計でも完成仕様でもない。

    python3 docs/パズル/導入調査/スリザーリンク/調査コード/loop_puzzle_scoring.py [5x6|7x8|8x10]

引数なしなら3条件を続けて測る。

基本の読み（1巡回 = 今の盤から同時に決まる辺を全部決める）
  数字が満ちたら残りは×／残りの辺が足りない数ちょうどなら線／点に2本来たら残りは×／
  1本来て残り1つなら線／0本で残り1つなら×／輪を早く閉じる辺は×
基本の読みで止まったら、1か所を仮に決めて基本の読みを進め、行き詰まれば逆に決める（1段の仮定）。
隣り合う3などの定石は入れていないので、止まる回数は人より多めに出る。
"""

from __future__ import annotations

import random
import statistics
import sys
import time

LINE, CROSS, OPEN = 1, -1, 0
CONDITIONS = (
    # 名前, 横, 縦, 内側の割合, 残す数字の下限の割合, 仮定なしで解けること, 盤の数
    ("5x6", 5, 6, 0.55, 0.60, True, 40),
    ("7x8", 7, 8, 0.55, 0.45, False, 24),
    ("8x10", 8, 10, 0.55, 0.42, False, 20),
)
GUT_CAP = 10_000
GUT_RUNS = 3


class Grid:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.ends, ident = [], {}
        for r in range(h + 1):
            for c in range(w):
                ident["h", r, c] = len(self.ends)
                self.ends.append(((r, c), (r, c + 1)))
        for r in range(h):
            for c in range(w + 1):
                ident["v", r, c] = len(self.ends)
                self.ends.append(((r, c), (r + 1, c)))
        self.n = len(self.ends)
        self.cell = {
            (r, c): (ident["h", r, c], ident["h", r + 1, c], ident["v", r, c], ident["v", r, c + 1])
            for r in range(h) for c in range(w)
        }
        self.point, self.cells_of = {}, [[] for _ in self.ends]
        for e, (a, b) in enumerate(self.ends):
            self.point.setdefault(a, []).append(e)
            self.point.setdefault(b, []).append(e)
        for k, es in self.cell.items():
            for e in es:
                self.cells_of[e].append(k)


# ---- 解法 ---------------------------------------------------------------

def paths(g, st):
    parent, closed = {}, 0

    def find(x):
        while parent.setdefault(x, x) != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for e in range(g.n):
        if st[e] == LINE:
            a, b = find(g.ends[e][0]), find(g.ends[e][1])
            if a == b:
                closed += 1
            else:
                parent[a] = b
    return parent, find, closed


def fits(g, clues, st, extra=None):
    return all(sum(st[e] == LINE or e == extra for e in g.cell[k]) == n for k, n in clues.items())


def is_solved(g, clues, st):
    if not any(v == LINE for v in st) or not fits(g, clues, st):
        return False
    if any(sum(st[e] == LINE for e in es) not in (0, 2) for es in g.point.values()):
        return False
    parent, find, _ = paths(g, st)
    return len({find(p) for p in list(parent)}) == 1


def one_round(g, clues, st):
    """基本の読み1巡回。(決まる辺 {辺: 値}, 矛盾の種類 or None)。
    red: その線を引けば赤になる形でぶつかる / stuck: 数字か点が行き詰まる / ring: 輪が早く閉じている"""
    found, conflict = {}, None

    def put(e, v):
        nonlocal conflict
        if found.setdefault(e, v) != v:
            conflict = conflict or ("red" if turns_red(g, clues, st, e) else "stuck")

    for k, n in clues.items():
        es = g.cell[k]
        on = sum(st[e] == LINE for e in es)
        op = [e for e in es if st[e] == OPEN]
        if on > n:
            return found, "red"
        if on + len(op) < n:
            return found, "stuck"
        if op and on == n:
            for e in op:
                put(e, CROSS)
        elif op and on + len(op) == n:
            for e in op:
                put(e, LINE)
    for es in g.point.values():
        on = sum(st[e] == LINE for e in es)
        op = [e for e in es if st[e] == OPEN]
        if on > 2:
            return found, "red"
        if on == 1 and not op:
            return found, "stuck"
        if on == 2:
            for e in op:
                put(e, CROSS)
        elif len(op) == 1:
            put(op[0], LINE if on == 1 else CROSS)
    parent, find, closed = paths(g, st)
    if closed:
        if is_solved(g, clues, st):
            return {e: CROSS for e in range(g.n) if st[e] == OPEN}, None
        return found, "ring"
    comps = len({find(p) for p in list(parent)})
    for e in range(g.n):
        if st[e] == OPEN:
            a, b = g.ends[e]
            if a in parent and b in parent and find(a) == find(b):
                if not (comps == 1 and fits(g, clues, st, e)):
                    put(e, CROSS)
    return found, conflict


def read_on(g, clues, st):
    """基本の読みを止まるまで進める。(盤, 矛盾 or None, 巡回数, 進めた歩数)"""
    st, rounds, steps = st[:], 0, 0
    while True:
        found, bad = one_round(g, clues, st)
        if bad:
            return st, bad, rounds, steps
        if not found:
            return st, None, rounds, steps
        rounds += 1
        steps += len(found)
        for e, v in found.items():
            st[e] = v


def assume(g, clues, st, e, v):
    s = st[:]
    s[e] = v
    return read_on(g, clues, s)


def solve_reading(g, clues):
    """1段の仮定までで解けるか。解けたら (盤, 仮定の回数)、止まったら None"""
    st, bad, _, _ = read_on(g, clues, [OPEN] * g.n)
    count = 0
    while OPEN in st:
        for e in range(g.n):
            if st[e] == OPEN:
                v = next((v for v in (LINE, CROSS) if assume(g, clues, st, e, v)[1]), None)
                if v is not None:
                    st[e] = -v
                    break
        else:
            return None
        count += 1
        st, bad, _, _ = read_on(g, clues, st)
        assert bad is None
    return st, count


def count_answers(g, clues, st, limit, budget):
    st, bad, _, _ = read_on(g, clues, st)
    if bad:
        return 0
    if OPEN not in st:
        return int(is_solved(g, clues, st))
    budget[0] -= 1
    if budget[0] < 0:
        return limit
    e = pick_guess(g, clues, st, None)
    total = 0
    for v in (LINE, CROSS):
        s = st[:]
        s[e] = v
        total += count_answers(g, clues, s, limit - total, budget)
        if total >= limit:
            break
    return total


# ---- 盤の作成 -------------------------------------------------------------

def make_inside(g, rng, density):
    inside = {(rng.randrange(g.h), rng.randrange(g.w))}
    fail = 0
    while len(inside) < int(g.w * g.h * density) and fail < 4000:
        r, c = rng.randrange(g.h), rng.randrange(g.w)
        ring = [(r-1, c-1), (r-1, c), (r-1, c+1), (r, c+1), (r+1, c+1), (r+1, c), (r+1, c-1), (r, c-1)]
        v = [p in inside for p in ring]
        near = sum(v[i] for i in (1, 3, 5, 7))
        turns = sum(v[i] != v[(i + 1) % 8] for i in range(8))
        if (r, c) in inside or not near or turns != 2 or (near >= 2 and rng.random() < 0.75):
            fail += 1
            continue
        inside.add((r, c))
    return inside


def make_board(w, h, density, keep, basic_only, rng):
    g = Grid(w, h)
    inside = make_inside(g, rng, density)
    answer = [LINE if sum(k in inside for k in g.cells_of[e]) == 1 else CROSS for e in range(g.n)]
    clues = {k: sum(answer[e] == LINE for e in es) for k, es in g.cell.items()}
    blank = [OPEN] * g.n

    def ok(cl):
        if basic_only:
            return OPEN not in read_on(g, cl, blank)[0]
        return count_answers(g, cl, blank, 2, [40]) == 1

    if not ok(clues):
        return None
    order = list(clues)
    rng.shuffle(order)
    for k in order:
        if len(clues) <= keep * w * h:
            break
        fewer = {x: n for x, n in clues.items() if x != k}
        if ok(fewer):
            clues = fewer
    solved = solve_reading(g, clues)
    if solved is None or (not basic_only and solved[1] == 0):
        return None
    assert solved[0] == answer
    return g, clues, answer


# ---- 測るもの --------------------------------------------------------------

def turns_red(g, clues, st, e):
    return any(k in clues and sum(st[x] == LINE for x in g.cell[k]) >= clues[k] for k in g.cells_of[e]) or any(
        sum(st[x] == LINE for x in g.point[p]) >= 2 for p in g.ends[e])


def pick_guess(g, clues, st, rng):
    """引きかけの線の先と数字の近くを優先して、仮に引く辺を選ぶ"""
    def weight(e):
        tips = sum(sum(st[x] == LINE for x in g.point[p]) == 1 for p in g.ends[e])
        return 3 * tips + sum(k in clues for k in g.cells_of[e])
    op = [e for e in range(g.n) if st[e] == OPEN]
    best = max(map(weight, op))
    top = [e for e in op if weight(e) == best]
    return rng.choice(top) if rng else top[0]


def trace_states(g, clues):
    """読みで解く途中の局面。(進む局面の列, 止まった局面の列)。仮定は最も浅いものを使う"""
    st, moving, stalled = [OPEN] * g.n, [], []
    while OPEN in st:
        found, bad = one_round(g, clues, st)
        assert bad is None
        if found:
            moving.append(st[:])
            for e, v in found.items():
                st[e] = v
            continue
        stalled.append(st[:])
        options = []
        for e in range(g.n):
            if st[e] == OPEN:
                for v in (LINE, CROSS):
                    _, b, rounds, steps = assume(g, clues, st, e, v)
                    if b:
                        options.append((rounds, steps, e, v))
        _, _, e, v = min(options)
        st[e] = -v
    return moving, stalled


def classify_wrong_lines(g, clues, answer, st):
    out = {"red_now": 0, "known": 0, "r0": 0, "r1": 0, "r2": 0, "r3+": 0, "silent": 0,
           "kind": {"red": 0, "stuck": 0, "ring": 0}, "lines": [], "hit": [0, 0]}
    known, _ = one_round(g, clues, st)
    for e in range(g.n):
        if st[e] != OPEN:
            continue
        if turns_red(g, clues, st, e):
            assert answer[e] == CROSS
            out["red_now"] += 1
            continue
        if known.get(e) == CROSS:
            out["known"] += 1
        out["hit"][0] += answer[e] == LINE
        out["hit"][1] += 1
        if answer[e] == LINE:
            continue
        s = st[:]
        s[e] = LINE
        end, bad, rounds, _ = read_on(g, clues, s)
        if bad is None:
            out["silent"] += 1
            continue
        out["r3+" if rounds >= 3 else f"r{rounds}"] += 1
        out["kind"][bad] += 1
        base = st[:]
        for _ in range(rounds):
            f, _b = one_round(g, clues, base)
            for x, v in f.items():
                base[x] = v
        out["lines"].append(1 + sum(end[x] == LINE and base[x] != LINE and x != e for x in range(g.n)))
    return out


def play_testing(g, clues, rng, how):
    """止まるたびに、候補を1か所ずつ仮定して行き詰まるものを探し、決まった辺だけを確定する。
    how: best = 最も短い歩数で行き詰まる仮定を一目で見つける（読む人の歩数の下限）
         deep = 線の先から手当たり次第に、行き詰まるか止まるまで追い切る（下手な読み方）
    人の読みはこの2つの間にあると見る（推測）。
    頭の中でも盤の上でも歩数は同じ。盤の上でするなら、試すたびに引いた線を全部消す。
    戻り値: 歩数, 盤の上でした場合に1回ごとに消す線の数の列"""
    st, _, _, steps = read_on(g, clues, [OPEN] * g.n)
    erased = []

    def attempt(e, v):
        nonlocal steps
        end, bad, _, n = assume(g, clues, st, e, v)
        steps += 1 + n
        lines = sum(end[x] == LINE and st[x] != LINE for x in range(g.n))
        if lines:
            erased.append(lines)
        return bad

    while OPEN in st:
        op = [e for e in range(g.n) if st[e] == OPEN]
        rng.shuffle(op)
        tip = {e: any(sum(st[x] == LINE for x in g.point[p]) == 1 for p in g.ends[e]) for e in op}
        op.sort(key=lambda e: not tip[e])
        if how == "best":
            found = []
            for e in op:
                for v in (LINE, CROSS):
                    _, bad, _, n = assume(g, clues, st, e, v)
                    if bad:
                        found.append((n, e, v))
            _, e, v = min(found)
            attempt(e, v)
        else:
            e, v = next((e, v) for e in op for v in (LINE, CROSS) if attempt(e, v))
        st[e] = -v
        st, bad, _, n = read_on(g, clues, st)
        assert bad is None
        steps += n
    return steps, erased


def play_guessing(g, clues, rng):
    """止まったら確かめずに引いて先へ進み、行き詰まったら引いた所まで戻る。
    戻り値: 歩数, 引いた当て推量の数, 消した線の数の列"""
    steps, guesses, erased, stack = 0, 0, [], []
    st, bad, _, n = read_on(g, clues, [OPEN] * g.n)
    steps += n
    while True:
        if bad is None and OPEN not in st:
            return steps, guesses, erased
        if bad is None:
            e = pick_guess(g, clues, st, rng)
            stack.append((st[:], e))
            guesses += 1
            st[e] = LINE
        else:
            before, e = stack.pop()
            erased.append(sum(st[x] == LINE and before[x] != LINE for x in range(g.n)))
            st = before
            st[e] = CROSS
        st, bad, _, n = read_on(g, clues, st)
        steps += 1 + n


def play_gut(g, clues, answer, rng, look):
    """読まずに線の先を延ばし、赤になったら（look なら数字が明らかに足りなくなっても）戻る。
    出だしの点は答えの上から渡す（有利な条件）。戻り値: 引いた線の延べ本数（打ち切りなら None）"""
    start = rng.choice([p for p, es in g.point.items() if any(answer[e] == LINE for e in es)])
    st, drawn = [OPEN] * g.n, 0
    degree = dict.fromkeys(g.point, 0)

    def short(e):
        for p in g.ends[e]:
            for x in g.point[p]:
                for k in g.cells_of[x]:
                    if k in clues:
                        can = sum(st[y] == LINE or all(degree[q] < 2 for q in g.ends[y]) for y in g.cell[k])
                        if can < clues[k]:
                            return True
        return False

    def choices(p):
        cs = [e for e in g.point[p] if st[e] == OPEN and not turns_red(g, clues, st, e)]
        rng.shuffle(cs)
        return cs

    stack = [(start, None, choices(start))]
    while stack:
        p, via, cs = stack[-1]
        if not cs:
            stack.pop()
            if via is not None:
                st[via] = OPEN
                for q in g.ends[via]:
                    degree[q] -= 1
            continue
        e = cs.pop()
        a, b = g.ends[e]
        q = b if a == p else a
        if degree[q] and q != start:
            continue
        st[e] = LINE
        degree[a] += 1
        degree[b] += 1
        drawn += 1
        if q == start and len(stack) > 1:
            if fits(g, clues, st):
                assert is_solved(g, clues, st)
                return drawn
        elif not (look and short(e)):
            if drawn >= GUT_CAP:
                return None
            stack.append((q, e, choices(q)))
            continue
        elif drawn >= GUT_CAP:
            return None
        st[e] = OPEN
        degree[a] -= 1
        degree[b] -= 1
    return None


def cross_facts(g, clues, answer):
    """×を付けるときに線を通り過ぎると、盤の知らせがどれだけ一瞬変わるか"""
    st, all_x, needed, red, dim = [OPEN] * g.n, 0, 0, 0, 0
    moving, stalled = trace_states(g, clues)
    states = sorted(moving + stalled, key=lambda s: s.count(OPEN), reverse=True) + [answer]
    for now, after in zip(states, states[1:]):
        for e in range(g.n):
            if now[e] == OPEN and after[e] == CROSS:
                all_x += 1
                if turns_red(g, clues, now, e):
                    red += 1
                else:
                    needed += 1
                    dim += any(k in clues and sum(now[x] == LINE for x in g.cell[k]) == clues[k] - 1
                               for k in g.cells_of[e])
    return all_x, needed, red, dim


# ---- まとめ ---------------------------------------------------------------

def q(values, p):
    v = sorted(values)
    return v[min(len(v) - 1, int(p * len(v)))]


def spread(values):
    return f"中央 {statistics.median(values):.4g} / p90 {q(values, 0.9):.4g} / 最大 {max(values):.4g}"


def best_split(a, b):
    """1つの境目で a と b を分けるときの正解率（両者を同じ重み）の最良値"""
    best = 0.5
    for t in sorted(set(a + b)):
        rate = (sum(x <= t for x in a) / len(a) + sum(x > t for x in b) / len(b)) / 2
        best = max(best, rate, 1 - rate)
    return best


def report(name, w, h, density, keep, basic_only, count):
    rng = random.Random(f"loop-puzzle-scoring-{name}")
    t0, boards, tried = time.time(), [], 0
    while len(boards) < count:
        tried += 1
        b = make_board(w, h, density, keep, basic_only, rng)
        if b:
            boards.append(b)
    length = [a.count(LINE) for _, _, a in boards]
    print(f"\n== {name} == 盤 {count}（試した {tried}） 作成 {time.time() - t0:.0f}秒")
    print(f"辺 {boards[0][0].n}  輪の長さ {spread(length)}  "
          f"数字の割合 中央 {statistics.median(len(c) / (w * h) for _, c, _ in boards):.2f}")

    total = {k: {} for k in ("進む", "止まる")}
    kinds = {k: {"red": 0, "stuck": 0, "ring": 0} for k in total}
    lines, hits = {k: [] for k in total}, {k: [0, 0] for k in total}
    stalls = []
    for g, clues, answer in boards:
        moving, stalled = trace_states(g, clues)
        stalls.append(len(stalled))
        for label, states in (("進む", moving), ("止まる", stalled)):
            for st in states:
                o = classify_wrong_lines(g, clues, answer, st)
                for k in ("red_now", "known", "r0", "r1", "r2", "r3+", "silent"):
                    total[label][k] = total[label].get(k, 0) + o[k]
                for k, v in o["kind"].items():
                    kinds[label][k] += v
                lines[label] += o["lines"]
                hits[label][0] += o["hit"][0]
                hits[label][1] += o["hit"][1]
    print(f"[1] 止まる局面の数（最も浅い仮定で進めたとき） {spread(stalls)}")
    for label in total:
        t = total[label]
        n = sum(t.get(k, 0) for k in ("r0", "r1", "r2", "r3+", "silent"))
        if not n:
            continue
        print(f"  {label}局面: 引くとすぐ赤 {t['red_now']} 本（全部、知らせから×と分かる辺）、それ以外の間違い {n} 本")
        print("    行き詰まりまでの巡回: " + "  ".join(
            f"{k} {t[k] / n:.1%}" for k in ("r0", "r1", "r2", "r3+", "silent")))
        ks = kinds[label]
        found = max(1, sum(ks.values()))
        print("    行き詰まりの形: " + "  ".join(f"{k} {v / found:.1%}" for k, v in ks.items()))
        if lines[label]:
            print(f"    行き詰まるまでに引く線 {spread(lines[label])}")
        print(f"    赤にならない辺へ当てずっぽうに引いて答えに当たる割合 {hits[label][0] / hits[label][1]:.2f}")

    hows = {"best": "最短の仮定を見つける", "deep": "手当たり次第に追い切る"}
    steps_of, erased_of, times_of = ({h: [] for h in hows} for _ in range(3))
    guess_steps, guess_erased, guess_n, guess_made, waste = [], [], [], [], []
    for g, clues, _ in boards:
        for _ in range(GUT_RUNS):
            for how in hows:
                s, er = play_testing(g, clues, rng, how)
                steps_of[how].append(s)
                erased_of[how] += er
                times_of[how].append(len(er))
            s, made, er = play_guessing(g, clues, rng)
            guess_steps.append(s)
            guess_erased += er
            guess_n.append(len(er))
            guess_made.append(made)
            waste.append(sum(er))
    print("[2] 読みの歩数（仮定の中で決めた辺も1歩と数える）")
    for how, label in hows.items():
        ratio = [a / b for a, b in zip(guess_steps, steps_of[how])]
        print(f"    {label}: {spread(steps_of[how])}  「引いて進む」÷これ p10 {q(ratio, 0.1):.2f} / {spread(ratio)}"
              f"  引いて進むほうが少ない割合 {sum(r < 1 for r in ratio) / len(ratio):.2f}")
    print(f"    確かめずに引いて進む: {spread(guess_steps)}")
    loops = [n for n in length for _ in range(GUT_RUNS)]
    print(f"      余分に引いて消す線 ÷ 輪の長さ {spread([w / n for w, n in zip(waste, loops)])}")
    for sec in (0.5, 1.0):
        for how, label in hows.items():
            rate = [(sec * a + 0.3 * (n + 2 * w)) / (sec * b + 0.3 * n)
                    for a, b, w, n in zip(guess_steps, steps_of[how], waste, loops)]
            print(f"      時間の比（読み1歩 {sec}秒・線1本の操作 0.3秒と仮定）÷ {label}人（頭の中） p10 {q(rate, 0.1):.2f} / {spread(rate)}")
    print(f"      当て推量 {spread(guess_made)}  消した回数 {spread(guess_n)}")
    if guess_erased:
        print("[3] 消す回数と、1回に消す線の数")
        for how, label in hows.items():
            print(f"    {label}人が盤の上でした場合: 回数 {spread(times_of[how])}  1回に消す線 {spread(erased_of[how])}"
                  f"  引いて進む人と1回の線の数で見分ける正解率の最良 {best_split(erased_of[how], guess_erased):.2f}")
        print(f"    確かめずに引いて進む人: 回数 {spread(guess_n)}  1回に消す線 {spread(guess_erased)}")

    for look in (False, True):
        runs = [play_gut(g, clues, answer, rng, look) for g, clues, answer in boards for _ in range(GUT_RUNS)]
        rel = [r / a for r, a in zip(runs, [x for x in length for _ in range(GUT_RUNS)]) if r]
        name2 = "赤と、数字が足りなくなる所で戻る" if look else "赤だけで戻る"
        print(f"[2b] 読まずに延ばす（{name2}）: 延べ {GUT_CAP} 本以内で解けた {len(rel)}/{len(runs)}"
              + (f"  解けた回の延べ本数 ÷ 輪の長さ {spread(rel)}" if rel else ""))

    facts = [cross_facts(*b) for b in boards]
    print(f"[4] 答えに要らない辺 ÷ 輪の長さ 中央 {statistics.median(f[0] / n for f, n in zip(facts, length)):.2f}"
          f"  知らせから分からない×（覚え書きが要るもの） {spread([f[1] for f in facts])}"
          f"（÷ 輪の長さ 中央 {statistics.median(f[1] / n for f, n in zip(facts, length)):.2f}）")
    print(f"    線を通り過ぎた瞬間に赤が出る× {sum(f[2] for f in facts) / sum(f[0] for f in facts):.1%}"
          f"  赤は出ず、数字が一瞬ちょうどになる× {sum(f[3] for f in facts) / sum(f[0] for f in facts):.1%}")

    print("[5] 覚えた答えをなぞる時間の、1回目（最短の仮定を見つける人）に対する割合。1辺の操作 0.3秒と読み1歩の秒数は仮定")
    for sec in (0.2, 0.5, 1.0):
        first = [sec * s + 0.3 * n for s, n in zip(steps_of["best"][::GUT_RUNS], length)]
        again = [0.3 * n for n in length]
        print(f"    読み1歩 {sec}秒なら 1回目 中央 {statistics.median(first):.0f}秒・なぞり {statistics.median(again):.0f}秒"
              f"・割合 {spread([a / b for a, b in zip(again, first)])}")
    print(f"  所要 {time.time() - t0:.0f}秒", flush=True)


if __name__ == "__main__":
    for condition in CONDITIONS:
        if len(sys.argv) < 2 or condition[0] in sys.argv[1:]:
            report(*condition)
