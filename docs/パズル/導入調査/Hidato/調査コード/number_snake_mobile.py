#!/usr/bin/env python3
"""Hidato（ゲーム ID number-snake）スマホ操作の調査コード。

    python3 <このファイル> existing  # 既存ゲームの押す所の大きさ
    python3 <このファイル> layout    # 盤面の大きさ × 数字の並べ方ごとのマスの大きさ
    python3 <このファイル> zoom      # 拡大・スクロールを使うときに一度に見える範囲
    python3 <このファイル> tray      # 数字の並べ方ごとの、次に置く数字を選ぶまでの手数
    python3 <このファイル> taps      # 押し間違いの割合（解析解）
    python3 <このファイル> trace     # なぞりの当たり判定の模擬
    python3 <このファイル> browser --out <一時ディレクトリ>  # Chromium での寸法・スクロール・見え方（node と Playwright が要る）
    python3 <このファイル> all       # browser 以外

標準ライブラリだけで書き、seed を固定する。並列は2プロセスまで。製品のコードはこのファイルに依存しない。

前提（コードから読んだ値。rem は 16px）
- 端末は docs/開発/画面レビュー手順.md の「端末」の2つ。大きさは Playwright の devices の値。
  320×568 は frontend/src/index.css の min-w-[320px] に合わせた参考で、高さは推測。
- GamePlayFrame は fixed inset-0 overflow-hidden の縦の flex。ブランドの帯 28、PlayHeader 72、下端の面 12 で 112px。
- main は px-4 py-2（一筆パズルと同じ。左右 16px は、画面端から始まるなぞりがブラウザの戻る操作に取られるため）。
- 待ったは UndoButton の 48px の丸。盤面を戻すは見出しのメニューにあり、場所を取らない。
- 盤面の外枠・マスの隙間は 0 とした。枠を付けた分だけマスは縮む。

比較実験の条件（採用の値ではない）
- 最初から見えている数字は全マスの 30%。前の調査の貪欲なヒント削除の中央値（5×5 で 8、6×6 で 11.5、7×7 で 16）に近い値。
  答えが1つかは確かめていない盤面を使う。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
import subprocess
from collections import deque
from multiprocessing import Pool
from pathlib import Path

SEED = 20261223
CHROME = 28 + 72 + 12
MAIN_X, MAIN_Y = 16, 8
DEVICES = [("iPhone 16", 393, 659), ("iPhone 6", 375, 667), ("320×568（参考）", 320, 568)]
GIVEN_RATE = 0.30
BTN_H, GAP, UNDO = 44, 4, 48
FOOT_X, FOOT_BOTTOM = 8, 8


def table(header: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(header) + " |")
    print("|" + "---|" * len(header))
    for r in rows:
        print("| " + " | ".join(str(c) for c in r) + " |")
    print()


# ---------------------------------------------------------------- 既存ゲーム


def existing_targets(w: int, h: int) -> dict[str, float]:
    avail = h - CHROME - 16 - 112
    return {
        "一筆 8×8（なぞる）": min(w - 32, avail) / 8,
        "ナンプレ 9×9": (min(0.96 * w, h - 192, 608) - 4) / 9,
        "橋 10×10（なぞる・島の間）": min(w - 16, avail) / 10.4,
        "リフレクション 10×10": (w - 8) / 12,
        "マインスイーパー 12列": (w - 16 - 16 - 44) / 12,
        "ナンプレの数字ボタン幅（高さ56）": (w - 24 - 32) / 9,
        "魔方陣 6×6 の数字ボタン幅（高さ44）": (w - 16 - 28) / 8,
    }


def cmd_existing() -> None:
    print("## 既存ゲームの押す所（px）")
    data = [existing_targets(w, h) for _, w, h in DEVICES]
    table(["対象"] + [d[0] for d in DEVICES], [[k] + [f"{d[k]:.1f}" for d in data] for k in data[0]])


# ---------------------------------------------------------------- 盤面と数字の欄


def pad_all(w: int, count: int, min_w: float = 36) -> tuple[float, int, float]:
    """全部並べる欄。待ったは最後の後ろの2枠（魔方陣と同じ）。返すのは footer の高さ・列数・ボタンの幅。"""
    best = None
    for k in range(5, 12):
        bw = (w - 2 * FOOT_X - (k - 1) * GAP) / k
        if bw < min_w:
            continue
        rows = math.ceil((count + 2) / k)
        height = rows * BTN_H + (rows - 1) * GAP + FOOT_BOTTOM
        if best is None or height < best[0]:
            best = (height, k, bw)
    assert best
    return best


ROW1 = UNDO + FOOT_BOTTOM  # 1段の欄。待ったの丸と数字を横に並べる
ROW2 = 2 * BTN_H + GAP + FOOT_BOTTOM  # 2段の欄


def footer_height(kind: str, w: int, cells: int) -> float:
    if kind == "all":
        return pad_all(w, round(cells * (1 - GIVEN_RATE)))[0]
    return {"row1": ROW1, "row2": ROW2, "std": 112}[kind]


def cell_size(w: int, h: int, cols: int, rows: int, foot: float) -> tuple[float, str]:
    by_w = (w - 2 * MAIN_X) / cols
    by_h = (h - CHROME - 2 * MAIN_Y - foot) / rows
    return (by_w, "幅") if by_w <= by_h else (by_h, "高さ")


SQUARES = [(n, n) for n in range(5, 13)]
TALLS = [(5, 6), (5, 7), (5, 8), (6, 7), (6, 8), (6, 9), (7, 8), (7, 9), (7, 10), (8, 9), (8, 10), (8, 11), (8, 12), (9, 10), (9, 11)]


def cmd_layout() -> None:
    print("## マスの大きさ（px）。全部 = まだ置いていない数字を全部並べる、1段 = 56px の欄、2段 = 100px の欄。* は高さで決まる")
    rows = []
    for cols, r in SQUARES + TALLS:
        line: list[object] = [f"{cols}×{r}", cols * r]
        for _, w, h in DEVICES:
            for kind in ("all", "row2", "row1"):
                foot = footer_height(kind, w, cols * r)
                c, why = cell_size(w, h, cols, r, foot)
                line.append(f"{c:.1f}{'*' if why == '高さ' else ''}" if c > 0 else "入らない")
        rows.append(line)
    header = ["横×縦", "マス数"] + [f"{d[0]} {k}" for d in DEVICES for k in ("全部", "2段", "1段")]
    table(header, rows)

    print("## 全部並べる欄の段数・ボタンの幅・高さ（最初から見えている数字 30%）と、20% のときのマス")
    rows = []
    for cols, r in SQUARES:
        n = cols * r
        line = [f"{cols}×{r}", round(n * (1 - GIVEN_RATE))]
        for _, w, h in DEVICES[:2]:
            foot, k, bw = pad_all(w, round(n * (1 - GIVEN_RATE)))
            foot20 = pad_all(w, round(n * 0.8))[0]
            line.append(f"{k}列 {round((foot - FOOT_BOTTOM + GAP) / (BTN_H + GAP))}段 {bw:.1f}×44 欄{foot:.0f} / 20%: {cell_size(w, h, cols, r, foot20)[0]:.1f}")
        rows.append(line)
    table(["盤面", "並べる数字", "iPhone 16", "iPhone 6"], rows)

    print("## マスの最小ごとの、一画面に収まる最大（マス数 99 以下。両端末で満たすもの）")
    rows = []
    for minimum in (44, 40, 36, 32, 28):
        for kind, label in (("all", "全部"), ("row2", "2段"), ("row1", "1段")):
            ok = []
            for cols in range(5, 13):
                fits = [
                    r
                    for r in range(cols, 17)
                    if cols * r <= 99
                    and all(cell_size(w, h, cols, r, footer_height(kind, w, cols * r))[0] >= minimum for _, w, h in DEVICES[:2])
                ]
                if fits:
                    ok.append(f"{cols}×{max(fits)}")
            rows.append([minimum, label, "、".join(ok) or "なし"])
    table(["マスの最小 px", "欄", "横の列数ごとの最大の縦"], rows)


def cmd_zoom() -> None:
    print("## 拡大・スクロール: マスを固定したとき一度に見える範囲（横×縦のマス数）と、盤面のうち見える割合（1段の欄）")
    rows = []
    for name, w, h in DEVICES[:2]:
        vw, vh = w - 2 * MAIN_X, h - CHROME - 2 * MAIN_Y - ROW1
        for c in (36, 40, 44, 52):
            a, b = vw / c, vh / c
            shares = [f"{min(a, x) * min(b, y) / (x * y) * 100:.0f}%" for x, y in ((8, 8), (9, 9), (9, 11), (10, 10), (12, 12))]
            rows.append([name, c, f"{a:.1f}×{b:.1f}"] + shares)
    table(["端末", "マス px", "見える範囲", "8×8", "9×9", "9×11", "10×10", "12×12"], rows)


# ---------------------------------------------------------------- 盤面（答えが1つかは確かめない）


def king_path(cols: int, rows: int, rng: random.Random) -> list[int]:
    """蛇行の道に backbite を重ねて、斜めを含む全マスの道を作る。"""
    path = [r * cols + (c if r % 2 == 0 else cols - 1 - c) for r in range(rows) for c in range(cols)]
    n = len(path)
    for _ in range(n * 40):
        if rng.random() < 0.5:
            path.reverse()
        r, c = divmod(path[-1], cols)
        nb = [
            (r + dr) * cols + c + dc
            for dr in (-1, 0, 1)
            for dc in (-1, 0, 1)
            if (dr or dc) and 0 <= r + dr < rows and 0 <= c + dc < cols
        ]
        i = path.index(rng.choice(nb))
        if i < n - 2:
            path[i + 1 :] = path[i + 1 :][::-1]
    return path


def pick_givens(n: int, rng: random.Random, rate: float = GIVEN_RATE) -> set[int]:
    return {1, n} | set(rng.sample(range(2, n), max(0, round(n * rate) - 2)))


def logical_order(path: list[int], givens: set[int], cols: int, rng: random.Random) -> tuple[list[int], int]:
    """決まる所から置く順。候補が1つの数字か、入る数字が1つのマスを置く。今の数字が決まるならそれを先に置く。
    どれも決まらないときは、候補が最も少ない数字を答えどおりに置く（返り値の2つ目がその回数）。"""
    n = len(path)
    pos = {k + 1: divmod(path[k], cols) for k in range(n)}
    placed = set(givens)
    order: list[int] = []
    guessed = 0
    current = None
    while len(placed) < n:
        empties = [pos[k] for k in range(1, n + 1) if k not in placed]
        cand: dict[int, list[tuple[int, int]]] = {}
        for k in range(1, n + 1):
            if k in placed:
                continue
            a = max(p for p in placed if p < k)
            b = min(p for p in placed if p > k)
            (ar, ac), (br, bc) = pos[a], pos[b]
            cand[k] = [
                (r, c)
                for r, c in empties
                if max(abs(r - ar), abs(c - ac)) <= k - a and max(abs(r - br), abs(c - bc)) <= b - k
            ]
        forced = {k for k, v in cand.items() if len(v) == 1}
        for e in empties:
            owners = [k for k, v in cand.items() if e in v]
            if len(owners) == 1:
                forced.add(owners[0])
        if current in forced:
            pick = current
        elif forced:
            pick = rng.choice(sorted(forced))
        else:
            guessed += 1
            low = min(len(v) for v in cand.values())
            pick = current if current in cand and len(cand[current]) == low else rng.choice([k for k, v in cand.items() if len(v) == low])
        order.append(pick)
        placed.add(pick)
        current = next((k for k in range(pick + 1, n + 1) if k not in placed), None)
        if current is None:
            current = next((k for k in range(pick - 1, 0, -1) if k not in placed), None)
    return order, guessed


# ---------------------------------------------------------------- 選ぶまでの手数


def reach_cost(kind: str, visible: int, todo: list[int], pressable: set[int], start: int, target: int) -> int:
    """todo はまだ置いていない数字（昇順）、start・target はその添字。押す1回・横に流す1回を1手とする。
    pressable は、押すとその先のまだ置いていない数字を選べる盤面の数字。"""
    if start == target:
        return 0
    if kind == "all":
        return 1
    n = len(todo)
    jumps = set()
    for p in pressable:
        i = next((i for i, k in enumerate(todo) if k > p), None)
        if i is not None:
            jumps.add(i)

    def window(i: int) -> range:
        lo = max(0, min(i - visible // 2, n - visible))
        return range(lo, min(n, lo + visible))

    if kind == "scroll":

        def by_swipe(i: int) -> int:
            w = window(i)
            away = max(0, w.start - target, target - (w.stop - 1))
            return math.ceil(away / (visible - 1)) + 1

        return min([by_swipe(start)] + [1 + (0 if i == target else by_swipe(i)) for i in jumps])

    def tray(i: int) -> list[int]:
        if kind == "window":
            return list(window(i))
        if kind == "step":
            return [j for j in (i - 1, i + 1) if 0 <= j < n]
        if kind == "decade":
            return [j for j in range(n) if todo[j] // 10 == todo[i] // 10]
        if kind == "gap":
            lo = hi = i
            while lo > 0 and todo[lo - 1] == todo[lo] - 1:
                lo -= 1
            while hi < n - 1 and todo[hi + 1] == todo[hi] + 1:
                hi += 1
            return list(range(lo, hi + 1))
        raise ValueError(kind)

    if target in jumps or target in tray(start):
        return 1
    if kind in ("decade", "gap"):
        return 2  # 組（10の位・空きの区間）を押してから数字を押す
    dist = {start: 0}
    q = deque([start])
    while q:
        i = q.popleft()
        for j in set(tray(i)) | jumps:
            if j not in dist:
                dist[j] = dist[i] + 1
                if j == target:
                    return dist[j]
                q.append(j)
    raise AssertionError


TRAYS = [
    ("全部並べる", "all", 0),
    ("横に流す（6個見える）", "scroll", 6),
    ("前後だけ（6個）", "window", 6),
    ("前後だけ 2段（12個）", "window", 12),
    ("10の位→数字", "decade", 0),
    ("空きの区間→数字", "gap", 0),
    ("盤面の数字と ±1 だけ", "step", 0),
]


def tray_job(args: tuple[int, int, int]) -> dict:
    cols, rows, boards = args
    rng = random.Random(SEED + cols * 100 + rows)
    out = {(t[0], o, b): [] for t in TRAYS for o in ("決まる順", "ばらばら") for b in (True, False)}
    jumps_needed: list[bool] = []
    guessed = placed_total = 0
    gaps: list[int] = []
    longest: list[int] = []
    for _ in range(boards):
        path = king_path(cols, rows, rng)
        n = len(path)
        givens = pick_givens(n, rng)
        g = sorted(givens)
        lens = [b - a - 1 for a, b in zip(g, g[1:]) if b - a > 1]
        gaps.append(len(lens))
        longest.append(max(lens))
        order, miss = logical_order(path, givens, cols, rng)
        guessed += miss
        placed_total += len(order)
        shuffled = order[:]
        rng.shuffle(shuffled)
        for oname, seq in (("決まる順", order), ("ばらばら", shuffled)):
            todo = sorted(seq)
            cur = 0
            for k in seq:
                t = todo.index(k)
                if oname == "決まる順":
                    jumps_needed.append(t != cur)
                for name, kind, vis in TRAYS:
                    for by_board in (True, False):
                        out[(name, oname, by_board)].append(
                            reach_cost(kind, vis, todo, givens if by_board else set(), cur, t)
                        )
                todo.remove(k)
                cur = min(t, len(todo) - 1)
    return {
        "size": (cols, rows),
        "cost": {k: (statistics.mean(v), sorted(v)[int(len(v) * 0.95)], max(v)) for k, v in out.items()},
        "jump": statistics.mean(jumps_needed),
        "guess": guessed / placed_total,
        "gaps": (statistics.median(gaps), max(gaps)),
        "longest": (statistics.median(longest), max(longest)),
    }


def cmd_tray(boards: int = 40) -> None:
    sizes = [(5, 5), (6, 6), (7, 7), (8, 8), (7, 10), (9, 9), (9, 11)]
    with Pool(2) as pool:
        res = pool.map(tray_job, [(c, r, boards) for c, r in sizes], chunksize=1)
    print(f"## 次に置く数字を選ぶまでの手数（平均 / 95%点 / 最大。各 {boards} 盤面、最初から見えている数字 30%）")
    print("盤面あり = 最初から見えている数字を押して飛べる。数えるのは選ぶ手だけで、マスを押す1回は含めない。")
    for by_board in (True, False):
        for oname in ("決まる順", "ばらばら"):
            print(f"### 盤面の数字を押して飛ぶ: {'あり' if by_board else 'なし'}、置く順: {oname}")
            rows = []
            for name, _, _ in TRAYS:
                rows.append([name] + [f"{r['cost'][(name, oname, by_board)][0]:.2f} / {r['cost'][(name, oname, by_board)][1]} / {r['cost'][(name, oname, by_board)][2]}" for r in res])
            table(["並べ方"] + [f"{r['size'][0]}×{r['size'][1]}" for r in res], rows)
    table(
        ["盤面", "次に決まる数字が、自動で進んだ数字と違う割合", "決まらず答えどおりに置いた割合", "空きの区間の数（中央・最大）", "いちばん長い区間（中央・最大）"],
        [[f"{r['size'][0]}×{r['size'][1]}", f"{r['jump']:.0%}", f"{r['guess']:.0%}", f"{r['gaps'][0]:g}・{r['gaps'][1]}", f"{r['longest'][0]:g}・{r['longest'][1]}"] for r in res],
    )


# ---------------------------------------------------------------- 押し間違い


def hit(side: float, sigma: float) -> float:
    return math.erf(side / 2 / sigma / math.sqrt(2))


def cmd_taps() -> None:
    print("## 真ん中を狙って押した指が、狙ったマスに入る割合（x・y 独立の正規分布）と、48回押したときの押し間違いの回数")
    rows = []
    for c in (24, 28, 32, 36, 40, 44, 48, 52, 64):
        line: list[object] = [c]
        for s in (4, 6, 8):
            p = hit(c, s) ** 2
            line.append(f"{p:.1%} / {48 * (1 - p):.1f}")
        rows.append(line)
    table(["マス px", "σ4", "σ6", "σ8"], rows)


# ---------------------------------------------------------------- なぞり


HITS = [("円 0.30", 0.30), ("円 0.35", 0.35), ("円 0.42", 0.42), ("円 0.50", 0.50), ("マス全体", -1.0), ("一筆と同じ（縁から 0.15 内側）", -2.0), ("向き（0.8マス離れたら近い中心）", -3.0)]


def run_stroke(points: list[tuple[float, float]], start: tuple[int, int], free: set[tuple[int, int]], rule: float) -> list[tuple[int, int]]:
    """points はマスを1とした座標。中心はマスの番号の整数。隣り合う空いたマスに入ったら置く。"""
    cur = start
    got: list[tuple[int, int]] = []
    left = set(free)

    def visit(cell: tuple[int, int]) -> None:
        nonlocal cur
        if cell != cur and cell in left and max(abs(cell[0] - cur[0]), abs(cell[1] - cur[1])) == 1:
            left.discard(cell)
            got.append(cell)
            cur = cell

    for x, y in points:
        cell = (math.floor(x + 0.5), math.floor(y + 0.5))
        if rule > 0:
            if (x - cell[0]) ** 2 + (y - cell[1]) ** 2 <= rule * rule:
                visit(cell)
        elif rule == -1.0:
            visit(cell)
        elif rule == -2.0:
            dx = -1 if x <= cur[0] - 0.65 else 1 if x >= cur[0] + 0.65 else 0
            dy = -1 if y <= cur[1] - 0.65 else 1 if y >= cur[1] + 0.65 else 0
            visit((cur[0] + dx, cur[1] + dy))
        elif math.hypot(x - cur[0], y - cur[1]) >= 0.8:
            near = min(
                ((cur[0] + dx, cur[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy),
                key=lambda q: (q[0] - x) ** 2 + (q[1] - y) ** 2,
            )
            visit(near)
    return got


def finger(cells: list[tuple[int, int]], cell: float, sigma: float, cut: float, rng: random.Random) -> list[tuple[float, float]]:
    """マスの中心を折れ線でつなぐ指。ぶれは、なぞり全体のずれと折れ目ごとのずれに半分ずつ。cut は角を内側へ丸める割合。"""
    s = sigma / math.sqrt(2) / cell
    bx, by = rng.gauss(0, s), rng.gauss(0, s)
    way = []
    for i, (x, y) in enumerate(cells):
        if 0 < i < len(cells) - 1:
            mx = (cells[i - 1][0] + cells[i + 1][0]) / 2
            my = (cells[i - 1][1] + cells[i + 1][1]) / 2
            x, y = x + (mx - x) * cut, y + (my - y) * cut
        way.append((x + bx + rng.gauss(0, s), y + by + rng.gauss(0, s)))
    pts = []
    for (ax, ay), (bx2, by2) in zip(way, way[1:]):
        for k in range(12):
            pts.append((ax + (bx2 - ax) * k / 12, ay + (by2 - ay) * k / 12))
    pts.append(way[-1])
    return pts


def trace_job(args: tuple[float, float, float, int]) -> list[object]:
    cell, sigma, cut, boards = args
    rng = random.Random(SEED)
    ok = [0] * len(HITS)
    wrong = [0] * len(HITS)
    total = steps = diag = 0
    for _ in range(boards):
        cols = rows = 8
        path = king_path(cols, rows, rng)
        n = len(path)
        g = sorted(pick_givens(n, rng))
        xy = [(p % cols, p // cols) for p in path]
        free_all = {xy[k - 1] for k in range(1, n + 1) if k not in g}
        for a, b in zip(g, g[1:]):
            if b - a < 3:
                continue  # 2つ以上続けて置く区間だけ
            want = xy[a : b - 1]
            pts = finger([xy[a - 1]] + want, cell, sigma, cut, rng)
            total += 1
            steps += len(want)
            diag += sum(p[0] != q[0] and p[1] != q[1] for p, q in zip([xy[a - 1]] + want, want))
            for i, (_, rule) in enumerate(HITS):
                got = run_stroke(pts, xy[a - 1], free_all, rule)
                ok[i] += got == want
                wrong[i] += any(q not in want or got.index(q) != want.index(q) for q in got)
    return [cell, sigma, cut, total, steps / total, diag / steps] + [f"{o / total:.1%}（{w / total:.1%}）" for o, w in zip(ok, wrong)]


def cmd_trace(boards: int = 250) -> None:
    print("## 斜めのなぞりの許せるずれ（計算）")
    print("斜めの線から角の隣のマスの中心までは 0.707マス。円の半径 r なら、隣を拾うのは (0.707−r)マス以上、狙ったマスに入り損ねるのは rマス以上ずれたとき。")
    rows = []
    for c in (24, 28, 32, 36, 40, 44, 52, 64):
        rows.append([c] + [f"{(math.sqrt(0.5) - r) * c:.1f} / {r * c:.1f}" for r in (0.30, 0.35, 0.42, 0.50)])
    table(["マス px", "r0.30 拾う/損ねる", "r0.35", "r0.42", "r0.50"], rows)
    print("9px ずれた斜め1歩が通る最小のマス: " + "、".join(f"r{r:.2f} で {max(9 / (math.sqrt(0.5) - r), 9 / r):.1f}px" for r in (0.30, 0.35, 0.42, 0.50)))
    print()
    jobs = [(c, s, cut, boards) for cut in (0.0, 0.25) for s in (4.0, 8.0) for c in (28, 32, 36, 40, 44, 52, 64)]
    with Pool(2) as pool:
        res = pool.map(trace_job, jobs, chunksize=1)
    print(f"## 続けて2つ以上を置くなぞりが、最後まで狙いどおりになる割合（括弧は、違うマスに置いた割合）。8×8 の {boards} 盤面")
    print(f"なぞり1回の平均 {res[0][4]:.1f} マス、斜めの割合 {res[0][5]:.0%}、本数 {res[0][3]}")
    table(["マス px", "ぶれ σ", "角の丸め"] + [h[0] for h in HITS], [[r[0], f"{r[1]:g}", r[2]] + r[6:] for r in res])


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box;margin:0}body{font-family:ui-sans-serif,system-ui,sans-serif;min-height:200vh;background:#f5f3ee}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#f5f3ee}
#a{height:28px;flex:none}#h{height:72px;flex:none;border-bottom:1px solid #ddd}#z{height:12px;flex:none}
main{flex:1;min-height:0;padding:8px 16px;display:flex;align-items:center;justify-content:center}
#v{overflow:auto;max-width:100%;max-height:100%}#b{position:relative;user-select:none;-webkit-touch-callout:none;background:#fff}
svg{position:absolute;inset:0}footer{flex:none;padding:0 8px 8px;display:flex;gap:8px;align-items:center}
#t{display:flex;gap:4px;flex:1;min-width:0}#t button{flex:none;min-width:44px;height:44px;font-size:18px;border:0;border-radius:6px;background:#dde}
#u{width:48px;height:48px;border-radius:50%;border:1px solid #888;flex:none}
</style><div id="f"><div id="a"></div><div id="h"></div><main><div id="v"><div id="b"></div></div></main><footer><button id="u"></button><div id="t"></div></footer><div id="z"></div></div>
<script>
const q=new URLSearchParams(location.search),C=+q.get('c'),R=+q.get('r'),foot=+q.get('foot'),force=+q.get('cell')||0,ta=q.get('ta')||'none',wrap=q.get('wrap')==='1',M=+q.get('m')||20,style=q.get('style')||'disc';
document.querySelector('footer').style.height=foot+'px';
const cell=force||Math.min((innerWidth-32)/C,(innerHeight-112-16-foot)/R),b=document.getElementById('b');
b.style.cssText+=`width:${C*cell}px;height:${R*cell}px;touch-action:${ta}`;
const path=PATH,giv=new Set(GIVENS),ctr=k=>[(path[k]%C+.5)*cell,(Math.floor(path[k]/C)+.5)*cell];
let s=`<svg width="${C*cell}" height="${R*cell}">`;
for(let i=0;i<=C;i++)s+=`<path d="M${i*cell} 0V${R*cell}" stroke="#ccc"/>`;for(let i=0;i<=R;i++)s+=`<path d="M0 ${i*cell}H${C*cell}" stroke="#ccc"/>`;
s+=`<polyline fill="none" stroke="#5aa06a" stroke-width="${cell*(style==='over'?.5:.16)}" stroke-linejoin="round" stroke-linecap="round" ${style==='over'?'opacity=".35"':''} points="${path.map((_,k)=>ctr(k).join()).join(' ')}"/>`;
path.forEach((_,k)=>{const [x,y]=ctr(k),g=giv.has(k+1);if(style==='disc')s+=`<circle cx="${x}" cy="${y}" r="${cell*.36}" fill="${g?'#2f5d3a':'#fff'}" stroke="#5aa06a" stroke-width="1.5"/>`;
s+=`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${cell*.42}" font-weight="${g?700:500}" fill="${style==='disc'&&g?'#fff':'#1c2b20'}" style="font-variant-numeric:tabular-nums">${k+1}</text>`});
b.innerHTML=s+'</svg>';
const t=document.getElementById('t');t.style.flexWrap=wrap?'wrap':'nowrap';t.style.overflowX=wrap?'visible':'auto';for(let i=1;i<=M;i++)t.insertAdjacentHTML('beforeend',`<button>${i}</button>`);
window.log={cancel:0,moves:0,hit:[]};
b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId)});b.addEventListener('pointercancel',()=>log.cancel++);
b.addEventListener('pointermove',e=>{log.moves++;const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/cell,y=(e.clientY-r.top)/cell,i=Math.floor(x),j=Math.floor(y);if(Math.hypot(x-i-.5,y-j-.5)<=.42){const n=j*C+i;if(log.hit.at(-1)!==n)log.hit.push(n)}});
window.info=()=>{const B=b.getBoundingClientRect(),U=document.getElementById('u').getBoundingClientRect(),T=t.getBoundingClientRect(),v=document.getElementById('v'),tx=b.querySelector('text:nth-of-type(20)')||b.querySelector('text');
return{cell,board:[B.left,B.top,B.right,B.bottom].map(x=>+x.toFixed(1)),undoBottom:U.bottom,trayBottom:T.bottom,vw:innerWidth,vh:innerHeight,digit:[...b.querySelectorAll('text')].slice(9).reduce((a,e)=>Math.max(a,e.getBBox().width),0),scroll:[scrollX,scrollY,v.scrollLeft,v.scrollTop,t.scrollLeft]}};
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const path=require('path');
const {screenCheckContextOptions}=require(process.argv[3]);const out=process.argv[2];
(async()=>{const br=await chromium.launch();
const url=(n,p)=>'file://'+path.join(out,n+'.html')+'?'+new URLSearchParams(p);
const open=async(d,n,p)=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto(url(n,p));return{x,g,c:await x.newCDPSession(g)}};
const drag=async(c,a,z,steps=12,two=false)=>{const pt=k=>{const x=a[0]+(z[0]-a[0])*k/steps,y=a[1]+(z[1]-a[1])*k/steps;return two?[{x,y,id:0},{x:x+50,y,id:1}]:[{x,y,id:0}]};
await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(0)});for(let k=1;k<=steps;k++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(k)});await new Promise(r=>setTimeout(r,16))}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await new Promise(r=>setTimeout(r,250))};
console.log('### 寸法（1段の欄 56px）');
for(const d of ['iphone-16','iphone-6'])for(const [c,r] of [[5,5],[6,6],[7,7],[8,8],[7,10],[9,9],[8,11],[9,11]]){const o=await open(d,`${c}x${r}`,{c,r,foot:56});const i=await o.g.evaluate(()=>info());
console.log(d,`${c}x${r}`,'cell',i.cell.toFixed(1),'font',(i.cell*.42).toFixed(1),'2桁の幅',i.digit.toFixed(1),'board',i.board.join(','),'undo下端',i.undoBottom,'画面',i.vw+'x'+i.vh,'収まる',i.board[0]>=0&&i.board[1]>=100&&i.board[2]<=i.vw&&i.undoBottom<=i.vh);
await o.g.screenshot({path:path.join(out,`${d}-${c}x${r}.png`)});await o.x.close()}
console.log('### 見え方（マスの大きさを固定）');
for(const style of ['disc','over'])for(const cell of [24,28,32,36,40,44]){const o=await open('iphone-6','7x7',{c:7,r:7,foot:56,cell,style});await o.g.locator('#b').screenshot({path:path.join(out,`look-${style}-${cell}.png`)});await o.x.close()}
console.log('### スクロールとの競合');
for(const d of ['iphone-16','iphone-6'])for(const [label,p] of [['一画面 touch-action:none',{c:9,r:9,foot:56}],['一画面 touch-action:manipulation',{c:9,r:9,foot:56,ta:'manipulation'}],['拡大 60px none',{c:9,r:9,foot:56,cell:60}],['拡大 60px auto',{c:9,r:9,foot:56,cell:60,ta:'auto'}]]){
const o=await open(d,'9x9',p);await drag(o.c,[200,380],[90,200]);const i=await o.g.evaluate(()=>({...info(),...log,hit:log.hit.length}));console.log(d,label,'縦ななめのなぞり: scroll[x,y,盤x,盤y,欄]',i.scroll.join(','),'pointercancel',i.cancel,'move',i.moves,'入ったマス',i.hit);
if(label.startsWith('拡大')){await drag(o.c,[200,380],[90,200],12,true);const j=await o.g.evaluate(()=>info());console.log(d,label,'2本指',j.scroll.join(','))}
const u=await o.g.evaluate(()=>info());await drag(o.c,[300,u.trayBottom-20],[100,u.trayBottom-20]);const k=await o.g.evaluate(()=>info());console.log(d,label,'欄を横に流す',k.scroll.join(','));await o.x.close()}
console.log('### 9px ずれた斜めのなぞり（円 0.42）');
for(const cell of [24,28,32,36,40,44,64]){const o=await open('iphone-16','7x7',{c:5,r:5,foot:56,cell});const B=(await o.g.evaluate(()=>info())).board,m=9/Math.SQRT2;await drag(o.c,[B[0]+.5*cell+m,B[1]+.5*cell-m],[B[0]+3.5*cell+m,B[1]+3.5*cell-m],36);console.log(cell,'入ったマス（正しくは 0,6,12,18）',(await o.g.evaluate(()=>log.hit)).join(','));await o.x.close()}
await br.close()})();
"""


def cmd_browser(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(SEED)
    for c, r in [(5, 5), (6, 6), (7, 7), (8, 8), (7, 10), (9, 9), (8, 11), (9, 11)]:
        path = king_path(c, r, rng)
        page = PAGE.replace("PATH", str(path)).replace("GIVENS", str(sorted(pick_givens(c * r, rng))))
        (out / f"{c}x{r}.html").write_text(page, encoding="utf-8")
    driver = out / "driver.cjs"
    driver.write_text(DRIVER, encoding="utf-8")
    devices = Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs"
    subprocess.run(["node", str(driver), str(out), str(devices)], check=True, timeout=300)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["existing", "layout", "zoom", "tray", "taps", "trace", "browser", "all"])
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    if a.command == "browser":
        if a.out is None:
            ap.error("browser には --out が要る")
        cmd_browser(a.out)
        return
    commands = {"existing": cmd_existing, "layout": cmd_layout, "zoom": cmd_zoom, "tray": cmd_tray, "taps": cmd_taps, "trace": cmd_trace}
    for name, run in commands.items():
        if a.command in (name, "all"):
            run()


if __name__ == "__main__":
    main()
