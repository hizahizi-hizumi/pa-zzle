"""四角に切れ（shikaku）スマホ操作の調査。

    python3 shikaku_mobile.py layout   # マスの大きさ・縦長・一画面に収まる上限（計算）
    python3 shikaku_mobile.py slips    # 角から角へなぞったときの1マスずれ（模擬。約30秒）
    python3 shikaku_mobile.py handles  # タップで消す・端をつかんで直す操作との取り違え（模擬）
    python3 shikaku_mobile.py marks    # 「どう置いても入るマス」に印を付けるとした数（模擬）
    python3 shikaku_mobile.py count    # なぞる間のマス数の表示が指に隠れる割合（模擬。--finger で指先の直径を変える）
    python3 shikaku_mobile.py browser [--url <ビルドしたアプリの URL>] [--shots <画像の出力先>]
        # Chromium での実測。node と playwright が要る（NODE_PATH で場所を渡す）。--url を渡すと実際のプレイ画面も測る

browser のほかは標準ライブラリだけで動く。seed は固定。
盤面の大きさ・四角の面積・指のぶれの大きさは比べるための実験の条件で、仕様でも実測でもない。
分割は無作為に作り、答えが1つになるかは確かめていない。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import subprocess
import tempfile
from pathlib import Path

SEED = 20261222

DEVICES = [
    ("iPhone 6 相当", 375, 667),
    ("iPhone 16 相当", 393, 659),
    ("320×568（最小幅の参考）", 320, 568),
]
# GamePlayFrame: ブランドの帯 28 + 見出し 72 + 下端の面 12。footer h-28 = 112。main py-2 = 上下 8。
CHROME = 28 + 72 + 12
FOOTER = 112

BOARDS = [(7, 7), (8, 8), (9, 9), (10, 10), (10, 11), (10, 12), (10, 13), (10, 14), (11, 11), (11, 13), (12, 12), (12, 14), (14, 14)]


def cell_size(w: int, h: int, cols: int, rows: int, px: int = 12, footer: int = FOOTER) -> tuple[float, str]:
    by_w = (w - 2 * px) / cols
    by_h = (h - CHROME - footer - 16) / rows
    return (by_w, "幅") if by_w <= by_h else (by_h, "高")


def cmd_layout() -> None:
    for px in (12, 16):
        print(f"## マスの辺（px）: main 左右 {px}px・上下 8px、footer 112px。(高) は高さで決まる")
        print("| 端末 | " + " | ".join(f"{c}×{r}" for c, r in BOARDS) + " |")
        print("|" + "---|" * (len(BOARDS) + 1))
        for name, w, h in DEVICES:
            out = []
            for c, r in BOARDS:
                s, by = cell_size(w, h, c, r, px)
                out.append(f"{s:.1f}{'(高)' if by == '高' else ''}")
            print(f"| {name} | " + " | ".join(out) + " |")
        print()
    print("## 列数ごとの、幅で決まるマスのまま入る行数（左右 12px）")
    for name, w, h in DEVICES:
        out = []
        for c in range(8, 13):
            s = (w - 24) / c
            out.append(f"{c}列 {s:.1f}px・{int((h - CHROME - FOOTER - 16) // s)}行")
        print(f"- {name}: " + "、".join(out))


# ------------------------------------------------------------ 無作為の分割


Rect = tuple[int, int, int, int]  # x0, y0, x1, y1（端のマスを含む）


def random_partition(rng: random.Random, cols: int, rows: int, max_area: int = 12) -> list[Rect]:
    """左上の空きマスから順に、面積 2〜max_area の四角を無作為に置く。1マスが余ったらやり直す。"""
    while True:
        used = [[False] * cols for _ in range(rows)]
        rects: list[Rect] = []
        ok = True
        for y in range(rows):
            for x in range(cols):
                if used[y][x]:
                    continue
                options = []
                width = 0
                while x + width < cols and not used[y][x + width]:
                    width += 1
                    for height in range(1, rows - y + 1):
                        if 2 <= width * height <= max_area:
                            options.append((width, height))
                if not options:
                    ok = False
                    break
                areas = sorted({a * b for a, b in options})
                area = rng.choice(areas)
                w, h = rng.choice([o for o in options if o[0] * o[1] == area])
                for yy in range(y, y + h):
                    for xx in range(x, x + w):
                        used[yy][xx] = True
                rects.append((x, y, x + w - 1, y + h - 1))
            if not ok:
                break
        if ok:
            return rects


# ------------------------------------------------------------ 1マスずれ


HYSTERESIS = 0.15


def clamp(v: int, lo: int, hi: int) -> int:
    return max(lo, min(hi, v))


def corner_points(rng: random.Random, rect: Rect, inset: float) -> tuple[int, int, int, int, float, float, float, float]:
    """4つの角のどれかから対角へ。inset は狙う点が四角の外の角からどれだけ内側か（マス。0.5 = マスの中心）。"""
    x0, y0, x1, y1 = rect
    flip_x, flip_y = rng.random() < 0.5, rng.random() < 0.5
    sx, ex = (x1, x0) if flip_x else (x0, x1)
    sy, ey = (y1, y0) if flip_y else (y0, y1)

    def aim(cell: int, high: bool) -> float:
        return cell + (1 - inset if high else inset)

    return sx, sy, ex, ey, aim(sx, flip_x), aim(sy, flip_y), aim(ex, not flip_x), aim(ey, not flip_y)


def overlaps(a: Rect, b: Rect) -> bool:
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


def drag(rng: random.Random, rect: Rect, cols: int, rows: int, s: float, sigma: float, inset: float, mode: str, lift: float) -> tuple[Rect | None, bool, bool]:
    """1回なぞった結果の四角と、始めの角・終わりの角がずれたか。

    mode "blind": 終わりも狙いのぶれのまま離す（枠を見て直さない）。
    mode "watch": 枠を見て、正しいマスに入るまで直してから離す。離す瞬間のずれ lift だけが残る。
    mode "watch-hyst": watch に、隣のマスへ移るには縁から 0.15 マス入る必要がある不感帯を足す。
    """
    sx, sy, ex, ey, ax, ay, bx, by = corner_points(rng, rect, inset)
    d = sigma / s
    px, py = ax + rng.gauss(0, d), ay + rng.gauss(0, d)
    # 盤の外の始まりは、左右の余白 16pxまでは端のマスとして受ける。
    margin = 16 / s
    if not (-margin <= px <= cols + margin and -margin <= py <= rows + margin):
        return None, True, False
    gx, gy = clamp(math.floor(px), 0, cols - 1), clamp(math.floor(py), 0, rows - 1)
    if mode == "blind":
        hx = clamp(math.floor(bx + rng.gauss(0, d)), 0, cols - 1)
        hy = clamp(math.floor(by + rng.gauss(0, d)), 0, rows - 1)
    else:
        band = HYSTERESIS if mode == "watch-hyst" else 0.0

        def settle(target: int, aim: float, limit: int) -> int:
            q = aim + rng.gauss(0, d)
            while not target <= q < target + 1:
                q = aim + rng.gauss(0, d)
            q += rng.gauss(0, lift / s)
            if q < target - band:
                return clamp(math.floor(q), 0, limit - 1)
            if q >= target + 1 + band:
                return clamp(math.floor(q), 0, limit - 1)
            return target

        hx, hy = settle(ex, bx, cols), settle(ey, by, rows)
    got = (min(gx, hx), min(gy, hy), max(gx, hx), max(gy, hy))
    return got, (gx, gy) != (sx, sy), (hx, hy) != (ex, ey)


def slip_stats(cols: int, rows: int, s: float, sigma: float, inset: float, mode: str, lift: float, boards: int) -> dict[str, float]:
    rng = random.Random(f"{SEED}-{cols}-{rows}-{s:.2f}-{sigma}-{inset}-{mode}-{lift}")
    drags = wrong = start = end = erased = plausible = 0
    for _ in range(boards):
        rects = random_partition(rng, cols, rows)
        clues = [(rng.randint(a, c), rng.randint(b, d), (c - a + 1) * (d - b + 1)) for a, b, c, d in rects]
        order = list(range(len(rects)))
        rng.shuffle(order)
        placed: list[Rect] = []
        for i in order:
            got, bad_start, bad_end = drag(rng, rects[i], cols, rows, s, sigma, inset, mode, lift)
            drags += 1
            start += bad_start
            end += bad_end
            if got != rects[i]:
                wrong += 1
                if got is not None:
                    erased += any(overlaps(got, p) for p in placed)
                    inside = [n for x, y, n in clues if got[0] <= x <= got[2] and got[1] <= y <= got[3]]
                    area = (got[2] - got[0] + 1) * (got[3] - got[1] + 1)
                    plausible += inside == [area]
            placed.append(rects[i])
    return {
        "drags": drags / boards,
        "wrong": wrong / drags,
        "start": start / drags,
        "end": end / drags,
        "per_board": wrong / boards,
        "erased": erased / max(wrong, 1),
        "plausible": plausible / max(wrong, 1),
    }


def cmd_slips(boards: int) -> None:
    print(f"## マスの大きさごとの1マスずれ（10×10、無作為の分割 {boards} 盤、面積 2〜12、1条件ずつ）")
    print("| 狙う点 | ぶれσ | 離し方 | " + " | ".join(f"{s}px" for s in (42, 38, 35.1, 32, 30, 28, 25)) + " |")
    print("|" + "---|" * 10)
    for inset in (0.5, 0.25):
        for sigma in (4, 8, 10):
            for mode, lift, label in (("blind", 0, "見ずに離す"), ("watch", 4, "枠を見て直す・離すずれσ4"), ("watch-hyst", 4, "同・不感帯0.15")):
                row = [slip_stats(10, 10, s, sigma, inset, mode, lift, boards)["wrong"] for s in (42, 38, 35.1, 32, 30, 28, 25)]
                print(f"| 角から{inset}マス内側 | {sigma}px | {label} | " + " | ".join(f"{100 * v:.1f}%" for v in row) + " |")
    print()
    print("## 盤面ごと（iPhone 6 相当・左右の余白 16px、狙いは中心、σ8px、枠を見て直す・離すずれσ4・不感帯0.15）")
    print("| 盤面 | マス | なぞる回数/問 | ずれ/回 | うち始め | うち終わり | ずれ/問 | ずれたうち置いた四角に重なる | ずれたうち決まりに合って見える |")
    print("|" + "---|" * 9)
    for cols, rows in ((7, 7), (8, 8), (9, 9), (10, 10), (10, 12), (10, 14), (11, 11), (12, 12), (12, 14), (14, 14)):
        s, _ = cell_size(375, 667, cols, rows, 16)
        r = slip_stats(cols, rows, s, 8, 0.5, "watch-hyst", 4, boards)
        print(
            f"| {cols}×{rows} | {s:.1f} | {r['drags']:.1f} | {100 * r['wrong']:.1f}% | {100 * r['start']:.1f}% | {100 * r['end']:.1f}% | "
            f"{r['per_board']:.2f} | {100 * r['erased']:.0f}% | {100 * r['plausible']:.1f}% |"
        )


# ------------------------------------------------------------ 消すタップ・端をつかむ操作


def cmd_handles(boards: int) -> None:
    s = cell_size(375, 667, 10, 10, 16)[0]
    rng = random.Random(f"{SEED}-taps")
    n = 200_000
    print(f"## 消すつもりのタップが、隣のマスまでの2マスの四角になる割合（マス {s:.1f}px、中心狙い σ8px、{n} 回）")
    print("| 押してから離すまでの動き σ | 不感帯なし | 不感帯0.15 | 不感帯0.15 と 8px 未満はタップ |")
    print("|---|---|---|---|")
    for move in (2, 4, 6):
        counts = [0, 0, 0]
        for _ in range(n):
            a = [0.5 + rng.gauss(0, 8 / s) for _ in range(2)]
            m = [rng.gauss(0, move) for _ in range(2)]
            b = [a[i] + m[i] / s for i in range(2)]
            moved = any(math.floor(a[i]) != math.floor(b[i]) for i in range(2))
            hyst = any(b[i] < math.floor(a[i]) - HYSTERESIS or b[i] >= math.floor(a[i]) + 1 + HYSTERESIS for i in range(2))
            counts[0] += moved
            counts[1] += hyst
            counts[2] += hyst and math.hypot(*m) >= 8
        print(f"| {move}px | " + " | ".join(f"{100 * c / n:.2f}%" for c in counts) + " |")
    print()

    print(f"## 端をつかんで直す帯を足したときの取り違え（10×10・{s:.1f}px、無作為の順に置く {boards} 盤、σ8px）")
    print("| つかむ帯 | 狙う点 | 新しく引き始めた点が帯に入る | 消すタップが帯に入る（全部の四角） | 消すタップが帯に入る（幅か高さが1マス） |")
    print("|---|---|---|---|---|")
    for band, inner_only in ((6, False), (12, False), (12, True)):
        for inset in (0.5, 0.25):
            rng = random.Random(f"{SEED}-handles-{band}-{inner_only}-{inset}")
            starts = hits = taps = tap_hits = thin = thin_hits = 0
            d = band / s
            for _ in range(boards):
                rects = random_partition(rng, 10, 10)
                rng.shuffle(rects)
                placed: list[Rect] = []

                def in_band(x: float, y: float, only: list[Rect]) -> bool:
                    for x0, y0, x1, y1 in only:
                        lo_x, hi_x, lo_y, hi_y = x0, x1 + 1, y0, y1 + 1
                        out = 0 if inner_only else d
                        if lo_x - out <= x <= hi_x + out and lo_y - out <= y <= hi_y + out:
                            if not (lo_x + d < x < hi_x - d and lo_y + d < y < hi_y - d):
                                return True
                    return False

                for rect in rects:
                    _, _, _, _, ax, ay, _, _ = corner_points(rng, rect, inset)
                    x, y = ax + rng.gauss(0, 8 / s), ay + rng.gauss(0, 8 / s)
                    starts += 1
                    hits += in_band(x, y, placed)
                    placed.append(rect)
                    tx = (rect[0] + rect[2] + 1) / 2 + rng.gauss(0, 8 / s)
                    ty = (rect[1] + rect[3] + 1) / 2 + rng.gauss(0, 8 / s)
                    hit = in_band(tx, ty, [rect])
                    taps += 1
                    tap_hits += hit
                    if rect[0] == rect[2] or rect[1] == rect[3]:
                        thin += 1
                        thin_hits += hit
            side = "内側だけ" if inner_only else "辺の両側"
            print(f"| {side}{band}px | 角から{inset}マス内側 | {100 * hits / starts:.0f}% | {100 * tap_hits / taps:.0f}% | {100 * thin_hits / thin:.0f}% |")


# ------------------------------------------------------------ 必ず入るマスの印


def cmd_marks(boards: int) -> None:
    print(f"## 解き始めの盤面で「どう置いても入るマス」に印を付けるとした数（無作為の分割 {boards} 盤。数字のマスは除く。ほかの数字を含む置き方だけを除いて絞る）")
    print("| 盤面 | 数字 | 置き方が1つ | 印が付く数字 | 印の数/問 | なぞる回数に対する印の割合 |")
    print("|---|---|---|---|---|---|")
    for cols, rows in ((7, 7), (10, 10), (10, 12), (12, 12)):
        rng = random.Random(f"{SEED}-marks-{cols}-{rows}")
        clue_n = single = marked = marks = 0
        for _ in range(boards):
            clues = [(rng.randint(a, c), rng.randint(b, d), (c - a + 1) * (d - b + 1)) for a, b, c, d in random_partition(rng, cols, rows)]
            for x, y, n in clues:
                options = []
                for w in range(1, n + 1):
                    if n % w:
                        continue
                    h = n // w
                    for x0 in range(max(0, x - w + 1), min(x, cols - w) + 1):
                        for y0 in range(max(0, y - h + 1), min(y, rows - h) + 1):
                            if sum(x0 <= a < x0 + w and y0 <= b < y0 + h for a, b, _ in clues) == 1:
                                options.append((x0, y0, x0 + w - 1, y0 + h - 1))
                clue_n += 1
                if len(options) == 1:
                    single += 1
                    continue
                common = max(0, min(o[2] for o in options) - max(o[0] for o in options) + 1) * max(0, min(o[3] for o in options) - max(o[1] for o in options) + 1)
                marked += common > 1
                marks += common - 1
        print(f"| {cols}×{rows} | {clue_n / boards:.1f} | {100 * single / clue_n:.0f}% | {100 * marked / clue_n:.0f}% | {marks / boards:.1f} | {marks / clue_n:.2f} |")


# ------------------------------------------------------------ マス数の表示


LABEL_W, LABEL_H = 34.0, 26.0


def hidden(px: float, py: float, fx: float, fy: float, hand: int, radius: float) -> bool:
    """指先の円と、そこから手前 60° へ伸びる同じ幅の指に入るか。hand は右手 1・左手 -1。"""
    ux, uy = hand * math.cos(math.radians(60)), math.sin(math.radians(60))
    t = max(0.0, min(400.0, (px - fx) * ux + (py - fy) * uy))
    return math.hypot(px - fx - t * ux, py - fy - t * uy) <= radius


def label_hidden(cx: float, cy: float, fx: float, fy: float, hand: int, radius: float) -> bool:
    points = [(cx + LABEL_W * (i / 4 - 0.5), cy + LABEL_H * (j / 4 - 0.5)) for i in range(5) for j in range(5)]
    return sum(hidden(x, y, fx, fy, hand, radius) for x, y in points) * 3 > len(points)


def cmd_count(boards: int, diameter: float) -> None:
    radius = diameter / 2
    print("## なぞり終わりの時点で、マス数の表示（34×26px）の1/3超が指に隠れる割合・その四角の数字のマスに重なる割合・指先からの距離")
    print(f"（指先は直径{diameter:.0f}px、右手と左手を半々、4つの角のどこからも同じ割合で引き始める）")
    print("| 盤面・端末 | 置き場所 | 隠れる | 右手・左上から右下へ | 数字に重なる | 指先からの距離の中央値 | 画面の外へ出る |")
    print("|" + "---|" * 7)
    for device, w, h, cols, rows in (("iPhone 6 相当", 375, 667, 10, 10), ("iPhone 16 相当", 393, 659, 10, 12)):
        s, _ = cell_size(w, h, cols, rows)
        left = (w - s * cols) / 2
        main_h = h - CHROME - FOOTER
        top = 100 + (main_h - s * rows) / 2
        bottom = top + s * rows
        places = ["四角の中央", "引き始めのマス", "四角の上の外", "四角の上の外（指先から56px以上）", "指の上 56px（上の行は横）", "指の上 56px", "盤の上（固定）", "盤の下の帯（固定）"]
        tally = {p: [0, 0, 0, 0, [], 0] for p in places}
        rng = random.Random(f"{SEED}-count-{cols}-{rows}")
        total = 0
        for _ in range(boards):
            for rect in random_partition(rng, cols, rows):
                sx, sy, ex, ey, _, _, bx, by = corner_points(rng, rect, 0.5)
                fx, fy = left + bx * s, top + by * s
                qx, qy = left + (rng.randint(rect[0], rect[2]) + 0.5) * s, top + (rng.randint(rect[1], rect[3]) + 0.5) * s
                hand = rng.choice((1, -1))
                mid_x = left + (rect[0] + rect[2] + 1) / 2 * s
                mid_y = top + (rect[1] + rect[3] + 1) / 2 * s
                near_top = fy - 56 - LABEL_H / 2 < 100
                side_x = fx + (-62 if hand == 1 and fx - 62 - LABEL_W / 2 > 0 else 62)
                if side_x + LABEL_W / 2 > w:
                    side_x = fx - 62
                spots = {
                    "四角の中央": (mid_x, mid_y),
                    "引き始めのマス": (left + (sx + 0.5) * s, top + (sy + 0.5) * s),
                    "四角の上の外": (mid_x, top + rect[1] * s - LABEL_H / 2 - 4),
                    "四角の上の外（指先から56px以上）": (mid_x, min(top + rect[1] * s - LABEL_H / 2 - 4, fy - 56)),
                    "指の上 56px（上の行は横）": (side_x, fy - 10) if near_top else (fx, fy - 56),
                    "指の上 56px": (fx, fy - 56),
                    "盤の上（固定）": (w / 2, top - LABEL_H / 2 - 4),
                    "盤の下の帯（固定）": (w / 2, 100 + main_h + 24),
                }
                total += 1
                diagonal = hand == 1 and sx <= ex and sy <= ey
                for place, (cx, cy) in spots.items():
                    t = tally[place]
                    is_hidden = label_hidden(cx, cy, fx, fy, hand, radius)
                    t[0] += is_hidden
                    if diagonal:
                        t[1] += is_hidden
                        t[2] += 1
                    t[3] += abs(cx - qx) < LABEL_W / 2 + 6 and abs(cy - qy) < LABEL_H / 2 + 8
                    t[4].append(math.hypot(cx - fx, cy - fy))
                    t[5] += cx - LABEL_W / 2 < 0 or cx + LABEL_W / 2 > w
        for place, (hid, diag, diag_n, clue, dist, out) in tally.items():
            dist.sort()
            print(
                f"| {cols}×{rows} {device} | {place} | {100 * hid / total:.0f}% | {100 * diag / diag_n:.0f}% | {100 * clue / total:.0f}% | "
                f"{dist[len(dist) // 2]:.0f}px | {100 * out / total:.0f}% |"
            )
        print(f"| | （盤の上の空き {top - 100:.0f}px、盤の下端から帯まで {100 + main_h - bottom:.0f}px） | | | | | |")


# ------------------------------------------------------------ Chromium での実測


PROTOTYPE = r"""<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>
body{margin:0;font-family:sans-serif;height:2000px}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#f4f1ea}
#h{height:100px;flex:none}main{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px 12px;container-type:size}
footer{height:112px;flex:none}#b{height:12px;flex:none}
#g{position:relative;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:#fff;outline:2px solid #444}
.l{position:absolute;background:#ccc}.n{position:absolute;display:grid;place-items:center;font-weight:600}
.r{position:absolute;box-sizing:border-box;border:2.5px solid #246;background:#9bd8;pointer-events:none}.r.p{border-style:dashed;background:#fd68}
#c{position:absolute;width:34px;height:26px;border-radius:6px;background:#222;color:#fff;display:none;place-items:center;font-weight:700;transform:translate(-50%,-50%);z-index:9}
</style><div id=f><div id=h></div><main><div id=g></div></main><footer></footer><div id=b></div></div><script>
const q=new URLSearchParams(location.search),C=+q.get('c'),R=+q.get('r'),g=document.getElementById('g');
g.style.aspectRatio=C+'/'+R;g.style.width=`min(100cqw,calc(100cqh*${C}/${R}))`;
const pc=(v,n)=>v/n*100+'%';
for(let i=1;i<C;i++){const l=document.createElement('i');l.className='l';l.style.cssText=`left:${pc(i,C)};top:0;width:1px;height:100%`;g.append(l)}
for(let i=1;i<R;i++){const l=document.createElement('i');l.className='l';l.style.cssText=`top:${pc(i,R)};left:0;height:1px;width:100%`;g.append(l)}
const nums=JSON.parse(q.get('n')||'[]');for(const [x,y,v] of nums){const e=document.createElement('b');e.className='n';e.textContent=v;e.style.cssText=`left:${pc(x,C)};top:${pc(y,R)};width:${pc(1,C)};height:${pc(1,R)};font-size:calc(min(100cqw,100cqh)/${Math.max(C,R)}*.55)`;g.append(e)}
const chip=document.createElement('div');chip.id='c';g.append(chip);
window.rects=[];window.log=[];let d=null;
const at=e=>{const b=g.getBoundingClientRect();return[(e.clientX-b.left)/b.width*C,(e.clientY-b.top)/b.height*R]};
const cl=(v,n)=>Math.max(0,Math.min(n-1,v)),sw=(p,c,n)=>p<c-.15||p>=c+1.15?cl(Math.floor(p),n):c;
const rect=()=>[Math.min(d.s[0],d.e[0]),Math.min(d.s[1],d.e[1]),Math.max(d.s[0],d.e[0]),Math.max(d.s[1],d.e[1])];
const box=(e,r)=>{e.style.left=pc(r[0],C);e.style.top=pc(r[1],R);e.style.width=pc(r[2]-r[0]+1,C);e.style.height=pc(r[3]-r[1]+1,R)};
const hit=(a,b)=>a[0]<=b[2]&&b[0]<=a[2]&&a[1]<=b[3]&&b[1]<=a[3];
function draw(){g.querySelectorAll('.r').forEach(e=>e.remove());for(const r of rects){const e=document.createElement('div');e.className='r';box(e,r);g.append(e)}
if(d&&d.left){const e=document.createElement('div');e.className='r p';const r=rect();box(e,r);g.append(e);chip.textContent=(r[2]-r[0]+1)*(r[3]-r[1]+1);chip.style.display='grid';chip.style.left=d.p[0]/C*100+'%';chip.style.top=`calc(${d.p[1]/R*100}% - 56px)`}else chip.style.display='none'}
g.addEventListener('pointerdown',e=>{if(!e.isPrimary||d){log.push('ignored');return}e.preventDefault();g.setPointerCapture(e.pointerId);const p=at(e),c=[cl(Math.floor(p[0]),C),cl(Math.floor(p[1]),R)];d={id:e.pointerId,s:c,e:c,p,left:false};draw()});
g.addEventListener('pointermove',e=>{if(!d||d.id!==e.pointerId)return;const p=at(e);d.p=p;d.e=[sw(p[0],d.e[0],C),sw(p[1],d.e[1],R)];if(d.e+''!==d.s+'')d.left=true;draw()});
g.addEventListener('pointerup',e=>{if(!d||d.id!==e.pointerId)return;const r=rect(),one=d.e+''===d.s+'';const left=d.left;d=null;
if(one){if(!left){const i=rects.findIndex(k=>hit(k,r));if(i>=0){rects.splice(i,1);log.push('erase')}else log.push('tap-empty')}else log.push('back-to-start')}
else{rects=rects.filter(k=>!hit(k,r));rects.push(r);log.push('draw')}draw()});
g.addEventListener('pointercancel',e=>{if(!d||d.id!==e.pointerId)return;d=null;log.push('cancel');draw()});
g.addEventListener('contextmenu',e=>e.preventDefault());
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const [,,html,url,shots,sample]=process.argv;
const names={'iPhone 6 相当':'iPhone 6','iPhone 16 相当':'iPhone 16'};
const boards=[[7,7],[10,10],[10,11],[10,12],[10,13],[10,14],[11,11],[11,13],[12,12],[12,14],[14,14]];
const f=v=>Math.round(v*10)/10;
(async()=>{const b=await chromium.launch();console.log('Chromium '+b.version());
for(const [label,name] of Object.entries(names)){const {defaultBrowserType,...o}=devices[name];
 const c=await b.newContext({...o,reducedMotion:'reduce'});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 if(url!=='-'){await p.goto(url+'/puzzles/light-up');await p.getByRole('tab',{name:/レベル 5/}).tap();await p.waitForTimeout(500);await p.getByRole('button',{name:'ランダムに遊ぶ'}).tap();await p.waitForURL(/play\//);await p.waitForTimeout(1000);
  const out=[];for(const [cc,r] of boards){out.push(`${cc}×${r} `+await p.evaluate(([cc,r])=>{const g=document.querySelector('main [role=group]');const w=g.closest('.aspect-square');w.style.aspectRatio=cc+'/'+r;w.style.width=`min(100cqw,calc(100cqh*${cc}/${r}))`;const q=w.getBoundingClientRect(),ft=document.querySelector('footer').getBoundingClientRect(),hd=document.querySelectorAll('header');const top=hd[hd.length-1].getBoundingClientRect().bottom;const ok=q.top>=top&&q.bottom<=ft.top&&ft.bottom<=innerHeight&&q.left>=0&&q.right<=innerWidth&&document.scrollingElement.scrollHeight<=innerHeight;return (Math.round(q.width/cc*10)/10)+'px '+(ok?'収まる':'はみ出す')+`(上${Math.round(q.top-top)}下${Math.round(ft.top-q.bottom)})`},[cc,r]))}
  console.log(`実際のプレイ画面（美術館 L5 の盤面の枠の縦横比だけ変えた）${label}: `+out.join('、'))}
 const cdp=await c.newCDPSession(p);const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=0])=>({x,y,id}))});
 await p.goto('file://'+html+'?c=10&r=10');const g=await p.locator('#g').boundingBox();const s=g.width/10;const P=(x,y,id)=>[g.x+x*s,g.y+y*s,id];
 const st=()=>p.evaluate(()=>JSON.stringify({rects,last:log.slice(-2),scrollY}));
 const line=async(a,z)=>{await T('touchStart',[P(...a)]);for(let i=1;i<=10;i++)await T('touchMove',[P(a[0]+(z[0]-a[0])*i/10,a[1]+(z[1]-a[1])*i/10)])};const up=()=>T('touchEnd',[]);
 const show=async t=>console.log(`試作 ${label} ${t}: `+await st());
 await line([.5,.5],[2.5,1.5]);await up();await show('左上から3×2を引く');
 await line([2.5,2.5],[2.5,1.5]);await up();await show('重ねて引く（前の四角が消える）');
 await T('touchStart',[P(2.5,1.5)]);await up();await show('四角をタップ');
 await T('touchStart',[P(5.5,5.5)]);await up();await show('空のマスをタップ');
 await line([5.5,5.5],[7.5,7.5]);await T('touchMove',[P(5.5,5.5)]);await up();await show('なぞって始めのマスへ戻して離す');
 await line([8.5,5.5],[10.6,12.6]);await up();await show('盤の外（右下）で離す');
 await line([1.5,5.5],[3.5,6.5]);await T('touchStart',[P(3.5,6.5,0),P(6.5,2.5,1)]);await T('touchMove',[P(3.5,6.5,0),P(6.5,4.5,1)]);await T('touchEnd',[P(3.5,6.5,0)]);await up();await show('途中で2本目の指');
 await line([1.5,8.5],[3.5,9.5]);await T('touchCancel',[]);await show('途中で中断（touchcancel）');
 await line([4.5,1.5],[4.5,9.5]);await up();await show('縦に長くなぞる');
 console.log(`試作 ${label} pageerror: ${errors.length}`);
 if(shots!=='-'){for(const [cc,r,n] of JSON.parse(sample)){await p.goto('file://'+html+`?c=${cc}&r=${r}&n=${encodeURIComponent(JSON.stringify(n))}`);const q=await p.locator('#g').boundingBox();const z=q.width/cc;await T('touchStart',[[q.x+z*3.5,q.y+z*4.5]]);await T('touchMove',[[q.x+z*6.5,q.y+z*6.5]]);await p.screenshot({path:`${shots}/${name.replace(' ','-')}-${cc}x${r}.png`});await T('touchEnd',[])}}
 await c.close()}
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
"""


def cmd_browser(url: str | None, shots: str | None) -> None:
    rng = random.Random(f"{SEED}-sample")
    sample = []
    for cols, rows in ((10, 10), (10, 12), (12, 12), (10, 14)):
        clues = [(rng.randint(a, c), rng.randint(b, d), (c - a + 1) * (d - b + 1)) for a, b, c, d in random_partition(rng, cols, rows)]
        sample.append((cols, rows, clues))
    with tempfile.TemporaryDirectory() as tmp:
        html, driver = Path(tmp) / "p.html", Path(tmp) / "d.cjs"
        html.write_text(PROTOTYPE, encoding="utf-8")
        driver.write_text(DRIVER, encoding="utf-8")
        subprocess.run(["node", str(driver), str(html), url or "-", shots or "-", json.dumps(sample)], check=True, env=os.environ)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["layout", "slips", "handles", "marks", "count", "browser"])
    parser.add_argument("--boards", type=int, default=400)
    parser.add_argument("--finger", type=float, default=60, help="count で仮定する指先の直径 px")
    parser.add_argument("--url")
    parser.add_argument("--shots")
    args = parser.parse_args()
    if args.command == "layout":
        cmd_layout()
    elif args.command == "slips":
        cmd_slips(args.boards)
    elif args.command == "handles":
        cmd_handles(args.boards)
    elif args.command == "marks":
        cmd_marks(args.boards)
    elif args.command == "count":
        cmd_count(args.boards, args.finger)
    else:
        cmd_browser(args.url, args.shots)


if __name__ == "__main__":
    main()
