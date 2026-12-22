"""ぬりかべの1問で、音を付けうる操作が何回起きるかの見積もり（調査用、標準ライブラリだけ）。

決まりを満たす盤面（答えの姿）を乱数で作り、海のマス・島のマス・島の数・縦横に続く海の長さを数える。
唯一解の問題にはしていない（問題の作り方は問題供給の観点で決まる）。答えの姿の数だけを使う。

作り方: 全部を海にし、海の 2×2 が残る間、2×2 のどれか1マスを島にする。島にするのは、
(1) 海がつながったままで、(2) 隣り合う島とつながってできる島が上限の大きさを超えないときだけ。
2×2 が無くなったら、島ごとに数字を1つ置く。

    python3 nurikabe_sound.py [--seeds 500] [--sizes 7,10,12] [--max-island 9]
"""

from __future__ import annotations

import argparse
import random
import statistics


def neighbors(r, c, h, w):
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nr, nc = r + dr, c + dc
        if 0 <= nr < h and 0 <= nc < w:
            yield nr, nc


def sea_connected_without(grid, h, w, removed):
    seas = [(r, c) for r in range(h) for c in range(w) if grid[r][c] and (r, c) != removed]
    if not seas:
        return True
    seen = {seas[0]}
    stack = [seas[0]]
    while stack:
        r, c = stack.pop()
        for nr, nc in neighbors(r, c, h, w):
            if grid[nr][nc] and (nr, nc) != removed and (nr, nc) not in seen:
                seen.add((nr, nc))
                stack.append((nr, nc))
    return len(seen) == len(seas)


def island_size_if(grid, h, w, cell):
    seen = {cell}
    stack = [cell]
    while stack:
        r, c = stack.pop()
        for nr, nc in neighbors(r, c, h, w):
            if not grid[nr][nc] and (nr, nc) not in seen:
                seen.add((nr, nc))
                stack.append((nr, nc))
    return len(seen)


def pools(grid, h, w):
    return [(r, c) for r in range(h - 1) for c in range(w - 1)
            if grid[r][c] and grid[r + 1][c] and grid[r][c + 1] and grid[r + 1][c + 1]]


def generate(seed, h, w, max_island, grow=0):
    rng = random.Random(seed)
    grid = [[True] * w for _ in range(h)]  # True = 海
    while True:
        blocks = pools(grid, h, w)
        if not blocks:
            break
        rng.shuffle(blocks)
        done = False
        for r, c in blocks:
            cells = [(r, c), (r + 1, c), (r, c + 1), (r + 1, c + 1)]
            rng.shuffle(cells)
            for cell in cells:
                if not sea_connected_without(grid, h, w, cell):
                    continue
                grid[cell[0]][cell[1]] = False
                if island_size_if(grid, h, w, cell) > max_island:
                    grid[cell[0]][cell[1]] = True
                    continue
                done = True
                break
            if done:
                break
        if not done:
            return None
    # 島を育てる: 島に隣り合う海を、海がつながったまま・ほかの島とつながらず・上限を超えない間だけ島にする。
    for _ in range(grow * h * w):
        r, c = rng.randrange(h), rng.randrange(w)
        if not grid[r][c]:
            continue
        touching = [(nr, nc) for nr, nc in neighbors(r, c, h, w) if not grid[nr][nc]]
        if not touching:
            continue
        roots = {frozenset(component_of(grid, h, w, cell)) for cell in touching}
        if len(roots) != 1 or len(next(iter(roots))) + 1 > max_island:
            continue
        if not sea_connected_without(grid, h, w, (r, c)):
            continue
        grid[r][c] = False
    return grid


def component_of(grid, h, w, cell):
    seen = {cell}
    stack = [cell]
    while stack:
        r, c = stack.pop()
        for nr, nc in neighbors(r, c, h, w):
            if not grid[nr][nc] and (nr, nc) not in seen:
                seen.add((nr, nc))
                stack.append((nr, nc))
    return seen


def islands(grid, h, w):
    seen = set()
    sizes = []
    for r in range(h):
        for c in range(w):
            if not grid[r][c] and (r, c) not in seen:
                size = 0
                stack = [(r, c)]
                seen.add((r, c))
                while stack:
                    cr, cc = stack.pop()
                    size += 1
                    for nr, nc in neighbors(cr, cc, h, w):
                        if not grid[nr][nc] and (nr, nc) not in seen:
                            seen.add((nr, nc))
                            stack.append((nr, nc))
                sizes.append(size)
    return sizes


def sea_runs(grid, h, w):
    runs = []
    for line in [grid[r] for r in range(h)] + [[grid[r][c] for r in range(h)] for c in range(w)]:
        run = 0
        for value in line + [False]:
            if value:
                run += 1
            else:
                if run >= 2:
                    runs.append(run)
                run = 0
    return runs


def summarize(label, values):
    values = sorted(values)
    return f"{label} 中央 {statistics.median(values):g}（{values[0]}〜{values[-1]}）"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seeds", type=int, default=500)
    parser.add_argument("--sizes", default="7,10,12")
    parser.add_argument("--max-island", type=int, default=9)
    parser.add_argument("--grow", type=int, default=0, help="島を育てる試行の回数（マス数の倍数）。0 なら 2×2 を崩すだけ")
    args = parser.parse_args()
    print(f"seed 0〜{args.seeds - 1}、島の大きさの上限 {args.max_island}、育てる試行 {args.grow}×マス数")
    print("| 盤 | 作れた | 海のマス | 海の割合 | 島の数（数字の数＝薄くなる回数の最大） | 数字の無い島のマス（印を付けうる数） | 縦横に続く海の最長 | 2マス以上続く海の長さの中央 |")
    print("|---|---:|---|---|---|---|---|---|")
    for size in (int(value) for value in args.sizes.split(",")):
        seas, ratios, counts, dots, longest, run_medians = [], [], [], [], [], []
        made = 0
        for seed in range(args.seeds):
            grid = generate(seed, size, size, args.max_island, args.grow)
            if grid is None:
                continue
            made += 1
            sea = sum(row.count(True) for row in grid)
            sizes = islands(grid, size, size)
            runs = sea_runs(grid, size, size)
            seas.append(sea)
            ratios.append(round(sea / (size * size), 2))
            counts.append(len(sizes))
            dots.append(sum(sizes) - len(sizes))
            longest.append(max(runs) if runs else 0)
            run_medians.append(statistics.median(runs) if runs else 0)
        print(f"| {size}×{size} | {made} | {summarize('', seas)} | {summarize('', ratios)} | {summarize('', counts)} | "
              f"{summarize('', dots)} | {summarize('', longest)} | {summarize('', run_medians)} |")


if __name__ == "__main__":
    main()
