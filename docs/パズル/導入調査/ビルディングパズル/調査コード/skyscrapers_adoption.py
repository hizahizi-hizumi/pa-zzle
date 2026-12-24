"""ビルディングパズル 導入調査: 導入判断（ナンプレと別の遊びと言えるか）

問い: 解く間に候補が消える理由のうち、「見える数」の読みが占める割合はどれだけか。
ナンプレと同じ「行・列に同じ数を置かない」だけの読みで進められる所は、どれだけ残るか。

解き方の模型:
  1. 重複の読み（行・列に同じ高さは1つ）を、消せる候補が無くなるまで使う。
  2. 行き詰まったときだけ、外の数字のある行・列を1本読み、また1へ戻る。
  重複の読みを先に使い切るので、見える数の読みの割合は少なめに出る。

重複の読みの強さは2通り:
  single … 決まった高さを行・列から除く + 1つの行・列でその高さを置けるマスが1つだけ
  gac    … 1本の行・列の並べ方を全部調べ、どの並べ方にも出ない候補を消す（組の手筋を全部含む）
見える数の読みは、1本の行・列の並べ方のうち両端の数字に合うものだけを残す。

使い方: python3 skyscrapers_adoption.py selfcheck
        python3 skyscrapers_adoption.py measure --size 5 --boards 100 --seed 1
"""

import argparse
import itertools
import json
import random
import statistics
import time


def visible(seq):
    top = count = 0
    for h in seq:
        if h > top:
            top, count = h, count + 1
    return count


def build(n):
    perms = [
        (tuple(1 << (h - 1) for h in p), visible(p), visible(p[::-1]))
        for p in itertools.permutations(range(1, n + 1))
    ]
    lines = [[r * n + c for c in range(n)] for r in range(n)]
    lines += [[r * n + c for r in range(n)] for c in range(n)]
    return perms, lines


def random_latin(n, rng):
    """行ごとに、列と重ならない並べ方を乱択して後戻りする（一様な乱択ではない）。"""
    rows = []

    def go():
        if len(rows) == n:
            return True
        options = [
            p
            for p in itertools.permutations(range(1, n + 1))
            if all(p[c] != row[c] for row in rows for c in range(n))
        ]
        rng.shuffle(options)
        for p in options:
            rows.append(p)
            if go():
                return True
            rows.pop()
        return False

    go()
    return [h for row in rows for h in row]


def clues_of(n, lines, sq):
    out = []
    for line in lines:
        seq = [sq[i] for i in line]
        out += [visible(seq), visible(seq[::-1])]
    return out


def filter_line(cand, line, perms, a, b):
    """並べ方のどれにも出ない候補を消し、消した数を返す。a, b は両端の数字（0 は無し）。"""
    c = [cand[i] for i in line]
    keep = [0] * len(line)
    for p, left, right in perms:
        if (a and left != a) or (b and right != b):
            continue
        if all(x & y for x, y in zip(p, c)):
            keep = [k | x for k, x in zip(keep, p)]
    removed = 0
    for i, k, old in zip(line, keep, c):
        removed += (old & ~k).bit_count()
        cand[i] = k
    return removed


def latin_single(cand, line, n):
    removed = 0
    for i in line:
        if cand[i].bit_count() == 1:
            for j in line:
                if j != i and cand[j] & cand[i]:
                    cand[j] &= ~cand[i]
                    removed += 1
    for h in range(n):
        bit = 1 << h
        where = [i for i in line if cand[i] & bit]
        if len(where) == 1 and cand[where[0]] != bit:
            removed += cand[where[0]].bit_count() - 1
            cand[where[0]] = bit
    return removed


def solve(n, perms, lines, clues, latin):
    cand = [(1 << n) - 1] * (n * n)
    by_latin = by_view = reads = 0
    open_at_last_read = n * n
    while True:
        moved = True
        while moved:
            moved = False
            for line in lines:
                if latin == "gac":
                    k = filter_line(cand, line, perms, 0, 0)
                else:
                    k = latin_single(cand, line, n)
                by_latin += k
                moved = moved or k > 0
        still_open = sum(c.bit_count() > 1 for c in cand)
        if still_open == 0:
            break
        for li, line in enumerate(lines):
            a, b = clues[2 * li], clues[2 * li + 1]
            if not (a or b):
                continue
            k = filter_line(cand, line, perms, a, b)
            if k:
                by_view += k
                reads += 1
                open_at_last_read = still_open
                break
        else:
            return cand, None
    return cand, {
        "view_share": by_view / (by_view + by_latin),
        "reads": reads,
        "open_at_last_read": open_at_last_read / (n * n),
    }


def reduce_clues(n, perms, lines, clues, rng):
    clues = clues[:]
    order = list(range(len(clues)))
    rng.shuffle(order)
    for i in order:
        kept, clues[i] = clues[i], 0
        if solve(n, perms, lines, clues, "gac")[1] is None:
            clues[i] = kept
    return clues


def spread(values, digits=2):
    q = statistics.quantiles(values, n=10, method="inclusive")
    return {
        "p10": round(q[0], digits),
        "median": round(statistics.median(values), digits),
        "p90": round(q[8], digits),
    }


def measure(n, boards, seed):
    rng = random.Random(seed)
    perms, lines = build(n)
    started = time.time()
    solved_full = 0
    left = []
    stats = {(k, l): [] for k in ("full", "reduced") for l in ("single", "gac")}
    stuck = dict.fromkeys(stats, 0)
    for _ in range(boards):
        sq = random_latin(n, rng)
        full = clues_of(n, lines, sq)
        if solve(n, perms, lines, full, "gac")[1] is None:
            continue
        solved_full += 1
        reduced = reduce_clues(n, perms, lines, full, rng)
        left.append(sum(c > 0 for c in reduced))
        for kind, clues in (("full", full), ("reduced", reduced)):
            for latin in ("single", "gac"):
                cand, s = solve(n, perms, lines, clues, latin)
                assert all(c & (1 << (h - 1)) for c, h in zip(cand, sq)), "答えを消した"
                if s is None:
                    stuck[kind, latin] += 1
                else:
                    stats[kind, latin].append(s)
    result = {
        "size": n,
        "boards": boards,
        "seed": seed,
        "solved_with_all_clues": solved_full,
        "clues_after_reduce": spread(left, 0),
        "clue_slots": 4 * n,
    }
    for (kind, latin), rows in stats.items():
        result[f"{kind}/{latin}"] = {"stuck": stuck[kind, latin]} | {
            key: spread([r[key] for r in rows]) for key in rows[0]
        }
    result["seconds"] = round(time.time() - started, 1)
    return result


def selfcheck():
    """4×4 の全ラテン方陣で、解けたと言った問題の答えが1つかと、答えを消していないかを照合する。"""
    n = 4
    perms, lines = build(n)
    rows = list(itertools.permutations(range(1, n + 1)))
    squares = [
        [h for row in q for h in row]
        for q in itertools.product(rows, repeat=n)
        if all(len({row[c] for row in q}) == n for c in range(n))
    ]
    all_clues = [clues_of(n, lines, sq) for sq in squares]
    rng = random.Random(99)
    solved = wrong = lost = unsolved_unique = 0
    trials = 3000
    for _ in range(trials):
        k = rng.randrange(len(squares))
        keep = set(rng.sample(range(16), rng.randint(3, 16)))
        clues = [c if i in keep else 0 for i, c in enumerate(all_clues[k])]
        answers = sum(
            all(a == 0 or a == b for a, b in zip(clues, other)) for other in all_clues
        )
        cand, s = solve(n, perms, lines, clues, "gac")
        lost += any(not c & (1 << (h - 1)) for c, h in zip(cand, squares[k]))
        solved += s is not None
        wrong += s is not None and answers != 1
        unsolved_unique += s is None and answers == 1
    return {
        "latin_squares_4x4": len(squares),
        "trials": trials,
        "solved": solved,
        "solved_but_not_unique": wrong,
        "answer_removed": lost,
        "unique_but_not_solved": unsolved_unique,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["selfcheck", "measure"])
    parser.add_argument("--size", type=int, default=5)
    parser.add_argument("--boards", type=int, default=100)
    parser.add_argument("--seed", type=int, default=1)
    args = parser.parse_args()
    out = (
        selfcheck()
        if args.command == "selfcheck"
        else measure(args.size, args.boards, args.seed)
    )
    print(json.dumps(out, ensure_ascii=False, indent=1))
