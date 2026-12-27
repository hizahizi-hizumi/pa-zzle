"""戦艦パズル（fleet-puzzle）スマホ操作の調査。

プレイ画面の骨格（Tailwind のクラスと定数）からマスと数字の大きさを計算し、手ぶれの模型で押し間違い・なぞり間違いを、
でたらめに置いた船で操作の回数を数える。標準ライブラリだけで動き、seed は固定。
browser だけは、骨格をまねた使い捨ての HTML を Playwright（node）で開いて確かめる。

    python3 fleet_puzzle_mobile.py layout    # マスの大きさ・一画面に収まる上限・船の一覧の高さ・縦長の盤面
    python3 fleet_puzzle_mobile.py scroll    # 拡大やスクロールを使うとき、一度に見える範囲
    python3 fleet_puzzle_mobile.py slips     # 手ぶれ: タップ・数字・なぞり
    python3 fleet_puzzle_mobile.py ops       # 操作の方法ごとの回数と、海を塗る途中の船
    python3 fleet_puzzle_mobile.py browser   # 収まりと、なぞりとスクロールの競合（Playwright が要る）
    python3 fleet_puzzle_mobile.py all

前提（コードから読んだ値。rem は 16px）
- 端末は scripts/screen-check-devices.cjs。Playwright 1.63.0 の定義で iPhone 6 は 375×667、iPhone 16 は 393×659。
  320×568 は frontend/src/index.css の min-w-[320px] に合わせた参考。
- プレイ画面の縦の並びは、ブランドの帯 28px、見出し 72px、main（上下 8px の余白）、footer 112px、下端の面 12px
  （GamePlayFrame・BrandIdentityHeader・PlayHeader・LightUpPlay・BrowserBottomSurface）。
  footer 112px は、橋をかけろと同じく上の 48px の行と、待ったの 56px の行と、下の余白 8px に分けて使える。
- 船の数・盤面の大きさ・数字の列の幅は比べるための条件で、採用の決定ではない。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import statistics
import subprocess
import tempfile

BRAND, HEADER, BOTTOM, FOOTER, FOOTER_ROW = 28, 72, 12, 112, 48
MAIN_PX, MAIN_PY, FRAME = 12, 8, 2
HEAD = 0.8  # 数字の列・行の太さ（マスの辺に対する比）

DEVICES = [
    ("iPhone 6 相当", 375, 667),
    ("iPhone 16 相当", 393, 659),
    ("320×568（参考）", 320, 568),
]

# 比べるための船の一覧。k 型は「長さ i の船が k+1-i 隻」。
FLEETS = {
    "3型（6隻10マス）": [3, 2, 2, 1, 1, 1],
    "4型（10隻20マス）": [4, 3, 3, 2, 2, 2, 1, 1, 1, 1],
    "5型（15隻35マス）": [5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 1, 1],
}

# 既存ゲームの最大盤面のマス（px）。美術館の調査の light_up_mobile.py と同じ式。
def existing(w: int, h: int) -> dict[str, float]:
    ch = h - BRAND - HEADER - BOTTOM - 16
    return {
        "マインスイーパー12列": (min(w - 16, 512) - 16 - 44) / 12,
        "リフレクション10×10": min(w - 8, ch - 60) / 12,
        "橋をかけろ10×10": min(w - 16, ch - FOOTER) / 10.4,
        "美術館10×10": (min(w - 24, ch - FOOTER) - 4) / 10,
        "ナンプレ9×9": (min(0.96 * w, h - 192) - 4) / 9,
        "タクズ8×8": (min(w - 24, ch - FOOTER) - 28) / 8,
    }


def main_height(h: int, footer: int = FOOTER) -> int:
    return h - BRAND - HEADER - BOTTOM - 2 * MAIN_PY - footer


def cell_size(w: int, h: int, cols: int, rows: int, head: float = HEAD, px: int = MAIN_PX, extra: float = 0) -> tuple[float, str]:
    """数字を左と上に置いた図を main に収めたマスの辺。extra は main の中で一覧などが取る高さ。"""
    by_w = (w - 2 * px - 2 * FRAME) / (cols + head)
    by_h = (main_height(h) - 2 * FRAME - extra) / (rows + head)
    return (by_w, "幅") if by_w <= by_h else (by_h, "高さ")


def list_rows(fleet: list[int], width: float, unit: int, gap: int = 8) -> int:
    rows, x = 1, 0.0
    for length in fleet:
        need = length * unit
        if x and x + gap + need > width:
            rows, x = rows + 1, need
        else:
            x += need + (gap if x else 0)
    return rows


def list_height(fleet: list[int], width: float, unit: int, row_gap: int = 6) -> int:
    n = list_rows(fleet, width, unit)
    return n * unit + (n - 1) * row_gap


def grouped_width(fleet: list[int], unit: int, count_w: int = 20, gap: int = 12) -> int:
    lengths = sorted(set(fleet))
    return sum(k * unit + count_w for k in lengths) + gap * (len(lengths) - 1)


def table(head: list[str], rows: list[list[str]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(row) + " |")
    print()


def cmd_layout() -> None:
    print("## 既存ゲームの最大盤面のマス（px）")
    names = list(existing(375, 667))
    table(["端末", *names], [[d, *(f"{existing(w, h)[n]:.1f}" for n in names)] for d, w, h in DEVICES])

    sizes = range(5, 17)
    print(f"## 正方形の盤面のマス（px）。main px-3・数字の太さ {HEAD} マス・footer 112（一覧は footer の 48px の行）")
    table(["端末", *(f"{n}×{n}" for n in sizes)],
          [[d, *(f"{c:.1f}{'' if by == '幅' else '(高)'}" for c, by in (cell_size(w, h, n, n) for n in sizes))] for d, w, h in DEVICES])

    print("## 数字の太さと左右の余白を変えたときのマス（px）: iPhone 6 相当")
    rows = []
    for head in (0.6, 0.8, 1.0):
        for px in (8, 12):
            rows.append([f"{head}", f"{px}", *(f"{cell_size(375, 667, n, n, head, px)[0]:.1f}" for n in (8, 10, 11, 12, 13))])
    table(["数字の太さ（マス）", "左右の余白", "8×8", "10×10", "11×11", "12×12", "13×13"], rows)

    print("## マスの辺の下限ごとの、一画面に収まる正方形の上限")
    limits = [("44", 44.0), ("36", 36.0), ("32", 32.0), ("リフレクション10×10 と同じ", None), ("28", 28.0), ("マインスイーパー12列と同じ", -1.0), ("24", 24.0)]
    rows = []
    for d, w, h in DEVICES:
        ex = existing(w, h)
        out = [d]
        for _, lim in limits:
            t = ex["リフレクション10×10"] if lim is None else ex["マインスイーパー12列"] if lim < 0 else lim
            n = 1
            while cell_size(w, h, n + 1, n + 1)[0] >= t:
                n += 1
            out.append(f"{n}×{n}")
        rows.append(out)
    table(["端末", *(name for name, _ in limits)], rows)

    print("## 船の一覧の高さ（px）。1隻ずつ並べる形（u は1マス分の幅、段の間 6px）と、長さごとに1隻＋数字の形の幅")
    rows = []
    for name, fleet in FLEETS.items():
        for unit in (10, 12, 14, 16):
            out = [name, str(unit)]
            for _, w, _ in DEVICES:
                width = w - 2 * MAIN_PX
                out.append(f"{list_rows(fleet, width, unit)}段 {list_height(fleet, width, unit)}")
            out.append(str(grouped_width(fleet, unit)))
            rows.append(out)
    table(["一覧", "u", *(d for d, _, _ in DEVICES), "長さごとの形の幅"], rows)

    print("## main の縦の余り（px）: マスを幅で決めたまま、一覧が main の中で使える高さ")
    table(["端末", *(f"{n}×{n}" for n in (6, 8, 10, 12))],
          [[d, *(f"{main_height(h) - 2 * FRAME - (n + HEAD) * (w - 2 * MAIN_PX - 2 * FRAME) / (n + HEAD):.0f}" for n in (6, 8, 10, 12))] for d, w, h in DEVICES])

    print("## 一覧を main の中（盤面の上か下）に置いたときの 10×10 / 12×12 のマス（px）")
    rows = []
    for extra in (0, 48, 64, 80, 96):
        rows.append([str(extra), *(" / ".join(f"{c:.1f}{'' if by == '幅' else '(高)'}" for c, by in (cell_size(w, h, n, n, extra=extra) for n in (10, 12))) for _, w, h in DEVICES)])
    table(["一覧が取る高さ", *(d for d, _, _ in DEVICES)], rows)

    print("## 縦長の盤面: 列数ごとに、幅で決まるマスのまま入る行数の上限（一覧は footer の行）")
    rows = []
    for cols in range(6, 14):
        out = [f"{cols}列"]
        for _, w, h in DEVICES:
            r = 1
            while cell_size(w, h, cols, r + 1)[1] == "幅":
                r += 1
            out.append(f"{cell_size(w, h, cols, r)[0]:.1f}px・{r}行")
        rows.append(out)
    table(["列", *(d for d, _, _ in DEVICES)], rows)


def cmd_scroll() -> None:
    print("## 拡大したとき一度に見える列×行（数字は左と上に固定、一覧は footer の行）")
    rows = []
    for n in (11, 12, 13, 14, 15, 16, 18, 20):
        out = [f"{n}×{n}"]
        for _, w, h in DEVICES[:2]:
            whole = cell_size(w, h, n, n)[0]
            for target in (28, 32):
                cols = min(n, (w - 2 * MAIN_PX - 2 * FRAME) / target - HEAD)
                rws = min(n, (main_height(h) - 2 * FRAME) / target - HEAD)
                out.append(f"全体 {whole:.1f} → {target}px（{target / whole:.2f}倍）: {cols:.1f}×{rws:.1f}（{cols * rws / n / n * 100:.0f}%）")
        rows.append(out)
    table(["盤面", "iPhone 6 相当・28px", "iPhone 6 相当・32px", "iPhone 16 相当・28px", "iPhone 16 相当・32px"], rows)


# ---------------------------------------------------------------- 手ぶれ


def p_axis(half: float, sigma: float) -> float:
    return math.erf(half / (sigma * math.sqrt(2)))


def cell_at(x: float, side: float) -> int:
    return math.floor(x / side)


def drag_result(side: float, length: int, sigma: float, mode: str, rng: random.Random) -> str:
    """横に length マスをなぞる。両端のマスの中心を狙い、始点と終点が独立に σ ぶれ、途中は直線＋1px の揺れ。"""
    x0, y0 = side / 2 + rng.gauss(0, sigma), side / 2 + rng.gauss(0, sigma)
    x1, y1 = (length - 0.5) * side + rng.gauss(0, sigma), side / 2 + rng.gauss(0, sigma)
    steps = max(8, length * 4)
    cur = (cell_at(x0, side), cell_at(y0, side))
    if cur != (0, 0):
        return "始点違い"
    painted = {cur}
    for i in range(1, steps + 1):
        t = i / steps
        jitter = 1.0 if i < steps else 0.0
        x = x0 + (x1 - x0) * t + rng.gauss(0, jitter)
        y = y0 + (y1 - y0) * t + rng.gauss(0, jitter)
        cx, cy = cell_at(x, side), cell_at(y, side)
        if mode == "行に固定":
            cy = 0
        elif mode == "境目に0.15マスの遊び":
            if cx != cur[0] and min(x / side - cx, cx + 1 - x / side) < 0.15 and abs(cx - cur[0]) == 1:
                cx = cur[0]
            if cy != cur[1] and min(y / side - cy, cy + 1 - y / side) < 0.15 and abs(cy - cur[1]) == 1:
                cy = cur[1]
        cur = (cx, cy)
        painted.add(cur)
    if any(cy != 0 for _, cy in painted):
        return "隣の行を塗る"
    last = max(cx for cx, _ in painted)
    if last > length - 1:
        return "行きすぎ"
    if last < length - 1:
        return "足りない"
    return "狙いどおり"


def cmd_slips(trials: int, seed: int) -> None:
    rng = random.Random(seed)
    sides = [("8×8", 8), ("10×10", 10), ("11×11", 11), ("12×12", 12), ("13×13", 13), ("15×15", 15)]
    print("## タップがマスに入る確率（中心を狙う。x・y 独立の正規分布 σ4 / σ8px）: iPhone 6 相当")
    rows = []
    for name, n in sides:
        c = cell_size(375, 667, n, n)[0]
        rows.append([name, f"{c:.1f}", *(f"{p_axis(c / 2, s) ** 2 * 100:.1f}%" for s in (4, 8))])
    for name in ("リフレクション10×10", "マインスイーパー12列"):
        c = existing(375, 667)[name]
        rows.append([name, f"{c:.1f}", *(f"{p_axis(c / 2, s) ** 2 * 100:.1f}%" for s in (4, 8))])
    table(["盤面", "マス", "σ4", "σ8"], rows)

    print("## 左の数字を押したとき（数字の枠の中心を狙う、σ8）: 当たり / 上下の別の数字 / 盤面のマスへ外れる。外側の余白 12px も押せる範囲に足す")
    rows = []
    for name, n in sides:
        c = cell_size(375, 667, n, n)[0]
        for head in (0.6, 0.8, 1.0):
            c = cell_size(375, 667, n, n, head)[0]
            half_w = head * c / 2
            to_cell = (1 - p_axis(half_w, 8)) / 2
            along = p_axis(c / 2, 8)
            outer = (p_axis(half_w + MAIN_PX, 8) - p_axis(half_w, 8)) / 2
            hit_x = p_axis(half_w, 8) + outer
            rows.append([name, str(head), f"{head * c:.1f}×{c:.1f}", f"{hit_x * along * 100:.1f}%", f"{hit_x * (1 - along) * 100:.1f}%", f"{to_cell * 100:.1f}%"])
    table(["盤面", "数字の太さ", "枠（幅×高さ px）", "当たり", "別の数字", "盤面のマス"], rows)

    print(f"## タップのつもりの指が滑って、隣のマスまで塗る割合（始点は σ8 で狙って当たったもの、滑りは x・y とも σ、{trials} 回）")
    rows = []
    for name, n in sides:
        c = cell_size(375, 667, n, n)[0]
        out = [name, f"{c:.1f}"]
        for slide in (2, 4):
            for rule in ("境目を越えたら", "0.15マス入ったら", "8px 動き境目を越えたら"):
                bad = tot = 0
                while tot < trials:
                    x, y = c / 2 + rng.gauss(0, 8), c / 2 + rng.gauss(0, 8)
                    if not (0 <= x < c and 0 <= y < c):
                        continue
                    tot += 1
                    dx, dy = rng.gauss(0, slide), rng.gauss(0, slide)
                    ex, ey = x + dx, y + dy
                    over = max(-ex, ex - c, -ey, ey - c)
                    bad += over > (0.15 * c if rule.startswith("0.15") else 0) and (not rule.startswith("8px") or math.hypot(dx, dy) >= 8)
                out.append(f"{bad / tot * 100:.1f}%")
        rows.append(out)
    table(["盤面", "マス", "滑り2・境目", "滑り2・0.15マス", "滑り2・8px", "滑り4・境目", "滑り4・0.15マス", "滑り4・8px"], rows)

    print(f"## 横に5マスなぞったときの結果（始点と終点が独立に σ ぶれる、{trials} 回）")
    rows = []
    outcomes = ["狙いどおり", "始点違い", "隣の行を塗る", "行きすぎ", "足りない"]
    for name, n in sides:
        c = cell_size(375, 667, n, n)[0]
        for sigma in (4, 8):
            for mode in ("固定なし", "境目に0.15マスの遊び", "行に固定"):
                got = [drag_result(c, 5, sigma, mode, rng) for _ in range(trials)]
                rows.append([name, f"σ{sigma}", mode, *(f"{got.count(o) / trials * 100:.1f}%" for o in outcomes)])
    table(["盤面", "ぶれ", "なぞりの扱い", *outcomes], rows)

    print("## 端の列のマスの中心から画面の端までの距離（px）")
    rows = []
    for d, w, h in DEVICES[:2]:
        for n in (8, 10, 12):
            c = cell_size(w, h, n, n)[0]
            rows.append([d, f"{n}×{n}", f"{MAIN_PX + FRAME + (HEAD + 0.5) * c:.0f}", f"{MAIN_PX + FRAME + 0.5 * c:.0f}"])
    table(["端末", "盤面", "左の列（数字の分だけ内側）", "右の列"], rows)


# ---------------------------------------------------------------- 操作の回数

Cell = tuple[int, int]


def place(n: int, fleet: list[int], rng: random.Random) -> list[list[Cell]]:
    while True:
        used: set[Cell] = set()
        ships: list[list[Cell]] = []
        for length in fleet:
            for _ in range(200):
                horizontal = rng.random() < 0.5
                r = rng.randrange(n if horizontal else n - length + 1)
                c = rng.randrange(n - length + 1 if horizontal else n)
                cells = [(r, c + i) if horizontal else (r + i, c) for i in range(length)]
                if any((a + dr, b + dc) in used for a, b in cells for dr in (-1, 0, 1) for dc in (-1, 0, 1)):
                    continue
                used.update(cells)
                ships.append(cells)
                break
            else:
                break
        if len(ships) == len(fleet):
            return ships


def runs(cells: set[Cell], n: int) -> list[list[Cell]]:
    """まだ塗っていない海のかたまりを、長い順に縦か横の1本ずつ取り出す。"""
    left, out = set(cells), []
    while left:
        best: list[Cell] = []
        for r, c in sorted(left):
            for dr, dc in ((0, 1), (1, 0)):
                line = [(r, c)]
                while (line[-1][0] + dr, line[-1][1] + dc) in left:
                    line.append((line[-1][0] + dr, line[-1][1] + dc))
                if len(line) > len(best):
                    best = line
        out.append(best)
        left -= set(best)
    return out


def violates(ship_cells: set[Cell], x: Cell, row: list[int], col: list[int], longest: int) -> bool:
    r, c = x
    if any((r + a, c + b) in ship_cells for a in (-1, 1) for b in (-1, 1)):
        return True
    if sum(1 for s in ship_cells if s[0] == r) + 1 > row[r] or sum(1 for s in ship_cells if s[1] == c) + 1 > col[c]:
        return True
    for dr, dc in ((0, 1), (1, 0)):
        length = 1
        for sign in (-1, 1):
            a, b = r + sign * dr, c + sign * dc
            while (a, b) in ship_cells:
                length, a, b = length + 1, a + sign * dr, b + sign * dc
        if length > longest:
            return True
    return False


def play(n: int, fleet: list[int], givens: int, rng: random.Random) -> dict[str, float]:
    """船を1隻ずつでたらめな順に見つけ、そのつど周りの海を塗り、数字が合った行と列は数字を押す人を模す。

    初めに数字が 0 の行と列を押す。推理の順はまねていない。海を全部塗る人なので、海を塗る回数の上のほうを表す。
    """
    ships = place(n, fleet, rng)
    answer = {x for s in ships for x in s}
    row = [sum(1 for x in answer if x[0] == i) for i in range(n)]
    col = [sum(1 for x in answer if x[1] == i) for i in range(n)]
    known = set(rng.sample([(r, c) for r in range(n) for c in range(n)], givens))
    ship, sea = known & answer, known - answer
    hand_sea = number_press = strokes = stroke_cells = single = transient = ship_strokes = 0
    ship_taps = len(answer - known)

    def fill_numbers() -> None:
        nonlocal number_press
        for i in range(n):
            for line, total in (([(i, k) for k in range(n)], row[i]), ([(k, i) for k in range(n)], col[i])):
                blank = [x for x in line if x not in ship and x not in sea]
                if blank and sum(1 for x in line if x in ship) == total:
                    sea.update(blank)
                    number_press += 1

    fill_numbers()
    for s in rng.sample(ships, len(ships)):
        ship_strokes += bool(set(s) - ship)
        ship.update(s)
        around = {(a + dr, b + dc) for a, b in s for dr in (-1, 0, 1) for dc in (-1, 0, 1)}
        around = {x for x in around if 0 <= x[0] < n and 0 <= x[1] < n and x not in answer and x not in sea}
        fill_numbers()
        around -= sea
        for x in around:
            transient += violates(ship, x, row, col, max(fleet))
        for line in runs(around, n):
            strokes += 1
            stroke_cells += len(line)
            single += len(line) == 1
        hand_sea += len(around)
        sea |= around
        fill_numbers()
    all_sea = n * n - len(answer) - len(known - answer)
    return {
        "船のマス": ship_taps,
        "海のマス": all_sea,
        "タップだけ": ship_taps + 2 * all_sea,
        "数字": number_press,
        "手で塗る海": hand_sea,
        "タップ＋数字": ship_taps + 2 * hand_sea + number_press,
        "海の筋": strokes,
        "なぞり＋数字": ship_strokes + number_press + 2 * strokes,
        "途中の船の違反": transient,
    }


def cmd_ops(boards: int, seed: int) -> None:
    rng = random.Random(seed)
    conditions = [(6, "3型（6隻10マス）", 3), (8, "3型（6隻10マス）", 4), (10, "4型（10隻20マス）", 5), (12, "4型（10隻20マス）", 6), (12, "5型（15隻35マス）", 6), (13, "5型（15隻35マス）", 7)]
    print(f"## 操作の回数の中央値（{boards} 問、seed {seed}。でたらめに船を置き、海を全部塗る人）")
    print("海はタップなら2回（船 → 海）、なぞりなら「1回押して船にし、そこからなぞる」の2回と数える。塗らない人は船のマスの数だけ。")
    keys = ["船のマス", "海のマス", "タップだけ", "数字", "手で塗る海", "タップ＋数字", "海の筋", "なぞり＋数字"]
    rows = []
    for n, name, givens in conditions:
        res = [play(n, FLEETS[name], givens, rng) for _ in range(boards)]
        med = {k: statistics.median(r[k] for r in res) for k in keys}
        hand = sum(r["手で塗る海"] for r in res)
        rate = p_axis(cell_size(375, 667, n, n)[0] / 2, 8) ** 2
        rows.append([f"{n}×{n} {name}", *(f"{med[k]:g}" for k in keys), f"{sum(r['途中の船の違反'] for r in res) / hand * 100:.0f}%", f"{(1 - rate) * med['タップだけ']:.1f}", f"{(1 - rate) * med['タップ＋数字']:.1f}"])
    table(["条件", *keys, "途中の船が決まりに反する海", "外す回数σ8・タップだけ", "同・タップ＋数字"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<style>*{box-sizing:border-box}body{margin:0;font-family:sans-serif}
.s{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#eef}
.b{height:28px;flex:none}.h{height:72px;flex:none}.e{height:12px;flex:none}
main{flex:1;min-height:0;padding:8px 12px;display:flex;align-items:center;justify-content:center}
footer{height:112px;flex:none;padding:0 12px 8px;display:grid;grid-template-rows:48px 56px}
.l{display:flex;flex-wrap:wrap;gap:6px 8px;align-content:center;justify-content:center}.l i{display:block;background:#446}
.u{width:48px;height:48px;border-radius:50%;margin:auto;border:1px solid}
.w{border:2px solid;overflow:auto;position:relative}.g{display:grid;position:relative;user-select:none;-webkit-user-select:none}
.g div{border:.5px solid #99a;display:flex;align-items:center;justify-content:center;font-size:12px}.g .p{background:#446}</style>
<section class=s><div class=b></div><div class=h></div><main><div class=w><div class=g></div></div></main>
<footer><div class=l></div><button class=u></button></footer><div class=e></div></section>
<script>const C=__CONFIG__;const g=document.querySelector('.g'),w=document.querySelector('.w'),H=0.8;
const m=document.querySelector('main'),n=C.n,W=m.clientWidth-24,V=m.clientHeight-16;
const fit=Math.min((W-4)/(n+H),(V-4)/(n+H)),c=C.cell||fit;
w.style.width=Math.min(W,(n+H)*c+4)+'px';w.style.height=Math.min(V,(n+H)*c+4)+'px';if(!C.cell)w.style.overflow='hidden';
g.style.touchAction=C.touch;g.style.width=g.style.height=(n+H)*c+'px';
g.style.gridTemplate=`${H*c}px repeat(${n},${c}px)/${H*c}px repeat(${n},${c}px)`;
for(let i=0;i<(n+1)*(n+1);i++){const d=document.createElement('div');if(i&&(i<=n||i%(n+1)===0))d.textContent='3';d.dataset.i=i;g.append(d)}
for(const k of C.fleet){const i=document.createElement('i');i.style.cssText=`width:${k*C.unit}px;height:${C.unit}px`;document.querySelector('.l').append(i)}
window.log={cancel:0,cell:c};let on=false;const hit=e=>{const r=g.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/c-H),y=Math.floor((e.clientY-r.top)/c-H);
if(x>=0&&y>=0&&x<n&&y<n)g.children[(y+1)*(n+1)+x+1].classList.add('p')};
g.onpointerdown=e=>{on=true;hit(e)};g.onpointermove=e=>{if(on)hit(e)};g.onpointerup=()=>on=false;g.onpointercancel=()=>{on=false;log.cancel++};</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const {screenCheckContextOptions}=require(process.argv[2]);const jobs=JSON.parse(process.argv[3]);
(async()=>{const b=await chromium.launch();const out=[];for(const j of jobs){const x=await b.newContext(screenCheckContextOptions(j.device,devices));const p=await x.newPage();
const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto('file://'+j.file);
const r=await p.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)].map(e=>e.getBoundingClientRect());const f=document.querySelector('footer').getBoundingClientRect();
const inside=a=>a.left>=0&&a.top>=0&&a.right<=innerWidth&&a.bottom<=innerHeight;const l=q('.l i'),u=q('.u')[0],w=q('.w')[0];
return{vw:innerWidth,vh:innerHeight,cell:log.cell,board:inside(w),undo:inside(u),list:l.every(inside)&&l.every(a=>a.top>=f.top&&a.bottom<=f.top+48),
page:document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight}});
const s=await x.newCDPSession(p);const g=await p.evaluate(()=>{const r=document.querySelector('.w').getBoundingClientRect();return{x:r.left,y:r.top,c:log.cell}});
const at=(cx,cy)=>({x:g.x+2+(0.8+cx+0.5)*g.c,y:g.y+2+(0.8+cy+0.5)*g.c});
for(const[k,a,z]of[['h',[4,1],[0,1]],['v',[2,6],[2,2]]]){await p.evaluate(()=>{log.cancel=0;document.querySelectorAll('.p').forEach(e=>e.classList.remove('p'));document.querySelector('.w').scrollTo(0,0)});
const A=at(...a),Z=at(...z);await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[A]});
for(let i=1;i<=16;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:A.x+(Z.x-A.x)*i/16,y:A.y+(Z.y-A.y)*i/16}]});await p.waitForTimeout(16)}
await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(80);
r[k]=await p.evaluate(()=>{const w=document.querySelector('.w');return{painted:document.querySelectorAll('.p').length,cancel:log.cancel,scroll:[w.scrollLeft,w.scrollTop,scrollX,scrollY].map(Math.round)}})}
r.errors=errors;out.push(r);await x.close()}await b.close();console.log(JSON.stringify(out))})().catch(e=>{console.error(e);process.exit(1)});
"""


def cmd_browser() -> None:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), *[".."] * 5))
    devices_js = os.path.join(root, "scripts", "screen-check-devices.cjs")
    f4, f5 = FLEETS["4型（10隻20マス）"], FLEETS["5型（15隻35マス）"]
    cases = [
        ("一画面", dict(n=8, fleet=f4, unit=12, touch="none")),
        ("一画面", dict(n=10, fleet=f4, unit=12, touch="none")),
        ("一画面", dict(n=12, fleet=f5, unit=12, touch="none")),
        ("一画面", dict(n=10, fleet=f4, unit=12, touch="manipulation")),
        ("スクロール", dict(n=15, fleet=f5, unit=12, touch="none", cell=32)),
        ("スクロール", dict(n=15, fleet=f5, unit=12, touch="manipulation", cell=32)),
    ]
    with tempfile.TemporaryDirectory() as tmp:
        jobs, labels = [], []
        for i, (label, cfg) in enumerate(cases):
            path = os.path.join(tmp, f"{i}.html")
            with open(path, "w", encoding="utf-8") as f:
                f.write(PAGE.replace("__CONFIG__", json.dumps(cfg)))
            for device in ("iphone-6", "iphone-16"):
                jobs.append({"device": device, "file": path})
                labels.append((label, cfg, device))
        driver = os.path.join(tmp, "driver.cjs")
        with open(driver, "w", encoding="utf-8") as f:
            f.write(DRIVER)
        node_root = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True, check=True).stdout.strip()
        done = subprocess.run(["node", driver, devices_js, json.dumps(jobs)], capture_output=True, text=True, env={**os.environ, "NODE_PATH": node_root})
        if done.returncode:
            raise SystemExit(done.stderr)
    print("## 骨格をまねた HTML を Playwright で開いた結果（合成タッチで、横に5マス右から左、縦に5マス下から上へなぞる）")
    rows = []
    for (label, cfg, device), r in zip(labels, json.loads(done.stdout)):
        ok = lambda v: "収まる" if v else "はみ出す"
        rows.append([device, f"{r['vw']}×{r['vh']}", f"{label} {cfg['n']}×{cfg['n']}・{len(cfg['fleet'])}隻", cfg["touch"], f"{r['cell']:.1f}", f"{ok(r['board'])}/{ok(r['undo'])}/{ok(r['list'])}/{ok(r['page'])}",
                     *(f"{r[k]['painted']}マス・cancel {r[k]['cancel']}・送り {r[k]['scroll']}" for k in "hv"), str(len(r["errors"]))])
    table(["端末", "画面", "条件", "touch-action", "マス", "盤面/待った/一覧/ページ", "横のなぞり", "縦のなぞり", "エラー"], rows)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["layout", "scroll", "slips", "ops", "browser", "all"])
    p.add_argument("--trials", type=int, default=20000)
    p.add_argument("--boards", type=int, default=200)
    p.add_argument("--seed", type=int, default=20261223)
    a = p.parse_args()
    if a.cmd in ("layout", "all"):
        cmd_layout()
    if a.cmd in ("scroll", "all"):
        cmd_scroll()
    if a.cmd in ("slips", "all"):
        cmd_slips(a.trials, a.seed)
    if a.cmd in ("ops", "all"):
        cmd_ops(a.boards, a.seed)
    if a.cmd in ("browser", "all"):
        cmd_browser()


if __name__ == "__main__":
    main()
