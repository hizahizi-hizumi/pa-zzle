"""ビルディングパズルの採点の前提の計測。標準ライブラリだけ。

python3 skyscrapers_scoring.py [1組あたりの問題数]

問題は比較のための試作で、レベルの設計ではない。
"""

import random
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from itertools import permutations
from statistics import median

SIZES = (4, 5, 6)
# 基本 = 端の数字からの消去 + 行と列の重複 + 置ける所が1つ。
# 行列 = 1本の行か列に入る並びを全部挙げて候補を絞る読みも使う。
# 多め・少なめは残す外の数字の量。多めは 4n 個の6割で減らすのを止め、少なめは減らせるだけ減らす。
KINDS = ("基本・少なめ", "行列・多め", "行列・少なめ")
MANY_CLUES_RATIO = 0.6
SAMPLES_PER_PROBLEM = 200
TRIALS_PER_PROBLEM = 5
TAKEDOWN_LIMIT = 1_000


def visible(heights):
    top = count = 0
    for h in heights:
        if h > top:
            top, count = h, count + 1
    return count


class Board:
    """大きさごとの行・列と、並びの一覧。行・列は 0..n-1 が行、n..2n-1 が列。"""

    def __init__(self, n):
        self.n = n
        self.full = (1 << n) - 1
        self.lines = [[r * n + c for c in range(n)] for r in range(n)]
        self.lines += [[r * n + c for r in range(n)] for c in range(n)]
        self.of = [(i // n, n + i % n) for i in range(n * n)]
        self.perms = [
            (p, visible(p), visible(p[::-1]))
            for p in permutations(range(1, n + 1))
        ]

    @lru_cache(maxsize=None)
    def fitting(self, clue):
        front, back = clue
        return [
            p
            for p, f, b in self.perms
            if (not front or f == front) and (not back or b == back)
        ]


def latin_square(n, rng):
    while True:
        rows = []
        for _ in range(n):
            for _ in range(200):
                row = rng.sample(range(1, n + 1), n)
                if all(row[c] != r[c] for r in rows for c in range(n)):
                    rows.append(row)
                    break
            else:
                break
        if len(rows) == n:
            return [h for r in rows for h in r]


def edge_candidates(b, clues):
    n = b.n
    cand = [b.full] * (n * n)
    for line, (front, back) in zip(b.lines, clues):
        for cells, k in ((line, front), (line[::-1], back)):
            if not k:
                continue
            for p, cell in enumerate(cells):
                cand[cell] &= (1 << min(n, n - k + 1 + p)) - 1
            if k == 1:
                cand[cells[0]] &= 1 << (n - 1)
    return cand


def place(b, cand, board, cell, h):
    board[cell] = h
    bit = 1 << (h - 1)
    cand[cell] = bit
    for li in b.of[cell]:
        for other in b.lines[li]:
            if other != cell:
                cand[other] &= ~bit


def basic_moves(b, cand, board):
    """今すぐ決まる (マス, 高さ)。行き詰まりなら None。"""
    found = {}
    for i, h in enumerate(board):
        if h:
            continue
        if not cand[i]:
            return None
        if cand[i] & (cand[i] - 1) == 0:
            found[i] = cand[i].bit_length()
    for line in b.lines:
        used = {board[i] for i in line}
        for h in range(1, b.n + 1):
            if h in used:
                continue
            spots = [i for i in line if not board[i] and cand[i] >> (h - 1) & 1]
            if not spots:
                return None
            if len(spots) == 1:
                if found.get(spots[0], h) != h:
                    return None
                found[spots[0]] = h
    return found


def line_reduce(b, cand, fits):
    """行列の読みを1巡。変わったら True。"""
    changed = False
    for li, line in enumerate(b.lines):
        fits[li] = [
            p for p in fits[li] if all(cand[i] >> (h - 1) & 1 for i, h in zip(line, p))
        ]
        for k, i in enumerate(line):
            mask = 0
            for p in fits[li]:
                mask |= 1 << (p[k] - 1)
            if cand[i] & mask != cand[i]:
                cand[i] &= mask
                changed = True
    return changed


def solve(b, clues, kind):
    """推理だけで解く。置く順の一覧を返し、解けなければ None。"""
    cand = edge_candidates(b, clues)
    board = [0] * (b.n * b.n)
    fits = [b.fitting(c) for c in clues] if kind.startswith("行列") else None
    order = []
    while len(order) < len(board):
        moves = basic_moves(b, cand, board)
        if moves is None:
            return None
        if moves:
            for cell, h in moves.items():
                if not cand[cell] >> (h - 1) & 1:
                    return None
                place(b, cand, board, cell, h)
                order.append((cell, h))
        elif not fits or not line_reduce(b, cand, fits):
            return None
    return order


def make_problem(b, kind, rng):
    """決めた読みで解き切れる間、外の数字を乱順に減らす。"""
    while True:
        answer = latin_square(b.n, rng)
        clues = []
        for line in b.lines:
            hs = [answer[i] for i in line]
            clues.append((visible(hs), visible(hs[::-1])))
        if solve(b, clues, kind) is None:
            continue
        spots = [(li, side) for li in range(2 * b.n) for side in (0, 1)]
        rng.shuffle(spots)
        floor = MANY_CLUES_RATIO * 4 * b.n if kind.endswith("多め") else 0
        for li, side in spots:
            if sum(bool(x) for c in clues for x in c) <= floor:
                break
            kept = clues[li]
            clues[li] = (0, kept[1]) if side == 0 else (kept[0], 0)
            if solve(b, clues, kind) is None:
                clues[li] = kept
        if kind.startswith("行列") and solve(b, clues, KINDS[0]) is not None:
            continue
        return answer, clues, solve(b, clues, kind)


def latin_candidates(b, board, cell):
    used = {board[i] for li in b.of[cell] for i in b.lines[li]}
    return [h for h in range(1, b.n + 1) if h not in used]


def red(b, clues, board, cell):
    """そのマスを通る行と列に出る赤。"""
    for li in b.of[cell]:
        hs = [board[i] for i in b.lines[li]]
        seen = [h for h in hs if h]
        if len(set(seen)) < len(seen):
            return "重複"
        if len(seen) == b.n:
            front, back = clues[li]
            if (front and visible(hs) != front) or (back and visible(hs[::-1]) != back):
                return "数字違い"
    return None


def line_dead(b, clues, board, cell):
    """そのマスを通る行か列に、入る並びが残っていないか。"""
    for li in b.of[cell]:
        line = b.lines[li]
        options = [
            {board[i]} if board[i] else set(latin_candidates(b, board, i)) for i in line
        ]
        if not any(
            all(h in o for h, o in zip(p, options)) for p in b.fitting(clues[li])
        ):
            return True
    return False


def follow(b, clues, board):
    """誤りに気づかず基本の読みで建て続ける。後から建てた数と終わり方。"""
    board = board[:]
    cand = edge_candidates(b, clues)
    for i, h in enumerate(board):
        if h:
            place(b, cand, board, i, h)
    placed = 0
    while 0 in board:
        moves = basic_moves(b, cand, board)
        if moves is None:
            return placed, "行き詰まり"
        if not moves:
            return placed, "止まる"
        cell, h = next(iter(moves.items()))
        place(b, cand, board, cell, h)
        placed += 1
        if red(b, clues, board, cell):
            return placed, "赤"
    return placed, "赤"


def wrong_placements(b, problem, rng):
    answer, clues, order = problem
    rows = []
    for _ in range(SAMPLES_PER_PROBLEM):
        board = [0] * len(answer)
        for cell, h in order[: rng.randrange(len(order))]:
            board[cell] = h
        cell = rng.choice([i for i, h in enumerate(board) if not h])
        legal = latin_candidates(b, board, cell)
        # 同じマスで高さを順に試して赤を見る人に残る高さ
        safe = []
        for h in range(1, b.n + 1):
            board[cell] = h
            if red(b, clues, board, cell) is None:
                safe.append(h)
        wrong = [h for h in legal if h != answer[cell]]
        row = {"legal": len(legal), "same": safe == legal, "kind": None}
        if wrong:
            board[cell] = rng.choice(wrong)
            row["kind"] = (
                red(b, clues, board, cell)
                or ("1本読めば分かる" if line_dead(b, clues, board, cell) else "何も出ない")
            )
            if row["kind"] == "何も出ない":
                row["follow"] = follow(b, clues, board)
        rows.append(row)
    return rows


class LimitReached(Exception):
    pass


def tester(b, clues, rng, reads_clues, reads_line):
    """決まらなくなったら盤面で試す人。(取り下げ, 試した数, 外れた試し)"""
    stat = [0, 0, 0]

    def bad(board, cell):
        return red(b, clues, board, cell) or (
            reads_line and line_dead(b, clues, board, cell)
        )

    def run(cand, board):
        placed = []
        while 0 in board:
            moves = basic_moves(b, cand, board)
            if moves is None:
                return False, placed
            if moves:
                cell, h = next(iter(moves.items()))
                place(b, cand, board, cell, h)
                placed.append(cell)
                if bad(board, cell):
                    return False, placed
                continue
            cell = min(
                (i for i, h in enumerate(board) if not h),
                key=lambda i: (cand[i].bit_count(), i),
            )
            options = [h for h in range(1, b.n + 1) if cand[cell] >> (h - 1) & 1]
            rng.shuffle(options)
            for h in options:
                c2, b2 = cand[:], board[:]
                place(b, c2, b2, cell, h)
                stat[1] += 1
                ok, sub = (
                    (False, []) if bad(b2, cell) else run(c2, b2)
                )
                if ok:
                    board[:] = b2
                    return True, placed
                stat[0] += 1 + len(sub)
                stat[2] += 1
                if stat[0] > TAKEDOWN_LIMIT:
                    raise LimitReached
            return False, placed
        return True, placed

    n2 = b.n * b.n
    cand = edge_candidates(b, clues) if reads_clues else [b.full] * n2
    try:
        run(cand, [0] * n2)
    except LimitReached:
        return None
    return tuple(stat)


def spread(xs):
    xs = sorted(xs)
    return f"{xs[0]}/{median(xs):g}/{xs[-1]}" if xs else "-"


def share(k, total):
    return f"{100 * k / total:.0f}%" if total else "-"


def measure(job):
    n, kind, count = job
    b = Board(n)
    problems = []
    for q in range(count):
        rng = random.Random(10_000 * n + 1_000 * KINDS.index(kind) + q)
        problems.append((q, make_problem(b, kind, rng)))
    out = [f"## {n}×{n} {kind}で解ける（{count}問）"]
    left = [sum(bool(x) for c in p[1] for x in c) for _, p in problems]
    out.append(f"残った外の数字 {spread(left)}、建てる数 {n * n}")

    rows = [
        r for q, p in problems for r in wrong_placements(b, p, random.Random(q + 7))
    ]
    out.append(
        f"正しい途中盤面: 同じマスで全部の高さを試して赤が出ない高さ = 行と列に無い高さ "
        f"{share(sum(r['same'] for r in rows), len(rows))}（{len(rows)}件）、"
        f"その数の中央値 {median(r['legal'] for r in rows):g}、"
        f"当てずっぽうが当たる割合の平均 {100 * sum(1 / r['legal'] for r in rows) / len(rows):.0f}%"
    )
    wrong = [r for r in rows if r["kind"]]
    out.append(
        f"誤って建てた直後（{len(wrong)}件）: "
        + "、".join(
            f"{k} {share(sum(r['kind'] == k for r in wrong), len(wrong))}"
            for k in ("数字違い", "1本読めば分かる", "何も出ない")
        )
    )
    silent = [r["follow"] for r in wrong if "follow" in r]
    for end in ("赤", "行き詰まり", "止まる"):
        xs = [k for k, e in silent if e == end]
        out.append(
            f"  何も出ない誤りの後、基本の読みで建て続けると {end}: "
            f"{share(len(xs), len(silent))}、それまでに建てた数 {spread(xs)}"
        )

    for label, reads in (
        ("1本の読みで気づく人の試し", (True, True)),
        ("基本の読みと赤で気づく人の試し", (True, False)),
        ("外の数字を読まず赤だけで気づく人の試し", (False, False)),
    ):
        runs = [
            tester(b, p[1], random.Random(100 * q + t), *reads)
            for q, p in problems
            for t in range(TRIALS_PER_PROBLEM)
        ]
        done = [r for r in runs if r]
        out.append(
            f"{label}: 取り下げ {spread([r[0] if r else TAKEDOWN_LIMIT for r in runs])}、"
            f"試した数（打ち切りを除く） {spread([r[1] for r in done])}、"
            f"外れた試し1回あたりの取り下げ "
            f"{sum(r[0] for r in done) / max(1, sum(r[2] for r in done)):.1f}、"
            f"取り下げ0回 {share(sum(r[0] == 0 for r in done), len(runs))}、"
            f"4回以下 {share(sum(r[0] <= 4 for r in done), len(runs))}、"
            f"打ち切り {len(runs) - len(done)}/{len(runs)}"
        )
    return "\n".join(out)


def main():
    # 6×6 の「基本・少なめ」は、全部の外の数字があっても乱数の 1,883 盤で 0 盤だったので外す。
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 30
    jobs = [(n, kind, count) for n in SIZES for kind in KINDS if (n, kind) != (6, KINDS[0])]
    with ProcessPoolExecutor() as pool:
        for text in pool.map(measure, jobs):
            print(text, flush=True)


if __name__ == "__main__":
    main()
