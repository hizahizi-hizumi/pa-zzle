#!/usr/bin/env python3
"""ビルディングパズル（skyscrapers）スマホ操作の調査。標準ライブラリだけで動き、seed は固定。

    python3 skyscrapers_mobile.py layout           # マス・外の数字の帯・高さのボタンの大きさと、一画面に収まる n
    python3 skyscrapers_mobile.py read             # メモの字と、ビルの高さの差に使える px
    python3 skyscrapers_mobile.py taps             # 手ぶれで狙いどおりに押せる割合
    python3 skyscrapers_mobile.py zoom             # 拡大したときに一度に見える範囲
    python3 skyscrapers_mobile.py ops              # 操作の方法ごとの手数（問題を作って候補を消す順をなぞる）
    python3 skyscrapers_mobile.py mock 7 375 667   # 実寸の試し絵（HTML）を標準出力へ
    python3 skyscrapers_mobile.py all              # mock 以外の全部

前提（コードから読んだ値。1rem=16px）
- 端末は docs/開発/画面レビュー手順.md と scripts/screen-check-devices.cjs の2つ。Playwright の定義で
  iPhone 6 は 375×667、iPhone 16 は 393×659。320×568 は index.css の min-w-[320px] に合わせた参考。
- GamePlayFrame: ブランドの帯 28 + 見出し 72 + 下端の面 12 = 112px。main は px-2 py-2（魔方陣と同じ）。
- 盤面は n×n のマスと、四辺に太さ B px の外の数字の帯。
- 盤面の大きさ・帯の太さ・下の操作の並びは比べるための条件で、製品の決定ではない。
"""

from __future__ import annotations

import itertools
import math
import random
import statistics
import sys

DEVICES = [("iPhone 6 相当", 375, 667), ("iPhone 16 相当", 393, 659), ("320×568（参考）", 320, 568)]
FRAME = 112
PAD = 8  # main と footer の余白
GAP = 4  # ボタンの間
SIZES = range(4, 10)
BAND = 28

# 目安。どれも今のゲームをブラウザで測った値か、コードから計算した値に合わせた。
NANPURE_CELL_320 = 33.7  # ナンプレ 320×568 のマス（実測）
REFLECTION_CELL = 30.6  # リフレクション 10×10 iPhone 6 相当（美術館の調査の計算）
NANPURE_BUTTON_320 = 29.3  # ナンプレ 320×568 の数字のボタンの幅（実測）
NANPURE_NOTE = 9.28  # ナンプレ iPhone 6 相当のメモの字（実測）
NANPURE_NOTE_RATIO = 9.28 / (39.5 / 3)  # 字の大きさ ÷ メモの枠の幅


# ---------------------------------------------------------------- 配置


def footer_of(style: str, n: int, w: int) -> tuple[float, float, float]:
    """下の操作の (全体の高さ, 高さのボタンの幅, 高さのボタンの高さ)。"""
    inner = w - 2 * PAD
    if style == "1段":  # 高さ n 個・メモ・待ったを1行に並べる
        return 56 + PAD, (inner - GAP * (n + 1)) / (n + 2), 56
    if style == "2段":  # 操作の段（48px の丸いボタン）＋高さの段
        return 48 + 8 + 56 + PAD, (inner - GAP * (n - 1)) / n, 56
    if style == "ナンプレ":  # NanpureInputPanel: pt 8 + 64 + 12 + 56 + pb 12
        return 152, (w - 24 - GAP * (n - 1)) / n, 56
    if style == "高さ2段":  # 高さを2行に分け、右の列にメモと待ったを縦に並べる
        cols = math.ceil(n / 2)
        return 2 * 56 + 8 + PAD, (inner - 48 - 8 - GAP * (cols - 1)) / cols, 56
    raise ValueError(style)


STYLES = ["1段", "2段", "高さ2段", "ナンプレ"]


def cell_of(w: int, h: int, n: int, band: float, footer: float) -> tuple[float, str]:
    by_w = (w - 2 * PAD - 2 * band) / n
    by_h = (h - FRAME - 2 * PAD - footer - 2 * band) / n
    return (by_w, "幅") if by_w <= by_h else (by_h, "高さ")


def cmd_layout() -> None:
    print("## マス（px）。帯の太さ B ごと、下の操作は2段（footer 120px）")
    print("| 端末 | B | " + " | ".join(f"{n}×{n}" for n in SIZES) + " | 決めた辺 |")
    print("|" + "---|" * (len(SIZES) + 3))
    for name, w, h in DEVICES:
        for band in (24, 28, 32, 36):
            f = footer_of("2段", 6, w)[0]
            cs = [cell_of(w, h, n, band, f) for n in SIZES]
            print(f"| {name} | {band} | " + " | ".join(f"{c:.1f}" for c, _ in cs) + f" | {cs[0][1]} |")
    print(f"\n## 下の操作の並びごと（B={BAND}）。マス / 高さのボタンの幅")
    print("| 端末 | 並び | footer | " + " | ".join(f"{n}×{n}" for n in SIZES) + " |")
    print("|" + "---|" * (len(SIZES) + 3))
    for name, w, h in DEVICES:
        for style in STYLES:
            row = []
            for n in SIZES:
                f, bw, _ = footer_of(style, n, w)
                c, by = cell_of(w, h, n, BAND, f)
                row.append(f"{c:.1f}{'*' if by == '高さ' else ''} / {bw:.1f}")
            print(f"| {name} | {style} | {f:.0f} | " + " | ".join(row) + " |")
    print("* は高さで決まったマス")
    print("\n## 幅で決まる大きさのまま、下の操作に使える高さの上限（B は n に依らない）")
    for name, w, h in DEVICES:
        print(f"- {name}: {h - FRAME - 2 * PAD - (w - 2 * PAD):.0f}px")
    print(f"\n## 目安を満たす最大の n（4〜12 で見た。B={BAND}・2段）")
    for name, w, h in DEVICES:
        f = footer_of("2段", 6, w)[0]
        def upto(limit: float) -> int:
            return max((n for n in range(4, 13) if cell_of(w, h, n, BAND, f)[0] >= limit), default=0)
        print(f"- {name}: マス 44px 以上 {upto(44)}、40px 以上 {upto(40)}、{NANPURE_CELL_320}px 以上 {upto(NANPURE_CELL_320)}、{REFLECTION_CELL}px 以上 {upto(REFLECTION_CELL)}")


# ---------------------------------------------------------------- 読める大きさ


def note_grid(n: int) -> tuple[int, int]:
    return {4: (2, 2), 5: (3, 2), 6: (3, 2)}.get(n, (3, 3))


def note_font(cell: float, n: int, ratio: float) -> float:
    cols, rows = note_grid(n)
    return ratio * min(cell / cols, cell / rows)


ROOF_FONTS = {375: 18.75, 393: 19.65, 320: 16.0}  # ナンプレのマスの数字（実測）
ROOF_PER_FONT = 1.15
CELL_INSET = 1.5


def rise_step(cell: float, n: int, font: float) -> float:
    """ビルを自分のマスの中だけに描くとき、高さ1つ分の差に使える px。屋上は数字の 1.15 倍の正方形。"""
    return (cell - 2 * CELL_INSET - ROOF_PER_FONT * font) / (n - 1)


def cmd_read() -> None:
    print(f"## メモの字（px）。B={BAND}・2段。枠は 4×4 が 2×2、5・6 が 3列×2行、7〜9 が 3×3")
    print(f"ナンプレと同じ詰め方（字 = 枠の {NANPURE_NOTE_RATIO:.2f} 倍）/ 詰めた形（0.85 倍）。比べ: ナンプレ {NANPURE_NOTE}px")
    print("| 端末 | " + " | ".join(f"{n}×{n}" for n in SIZES) + " |")
    print("|" + "---|" * (len(SIZES) + 1))
    for name, w, h in DEVICES:
        row = []
        for n in SIZES:
            c, _ = cell_of(w, h, n, BAND, 120)
            row.append(f"{note_font(c, n, NANPURE_NOTE_RATIO):.1f} / {note_font(c, n, 0.85):.1f}")
        print(f"| {name} | " + " | ".join(row) + " |")
    print("\n## 高さ1つ分の差に使える px（屋上の数字はナンプレのマスの数字と同じ大きさ / 14px）")
    print("| 端末 | 数字 | " + " | ".join(f"{n}×{n}" for n in SIZES) + " |")
    print("|" + "---|" * (len(SIZES) + 2))
    for name, w, h in DEVICES:
        row = []
        for n in SIZES:
            c, _ = cell_of(w, h, n, BAND, 120)
            row.append(f"{rise_step(c, n, ROOF_FONTS[w]):.1f} / {rise_step(c, n, 14):.1f}")
        print(f"| {name} | {ROOF_FONTS[w]:g} / 14 | " + " | ".join(row) + " |")


# ---------------------------------------------------------------- 押し間違い


def within(half: float, sigma: float) -> float:
    return math.erf(half / (sigma * math.sqrt(2)))


def upto(x: float, sigma: float) -> float:
    return 0.5 * (1 + math.erf(x / (sigma * math.sqrt(2))))


def cmd_taps() -> None:
    print("## 中心を狙い、x・y が独立な正規分布のぶれで狙いどおりに押せる割合（%）。σ4 / σ8。2段・iPhone 6 相当")
    w, h = 375, 667
    print("| 的 | " + " | ".join(f"{n}×{n}" for n in SIZES) + " |")
    print("|" + "---|" * (len(SIZES) + 1))
    def fmt(f) -> str:
        return " / ".join(f"{100 * f(s):.1f}" for s in (4, 8))
    rows: dict[str, list[str]] = {}
    for n in SIZES:
        c, _ = cell_of(w, h, n, BAND, 120)
        rows.setdefault("マス", []).append(fmt(lambda s: within(c / 2, s) ** 2))
        rows.setdefault("端のマスから外の数字へ入る", []).append(fmt(lambda s: 1 - upto(c / 2, s)))
        rows.setdefault("外の数字（帯 28px のまま）", []).append(fmt(lambda s: within(BAND / 2, s) * within(c / 2, s)))
        rows.setdefault("外の数字（外側へ 8px 広げる）", []).append(
            fmt(lambda s: (upto(BAND / 2, s) - upto(-(BAND / 2 + PAD), s)) * within(c / 2, s)))
        rows.setdefault("外の数字から隣のマスへ入る", []).append(fmt(lambda s: 1 - upto(BAND / 2, s)))
        for style in ("1段", "2段", "高さ2段"):
            _, bw, bh = footer_of(style, n, w)
            rows.setdefault(f"高さのボタン（{style}）", []).append(fmt(lambda s: within(bw / 2, s) * within(bh / 2, s)))
    for label, cells in rows.items():
        print(f"| {label} | " + " | ".join(cells) + " |")
    print("\n## なぞって高さを変えるとき、狙った高さで止まる割合（指を離す位置のぶれ σ4 / σ8）と、高さ n までの指の移動")
    print("| 1つ分の移動 | 割合（%） | 4 | 6 | 9 |")
    print("|---|---|---|---|---|")
    for step in (8, 12, 16, 24):
        print(f"| {step}px | {fmt(lambda s: within(step / 2, s))} | {4 * step}px | {6 * step}px | {9 * step}px |")


# ---------------------------------------------------------------- 拡大


def cmd_zoom() -> None:
    print("## 拡大したとき、横に見える範囲（B=28 を拡大せずに四辺へ固定 / 帯ごと拡大）")
    print("| 端末 | マス | 固定した帯の間に見える列 | n | 帯ごと拡大した盤の幅に対する画面の割合 |")
    print("|---|---|---|---|---|")
    for name, w, _ in DEVICES[:2]:
        for c in (40, 44, 48):
            for n in (8, 9):
                visible = (w - 2 * PAD - 2 * BAND) / c
                scaled = c / ((w - 2 * PAD - 2 * BAND) / n)
                print(f"| {name} | {c} | {min(visible, n):.1f} | {n} | {min(1, 1 / scaled) * 100:.0f}% |")


# ---------------------------------------------------------------- 手数


def visible(seq: tuple[int, ...]) -> int:
    top = count = 0
    for v in seq:
        if v > top:
            top, count = v, count + 1
    return count


def latin(n: int, rng: random.Random) -> list[list[int]]:
    """巡回方陣の行・列・値を並べ替える（一様ではない）。"""
    r, c, v = (rng.sample(range(n), n) for _ in range(3))
    return [[v[(r[i] + c[j]) % n] + 1 for j in range(n)] for i in range(n)]


def trace(grid: list[list[int]], table: dict) -> list[tuple[list, list]] | None:
    """線ごとに「ありうる並び」を全部数えて候補を消す。線を1本見るたびの (決まったマス, 候補が減ったマス) を返す。"""
    n = len(grid)
    lines = [[(i, j) for j in range(n)] for i in range(n)] + [[(i, j) for i in range(n)] for j in range(n)]
    cand = {(i, j): set(range(1, n + 1)) for i in range(n) for j in range(n)}
    steps = []
    changed = True
    while changed:
        changed = False
        for line in lines:
            values = tuple(grid[i][j] for i, j in line)
            perms = table[(visible(values), visible(values[::-1]))]
            ok = [p for p in perms if all(p[k] in cand[cell] for k, cell in enumerate(line))]
            fixed, reduced = [], []
            for k, cell in enumerate(line):
                left = {p[k] for p in ok}
                if left != cand[cell]:
                    changed = True
                    cand[cell] = left
                    (fixed if len(left) == 1 else reduced).append((cell, frozenset(left)))
            if fixed or reduced:
                steps.append((fixed, reduced))
    return steps if all(len(s) == 1 for s in cand.values()) else None


def count_ops(steps: list, n: int, memo_limit: int) -> tuple[int, int, int]:
    """(マス→高さ, 高さ→マス, 書いたり消したりしたメモの数)。memo_limit=0 はメモを書かない人。

    メモは候補が memo_limit 個以下に絞れたときに書き、その後に減った分を消す。建てたビルの高さは同じ行と列の
    メモから自動で消える（魔方陣と同じ扱い）とした。
    """
    memo: dict[tuple[int, int], set[int]] = {}
    batches = []  # (メモか, [(マス, 高さ)])
    for fixed, reduced in steps:
        if fixed:
            batches.append((False, [(cell, next(iter(left))) for cell, left in fixed]))
            for (i, j), left in fixed:
                memo.pop((i, j), None)
                for (a, b), s in memo.items():
                    if a == i or b == j:
                        s -= left
        writes = []
        for cell, left in reduced:
            if len(left) <= memo_limit:
                old = memo.get(cell, set())
                writes += [(cell, h) for h in sorted(old ^ left)]
                memo[cell] = set(left)
        if writes:
            batches.append((True, writes))
    totals = []
    for cell_first in (True, False):
        taps, mode, held = 0, False, None
        for is_memo, items in batches:
            if is_memo != mode:
                taps, mode = taps + 1, is_memo
            key = 0 if cell_first else 1
            for item in sorted(items, key=lambda it: (it[key], it[1 - key])):
                if item[key] != held:
                    taps, held = taps + 1, item[key]
                taps += 1
        totals.append(taps)
    return totals[0], totals[1], sum(len(items) for m, items in batches if m)


def cmd_ops(count: int = 40) -> None:
    print(f"## 1問を間違えずに建て切るまでに押す回数（中央値）。seed 20261223、外の数字は全部あり、線の並びを数えるだけで解けた最大 {count}問（3000回まで作る）")
    print("| n | 作った数 | マス→高さ | 高さ→マス | 高さ→マスの下限 n²+n | 押すたびに変わる | なぞる（なぞりの回数） | メモあり: マス→高さ | メモあり: 高さ→マス | メモの字の数 |")
    print("|" + "---|" * 10)
    for n in range(4, 8):
        rng = random.Random(20261223 + n)
        table: dict = {}
        for p in itertools.permutations(range(1, n + 1)):
            table.setdefault((visible(p), visible(p[::-1])), []).append(p)
        plain, noted, tried = [], [], 0
        while len(plain) < count and tried < 3000:
            tried += 1
            steps = trace(latin(n, rng), table)
            if steps is None:
                continue
            plain.append(count_ops(steps, n, 0))
            noted.append(count_ops(steps, n, 3))
        med = lambda rows, k: statistics.median(r[k] for r in rows)
        print(f"| {n} | {len(plain)}/{tried} | {med(plain, 0):g} | {med(plain, 1):g} | {n * n + n} | {n * n * (n + 1) // 2} | {n * n} | {med(noted, 0):g} | {med(noted, 1):g} | {med(noted, 2):g} |")


# ---------------------------------------------------------------- 実寸の試し絵


def cmd_mock(n: int, w: int, h: int) -> None:
    """文字と高さの差が読めるかを見る絵。題材の見た目の案ではない。"""
    footer, bw, bh = footer_of("2段", n, w)
    c, _ = cell_of(w, h, n, BAND, footer)
    font = min(ROOF_FONTS.get(w, 18.0), 0.42 * c)
    step = max(0.0, rise_step(c, n, font))
    grid = latin(n, random.Random(7))
    side = n * c + 2 * BAND
    x0, y0 = (w - side) / 2, 100 + PAD
    cols, rows = note_grid(n)
    nf = note_font(c, n, NANPURE_NOTE_RATIO)
    out = [f'<!doctype html><meta name=viewport content="width=device-width"><style>body{{margin:0}}text{{font-family:sans-serif;text-anchor:middle;dominant-baseline:central}}</style><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="display:block;background:#e9ede6">']
    out.append(f'<rect width="{w}" height="100" fill="#cfd6cf"/>')
    for i in range(n):
        for j in range(n):
            x, y, v = x0 + BAND + j * c, y0 + BAND + i * c, grid[i][j]
            out.append(f'<rect x="{x + .5:.1f}" y="{y + .5:.1f}" width="{c - 1:.1f}" height="{c - 1:.1f}" fill="#fff"/>')
            if (i + j) % 3 == 0:  # メモのマス（全部の候補を書いた最も混む形）
                for k in range(n):
                    out.append(f'<text data-note x="{x + (k % cols + .5) * c / cols:.1f}" y="{y + (k // cols + .5) * c / rows:.1f}" font-size="{nf:.2f}" fill="#4b5563">{k + 1}</text>')
                continue
            roof, rise = ROOF_PER_FONT * font, step * (v - 1)
            rx, ry = x + (c - roof) / 2, y + c - CELL_INSET - roof - rise
            out.append(f'<rect x="{rx:.1f}" y="{ry + roof:.1f}" width="{roof:.1f}" height="{rise:.1f}" fill="#5b7088"/>')
            out.append(f'<rect x="{rx:.1f}" y="{ry:.1f}" width="{roof:.1f}" height="{roof:.1f}" fill="#d9e4ef" stroke="#5b7088"/>')
            out.append(f'<text x="{rx + roof / 2:.1f}" y="{ry + roof / 2:.1f}" font-size="{font:.2f}" font-weight="600" fill="#1f2937">{v}</text>')
    for k in range(n):
        row, col = tuple(grid[k]), tuple(grid[i][k] for i in range(n))
        mid = BAND + (k + .5) * c
        for x, y, v in [(BAND / 2, mid, visible(row)), (side - BAND / 2, mid, visible(row[::-1])), (mid, BAND / 2, visible(col)), (mid, side - BAND / 2, visible(col[::-1]))]:
            out.append(f'<text x="{x0 + x:.1f}" y="{y0 + y:.1f}" font-size="17" font-weight="600" fill="#1f2937">{v}</text>')
    fy = h - 12 - footer
    for k, label in enumerate(["メモ", "待った"]):
        out.append(f'<circle cx="{w / 2 - 36 + 72 * k}" cy="{fy + 24}" r="24" fill="#fff" stroke="#9ca3af"/><text x="{w / 2 - 36 + 72 * k}" y="{fy + 24}" font-size="12">{label}</text>')
    for k in range(n):
        out.append(f'<rect x="{PAD + k * (bw + GAP):.1f}" y="{fy + 56}" width="{bw:.1f}" height="{bh}" rx="6" fill="#fff" stroke="#9ca3af"/><text x="{PAD + k * (bw + GAP) + bw / 2:.1f}" y="{fy + 84}" font-size="22">{k + 1}</text>')
    out.append("</svg>")
    print("".join(out))


COMMANDS = {"layout": cmd_layout, "read": cmd_read, "taps": cmd_taps, "zoom": cmd_zoom, "ops": cmd_ops}


def main() -> None:
    name = sys.argv[1] if len(sys.argv) > 1 else "all"
    if name == "mock":
        cmd_mock(*(int(a) for a in sys.argv[2:5]))
    elif name == "all":
        for command in COMMANDS.values():
            command()
            print()
    else:
        COMMANDS[name]()


if __name__ == "__main__":
    main()
