"""美術館（light-up）スマホ操作の調査。

ブラウザは使わず、今のプレイ画面の骨格（Tailwind のクラスと定数）からマスの大きさを計算し、
問題を作って推理の手順をなぞり、印（・）の付け方ごとの手数と押し間違いの起きやすさを数える。標準ライブラリだけで動く。

    python3 docs/パズル/導入調査/美術館/調査コード/light_up_mobile.py layout   # 既存ゲームとの比較・マスの大きさ・一画面に収まる上限
    python3 docs/パズル/導入調査/美術館/調査コード/light_up_mobile.py taps     # 手ぶれでマスに入る確率
    python3 docs/パズル/導入調査/美術館/調査コード/light_up_mobile.py marks    # 印の付け方ごとの手数（問題を作って推理をなぞる）
    python3 docs/パズル/導入調査/美術館/調査コード/light_up_mobile.py all

前提（コードから読んだ値。rem は 16px、spacing 1 は 0.25rem=4px）
- 確かめる端末は docs/開発/画面レビュー手順.md の「端末」と scripts/screen-check-devices.cjs。
  Playwright（playwright-core 1.66.0 の端末定義）の iPhone 6 はビューポート 375×667・DPR 2、iPhone 16 は 393×659・DPR 3。
  320×568 は frontend/src/index.css の body の min-w-[320px] に合わせた参考。
- GamePlayFrame は fixed inset-0 overflow-hidden の縦の flex。上から BrandIdentityHeader compact 28px、
  PlayHeader h-[4.5rem]=72px、ゲームの main と footer、BrowserBottomSurface h-3=12px（solitaire_mobile.py と同じ）。
- 待ったの帯: footer grid h-28=112px（タクズ・一筆・橋をかけろ）。橋をかけろは h-12 の行（一言）と h-14 の行（待った）を重ねる。
- 既存ゲームの最大盤面の式は docs/パズル/導入調査/ソリティア/調査コード/solitaire_mobile.py を写した。
  リフレクションは main px-1 py-2、盤面の図は size+2 マス分（外周ヒント 0.8＋隙間 0.2 を両側。board-geometry.ts）、
  footer は手持ちの駒の帯で、高さは橋をかけろの調査の 60px（推測の値をそのまま使う）。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
import sys

REM = 16
BRAND = 28
HEADER = 72
BOTTOM_SURFACE = 12
FOOTER_STANDARD = 112
REFLECTION_FOOTER = 60

DEVICES: list[tuple[str, int, int]] = [
    ("iPhone 6 相当", 375, 667),
    ("iPhone 16 相当", 393, 659),
    ("320×568（最小幅の参考）", 320, 568),
]

# ---------------------------------------------------------------- 既存ゲームの最大盤面のマス（px）


def play_area(w: int, h: int, px: int, py: int, footer: int) -> tuple[float, float]:
    return w - 2 * px, h - BRAND - HEADER - 2 * py - footer - BOTTOM_SURFACE


def minesweeper_cell(w: int, h: int, cols: int, rows: int) -> tuple[float, bool]:
    side = min(w - 2 * 8, 32 * REM)
    cell = (side - 2 * 8 - 4 * (cols - 1)) / cols
    board_h = rows * cell + 4 * (rows - 1) + 2 * 8
    return cell, board_h <= h - BRAND - HEADER - 2 * 12 - BOTTOM_SURFACE


def nanpure_cell(w: int, h: int) -> float:
    side = min(0.96 * w, h - 12 * REM, 38 * REM)
    return (side - 2 * 2) / 9


def hitofude_cell(w: int, h: int, n: int = 8) -> float:
    cw, ch = play_area(w, h, 16, 8, FOOTER_STANDARD)
    return min(cw, ch, 40 * REM) / n


def takuzu_cell(w: int, h: int, n: int = 8) -> float:
    cw, ch = play_area(w, h, 12, 8, FOOTER_STANDARD)
    side = min(cw, ch, 42 * REM)
    return (side - 2 * 12 - 2 * 2) / n


def bridges_cell(w: int, h: int, n: int = 10) -> float:
    cw, ch = play_area(w, h, 8, 8, FOOTER_STANDARD)
    return min(cw, ch) / (n + 2 * 0.2)


def reflection_cell(w: int, h: int, n: int = 10) -> float:
    cw, ch = play_area(w, h, 4, 8, REFLECTION_FOOTER)
    return min(cw, ch, 44 * REM) / (n + 2)


def solitaire_card(w: int) -> float:
    return (w - 2 * 8 - 6 * 4) / 7


# ---------------------------------------------------------------- 美術館のマス（px）


def light_up_cell(
    w: int,
    h: int,
    cols: int,
    rows: int,
    *,
    px: int = 12,
    py: int = 8,
    frame: int = 2,
    footer: int = FOOTER_STANDARD,
) -> tuple[float, str]:
    """盤面を縦横比を保って main に収めたときのマスの辺と、どちらで決まったか。

    盤面の外枠は border-2（frame=2）とした。マスの間の線は外枠の内側に描く（タクズと同じ）とし、幅に足さない。
    """
    cw, ch = play_area(w, h, px, py, footer)
    by_w = (cw - 2 * frame) / cols
    by_h = (ch - 2 * frame) / rows
    return (by_w, "幅") if by_w <= by_h else (by_h, "高さ")


def max_square(w: int, h: int, threshold: float, **kw: int) -> int:
    n = 1
    while light_up_cell(w, h, n + 1, n + 1, **kw)[0] >= threshold:
        n += 1
    return n


def max_rows_width_bound(w: int, h: int, cols: int, **kw: int) -> int:
    """列数 cols のとき、幅で決まるマスの大きさのまま縦に入る行数の上限。"""
    rows = cols
    while light_up_cell(w, h, cols, rows + 1, **kw)[1] == "幅":
        rows += 1
    return rows


def cmd_layout() -> None:
    print("## 既存ゲームの最大盤面のマス（px）")
    head = ["端末", "マインスイーパー12列", "マインスイーパー10列", "ナンプレ9×9", "一筆8×8", "タクズ8×8", "橋をかけろ10×10", "リフレクション10×10", "ソリティア札の幅"]
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for name, w, h in DEVICES:
        c12, f12 = minesweeper_cell(w, h, 12, 16)
        c10, f10 = minesweeper_cell(w, h, 10, 14)
        row = [
            f"{name} {w}×{h}",
            f"{c12:.1f}{'' if f12 else '!'}",
            f"{c10:.1f}{'' if f10 else '!'}",
            f"{nanpure_cell(w, h):.1f}",
            f"{hitofude_cell(w, h):.1f}",
            f"{takuzu_cell(w, h):.1f}",
            f"{bridges_cell(w, h):.1f}",
            f"{reflection_cell(w, h):.1f}",
            f"{solitaire_card(w):.1f}",
        ]
        print("| " + " | ".join(row) + " |")
    print("! は最大行数（12列は16行、10列は14行）が縦に収まらない。")
    print()

    print("## 美術館の正方形の盤面のマス（px）: main px-3 py-2・外枠 2px・footer h-28（待った）")
    sizes = list(range(5, 15))
    print("| 端末 | " + " | ".join(f"{n}×{n}" for n in sizes) + " |")
    print("|" + "---|" * (len(sizes) + 1))
    for name, w, h in DEVICES:
        cells = []
        for n in sizes:
            c, by = light_up_cell(w, h, n, n)
            cells.append(f"{c:.1f}{'' if by == '幅' else '(高)'}")
        print(f"| {name} | " + " | ".join(cells) + " |")
    print("(高) は高さで決まる。")
    print()

    print("## 余白と枠を変えたときの 10×10 のマス（px）")
    variants = [
        ("px-3・枠2（タクズの main と同じ）", dict(px=12, frame=2)),
        ("px-2・枠2（橋をかけろの main と同じ）", dict(px=8, frame=2)),
        ("px-4・枠2（一筆の main と同じ）", dict(px=16, frame=2)),
        ("px-3・盤面の外側 p-3＋枠2（タクズの盤面と同じ）", dict(px=12, frame=14)),
    ]
    print("| 骨格 | " + " | ".join(name for name, _, _ in DEVICES) + " |")
    print("|" + "---|" * (len(DEVICES) + 1))
    for label, kw in variants:
        cells = [f"{light_up_cell(w, h, 10, 10, **kw)[0]:.1f}" for _, w, h in DEVICES]
        print(f"| {label} | " + " | ".join(cells) + " |")
    print()

    print("## 帯の高さを変えたときの 10×10 のマス（px）と、幅で決まるまま縦に入る行数（10列）")
    footers = [
        ("帯 112（待っただけ。タクズと同じ）", FOOTER_STANDARD),
        ("帯 112（切り替えを h-12 の行、待ったを h-14 の行。橋をかけろの並び）", FOOTER_STANDARD),
        ("帯 160（切り替えの行 48px を帯の上に足す）", FOOTER_STANDARD + 48),
        ("帯 64（待ったの丸だけ。ソリティアと同じ）", 64),
    ]
    print("| 帯 | " + " | ".join(name for name, _, _ in DEVICES) + " |")
    print("|" + "---|" * (len(DEVICES) + 1))
    for label, f in footers:
        cells = []
        for _, w, h in DEVICES:
            c, by = light_up_cell(w, h, 10, 10, footer=f)
            rows = max_rows_width_bound(w, h, 10, footer=f)
            cells.append(f"{c:.1f}{'' if by == '幅' else '(高)'} / {rows}行")
        print(f"| {label} | " + " | ".join(cells) + " |")
    print()

    print("## マスの辺の目安ごとに、一画面に収まる正方形の盤面の上限（帯 112）")
    thresholds = [44.0, 40.0, 36.0, 34.0, 32.0, 30.0, 28.0, 24.0]
    print("| 端末 | " + " | ".join(f"{t:.0f}px 以上" for t in thresholds) + " |")
    print("|" + "---|" * (len(thresholds) + 1))
    for name, w, h in DEVICES:
        cells = [f"{max_square(w, h, t)}×{max_square(w, h, t)}" for t in thresholds]
        print(f"| {name} | " + " | ".join(cells) + " |")
    print()
    for name, w, h in DEVICES:
        ms, _ = minesweeper_cell(w, h, 12, 16)
        n_ms = max_square(w, h, ms)
        n_ref = max_square(w, h, reflection_cell(w, h))
        print(
            f"{name}: マインスイーパー12列（{ms:.1f}px）以上を保つ上限 {n_ms}×{n_ms}、"
            f"リフレクション10×10（{reflection_cell(w, h):.1f}px）以上を保つ上限 {n_ref}×{n_ref}"
        )


# ---------------------------------------------------------------- 手ぶれでマスに入る確率


def p_inside(side: float, sigma: float) -> float:
    """マスの中心を狙い、x・y 独立の正規分布 N(0, σ²) でぶれたとき、マスの中に入る確率。"""
    one = math.erf((side / 2) / (sigma * math.sqrt(2)))
    return one * one


def cmd_taps() -> None:
    print("## 手ぶれでマスに入る確率（中心を狙う。σ は一筆パズル PoC・橋をかけろ・ソリティアの調査と同じ 4px と 8px）")
    print("| 端末 | 盤面 | マスの辺 | σ4 | σ8 |")
    print("|---|---|---|---|---|")
    for name, w, h in DEVICES:
        for label, side in (
            ("美術館 7×7", light_up_cell(w, h, 7, 7)[0]),
            ("美術館 10×10", light_up_cell(w, h, 10, 10)[0]),
            ("美術館 12×12", light_up_cell(w, h, 12, 12)[0]),
            ("タクズ 8×8", takuzu_cell(w, h)),
            ("リフレクション 10×10", reflection_cell(w, h)),
            ("マインスイーパー 12列（隙間 4px を含めない）", minesweeper_cell(w, h, 12, 16)[0]),
        ):
            print(f"| {name} | {label} | {side:.1f} | {p_inside(side, 4) * 100:.1f}% | {p_inside(side, 8) * 100:.1f}% |")


# ---------------------------------------------------------------- 問題を作る（認識合わせの見本の試算を写した）

Cell = tuple[int, int]


def sight(grid: list[list[str]]) -> dict[Cell, set[Cell]]:
    """白いマスごとに、そこに置いた電球が照らすマス（自分を含む）。"""
    rows, cols = len(grid), len(grid[0])
    out: dict[Cell, set[Cell]] = {}
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != ".":
                continue
            s = {(r, c)}
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                rr, cc = r + dr, c + dc
                while 0 <= rr < rows and 0 <= cc < cols and grid[rr][cc] == ".":
                    s.add((rr, cc))
                    rr += dr
                    cc += dc
            out[(r, c)] = s
    return out


def neighbours(grid: list[list[str]], r: int, c: int) -> list[Cell]:
    rows, cols = len(grid), len(grid[0])
    res = []
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        rr, cc = r + dr, c + dc
        if 0 <= rr < rows and 0 <= cc < cols and grid[rr][cc] == ".":
            res.append((rr, cc))
    return res


class Board:
    def __init__(self, grid: list[str]):
        self.grid = [list(row) for row in grid]
        self.seg = sight(self.grid)
        self.whites = list(self.seg)
        self.nums = [
            (r, c, int(ch), neighbours(self.grid, r, c))
            for r, row in enumerate(self.grid)
            for c, ch in enumerate(row)
            if ch.isdigit()
        ]
        self.num_of: dict[Cell, list[int]] = {w: [] for w in self.whites}
        for i, (_, _, _, ns) in enumerate(self.nums):
            for x in ns:
                self.num_of[x].append(i)


def lit_cells(b: Board, st: dict[Cell, int]) -> set[Cell]:
    lit: set[Cell] = set()
    for w, v in st.items():
        if v == 1:
            lit |= b.seg[w]
    return lit


def consistent(b: Board, st: dict[Cell, int]) -> bool:
    for _, _, n, ns in b.nums:
        bulbs = sum(1 for x in ns if st.get(x) == 1)
        unknown = sum(1 for x in ns if x not in st)
        if bulbs > n or bulbs + unknown < n:
            return False
    for w in b.whites:
        if st.get(w) == 1:
            if any(x != w and st.get(x) == 1 for x in b.seg[w]):
                return False
            continue
        if any(st.get(x) == 1 for x in b.seg[w]):
            continue
        if all(st.get(x) == 0 for x in b.seg[w]):
            return False
    return True


def propagate(b: Board, st: dict[Cell, int], log: list[tuple[str, Cell]] | None = None) -> bool:
    """易しい規則（照らされたマス・数字が満ちた・数字が残りを全部要る・候補が1つ）を繰り返す。

    log を渡すと、決めた順に (種類, マス) を足す。種類は "bulb"、"mark"（照らされていないのに電球が置けないと分かった）、
    "lit"（電球で照らされて置けなくなった。印は要らない）。
    """
    changed = True
    while changed:
        changed = False
        if not consistent(b, st):
            return False
        lit = lit_cells(b, st)
        for w in b.whites:
            if w not in st and w in lit:
                st[w] = 0
                if log is not None:
                    log.append(("lit", w))
                changed = True
        for _, _, n, ns in b.nums:
            bulbs = sum(1 for x in ns if st.get(x) == 1)
            und = [x for x in ns if x not in st]
            if und and bulbs == n:
                for x in und:
                    st[x] = 0
                    if log is not None:
                        log.append(("mark", x))
                changed = True
                break
            if und and bulbs + len(und) == n:
                for x in und:
                    st[x] = 1
                    if log is not None:
                        log.append(("bulb", x))
                changed = True
                break
        if changed:
            continue
        lit = lit_cells(b, st)
        for w in b.whites:
            if w in lit:
                continue
            cand = [x for x in b.seg[w] if x not in st]
            if len(cand) == 1:
                st[cand[0]] = 1
                if log is not None:
                    log.append(("bulb", cand[0]))
                changed = True
                break
    return consistent(b, st)


def count_solutions(b: Board, limit: int = 2) -> list[set[Cell]]:
    sols: list[set[Cell]] = []

    def rec(st: dict[Cell, int]) -> None:
        if len(sols) >= limit:
            return
        if not propagate(b, st):
            return
        und = [w for w in b.whites if w not in st]
        if not und:
            sols.append({w for w in b.whites if st[w] == 1})
            return
        lit = lit_cells(b, st)
        best = None
        for w in b.whites:
            if w in lit:
                continue
            cand = [x for x in b.seg[w] if x not in st]
            if best is None or len(cand) < len(best):
                best = cand
        if best is None:
            x = und[0]
            for v in (1, 0):
                s2 = dict(st)
                s2[x] = v
                rec(s2)
            return
        for i, x in enumerate(best):
            s2 = dict(st)
            s2[x] = 1
            for y in best[:i]:
                s2[y] = 0
            rec(s2)

    rec({})
    return sols


def make_problem(rows: int, cols: int, density: float, numfrac: float, rng: random.Random) -> list[str] | None:
    g = [["."] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            if rng.random() < density:
                g[r][c] = "#"
                g[rows - 1 - r][cols - 1 - c] = "#"
    seg = sight(g)
    if not seg:
        return None
    bulbs: set[Cell] = set()
    lit: set[Cell] = set()
    cells = list(seg)
    rng.shuffle(cells)
    for w in cells:
        if w not in lit:
            bulbs.add(w)
            lit |= seg[w]
    for r in range(rows):
        for c in range(cols):
            if g[r][c] == "#":
                g[r][c] = str(sum(1 for x in neighbours(g, r, c) if x in bulbs))
    if len(count_solutions(Board(["".join(x) for x in g]))) != 1:
        return None
    blacks = [(r, c) for r in range(rows) for c in range(cols) if g[r][c].isdigit()]
    rng.shuffle(blacks)
    target = int(len(blacks) * numfrac)
    removed = 0
    for r, c in blacks:
        if len(blacks) - removed <= target:
            break
        old = g[r][c]
        g[r][c] = "#"
        if len(count_solutions(Board(["".join(x) for x in g]))) == 1:
            removed += 1
        else:
            g[r][c] = old
    return ["".join(x) for x in g]


# ---------------------------------------------------------------- 推理をなぞって、置く電球と付ける印を数える


def trace(b: Board) -> tuple[list[tuple[str, Cell]], bool]:
    """人の推理に近い順で決めていく。易しい規則 → 1手の仮定（置くと矛盾 → 印、置かないと矛盾 → 電球）。

    1手の仮定でも進まなければ、推理だけでは解けないとして False を返す。
    """
    st: dict[Cell, int] = {}
    log: list[tuple[str, Cell]] = []
    while True:
        if not propagate(b, st, log):
            raise RuntimeError("矛盾")
        und = [w for w in b.whites if w not in st]
        if not und:
            return log, True
        progressed = False
        for x in und:
            s2 = dict(st)
            s2[x] = 1
            if not propagate(b, s2):
                st[x] = 0
                log.append(("mark", x))
                progressed = True
                break
            s3 = dict(st)
            s3[x] = 0
            if not propagate(b, s3):
                st[x] = 1
                log.append(("bulb", x))
                progressed = True
                break
        if not progressed:
            return log, False


def analyse(b: Board, log: list[tuple[str, Cell]]) -> dict[str, float]:
    """印を付ける人がなぞったときの、置き方ごとの手数と、切り替えの回数・一瞬の電球の影響。"""
    ops = [(k, x) for k, x in log if k in ("bulb", "mark")]
    bulbs = sum(1 for k, _ in ops if k == "bulb")
    marks = sum(1 for k, _ in ops if k == "mark")
    # 切り替え: 最初は電球の状態から始まるとし、種類が変わるたびに1回押す
    switches = 0
    mode = "bulb"
    for k, _ in ops:
        if k != mode:
            switches += 1
            mode = k
    # 電球 → 印 → 空白 の順に回すと、印を付けるときに一瞬電球が置かれる。そのときの見え方を数える
    st: dict[Cell, int] = {}
    transient_lit = []
    transient_red = 0
    for k, x in log:
        if k == "mark":
            lit = lit_cells(b, st)
            new_lit = len(b.seg[x] - lit)
            transient_lit.append(new_lit)
            for i in b.num_of[x]:
                _, _, n, ns = b.nums[i]
                if sum(1 for y in ns if st.get(y) == 1) + 1 > n:
                    transient_red += 1
                    break
        st[x] = 1 if k == "bulb" else 0
    return {
        "bulbs": bulbs,
        "marks": marks,
        "whites": len(b.whites),
        "switches": switches,
        "cycle_bulb_first": bulbs + 2 * marks,
        "cycle_mark_first": 2 * bulbs + marks,
        "mode_toggle": bulbs + marks + switches,
        "long_press": bulbs + marks,
        "transient_lit_mean": statistics.mean(transient_lit) if transient_lit else 0.0,
        "transient_red": transient_red,
    }


CONDITIONS = [
    # (名前, 行, 列, 黒の密度, 数字を残す割合)。難易度の観点の決定ではなく、比較のための仮の条件
    ("7×7 数字多め（L1 の見本の大きさ）", 7, 7, 0.20, 0.8),
    ("10×10 数字多め", 10, 10, 0.20, 0.8),
    ("10×10 数字少なめ（L5 の見本の大きさ）", 10, 10, 0.20, 0.4),
]


def cmd_marks(boards: int, seed: int) -> None:
    rng = random.Random(seed)
    print(f"## 印の付け方ごとの手数（seed {seed}、条件ごとに推理だけで解ける {boards} 問）")
    print("推理: 易しい規則と1手の仮定。印は「照らされていないのに電球を置けないと分かったマス」にだけ付ける人を模した。")
    print("印を付けない人の手数は、どの付け方でも電球の数と同じ（逆順の回し方だけ電球1つに2回）。")
    print()
    head = [
        "条件",
        "作った/推理で解けた",
        "白いマス",
        "電球",
        "印",
        "印/電球",
        "電球→印→空白",
        "印→電球→空白",
        "切り替え（手数に含む）",
        "長押し（手数・うち長押し）",
        "一瞬の電球で増える明るいマス",
        "一瞬の電球で数字が赤くなる印",
    ]
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for label, rows, cols, density, numfrac in CONDITIONS:
        results = []
        made = 0
        tries = 0
        while len(results) < boards and tries < boards * 40:
            tries += 1
            grid = make_problem(rows, cols, density, numfrac, rng)
            if grid is None:
                continue
            made += 1
            b = Board(grid)
            log, ok = trace(b)
            if not ok:
                continue
            results.append(analyse(b, log))

        def med(key: str) -> str:
            vals = [r[key] for r in results]
            return f"{statistics.median(vals):g}（{min(vals):g}〜{max(vals):g}）"

        ratio = [r["marks"] / r["bulbs"] for r in results]
        reds = sum(r["transient_red"] for r in results)
        total_marks = sum(r["marks"] for r in results)
        row = [
            label,
            f"{made}/{len(results)}",
            med("whites"),
            med("bulbs"),
            med("marks"),
            f"{statistics.median(ratio):.2f}",
            med("cycle_bulb_first"),
            med("cycle_mark_first"),
            f"{med('mode_toggle')}・切り替え {med('switches')}",
            f"{med('long_press')}・{med('marks')}",
            f"{statistics.mean(r['transient_lit_mean'] for r in results):.1f}",
            f"{reds}/{total_marks}（{reds / total_marks * 100:.0f}%）" if total_marks else "0",
        ]
        print("| " + " | ".join(row) + " |")
    print()
    print("手数は、なぞった推理の順に置き、印を付けた後で消さない（印はクリアの判定に関わらない）とした。")
    print("切り替えは、電球の状態から始め、続けて決めた物の種類が変わるたびに1回押すとした。")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["layout", "taps", "marks", "all"])
    p.add_argument("--boards", type=int, default=30)
    p.add_argument("--seed", type=int, default=20261212)
    a = p.parse_args()
    sys.setrecursionlimit(10000)
    if a.cmd in ("layout", "all"):
        cmd_layout()
        print()
    if a.cmd in ("taps", "all"):
        cmd_taps()
        print()
    if a.cmd in ("marks", "all"):
        cmd_marks(a.boards, a.seed)


if __name__ == "__main__":
    main()
