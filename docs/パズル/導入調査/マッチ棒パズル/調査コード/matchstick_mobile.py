"""マッチ棒パズル（matchstick）スマホ操作の調査。標準ライブラリだけ、seed 固定。

    python3 <このファイル> layout    # 式の長さごとの棒の長さと、押し当てられる割合（1行・2行）
    python3 <このファイル> pick      # 棒の長さ・数字の間隔・受ける距離と、押し当てられる割合
    python3 <このファイル> operator  # 「−」のますの2つの置き場所の離し方と、押し当てられる割合
    python3 <このファイル> problems  # 答えが1つの問題を作り、答えの動かし方を押し当てられる割合・動かす距離・「＝」の移動
    python3 <このファイル> switch    # 持っている間の、置く・持ち替えるの分け方
    python3 <このファイル> misses    # 持ち替えの決まりごとに、1問を一度も外さず動かせる割合（約1分）
    python3 <このファイル> scroll    # 棒の長さを保って横に送るとき、持つ棒と置き場所が同時に見えるか
    python3 <このファイル> all       # 上の全部
    python3 <このファイル> browser [--shots <ディレクトリ>]  # Chromium（node と Playwright が要る）

前提（rem は 16px）
- 端末は docs/開発/画面レビュー手順.md のスマートフォン2つ。
- 縦: ブランドの帯 28、見出し 72、盤の下の帯（48px のボタン1つと余白 = 97）か下の余白だけ 27、画面の下端の面 12。
- 横: 左右の余白 16px ずつと、端の棒の太さの半分 4px ずつ。
- 棒はどれも同じ長さ L。数字は幅 L・高さ 2L。記号の棒の長さ、数字と数字の間、数字と記号の間は L に対する比で決める。
- 指のぶれは、狙う棒の真ん中を中心に、x・y に独立な正規分布 σ4 / 6 / 8px（既存の導入調査と同じ仮定。人の実測ではない）。
"""

from __future__ import annotations

import argparse
import itertools
import math
import os
import random
import statistics
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

SEED = 20270102
DEVICES = {"iPhone 6 相当": (375, 667), "iPhone 16 相当": (393, 659)}
SIDE = 20
TOP, BOTTOM = 100, 12
FOOT = {"盤の下にボタン1つ": 97, "盤の下に何も置かない": 27}
OP = 0.8  # 記号の棒の長さ（L に対する比）
INSET = 0.1  # 棒の両端を角から空ける長さ（L に対する比）
SHAPES = [
    "1+1=1", "11+1=1", "11+1=11", "11+11=11", "11+11=111",
    "1+1+1=1", "1+1+1=11", "11+1+1=11", "11+11+1=11", "11+11+11=11", "1+1+1+1=1", "1+1+1+1=11",
]
G2 = 0.3  # 数字と記号の間（L に対する比）。狭いほど棒を長くできるので、くっついて見えない下限として置いた
GAPS = [0.375, 0.5, 0.6, 0.7, 0.8]  # 数字どうしの間の候補

# 数字の棒: 0上 1左上 2右上 3中 4左下 5右下 6下（見本と同じ順）
DIGIT = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111]
MASKS = {d: [m] for d, m in enumerate(DIGIT)}
for m, d in ((122, 6), (47, 9), (39, 7), (18, 1)):
    MASKS[d].append(m)
OPS = {"-": (1, 0), "+": (1, 1), "=": (2, 0)}


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


def pct(v: float) -> str:
    return f"{v * 100:.1f}"


# ---------------------------------------------------------------- 大きさ


def counts(shape: str) -> tuple[int, int]:
    d = sum(c.isdigit() for c in shape)
    return d, len(shape) - d


def units(row: str, g1: float, g2: float) -> float:
    """1行の幅（L の何倍か）。"""
    w = sum(1 if c.isdigit() else OP for c in row)
    return w + sum(g1 if a.isdigit() and b.isdigit() else g2 for a, b in zip(row, row[1:]))


def length(device: str, rows: list[str], g1: float, g2: float) -> float:
    return (DEVICES[device][0] - 2 * SIDE) / max(units(r, g1, g2) for r in rows)


def positions(row: str, g1: float, g2: float) -> list[float]:
    xs, x = [], 0.0
    for i, c in enumerate(row):
        if i:
            x += g1 if c.isdigit() and row[i - 1].isdigit() else g2
        xs.append(x)
        x += 1 if c.isdigit() else OP
    return xs


def digit_sticks(x: float) -> list[tuple[float, float, float, float]]:
    a, b = INSET, 1 - INSET
    return [(x + a, 0, x + b, 0), (x, a, x, b), (x + 1, a, x + 1, b), (x + a, 1, x + b, 1),
            (x, 1 + a, x, 1 + b), (x + 1, 1 + a, x + 1, 1 + b), (x + a, 2, x + b, 2)]


# ---------------------------------------------------------------- 押し当て


@lru_cache(None)
def blur(sigma: float) -> list[tuple[float, float, float]]:
    """正規分布の点。一様にばらけた列（R2 列）から作り、斜めの境に点がそろわないようにする。"""
    n, inv = 3000, statistics.NormalDist(0, sigma).inv_cdf
    a, b = 0.7548776662466927, 0.5698402909980532
    return [(inv((0.5 + a * k) % 1), inv((0.5 + b * k) % 1), 1 / n) for k in range(1, n + 1)]


def dist(s: tuple[float, float, float, float], x: float, y: float) -> float:
    dx, dy = s[2] - s[0], s[3] - s[1]
    n = dx * dx + dy * dy
    t = max(0.0, min(1.0, ((x - s[0]) * dx + (y - s[1]) * dy) / n)) if n else 0.0
    return math.hypot(x - s[0] - t * dx, y - s[1] - t * dy)


def hit(aim: tuple[float, float], good: list, bad: list, size: float, sigma: float, reach: float = math.inf) -> tuple[float, float, float]:
    """狙いどおり / 別の棒 / 何も選ばない。good と bad は L を1とした線分。"""
    far = 4 * sigma / size + 0.01
    near = [s for s in bad if dist(s, *aim) < 2 * far]
    ok = wrong = 0.0
    for dx, dy, w in blur(sigma):
        x, y = aim[0] + dx / size, aim[1] + dy / size
        g = min(dist(s, x, y) for s in good)
        b = min((dist(s, x, y) for s in near), default=math.inf)
        if min(g, b) * size > reach:
            continue
        if g <= b:
            ok += w
        else:
            wrong += w
    return ok, wrong, max(0.0, 1 - ok - wrong)


def center(s: tuple[float, float, float, float]) -> tuple[float, float]:
    return (s[0] + s[2]) / 2, (s[1] + s[3]) / 2


def row_sticks(row: str, g1: float, g2: float) -> list[tuple[int, int, tuple[float, float, float, float]]]:
    """どの位置にも棒がある（数字は全部8、記号は「−」）ときの、(ます, 番号, 線分)。取り違えがいちばん多い場合。"""
    out = []
    for i, (c, x) in enumerate(zip(row, positions(row, g1, g2))):
        if c.isdigit():
            out += [(i, k, s) for k, s in enumerate(digit_sticks(x))]
        else:
            out.append((i, 0, (x, 1, x + OP, 1)))
    return out


@lru_cache(None)
def worst(run: int, g1: float, size: float, sigma: float) -> tuple[float, float]:
    """けた数 run の数（両隣は記号）の棒のうち、いちばん当てにくい棒と、平均。全部のけたが8。"""
    row = "-" + "8" * run + "-"
    all_ = row_sticks(row, g1, G2)
    got = []
    for i, _, s in all_:
        if row[i].isdigit():
            # 全部の位置に棒があるので、1.1L より遠い棒は手前の棒に必ず負ける
            bad = [t for _, _, t in all_ if t != s and dist(t, *center(s)) < 1.1]
            got.append(hit(center(s), [s], bad, size, sigma)[0])
    return min(got), statistics.mean(got)


def longest(rows: list[str]) -> int:
    return max(len(n) for r in rows for n in "".join(c if c.isdigit() else " " for c in r).split())


def folds(shape: str) -> list[list[str]]:
    """記号の前で折り返した2行。"""
    return [[shape[:i], shape[i:]] for i, c in enumerate(shape) if not c.isdigit()]


@lru_cache(None)
def best(device: str, rows: tuple[str, ...]) -> tuple[float, float, float, float]:
    """いちばん当てにくい棒が最も当たる間隔を選ぶ。返すのは 当たり・平均・棒の長さ・数字どうしの間。"""
    run, high = longest(list(rows)), DEVICES[device][1] - TOP - BOTTOM - 97 - 20
    top = None
    for g1 in GAPS if any(a.isdigit() and b.isdigit() for r in rows for a, b in zip(r, r[1:])) else [0.6]:
        size = round(min(length(device, list(rows), g1, G2), high / (len(rows) * 2.9 - 0.9)), 1)
        w, m = worst(run, g1, size, 8)
        if top is None or w > top[0] + 2e-3:
            top = (w, m, size, g1)
    return top


def cmd_layout() -> None:
    print("## 縦に使える高さ px")
    table(["端末", *FOOT], [[d, *[DEVICES[d][1] - TOP - BOTTOM - f for f in FOOT.values()]] for d in DEVICES])
    print("## 式の長さごと。数字と記号の間は 0.3L、数字どうしの間は候補の中で、いちばん当てにくい棒の当たりが最大になる値。数字は全部8とし、どの位置にも棒がある場合。σ8px")
    rows = []
    for shape in SHAPES:
        d, o = counts(shape)
        eq = shape.index("=")
        plans = [("1行", [shape]), ("2行（＝の前）", [shape[:eq], shape[eq:]])]
        other = min(folds(shape), key=lambda f: max(units(r, 0.6, G2) for r in f))
        if other != plans[1][1]:
            plans.append(("2行（" + other[0] + " ↵ " + other[1] + "）", other))
        for name, plan in plans:
            line: list[object] = [f"{d}・{o}", shape, name]
            for device in DEVICES:
                w, m, size, g1 = best(device, tuple(plan))
                six = worst(longest(plan), g1, size, 6)[0]
                line += [f"{size:.1f}", f"{pct(w)} / {pct(m)}", pct(six)]
            line.append(g1 if longest([shape]) > 1 else "—")
            line.append(f"{(len(plan) * 2 + (len(plan) - 1) * 0.9) * size:.0f}")
            rows.append(line)
    table(["数字・記号", "形", "並べ方", *[f"{d} {k}" for d in DEVICES for k in ("L px", "σ8 最低/平均%", "σ6 最低%")], "数字どうしの間（L の倍）", "盤の高さ px"], rows)
    print("## 決め方を変えたときの L px（iPhone 6 相当、1行、数字どうしの間 0.6L）")
    rows = []
    for shape in SHAPES:
        d, o = counts(shape)
        base = units(shape, 0.6, G2)
        wide = DEVICES["iPhone 6 相当"][0]
        rows.append([shape, f"{(wide - 40) / base:.1f}", f"{(wide - 40) / (base + o * (1 - OP)):.1f}", f"{(wide - 56) / base:.1f}", f"{(wide - 32) / base:.1f}", f"{(wide - 40) / units(shape, 0.6, 0.45):.1f}"])
    table(["形", "この調査の前提", "記号の棒も L と同じ長さ", "端の棒を画面の端から28px離す", "同 16px", "数字と記号の間 0.45L"], rows)


def cmd_pick() -> None:
    print("## 棒の長さ L と数字どうしの間隔。2けたの数 88 で、全部の位置に棒がある場合。σ8 の最低%（L × 間隔の px）")
    gaps = (0.375, 0.5, 0.6, 0.8, 1.0)
    rows = []
    for size in (20, 24, 28, 32, 36, 40, 44, 48, 52):
        rows.append([size, *[f"{pct(worst(2, g, size, 8)[0])}（{g * size:.0f}px）" for g in gaps]])
    table(["L px", *[f"間隔 {g}" for g in gaps]], rows)
    print("## 1けたの数（隣は記号）で、いちばん当てにくい棒 / 平均。安全な半径 = 狙う棒の真ん中から隣の棒との境まで")
    rows = []
    for size in (20, 24, 28, 32, 36, 39.5, 44, 48, 52):
        rows.append([size, f"{size * 0.5 / math.sqrt(2):.1f}", *[f"{pct(worst(1, 0.6, size, s)[0])} / {pct(worst(1, 0.6, size, s)[1])}" for s in (4, 6, 8)]])
    table(["L px", "安全な半径 px", "σ4", "σ6", "σ8"], rows)
    print("参考: ループパズル 8×10 は点の間 39.5px（iPhone 16 相当）で、σ8 84.5%（同じ当て方の既存の調査）")
    print()
    print("## 受ける距離。棒から離れた所を押したとき、どこまで受けるか。1けた・8・σ8。狙いどおり / 別の棒 / 何も起きない %")
    rows = []
    for size in (28, 36, 44):
        all_ = [s for _, _, s in row_sticks("1+1", 0.6, G2)]
        target = all_[2]
        rows.append([size, *[" / ".join(pct(v) for v in hit(center(target), [target], [s for s in all_ if s != target], size, 8, r)) for r in (10, 13, 18, 24, math.inf)]])
    table(["L px", "10px", "13px", "18px", "24px", "限りなし"], rows)


# ---------------------------------------------------------------- 「−」のますの2つの置き場所


def operator_hit(size: float, d: float, rule: str, sigma: float, aim: str) -> float:
    """縦の置き場所は「−」の真ん中を通る長さ OP、平行の置き場所は d だけ下。両隣の数字の空いた位置も競う。"""
    half = OP / 2
    upright, parallel = (0.0, -half, 0.0, half), (-half, d, half, d)
    g = G2
    side = [(s * (half + g), y + INSET, s * (half + g), y + 1 - INSET) for s in (-1, 1) for y in (-1, 0)]
    point = {"縦の真ん中": (0.0, 0.0), "縦の下寄り": (0.0, half / 2), "平行の真ん中": (0.0, d)}[aim]
    wants = 0 if aim.startswith("縦") else 1
    ok = 0.0
    for dx, dy, w in blur(sigma):
        x, y = point[0] + dx / size, point[1] + dy / size
        if rule == "棒までの距離":
            ds = [dist(upright, x, y), dist(parallel, x, y)]
            if min(dist(s, x, y) for s in side) < min(ds):
                continue
            got = 0 if ds[0] <= ds[1] else 1
        else:
            if abs(x) > half + g / 2:
                continue
            got = 0 if y <= d / 2 else 1
        ok += w * (got == wants)
    return ok


def cmd_operator() -> None:
    print(f"## 「−」のますの置き場所。記号の棒の長さ {OP}L。σ8 で、縦の真ん中 / 縦の下寄り（真ん中と下端の中間） / 平行の真ん中 を狙ったときの当たり%")
    for rule in ("棒までの距離", "ますを上下に分ける（境は2つの真ん中の中間）"):
        rows = []
        for size in (24, 28, 32, 36, 40, 44, 52):
            line: list[object] = [size]
            for d in (0.4, 0.5, 0.65, 0.8, 1.0):
                line.append(" / ".join(pct(operator_hit(size, d, rule[:6], 8, a)) for a in ("縦の真ん中", "縦の下寄り", "平行の真ん中")))
            rows.append(line)
        print("### " + rule)
        table(["L px", *[f"離す幅 {d}L" for d in (0.4, 0.5, 0.65, 0.8, 1.0)]], rows)
    print("## 「＋」の2本は真ん中で重なる。縦の上寄り（真ん中と上端の中間）を狙って、横でなく縦を持てる割合 % （σ4 / σ8）")
    rows = []
    for size in (28, 36, 44, 52):
        half = OP / 2
        line = [size]
        for s in (4, 8):
            line.append(pct(hit((0.0, -half / 2), [(0.0, -half, 0.0, half)], [(-half, 0.0, half, 0.0)], size, s)[0]))
        rows.append(line)
    table(["L px", "σ4", "σ8"], rows)


# ---------------------------------------------------------------- 問題


def moves_of(a: str, b: str) -> list[tuple[int, int, object]]:
    """ます a を b に変えるときの (取る本数, 足す本数, 変えた後の形)。同じ本数なら1つにまとめる。"""
    out = {}
    if a.isdigit() != b.isdigit():
        return []
    if a.isdigit():
        m = DIGIT[int(a)]
        for t in MASKS[int(b)]:
            out.setdefault(((m & ~t).bit_count(), (t & ~m).bit_count()), t)
    else:
        (h, v), (i, j) = OPS[a], OPS[b]
        out[(max(0, h - i) + max(0, v - j), max(0, i - h) + max(0, j - v))] = (i, j)
    return [(r, p, t) for (r, p), t in out.items()]


CHANGES = {a: [(b, *m) for b in ("0123456789" if a.isdigit() else "+-=") for m in moves_of(a, b)] for a in "0123456789+-="}


def value(side: str) -> int | None:
    total, num, sign = 0, "", 1
    for c in side + "+":
        if c.isdigit():
            num += c
            continue
        if not num or (len(num) > 1 and num[0] == "0"):
            return None
        total += sign * int(num)
        num, sign = "", 1 if c == "+" else -1
    return total


def right(text: str) -> bool:
    parts = text.split("=")
    if len(parts) != 2:
        return False
    a, b = value(parts[0]), value(parts[1])
    return a is not None and a == b


def solve(text: str, k: int, stop: int = 2) -> dict[str, list]:
    found: dict[str, list] = {}

    def go(i: int, r: int, p: int, done: str, forms: list, equals: int) -> None:
        if len(found) >= stop or equals > 1:
            return
        if i == len(text):
            if r == p == k and done not in found and right(done):
                found[done] = list(forms)
            return
        for b, dr, dp, t in CHANGES[text[i]]:
            if r + dr <= k and p + dp <= k:
                forms.append(t)
                go(i + 1, r + dr, p + dp, done + b, forms, equals + (b == "="))
                forms.pop()

    go(0, 0, 0, "", [], 0)
    return found


def make(shape: str, k: int, want: int, tries: int, rng: random.Random) -> list[tuple[str, str, list]]:
    """答えが1つで、k 本より少なくは直せない問題。"""
    out, seen = [], set()
    for _ in range(tries):
        if len(out) >= want:
            break
        text = ""
        for i, c in enumerate(shape):
            if c == "=":
                text += "="
            elif c.isdigit():
                lead = (i == 0 or not shape[i - 1].isdigit()) and i + 1 < len(shape) and shape[i + 1].isdigit()
                text += str(rng.randrange(1 if lead else 0, 10))
            else:
                text += rng.choice("+-")
        if text in seen or right(text):
            continue
        seen.add(text)
        got = solve(text, k)
        if len(got) == 1 and all(not solve(text, j, 1) for j in range(1, k)):
            ((answer, forms),) = got.items()
            out.append((text, answer, forms))
    return out


def op_sticks(x: float, h: int, v: int) -> dict[str, tuple[float, float, float, float]]:
    out = {}
    if h == 2:
        out["h1"], out["h2"] = (x, 0.8, x + OP, 0.8), (x, 1.2, x + OP, 1.2)
    elif h:
        out["h1"] = (x, 1, x + OP, 1)
    if v:
        out["v"] = (x + OP / 2, 1 - OP / 2, x + OP / 2, 1 + OP / 2)
    return out


def plan(text: str, forms: list, g1: float, g2: float):
    """答えの動かし方。取る棒と置く所の線分と、始めの盤で棒のある所・空いた所。記号は「−」から足す平行の所を 0.8L 下に置く。"""
    take, put, on, off = [], [], [], []
    for c, t, x in zip(text, forms, positions(text, g1, g2)):
        if c.isdigit():
            m = DIGIT[int(c)]
            for k, s in enumerate(digit_sticks(x)):
                (on if m >> k & 1 else off).append(s)
                if m >> k & 1 and not t >> k & 1:
                    take.append([s])
                if t >> k & 1 and not m >> k & 1:
                    put.append([s])
            continue
        h, v = OPS[c]
        have = op_sticks(x, h, v)
        on += have.values()
        parallel, upright = (x, 1.8, x + OP, 1.8), (x + OP / 2, 1 - OP / 2, x + OP / 2, 1 + OP / 2)
        if h + v < 2:
            off += [parallel, upright]
        if v and not t[1]:
            take.append([have["v"]])
        if h > t[0]:
            take.append([have["h1"], have["h2"]])
        if t[1] and not v:
            put.append([upright])
        if t[0] > h:
            put.append([parallel])
    return take, put, on, off


def aim_of(group: list) -> tuple[float, float]:
    xs = [center(s) for s in group]
    return sum(x for x, _ in xs) / len(xs), sum(y for _, y in xs) / len(xs)


def cmd_problems() -> None:
    device = "iPhone 6 相当"
    print(f"## 答えが1つの問題で、答えの動かし方をそのまま押すとき。{device}・1行・σ8")
    print("頭が0の2けたの数は式と認めない。書き方が少し違う数字は認める。問題は乱数で作ったもので、問題集ではない。間隔は layout と同じ選び方")
    print("一度も外さない = 取る棒と置く所を全部1回ずつ押して、全部当たる割合の平均。空いた所だけ = 持っている間は空いた所だけから選ぶ / 棒も = ほかの棒の方が近ければそちらに持ち替える（見本）")
    rows = []
    for shape in SHAPES:
        _, _, size, g1 = best(device, (shape,))
        g2 = G2
        for k in (1, 2, 3):
            rng = random.Random(f"{SEED}{shape}{k}")
            got = make(shape, k, 60, 6000 if k < 3 else 1500, rng)
            if len(got) < 20:
                rows.append([f"{counts(shape)[0]}・{counts(shape)[1]}", shape, k, f"{len(got)}（少ないので数えない）"] + [""] * 6)
                continue
            takes, crossed, slots, both, clean, far = [], [], [], [], [], []
            for text, answer, forms in got:
                take, put, on, off = plan(text, forms, g1, g2)
                # 「＋」は、どちらの棒を押しても縦を持つことにする（2本は真ん中が同じ）
                wide = [[s for s in on if s in g or math.dist(center(s), center(g[0])) < 1e-6] for g in take]
                one = [hit(aim_of(g), g, [s for s in on if s not in g], size, 8)[0] for g in wide]
                crossed += [hit(aim_of(g), g, [s for s in on if s not in g], size, 8)[0] for g in take]
                # 取った棒のもとの場所も、置き場所として競う
                empty = off + [s for g in take for s in g]
                two = [hit(aim_of(g), g, [s for s in empty if s not in g], size, 8)[0] for g in put]
                three = [hit(aim_of(g), g, [s for s in off + on if s not in g], size, 8)[0] for g in put]
                takes += one
                slots += two
                both += three
                clean.append(math.prod(one) * math.prod(two))
                far.append(min(sum(math.dist(aim_of(a), aim_of(b)) for a, b in zip(take, p)) for p in itertools.permutations(put)) / k * size)
            moved = statistics.mean(t.index("=") != a.index("=") for t, a, _ in got)
            rows.append([f"{counts(shape)[0]}・{counts(shape)[1]}", shape, k, len(got), f"{size:.1f}", f"{pct(statistics.mean(takes))} / {pct(statistics.mean(crossed))}", f"{pct(statistics.mean(slots))} / {pct(statistics.mean(both))}", pct(statistics.mean(clean)), f"{statistics.median(far):.0f}（最大 {max(far):.0f}）", pct(moved)])
    table(["数字・記号", "形", "動かす本数", "問題数", "L px", "持つ棒 %: ＋はまとめて縦 / 近い方の棒", "置く所 %: 空いた所だけ / 棒も", "一度も外さない %", "1本を運ぶ距離の中央値 px", "「＝」の場所が変わる問題 %"], rows)


def cmd_switch() -> None:
    device = "iPhone 6 相当"
    print(f"## 持っている間に、空いた所と棒のどちらを押したことにするか。答えが1つの1本の問題60問、{device}・1行・σ8")
    print("棒の方が b だけ近くないと持ち替えにしない。答えの置き場所を狙って置ける % / ほかの棒の真ん中を狙って持ち替えられる % / そのつもりで別の所に置いてしまう %")
    rows = []
    gaps = (0, 4, 8, 12, math.inf)
    for shape in ("1+1=1", "11+1=1", "11+1=11", "11+11=11"):
        _, _, size, g1 = best(device, (shape,))
        got = make(shape, 1, 60, 6000, random.Random(f"{SEED}{shape}1"))
        place, change, slip = ([0.0] * len(gaps) for _ in range(3))
        n = m = 0
        pts = [(x / size, y / size) for x, y, _ in blur(8)[::10]]
        for text, _, forms in got:
            take, put, on, off = plan(text, forms, g1, G2)
            empty, rest = off + take[0], [s for s in on if s not in take[0]]
            for group, kind in [(put[0], 0)] + [([s], 1) for s in rest]:
                ax, ay = aim_of(group)
                for dx, dy in pts:
                    x, y = ax + dx, ay + dy
                    d0, s0 = min((dist(s, x, y), s) for s in empty)
                    d1, s1 = min((dist(s, x, y), s) for s in rest)
                    for i, b in enumerate(gaps):
                        switch = (d1 * size + b) < d0 * size
                        if kind == 0:
                            place[i] += not switch and s0 in group
                        else:
                            change[i] += switch and s1 in group
                            slip[i] += not switch
                if kind == 0:
                    n += len(pts)
                else:
                    m += len(pts)
        rows.append([f"{counts(shape)[0]}・{counts(shape)[1]}", f"{size:.1f}", *[f"{pct(a / n)} / {pct(b / m)} / {pct(c / m)}" for a, b, c in zip(place, change, slip)]])
    table(["数字・記号", "L px", "b = 0（見本）", "4px", "8px", "12px", "持ち替えない"], rows)


# ---------------------------------------------------------------- 横に送る


def cmd_misses() -> None:
    device = "iPhone 6 相当"
    print(f"## 1問を一度も外さず動かせる割合。{device}・1行・σ8。棒の方が b px 近くないと持ち替えにしない")
    pts = [(x, y) for x, y, _ in blur(8)[::6]]
    gaps = (0, 4, math.inf)
    rows = []
    for shape in ("1+1=1", "11+1=1", "1+1=11", "11+1=11", "11+11=1", "1+11=11"):
        _, _, size, g1 = best(device, (shape,))
        for k in (1, 2):
            got = make(shape, k, 60, 6000, random.Random(f"{SEED}{shape}{k}"))
            clean: list[list[float]] = [[] for _ in gaps]
            for text, _, forms in got:
                take, put, on, off = plan(text, forms, g1, G2)
                wide = [[s for s in on if s in g or math.dist(center(s), center(g[0])) < 1e-6] for g in take]
                picked = math.prod(hit(aim_of(g), g, [s for s in on if s not in g], size, 8)[0] for g in wide)
                taken = [s for g in take for s in g]
                empty, rest = off + taken, [s for s in on if s not in taken]
                for i, gap in enumerate(gaps):
                    share = picked
                    for g in put:
                        ax, ay = aim_of(g)
                        ok = 0
                        for dx, dy in pts:
                            x, y = ax + dx / size, ay + dy / size
                            near = min(dist(s, x, y) for s in g)
                            slot = min((dist(s, x, y) for s in empty if s not in g), default=math.inf)
                            other = min((dist(s, x, y) for s in rest), default=math.inf)
                            ok += near <= slot and other * size + gap >= near * size
                        share *= ok / len(pts)
                    clean[i].append(share)
            moved = statistics.mean(x.index("=") != y.index("=") for x, y, _ in got)
            rows.append([f"{counts(shape)[0]}・{counts(shape)[1]}", shape, k, len(got), pct(moved)] + [pct(statistics.mean(c)) for c in clean])
    table(["数字・記号", "形", "動かす本数", "問題数", "「＝」の場所が変わる問題 %", "b=0（見本）", "b=4", "持ち替え無し"], rows)


def cmd_scroll() -> None:
    device = "iPhone 6 相当"
    view = DEVICES[device][0] - 2 * SIDE
    print(f"## 1行のまま棒の長さを保ち、横に送る（{device}、間隔 0.6L と 0.3L）。同時に見えない = 持つ棒と置く所の横の隔たりが画面の幅を超える")
    rows = []
    for shape in SHAPES:
        for size in (36, 44):
            full = units(shape, 0.6, G2) * size
            if full <= view:
                continue
            line: list[object] = [f"{counts(shape)[0]}・{counts(shape)[1]}", shape, size, f"{full:.0f}", pct(view / full)]
            for k in (1, 2):
                got = make(shape, k, 60, 6000, random.Random(f"{SEED}{shape}{k}"))
                split = []
                for text, _, forms in got:
                    take, put, _, _ = plan(text, forms, 0.6, G2)
                    xs = [s[j] for g in take + put for s in g for j in (0, 2)]
                    split.append((max(xs) - min(xs)) * size > view)
                line.append(pct(statistics.mean(split)) if len(got) >= 20 else f"—（{len(got)}問）")
            rows.append(line)
    table(["数字・記号", "形", "L px", "式の幅 px", "見える割合 %", "1本: 同時に見えない問題 %", "2本: 同 %"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box;margin:0}body{font-family:ui-sans-serif,system-ui,sans-serif}button{border:0;padding:0;background:none;font:inherit}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#d8d2c6}
#a{height:28px;flex:none}#h{height:72px;flex:none;display:grid;grid-template-columns:3rem 1fr 3rem;padding:8px 12px 0;text-align:center}
#t{font-size:14px;line-height:20px;font-weight:600}#m{margin-top:4px;display:inline-flex;gap:16px;font-size:12px;line-height:16px;font-weight:500;white-space:nowrap}
#h>button{width:36px;height:36px;border-radius:50%;background:#5a4632;margin:2px}
main{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}main.scroll{overflow-y:auto;display:block}
#b{display:block;user-select:none;-webkit-touch-callout:none}
footer{height:97px;flex:none;padding-top:22px;text-align:center}#r{width:48px;height:48px;border-radius:50%;background:#fffefb}#z{height:12px;flex:none}
</style><div id="f"><div id="a"></div><div id="h"><button></button><div id="c"><div id="t">マッチ棒パズル</div><div id="m"><span>あと 2本</span><span>時間 10:23</span></div></div><button></button></div><main><svg id="b"></svg></main><footer><button id="r">↺</button></footer><div id="z"></div></div>
<script>
const q=new URLSearchParams(location.search),rows=q.get('e').split('|'),L=+q.get('l'),g1=+q.get('g1'),g2=+q.get('g2'),D=+q.get('d')||.8,hold=q.get('hold'),O=.8,I=.1;
const M=[119,36,93,109,46,107,123,37,127,111],H=innerWidth,T=(rows.length*2+(rows.length-1)*.9)*L,b=document.getElementById('b'),S=[];
b.setAttribute('width',H);b.setAttribute('height',T+2*L);b.style.margin='auto';b.style.touchAction=q.get('touch')||'none';
if(q.get('scroll')){const m=document.querySelector('main');m.className='scroll';b.style.margin='150px 0 600px'}
rows.forEach((r,n)=>{let w=0;const xs=[...r].map((c,i)=>{if(i)w+=/\d\d/.test(r[i-1]+c)?g1:g2;const x=w;w+=/\d/.test(c)?1:O;return x});const ox=(H-w*L)/2,oy=L+n*2.9*L;
[...r].forEach((c,i)=>{const x=xs[i],add=(on,a,cell)=>S.push({on,cell,p:a.map((v,k)=>k%2?oy+v*L:ox+v*L)});
if(/\d/.test(c)){const m=M[+c];[[x+I,0,x+1-I,0],[x,I,x,1-I],[x+1,I,x+1,1-I],[x+I,1,x+1-I,1],[x,1+I,x,2-I],[x+1,1+I,x+1,2-I],[x+I,2,x+1-I,2]].forEach((a,k)=>add(m>>k&1,a,i));return}
const h=x+O/2;if(c==='=')add(1,[x,.8,x+O,.8],i),add(1,[x,1.2,x+O,1.2],i);else{add(1,[x,1,x+O,1],i);add(c==='+',[h,1-O/2,h,1+O/2],i);if(c==='-')add(0,[x,1+D,x+O,1+D],i)}})});
const line=(p,c,w)=>`<path d="M${p[0]} ${p[1]}L${p[2]} ${p[3]}" stroke="${c}" stroke-width="${w}"/>`,k=Math.max(3.5,L*.13);
const draw=()=>{b.innerHTML=(hold?S.filter(s=>!s.on).map(s=>line(s.p,'#b9b0a0',k)).join(''):'')+S.filter(s=>s.on).map(s=>line(s.p,'#5b3a1c',k)+`<circle cx="${s.p[2]}" cy="${s.p[3]}" r="${k*.75}" fill="#b3261b"/>`).join('')};draw();
window.log=[];const dist=(p,x,y)=>{const dx=p[2]-p[0],dy=p[3]-p[1],t=Math.max(0,Math.min(1,((x-p[0])*dx+(y-p[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-p[0]-t*dx,y-p[1]-t*dy)};
b.addEventListener('pointerdown',e=>{const R=b.getBoundingClientRect(),x=e.clientX-R.left,y=e.clientY-R.top;let n=-1,m=1e9;S.forEach((s,i)=>{const d=dist(s.p,x,y);if(s.on&&d<m){m=d;n=i}});log.push('持つ'+n);try{b.setPointerCapture(e.pointerId)}catch{}});
for(const t of ['pointerup','pointercancel'])b.addEventListener(t,()=>log.push(t));
window.info=()=>{const R=b.getBoundingClientRect(),xs=S.flatMap(s=>[s.p[0],s.p[2]]),ys=S.flatMap(s=>[s.p[1],s.p[3]]),U=document.getElementById('r').getBoundingClientRect(),m=document.getElementById('m').getBoundingClientRect(),c=document.getElementById('c').getBoundingClientRect();return{l:Math.min(...xs)+R.left,r:Math.max(...xs)+R.left,t:Math.min(...ys)+R.top,b:Math.max(...ys)+R.top,ub:U.bottom,m:m.width,c:c.width,top:document.querySelector('main').scrollTop,at:S.map(s=>[(s.p[0]+s.p[2])/2+R.left,(s.p[1]+s.p[3])/2+R.top,s.on])}};
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const path=require('path');
const [,,page,devs,plans,shots]=process.argv;const {screenCheckContextOptions}=require(devs);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const br=await chromium.launch();
const open=async(d,o)=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto(`file://${page}?${new URLSearchParams(o)}`);return{x,g,c:await x.newCDPSession(g),i:await g.evaluate(()=>info())}};
const send=(o,type,touchPoints)=>o.c.send('Input.dispatchTouchEvent',{type,touchPoints});
console.log('### 収まり（左端・右端の棒の位置、盤の上端・下端、ボタンの下端、見出しの計測値の幅 / 枠）');
for(const p of JSON.parse(plans)){const o=await open(p.device,{e:p.rows.join('|'),l:p.l,g1:p.g1,g2:p.g2,d:.8,hold:p.hold||''}),i=o.i,v=o.g.viewportSize();
console.log(p.device,p.rows.join(' ↵ '),'L',p.l,'横',i.l.toFixed(0)+'〜'+i.r.toFixed(0)+'/'+v.width,'縦',i.t.toFixed(0)+'〜'+i.b.toFixed(0),'ボタン',i.ub+'/'+v.height,'見出し',i.m.toFixed(0)+'/'+i.c,'収まる',i.l>=16&&i.r<=v.width-16&&i.t>=100&&i.b<=v.height-109&&i.ub<=v.height);
let ok=0;for(let n=0;n<i.at.length;n++){if(!i.at[n][2])continue;await o.g.evaluate(()=>{log.length=0});await send(o,'touchStart',[{x:i.at[n][0],y:i.at[n][1],id:0}]);await send(o,'touchEnd',[]);ok+=(await o.g.evaluate(()=>log[0]))==='持つ'+n}
console.log('  棒の真ん中を順に押して、その棒が選ばれた数',ok+'/'+i.at.filter(a=>a[2]).length);
if(shots)await o.g.screenshot({path:path.join(shots,`${p.device}-${p.rows.join('_').replace(/\+/g,'p').replace(/=/g,'e')}${p.hold?'-hold':''}.png`)});await o.x.close()}
console.log('### 棒を指で引っ張る（iPhone 16 相当、棒から縦と横へ 150px）');
for(const scroll of ['','1'])for(const touch of ['auto','manipulation','none'])for(const [n,dx,dy] of [['縦',0,-150],['横',150,0]]){const o=await open('iphone-16',{e:'9-2=8',l:60,g1:.6,g2:.375,touch,scroll});const [x,y]=o.i.at.find(a=>a[2]);
await send(o,'touchStart',[{x,y,id:0}]);for(let k=1;k<=10;k++){await send(o,'touchMove',[{x:x+dx*k/10,y:y+dy*k/10,id:0}]);await sleep(16)}await send(o,'touchEnd',[]);await sleep(200);
const i=await o.g.evaluate(()=>info());console.log(scroll?'縦に送れる画面':'送れない画面','touch-action:',touch,n,'→',(await o.g.evaluate(()=>log)).join(' '),'画面が動いた量',i.top.toFixed(0));await o.x.close()}
await br.close()})();
"""


def cmd_browser(shots: str | None) -> None:
    import json

    devices = Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs"
    root = subprocess.run(["npm", "root", "-g"], check=True, capture_output=True, text=True).stdout.strip()
    plans = []
    cases = [["9-2=8"], ["12-7=9"], ["12+7=18"], ["12+17=28"], ["1+2+3=8"], ["12+34+5=57"], ["12+17", "=28"], ["12+34", "+5=57"], ["12+34+56", "=98"]]
    for name, key in (("iPhone 6 相当", "iphone-6"), ("iPhone 16 相当", "iphone-16")):
        for rows in cases:
            shape = ["".join("1" if c.isdigit() else "+" if c == "-" else c for c in r) for r in rows]
            _, _, size, g1 = best(name, tuple(shape))
            plans.append({"device": key, "rows": rows, "l": size, "g1": g1, "g2": G2})
    _, _, size, g1 = best("iPhone 6 相当", ("1+1=1",))
    plans.append({"device": "iphone-6", "rows": ["9-2=8"], "l": size, "g1": g1, "g2": G2, "hold": "1"})
    _, _, size, g1 = best("iPhone 6 相当", ("11+11=11",))
    plans.append({"device": "iphone-6", "rows": ["12-17=28"], "l": size, "g1": g1, "g2": G2, "hold": "1"})
    with tempfile.TemporaryDirectory() as tmp:
        page, driver = Path(tmp) / "page.html", Path(tmp) / "driver.cjs"
        page.write_text(PAGE, encoding="utf-8")
        driver.write_text(DRIVER, encoding="utf-8")
        args = ["node", str(driver), str(page), str(devices), json.dumps(plans)] + ([shots] if shots else [])
        subprocess.run(args, check=True, timeout=300, env={**os.environ, "NODE_PATH": root})


def main() -> None:
    commands = {"layout": cmd_layout, "pick": cmd_pick, "operator": cmd_operator, "problems": cmd_problems, "switch": cmd_switch, "misses": cmd_misses, "scroll": cmd_scroll}
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=[*commands, "all", "browser"])
    ap.add_argument("--shots")
    a = ap.parse_args()
    if a.command == "browser":
        cmd_browser(a.shots)
        return
    for name, run in commands.items():
        if a.command in (name, "all"):
            run()


if __name__ == "__main__":
    main()
