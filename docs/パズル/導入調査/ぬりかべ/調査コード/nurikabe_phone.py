"""ぬりかべ（nurikabe）スマホ操作の調査。

ブラウザは使わず、既存のプレイ画面のレイアウト（Tailwind のクラスと定数）からマスの大きさを計算し、
押す・なぞる操作の取り違えを手ぶれの模擬で見積もり、島の印の付け方ごとの押す回数を、
規則を満たす盤面を生成して数える。標準ライブラリだけで動く。

    python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_phone.py layout  # 既存ゲームとのマスの大きさ・収まる盤面の上限
    python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_phone.py taps    # 押す・なぞる操作の取り違え（手ぶれの模擬）
    python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_phone.py marks   # 島の印の付け方ごとの押す回数
    python3 docs/パズル/導入調査/ぬりかべ/調査コード/nurikabe_phone.py all     # 全部（約35秒。marks がほぼ全部）

前提（コードから読んだ値。rem は 16px）
- 端末: iPhone 16 相当 393×659（docs/メモ/ChatGPT画面確認.md の set_viewport_size）、
  iPhone 6 相当 375×667（Playwright の devices['iPhone 6'] の viewport。リポジトリには値が無い）。
  参考に、対応する最小幅 320px（frontend/src/index.css の min-w-[320px]）を 320×568 で置く（高さは仮の値）。
- GamePlayFrame は fixed inset-0 overflow-hidden。ブランドの帯 1.75rem=28px、PlayHeader 4.5rem=72px。
  index.html の viewport に viewport-fit=cover が無いので safe-area は 0。
- タクズ: main px-3 py-2、盤面 aspect-square w-[min(100cqw,100cqh,42rem)]、盤面の内側 p-3、footer h-28、8×8。
- 一筆パズル: main px-4 py-2、盤面 min(100cqw,100cqh,40rem)、footer h-28、最大 8×8。
- ブリッジパズル: main px-2 py-2、盤面 min(100cqw,100cqh)、9×9 以上は周りに 0.2マスの海（幅 10.4マス分）、footer h-28、最大 10×10。
- マインスイーパー: main px-2 py-3、w-full max-w-[32rem]、格子 p-[8px] gap-[4px]、footer なし、最大 16行×12列。
- リフレクション: main px-1 py-2、盤面 min(100cqw,100cqh,44rem)、外周ヒントで size+2 マス分、footer 60px、最大 10×10。
- ぬりかべの案: タクズと同じ骨格（main py-2、footer h-28 に待った）で、左右の余白を px-2 / px-3 / px-4、
  盤面の内側の余白なし（違反の印を盤面の外に出さない）とする。マスの間に隙間を置かず、座標でマスを決める。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics

BRAND = 28
HEADER = 72
REM = 16
MAIN_PY = 2 * 8
FOOTER = 112

VIEWPORTS: list[tuple[str, int, int]] = [
    ("iPhone 16 相当", 393, 659),
    ("iPhone 6 相当", 375, 667),
    ("参考 320px（高さは仮）", 320, 568),
]

# 押せるマスの目安（CSS px）。24 は WCAG 2.5.8 の最小、28 は Apple のゲーム向けの最小
# （docs/パズル/導入調査/ノノグラム/ノノグラム調査.md の引用）。
FLOORS = (24, 28, 32)


def board_area(width: int, height: int, side_px: int) -> tuple[float, float]:
    """タクズと同じ骨格で、盤面に使える幅と高さ。"""
    return width - 2 * side_px, height - BRAND - HEADER - MAIN_PY - FOOTER


def nurikabe_cell(width: int, height: int, cols: int, rows: int, side_px: int) -> tuple[float, bool]:
    """cols×rows の盤面を縦横比を保って置いたときのマス幅と、高さで決まったか。"""
    aw, ah = board_area(width, height, side_px)
    by_w = min(aw, 42 * REM) / cols
    by_h = ah / rows
    return min(by_w, by_h), by_h < by_w


def takuzu_cell(width: int, height: int) -> float:
    aw, ah = board_area(width, height, 12)
    return (min(aw, ah, 42 * REM) - 2 * 12) / 8


def hitofude_cell(width: int, height: int) -> float:
    aw, ah = board_area(width, height, 16)
    return min(aw, ah, 40 * REM) / 8


def bridges_cell(width: int, height: int) -> float:
    aw, ah = board_area(width, height, 8)
    return min(aw, ah) / 10.4


def minesweeper_cell(width: int, height: int, cols: int, rows: int) -> tuple[float, float, bool]:
    """マス幅・マスの間隔（隣のマスの中心までの距離）・最大行数が収まるか。"""
    side = min(width - 2 * 8, 32 * REM)
    cell = (side - 16 - 4 * (cols - 1)) / cols
    board_h = rows * cell + 4 * (rows - 1) + 16
    fits = board_h <= height - BRAND - HEADER - 2 * 12
    return cell, cell + 4, fits


def reflection_cell(width: int, height: int) -> float:
    avail_h = height - BRAND - HEADER - MAIN_PY - 60
    return min(width - 2 * 4, avail_h, 44 * REM) / 12


def cmd_layout() -> None:
    print("## 既存ゲームの最大盤面のマス幅（px）")
    print("| 端末 | タクズ 8×8 | 一筆 8×8 | ブリッジ 10×10 | リフレクション 10×10 | マインスイーパー 12列（間隔） | マインスイーパー 10列（間隔） |")
    print("|---|---|---|---|---|---|---|")
    for name, w, h in VIEWPORTS:
        m12 = minesweeper_cell(w, h, 12, 16)
        m10 = minesweeper_cell(w, h, 10, 14)
        print(
            f"| {name} {w}×{h} | {takuzu_cell(w, h):.1f} | {hitofude_cell(w, h):.1f} | {bridges_cell(w, h):.1f} | "
            f"{reflection_cell(w, h):.1f} | {m12[0]:.1f}（{m12[1]:.1f}）{'' if m12[2] else '!'} | "
            f"{m10[0]:.1f}（{m10[1]:.1f}）{'' if m10[2] else '!'} |"
        )
    print("! はマインスイーパーの最大行数が画面に収まらない。")
    print()
    for side in (8, 12, 16):
        print(f"## ぬりかべの正方形の盤面のマス幅（px、左右の余白 {side}px）")
        sizes = list(range(7, 21))
        print("| 端末 | 盤面の幅×高さ | " + " | ".join(f"{n}×{n}" for n in sizes) + " |")
        print("|---|---|" + "---|" * len(sizes))
        for name, w, h in VIEWPORTS:
            aw, ah = board_area(w, h, side)
            cells = []
            for n in sizes:
                c, by_h = nurikabe_cell(w, h, n, n, side)
                cells.append(f"{c:.1f}{'*' if by_h else ''}")
            print(f"| {name} {w}×{h} | {aw:.0f}×{ah:.0f} | " + " | ".join(cells) + " |")
        print("* は高さで決まった値。")
        print()
    for side in (12, 16):
        print(f"## 押せるマスの目安ごとの、全体を一画面に置ける最大の列数と、そのときの最大の行数（左右の余白 {side}px）")
        print("| 端末 | 目安 | 最大の列数 | そのマス幅 | その列数で入る最大の行数 | 正方形の最大 |")
        print("|---|---|---|---|---|---|")
        for name, w, h in VIEWPORTS:
            aw, ah = board_area(w, h, side)
            for floor in FLOORS:
                cols = math.floor(aw / floor)
                c = aw / cols
                rows = math.floor(ah / c)
                sq = max(n for n in range(1, 40) if nurikabe_cell(w, h, n, n, side)[0] >= floor)
                print(f"| {name} {w}×{h} | {floor}px | {cols} | {c:.1f} | {rows} | {sq}×{sq} |")
        print()
    shapes = [(10, 10), (10, 11), (10, 12), (10, 13), (12, 12), (12, 13), (12, 14), (12, 15), (13, 13), (14, 14)]
    for side in (12, 16):
        print(f"## 縦長の盤面（列×行）のマス幅（左右の余白 {side}px）")
        print("| 端末 | " + " | ".join(f"{c}×{r}" for c, r in shapes) + " |")
        print("|---|" + "---|" * len(shapes))
        for name, w, h in VIEWPORTS:
            row = []
            for c, r in shapes:
                cell, by_h = nurikabe_cell(w, h, c, r, side)
                row.append(f"{cell:.1f}{'*' if by_h else ''}")
            print(f"| {name} {w}×{h} | " + " | ".join(row) + " |")
        print("* は高さで決まった値（幅だけならもっと大きくできる）。")
        print()


# ---------------------------------------------------------------- 押す・なぞる操作の手ぶれの模擬


def tap_hit_rate(cell: float, sigma: float) -> float:
    """マスの中心を狙い、x・y に独立な正規分布 N(0, σ) のぶれが乗るときに、そのマスに入る確率。"""
    one_axis = math.erf((cell / 2) / (sigma * math.sqrt(2)))
    return one_axis * one_axis


def drag_clean_rate(
    cell: float,
    length: int,
    bias_sigma: float,
    jitter_sigma: float,
    trials: int,
    rng: random.Random,
    inset: float = 0.0,
) -> float:
    """1行を length マスなぞるとき、指がほかの行のマスに一度も入らない割合。

    横ずれは、なぞり全体に一定のずれ N(0, bias_sigma) と、1/4マスごとの点に独立なぶれ N(0, jitter_sigma) の和とする。
    inset は、隣のマスへ移ったとみなすのに縁を越えて入る深さ（マス幅に対する割合。一筆パズルの CELL_SWITCH_INSET は 0.15）。
    """
    clean = 0
    samples = length * 4
    for _ in range(trials):
        bias = rng.gauss(0, bias_sigma)
        ok = True
        for _ in range(samples):
            if abs(bias + rng.gauss(0, jitter_sigma)) > cell * (0.5 + inset):
                ok = False
                break
        if ok:
            clean += 1
    return clean / trials


def cmd_taps() -> None:
    rng = random.Random(20261212)
    cells = [24.0, 24.5, 26.4, 28.6, 30.1, 34.3, 36.1, 40.9]
    print("## 押す操作で狙ったマスに入る確率（マスの中心を狙う、x・y に独立な正規分布のぶれ）")
    print("| マス幅 px | σ=4 | σ=6 | σ=8 |")
    print("|---|---|---|---|")
    for c in cells:
        print(f"| {c} | " + " | ".join(f"{tap_hit_rate(c, s) * 100:.1f}%" for s in (4, 6, 8)) + " |")
    print()
    for inset in (0.0, 0.15):
        print(
            f"## 1行を5マスなぞって、ほかの行のマスに入らない割合（模擬 2000回、seed 20261212、"
            f"隣へ移る深さ {inset} マス）"
        )
        print("| マス幅 px | ずれ σ4・ぶれ σ2 | ずれ σ6・ぶれ σ2 | ずれ σ8・ぶれ σ3 |")
        print("|---|---|---|---|")
        for c in cells:
            rates = [
                drag_clean_rate(c, 5, b, j, 2000, rng, inset)
                for b, j in ((4, 2), (6, 2), (8, 3))
            ]
            print(f"| {c} | " + " | ".join(f"{r * 100:.1f}%" for r in rates) + " |")
        print()


# ---------------------------------------------------------------- 規則を満たす盤面の生成と印の押す回数

DIRS = ((0, 1), (1, 0), (0, -1), (-1, 0))


def sea_connected(grid: list[list[int]], n_rows: int, n_cols: int) -> bool:
    """grid の 0 は海、1 以上は島の番号。海が1つにつながっているか。"""
    start = None
    total = 0
    for r in range(n_rows):
        for c in range(n_cols):
            if grid[r][c] == 0:
                total += 1
                if start is None:
                    start = (r, c)
    if start is None:
        return False
    seen = {start}
    stack = [start]
    while stack:
        r, c = stack.pop()
        for dr, dc in DIRS:
            nr, nc = r + dr, c + dc
            if 0 <= nr < n_rows and 0 <= nc < n_cols and grid[nr][nc] == 0 and (nr, nc) not in seen:
                seen.add((nr, nc))
                stack.append((nr, nc))
    return len(seen) == total


def sea_blocks(grid: list[list[int]], n_rows: int, n_cols: int) -> list[tuple[int, int]]:
    return [
        (r, c)
        for r in range(n_rows - 1)
        for c in range(n_cols - 1)
        if grid[r][c] == 0 and grid[r + 1][c] == 0 and grid[r][c + 1] == 0 and grid[r + 1][c + 1] == 0
    ]


def generate_solution(
    n: int, max_island: int, extend_bias: float, rng: random.Random
) -> list[list[int]] | None:
    """全部海から始め、海の2×2を崩すように島のマスを足していく。規則を満たす完成盤面を返す（一意解かは見ない）。

    extend_bias の割合で、2×2 の中の既存の島に接するマスを先に試す（島を伸ばす）。残りは順番を混ぜて試す。
    """
    grid = [[0] * n for _ in range(n)]
    sizes: dict[int, int] = {}
    next_id = 1

    def touches_island(cell: tuple[int, int]) -> bool:
        r, c = cell
        return any(
            0 <= r + dr < n and 0 <= c + dc < n and grid[r + dr][c + dc] != 0 for dr, dc in DIRS
        )

    for _ in range(n * n * 4):
        blocks = sea_blocks(grid, n, n)
        if not blocks:
            return grid
        r0, c0 = rng.choice(blocks)
        candidates = [(r0, c0), (r0 + 1, c0), (r0, c0 + 1), (r0 + 1, c0 + 1)]
        rng.shuffle(candidates)
        if rng.random() < extend_bias:
            candidates.sort(key=lambda cell: not touches_island(cell))
        for r, c in candidates:
            neighbors = {
                grid[r + dr][c + dc]
                for dr, dc in DIRS
                if 0 <= r + dr < n and 0 <= c + dc < n and grid[r + dr][c + dc] != 0
            }
            if len(neighbors) > 1:
                continue
            if neighbors:
                island = next(iter(neighbors))
                if sizes[island] >= max_island:
                    continue
            else:
                island = next_id
            grid[r][c] = island
            if not sea_connected(grid, n, n):
                grid[r][c] = 0
                continue
            if island == next_id:
                sizes[island] = 1
                next_id += 1
            else:
                sizes[island] += 1
            break
    return None


def cmd_marks(boards: int, extend_bias: float) -> None:
    rng = random.Random(20261212)
    print(
        f"## 規則を満たす完成盤面での海・島のマスの割合（盤面ごとに {boards} 問、seed 20261212、"
        f"島の大きさの上限は盤の一辺、島を伸ばす割合 {extend_bias}）"
    )
    print("| 盤面 | 海 | 数字のマス | 数字の無い島のマス | 島の数（中央値） | 島の大きさ（中央値・最大） |")
    print("|---|---|---|---|---|---|")
    results: dict[int, list[tuple[int, int, int]]] = {}
    for n in (7, 10, 12):
        rows: list[tuple[int, int, int]] = []
        island_counts: list[int] = []
        island_sizes: list[int] = []
        while len(rows) < boards:
            grid = generate_solution(n, n, extend_bias, rng)
            if grid is None:
                continue
            flat = [v for row in grid for v in row]
            sea = flat.count(0)
            ids = {v for v in flat if v != 0}
            clue = len(ids)
            rows.append((sea, clue, n * n - sea - clue))
            island_counts.append(clue)
            island_sizes.extend(flat.count(i) for i in ids)
        results[n] = rows
        total = n * n
        print(
            f"| {n}×{n} | {statistics.mean(r[0] for r in rows) / total * 100:.0f}% | "
            f"{statistics.mean(r[1] for r in rows) / total * 100:.0f}% | "
            f"{statistics.mean(r[2] for r in rows) / total * 100:.0f}% | "
            f"{statistics.median(island_counts):.0f} | "
            f"{statistics.median(island_sizes):.0f}・{max(island_sizes)} |"
        )
    print()
    print("## 1マスずつ押して解き切るときの押す回数（平均）")
    print("切り替えは「印へ切り替えて戻す」1往復を 2回と数え、往復の回数 k を変えて示す。")
    print("| 盤面 | 海だけ（どの案も同じ） | 海と印を全部・順番（海→印→空白） | 海と印を全部・切り替え k=5 | k=10 | k=20 | 切り替えが順番より少なくなる往復の回数 |")
    print("|---|---|---|---|---|---|---|")
    for n, rows in results.items():
        sea = statistics.mean(r[0] for r in rows)
        dots = statistics.mean(r[2] for r in rows)
        cycle = sea + 2 * dots
        toggles = [sea + dots + 2 * k for k in (5, 10, 20)]
        breakeven = dots / 2
        print(
            f"| {n}×{n} | {sea:.0f} | {cycle:.0f} | " + " | ".join(f"{t:.0f}" for t in toggles) + f" | {breakeven:.1f} 往復未満 |"
        )


def cmd_corrections() -> None:
    """切り替えの案は、押すと今の切り替えの状態（海か印）と空白を行き来し、もう一方の状態のマスは今の状態に置き換わるとする。"""
    print("## 1マスの間違いを直す押す回数（切り替えの往復も数える）")
    print("| 直したいこと | 順番（海→印→空白） | 切り替え・海を選んでいるとき | 切り替え・印を選んでいるとき |")
    print("|---|---|---|---|")
    print("| 海を島に直す（印にする） | 1 | 3（切り替え・押す・戻す） | 1 |")
    print("| 海を空白に戻す | 2 | 1 | 2（印に置き換え・空白） |")
    print("| 印を海に直す | 2 | 1 | 3 |")
    print("| 印を空白に戻す | 1 | 2（海に置き換え・空白） | 1 |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["layout", "taps", "marks", "all"])
    parser.add_argument("--boards", type=int, default=100)
    args = parser.parse_args()
    if args.command in ("layout", "all"):
        cmd_layout()
        print()
    if args.command in ("taps", "all"):
        cmd_taps()
        print()
    if args.command in ("marks", "all"):
        for extend_bias in (0.0, 0.9):
            cmd_marks(args.boards, extend_bias)
            print()
        cmd_corrections()


if __name__ == "__main__":
    main()
