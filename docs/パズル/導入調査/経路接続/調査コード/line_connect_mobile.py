"""経路接続（line-connect）スマホ操作の調査。

ブラウザは使わず、今のプレイ画面の骨格からマスの大きさを計算し、手ぶれを足した指でなぞる模擬で、
線がそれる割合と、ほかの線を意図せず切る割合を数える。標準ライブラリだけで動く。seed は固定。

    python3 line_connect_mobile.py layout   # 端末ごとのマスの大きさ・縦に入る行数・既存ゲームとの比較
    python3 line_connect_mobile.py hide     # 指で隠れるマスの数
    python3 line_connect_mobile.py trace    # なぞりの模擬（大きさ × 手ぶれ × 入力の決まり）
    python3 line_connect_mobile.py ablation # 入力の決まりを1つずつ外したときの差
    python3 line_connect_mobile.py inset    # 不感帯の幅を変えたときの差
    python3 line_connect_mobile.py cross    # わざとほかの線の上を通るとき・押した瞬間の切断
    python3 line_connect_mobile.py colors   # 組の数ごとの色の見分け・端点の字の大きさ

前提
- 骨格は一筆パズル（HitofudePuzzlePlay.tsx）: 帯 28 + 見出し 72 + main(px-4 py-2) + footer 112 + 下端の面 12。
- 端末は docs/開発/画面レビュー手順.md の2つ（Playwright の定義で 375×667 と 393×659）。
  320×568 はアプリの最小幅の参考。375×553 は、Safari のツールバーが出た小さい端末を想定した推測の値。
- なぞりの補間（1/6 マス刻み）と不感帯（0.15）の式は frontend/src/games/hitofude-puzzle/ui/board/finger-trace.ts と
  puzzle/transitions.ts の traceHitofudePuzzle を写し、複数の線と「ほかの線を切る」を足した。
- 盤面は、蛇行する全マスの路を局所変形し、切り分けて作る。答えが1通りかは見ていない（操作の計測には要らない）。
  組の数は「マス数 / 8」を丸めた仮の条件で、難易度の観点の決定ではない。
"""

from __future__ import annotations

import functools
import math
import random
import sys

DEVICES = [
    ("iPhone 6 相当", 375, 667),
    ("iPhone 16 相当", 393, 659),
    ("320×568（参考）", 320, 568),
    ("375×553（推測の参考）", 375, 553),
]
CHROME = 28 + 72 + 12 + 112 + 2 * 8


def cell_size(w: int, h: int, cols: int, rows: int, px: int = 16) -> tuple[float, str]:
    by_w, by_h = (w - 2 * px) / cols, (h - CHROME) / rows
    return (by_w, "幅") if by_w <= by_h else (by_h, "高")


# ---------------------------------------------------------------- layout


def cmd_layout() -> None:
    print("## 正方形の盤面のマス（px）")
    for px in (16, 12, 8):
        print(f"main の左右の余白 {px}px")
        for name, w, h in DEVICES:
            cells = [cell_size(w, h, n, n, px) for n in range(5, 11)]
            print(f"  {name}: " + " ".join(f"{n}×{n}={c:.1f}{b}" for n, (c, b) in zip(range(5, 11), cells)))
    print("\n## 縦長の盤面のマス（余白 16px。高 は高さで決まる）")
    for name, w, h in DEVICES:
        print(name, f"main の高さ {h - CHROME}px")
        for cols in range(6, 11):
            row = [cell_size(w, h, cols, r) for r in range(cols, cols + 5)]
            print(f"  {cols}列: " + " ".join(f"{r}行={c:.1f}{b}" for r, (c, b) in zip(range(cols, cols + 5), row)))
    print("\n## 既存ゲームの最大盤面のマス（式は美術館の調査コードから写した）")
    for name, w, h in DEVICES[:3]:
        main_h = h - CHROME
        hitofude = min(w - 32, main_h, 640) / 8
        takuzu = (min(w - 24, main_h, 672) - 28) / 8
        bridges = min(w - 16, main_h) / 10.4
        reflection = min(w - 8, h - 28 - 72 - 16 - 60 - 12, 704) / 12
        light_up = (min(w - 24, main_h) - 4) / 10
        nanpure = (min(0.96 * w, h - 192, 608) - 4) / 9
        print(f"  {name}: 一筆8×8 {hitofude:.1f} タクズ8×8 {takuzu:.1f} ナンプレ9×9 {nanpure:.1f} 美術館10×10 {light_up:.1f} 橋10×10 {bridges:.1f} リフレクション10×10 {reflection:.1f}")


# ---------------------------------------------------------------- hide


def cmd_hide() -> None:
    """先端のマスの中心を触る指。指先は直径 60px の円、指の腹は右下 45° へ伸びる幅 60px の帯（どちらも仮定）。"""
    radius, step = 30.0, 1 / 12
    print("マス | 円が半分以上隠すマス | 円と指の腹が半分以上隠すマス（周り7×7） | 半分以上隠れる隣（上右下左）円だけ / 指の腹まで")
    for s in (57.2, 49.0, 42.9, 38.1, 34.3, 31.2, 28.6):
        res = {}
        for finger in (False, True):
            covered = set()
            for r in range(-3, 4):
                for c in range(-3, 4):
                    hit = total = 0
                    y = -0.5 + step / 2
                    while y < 0.5:
                        x = -0.5 + step / 2
                        while x < 0.5:
                            px, py = (c + x) * s, (r + y) * s
                            total += 1
                            t = max(0.0, (px + py) / 2) if finger else 0.0
                            hit += math.hypot(px - t, py - t) <= radius
                            x += step
                        y += step
                    if hit * 2 >= total:
                        covered.add((r, c))
            res[finger] = covered
        near = [(-1, 0), (0, 1), (1, 0), (0, -1)]
        marks = ["".join(m for m, d in zip("上右下左", near) if d in res[f]) or "無し" for f in (False, True)]
        print(f"{s:5.1f} | {len(res[False])} | {len(res[True])} | {marks[0]} / {marks[1]}")


# ---------------------------------------------------------------- 盤面を作る


def make_lines(rng: random.Random, w: int, h: int, pairs: int, shortest: int = 3) -> list[list[int]]:
    path = [r * w + (w - 1 - c if r % 2 else c) for r in range(h) for c in range(w)]

    def near(a: int, b: int) -> bool:
        return abs(a // w - b // w) + abs(a % w - b % w) == 1

    for _ in range(w * h * 30):
        if rng.random() < 0.5:
            path.reverse()
        options = [j for j in range(2, len(path)) if near(path[0], path[j])]
        if options:
            j = rng.choice(options)
            path[:j] = path[:j][::-1]
    while True:
        cuts = [0, *sorted(rng.sample(range(1, w * h), pairs - 1)), w * h]
        if all(b - a >= shortest for a, b in zip(cuts, cuts[1:])):
            return [path[a:b] for a, b in zip(cuts, cuts[1:])]


# ---------------------------------------------------------------- 指の軌跡


def finger_points(rng: random.Random, cells: list[int], w: int, s: float, sigma: float, model: str) -> list[tuple[float, float]]:
    """マスの中心を結ぶ折れ線を 1/4 マスごとに取り、手ぶれを足す（座標はマス幅 1）。

    indep: 点ごとに独立な正規分布（一筆パズルの PoC と同じ。実際の指より荒い）
    smooth: 40px 動くごとに相関が 1/e になる、なめらかなずれ。角は前後 1/4 マスの平均で丸める
    """
    base = [(c % w + 0.5, c // w + 0.5) for c in cells]
    pts = [base[0]]
    for (x0, y0), (x1, y1) in zip(base, base[1:]):
        pts += [(x0 + (x1 - x0) * k / 4, y0 + (y1 - y0) * k / 4) for k in range(1, 5)]
    sd = sigma / s
    if model == "indep":
        return [(x + rng.gauss(0, sd), y + rng.gauss(0, sd)) for x, y in pts]
    last = len(pts) - 1
    rounded = [
        tuple(sum(pts[min(max(i + d, 0), last)][a] for d in (-1, 0, 1)) / 3 for a in (0, 1)) for i in range(len(pts))
    ]
    rounded[0], rounded[-1] = pts[0], pts[-1]
    keep = math.exp(-(s / 4) / 40)
    ex, ey = rng.gauss(0, sd), rng.gauss(0, sd)
    out = []
    for x, y in rounded:
        out.append((x + ex, y + ey))
        ex = keep * ex + math.sqrt(1 - keep * keep) * rng.gauss(0, sd)
        ey = keep * ey + math.sqrt(1 - keep * keep) * rng.gauss(0, sd)
    return out


# ---------------------------------------------------------------- 入力の決まり

RULES = {
    # provisional: 指を離すまで切断を仮にする / inset: 不感帯 / guard: ほかの線のマスへ入るときの不感帯
    # goal: 相手の丸へ入るときの不感帯（負なら手前で入る）
    # corner: 斜めに移ったとき、直前のマスへ戻る角と、ほかの線を切らない角を先に選ぶ / rewind: なぞり中に自分の線へ入ると巻き戻す
    "A 即切断・不感帯なし": dict(provisional=False, inset=0.0, guard=0.0, corner=False, rewind=False),
    "B 即切断・不感帯15%": dict(provisional=False, inset=0.15, guard=0.15, corner=False, rewind=False),
    "C 仮の切断・15%": dict(provisional=True, inset=0.15, guard=0.15, corner=False, rewind=False),
    "D Cと角の選び方": dict(provisional=True, inset=0.15, guard=0.15, corner=True, rewind=False),
    "E Dとほかの線だけ30%": dict(provisional=True, inset=0.15, guard=0.30, corner=True, rewind=False),
    "G Eと相手の丸へ吸い付き": dict(provisional=True, inset=0.15, guard=0.30, corner=True, rewind=False, goal=-0.15),
    "R Cと相手の丸へ吸い付き（推奨）": dict(provisional=True, inset=0.15, guard=0.15, corner=False, rewind=False, goal=-0.15),
}


def stroke(points, start: int, goal: int, w: int, h: int, others: dict[int, int], ends: set[int], rule: dict):
    """1回のなぞり。others はマス → 線の番号。戻り値は (引けた線, 切れたままの線の番号, 一瞬でも通った線の番号)。"""
    cur = [start]
    cell = start
    alive = dict(others)
    touched: set[int] = set()

    def near(a: int, b: int) -> bool:
        return abs(a // w - b // w) + abs(a % w - b % w) == 1

    def can(c: int) -> bool:
        return c == goal or c not in ends

    def push(c: int) -> None:
        cur.append(c)
        if c in alive:
            touched.add(alive[c])
            if not rule["provisional"]:
                gone = alive[c]
                for k in [k for k, v in alive.items() if v == gone]:
                    del alive[k]

    def apply(frm: int, to: int, horizontal: bool) -> None:
        head = cur[-1]
        if to == head:
            return
        moved = frm == head
        if to in cur:
            if len(cur) >= 2 and cur[-2] == to:
                cur.pop()
            elif moved and len(cur) >= 3 and cur[-3] == to:
                del cur[-2:]
            elif rule["rewind"]:
                del cur[cur.index(to) + 1 :]
            return
        if head == goal and len(cur) > 1:  # つながった線は、戻る動きだけを受ける
            return
        if near(head, to):
            if can(to):
                push(to)
            return
        if not moved or abs(head // w - to // w) != 1 or abs(head % w - to % w) != 1:
            return
        a, b = (head // w) * w + to % w, (to // w) * w + head % w
        corners = [a, b] if horizontal else [b, a]
        if rule["corner"]:
            corners.sort(key=lambda c: (not (len(cur) >= 2 and cur[-2] == c), c in alive))
        for c in corners:
            if rule["corner"] and len(cur) >= 2 and cur[-2] == c and can(to):
                cur.pop()
                push(to)
                return
            if c not in cur and can(c) and c != goal and can(to):
                push(c)
                push(to)
                return

    def offset(v: float, lo: int, inset: float) -> int:
        return -1 if v <= lo - inset else 1 if v >= lo + 1 + inset else 0

    def finger_cell(x: float, y: float) -> int:
        r, c = divmod(cell, w)
        x, y = min(max(x, 0), w), min(max(y, 0), h)
        if "goal" in rule and near(cell, goal) and near(cur[-1], goal):
            inset = rule["goal"]
            if (r + offset(y, r, inset)) * w + c + offset(x, c, inset) == goal:
                return goal
        for inset in (rule["inset"], rule["guard"]):
            nr, nc = r + offset(y, r, inset), c + offset(x, c, inset)
            if not (0 <= nr < h and 0 <= nc < w):
                return cell
            nxt = nr * w + nc
            if nxt not in alive or inset == rule["guard"]:
                return nxt
        return cell

    px, py = points[0]
    for x, y in points[1:]:
        dx, dy = x - px, y - py
        n = max(1, math.ceil(math.hypot(dx, dy) * 6))
        for k in range(1, n + 1):
            nxt = finger_cell(px + dx * k / n, py + dy * k / n)
            if nxt != cell:
                apply(cell, nxt, abs(dx) >= abs(dy))
                cell = nxt
        px, py = x, y
    left = touched if not rule["provisional"] else {others[c] for c in cur if c in others}
    return cur, left, touched


@functools.lru_cache(maxsize=1)
def make_trials(w: int, h: int, s: float, sigma: float, model: str, boards: int, seed: int = 20261222):
    """盤面・線を引く順・指の動き。同じ条件なら、どの決まりでも同じものを使う。"""
    rng = random.Random(f"{seed}-{w}-{h}-{s:.2f}-{sigma}-{model}")
    pairs = round(w * h / 8)
    trials = []
    for _ in range(boards):
        lines = make_lines(rng, w, h, pairs)
        rng.shuffle(lines)
        lines = [line if rng.random() < 0.5 else line[::-1] for line in lines]
        trials.append((lines, [finger_points(rng, line, w, s, sigma, model) for line in lines]))
    return trials


def simulate(w: int, h: int, s: float, sigma: float, model: str, rule: dict, boards: int) -> dict[str, float]:
    """1問を正しい道筋どおりになぞる。指は見て直さない（それた後も道筋をなぞり続ける）ので、多めに出る。

    1本ごとに、次の線に進む前に盤面を正しい形へ直す。数えるのは1問あたりの平均。
    """
    total = dict(strokes=0, short=0, off=0, cut=0, flash=0, press=0, snap=0, clean=0)
    for lines, fingers in make_trials(w, h, s, sigma, model, boards):
        ends = {c for line in lines for c in (line[0], line[-1])}
        drawn: dict[int, int] = {}
        clean = True
        for i, (line, pts) in enumerate(zip(lines, fingers)):
            x, y = pts[0]
            total["press"] += math.floor(y) * w + math.floor(x) != line[0]
            # 押した所から 0.75 マス以内で最も近い丸をつかむとき、違う丸をつかむか、何もつかめないか
            nearest = min(ends, key=lambda c: math.hypot(c % w + 0.5 - x, c // w + 0.5 - y))
            total["snap"] += nearest != line[0] or math.hypot(line[0] % w + 0.5 - x, line[0] // w + 0.5 - y) > 0.75
            got, left, touched = stroke(pts, line[0], line[-1], w, h, drawn, ends, rule)
            total["strokes"] += 1
            if got != line:
                total["short" if got == line[: len(got)] else "off"] += 1
            total["cut"] += len(left)
            total["flash"] += len(touched)
            clean &= got == line and not left
            drawn.update((c, i) for c in line)
        total["clean"] += clean
    return {k: v / boards for k, v in total.items()}


HEAD = "盤面 | マス | 手ぶれ | 決まり | 線の数 | 手前で止まった線 | 違う道になった線 | 切れたまま | 通った（一瞬も含む） | 押し外し | 近い丸をつかむときの押し外し | 全部1回で引けた問"


def show(label: str, s: float, model: str, sigma: float, name: str, r: dict[str, float]) -> None:
    print(
        f"{label} | {s:.1f} | {model} σ{sigma:g} | {name} | {r['strokes']:.0f} | {r['short']:.2f} | {r['off']:.2f} | {r['cut']:.2f} | "
        f"{r['flash']:.2f} | {r['press']:.2f} | {r['snap']:.2f} | {r['clean'] * 100:.0f}%"
    )


SIZES = [(6, 6), (7, 7), (8, 8), (9, 9), (10, 10)]


def cmd_trace(boards: int = 200) -> None:
    print(f"## 大きさごと（iPhone 6 相当・余白 16px、{boards} 盤面ずつ。数は1問あたりの平均）\n{HEAD}")
    for w, h in [*SIZES, (6, 7), (7, 8), (8, 9), (8, 10), (9, 11)]:
        s = cell_size(375, 667, w, h)[0]
        for model, sigma in (("smooth", 4), ("smooth", 6), ("smooth", 8), ("indep", 8)):
            for name in ("B 即切断・不感帯15%", "R Cと相手の丸へ吸い付き（推奨）"):
                show(f"{w}×{h}", s, model, sigma, name[0], simulate(w, h, s, sigma, model, RULES[name], boards))


def cmd_ablation(boards: int = 200) -> None:
    print(f"## 入力の決まりごと（iPhone 6 相当・余白 16px、{boards} 盤面ずつ。同じ盤面・同じ指の動き）\n{HEAD}")
    extra = {"H Rとなぞり中の巻き戻し": {**RULES["R Cと相手の丸へ吸い付き（推奨）"], "rewind": True}}
    for w, h in ((8, 8), (10, 10)):
        s = cell_size(375, 667, w, h)[0]
        for model, sigma in (("smooth", 6), ("smooth", 8), ("indep", 8)):
            for name, rule in {**RULES, **extra}.items():
                show(f"{w}×{h}", s, model, sigma, name, simulate(w, h, s, sigma, model, rule, boards))


def cmd_inset(boards: int = 200) -> None:
    print(f"## 不感帯の幅（smooth、{boards} 盤面ずつ。R の形で inset / guard だけ変える）\n{HEAD}")
    for w, h in ((8, 8), (10, 10)):
        s = cell_size(375, 667, w, h)[0]
        for sigma in (6, 8):
            for inset, guard in ((0.0, 0.0), (0.1, 0.1), (0.15, 0.15), (0.2, 0.2), (0.25, 0.25), (0.15, 0.3), (0.15, 0.4), (0.2, 0.35)):
                rule = dict(provisional=True, inset=inset, guard=guard, corner=False, rewind=False, goal=-0.15)
                show(f"{w}×{h}", s, "smooth", sigma, f"{inset}/{guard}", simulate(w, h, s, sigma, "smooth", rule, boards))


def cmd_cross(boards: int = 200) -> None:
    """わざとほかの線の上を通って引き直すときと、押した瞬間の切断。"""
    print(f"## ほかの線が全マスにある盤面で、その上を通って引く（iPhone 6 相当、{boards} 盤面ずつ。1問あたり）")
    print("ほかの線は、別の盤面の線を丸以外のマスに置いたもの")
    print("盤面 | 手ぶれ | ほかの線へ入る不感帯 | 線の数 | 思った道と違った線")
    for w, h in ((8, 8), (10, 10)):
        s = cell_size(375, 667, w, h)[0]
        for sigma in (4, 6, 8):
            trials = make_trials(w, h, s, sigma, "smooth", boards)
            for guard in (0.15, 0.3, 0.4):
                rule = dict(provisional=True, inset=0.15, guard=guard, corner=False, rewind=False, goal=-0.15)
                wrong = strokes = 0
                for k, (lines, fingers) in enumerate(trials):
                    ends = {c for line in lines for c in (line[0], line[-1])}
                    other = trials[(k + 1) % len(trials)][0]
                    drawn = {c: i for i, line in enumerate(other) for c in line if c not in ends}
                    for line, pts in zip(lines, fingers):
                        strokes += 1
                        wrong += stroke(pts, line[0], line[-1], w, h, drawn, ends, rule)[0] != line
                print(f"{w}×{h} | σ{sigma} | {guard} | {strokes / boards:.0f} | {wrong / boards:.2f}")
    print("\n## 丸を押したつもりで、先に引いてある別の線のマスを押した数（1問あたり）")
    for w, h in SIZES:
        s = cell_size(375, 667, w, h)[0]
        out = []
        for sigma in (4, 6, 8):
            hit = 0
            for lines, fingers in make_trials(w, h, s, sigma, "smooth", boards):
                drawn: set[int] = set()
                for line, pts in zip(lines, fingers):
                    x, y = pts[0]
                    hit += 0 <= x < w and 0 <= y < h and math.floor(y) * w + math.floor(x) in drawn
                    drawn.update(line)
            out.append(f"σ{sigma} {hit / boards:.2f}")
        print(f"{w}×{h} {s:.1f}px: " + " / ".join(out))


# ---------------------------------------------------------------- 色

WATER_SORT = ["#ed0936", "#0a71fd", "#01bd6e", "#fec301", "#854aa3", "#fd7204", "#69e8fc", "#dc7bba", "#c6f088", "#aaa4ff", "#c4c4c4", "#00948c"]
# Machado, Oliveira, Fernandes (2009) の、強さ 1.0 の変換行列（線形 RGB）。値は記憶から書いた。各行の和が 1 になることだけ確かめる。
CVD = {
    "1型": ((0.152286, 1.052583, -0.204868), (0.114503, 0.786281, 0.099216), (-0.003882, -0.048116, 1.051998)),
    "2型": ((0.367322, 0.860646, -0.227968), (0.280085, 0.672501, 0.047413), (-0.011820, 0.042940, 0.968881)),
    "3型": ((1.255528, -0.076749, -0.178779), (-0.078411, 0.930809, 0.147602), (0.004733, 0.691367, 0.303900)),
}


def linear(hexa: str) -> tuple[float, float, float]:
    v = [int(hexa[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def luminance(hexa: str) -> float:
    r, g, b = linear(hexa)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def lab(rgb) -> tuple[float, float, float]:
    r, g, b = (min(max(x, 0.0), 1.0) for x in rgb)
    xyz = (
        (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
        0.2126729 * r + 0.7151522 * g + 0.0721750 * b,
        (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883,
    )
    f = [t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])


def views(hexa: str) -> list[tuple[float, float, float]]:
    rgb = linear(hexa)
    return [lab(rgb)] + [lab([sum(m * x for m, x in zip(row, rgb)) for row in mat]) for mat in CVD.values()]


def ciede2000(p, q) -> float:
    l1, a1, b1 = p
    l2, a2, b2 = q
    cm = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    g = 0.5 * (1 - math.sqrt(cm**7 / (cm**7 + 25**7)))
    a1, a2 = a1 * (1 + g), a2 * (1 + g)
    c1, c2 = math.hypot(a1, b1), math.hypot(a2, b2)
    h1, h2 = math.degrees(math.atan2(b1, a1)) % 360, math.degrees(math.atan2(b2, a2)) % 360
    dl, dc = l2 - l1, c2 - c1
    dh = h2 - h1
    if c1 * c2 == 0:
        dh = 0
    elif dh > 180:
        dh -= 360
    elif dh < -180:
        dh += 360
    dhh = 2 * math.sqrt(c1 * c2) * math.sin(math.radians(dh / 2))
    lm, cm = (l1 + l2) / 2, (c1 + c2) / 2
    if c1 * c2 == 0:
        hm = h1 + h2
    elif abs(h1 - h2) <= 180:
        hm = (h1 + h2) / 2
    else:
        hm = (h1 + h2 + 360) / 2 if h1 + h2 < 360 else (h1 + h2 - 360) / 2
    t = 1 - 0.17 * math.cos(math.radians(hm - 30)) + 0.24 * math.cos(math.radians(2 * hm)) + 0.32 * math.cos(math.radians(3 * hm + 6)) - 0.2 * math.cos(math.radians(4 * hm - 63))
    sl = 1 + 0.015 * (lm - 50) ** 2 / math.sqrt(20 + (lm - 50) ** 2)
    sc, sh = 1 + 0.045 * cm, 1 + 0.015 * cm * t
    rt = -2 * math.sqrt(cm**7 / (cm**7 + 25**7)) * math.sin(math.radians(60 * math.exp(-(((hm - 275) / 25) ** 2))))
    return math.sqrt((dl / sl) ** 2 + (dc / sc) ** 2 + (dhh / sh) ** 2 + rt * dc / sc * dhh / sh)


def closest(colors: list[str]) -> list[float]:
    v = [views(c) for c in colors]
    return [min(ciede2000(v[i][k], v[j][k]) for i in range(len(v)) for j in range(i)) for k in range(4)]


def cmd_colors() -> None:
    # 実装の確かめ: Sharma ほか (2005) の検算の組の1つ。期待値 2.0425
    print(f"CIEDE2000 の検算 {ciede2000((50, 2.6772, -79.7751), (50, 0, -82.7485)):.4f}（期待 2.0425）")
    print("変換行列の行の和 " + " ".join(f"{sum(r):.3f}" for m in CVD.values() for r in m))
    print("\n## 最も近い2色の差（CIEDE2000）: 標準 / 1型 / 2型 / 3型")
    for n in (6, 8, 10, 12):
        print(f"ウォーターソートの先頭 {n} 色: " + " / ".join(f"{x:.1f}" for x in closest(WATER_SORT[:n])))
    levels = (0, 51, 102, 153, 204, 255)
    grid = [f"#{r:02x}{g:02x}{b:02x}" for r in levels for g in levels for b in levels]
    for label, ground in (("明るい盤 #f5f5f4", "#f5f5f4"), ("暗い盤 #292524", "#292524")):
        pool = [c for c in grid if contrast(c, ground) >= 3]
        vs = [views(c) for c in pool]
        size = len(pool)
        normal = [[0.0] * size for _ in range(size)]
        worst = [[0.0] * size for _ in range(size)]
        for i in range(size):
            for j in range(i):
                d = [ciede2000(vs[i][k], vs[j][k]) for k in range(4)]
                normal[i][j] = normal[j][i] = d[0]
                worst[i][j] = worst[j][i] = min(d)
        print(f"\n{label} に 3:1 以上の {size} 色から、最も近い2色の差が大きくなるよう選んだとき")
        for n in (4, 6, 8, 10, 12, 14, 16):
            out = []
            for dist in (normal, worst):
                best = 0.0
                for first in range(0, size, 5):
                    chosen = [first]
                    gap = list(dist[first])
                    while len(chosen) < n:
                        k = max(range(size), key=gap.__getitem__)
                        chosen.append(k)
                        gap = [min(a, b) for a, b in zip(gap, dist[k])]
                    best = max(best, min(dist[a][b] for a in chosen for b in chosen if a != b))
                out.append(best)
            print(f"  {n:2d} 組: 標準の見え方だけで選ぶ {out[0]:.1f} / 4つの見え方の全部で選ぶ {out[1]:.1f}")
    print("\n## 端点の丸（直径 0.7 マス）に入る字（字の幅 0.56em・高さ 0.72em を仮定、丸の 90% に収める。1桁は 0.5 マスを上限）")
    for s in (57.2, 49.0, 42.9, 38.1, 34.3, 28.8):
        one = min(0.63 * s / math.hypot(0.56, 0.72), 0.5 * s)
        two = 0.63 * s / math.hypot(1.12, 0.72)
        print(f"マス {s:.1f}px: 丸 {0.7 * s:.1f}px・1桁 {one:.1f}px・2桁 {two:.1f}px")
    print("字の色を白と黒の濃い方にしたときの最小のコントラスト（ウォーターソートの12色）: " + f"{min(max(contrast(c, '#ffffff'), contrast(c, '#000000')) for c in WATER_SORT):.1f}")


if __name__ == "__main__":
    commands = dict(layout=cmd_layout, hide=cmd_hide, trace=cmd_trace, ablation=cmd_ablation, inset=cmd_inset, cross=cmd_cross, colors=cmd_colors)
    if len(sys.argv) != 2 or sys.argv[1] not in commands:
        sys.exit(f"使い方: line_connect_mobile.py {' | '.join(commands)}")
    commands[sys.argv[1]]()
