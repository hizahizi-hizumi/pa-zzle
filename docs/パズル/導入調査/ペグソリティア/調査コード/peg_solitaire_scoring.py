"""ペグソリティアの採点の前提を確かめる計測。

十字の33穴の盤で、1つの状態から逆向きにランダムに跳ばして、必ず1つにできる並びを作る。
盤の形・ペグの数・並びの選び方は計測の条件で、レベルの設計ではない。

  A: 1つにできなくなる跳び方（致命の一手）が、いつ起き、何手後に行き詰まりとして見えるか
  B: 先を見る深さと戻り方を変えた解き方ごとの、行き詰まりの回数と取り消した手の数
  C: 「同じペグが続けて跳ぶのを1手」と数えたときの手数の性質

使い方: python3 peg_solitaire_scoring.py
"""

import random
import statistics
import sys
import time
from functools import lru_cache

sys.setrecursionlimit(10000)

HOLES = [(r, c) for r in range(7) for c in range(7) if 2 <= r <= 4 or 2 <= c <= 4]
INDEX = {hole: i for i, hole in enumerate(HOLES)}
# (跳ぶ前のビット, 越されるビット, 跳んだ先のビット)
JUMPS = []
for (r, c), i in INDEX.items():
    for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        over, to = (r + dr, c + dc), (r + 2 * dr, c + 2 * dc)
        if over in INDEX and to in INDEX:
            JUMPS.append((1 << i, 1 << INDEX[over], 1 << INDEX[to]))

SEED = 20270102
# (ペグの数, 作る並びの数)。「難しめ」は、作った並びのうち、でたらめに跳んで
# 1つになる割合が低いほうから4分の1。
SIZES = [(6, 120), (9, 120), (12, 80), (14, 40)]
RUNS = 5
JUMP_LIMIT = 3000


@lru_cache(maxsize=None)
def jumps(board):
    return tuple(
        j for j in JUMPS if board & j[0] and board & j[1] and not board & j[2]
    )


def after(board, jump):
    return board & ~(jump[0] | jump[1]) | jump[2]


@lru_cache(maxsize=None)
def win_rate(board):
    """毎回、跳べる跳び方を同じ確率で選んだときに1つになる割合。0なら1つにできない。"""
    if board & (board - 1) == 0:
        return 1.0
    options = jumps(board)
    if not options:
        return 0.0
    return sum(win_rate(after(board, j)) for j in options) / len(options)


@lru_cache(maxsize=None)
def seen_lost(board, depth):
    """depth 手先まで全部の跳び方を追うと、1つにできないと分かるか。"""
    if board & (board - 1) == 0:
        return False
    options = jumps(board)
    if not options:
        return True
    if depth == 0:
        return False
    return all(seen_lost(after(board, j), depth - 1) for j in options)


def make_board(rng, pegs):
    while True:
        board = 1 << rng.randrange(len(HOLES))
        for _ in range(pegs - 1):
            back = [
                j
                for j in JUMPS
                if board & j[2] and not board & j[0] and not board & j[1]
            ]
            if not back:
                break
            j = rng.choice(back)
            board = board & ~j[2] | j[0] | j[1]
        else:
            return board


def quantiles(values):
    values = sorted(values)
    pick = lambda q: values[min(len(values) - 1, int(q * len(values)))]
    return f"{statistics.median(values):g}（{pick(0.1):g}〜{pick(0.9):g}）"


def percent(part, whole):
    return f"{100 * part / whole:.0f}%" if whole else "-"


def measure_mistake(rng, boards, pegs):
    """A: でたらめに跳び、致命の一手の位置と、行き詰まるまでの手数を取る。"""
    position, delay, left = [], [], []
    losing = total = 0
    for board in boards:
        for _ in range(20):
            now, fatal, step = board, None, 0
            while jumps(now):
                options = jumps(now)
                if fatal is None:
                    losing += sum(win_rate(after(now, j)) == 0 for j in options)
                    total += len(options)
                now = after(now, rng.choice(options))
                step += 1
                if fatal is None and win_rate(now) == 0:
                    fatal = step
            if fatal is not None:
                position.append(fatal)
                delay.append(step - fatal)
                left.append(now.bit_count())
    print(
        f"  A 1つにできなくなる跳び方の割合 {percent(losing, total)}"
        f" / 致命の一手が何手目か {quantiles(position)}（全{pegs - 1}手）"
        f" / そこから行き詰まるまでの手数 {quantiles(delay)}"
        f" / すぐ行き詰まる {percent(sum(d == 0 for d in delay), len(delay))}"
        f" / 行き詰まったときの残り {quantiles(left)}"
    )


def play(rng, start, depth, restart):
    """depth 手先まで見て、だめと分かる跳び方を避ける。だめと分かったら戻る。

    restart=False: 1手ずつ戻し、試していない跳び方のある所から続ける。
                   だめだった並びは覚えている。
    restart=True : 最初の並びに戻す。だめだった並びは覚えない。
    返り値: 行き詰まった回数, 取り消した手の数, 戻った回数（続けて戻ったら1回）
    """
    history, dead = [start], set()
    stuck = undone = returns = made = 0
    returning = False
    while True:
        now = history[-1]
        if now & (now - 1) == 0:
            return stuck, undone, returns
        if made > JUMP_LIMIT:
            return None
        options = [
            n
            for n in (after(now, j) for j in jumps(now))
            if n not in dead and not (depth and seen_lost(n, depth - 1))
        ]
        if options:
            history.append(rng.choice(options))
            made += 1
            returning = False
            continue
        if not jumps(now):
            stuck += 1
        if not returning:
            returns += 1
            returning = True
        if restart:
            undone += len(history) - 1
            history = [start]
        else:
            dead.add(now)
            history.pop()
            undone += 1


def measure_styles(rng, boards):
    """B: 解き方ごとに、計数がどう分かれるかを取る。"""
    for restart in (False, True):
        for depth in (0, 1, 2, 3, 5):
            results = [
                play(rng, board, depth, restart) for board in boards for _ in range(RUNS)
            ]
            done = [x for x in results if x]
            quiet = sum(x[0] == 0 and x[1] > 0 for x in done)
            returned = sum(x[1] > 0 for x in done)
            print(
                f"  B {'最初へ戻す' if restart else '1手ずつ戻す'} {depth}手先まで見る"
                f": 取り消し0で解けた {percent(len(done) - returned, len(results))}"
                f" / 行き詰まり {quantiles([x[0] for x in done])}"
                f" / 取り消した手 {quantiles([x[1] for x in done])}"
                f" / 戻った回数 {quantiles([x[2] for x in done])}"
                f" / 戻った人のうち行き詰まる前に戻っただけ {percent(quiet, returned)}"
                f" / 打ち切り {len(results) - len(done)}"
            )


@lru_cache(maxsize=None)
def sweeps(board, last):
    """(続けて跳ぶのを1手と数えた最少の手数, その数で解ける跳び順の数, 解ける跳び順の数)"""
    if board & (board - 1) == 0:
        return 0, 1, 1
    best, ways, every = 99, 0, 0
    for j in jumps(board):
        n = after(board, j)
        if win_rate(n) == 0:
            continue
        b, w, e = sweeps(n, j[2])
        b += j[0] != last
        every += e
        if b < best:
            best, ways = b, w
        elif b == best:
            ways += w
    return best, ways, every


def measure_sweeps(rng, boards):
    """C: 続けて跳ぶのを1手と数えたときの手数。"""
    shortest, extra, share = [], [], []
    free = pairs = 0
    chain_lost = chain = other_lost = other = 0
    for board in boards:
        best, ways, every = sweeps(board, 0)
        shortest.append(best)
        share.append(100 * ways / every)
        for _ in range(10):
            now, last, count, before = board, 0, 0, None
            while now & (now - 1):
                for j in jumps(now):
                    lost = win_rate(after(now, j)) == 0
                    if last and any(k[0] == last for k in jumps(now)):
                        if j[0] == last:
                            chain, chain_lost = chain + 1, chain_lost + lost
                        else:
                            other, other_lost = other + 1, other_lost + lost
                j = rng.choice([j for j in jumps(now) if win_rate(after(now, j)) > 0])
                count += j[0] != last
                if before is not None:
                    pairs += 1
                    free += not sum(before) & sum(j)
                before, last, now = j, j[2], after(now, j)
            extra.append(count - best)
    print(
        f"  C 最少の手数 {quantiles(shortest)}"
        f" / 取り消さずに解いた跳び順の、最少からの超過 {quantiles(extra)}"
        f" / 最少で解ける跳び順の割合(%) {quantiles(share)}"
        f" / 続く2手が別々の穴だけを使う（順を入れ替えても同じ） {percent(free, pairs)}"
        f" / 続けて跳べる所で、続けると1つにできなくなる {percent(chain_lost, chain)}"
        f"・別のペグだと {percent(other_lost, other)}"
    )


def main():
    begin = time.time()
    for pegs, count in SIZES:
        rng = random.Random(SEED + pegs)
        made = set()
        while len(made) < count:
            made.add(make_board(rng, pegs))
        ordered = sorted(made, key=lambda b: (win_rate(b), b))
        for name, boards in (("全部", ordered), ("難しめ", ordered[: count // 4])):
            rates = [100 * win_rate(b) for b in boards]
            print(
                f"== ペグ{pegs} {name} {len(boards)}問"
                f" でたらめで1つになる割合(%) {quantiles([round(x, 2) for x in rates])}"
            )
            measure_mistake(rng, boards, pegs)
            measure_styles(rng, boards)
            measure_sweeps(rng, boards)
        for cache in (jumps, win_rate, seen_lost, sweeps):
            cache.cache_clear()
        print(f"  （ここまで {time.time() - begin:.0f}秒）", flush=True)


if __name__ == "__main__":
    main()
