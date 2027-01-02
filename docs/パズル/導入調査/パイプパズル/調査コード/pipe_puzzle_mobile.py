"""パイプパズル（pipe-puzzle）スマホ操作の調査。標準ライブラリだけ、seed 固定。

    python3 <このファイル> layout   # マスの大きさと、一画面に収まる盤の範囲（クラスからの計算）
    python3 <このファイル> counts   # 1問で回す回数・固定の付け方ごとの手数・押し間違いの回数
    python3 <このファイル> repeat   # 同じマスを続けて押す・隣のマスへ移る
    python3 <このファイル> hold     # 長押しの待ちと、押している間の指の動き
    python3 <このファイル> zoom     # マスの大きさを保って盤を動かすとき
    python3 <このファイル> all      # 上の全部
    python3 <このファイル> browser [--shots <ディレクトリ>]  # Chromium（node と Playwright が要る）

前提（rem は 16px。盤の大きさは 列×行）
- 端末は docs/開発/画面レビュー手順.md のスマートフォン2つと PC。
- 縦: ブランドの帯 28、見出し 72、main、盤の下、BrowserBottomSurface 12。
  盤の下にボタンを1列置く = 97（pt-5.5 22 + 48 + pb-play-controls 27。美術館・タクズと同じ）。置かない = 27。
- 横: main px-3（12px ずつ。タクズ・美術館と同じ）。
- 指のぶれは、マスの真ん中を狙い、x・y に独立な正規分布 σ4 / 6 / 8px（既存の導入調査と同じ仮定。人の実測ではない）。
- 問題は、三つまたまでの全域木を乱数で作り、端・隣・輪・閉じた形の推理だけで解けたものを使う。
  比べるための条件で、採用する難易度の基準ではない。
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

SEED = 20270102
DEVICES = {"iPhone 6 相当": (375, 667), "iPhone 16 相当": (393, 659), "参考 320×568": (320, 568), "PC": (1280, 800)}
PHONES = list(DEVICES)[:2]
FOOT_BUTTON = 97
FOOT_NONE = 27
SIGMAS = (4, 6, 8)
DIRS = ((0, -1), (1, 0), (0, 1), (-1, 0))  # 上・右・下・左。時計回り


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


# ---------------------------------------------------------------- 大きさ


def area(device: str, foot: int = FOOT_BUTTON, px: int = 12) -> tuple[float, float]:
    w, h = DEVICES[device]
    return min(w - 2 * px, 42 * 16), h - 28 - 72 - 12 - foot


def cell_px(device: str, cols: int, rows: int, foot: int = FOOT_BUTTON, px: int = 12) -> float:
    w, h = area(device, foot, px)
    return min(w / cols, h / rows)


def smaller(cols: int, rows: int, foot: int = FOOT_BUTTON, px: int = 12) -> float:
    return min(cell_px(d, cols, rows, foot, px) for d in PHONES)


def cmd_layout() -> None:
    print("## 盤に使える広さ（幅×高さ px）")
    table(["端末", "盤の下にボタンを1列", "盤の下に何も置かない"], [[d, "%d×%d" % area(d), "%d×%d" % area(d, FOOT_NONE)] for d in DEVICES])
    print("## 列の数ごとの正方形のマス px と、幅で決まる大きさを保ったまま足せる行の数（ボタンあり / なし）")
    rows = []
    for n in range(4, 15):
        line: list[object] = [f"{n}×{n}"] + [f"{cell_px(d, n, n):.1f}" for d in DEVICES]
        for foot in (FOOT_BUTTON, FOOT_NONE):
            # 2つの端末のどちらでも、正方形のときの小さい方の大きさを保てる最大の行数
            m = max(r for r in range(n, 40) if smaller(n, r, foot) >= smaller(n, n, foot) - 0.05)
            line.append(f"{n}×{m}")
        rows.append(line)
    table(["列×行", *DEVICES, "行の上限（ボタンあり）", "行の上限（なし）"], rows)
    print("## マスの大きさの目安ごとの上限（2つの端末の両方で保てる）")
    rows = []
    for limit in (48, 44, 43, 39, 35, 31, 28):
        line = [limit]
        for foot in (FOOT_BUTTON, FOOT_NONE):
            n = max(k for k in range(2, 20) if smaller(k, k, foot) >= limit)
            m = max(r for r in range(n, 40) if smaller(n, r, foot) >= limit)
            line.append(f"{n}×{n}（{n * n}）、縦長 {n}×{m}（{n * m}）")
        rows.append(line)
    table(["マス px 以上", "ボタンあり（マスの数）", "ボタンなし（マスの数）"], rows)
    print("## 縦長のマス px。ボタンあり / なし")
    sizes = ((5, 7), (6, 7), (6, 8), (7, 8), (7, 9), (7, 10), (8, 9), (8, 10), (8, 11), (9, 10), (9, 11), (9, 12), (10, 12), (10, 13), (11, 13), (12, 14), (12, 16))
    table(
        ["列×行", "マスの数", *PHONES, "PC"],
        [[f"{c}×{r}", c * r] + [f"{cell_px(d, c, r):.1f} / {cell_px(d, c, r, FOOT_NONE):.1f}" for d in PHONES + ["PC"]] for c, r in sizes],
    )
    print("## 左右の余白を 16px にしたとき（線つなぎ・ぬりかべと同じ）のマス px。ボタンあり")
    table(["列×行", *PHONES], [[f"{c}×{r}"] + [f"{cell_px(d, c, r, px=16):.1f}" for d in PHONES] for c, r in ((7, 9), (8, 10), (9, 11), (10, 12))])
    print("## 既存ゲームのいちばん大きい盤の押す所（今のクラスから計算。マスの間隔 px）")
    rows = []
    for d in PHONES:
        w, h = DEVICES[d]
        rows.append([
            d,
            f"{min((w - 28) / 7, (h - 112 - 21) / 7):.1f}",
            f"{cell_px(d, 8, 8) * 8 / 8.52:.1f}",
            f"{cell_px(d, 10, 10):.1f}",
            f"{(w - 32) / 12:.1f}",
            f"{min((w - 48) / 12, (h - 112 + 20 - 27 - 72) / 16):.1f}",
        ])
    table(["端末", "ライツアウト 7×7", "タクズ 8×8", "美術館 10×10", "ぬりかべ 12×12", "マインスイーパー 12×16"], rows)


# ---------------------------------------------------------------- 問題と解く順


class Problem:
    def __init__(self, cols: int, rows: int, rng: random.Random):
        self.cols, self.rows, self.n = cols, rows, cols * rows
        self.mask = self._tree(rng)
        self.start = [rotate(m, rng.randrange(4)) for m in self.mask]

    def neighbor(self, i: int, d: int) -> int | None:
        x, y = i % self.cols + DIRS[d][0], i // self.cols + DIRS[d][1]
        return y * self.cols + x if 0 <= x < self.cols and 0 <= y < self.rows else None

    def _tree(self, rng: random.Random) -> list[int]:
        while True:
            mask = [0] * self.n
            first = rng.randrange(self.n)
            seen = {first}
            edges = [(first, d) for d in range(4)]
            while edges and len(seen) < self.n:
                k = rng.randrange(len(edges))
                edges[k], edges[-1] = edges[-1], edges[k]
                i, d = edges.pop()
                j = self.neighbor(i, d)
                if j is None or j in seen or mask[i].bit_count() == 3:
                    continue
                mask[i] |= 1 << d
                mask[j] |= 1 << (d + 2) % 4
                seen.add(j)
                edges += [(j, e) for e in range(4)]
            if len(seen) == self.n:
                return mask

    def taps(self, i: int) -> int:
        return next(k for k in range(4) if rotate(self.start[i], k) == self.mask[i])

    def rounds(self) -> list[list[int]] | None:
        """端・隣・輪・閉じた形だけで決まるマスを、1巡ごとにまとめて返す。決まり切らなければ None。"""
        cands = [sorted({rotate(m, k) for k in range(4)}) for m in self.mask]
        edge: dict[tuple[int, int], bool] = {}  # (マス, 向き) → つながるか
        for i in range(self.n):
            for d in range(4):
                if self.neighbor(i, d) is None:
                    edge[i, d] = False
        done: set[int] = set()
        result = []
        while len(done) < self.n:
            comp, loose = self._components(edge)
            fixed, moved = [], False
            updates = []
            for i in range(self.n):
                if i in done:
                    continue
                keep = [m for m in cands[i] if self._possible(i, m, edge, comp, loose)]
                moved |= len(keep) < len(cands[i])
                cands[i] = keep
                if len(keep) == 1:
                    fixed.append(i)
                for d in range(4):
                    if (i, d) not in edge and len({m >> d & 1 for m in keep}) == 1:
                        updates.append((i, d, bool(keep[0] >> d & 1)))
            for i, d, on in updates:
                edge[i, d] = on
                j = self.neighbor(i, d)
                if j is not None:
                    edge[j, (d + 2) % 4] = on
            if not fixed and not moved and not updates:
                return None
            done |= set(fixed)
            if fixed:
                result.append(fixed)
        return result

    def _components(self, edge: dict[tuple[int, int], bool]) -> tuple[list[int], dict[int, int]]:
        comp = [-1] * self.n
        loose: dict[int, int] = {}
        for s in range(self.n):
            if comp[s] >= 0:
                continue
            comp[s], stack, free = s, [s], 0
            while stack:
                i = stack.pop()
                for d in range(4):
                    on = edge.get((i, d))
                    if on is None:
                        free += 1
                    elif on:
                        j = self.neighbor(i, d)
                        if j is not None and comp[j] < 0:
                            comp[j] = s
                            stack.append(j)
            loose[s] = free
        return comp, loose

    def _possible(self, i: int, m: int, edge: dict[tuple[int, int], bool], comp: list[int], loose: dict[int, int]) -> bool:
        joined = {comp[i]}
        free = loose[comp[i]]
        for d in range(4):
            known, on = edge.get((i, d)), bool(m >> d & 1)
            if known is not None:
                if known != on:
                    return False
                continue
            free -= 1
            j = self.neighbor(i, d)
            assert j is not None
            if on:
                if comp[j] in joined:
                    return False  # 輪になる
                joined.add(comp[j])
                free += loose[comp[j]] - 1
        # ほかへ出る口が無くなるのに、全部のマスが入っていない
        return free > 0 or sum(c in joined for c in comp) == self.n


@lru_cache(maxsize=None)
def rotate(mask: int, k: int) -> int:
    for _ in range(k % 4):
        mask = (mask << 1 | mask >> 3) & 15
    return mask


@lru_cache(maxsize=None)
def problems(cols: int, rows: int, count: int) -> tuple[tuple[Problem, list[int], int], ...]:
    """(問題, 決めた順のマス, 巡の数)。同じ巡の中は、近いマスから順に移る。"""
    rng = random.Random(SEED * 1000 + cols * 50 + rows)
    got = []
    while len(got) < count:
        p = Problem(cols, rows, rng)
        found = p.rounds()
        if found is None:
            continue
        order: list[int] = []
        at = 0
        for group in found:
            left = set(group)
            while left:
                at = min(left, key=lambda j: (abs(j % cols - at % cols) + abs(j // cols - at // cols), j))
                left.remove(at)
                order.append(at)
        got.append((p, order, len(found)))
    return tuple(got)


SIZES = ((5, 5), (6, 6), (6, 8), (7, 7), (7, 9), (8, 8), (8, 10), (9, 9), (9, 11), (10, 10), (10, 12), (12, 12))
COUNT = 150


# ---------------------------------------------------------------- 手数と押し間違い


def inside(c: float, s: float) -> float:
    return math.erf(c / 2 / s / math.sqrt(2)) ** 2


def cmd_counts() -> None:
    print(f"## 1問で回す回数（最初の向きは4つから乱数、各 {COUNT} 問の中央値）と、全部のマスを固定する人の手数")
    print("回すだけ = 右回りだけ / 左も = 左回りも使えるとき / 切り替え回数 = 決まった巡ごとに、回してからまとめて固定する（1巡に2回切り替える）")
    rows = []
    for c, r in SIZES:
        taps, both, rounds, twice = [], [], [], []
        for p, _, k in problems(c, r, COUNT):
            t = [p.taps(i) for i in range(p.n)]
            taps.append(sum(t))
            both.append(sum(min(v, 1) if v == 3 else v for v in t))
            twice.append(sum(v >= 2 for v in t) / p.n)
            rounds.append(k)
        n = c * r
        t, k = statistics.median(taps), statistics.median(rounds)
        rows.append([f"{c}×{r}", n, f"{t:g}", f"{statistics.median(both):g}", f"{statistics.mean(twice):.0%}", f"{t + n:g}", f"{n * 0.45:.0f}秒", f"{t + n + 2 * k:g}（切り替え {2 * k:g}）", 2 * n])
    table(["列×行", "マス", "回すだけ", "左も", "2回以上回すマス", "長押しで全部固定: 触れる回数", "その待ち（450ms）", "ボタンで全部固定: 触れる回数", "1本ずつ切り替えたときの切り替え"], rows)

    print("## 1回のタップが狙ったマスに入る割合")
    table(["マス px", *(f"σ{s}" for s in SIGMAS)], [[c] + [f"{inside(c, s):.2%}" for s in SIGMAS] for c in (28, 31, 35, 39, 44, 50, 58, 70)])

    print("## 1問を解く間の押し間違いの回数（平均。iPhone 6 相当・ボタンありのマス）。見つけたらすぐ直し、直す間にも押し間違える")
    print("余分 = 直すために増えたタップ。固定あり = 決めたマスをその場で固定し、固定したマスは押しても回らない")
    rng = random.Random(SEED)
    rows = []
    for c, r in SIZES:
        px = smaller(c, r)
        line: list[object] = [f"{c}×{r}", f"{px:.1f}"]
        for s in SIGMAS:
            sums = [0, 0, 0, 0, 0]
            for p, order, _ in problems(c, r, COUNT):
                a = play(p, order, px, s, False, rng)
                b = play(p, order, px, s, True, rng)
                for k, v in enumerate((*a, b[0], b[1])):
                    sums[k] += v
            m = [v / COUNT for v in sums]
            line += [f"{m[0]:.1f} / {m[1]:.1f}", f"{m[2] / max(m[0], 1e-9):.0%}", f"{m[3]:.1f} / {m[4]:.1f}"]
        rows.append(line)
    head = ["列×行", "マス px"]
    for s in SIGMAS:
        head += [f"σ{s} 固定なし: 間違い / 余分", "うち決め終えたマスを回した割合", "固定あり: 間違い / 余分"]
    table(head, rows)


def play(p: Problem, order: list[int], px: float, s: float, lock: bool, rng: random.Random) -> tuple[int, int, int]:
    """(別のマスが回った回数, 余分なタップ, うち決め終えたマスが回った回数)"""
    wrong = extra = spoiled = 0
    done: set[int] = set()
    for target in order:
        todo = [target] * p.taps(target)
        need = len(todo)
        pressed = 0
        while todo:
            goal = todo.pop()
            pressed += 1
            x = goal % p.cols + math.floor(rng.gauss(0, s) / px + 0.5)
            y = goal // p.cols + math.floor(rng.gauss(0, s) / px + 0.5)
            hit = y * p.cols + x if 0 <= x < p.cols and 0 <= y < p.rows else None
            if hit == goal:
                continue
            todo.append(goal)
            if hit is None or (lock and hit in done):
                continue
            wrong += 1
            spoiled += hit in done
            # まっすぐは1回、ほかは3回で元の向きに戻る
            todo += [hit] * (1 if p.mask[hit] in (5, 10) else 3)
        extra += pressed - need
        done.add(target)
    return wrong, extra, spoiled


# ---------------------------------------------------------------- 続けて押す


def cmd_repeat(trials: int = 60000) -> None:
    rng = random.Random(SEED)
    print("## 同じマスを3回続けて押し、3回とも狙ったマスに入る割合（1回目は σ、2回目からは前に触れた所から σ3px ずれると仮定）")
    print("12px = 前に触れた所から 12px 以内・300ms 以内なら同じマスとみなす（ループパズルの決まり）")
    rows = []
    for c in (31, 35, 39, 44, 50, 58, 70):
        line: list[object] = [c]
        for s in (6, 8):
            plain = rule = first = 0
            for _ in range(trials):
                x, y = rng.gauss(0, s), rng.gauss(0, s)
                if max(abs(x), abs(y)) > c / 2:
                    continue
                first += 1
                a = b = True
                for _ in range(2):
                    dx, dy = rng.gauss(0, 3), rng.gauss(0, 3)
                    x, y = x + dx, y + dy
                    out = max(abs(x), abs(y)) > c / 2
                    a &= not out
                    b &= not out or math.hypot(dx, dy) <= 12
                plain += a
                rule += b
            line += [f"{first / trials:.2%}", f"{plain / trials:.2%}", f"{rule / trials:.2%}"]
        rows.append(line)
    table(["マス px", "σ6: 1回目", "3回とも: そのまま", "3回とも: 12px", "σ8: 1回目", "3回とも: そのまま", "3回とも: 12px"], rows)

    print(f"## 1問で、狙いと違うマスに触れたタップの回数（回すタップだけ。直すタップは数えない。iPhone 6 相当・ボタンあり、{COUNT} 問の平均）")
    print("そのまま / 12px の決まり。2回目からのずれは、前に触れた所から σ2・3・4px と、毎回狙い直す（1回目と同じ σ で独立）の4通り")
    rows = []
    for c, r in ((7, 9), (8, 10), (9, 11), (10, 12)):
        px = smaller(c, r)
        for s in (6, 8):
            line = [f"{c}×{r}（{px:.1f}px）", f"σ{s}"]
            for again in (2, 3, 4, None):
                plain = rule = 0
                for p, _, _ in problems(c, r, COUNT):
                    for i in range(p.n):
                        k = p.taps(i)
                        if not k:
                            continue
                        x, y = rng.gauss(0, s), rng.gauss(0, s)
                        miss = ruled = max(abs(x), abs(y)) > px / 2
                        plain += miss
                        rule += ruled
                        for _ in range(k - 1):
                            nx, ny = (x + rng.gauss(0, again), y + rng.gauss(0, again)) if again else (rng.gauss(0, s), rng.gauss(0, s))
                            miss = max(abs(nx), abs(ny)) > px / 2
                            if math.hypot(nx - x, ny - y) > 12:
                                ruled = miss
                            plain += miss
                            rule += ruled
                            x, y = nx, ny
                line.append(f"{plain / COUNT:.2f} / {rule / COUNT:.2f}")
            rows.append(line)
    table(["列×行", "1回目", "σ2px", "σ3px", "σ4px", "狙い直す"], rows)

    print("## 隣のマスを 300ms 以内に押したとき、12px の決まりで前のマスに取られる割合（どちらも真ん中を狙う）")
    rows = []
    for c in (31, 35, 39, 44, 50):
        line = [c]
        for s in (6, 8):
            took = sum(math.hypot(c + rng.gauss(0, s) - rng.gauss(0, s), rng.gauss(0, s) - rng.gauss(0, s)) <= 12 for _ in range(trials))
            line.append(f"{took / trials:.2%}")
        rows.append(line)
    table(["マス px", "σ6", "σ8"], rows)

    print("## 回る動きの間のタップを捨てるとき、続けて押した2回目が消える割合（間隔は 120〜200ms の一様と仮定。計算）")
    table(["動きの長さ ms", "消える割合"], [[ms, f"{min(1, max(0, (ms - 120) / 80)):.0%}"] for ms in (100, 120, 150, 180, 200, 240)])


# ---------------------------------------------------------------- 長押し


def cmd_hold(trials: int = 20000) -> None:
    rng = random.Random(SEED)
    print("## 長押しの長さごとの、1問で指を止めて待つ秒数（全部のマスを固定 / 半分を固定）")
    table(["列×行", "350ms", "450ms", "500ms"], [[f"{c}×{r}"] + [f"{c * r * t:.0f} / {c * r * t / 2:.0f}" for t in (0.35, 0.45, 0.5)] for c, r in ((6, 6), (7, 9), (8, 10), (9, 11), (10, 12))])
    print("## 450ms 押す間に指がマスの外へ出て、固定にならない割合（σ8 で押す。押している間の動きは x・y に σ と仮定）")
    rows = []
    for c in (31, 35, 39, 44, 50, 58):
        line: list[object] = [c]
        for drift in (2, 4, 6):
            lost = ok = 0
            for _ in range(trials):
                x, y = rng.gauss(0, 8), rng.gauss(0, 8)
                if max(abs(x), abs(y)) > c / 2:
                    continue
                ok += 1
                lost += max(abs(x + rng.gauss(0, drift)), abs(y + rng.gauss(0, drift))) > c / 2
            line.append(f"{lost / ok:.1%}")
        rows.append(line)
    table(["マス px", "動き σ2px", "σ4px", "σ6px"], rows)
    print("## 長押しを早く離して、固定のつもりが1回回ってしまう割合（押す長さは平均 m・標準偏差 0.2m の正規分布と仮定。計算）")
    rows = []
    for t in (350, 450, 500):
        rows.append([t] + [f"{0.5 * (1 + math.erf((t - m) / (0.2 * m) / math.sqrt(2))):.0%}" for m in (500, 600, 700, 800)])
    table(["長押しの長さ ms", "平均 500ms 押す人", "600ms", "700ms", "800ms"], rows)


# ---------------------------------------------------------------- 盤を動かす


def cmd_zoom() -> None:
    print(f"## マスの大きさを保って盤を動かす（iPhone 6 相当、ボタンあり、各 {COUNT} 問）。決めた順に、そのマスと上下左右の隣が全部見えるまで動かす")
    w, h = area("iPhone 6 相当")
    rows = []
    for c, r in ((8, 10), (9, 11), (10, 10), (10, 12), (12, 12), (12, 16)):
        for px in (44, 50):
            vc, vr = min(c, int(w // px)), min(r, int(h // px))
            moves = []
            for p, order, _ in problems(c, r, COUNT):
                ox = oy = m = 0
                for i in order:
                    x, y = i % c, i // c
                    nx = min(max(ox, min(c - 1, x + 1) - vc + 1), max(0, x - 1))
                    ny = min(max(oy, min(r - 1, y + 1) - vr + 1), max(0, y - 1))
                    m += (nx, ny) != (ox, oy)
                    ox, oy = nx, ny
                moves.append(m)
            seen = min(1, w / px / c) * min(1, h / px / r)
            rows.append([f"{c}×{r}", f"{smaller(c, r):.1f}", px, f"{seen:.0%}", f"{statistics.median(moves):g}"])
    table(["列×行", "全体を見せたときのマス px", "保つマス px", "見える割合", "動かす回数の中央値"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box;margin:0}body{font-family:ui-sans-serif,system-ui,sans-serif}button{border:0;padding:0;background:none;font:inherit}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#cfd6e6}
#a{height:28px;flex:none}#h{height:72px;flex:none;padding-top:8px;text-align:center;font-size:14px;font-weight:600}
main{flex:1;min-height:0;padding:0 12px;display:flex;align-items:center;justify-content:center}
#b{display:grid;position:relative;user-select:none;-webkit-touch-callout:none}
#b button{position:relative;outline:.67px solid #3d4a6b55}#b button.lock{background:#b9c3da}
#b span{position:absolute;inset:0;display:block;transition:rotate 150ms ease-out}#b svg{display:block;width:100%;height:100%}#b path{fill:none;stroke:#3d4a6b;stroke-width:.2}
#b button.src path{stroke:#2b56c0}
footer{height:97px;flex:none;padding:22px 12px 0;display:flex;justify-content:flex-end}#r{width:48px;height:48px;border-radius:50%;background:#fffefb}#r.on{background:#3d4a6b}#z{height:12px;flex:none}
</style><div id="f"><div id="a"></div><div id="h">パイプパズル<br>10:23</div><main><div id="b"></div></main><footer><button id="r"></button></footer><div id="z"></div></div>
<script>
const q=new URLSearchParams(location.search),C=+q.get('c'),R=+q.get('r'),mode=q.get('mode')||'hold',b=document.getElementById('b'),masks=(q.get('m')||'').split(',').map(Number),angle=q.get('angle')||'sum',whole=q.get('whole')==='1';
b.style.touchAction=q.get('ta')||'manipulation';
const cell=Math.min(Math.min(innerWidth-24,672)/C,(innerHeight-209)/R);b.style.gridTemplateColumns=`repeat(${C},${cell}px)`;b.style.gridTemplateRows=`repeat(${R},${cell}px)`;
window.log=[];window.ev=[];const turns=Array(C*R).fill(0),locked=new Set,els=[],figs=[],busy=Array(C*R).fill(0);
const turn=i=>{if(locked.has(i)){log.push('x'+i);return}if(angle==='drop'&&performance.now()<busy[i])return;busy[i]=performance.now()+150;log.push(i);turns[i]++;(whole?els:figs)[i].style.rotate=(angle==='mod'?turns[i]%4:turns[i])*90+'deg'};
const lock=i=>{log.push('L'+i);locked.has(i)?locked.delete(i):locked.add(i);els[i].classList.toggle('lock')};
// 下の touch と overlap は frontend/src/components/touch-tap.ts の2つを写したもの。hold は overlap に長押しを足した案
let last=null;const held=new Map,inside=(e,el)=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};
const stale=e=>e.detail!==0&&last!==null&&e.timeStamp-last<700;
const fire=id=>{const t=held.get(id);held.delete(id);if(!t)return;clearTimeout(t.timer);if(!t.done)turn(t.i)};
const drop=id=>{const t=held.get(id);if(t)clearTimeout(t.timer);held.delete(id)};
let lastType=null,mouse=null;
for(let i=0;i<C*R;i++){const el=document.createElement('button'),fig=document.createElement('span');els.push(el);figs.push(fig);el.append(fig);b.append(el);
if(whole)el.style.transition='rotate 150ms ease-out';
const m=masks[i]||3;fig.innerHTML='<svg viewBox="0 0 1 1"><path d="'+[[0,-.5],[.5,0],[0,.5],[-.5,0]].map(([x,y],d)=>m>>d&1?`M.5 .5l${x} ${y}`:'').join('')+'"/>'+([1,2,4,8].includes(m)?'<circle cx=".5" cy=".5" r=".24" fill="#3d4a6b"/>':'')+'</svg>';
for(const t of ['pointercancel','contextmenu'])el.addEventListener(t,e=>ev.push(t+(e.pointerType?':'+e.pointerType:'')));
if(mode==='click')el.addEventListener('click',()=>turn(i));
if(mode==='touch'){el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'||!e.isPrimary||!inside(e,el))return;last=e.timeStamp;turn(i)});el.addEventListener('click',e=>{if(!stale(e))turn(i)})}
if(mode==='mine'){let t=null,done=false;const end=()=>{clearTimeout(t);t=null};
el.addEventListener('pointerdown',e=>{done=false;end();if(e.button===0)t=setTimeout(()=>{done=true;t=null;lock(i)},450)});for(const n of ['pointerup','pointercancel','pointerleave'])el.addEventListener(n,end);
el.addEventListener('click',()=>{if(done){done=false;return}turn(i)});el.addEventListener('contextmenu',e=>{e.preventDefault();if(done)return;end();done=true;lock(i)})}
if(mode==='overlap'||mode==='hold'){
el.addEventListener('pointerdown',e=>{lastType=e.pointerType;if(e.pointerType==='mouse')return;for(const id of [...held.keys()])fire(id);const t={i,done:false,timer:null};if(mode==='hold')t.timer=setTimeout(()=>{t.done=true;lock(i)},450);held.set(e.pointerId,t)});
if(mode==='hold')el.addEventListener('pointermove',e=>{const t=held.get(e.pointerId);if(t&&!inside(e,el))clearTimeout(t.timer)});
el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;last=e.timeStamp;inside(e,el)?fire(e.pointerId):drop(e.pointerId)});el.addEventListener('pointercancel',e=>drop(e.pointerId));
el.addEventListener('click',e=>{if(!stale(e))turn(i)});
el.addEventListener('contextmenu',e=>{e.preventDefault();if(mode==='hold'&&lastType!=='touch')lock(i)})}}
window.misdirect=(a,z)=>{for(const i of [a,z]){const r=els[i].getBoundingClientRect(),o={bubbles:true,pointerType:'touch',isPrimary:true,pointerId:9,button:0,clientX:r.x+5,clientY:r.y+5};els[i].dispatchEvent(new PointerEvent('pointerdown',o));els[i].dispatchEvent(new PointerEvent('pointerup',o));els[a].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))}};
window.info=()=>{const B=b.getBoundingClientRect(),U=document.getElementById('r').getBoundingClientRect();return{cell,l:B.left,t:B.top,r:B.right,bt:B.bottom,ub:U.bottom,z:visualViewport.scale,s:[scrollX,scrollY]}};
window.deg=i=>{const v=getComputedStyle(figs[i]).rotate;return v==='none'?0:Math.round(parseFloat(v))};
window.watch=i=>{window.seen=[];const go=()=>{seen.push(deg(i));if(seen.length<60)requestAnimationFrame(go)};go()};
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const path=require('path');
const [,,page,devs,masks,shots]=process.argv;const {screenCheckContextOptions}=require(devs);const M=JSON.parse(masks);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const br=await chromium.launch();
const open=async(d,c,r,extra='')=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto(`file://${page}?c=${c}&r=${r}&m=${M[c+'x'+r]||''}&${extra}`);const i=await g.evaluate(()=>info());return{x,g,i,c:d==='pc'?null:await x.newCDPSession(g),at:k=>({x:i.l+(k%c+.5)*i.cell,y:i.t+(Math.floor(k/c)+.5)*i.cell})}};
const send=(o,type,touchPoints)=>o.c.send('Input.dispatchTouchEvent',{type,touchPoints});
const take=async o=>(await o.g.evaluate(()=>[log.splice(0).join()||'なし',ev.splice(0).join()])).filter(Boolean).join(' / 届いた知らせ: ');
const tap=async(o,k,hold=30,gap=50)=>{await send(o,'touchStart',[{...o.at(k),id:0}]);await sleep(hold);await send(o,'touchEnd',[]);await sleep(gap)};
console.log('### 寸法');
const phone=[[6,6],[7,9],[8,8],[8,10],[9,9],[9,11],[10,10],[10,12],[12,12],[12,14]];
for(const [d,list] of [['iphone-6',phone],['iphone-16',phone],['pc',[[6,6],[8,10],[9,11]]]])for(const [c,r] of list){const o=await open(d,c,r),i=o.i,v=o.g.viewportSize();
console.log(d,`${c}x${r}`,'マス',i.cell.toFixed(1),'盤',[i.l,i.t,i.r,i.bt].map(x=>x.toFixed(1)).join(','),'ボタン下端',i.ub,'収まる',i.l>=0&&i.t>=99.9&&i.r<=v.width&&i.ub<=v.height&&i.bt<=v.height-108.9);
if(shots&&d!=='pc'){await o.g.screenshot({path:path.join(shots,`${d}-${c}x${r}.png`)})}await o.x.close()}
console.log('### タッチ（iPhone 6 相当、8x10）。数字 = 回したマス、L = 固定を付け外ししたマス、x = 固定してあって回らなかったマス');
console.log('click / touch=useTouchTap / overlap=useOverlappingTouchTap / mine=マインスイーパーのマス / hold=overlap に長押しを足した案');
for(const mode of ['click','touch','overlap','mine','hold']){const o=await open('iphone-6',8,10,'mode='+mode),say=async n=>console.log(mode,n+':',await take(o));
for(const k of [9,10,11,19])await tap(o,k);await sleep(400);await say('隣を80msごとに 9,10,11,19');
await sleep(800);for(let k=0;k<3;k++)await tap(o,20);await sleep(400);await say('同じマス20を80msごとに3回');
await sleep(800);const A={...o.at(27),id:0},B={...o.at(28),id:1};await send(o,'touchStart',[A]);await sleep(30);await send(o,'touchStart',[A,B]);await sleep(30);await send(o,'touchEnd',[B]);await sleep(30);await send(o,'touchEnd',[]);await sleep(400);await say('27を離す前に28を押す');
await sleep(800);await tap(o,30,300);await sleep(300);await say('30を300ms押す');
await sleep(800);await tap(o,31,700);await sleep(300);await say('31を700ms押す');await tap(o,31);await sleep(300);await say('続けて31をタップ');
await sleep(800);await o.g.evaluate(()=>misdirect(36,37));await say('2回目の click が1回目の位置へ届く（合成イベント。36→37）');await o.x.close()}
console.log('### 長押し中の動き（hold、8x10）');
for(const ta of ['manipulation','none']){const o=await open('iphone-6',8,10,'mode=hold&ta='+ta);
for(const [n,dx,dy] of [['横8px',8,0],['縦8px',0,8],['縦18px',0,18],['縦40px（隣のマスへ）',0,40]]){const p=o.at(35);await send(o,'touchStart',[{...p,id:0}]);for(let k=1;k<=5;k++){await send(o,'touchMove',[{x:p.x+dx*k/5,y:p.y+dy*k/5,id:0}]);await sleep(20)}await sleep(600);await send(o,'touchEnd',[]);await sleep(300);console.log('touch-action',ta,n,'動かして700ms:',await take(o))}
{const p=o.at(42);await send(o,'touchStart',[{...p,id:0}]);await sleep(600);await send(o,'touchMove',[{x:p.x+60,y:p.y,id:0}]);await send(o,'touchEnd',[]);await sleep(100);await tap(o,44);await sleep(300);console.log('touch-action',ta,'42を長押しした後に外へずらして離し、44をタップ:',await take(o))}
{const A={...o.at(50),id:0},B={...o.at(53),id:1};await send(o,'touchStart',[A]);await sleep(600);await send(o,'touchStart',[A,B]);await sleep(40);await send(o,'touchEnd',[B]);await sleep(20);await send(o,'touchEnd',[]);await sleep(300);console.log('touch-action',ta,'50を長押しして固定した指を離す前に53をタップ:',await take(o))}
{const p=o.at(12);await send(o,'touchStart',[{...p,id:0}]);for(let k=1;k<=12;k++){await send(o,'touchMove',[{x:p.x,y:p.y+k*18,id:0}]);await sleep(16)}await send(o,'touchEnd',[]);await sleep(300);const i=await o.g.evaluate(()=>info());console.log('touch-action',ta,'盤の上を縦に216px動かす:',await take(o),'ページの動き',i.s.join(),'拡大率',i.z)}
await o.x.close()}
console.log('### 回る動き（150ms）の間に続けて押す。80msごとに3回 → 270度で止まるはず。角度の並びは描いた絵ごと');
for(const a of ['sum','mod','drop']){const o=await open('iphone-6',8,10,'mode=overlap&angle='+a);await o.g.evaluate(()=>watch(20));for(let k=0;k<3;k++)await tap(o,20);await sleep(500);const s=await o.g.evaluate(()=>seen),u=s.filter((v,k)=>v!==s[k-1]);console.log(a,'最後',u.at(-1),'戻りなし',u.every((v,k)=>!k||v>=u[k-1]),'角度',u.join());
await o.g.evaluate(()=>watch(20));await tap(o,20);await sleep(500);const t=await o.g.evaluate(()=>seen),w=t.filter((v,k)=>v!==t[k-1]);console.log(a,'4回目: 最後',w.at(-1),'戻りなし',w.every((v,k)=>!k||v>=w[k-1]));await o.x.close()}
console.log('### ボタンごと回すか、中の絵だけ回すか。20をタップした40ms後に、20の角から3px内側をタップ（12回）');
for(const w of [1,0]){const o=await open('iphone-6',8,10,'mode=overlap&whole='+w);let hit=0;for(let k=0;k<12;k++){await o.g.evaluate(()=>{log.length=0});await send(o,'touchStart',[{...o.at(20),id:0}]);await send(o,'touchEnd',[]);await sleep(40);const p=o.at(20),e=o.i.cell/2-3;await send(o,'touchStart',[{x:p.x+e,y:p.y+e,id:0}]);await send(o,'touchEnd',[]);await sleep(60);hit+=(await o.g.evaluate(()=>log.join()))==='20,20';await sleep(300)}console.log(w?'ボタンごと回す':'中の絵だけ回す','2回とも20に入った',hit+'/12');await o.x.close()}
console.log('### マウスとキーボード（PC、8x10、hold）');
const o=await open('pc',8,10,'mode=hold');const click=(k,opt)=>o.g.mouse.click(o.at(k).x,o.at(k).y,opt);
for(let k=0;k<3;k++)await click(20,{delay:20});console.log('左クリックを3回:',await take(o));
await click(21,{button:'right'});console.log('右クリック:',await take(o));await click(21);console.log('固定したマスを左クリック:',await take(o));await click(21,{button:'right'});await click(21);console.log('もう一度右クリックしてから左クリック:',await take(o));
await o.g.locator('#b button').nth(9).focus();for(const key of ['Enter','Space']){await o.g.keyboard.down(key);for(let k=0;k<5;k++)await o.g.keyboard.down(key);await o.g.keyboard.up(key);console.log(key,'を押し続ける（くり返し5回）:',await take(o))}
await br.close()})();
"""


def cmd_browser(shots: str | None) -> None:
    import json

    devices = Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs"
    root = subprocess.run(["npm", "root", "-g"], check=True, capture_output=True, text=True).stdout.strip()
    rng = random.Random(SEED)
    masks = {f"{c}x{r}": ",".join(map(str, Problem(c, r, rng).start)) for c, r in ((6, 6), (7, 9), (8, 8), (8, 10), (9, 9), (9, 11), (10, 10), (10, 12), (12, 12), (12, 14))}
    with tempfile.TemporaryDirectory() as tmp:
        page, driver = Path(tmp) / "page.html", Path(tmp) / "driver.cjs"
        page.write_text(PAGE, encoding="utf-8")
        driver.write_text(DRIVER, encoding="utf-8")
        args = ["node", str(driver), str(page), str(devices), json.dumps(masks)] + ([shots] if shots else [])
        subprocess.run(args, check=True, timeout=300, env={**os.environ, "NODE_PATH": root})


def main() -> None:
    commands = {"layout": cmd_layout, "counts": cmd_counts, "repeat": cmd_repeat, "hold": cmd_hold, "zoom": cmd_zoom}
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
