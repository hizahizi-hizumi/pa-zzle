"""Hidato（ナンバースネーク）の採点の前提を確かめる計測。

使い方: python3 number_snake_scoring.py [盤の数の倍率]
盤の条件は比較のための試作の条件で、レベルの設計ではない。
続く数字は8近傍で隣り合う。「赤」は、続く数字が両方とも盤にあって離れていること。
"""

import json
import random
import sys
from multiprocessing import Pool
from statistics import mean, median

CONDITIONS = [
    # 名前, 一辺, 見せる数字の割合の下限（これ以下には消さない）, 盤の数, seed
    ("5x5 数字多め", 5, 0.48, 100, 101),
    ("5x5 数字少なめ", 5, 0.0, 100, 102),
    ("7x7 数字多め", 7, 0.45, 60, 103),
    ("7x7 数字少なめ", 7, 0.0, 60, 104),
]
NODE_CAP = 20000
GAP_CAP = 8
PATH_CAP = 3000
REMOVE_CAP = 5000


class Grid:
    def __init__(self, n):
        self.n, self.size = n, n * n
        self.nb = []
        for c in range(self.size):
            y, x = divmod(c, n)
            self.nb.append([
                yy * n + xx
                for yy in range(max(0, y - 1), min(n, y + 2))
                for xx in range(max(0, x - 1), min(n, x + 2))
                if (yy, xx) != (y, x)
            ])
        self.mask = [sum(1 << d for d in ds) for ds in self.nb]
        self.full = (1 << self.size) - 1

    def dilate(self, m):
        out = 0
        while m:
            low = m & -m
            out |= self.mask[low.bit_length() - 1]
            m ^= low
        return out

    def dist(self, a, b):
        n = self.n
        return max(abs(a // n - b // n), abs(a % n - b % n))


def random_path(g, rng):
    """蛇行の道を backbite の手で混ぜて、全マスを通る道を作る。"""
    n = g.n
    path = [y * n + (x if y % 2 == 0 else n - 1 - x) for y in range(n) for x in range(n)]
    for _ in range(g.size * 40):
        if rng.random() < 0.5:
            path.reverse()
        c = rng.choice(g.nb[path[-1]])
        i = path.index(c)
        if i < len(path) - 2:
            path[i + 1:] = path[i + 1:][::-1]
    return path


def base(g, placed):
    """盤の数字だけから作る候補。placed は 番号(0始まり) -> マス。"""
    used = sum(1 << c for c in placed.values())
    empty = g.full & ~used
    return [1 << placed[k] if k in placed else empty for k in range(g.size)]


def sweep(g, cand):
    """基本の読みを1巡回する。変化の有無を返し、矛盾なら None を返す。"""
    changed = False
    for order in (range(g.size), range(g.size - 1, -1, -1)):
        for k in order:
            m = cand[k]
            if k:
                m &= g.dilate(cand[k - 1])
            if k < g.size - 1:
                m &= g.dilate(cand[k + 1])
            if not m:
                return None
            if m != cand[k]:
                cand[k] = m
                changed = True
    single = 0
    for m in cand:
        if m & (m - 1) == 0:
            if single & m:
                return None
            single |= m
    once = twice = 0
    for k, m in enumerate(cand):
        if m & (m - 1):
            m2 = m & ~single
            if not m2:
                return None
            if m2 != m:
                cand[k] = m = m2
                changed = True
        twice |= once & m
        once |= m
    if once != g.full:
        return None
    unique = once & ~twice
    for k, m in enumerate(cand):
        u = m & unique
        if u and m & (m - 1):
            if u & (u - 1):
                return None
            cand[k] = u
            changed = True
    return changed


def close(g, cand):
    """基本の読みを止まるまで進める。(矛盾しないか, 巡回の数)"""
    turns = 0
    while True:
        r = sweep(g, cand)
        turns += 1
        if r is None:
            return False, turns
        if not r:
            return True, turns


def fixed(cand):
    return {k: m.bit_length() - 1 for k, m in enumerate(cand) if m & (m - 1) == 0}


def bits(m):
    while m:
        low = m & -m
        yield low.bit_length() - 1
        m ^= low


def unique(g, placed):
    budget = [NODE_CAP]

    def count(cand, limit):
        budget[0] -= 1
        if budget[0] < 0:
            return 2
        if not close(g, cand)[0]:
            return 0
        open_ = [(m.bit_count(), k) for k, m in enumerate(cand) if m & (m - 1)]
        if not open_:
            return 1
        _, k = min(open_)
        total = 0
        for c in bits(cand[k]):
            nxt = cand[:]
            nxt[k] = 1 << c
            total += count(nxt, limit - total)
            if total >= limit:
                break
        return total

    return count(base(g, placed), 2) == 1


def trial_step(g, cand):
    """仮定を1つ置いて基本の読みで矛盾したら候補を消す。消せたら True。"""
    for size, k in sorted((m.bit_count(), k) for k, m in enumerate(cand) if m & (m - 1)):
        for c in bits(cand[k]):
            t = cand[:]
            t[k] = 1 << c
            if not close(g, t)[0]:
                cand[k] &= ~(1 << c)
                return True
    return False


def solve_states(g, givens):
    """読んで解いた経過。[(盤の数字, 止まった局面か)] と、仮定の回数を返す。解けなければ None。"""
    placed = dict(givens)
    cand = base(g, placed)
    states, trials = [], 0
    while True:
        while True:
            r = sweep(g, cand)
            now = fixed(cand)
            if len(now) > len(placed):
                states.append((placed, False, now))
                placed = now
            if not r:
                break
        if len(placed) == g.size:
            return states, trials
        before = placed
        states.append((placed, True, None))
        while True:
            if not trial_step(g, cand):
                return None
            trials += 1
            t = cand[:]
            close(g, t)
            if len(fixed(t)) > len(before):
                break


def make(g, rng, floor):
    """答えが1つで、基本の読みと仮定1つの読みで解ける問題を作る。捨てた数も返す。"""
    rejected = 0
    while True:
        sol = random_path(g, rng)
        givens = dict(enumerate(sol))
        order = list(range(1, g.size - 1))
        rng.shuffle(order)
        for k in order:
            if len(givens) <= floor * g.size:
                break
            rest = {a: b for a, b in givens.items() if a != k}
            if unique(g, rest):
                givens = rest
        solved = solve_states(g, givens)
        if solved:
            return sol, givens, solved, rejected
        rejected += 1


def is_red(g, placed, k, c):
    return any(j in placed and g.dist(placed[j], c) > 1 for j in (k - 1, k + 1))


def classify(g, placed, k, c):
    """答えと違うマス c に k を置いた（赤は出ない）とき、間違いがどう分かるか。"""
    for step in (-1, 1):
        j = k + step
        while 0 <= j < g.size and j not in placed:
            j += step
        if 0 <= j < g.size and g.dist(placed[j], c) > abs(j - k):
            return "unreachable"
    t = base(g, {**placed, k: c})
    ok, turns = close(g, t)
    if ok:
        return "none"
    return "one_turn" if turns == 1 else "more_turns"


def gap_paths(g, placed, a, b, sol):
    """a と b の間の空きの道を全部並べ、答えの道と違う数字の数を返す。"""
    used = set(placed.values())
    diffs = []

    def walk(k, c, diff):
        if len(diffs) >= PATH_CAP:
            return
        if k == b - 1:
            if g.dist(c, placed[b]) == 1:
                diffs.append(diff)
            return
        for d in g.nb[c]:
            if d not in used and g.dist(d, placed[b]) <= b - k - 1:
                used.add(d)
                walk(k + 1, d, diff + (d != sol[k + 1]))
                used.discard(d)

    walk(a, placed[a], 0)
    return diffs


def ordered_guess(g, givens, rng):
    """1から順に、見て置けるマスへ乱順に置き、行き詰まったら戻る。外した数字の数を返す。"""
    placed = dict(givens)
    used = set(placed.values())
    removed = [0]
    nxt = {}
    last = None
    for k in range(g.size - 1, -1, -1):
        if k in givens:
            last = k
        nxt[k] = last
    sys.setrecursionlimit(5000)

    def go(k, prev):
        if k == g.size:
            return True
        if k in givens:
            return g.dist(prev, givens[k]) == 1 and go(k + 1, givens[k])
        t = nxt[k]
        cells = [c for c in g.nb[prev] if c not in used and g.dist(c, givens[t]) <= t - k]
        rng.shuffle(cells)
        for c in cells:
            used.add(c)
            if go(k + 1, c):
                return True
            used.discard(c)
            removed[0] += 1
            if removed[0] >= REMOVE_CAP:
                return True
        return False

    go(1, givens[0])
    return removed[0]


def board_trial(g, givens, rng):
    """止まるまで読んで置き、止まったら候補の少ない数字を盤で試す。(外した数字, 外れた試し) を返す。"""
    count = [0, 0]

    def go(cand, before):
        # before は、この枝に入る前に盤にあった数字の数。失敗したら、試した数字と増えた分を外す。
        most = before + 1
        while True:
            r = sweep(g, cand)
            if r is None:
                count[0] += most - before
                return False
            most = max(most, len(fixed(cand)))
            if not r:
                break
        open_ = [(m.bit_count(), k) for k, m in enumerate(cand) if m & (m - 1)]
        if not open_:
            return True
        low = min(open_)[0]
        k = rng.choice([k for s, k in open_ if s == low])
        cells = list(bits(cand[k]))
        rng.shuffle(cells)
        now = len(fixed(cand))
        for c in cells:
            t = cand[:]
            t[k] = 1 << c
            if go(t, now):
                return True
            count[1] += 1
        count[0] += most - before
        return False

    go(base(g, givens), len(givens))
    return count


def rate(xs):
    return round(100 * mean(xs), 1) if xs else None


def spread(xs):
    xs = sorted(xs)
    at = lambda q: xs[min(len(xs) - 1, int(q * len(xs)))]
    return {"中央": round(median(xs), 2), "p10": at(0.1), "p90": at(0.9), "最大": xs[-1], "件数": len(xs)} if xs else None


def run(cond):
    name, n, floor, boards, seed = cond
    rng = random.Random(seed)
    g = Grid(n)
    out = {key: [] for key in (
        "見せる数字", "空きマス", "間の数", "一つの間の最長", "仮定の回数", "基本だけで解けた",
        "次の番号でない手の割合", "順に当てて外した数", "盤で試して外した数", "盤で試して外れた試し")}
    kinds = {False: [], True: []}
    hit = {False: [], True: []}
    both = {False: [], True: []}
    slip_cell, slip_free, slip_number = [], [], []
    multi, diffs_med, diffs_all = [], [], []
    rejected = 0
    for _ in range(boards):
        sol, givens, (states, trials), rej = make(g, rng, floor)
        rejected += rej
        keys = sorted(givens)
        gaps = [b - a - 1 for a, b in zip(keys, keys[1:]) if b - a > 1]
        out["見せる数字"].append(len(givens))
        out["空きマス"].append(g.size - len(givens))
        out["間の数"].append(len(gaps))
        out["一つの間の最長"].append(max(gaps))
        out["仮定の回数"].append(trials)
        out["基本だけで解けた"].append(trials == 0)
        moves = jumps = 0
        last = None
        for placed, stalled, now in states:
            empty = [c for c in range(g.size) if c not in set(placed.values())]
            for k in range(g.size):
                ends = [j for j in (k - 1, k + 1) if j in placed]
                if k in placed or not ends:
                    continue
                ok = [c for c in empty if not is_red(g, placed, k, c)]
                hit[stalled].append(1 / len(ok))
                both[stalled].append(len(ends) == 2)
                for c in ok:
                    if c != sol[k]:
                        kinds[stalled].append(classify(g, placed, k, c))
            if stalled:
                for a, b in zip(sorted(placed), sorted(placed)[1:]):
                    if 2 <= b - a <= GAP_CAP + 1:
                        ds = gap_paths(g, placed, a, b, sol)
                        multi.append(len(ds) > 1)
                        wrong = [d for d in ds if d]
                        if wrong:
                            diffs_med.append(median(wrong))
                            diffs_all.append(b - a - 1)
            else:
                # この局面で決まった数字を番号順に置いたとみなす
                new = [k for k in sorted(now) if k not in placed]
                board = dict(placed)
                for k in new:
                    c = sol[k]
                    if last is not None:
                        moves += 1
                        auto = last + 1
                        while auto < g.size and auto in board:
                            auto += 1
                        if auto != k:
                            jumps += 1
                            if auto < g.size:
                                slip_number.append(is_red(g, board, auto, c))
                    taken = set(board.values())
                    has_end = k - 1 in board or k + 1 in board
                    for d in g.nb[c]:
                        if d not in taken:
                            (slip_cell if has_end else slip_free).append(is_red(g, board, k, d))
                    board[k] = c
                    last = k
        out["次の番号でない手の割合"].append(jumps / max(1, moves))
        out["順に当てて外した数"].append(ordered_guess(g, givens, rng))
        removed, wrong_trials = board_trial(g, givens, rng)
        out["盤で試して外した数"].append(removed)
        out["盤で試して外れた試し"].append(wrong_trials)
    label = {False: "読みが進む局面", True: "読みが止まった局面"}
    result = {"条件": name, "外した数の上限に達した盤": sum(r >= REMOVE_CAP for r in out["順に当てて外した数"]), "盤の数": boards, "仮定1つの読みで解けず捨てた盤": rejected}
    for key, xs in out.items():
        result[key] = rate(xs) if key == "基本だけで解けた" else spread([round(x, 3) for x in xs])
    for s in (False, True):
        ks = kinds[s]
        result[label[s]] = {
            "赤の出ない置き間違いの件数": len(ks),
            "次の見えている数字に届かない%": rate([k == "unreachable" for k in ks]),
            "基本の読み1巡回で矛盾%": rate([k == "one_turn" for k in ks]),
            "基本の読み2巡回以上で矛盾%": rate([k == "more_turns" for k in ks]),
            "基本の読みでは矛盾しない%": rate([k == "none" for k in ks]),
            "赤の出ないマスを当てずっぽうに選んで合う%": rate(hit[s]),
            "前後の数字が両方とも盤にある%": rate(both[s]),
        }
    result["隣のマスへの押し間違いで赤になる%（前後の数字が盤にある）"] = [rate(slip_cell), len(slip_cell)]
    result["同（前後の数字が盤に無い）"] = [rate(slip_free), len(slip_free)]
    result["数字を選び直さずに置いた間違いで赤になる%"] = [rate(slip_number), len(slip_number)]
    result["止まった局面で道が2本以上ある間の%"] = [rate(multi), len(multi)]
    result["その間の別の道で答えと違う数字の数（間ごとの中央）"] = spread(diffs_med)
    result["その間の長さ"] = spread(diffs_all)
    return result


if __name__ == "__main__":
    scale = float(sys.argv[1]) if len(sys.argv) > 1 else 1
    conds = [(a, b, c, max(2, int(d * scale)), e) for a, b, c, d, e in CONDITIONS]
    with Pool(2) as pool:
        for r in pool.imap(run, conds, chunksize=1):
            print(json.dumps(r, ensure_ascii=False, indent=1), flush=True)
