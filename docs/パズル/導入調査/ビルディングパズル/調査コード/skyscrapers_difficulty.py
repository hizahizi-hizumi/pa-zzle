"""ビルディングパズルの難易度の計測: 問題の作り方・読むモデル・特徴。標準ライブラリだけ。

言葉（難易度の資料 §2.2 と同じ）:
  基本      … 端の読み（数字 k なら高さ h は手前から k-1-(n-h) マスより奥）+ 候補が1つのマス + その高さが入るマスが1つ
  1本の読み … 行か列1本に、外の数字と今の候補に合う並びを全部思い浮かべ、どれにも出ない高さを消す。
              重さ = 思い浮かべる並びの数。外の数字の無い1本（2マスに2つの高さ、など）も同じに数える
  突き合わせ… 「ここがこの高さだと」と1つ仮に決め、基本を盤面全体に同時に r 回当てる（r 手先）と、
              並びの入らない行か列ができる → その高さを消す。
              r = 0（行と列の残りから除くだけ）で行き詰まる候補は、1本の読みで先に消えている

盤面の番号: 行・列は 0..n-1 が行（左から）、n..2n-1 が列（上から）。
外の数字は clues[2*li]（手前側）と clues[2*li+1]（奥側）。0 は数字なし。

    python3 skyscrapers_difficulty.py full --sizes 4 5 6 7 --count 100   外の数字を全部出した無作為の街は、どの読みで解けるか
    python3 skyscrapers_difficulty.py climb                              解ける街を探す手間
    python3 skyscrapers_difficulty.py survey --light 6 12 24 --rounds 0 1   減らし方ごとの問題の姿
    python3 skyscrapers_difficulty.py expected --out <パス>              移植の期待値
案の比べは skyscrapers_difficulty_plans.py。
"""

import argparse
import itertools
import json
import random
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache


def visible(seq):
    top = count = 0
    for h in seq:
        if h > top:
            top, count = h, count + 1
    return count


class Geometry:
    def __init__(self, n):
        self.n = n
        self.full = (1 << n) - 1
        self.lines = [[r * n + c for c in range(n)] for r in range(n)]
        self.lines += [[r * n + c for r in range(n)] for c in range(n)]
        self.of = [(i // n, n + i % n) for i in range(n * n)]
        self.pos = [(i % n, i // n) for i in range(n * n)]
        perms = list(itertools.permutations(range(n)))
        at = [[0] * n for _ in range(n)]  # at[p][h]: p 番目が高さ h+1 の並びの集まり
        front = [0] * (n + 1)
        back = [0] * (n + 1)
        for i, p in enumerate(perms):
            bit = 1 << i
            for k, h in enumerate(p):
                at[k][h] |= bit
            front[visible([h + 1 for h in p])] |= bit
            back[visible([h + 1 for h in p[::-1]])] |= bit
        self.every = (1 << len(perms)) - 1
        front[0] = back[0] = self.every
        self.at, self.front, self.back = at, front, back
        self.allow = []
        for p in range(n):
            table = [0] * (1 << n)
            for m in range(1, 1 << n):
                low = m & -m
                table[m] = table[m ^ low] | at[p][low.bit_length() - 1]
            self.allow.append(table)

    @lru_cache(maxsize=None)
    def fits(self, a, b):
        return self.front[a] & self.back[b]


@lru_cache(maxsize=None)
def geometry(n):
    return Geometry(n)


def random_latin(n, rng):
    """上の行から、列と重ならない並べ方を後戻りつきの乱択で足す（一様な乱択ではない）。"""
    used = [0] * n
    out = []
    for _ in range(n):
        row = []

        def go(c, taken):
            if c == n:
                return True
            hs = [h for h in range(n) if not (taken | used[c]) >> h & 1]
            rng.shuffle(hs)
            for h in hs:
                row.append(h)
                if go(c + 1, taken | 1 << h):
                    return True
                row.pop()
            return False

        assert go(0, 0)
        for c, h in enumerate(row):
            used[c] |= 1 << h
        out += [h + 1 for h in row]
    return out


def clues_of(g, sq):
    out = []
    for line in g.lines:
        seq = [sq[i] for i in line]
        out += [visible(seq), visible(seq[::-1])]
    return out


class Dead(Exception):
    pass


def start(g, clues):
    """端の読み。"""
    n = g.n
    cand = [g.full] * (n * n)
    for li, line in enumerate(g.lines):
        for cells, k in ((line, clues[2 * li]), (line[::-1], clues[2 * li + 1])):
            if k:
                for p, i in enumerate(cells):
                    cand[i] &= (1 << min(n, n - k + 1 + p)) - 1
                if k == 1:
                    cand[cells[0]] &= 1 << (n - 1)
    return cand


def singles(g, cand):
    """重複の読みを使い切る。"""
    moved = True
    lines = g.lines
    while moved:
        moved = False
        for line in lines:
            done = twice = seen = 0
            for i in line:
                m = cand[i]
                if m & (m - 1) == 0:
                    if not m or done & m:
                        raise Dead
                    done |= m
                twice |= seen & m
                seen |= m
            if seen != g.full:
                raise Dead
            once = seen & ~twice & ~done
            for i in line:
                m = cand[i]
                if m & (m - 1) == 0:
                    continue
                k = m & ~done
                if k & once:
                    k &= once
                    if k & (k - 1):
                        raise Dead
                if k != m:
                    if not k:
                        raise Dead
                    cand[i] = k
                    moved = True


def arrangements(g, cand, line, base):
    allow = g.allow
    v = base
    for p, i in enumerate(line):
        v &= allow[p][cand[i]]
    return v


def line_effect(g, cand, line, base):
    """(重さ, [(マス, 残る候補)])。"""
    v = arrangements(g, cand, line, base)
    if not v:
        raise Dead
    out = []
    for p, i in enumerate(line):
        m = cand[i]
        if m & (m - 1) == 0:
            continue
        keep = 0
        at = g.at[p]
        rest = m
        while rest:
            low = rest & -rest
            rest ^= low
            if v & at[low.bit_length() - 1]:
                keep |= low
        if keep != m:
            out.append((i, keep))
    return v.bit_count(), out


def is_open(cand, line):
    return any(cand[i] & (cand[i] - 1) for i in line)


def basic_round(g, cand):
    """基本（重複の読み）を盤面全体に同時に1回当てる。変わらなければ None。"""
    n = g.n
    out = cand[:]
    for line in g.lines:
        done = twice = seen = 0
        for i in line:
            m = cand[i]
            if m & (m - 1) == 0:
                if not m or done & m:
                    raise Dead
                done |= m
            twice |= seen & m
            seen |= m
        if seen != g.full:
            raise Dead
        once = seen & ~twice
        for i in line:
            m = cand[i]
            if m & (m - 1):
                k = m & ~done
                if k & once:
                    k &= once
                out[i] &= k
                if not out[i]:
                    raise Dead
    return out if out != cand else None


def cross_effect(g, cand, bases, rounds):
    """1つ仮に決め、基本を同時に rounds 回当てるまでに行き詰まる候補を、盤面全体で集める。"""
    out = {}
    for i, m in enumerate(cand):
        if m & (m - 1) == 0:
            continue
        rest = m
        gone = 0
        while rest:
            bit = rest & -rest
            rest ^= bit
            c2 = cand[:]
            c2[i] = bit
            for li in g.of[i]:
                for j in g.lines[li]:
                    if j != i:
                        c2[j] &= ~bit
            dead = False
            try:
                for _ in range(rounds):
                    c3 = basic_round(g, c2)
                    if c3 is None:
                        break
                    c2 = c3
                    if any(not arrangements(g, c2, line, bases[li]) for li, line in enumerate(g.lines)):
                        raise Dead
            except Dead:
                dead = True
            if dead:
                gone |= bit
        if gone:
            out[i] = m & ~gone
    return out


NO_LIMIT = 10**9


def bases_of(g, clues):
    return [g.fits(clues[2 * li], clues[2 * li + 1]) for li in range(2 * g.n)]


def views_of(g, clues, way="both"):
    """1本の読みの対象 (行か列, 合う並び, 外の数字があるか)。
    way は数え方の変種（検査 A3）: "both" 両側の数字を一緒に読む / "oneside" 片側ずつ読む / "noset" 数字の無い1本は読まない
    """
    out = []
    for li, line in enumerate(g.lines):
        a, b = clues[2 * li], clues[2 * li + 1]
        if way == "oneside" and a and b:
            out += [(line, g.fits(a, 0), True), (line, g.fits(0, b), True)]
        elif a or b or way != "noset":
            out.append((line, g.fits(a, b), bool(a or b)))
    return out


def solve(g, clues, light=NO_LIMIT, rounds=0, way="both", one=None):
    """読むモデル。止まるたびに、いちばん軽い読みから当てる。

    1本の読みは重さ light まで。効く読みのうち、いちばん軽い重さのものだけを同時に当てる（行・列の順に依らない）。
    one に乱数を渡すと、同時に当てずに1つずつ当てる（検査 A3）。
    それが無ければ、突き合わせを r = 1..rounds の浅い順に当てる。
    返すのは (候補, 記録)。記録は手詰まりごとの辞書:
      kind "line" / "cross" / "stuck"、w 重さ、r 手先、open 未定のマス、found 効く行・列かマスの数、
      looked 未定のマスがあって外の数字のある行・列の数、view 外の数字を使う読みか
    """
    cand = start(g, clues)
    bases = bases_of(g, clues)
    views = views_of(g, clues, way)
    singles(g, cand)
    log = []
    cache = [None] * len(views)
    while True:
        still = sum(m & (m - 1) != 0 for m in cand)
        if not still:
            return cand, log
        reads = []
        looked = 0
        for vi, (line, base, has) in enumerate(views):
            if not is_open(cand, line):
                continue
            looked += has
            key = tuple([cand[i] for i in line])
            if cache[vi] is None or cache[vi][0] != key:
                cache[vi] = (key, line_effect(g, cand, line, base))
            w, eff = cache[vi][1]
            if eff and w <= light:
                reads.append((w, has, eff))
        entry = {"open": still, "looked": looked, "w": 0, "r": 0, "view": True}
        if reads:
            w = min(r[0] for r in reads)
            now = [r for r in reads if r[0] == w]
            if one:
                now = [one.choice(now)]
            for _, _, eff in now:
                for i, keep in eff:
                    cand[i] &= keep
            log.append(entry | {"kind": "line", "w": w, "found": len(reads), "view": any(r[1] for r in now)})
            singles(g, cand)
            continue
        for r in range(1, rounds + 1):
            eff = cross_effect(g, cand, bases, r)
            if eff:
                now = eff
                if one:
                    i = one.choice(sorted(eff))
                    now = {i: eff[i]}
                for i, keep in now.items():
                    cand[i] = keep
                log.append(entry | {"kind": "cross", "r": r, "found": len(eff)})
                singles(g, cand)
                break
        else:
            log.append(entry | {"kind": "stuck", "found": 0})
            return cand, log


def solved(log):
    return not log or log[-1]["kind"] != "stuck"


def memoless(g, clues, light, way="both"):
    """メモを使わない読み。候補は、端の読みと、建ったビルとの重複からだけ毎回作り直す。
    重複の読みか、重さ light までの1本の読みで高さが1つに決まるマスにだけ建てる。
    (解けたか, 建てたマスの数, 使った重さの最大)"""
    first = start(g, clues)
    views = views_of(g, clues, way)
    built = {}
    top = 0
    while len(built) < len(first):
        cand = first[:]
        for i, m in built.items():
            for li in g.of[i]:
                for j in g.lines[li]:
                    if j != i:
                        cand[j] &= ~m
        for i, m in built.items():
            cand[i] = m
        new = {i: m for i, m in enumerate(cand) if i not in built and m & (m - 1) == 0}
        for line in g.lines:
            for h in range(g.n):
                spots = [i for i in line if cand[i] >> h & 1]
                if len(spots) == 1 and spots[0] not in built:
                    new[spots[0]] = 1 << h
        if not new:
            reads = []
            for line, base, _ in views:
                if is_open(cand, line):
                    w, eff = line_effect(g, cand, line, base)
                    hits = [(i, k) for i, k in eff if k & (k - 1) == 0]
                    if hits and w <= light:
                        reads.append((w, hits))
            if not reads:
                return False, len(built), top
            w = min(r[0] for r in reads)
            top = max(top, w)
            new = {i: k for r in reads if r[0] == w for i, k in r[1]}
        built.update(new)
    return True, len(built), top


def carry(g, clues, light, way="both"):
    """重さ light までの1本の読みを全部の行・列で同時に当て、次の1棟が決まるまでに重ねた回数の並び。
    解けなければ None。"""
    cand = start(g, clues)
    views = views_of(g, clues, way)
    singles(g, cand)
    out = []
    run = 0
    done = sum(m & (m - 1) == 0 for m in cand)
    while done < len(cand):
        nxt = cand[:]
        for line, base, _ in views:
            if is_open(cand, line):
                w, eff = line_effect(g, cand, line, base)
                if w <= light:
                    for i, keep in eff:
                        nxt[i] &= keep
        if nxt == cand:
            return None
        cand = nxt
        singles(g, cand)
        run += 1
        k = sum(m & (m - 1) == 0 for m in cand)
        if k > done:
            out.append(run)
            run, done = 0, k
    return out


def count_solutions(g, clues, limit=2, node_limit=20000):
    """答えの数（limit で止める）。打ち切ったら None。"""
    bases = [g.fits(clues[2 * li], clues[2 * li + 1]) for li in range(2 * g.n)]
    nodes = 0

    def go(cand):
        nonlocal nodes
        nodes += 1
        if nodes > node_limit:
            raise TimeoutError
        try:
            moved = True
            while moved:
                moved = False
                singles(g, cand)
                for li, line in enumerate(g.lines):
                    if is_open(cand, line):
                        for i, keep in line_effect(g, cand, line, bases[li])[1]:
                            cand[i] = keep
                            moved = True
                    elif not arrangements(g, cand, line, bases[li]):
                        raise Dead
        except Dead:
            return 0
        opens = [i for i, m in enumerate(cand) if m & (m - 1)]
        if not opens:
            return 1
        i = min(opens, key=lambda k: cand[k].bit_count())
        total = 0
        rest = cand[i]
        while rest and total < limit:
            low = rest & -rest
            rest ^= low
            c2 = cand[:]
            c2[i] = low
            total += go(c2)
        return total

    try:
        return min(limit, go(start(g, clues)))
    except TimeoutError:
        return None


def pct(xs, digits=2):
    """10 / 50 / 90 パーセンタイル（None は除く）。"""
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return "-"
    return "/".join(f"{round(xs[min(len(xs) - 1, int(q * (len(xs) - 1) + 0.5))], digits):g}" for q in (0.1, 0.5, 0.9))


# ---- 問題の作り方

def cycle_switch(n, sq, rng):
    """2つの行（列・高さ）を、輪になる所だけ入れ替えて、別のラテン方陣にする。"""
    kind = rng.randrange(3)
    a, b = rng.sample(range(n), 2)
    out = sq[:]
    if kind == 2:  # 高さ a, b の輪を、行 → 列 とたどって入れ替える
        a, b = a + 1, b + 1
        i = sq.index(a, rng.randrange(n) * n)
        begin = i
        while True:
            out[i] = b
            r = i // n
            i = next(r * n + c for c in range(n) if sq[r * n + c] == b)
            out[i] = a
            c = i % n
            i = next(r * n + c for r in range(n) if sq[r * n + c] == a)
            if i == begin:
                return out
    at = (lambda x, k: x * n + k) if kind == 0 else (lambda x, k: k * n + x)
    k = begin = rng.randrange(n)
    while True:
        out[at(a, k)], out[at(b, k)] = sq[at(b, k)], sq[at(a, k)]
        want = sq[at(b, k)]
        k = next(j for j in range(n) if sq[at(a, j)] == want)
        if k == begin:
            return out


def open_cells(g, clues, light):
    cand, log = solve(g, clues, light)
    return 0 if solved(log) else sum(m & (m - 1) != 0 for m in cand)


def climb(g, rng, max_steps, light=NO_LIMIT):
    """外の数字を全部出せば解ける街を、輪の入れ替えで探す。(街, 歩数)。届かなければ (None, 歩数)。"""
    sq = random_latin(g.n, rng)
    score = open_cells(g, clues_of(g, sq), light)
    steps = 0
    while score and steps < max_steps:
        steps += 1
        nxt = cycle_switch(g.n, sq, rng)
        k = open_cells(g, clues_of(g, nxt), light)
        if k <= score:
            sq, score = nxt, k
    return (sq if not score else None), steps


def reduce_clues(g, clues, rng, light, rounds, floor=0):
    """乱順に外の数字を1つずつ消す。重さ light までの1本の読みと rounds 手先までの突き合わせで
    解ける間だけ消し、floor 個で止める。"""
    clues = clues[:]
    order = list(range(len(clues)))
    rng.shuffle(order)
    left = len(order)
    for i in order:
        if left <= floor:
            break
        kept, clues[i] = clues[i], 0
        if solved(solve(g, clues, light, rounds)[1]):
            left -= 1
        else:
            clues[i] = kept
    return clues


# ---- 計測1: 外の数字を全部出した無作為の盤面は、どの読みで解けるか

def full_job(job):
    n, seed, count = job
    g = geometry(n)
    out = Counter()
    t = time.time()
    for q in range(count):
        rng = random.Random(f"full-{n}-{seed}-{q}")
        clues = clues_of(g, random_latin(n, rng))
        _, log = solve(g, clues, NO_LIMIT, 4)
        if solved(log):
            r = max([e["r"] for e in log], default=0)
            out["基本だけ" if not log else "1本の読みまで" if not r else f"突き合わせ {r}手先まで"] += 1
        else:
            k = count_solutions(g, clues)
            out["答えが2つ以上" if k == 2 else "答え1つ・読めない" if k == 1 else "打ち切り"] += 1
    return n, count, out, time.time() - t


def cmd_full(args):
    with ProcessPoolExecutor(4) as pool:
        jobs = [(n, s, args.count) for n in args.sizes for s in range(4)]
        total = {}
        for n, c, out, sec in pool.map(full_job, jobs):
            e = total.setdefault(n, [0, Counter(), 0])
            e[0] += c
            e[1] += out
            e[2] += sec
    for n, (c, out, sec) in total.items():
        print(n, c, dict(sorted(out.items(), key=str)), f"1盤 {1000 * sec / c:.1f}ms")


# ---- 計測2: 解ける街を探す手間

def climb_job(job):
    n, seed, count, steps = job
    g = geometry(n)
    ok, used, t = 0, [], time.process_time()
    for q in range(count):
        sq, k = climb(g, random.Random(f"climb-{n}-{seed}-{q}"), steps)
        ok += sq is not None
        used.append(k)
    return n, count, ok, used, time.process_time() - t


def cmd_climb(args):
    total = {}
    with ProcessPoolExecutor(4) as pool:
        for n, c, ok, used, sec in pool.map(
            climb_job, [(n, s, args.count, args.steps) for n in args.sizes for s in range(4)]
        ):
            e = total.setdefault(n, [0, 0, [], 0])
            e[0] += c
            e[1] += ok
            e[2] += used
            e[3] += sec
    for n, (c, ok, used, sec) in total.items():
        print(f"{n}x{n}: {ok}/{c} 届いた、歩数 {pct(used, 0)}、解ける街1つあたり CPU {sec / max(1, ok):.2f}秒")


# ---- 特徴

ROUNDS = 1  # 突き合わせで、仮に決めたあと基本を何回まで重ねるか。これより先は「試しに建てる」とみなして出さない


CAP = 24  # 1本の読みの重さの上限


def features(g, clues, light=CAP, way="both", one=None):
    """light は、突き合わせが要る問題で1本の読みに許す重さの上限。
    line_weight 重さの上限なしの1本の読みだけで解くときの、いちばん重い読みの重さ（いちばん軽くなる解き方での値）。
      解けなければ None（突き合わせが要る）。
    carry 次の1棟が決まるまでに重ねる読みの回数の最大。line_weight までの読みを全部同時に当てる解き方での値。
    """
    n2 = g.n * g.n
    cand = start(g, clues)
    singles(g, cand)
    decided = sum(m & (m - 1) == 0 for m in cand)
    log = solve(g, clues, way=way, one=one)[1]
    need_cross = not solved(log)
    if need_cross:
        log = solve(g, clues, light, ROUNDS, way, one)[1]
        if not solved(log):
            return None
    lines = [e for e in log if e["kind"] == "line"]
    cross = [e for e in log if e["kind"] == "cross"]
    views = [e for e in log if e["view"]]
    weight = max([e["w"] for e in lines], default=0)
    memo = memoless(g, clues, NO_LIMIT, way)
    waits = None if need_cross else carry(g, clues, weight, way)
    return {
        "n": g.n,
        "clues": sum(c > 0 for c in clues),
        "blank": round(sum(c == 0 for c in clues) / len(clues), 3),
        "bare": sum(not (clues[2 * i] or clues[2 * i + 1]) for i in range(2 * g.n)),
        "need_cross": need_cross,
        "line_weight": None if need_cross else weight,
        "weight": weight,
        "memoless": memo[2] if memo[0] else None,
        "carry": max(waits, default=0) if waits is not None else None,
        "entry": round(decided / n2, 3),
        "stalls": len(log),
        "h4": sum(e["w"] >= 4 for e in lines),
        "h7": sum(e["w"] >= 7 for e in lines),
        "h13": sum(e["w"] >= 13 for e in lines),
        "cross": len(cross),
        "r": max([e["r"] for e in cross], default=0),
        "wait": max([len(list(v)) for _, v in itertools.groupby(e["open"] for e in log)], default=0),
        "narrow": sum(e["found"] == 1 for e in log),
        "waste": round(sum(1 - e["found"] / max(e["looked"], e["found"]) for e in lines) / max(1, len(lines)), 3),
        "last_view": round(views[-1]["open"] / n2, 3) if views else 0,
        "first_weight": log[0]["w"] if log else 0,
    }


def make(n, seed, light, rounds, keep, steps=3000):
    """seed から1問。keep は残す外の数字の割合の下限。(街, 外の数字) か None。"""
    g = geometry(n)
    rng = random.Random(f"skyscrapers-{n}-{light}-{rounds}-{keep}-{seed}")
    sq, _ = climb(g, rng, steps, light)
    if sq is None:
        return None
    clues = reduce_clues(g, clues_of(g, sq), rng, light, rounds, round(keep * 4 * n))
    cand, log = solve(g, clues, light, rounds)
    if not solved(log):
        return None
    assert all(m == 1 << (h - 1) for m, h in zip(cand, sq)), "答えを誤った"
    return sq, clues


# ---- 版 `reading-v1` で採った案（難易度の資料 §14）

# レベルごとの盤面の一辺と、作るときに巡回する条件（重さの上限, 突き合わせの手先, 残す外の数字の割合の下限）
SIZES = {1: (4, 5), 2: (5, 6), 3: (6,), 4: (6, 7), 5: (7,)}
MAKING = {
    1: [(4, 0, k) for k in (0.0, 0.4, 0.55)],
    2: [(6, 0, k) for k in (0.0, 0.4, 0.55)],
    3: [(12, 0, k) for k in (0.0, 0.4, 0.55)],
    4: [(CAP, 0, k) for k in (0.0, 0.4, 0.55)],
    5: [(CAP, ROUNDS, k) for k in (0.0, 0.4, 0.55)],
}
CROSS_MAX = 6
TAIL = {1: 0.5, 2: 0.4, 3: 0.4, 4: 0.4, 5: 0.4}


def classify(f, sizes=SIZES):
    """(レベル, 理由)。どのレベルにも当たらなければレベルは None。"""
    if f is None:
        return None, "requires-trial"
    n, w = f["n"], f["weight"]
    if f["need_cross"]:
        level = 5 if f["cross"] >= 2 and f["h7"] >= 4 and w >= 13 else None
        if level and f["cross"] > CROSS_MAX:
            return None, "too-hard"
    elif f["memoless"] is not None:
        level = 1 if f["memoless"] <= 4 and f["stalls"] >= 2 and f["entry"] <= 0.5 else None
        if level is None and f["memoless"] <= 4:
            return None, "too-easy"
    elif w <= 6:
        level = 2 if w >= 4 and f["carry"] == 1 else None
    elif w <= 12:
        level = 3 if f["h7"] >= 2 else None
    elif w <= CAP:
        level = 4 if f["carry"] >= 2 and f["h7"] >= 4 else None
    else:
        return None, "too-hard"
    if level is None or n not in sizes[level]:
        return None, "unlisted-combination"
    if f["last_view"] > TAIL[level]:
        return None, "long-tail"
    return level, "ok"


def judge(g, clues, sizes=SIZES):
    """1本の読みの数え方（両側の数字を一緒に読む・片側ずつ読む・数字の無い1本は読まない）の
    どれでも同じレベルになる問題だけを採る。(レベル, 理由, 特徴)。特徴は一緒に読む数え方のもの。"""
    f = features(g, clues)
    level, why = classify(f, sizes)
    for way in ("oneside", "noset"):
        if level and classify(features(g, clues, way=way), sizes)[0] != level:
            return None, "counting-dependent", f
    return level, why, f


def candidate(level, index, sizes=SIZES):
    """流れ level の index 番目の候補。(大きさ, 条件, 問題か None)"""
    n = sizes[level][index % len(sizes[level])]
    how = MAKING[level][index // len(sizes[level]) % len(MAKING[level])]
    p = make(n, f"L{level}-{index}", *how)
    return n, how, p


# ---- 移植の期待値（検査 F2）

def expected_job(job):
    level, index = job
    n, how, p = candidate(level, index)
    row = {"stream": level, "index": index, "n": n, "how": list(how)}
    if p is None:
        return row | {"level": None, "reason": "no-city"}
    g = geometry(n)
    got, why, f = judge(g, p[1])
    alone = lambda e: {k: e[k] for k in ("kind", "w", "r", "open", "found")}
    return row | {
        "answer": p[0], "clues": p[1], "level": got, "reason": why, "features": f,
        "lineOnly": [alone(e) for e in solve(g, p[1])[1]],
        "log": [alone(e) for e in solve(g, p[1], CAP, ROUNDS)[1]],
        "ways": {w: classify(features(g, p[1], way=w))[0] for w in ("both", "oneside", "noset")},
        "solutions": count_solutions(g, p[1]),
    }


def cmd_expected(args):
    jobs = [(lv, i) for lv in range(1, 6) for i in range(args.count)]
    with ProcessPoolExecutor(4) as pool:
        cases = list(pool.map(expected_job, jobs, chunksize=4))
    out = {
        "about": "ビルディングパズルの難易度の移植の期待値。python3 skyscrapers_difficulty.py expected --count "
        f"{args.count} の結果。clues は [行0の左, 行0の右, 行1の左, …, 列0の上, 列0の下, …]、0 は数字なし。"
        "answer は行ごとの高さ。候補は Python の乱数で作ったもので、移植したコードの乱数とは一致しない。clues を入れて、"
        "手詰まりの記録・特徴・レベル・外れた理由を突き合わせる。lineOnly は1本の読みだけ（重さの上限なし）、log は重さ cap まで"
        "+突き合わせの記録。ways は数え方ごとのレベル（3つがそろわない問題は counting-dependent）。",
        "cap": CAP, "rounds": ROUNDS, "crossMax": CROSS_MAX, "tail": TAIL, "sizes": SIZES, "making": MAKING,
        "summary": {lv: dict(Counter(c["reason"] if c["level"] is None else f"L{c['level']}" for c in cases if c["stream"] == lv)) for lv in range(1, 6)},
        "cases": cases,
    }
    with open(args.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print(out["summary"], "答えが1つでないもの", sum(c.get("solutions", 1) != 1 for c in cases))


# ---- 計測3: 減らし方（重さの上限・突き合わせ・残す数字）ごとの問題の姿

def survey_job(job):
    n, light, rounds, keep, seeds = job
    t = time.process_time()
    rows = []
    for s in seeds:
        p = make(n, s, light, rounds, keep)
        if p:
            f = features(geometry(n), p[1])
            if f:
                rows.append(f | {"seed": s, "gen": [light, rounds, keep], "sq": p[0], "clue_list": p[1]})
    return job[:4], rows, time.process_time() - t


SHOW = ("clues", "bare", "weight", "carry", "entry", "stalls", "h4", "h7", "h13", "cross", "narrow", "waste", "last_view", "first_weight")


def cmd_survey(args):
    jobs = [
        (n, w, r, k, range(i, args.count, 4))
        for n in args.sizes for w in args.light for r in args.rounds for k in args.keep for i in range(4)
    ]
    groups = {}
    with ProcessPoolExecutor(4) as pool:
        for key, rows, sec in pool.map(survey_job, jobs):
            e = groups.setdefault(key, [[], 0])
            e[0] += rows
            e[1] += sec
    for (n, w, r, k), (rows, sec) in groups.items():
        print(f"## {n}x{n} 重さ{w if w < NO_LIMIT else '上限なし'} 突き合わせ{r}手先まで 残す下限{k}: {len(rows)}/{args.count}問、"
              f"1問 CPU {sec / max(1, len(rows)):.2f}秒、突き合わせが要る {sum(x['need_cross'] for x in rows)}（2手先 {sum(x['r'] == 2 for x in rows)}）")
        if rows:
            print("   " + " ".join(f"{key}={pct([x[key] for x in rows])}" for key in SHOW), flush=True)
    if args.out:
        with open(args.out, "a") as fh:
            for rows, _ in groups.values():
                for x in rows:
                    fh.write(json.dumps(x) + "\n")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("full")
    p.add_argument("--sizes", type=int, nargs="+", default=[4, 5, 6, 7])
    p.add_argument("--count", type=int, default=250)
    p.set_defaults(run=cmd_full)
    p = sub.add_parser("climb")
    p.add_argument("--sizes", type=int, nargs="+", default=[4, 5, 6, 7])
    p.add_argument("--count", type=int, default=10)
    p.add_argument("--steps", type=int, default=2000)
    p.set_defaults(run=cmd_climb)
    p = sub.add_parser("survey")
    p.add_argument("--sizes", type=int, nargs="+", default=[4, 5, 6, 7])
    p.add_argument("--light", type=int, nargs="+", default=[NO_LIMIT])
    p.add_argument("--rounds", type=int, nargs="+", default=[0])
    p.add_argument("--keep", type=float, nargs="+", default=[0.0])
    p.add_argument("--count", type=int, default=40)
    p.add_argument("--out")
    p.set_defaults(run=cmd_survey)
    p = sub.add_parser("expected")
    p.add_argument("--count", type=int, default=24)
    p.add_argument("--out", required=True)
    p.set_defaults(run=cmd_expected)
    a = ap.parse_args()
    a.run(a)
