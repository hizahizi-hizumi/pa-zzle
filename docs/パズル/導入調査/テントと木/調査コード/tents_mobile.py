"""テントと木（tents）スマホ操作の調査。

標準ライブラリだけで動く。browser だけは、node と Playwright（全体に入れたもの）と Chromium を呼び出す。

    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py layout    # マスの大きさ・収まる上限・数字の桁・拡大したとき見える範囲
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py taps      # 手ぶれでマスに入る確率
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py slips     # タップがなぞりに化ける割合
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py sweeps    # なぞりが隣の行へそれる割合
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py marks --size 10   # 操作の方法ごとの手数と、途中のテントの赤
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py check     # 推理で解けた問題の答えが1つかの突き合わせ
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_mobile.py browser   # 試作の盤面を2つの端末の設定で開いて操作する

前提
- 端末は docs/開発/画面レビュー手順.md の「端末」。iPhone 6 相当 375×667、iPhone 16 相当 393×659。
- プレイ画面の骨格は、アプリを開いて測った美術館の画面と同じにした。main の上端 100px、下の帯 112px、下端の面 12px。
  main の中身は px-3 py-2 を引いた、351×427px（iPhone 6 相当）と 369×419px（iPhone 16 相当）。
- 外の数字は盤面の左と上の1列ずつ（見本と同じ）。その太さは、マスの辺を1とした比で表す。
- 盤面の大きさとテントの数（マスの2割）は比べるための試作の条件で、難易度の決定ではない。
"""

from __future__ import annotations

import argparse
import json
import math
import random
import statistics
import subprocess
import sys
import tempfile
import time
from itertools import combinations
from pathlib import Path

DEVICES = [("iPhone 6 相当", 375, 667), ("iPhone 16 相当", 393, 659)]
TOP, FOOTER, BOTTOM = 100, 112, 12

# アプリの写しを開いて測ったマスの辺（px）。リフレクション10×10 と橋をかけろ10×10 だけは盤面の式からの計算値
EXISTING = {
    "iPhone 6 相当": [
        ("マインスイーパー12列（隙間4px）", 24.9),
        ("リフレクション10×10（計算）", 30.6),
        ("橋をかけろ10×10（計算）", 34.5),
        ("美術館10×10", 35.1),
        ("ナンプレ9×9", 39.6),
        ("タクズ8×8", 40.9),
    ],
    "iPhone 16 相当": [
        ("マインスイーパー12列（隙間4px）", 26.4),
        ("リフレクション10×10（計算）", 32.1),
        ("橋をかけろ10×10（計算）", 36.2),
        ("美術館10×10", 36.9),
        ("ナンプレ9×9", 41.5),
        ("タクズ8×8", 43.1),
    ],
}


def area(w: int, h: int, px: int = 12, py: int = 8, extra: int = 0) -> tuple[float, float]:
    return w - 2 * px, h - TOP - FOOTER - BOTTOM - extra - 2 * py


def cell_size(w: int, h: int, n: int, clue: float, px: int = 12, extra: int = 0) -> tuple[float, str]:
    aw, ah = area(w, h, px, extra=extra)
    return (aw / (n + clue), "幅") if aw <= ah else (ah / (n + clue), "高さ")


def table(head: list[str], rows: list[list[str]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for r in rows:
        print("| " + " | ".join(r) + " |")
    print()


def cmd_layout() -> None:
    print("## 既存ゲームのマス（px）")
    for name, items in EXISTING.items():
        print(f"- {name}: " + " / ".join(f"{k} {v}" for k, v in items))
    print()
    sizes = list(range(5, 17))
    print("## 一画面に収めたときのマス（px）。行見出しは 左右の余白・数字の列の太さ（マス比）")
    rows = []
    for name, w, h in DEVICES:
        for px, clue in ((12, 1.0), (12, 0.75), (8, 0.75), (4, 0.75)):
            cs = [cell_size(w, h, n, clue, px) for n in sizes]
            rows.append([f"{name} px{px}・{clue}"] + [f"{c:.1f}{'' if b == '幅' else '(高)'}" for c, b in cs])
    table(["条件"] + [f"{n}×{n}" for n in sizes], rows)

    print("## 下の帯の上に操作の行を足したとき（px12・0.75）")
    rows = []
    for name, w, h in DEVICES:
        for extra in (0, 48, 64):
            rows.append([f"{name} 足す高さ {extra}"] + ["{:.1f}{}".format(*(lambda t: (t[0], "" if t[1] == "幅" else "(高)"))(cell_size(w, h, n, 0.75, 12, extra))) for n in sizes])
    table(["条件"] + [f"{n}×{n}" for n in sizes], rows)

    print("## マスの辺の目安ごとに、一画面に収まる正方形の上限（0.75）")
    ths = [44, 40, 36, 34, 32, 30, 28, 24]
    rows = []
    for name, w, h in DEVICES:
        for px in (12, 8, 4):
            r = []
            for t in ths:
                n = 1
                while cell_size(w, h, n + 1, 0.75, px)[0] >= t:
                    n += 1
                r.append(str(n))
            rows.append([f"{name} px{px}"] + r)
    table(["条件"] + [f"{t}px 以上" for t in ths], rows)

    print("## 数字の桁。1行に入るテントの上限（テントどうしは隣り合わないので、N の半分の切り上げ）")
    print(" ".join(f"{n}:{(n + 1) // 2}" for n in range(5, 21)))
    print(f"2桁になりうる最小の盤面: {next(n for n in range(5, 40) if (n + 1) // 2 >= 10)}×")
    print()

    print("## マスを一定の辺に拡大し、数字の列を固定してスクロールするとき、一度に見える列×行（px12・数字の列は 0.75）")
    rows = []
    for name, w, h in DEVICES:
        aw, ah = area(w, h)
        for p in (30, 32, 36):
            vc, vr = (aw - 0.75 * p) / p, (ah - 0.75 * p) / p
            rows.append([f"{name} {p}px", f"{vc:.1f}×{vr:.1f}"] + [f"{min(1, vc / n) * min(1, vr / n) * 100:.0f}%（列 {min(1, vc / n) * 100:.0f}%）" for n in (11, 12, 14, 16, 18)])
    table(["条件", "見える列×行"] + [f"{n}×{n} の見える割合" for n in (11, 12, 14, 16, 18)], rows)

    print("## 画面の端からマスまでの距離（px）。左は数字の列（0.75）の分だけ離れる")
    rows = []
    for name, w, h in DEVICES:
        for px in (12, 8, 4):
            for n in (8, 10, 11):
                c = cell_size(w, h, n, 0.75, px)[0]
                rows.append([f"{name} px{px} {n}×{n}", f"{px + 0.75 * c:.1f}", f"{px}", f"{px + c / 2:.1f}"])
    table(["条件", "左の端からマス", "右の端からマス", "右の端から最後の列の中心"], rows)


# ---------------------------------------------------------------- 手ぶれ


def p_one(side: float, sigma: float) -> float:
    return math.erf(side / 2 / (sigma * math.sqrt(2)))


def cmd_taps() -> None:
    print("## 中心を狙ったとき、マスに入る確率（x・y 独立の正規分布）")
    rows = []
    for name, w, h in DEVICES:
        items = [(f"テント {n}×{n}", cell_size(w, h, n, 0.75)[0]) for n in (6, 8, 9, 10, 11, 12, 13, 14)] + EXISTING[name]
        for label, side in items:
            rows.append([name, label, f"{side:.1f}"] + [f"{p_one(side, s) ** 2 * 100:.1f}%" for s in (4, 6, 8)])
    table(["端末", "盤面", "マス", "σ4", "σ6", "σ8"], rows)


def cmd_slips(trials: int, seed: int) -> None:
    """タップのつもりで触れた指が、離すまでに動いたとき、なぞりと判定される割合。

    触れた位置は中心から σ8、離すまでの動きは x・y 独立の正規分布 σm。判定は指が離れた位置で見る。
    """
    rng = random.Random(seed)
    print(f"## タップがなぞりに化ける割合（触れる位置 σ8、seed {seed}、{trials} 回）")
    rows = []
    for side in (28, 30, 32, 36, 44):
        for sm in (2, 4, 6):
            leave = inset = half = 0
            for _ in range(trials):
                while True:
                    x, y = rng.gauss(side / 2, 8), rng.gauss(side / 2, 8)
                    if 0 <= x < side and 0 <= y < side:
                        break
                dx, dy = rng.gauss(0, sm), rng.gauss(0, sm)
                ex, ey = x + dx, y + dy
                leave += not (0 <= ex < side and 0 <= ey < side)
                m = 0.15 * side
                inset += not (-m < ex < side + m and -m < ey < side + m)
                out = not (0 <= ex < side and 0 <= ey < side)
                half += out and max(abs(dx), abs(dy)) >= side / 2
            rows.append([f"{side}px", f"σ{sm}"] + [f"{v / trials * 100:.2f}%" for v in (leave, inset, half)])
    table(["マス", "指の動き", "隣のマスに入ったら", "隣のマスの縁から15%入ったら", "隣のマスに入り、かつ半マス以上動いたら"], rows)


def cmd_sweeps(trials: int, seed: int) -> None:
    """行に沿ってなぞるつもりの指が、隣の行のマスまで草にする割合。

    触れる位置は中心から σs、向きの傾きは σa 度、点ごとのぶれは σ2。1マスにつき6点を読む。
    """
    rng = random.Random(seed)
    print(f"## なぞりが別の行のマスを草にする割合（seed {seed}、{trials} 回）")
    rows = []
    for side in (28, 30, 32, 36):
        for length in (3, 6, 10):
            for ss, sa in ((4, 3), (8, 5)):
                free = inset = lock = short = 0
                for _ in range(trials):
                    y0 = rng.gauss(side / 2, ss)
                    x0 = rng.gauss(side / 2, ss)
                    t = math.tan(math.radians(rng.gauss(0, sa)))
                    span = (length - 1) * side + rng.gauss(0, ss)
                    f = i = False
                    row = 0
                    for k in range(length * 6 + 1):
                        x = span * k / (length * 6)
                        y = y0 + x * t + (rng.gauss(0, 2) if k else 0)
                        f |= not 0 <= y < side
                        if y < (row - 0.15) * side or y > (row + 1.15) * side:
                            i = True
                    free += f
                    # 触れたマスが別の行なら、不感帯も向きの固定も防げない
                    wrong_start = not 0 <= y0 < side
                    inset += i or wrong_start
                    lock += wrong_start
                    end = x0 + span
                    short += not (length - 1) * side <= end < length * side or not 0 <= x0 < side
                rows.append([f"{side}px", f"{length}マス", f"σ{ss}・{sa}度"] + [f"{v / trials * 100:.1f}%" for v in (free, inset, lock, short)])
    table(["マス", "長さ", "触れる位置・傾き", "指の下を全部塗る", "15%の不感帯つき", "行か列に固定する", "始めか終わりが1マスずれる"], rows)


# ---------------------------------------------------------------- 問題と推理（作り方と推理の段は認識合わせの見本の試算を写した）

EMPTY, TENT, GRASS, TREE = 0, 1, 2, 3
Cell = tuple[int, int]


class Contradiction(Exception):
    pass


class Geometry:
    def __init__(self, n: int):
        self.n = n
        self.cells = [(r, c) for r in range(n) for c in range(n)]
        inside = lambda r, c: 0 <= r < n and 0 <= c < n  # noqa: E731
        self.orth = {(r, c): [(r + a, c + b) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)) if inside(r + a, c + b)] for r, c in self.cells}
        self.king = {(r, c): [(r + a, c + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) and inside(r + a, c + b)] for r, c in self.cells}
        self.lines = [[(r, c) for c in range(n)] for r in range(n)] + [[(r, c) for r in range(n)] for c in range(n)]


def matched(left: list[Cell], adj: dict[Cell, list[Cell]]) -> bool:
    owner: dict[Cell, Cell] = {}

    def grow(x: Cell, seen: set[Cell]) -> bool:
        for y in adj[x]:
            if y not in seen:
                seen.add(y)
                if y not in owner or grow(owner[y], seen):
                    owner[y] = x
                    return True
        return False

    return all(grow(x, set()) for x in left)


class Puzzle:
    def __init__(self, g: Geometry, trees: set[Cell], tents: set[Cell]):
        self.g, self.trees, self.tents = g, trees, tents
        self.nums = [sum(q in tents for q in line) for line in g.lines]


def make(g: Geometry, k: int, rng: random.Random) -> Puzzle | None:
    tents: set[Cell] = set()
    for p in rng.sample(g.cells, len(g.cells)):
        if len(tents) < k and not any(q in tents for q in g.king[p]):
            tents.add(p)
    if len(tents) < k:
        return None
    trees: set[Cell] = set()
    for p in rng.sample(sorted(tents), k):
        free = [q for q in g.orth[p] if q not in tents and q not in trees]
        if not free:
            return None
        trees.add(rng.choice(free))
    return Puzzle(g, trees, tents)


Log = list[tuple[str, int, list[Cell]]]


def put(s: dict[Cell, int], cells: list[Cell], v: int, why: str, log: Log | None) -> bool:
    todo = []
    for p in cells:
        if s[p] == EMPTY:
            s[p] = v
            todo.append(p)
        elif s[p] != v and not (v == GRASS and s[p] == TREE):
            raise Contradiction
    if todo and log is not None:
        log.append((why, v, todo))
    return bool(todo)


def basic(pz: Puzzle, s: dict[Cell, int], log: Log | None) -> bool:
    g = pz.g
    for p in g.cells:
        if s[p] == TENT:
            if any(s[q] == TENT for q in g.king[p]):
                raise Contradiction
            if put(s, [q for q in g.king[p] if s[q] == EMPTY], GRASS, "テントの周り", log):
                return True
    for line, m in zip(g.lines, pz.nums):
        a = sum(s[p] == TENT for p in line)
        u = [p for p in line if s[p] == EMPTY]
        if a > m or a + len(u) < m:
            raise Contradiction
        if u and a == m:
            return put(s, u, GRASS, "数がそろった行", log)
        if u and a + len(u) == m:
            return put(s, u, TENT, "残り全部", log)
    for t in sorted(pz.trees):
        if not any(s[q] == TENT for q in g.orth[t]):
            u = [q for q in g.orth[t] if s[q] == EMPTY]
            if not u:
                raise Contradiction
            if len(u) == 1:
                return put(s, u, TENT, "木の残り1つ", log)
    return False


def line_reading(pz: Puzzle, s: dict[Cell, int], log: Log | None) -> bool:
    g = pz.g
    for line, m in zip(g.lines, pz.nums):
        u = [p for p in line if s[p] == EMPTY]
        k = m - sum(s[p] == TENT for p in line)
        if not u or k <= 0:
            continue
        inter: set[Cell] | None = None
        never: set[Cell] | None = None
        for combo in combinations(u, k):
            if any(y in g.king[x] for x, y in combinations(combo, 2)):
                continue
            cs = set(combo)
            blocked = {q for x in combo for q in g.king[x] if s[q] == EMPTY} | (set(u) - cs)
            inter = cs if inter is None else inter & cs
            never = blocked if never is None else never & blocked
        if inter is None or never is None:
            raise Contradiction
        if inter:
            return put(s, sorted(inter), TENT, "行の並べ方", log)
        if never:
            return put(s, sorted(never), GRASS, "行の並べ方", log)
    return False


def pairs_ok(pz: Puzzle, s: dict[Cell, int]) -> bool:
    g = pz.g
    trees = sorted(pz.trees)
    if not matched(trees, {t: [q for q in g.orth[t] if s[q] in (EMPTY, TENT)] for t in trees}):
        return False
    tents = [p for p in g.cells if s[p] == TENT]
    return matched(tents, {p: [q for q in g.orth[p] if q in pz.trees] for p in tents})


def pair_reading(pz: Puzzle, s: dict[Cell, int], log: Log | None) -> bool:
    if not pairs_ok(pz, s):
        raise Contradiction
    for p in pz.g.cells:
        if s[p] == EMPTY:
            for v in (TENT, GRASS):
                s[p] = v
                good = pairs_ok(pz, s)
                s[p] = EMPTY
                if not good:
                    return put(s, [p], GRASS if v == TENT else TENT, "組み合わせ", log)
    return False


def run(pz: Puzzle, s: dict[Cell, int], log: Log | None = None, look: bool = False) -> bool:
    while True:
        if basic(pz, s, log) or line_reading(pz, s, log) or pair_reading(pz, s, log):
            continue
        if look:
            hit = None
            for p in pz.g.cells:
                if s[p] == EMPTY:
                    for v in (TENT, GRASS):
                        z = dict(s)
                        z[p] = v
                        try:
                            run(pz, z)
                        except Contradiction:
                            hit = (p, GRASS if v == TENT else TENT)
                            break
                    if hit:
                        break
            if hit:
                put(s, [hit[0]], hit[1], "1手の仮定", log)
                continue
        return all(s.values())


def start(pz: Puzzle, log: Log | None = None) -> dict[Cell, int]:
    s = {p: TREE if p in pz.trees else EMPTY for p in pz.g.cells}
    put(s, [p for p in pz.g.cells if s[p] == EMPTY and not any(q in pz.trees for q in pz.g.orth[p])], GRASS, "木の隣でない", log)
    return s


# ---------------------------------------------------------------- 手数


def strokes(g: Geometry, before: dict[Cell, int], targets: list[Cell], passing: bool) -> tuple[int, set[Cell], list[tuple[Cell, Cell | None]]]:
    """targets を草にする、まっすぐななぞりの本数と、なぞれずに残る1マス。

    passing なら木・テント・草の上は通り抜ける（変えない）。通り抜けないなら空き地だけの続きに分かれる。
    長い線から順に取る。続きが1マスだけなら、テント → 草 の2回のタップにする。
    3つ目は、なぞりごとの（始めのマス、その1つ手前のマス。盤の外なら None）。
    """
    left = set(targets)
    n = 0
    starts: list[tuple[Cell, Cell | None]] = []
    while left:
        best: list[Cell] = []
        for line in g.lines:
            cur: list[Cell] = []
            for p in line + [None]:  # type: ignore[list-item]
                if p is not None and p in left:
                    cur.append(p)
                    continue
                stop = p is None or not (passing and (before[p] != EMPTY or p in targets))
                if stop:
                    if len(cur) > len(best):
                        best = cur
                    cur = []
        if len(best) < 2:
            break
        n += 1
        (r0, c0), (r1, c1) = best[0], best[1]
        dr, dc = (r1 > r0) - (r1 < r0), (c1 > c0) - (c1 < c0)
        prev = (r0 - dr, c0 - dc)
        starts.append((best[0], prev if prev in before else None))
        left -= set(best)
    return n, left, starts


def reds(pz: Puzzle, s: dict[Cell, int], p: Cell) -> tuple[bool, bool, bool, bool]:
    """p を途中でテントにしたとき新しく出る赤（くっつく・数が多すぎる・木の張れる所が無くなる）と、数字がちょうどになって薄くなるか。"""
    g = pz.g
    touch = any(s[q] == TENT for q in g.king[p])
    over = exact = False
    for line, m in zip(g.lines, pz.nums):
        if p in line:
            a = sum(s[q] == TENT for q in line) + 1
            over |= a > m
            exact |= a == m
    # 張れる所は、空き地で、テントの隣（斜めを含む）でない所とする
    def open_spot(q: Cell, z: dict[Cell, int]) -> bool:
        return z[q] == TENT or (z[q] == EMPTY and not any(z[k] == TENT for k in g.king[q]))

    z = dict(s)
    z[p] = TENT
    stuck = any(any(open_spot(q, s) for q in g.orth[t]) and not any(open_spot(q, z) for q in g.orth[t]) for t in pz.trees)
    lonely = not any(q in pz.trees for q in g.orth[p])
    return touch, over, stuck or lonely, exact


PERSONAS = {
    "全部に付ける": lambda why: True,
    "木の隣でない所は付けない": lambda why: why != "木の隣でない",
    "見て分かる所は付けない": lambda why: why not in ("木の隣でない", "テントの周り", "数がそろった行"),
}


def replay(pz: Puzzle, log: Log, wants) -> dict[str, float]:  # noqa: ANN001
    g = pz.g
    s = {p: TREE if p in pz.trees else EMPTY for p in g.cells}
    r = dict.fromkeys(("tents", "grass", "sweep", "single", "sweep_split", "single_split", "clue", "clue_sweep", "clue_single", "switch", "switch_ops", "tap_red", "tap_touch", "tap_exact", "pass", "flick", "starts", "prev_filled", "prev_out"), 0)
    mode = TENT
    for why, v, cells in log:
        if v == TENT:
            r["tents"] += len(cells)
        else:
            if not wants(why):
                continue
            cells = [p for p in cells if s[p] == EMPTY]
            if not cells:
                continue
            r["grass"] += len(cells)
            a, singles, starts = strokes(g, s, cells, True)
            b = len(singles)
            r["sweep"] += a
            r["single"] += b
            for _, prev in starts:
                r["starts"] += 1
                r["prev_out"] += prev is None
                r["prev_filled"] += prev is not None and s[prev] != EMPTY
            a2, singles2, _ = strokes(g, s, cells, False)
            b2 = len(singles2)
            r["sweep_split"] += a2
            r["single_split"] += b2
            if why == "数がそろった行":
                r["clue"] += 1
            else:
                r["clue_sweep"] += a
                r["clue_single"] += b
            z = dict(s)
            for i, p in enumerate(cells):
                touch, over, stuck, exact = reds(pz, z, p)
                bad = touch or over or stuck
                r["tap_red"] += bad
                r["tap_touch"] += touch
                r["tap_exact"] += exact
                z[p] = GRASS
            # なぞれずに残った1マスだけが、途中のテントを通る
            r["pass"] += b
            # 残った1マスでも、隣が木・テント・草か盤の外なら、そこへ指を払えば1回で草にできる（払った先は変わらない）
            r["flick"] += sum(any(s[q] != EMPTY or q in cells for q in g.orth[p]) or len(g.orth[p]) < 4 for p in singles)
        if v != mode:
            r["switch"] += 1
            mode = v
        for p in cells:
            s[p] = v
    t, gr = r["tents"], r["grass"]
    r["A タップだけ"] = t + 2 * gr
    r["B タップ＋なぞり（通り抜ける）"] = t + 2 * r["single"] + r["sweep"]
    r["B' タップ＋なぞり（空き地の続きだけ）"] = t + 2 * r["single_split"] + r["sweep_split"]
    r["C 草が先のタップだけ"] = 2 * t + gr
    r["D 切り替え＋なぞり"] = t + r["single"] + r["sweep"] + r["switch"]
    r["E マスを選んでボタン"] = 2 * (t + gr)
    r["F B＋数字を押すと残りが草"] = t + 2 * r["clue_single"] + r["clue_sweep"] + r["clue"]
    r["G B＋1マスは隣へ払う"] = t + r["sweep"] + 2 * r["single"] - r["flick"]
    return r


def count_solutions(pz: Puzzle, limit: int = 2) -> int:
    """推理の規則を使わずに、木に1つずつテントを割り当てて答え（テントの置き方）を数える。check でだけ使う。"""
    g = pz.g
    trees = sorted(pz.trees)
    found: set[frozenset[Cell]] = set()

    def rec(i: int, tents: set[Cell]) -> None:
        if len(found) >= limit:
            return
        if i == len(trees):
            if [sum(q in tents for q in line) for line in g.lines] == pz.nums:
                found.add(frozenset(tents))
            return
        for q in g.orth[trees[i]]:
            if q in pz.trees or q in tents or any(k in tents for k in g.king[q]):
                continue
            if sum(k in tents for k in g.lines[q[0]]) >= pz.nums[q[0]] or sum(k in tents for k in g.lines[g.n + q[1]]) >= pz.nums[g.n + q[1]]:
                continue
            tents.add(q)
            rec(i + 1, tents)
            tents.discard(q)

    rec(0, set())
    return len(found)


def cmd_check(boards: int, seed: int) -> None:
    """推理で解けた問題の答えが本当に1つか、規則を使わない数え上げと突き合わせる。"""
    for n in (5, 6, 7, 8):
        rng = random.Random(seed * 100 + n)
        g = Geometry(n)
        solved = wrong = missed = made = 0
        while made < boards:
            pz = make(g, round(n * n * 0.2), rng)
            if pz is None:
                continue
            made += 1
            one = count_solutions(pz) == 1
            s = start(pz)
            ok = run(pz, s, look=True)
            solved += ok
            wrong += ok and not one
            missed += one and not ok
        print(f"{n}×{n}: 盤 {made}、推理で解けた {solved}、うち答えが1つでない {wrong}、答えが1つなのに推理で解けない {missed}")


def cmd_marks(sizes: list[int], boards: int, seed: int, limit: float, hard: bool) -> None:
    print(f"## 操作の方法ごとの手数（seed {seed}、大きさごとに {boards} 問まで、1つの大きさで {limit:.0f} 秒まで。テントはマスの2割）")
    if hard:
        print("行の並べ方・組み合わせ・1手の仮定のどれかが要る問題だけを数えた。")
    print("値は中央値（最小〜最大）。推理の順に、一度に決まったマスの組ごとに草を付け、付けた草は消さないとした。\n")
    for n in sizes:
        rng = random.Random(seed * 100 + n)
        g = Geometry(n)
        k = round(n * n * 0.2)
        done: list[dict[str, dict[str, float]]] = []
        tried = 0
        t0 = time.time()
        while len(done) < boards and time.time() - t0 < limit:
            tried += 1
            pz = make(g, k, rng)
            if pz is None:
                continue
            log: Log = []
            s = start(pz, log)
            # 正しい規則だけで全部のマスが決まれば、答えは1つ
            if not run(pz, s, log, look=n <= 10):
                continue
            # hard では、周りと数字を見るだけの規則で解ける問題を除く
            if hard and not any(why in ("行の並べ方", "組み合わせ", "1手の仮定") for why, _, _ in log):
                continue
            assert {p for p in g.cells if s[p] == TENT} == pz.tents
            done.append({name: replay(pz, log, w) for name, w in PERSONAS.items()})
        print(f"### {n}×{n}（木 {k}、作った候補 {tried}、推理だけで解けた {len(done)} 問、{time.time() - t0:.0f} 秒）")
        if not done:
            continue

        def med(name: str, key: str) -> str:
            v = [d[name][key] for d in done]
            return f"{statistics.median(v):g}（{min(v):g}〜{max(v):g}）"

        keys = [x for x in done[0]["全部に付ける"] if x[0] in "ABCDEFG"]
        table(["草の付け方", "草"] + keys, [[name, med(name, "grass")] + [med(name, x) for x in keys] for name in PERSONAS])
        rows = []
        for name in PERSONAS:
            tot = lambda key: sum(d[name][key] for d in done)  # noqa: E731
            gr = tot("grass") or 1
            st = tot("starts") or 1
            rows.append([name, f"{tot('tap_red') / gr * 100:.0f}%", f"{tot('tap_touch') / gr * 100:.0f}%", f"{tot('tap_exact') / gr * 100:.0f}%", med(name, "tap_red"), med(name, "pass"), med(name, "sweep"), med(name, "switch"), f"{tot('prev_filled') / st * 100:.0f}%", f"{tot('prev_out') / st * 100:.0f}%"])
        table(["草の付け方", "途中のテントで赤が出る草", "うちテントどうし", "途中で数字が薄くなる草", "赤が出る回数（タップだけ）", "テントを通る回数（なぞりを使う）", "なぞりの本数", "切り替えの回数", "なぞりの始めの1つ手前が木・テント・草", "同じく盤の外"], rows)


# ---------------------------------------------------------------- 試作の盤面

PROTOTYPE = r"""<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>*{box-sizing:border-box}body{margin:0}
#frame{position:fixed;inset:0;overflow:hidden;display:flex;flex-direction:column}
body.scroll #frame{position:static;height:1600px}
#top{height:100px;flex:none}main{flex:1;min-height:0;padding:8px 12px;display:flex;align-items:center;justify-content:center;container-type:size}
body.scroll main{flex:none;height:443px}
#board{width:min(100cqw,100cqh);aspect-ratio:1;display:grid;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#board>div{display:flex;align-items:center;justify-content:center;font:600 16px sans-serif;min-width:0;min-height:0;overflow:hidden}
.c{border:.5px solid #a9b89a;background:#eef3e4}.tree{background:#5f8d4e}.tent{background:#f08a24}.grass{background:#cfe3b4}
footer{height:112px;flex:none;display:flex;align-items:end;justify-content:center;padding-bottom:8px}footer button{width:48px;height:48px}#bottom{height:12px;flex:none}</style>
<div id="frame"><div id="top"></div><main><div id="board"></div></main><footer><button id="undo">戻</button></footer><div id="bottom"></div></div>
<script>
const q=new URLSearchParams(location.search),N=+q.get('n'),CL=.75,INSET=.15;
if(q.get('scroll'))document.body.className='scroll';
const B=document.getElementById('board');B.style.touchAction=q.get('ta')||'none';
B.style.gridTemplate=`${CL}fr repeat(${N},1fr) / ${CL}fr repeat(${N},1fr)`;
const st=Array(N*N).fill('');for(let i=0;i<N;i++)st[i*N+(i*3+1)%N]='tree';
const els=[];B.append(document.createElement('div'));
for(let c=0;c<N;c++){const d=document.createElement('div');d.className='num';d.textContent=1+c%4;B.append(d)}
for(let r=0;r<N;r++){const d=document.createElement('div');d.className='num';d.textContent=1+r%4;B.append(d);
 for(let c=0;c<N;c++){const e=document.createElement('div');els.push(e);B.append(e)}}
const hist=[];window.log=[];
function draw(){st.forEach((v,i)=>els[i].className='c '+v)}draw();
let g=null;
function at(e){const r=B.getBoundingClientRect(),u=r.width/(N+CL);return{x:(e.clientX-r.left)/u-CL,y:(e.clientY-r.top)/u-CL}}
const lim=v=>Math.min(N-1,Math.max(0,v));
B.addEventListener('pointerdown',e=>{if(!e.isPrimary||g)return;const p=at(e);if(p.x<0&&p.y<0)return;
 B.setPointerCapture(e.pointerId);g={id:e.pointerId,r:lim(Math.floor(p.y)),c:lim(Math.floor(p.x)),out:p.x<0||p.y<0,axis:null,base:st.slice()}});
B.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const p=at(e);
 if(!g.axis){const dx=p.x<g.c-INSET?g.c-p.x:p.x>g.c+1+INSET?p.x-g.c-1:0,dy=p.y<g.r-INSET?g.r-p.y:p.y>g.r+1+INSET?p.y-g.r-1:0;
  if(!dx&&!dy)return;g.axis=dx>=dy?'c':'r'}
 const end=lim(Math.floor(g.axis==='c'?p.x:p.y)),s0=g[g.axis];g.base.forEach((v,i)=>st[i]=v);
 for(let k=Math.min(s0,end);k<=Math.max(s0,end);k++){const i=g.axis==='c'?g.r*N+k:k*N+g.c;if(!st[i])st[i]='grass'}draw()});
B.addEventListener('pointerup',e=>{if(!g||e.pointerId!==g.id)return;const i=g.r*N+g.c;
 if(g.axis){hist.push(g.base);log.push('sweep')}else if(!g.out&&st[i]!=='tree'){hist.push(g.base);st[i]={'':'tent',tent:'grass',grass:''}[st[i]];log.push('tap')}
 g=null;draw()});
B.addEventListener('pointercancel',e=>{if(!g||e.pointerId!==g.id)return;g.base.forEach((v,i)=>st[i]=v);g=null;log.push('cancel');draw()});
B.addEventListener('contextmenu',e=>e.preventDefault());
document.getElementById('undo').addEventListener(q.get('undo')||'click',()=>{const h=hist.pop();if(h){h.forEach((v,i)=>st[i]=v);draw()}});
</script>"""

DRIVER = r"""
const path=require('path');const root=require('child_process').execSync('npm root -g').toString().trim();
const {chromium,devices}=require(path.join(root,'playwright'));
const {screenCheckContextOptions}=require(process.argv[2]);const file='file://'+process.argv[3];
(async()=>{const b=await chromium.launch();const out=[];
for(const d of ['iphone-6','iphone-16']){const ctx=await b.newContext(screenCheckContextOptions(d,devices));
 const open=async query=>{const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
  await p.goto(file+'?'+query);const cdp=await ctx.newCDPSession(p);
  const pt=(r,c)=>p.evaluate(([r,c,N])=>{const e=els[r*N+c].getBoundingClientRect();return{x:e.x+e.width/2,y:e.y+e.height/2}},[r,c,+new URLSearchParams(query).get('n')]);
  const send=(type,q)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:q?[q]:[]});
  const drag=async(a,z,steps,hold=0)=>{await send('touchStart',a);for(let i=1;i<=steps;i++){await send('touchMove',{x:a.x+(z.x-a.x)*i/steps,y:a.y+(z.y-a.y)*i/steps});await p.waitForTimeout(16)}if(hold)await p.waitForTimeout(hold);await send('touchEnd')};
  const tap=async q=>{await send('touchStart',q);await send('touchEnd')};
  const state=()=>p.evaluate(()=>({tent:st.filter(v=>v==='tent').length,grass:st.filter(v=>v==='grass').length,log:log.join(','),scroll:scrollY}));
  const clear=()=>p.evaluate(()=>{for(let i=0;i<st.length;i++)if(st[i]!=='tree')st[i]='';log.length=0;hist.length=0;draw()});
  return{p,pt,drag,tap,state,clear,err}};
 for(const n of [8,10,11,12]){const t=await open('n='+n);
  const box=await t.p.evaluate(()=>{const e=els[0].getBoundingClientRect(),f=document.querySelector('#undo').getBoundingClientRect(),l=els.at(-1).getBoundingClientRect();return{cell:+e.width.toFixed(1),bottom:l.bottom<=f.top,right:+(innerWidth-l.right).toFixed(1),digits:Math.max(...[...document.querySelectorAll('.num')].map(x=>x.scrollWidth-x.clientWidth))}});
  const r={d,n,...box};
  // 0行目の木は1列目だけ。0列目から最後の列まで
  await t.drag(await t.pt(0,0),await t.pt(0,n-1),20);r.row=await t.state();await t.clear();
  await t.drag(await t.pt(0,0),await t.pt(0,n-1),1);r.jump=await t.state();await t.clear();
  await t.drag(await t.pt(0,0),await t.pt(n-1,0),20);r.column=await t.state();await t.clear();
  {const a=await t.pt(2,2),z=await t.pt(2,3);await t.tap(a);await t.tap(z);r.fast=await t.p.evaluate(([n])=>[st[2*n+2],st[2*n+3]].join(),[n]);await t.clear()}
  {const a=await t.pt(2,2);await t.tap(a);await t.tap(a);r.twice=await t.p.evaluate(([n])=>st[2*n+2],[n]);await t.clear()}
  {const a=await t.pt(2,2);await t.drag(a,{x:a.x+box.cell*.6,y:a.y},3);r.slip=await t.state();await t.clear()}
  {const a=await t.pt(0,1),z=await t.pt(0,4);await t.drag(a,z,6);r.fromTree=await t.state();await t.clear()}
  r.err=t.err.length;out.push(r);if(n===10)await t.p.screenshot({path:path.join(path.dirname(process.argv[3]),d+'.png')});await t.p.close()}
 for(const ev of ['click','pointerup'])for(const hold of [0,300]){const t=await open('n=10&undo='+ev);const u=await t.p.evaluate(()=>{const e=document.querySelector('#undo').getBoundingClientRect();return{x:e.x+24,y:e.y+24}});
  await t.drag(await t.pt(0,0),await t.pt(9,0),12,hold);const before=(await t.state()).grass;await t.tap(u);await t.p.waitForTimeout(100);out.push({d,undoBy:ev,holdBeforeRelease:hold,before,after:(await t.state()).grass});await t.p.close()}
 for(const ta of ['none','manipulation']){const t=await open('n=10&scroll=1&ta='+ta);await t.drag(await t.pt(8,0),await t.pt(1,0),14);await t.p.waitForTimeout(200);out.push({d,scrollable:true,touchAction:ta,...await t.state()});await t.p.close()}
}await b.close();console.log(JSON.stringify(out))})().catch(e=>{console.error(e);process.exit(1)})
"""


def cmd_browser(out_dir: str | None) -> None:
    root = Path(__file__).resolve().parents[5]
    folder = Path(out_dir) if out_dir else Path(tempfile.mkdtemp(prefix="tents-mobile-"))
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "board.html").write_text(PROTOTYPE, encoding="utf-8")
    (folder / "driver.cjs").write_text(DRIVER, encoding="utf-8")
    res = subprocess.run(["node", str(folder / "driver.cjs"), str(root / "scripts/screen-check-devices.cjs"), str(folder / "board.html")], capture_output=True, text=True, timeout=300)
    if res.returncode:
        sys.exit(res.stderr)
    print(f"## 試作の盤面（Chromium、タッチは CDP で流した）。画面は {folder}")
    for r in json.loads(res.stdout):
        print(json.dumps(r, ensure_ascii=False))


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["layout", "taps", "slips", "sweeps", "marks", "check", "browser"])
    p.add_argument("--size", type=int, action="append")
    p.add_argument("--boards", type=int, default=40)
    p.add_argument("--limit", type=float, default=60)
    p.add_argument("--trials", type=int, default=40000)
    p.add_argument("--seed", type=int, default=20261223)
    p.add_argument("--hard", action="store_true")
    p.add_argument("--out")
    a = p.parse_args()
    if a.cmd == "layout":
        cmd_layout()
    elif a.cmd == "taps":
        cmd_taps()
    elif a.cmd == "slips":
        cmd_slips(a.trials, a.seed)
    elif a.cmd == "sweeps":
        cmd_sweeps(a.trials // 4, a.seed)
    elif a.cmd == "marks":
        cmd_marks(a.size or [6, 8, 10], a.boards, a.seed, a.limit, a.hard)
    elif a.cmd == "check":
        cmd_check(a.boards, a.seed)
    else:
        cmd_browser(a.out)


if __name__ == "__main__":
    main()
