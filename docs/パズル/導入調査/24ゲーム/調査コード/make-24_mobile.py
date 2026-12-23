"""24ゲーム（make-24）スマホ操作の調査。

    python3 make-24_mobile.py digits    # 途中でできる数のけた数の分布（使う数の範囲ごと。約40秒）
    python3 make-24_mobile.py layout    # 札の並べ方ごとの札の大きさと、読めるけた数
    python3 make-24_mobile.py taps      # 押す所の大きさと、手ぶれでの命中率
    python3 make-24_mobile.py ops       # 操作の方法ごとの操作数と、数字キーで札を名指しできる割合（約40秒）
    python3 make-24_mobile.py browser --shots <出力先>   # Chromium で見本を描き、寸法・字の幅・スクロールとの競合を測る

browser 以外は標準ライブラリだけで動く。browser は node と、全体に入れた Playwright（npm root -g）を呼び、
端末は scripts/screen-check-devices.cjs の iphone-16・iphone-6・pc を使う。

数え方
- 問題は、4つの数の組（重なりあり・順番なし）のうち24を作れるもの。1〜13 までは全部の組、それより大きい範囲は
  seed を固定して選んだ組から24を作れるものだけを使う。
- 1手は「残った札から2枚を選び、a+b・a×b・a−b・b−a・a÷b・b÷a のどれか」。0で割る手は無い。3手で終わる。
- 「全部の道」は 3手の並びを全部同じ重みで、「24への道」は 24 で終わる並びだけを、問題ごとに合計1の重みで数える。

画面の寸法（既存の部品から読んだ値）
- 外枠 112px = ブランドの帯 28 + 見出し 72 + 下端の面 12（GamePlayFrame・BrandIdentityHeader・PlayHeader・BrowserBottomSurface）。
この調査で置いた見本の寸法（実装の値ではない）
- 記号の段 56px（4つを横に並べる）、待ったの段 48px、段の間 12px、下の余白 8px、main の上下 8px ずつ。
- 札の内側の余白 6px、そこまでの式の行 16px（字は 12px 以上）。
- 字の幅は 1文字 0.67em（数字・符号・演算子）、かっこ 0.40em と見る。browser の実測より広い側に置いた値。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import subprocess
import tempfile
from collections import Counter
from itertools import combinations_with_replacement
from math import gcd
from multiprocessing import Pool
from pathlib import Path

SEED = 20261223
RANGES = [9, 10, 13, 20, 25, 50, 99]
SAMPLE = 1500

FRAME = 112
DEVICES = [("iPhone 16 相当", 393, 659), ("iPhone 6 相当", 375, 667), ("参考: 最小幅 320×568", 320, 568)]
OPS_ROW, UNDO_ROW, ROW_GAP, BOTTOM_PAD, MAIN_PY = 56, 48, 12, 8, 8
CARD_PAD, EXPR_LINE = 6, 16
EM, PAREN_EM = 0.67, 0.40
LINE = 1.1  # 数の行の高さ（em）
VALUE_STANDARD, VALUE_MIN, EXPR_MIN = 19.0, 15.0, 12.0  # ナンプレの数字 / マインスイーパーの数字 / text-play-meta
VALUE_CAP = 48.0

# ---------------------------------------------------------------- 24ゲームの計算

Num = tuple[int, int]  # (分子, 分母) 分母は正・既約


def norm(n: int, d: int) -> Num:
    if d < 0:
        n, d = -n, -d
    g = gcd(n, d)
    return n // g, d // g


_cache: dict[tuple[Num, Num], list] = {}


def results(a: Num, b: Num) -> list[tuple[str, bool, Num]]:
    """(記号, 1つ目に押すのが b か, 結果)。"""
    key = (a, b)
    hit = _cache.get(key)
    if hit is not None:
        return hit
    (an, ad), (bn, bd) = a, b
    out = [
        ("+", False, norm(an * bd + bn * ad, ad * bd)),
        ("*", False, norm(an * bn, ad * bd)),
        ("-", False, norm(an * bd - bn * ad, ad * bd)),
        ("-", True, norm(bn * ad - an * bd, ad * bd)),
    ]
    if bn:
        out.append(("/", False, norm(an * bd, ad * bn)))
    if an:
        out.append(("/", True, norm(bn * ad, bd * an)))
    if len(_cache) < 400_000:
        _cache[key] = out
    return out


def paths(nums: tuple[int, ...]):
    """3手の並びを全部。1手 = (1つ目の札の番号, 2つ目の札の番号, 記号, 結果)。できた札の番号は 4・5・6。"""
    start = [(i, (n, 1)) for i, n in enumerate(nums)]
    for m1, s1 in moves(start, 4):
        for m2, s2 in moves(s1, 5):
            for m3, _ in moves(s2, 6):
                yield m1, m2, m3


def moves(state, new_id):
    for i in range(len(state)):
        for j in range(i + 1, len(state)):
            (ia, a), (ib, b) = state[i], state[j]
            rest = [state[k] for k in range(len(state)) if k != i and k != j]
            for op, swapped, value in results(a, b):
                move = (ib, ia, op, value) if swapped else (ia, ib, op, value)
                yield move, rest + [(new_id, value)]


def sets_for(limit: int) -> tuple[list[tuple[int, ...]], bool]:
    if limit <= 13:
        return list(combinations_with_replacement(range(1, limit + 1), 4)), True
    rng = random.Random(SEED + limit)
    seen: set[tuple[int, ...]] = set()
    while len(seen) < SAMPLE:
        # 重なりありの組を一様に選ぶ（1〜n+3 から4つ選んで詰める）。
        picked = sorted(rng.sample(range(1, limit + 4), 4))
        seen.add(tuple(p - k for k, p in enumerate(picked)))
    return sorted(seen), False


def shape(v: Num) -> tuple[bool, int, int]:
    n, d = v
    return n < 0, len(str(abs(n))), 0 if d == 1 else len(str(d))


def width_digits(s: tuple[bool, int, int]) -> int:
    return max(s[1], s[2])


# ---------------------------------------------------------------- digits


def digits_for(limit: int) -> dict:
    sets, complete = sets_for(limit)
    all_steps = [Counter(), Counter(), Counter()]
    sol = Counter()  # 24への道の途中の数（1・2手目）
    solvable = 0
    clean = Counter()
    forced: Counter = Counter()  # どの道でも避けられない最大のけた数
    widest_all: dict[str, tuple[int, Num, tuple]] = {}
    widest_sol: dict[str, tuple[int, Num, tuple]] = {}

    def keep(store, v: Num, nums):
        s = shape(v)
        kind = "分数" if s[2] else "整数"
        w = width_digits(s)
        if kind not in store or w > store[kind][0]:
            store[kind] = (w, v, nums)

    for nums in sets:
        steps = [Counter(), Counter(), Counter()]
        hits = []
        for m1, m2, m3 in paths(nums):
            steps[0][m1[3]] += 1
            steps[1][m2[3]] += 1
            steps[2][m3[3]] += 1
            if m3[3] == (24, 1):
                hits.append((m1[3], m2[3]))
        if not hits:
            continue
        solvable += 1
        for k in range(3):
            total = sum(steps[k].values())
            for v, c in steps[k].items():
                all_steps[k][shape(v)] += c / total
                keep(widest_all, v, nums)
        for v1, v2 in hits:
            for v in (v1, v2):
                sol[shape(v)] += 1 / (2 * len(hits))
                keep(widest_sol, v, nums)
        forced[min(max(width_digits(shape(v1)), width_digits(shape(v2))) for v1, v2 in hits)] += 1
        if any(all(v[1] == 1 and v[0] >= 0 for v in h) for h in hits):
            clean["整数だけ・マイナスなし"] += 1
        else:
            if any(all(v[1] == 1 for v in h) for h in hits):
                clean["マイナスが要る"] += 1
            else:
                clean["分数が要る"] += 1
    return {
        "limit": limit, "sets": len(sets), "complete": complete, "solvable": solvable,
        "all": [dict(c) for c in all_steps], "sol": dict(sol),
        "widest_all": widest_all, "widest_sol": widest_sol,
        "forced": dict(forced), "clean": dict(clean),
    }


def pct(x: float) -> str:
    return f"{100 * x:.1f}%"


def fmt(v: Num) -> str:
    return f"{v[0]}" if v[1] == 1 else f"{v[0]}/{v[1]}"


def table_shapes(counter: dict, total: float) -> list[str]:
    def share(cond) -> str:
        return pct(sum(c for s, c in counter.items() if cond(s)) / total)

    return [
        share(lambda s: not s[2] and s[1] == 1), share(lambda s: not s[2] and s[1] == 2),
        share(lambda s: not s[2] and s[1] == 3), share(lambda s: not s[2] and s[1] >= 4),
        share(lambda s: s[2] and max(s[1], s[2]) == 1), share(lambda s: s[2] and max(s[1], s[2]) == 2),
        share(lambda s: s[2] and max(s[1], s[2]) == 3), share(lambda s: s[2] and max(s[1], s[2]) >= 4),
        share(lambda s: s[0]),
    ]


def cmd_digits() -> None:
    with Pool(min(4, os.cpu_count() or 1)) as pool:
        rows = pool.map(digits_for, RANGES[::-1], chunksize=1)[::-1]
    head = ["整数1けた", "整数2けた", "整数3けた", "整数4けた以上", "分数（大きい方が1けた）", "分数2けた", "分数3けた", "分数4けた以上", "うちマイナス"]
    print(f"seed={SEED}。1〜13 までは全部の組、それより上は {SAMPLE} 組を選び、24を作れる問題だけを使う")
    for title, pick in (
        ("1手目でできる数（全部の道）", lambda r: r["all"][0]),
        ("2手目でできる数（全部の道）", lambda r: r["all"][1]),
        ("3手目で最後に残る数（全部の道）", lambda r: r["all"][2]),
        ("1・2手目でできる数（24への道だけ）", lambda r: r["sol"]),
    ):
        print(f"\n## {title}")
        print("| 使う数 | 問題 | " + " | ".join(head) + " |")
        print("|---|---|" + "---|" * len(head))
        for r in rows:
            c = pick(r)
            print(f"| 1〜{r['limit']} | {r['solvable']}/{r['sets']} | " + " | ".join(table_shapes(c, sum(c.values()))) + " |")
    print("\n## いちばんけたの多い数")
    print("| 使う数 | 全部の道の整数 | 全部の道の分数 | 24への道の整数 | 24への道の分数 |")
    print("|---|---|---|---|---|")
    for r in rows:
        cells = []
        for store in ("widest_all", "widest_sol"):
            for kind in ("整数", "分数"):
                w = r[store].get(kind)
                cells.append("無し" if w is None else f"{w[0]}けた {fmt(w[1])}（{' '.join(map(str, w[2]))}）")
        print(f"| 1〜{r['limit']} | " + " | ".join(cells) + " |")
    print("\n## 問題ごとに、いちばんけたの少ない24への道を選んでも要るけた数")
    print("| 使う数 | 1けた | 2けた | 3けた以上 | 整数だけ・マイナスなしの道がある | マイナスが要る | 分数が要る |")
    print("|---|---|---|---|---|---|---|")
    for r in rows:
        f, n, c = r["forced"], r["solvable"], r["clean"]
        big = sum(v for k, v in f.items() if k >= 3)
        print(
            f"| 1〜{r['limit']} | {pct(f.get(1, 0) / n)} | {pct(f.get(2, 0) / n)} | {pct(big / n)} | "
            f"{c.get('整数だけ・マイナスなし', 0)} | {c.get('マイナスが要る', 0)} | {c.get('分数が要る', 0)} |"
        )


# ---------------------------------------------------------------- layout


def card_size(layout: str, w: int, h: int) -> tuple[float, float]:
    rest = h - FRAME - 2 * MAIN_PY - OPS_ROW - UNDO_ROW - 2 * ROW_GAP - BOTTOM_PAD
    if layout == "横1列":
        cw = (w - 24 - 3 * 8) / 4
        return cw, min(rest, cw * 1.4)
    cw = (w - 32 - 12) / 2
    return cw, min((rest - 12) / 2, cw)


def value_font(cw: float, ch: float, chars: int, kind: str) -> float:
    """kind: 整数 / 縦の分数 / 斜めの分数。chars は横に並ぶ字数（符号を含む）。"""
    inner_w = cw - 2 * CARD_PAD
    inner_h = ch - 2 * CARD_PAD - EXPR_LINE
    lines = 2 if kind == "縦の分数" else 1
    by_h = (inner_h - (6 if lines == 2 else 0)) / (lines * LINE)
    return min(VALUE_CAP, inner_w / (chars * EM), by_h)


def expr_font(cw: float, numbers: int, d: int, inner_pad: float = CARD_PAD) -> float:
    """かっこがいちばん多いとき（数が3つなら1組、4つなら2組）の式を1行に入れる字の大きさ。"""
    em = (numbers * d + numbers - 1) * EM + 2 * (numbers - 2) * PAREN_EM
    return (cw - 2 * inner_pad) / em


def cmd_layout() -> None:
    print("## 札の大きさ（px）。盤面と全操作（札・記号の段・待った）を一画面に入れたとき")
    print("| 端末 | 札 横1列（幅×高さ） | 札 2×2 | 記号（4つ横並び） | 2×2 で札の高さ 64px を保てる画面の最小の高さ |")
    print("|---|---|---|---|---|")
    need = FRAME + 2 * MAIN_PY + OPS_ROW + UNDO_ROW + 2 * ROW_GAP + BOTTOM_PAD + 2 * 64 + 12
    for name, w, h in DEVICES:
        a, b = card_size("横1列", w, h), card_size("2×2", w, h)
        print(f"| {name} {w}×{h} | {a[0]:.1f}×{a[1]:.1f} | {b[0]:.1f}×{b[1]:.1f} | {(w - 32 - 24) / 4:.1f}×{OPS_ROW} | {need} |")
    kinds = [("整数", 0), ("マイナスの整数", 1), ("縦の分数", 0), ("マイナスの縦の分数", 1), ("斜めの分数 a/b", None)]
    for layout in ("横1列", "2×2"):
        for name, w, h in DEVICES:
            cw, ch = card_size(layout, w, h)
            print(f"\n### {layout}・{name}（札 {cw:.0f}×{ch:.0f}）: けた数ごとの数の字の大きさ（px）")
            print("| 数の形 | " + " | ".join(f"{d}けた" for d in range(1, 9)) + " |")
            print("|---|" + "---|" * 8)
            for label, sign in kinds:
                cells = []
                for d in range(1, 9):
                    if sign is None:
                        f = value_font(cw, ch, 2 * d + 1, "斜めの分数")
                    else:
                        f = value_font(cw, ch, d + sign, "縦の分数" if "分数" in label else "整数")
                    cells.append(f"{f:.0f}" + ("" if f >= VALUE_STANDARD else "△" if f >= VALUE_MIN else "×"))
                print(f"| {label} | " + " | ".join(cells) + " |")
    print(f"\n無印は {VALUE_STANDARD:.0f}px 以上、△は {VALUE_MIN:.0f}px 以上、×はそれより小さい")
    print("\n## 読めるけた数の上限（数の字 19px 以上 / 15px 以上）。右の2列は2倍に拡大して見るとき")
    print("| 並べ方・端末 | 整数 | マイナスの整数 | 縦の分数 | 拡大: 整数 | 拡大: 縦の分数 |")
    print("|---|---|---|---|---|---|")
    for layout in ("横1列", "2×2"):
        for name, w, h in DEVICES:
            cw, ch = card_size(layout, w, h)

            def limit(kind: str, sign: int, floor: float) -> int:
                d = 0
                while d < 40 and value_font(cw, ch, d + 1 + sign, kind) >= floor:
                    d += 1
                return d

            def pair(kind: str, sign: int, scale: float = 1) -> str:
                return f"{limit(kind, sign, VALUE_STANDARD / scale)} / {limit(kind, sign, VALUE_MIN / scale)}"

            print(f"| {layout}・{name} | {pair('整数', 0)} | {pair('整数', 1)} | {pair('縦の分数', 0)} | {pair('整数', 0, 2)} | {pair('縦の分数', 0, 2)} |")
    print("\n## そこまでの式を1行に入れる字の大きさ（px）。かっこがいちばん多い式で")
    print("| 並べ方・端末 | 3つの数・1けた | 3つ・2けた | 3つ・3けた | 4つの数・1けた | 4つ・2けた | 4つ・3けた |")
    print("|---|---|---|---|---|---|---|")
    for layout in ("横1列", "2×2"):
        for name, w, h in DEVICES:
            cw, _ = card_size(layout, w, h)
            cells = []
            for numbers in (3, 4):
                for d in (1, 2, 3):
                    f = expr_font(cw, numbers, d)
                    cells.append(f"{f:.1f}" + ("" if f >= EXPR_MIN else "×"))
            print(f"| {layout}・{name} | " + " | ".join(cells) + " |")
    print(f"×は {EXPR_MIN:.0f}px（text-play-meta）より小さい")
    print("\n## 使う数のけた数の上限（使う数が全部 D けたのとき、作れるどの数も 19px 以上、どの式も1行・12px 以上で収まる D）")
    print("数は、整数が最大 4D けた（a×b×c×d）、マイナスの整数と分数が最大 3D けた（a−b×c×d、a×b+c÷d）として計算する")
    print("| 並べ方・端末 | 数だけ | 3つの数の式まで（最後の式は札の外） | 4つの数の式まで | 2倍に拡大: 数だけ | 2倍に拡大: 4つの数の式まで |")
    print("|---|---|---|---|---|---|")
    for layout in ("横1列", "2×2"):
        for name, w, h in DEVICES:
            cw, ch = card_size(layout, w, h)

            def upper(numbers: int, scale: float) -> int:
                d = 0
                while True:
                    k = d + 1
                    font = min(value_font(cw, ch, 4 * k, "整数"), value_font(cw, ch, 3 * k + 1, "縦の分数"))
                    if font * scale < VALUE_STANDARD or (numbers and expr_font(cw, numbers, k) * scale < EXPR_MIN):
                        return d
                    d = k

            print(f"| {layout}・{name} | {upper(0, 1)} | {upper(3, 1)} | {upper(4, 1)} | {upper(0, 2)} | {upper(4, 2)} |")


# ---------------------------------------------------------------- taps


def hit_rate(wd: float, ht: float, sigma: float) -> float:
    return math.erf(wd / 2 / (sigma * math.sqrt(2))) * math.erf(ht / 2 / (sigma * math.sqrt(2)))


def cmd_taps() -> None:
    print("中心を狙い、x・y に独立な正規分布のぶれ（σ4・σ8px。既存の導入調査と同じ）")
    print("| 押す所 | 端末 | 大きさ（px） | σ4 | σ8 |")
    print("|---|---|---|---|---|")
    for name, w, h in DEVICES:
        a, b = card_size("横1列", w, h), card_size("2×2", w, h)
        rows = [
            ("札 横1列", a[0], a[1]), ("札 2×2", b[0], b[1]),
            ("記号 4つ横並び", (w - 32 - 24) / 4, OPS_ROW),
            ("札の上に開く記号 3×2（引く・割るの向きを含む6つ）", (b[0] - 8) / 3, (b[1] - 4) / 2),
            ("待った 48×48", 48, 48),
            ("既存: ナンプレの数字ボタン", (min(w - 24, 576) - 32) / 9, 56),
            ("既存: ナンプレのマス", (min(0.96 * w, h - 192, 608) - 4) / 9, (min(0.96 * w, h - 192, 608) - 4) / 9),
            ("既存: リフレクションのストック（高さ44）", 44, 44),
        ]
        for label, wd, ht in rows:
            print(f"| {label} | {name} | {wd:.1f}×{ht:.1f} | {hit_rate(wd, ht, 4):.3f} | {hit_rate(wd, ht, 8):.3f} |")
    print("\n正方形の1辺ごとの命中率（σ8）: " + "、".join(f"{s}px {hit_rate(s, s, 8):.3f}" for s in (24, 30, 36, 40, 44, 48, 56)))


# ---------------------------------------------------------------- ops

PREC = {"+": 1, "-": 1, "*": 2, "/": 2}


def expression_tokens(path) -> int:
    """かっこを使った1本の式を、数・記号・かっこを順に押して作るときの押す回数（確定の1回を含む）。かっこは要るものだけ。"""
    node: dict[int, tuple[str | None, int]] = {i: (None, 1) for i in range(4)}  # (いちばん外の記号, 押す回数)
    for k, (first, second, op, _) in enumerate(path):
        (lop, lc), (rop, rc) = node[first], node[second]
        if lop and PREC[lop] < PREC[op]:
            lc += 2
        if rop and (PREC[rop] < PREC[op] or (PREC[rop] == PREC[op] and op in "-/")):
            rc += 2
        node[4 + k] = (op, lc + 1 + rc)
    return node[6][1] + 1


def chained_taps(path) -> int:
    """できた札が選ばれたままになる作り。1つ目に使う数ができた札なら、数を押す1回が要らない。"""
    n = 3
    for k in (1, 2):
        first, second, op, _ = path[k]
        made = 3 + k
        n += 2 if first == made or (second == made and op in "+*") else 3
    return n


def ops_for(limit: int) -> dict:
    sets, _ = sets_for(limit)
    n = 0
    taps_best, taps_mean, expr_best, expr_mean = Counter(), 0.0, Counter(), 0.0
    key1 = keytype = distinct_start = 0.0
    for nums in sets:
        hits = [p for p in paths(nums) if p[2][3] == (24, 1)]
        if not hits:
            continue
        n += 1
        t = [chained_taps(p) for p in hits]
        e = [expression_tokens(p) for p in hits]
        taps_best[min(t)] += 1
        taps_mean += sum(t) / len(t)
        expr_best[min(e)] += 1
        expr_mean += sum(e) / len(e)
        distinct_start += len(set(nums)) == 4
        ok1 = okt = 0
        for p in hits:
            state = {i: (v, 1) for i, v in enumerate(nums)}
            one = typed = True
            for k, (first, second, _, value) in enumerate(p):
                vals = list(state.values())
                one &= all(d == 1 and 0 <= v <= 9 for v, d in vals)
                texts = {str(v) for v, _ in vals}
                typed &= all(d == 1 and v >= 0 for v, d in vals) and not any(
                    a != b and b.startswith(a) for a in texts for b in texts
                )
                del state[first], state[second]
                state[4 + k] = value
            ok1 += one
            okt += typed
        key1 += ok1 / len(hits)
        keytype += okt / len(hits)
    return {
        "limit": limit, "n": n, "taps_best": dict(taps_best), "taps_mean": taps_mean / n,
        "expr_best": dict(expr_best), "expr_mean": expr_mean / n,
        "key1": key1 / n, "keytype": keytype / n, "distinct": distinct_start / n,
    }


def median(counter: dict) -> float:
    flat = sorted(k for k, c in counter.items() for _ in range(c))
    m = len(flat)
    return (flat[(m - 1) // 2] + flat[m // 2]) / 2


def cmd_ops() -> None:
    with Pool(min(4, os.cpu_count() or 1)) as pool:
        rows = pool.map(ops_for, [25, 20, 13, 10, 9], chunksize=1)[::-1]
    print("## 迷わずに1回で作ったときの操作数（1問・3手）")
    print("| 使う数 | 問題 | 数・記号・数 | 数・記号・数で、できた札が選ばれたまま 最少の中央値［範囲］/ 24への道の平均 | 札を札へ運び記号を選ぶ | 1本の式をかっこ付きで打つ 最少の中央値［範囲］/ 平均 |")
    print("|---|---|---|---|---|---|")
    for r in rows:
        t, e = r["taps_best"], r["expr_best"]
        print(
            f"| 1〜{r['limit']} | {r['n']} | 9 | {median(t):g}［{min(t)}〜{max(t)}］/ {r['taps_mean']:.2f} | 6（運ぶ3＋押す3） | "
            f"{median(e):g}［{min(e)}〜{max(e)}］/ {r['expr_mean']:.2f} |"
        )
    print("\n## 数字キーで札を名指しできる割合（24への道で、3手とも名指しできる割合を問題ごとに平均）")
    print("| 使う数 | 始めの4つの数が全部違う問題 | 1つのキーで名指しできる（全部が0〜9の整数） | けたを続けて打てば名指しできる（全部が0以上の整数で、13 と 1 のような途中の重なりが無い） |")
    print("|---|---|---|---|")
    for r in rows:
        print(f"| 1〜{r['limit']} | {pct(r['distinct'])} | {pct(r['key1'])} | {pct(r['keytype'])} |")


# ---------------------------------------------------------------- browser

MOCK = r"""<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<style>
*{box-sizing:border-box} body{margin:0;min-width:320px;font-family:ui-sans-serif,system-ui,sans-serif}
.frame{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#e8ece6;color:#23312b}
.brand{height:28px}.head{height:72px;padding:8px 12px;display:flex;justify-content:space-between;font-size:14px;font-weight:600}
.head span{line-height:40px}.bottom{height:12px}
main{flex:1;min-height:0;padding:8px 16px;display:flex;align-items:center;justify-content:center;container-type:size}
.grid{display:grid;gap:12px;grid-template-columns:repeat(2,var(--w));grid-auto-rows:var(--h);
 --w:min(calc((100cqw - 12px)/2),14rem);--h:min(calc((100cqh - 12px)/2),var(--w))}
.row{display:grid;gap:8px;grid-template-columns:repeat(4,var(--w));grid-auto-rows:var(--h);margin:0 -4px;
 --w:min(calc((100cqw + 8px - 24px)/4),10rem);--h:min(100cqh,calc(var(--w)*1.4))}
.card{border:0;border-radius:12px;background:#fff;padding:6px;display:grid;grid-template-rows:1fr 16px;justify-items:center;
 align-items:center;color:inherit;font-family:inherit;user-select:none;box-shadow:0 2px 0 #b9c4bb;touch-action:none;min-width:0;overflow:hidden}
.card.on{outline:3px solid #1f7a5a}.card.gone{background:transparent;box-shadow:inset 0 0 0 2px #c3cdc4}
.v{font-weight:600;line-height:1.1;white-space:nowrap;display:inline-flex;align-items:center}
.f{display:inline-flex;flex-direction:column;align-items:center}.f i{font-style:normal}.f i+i{border-top:3px solid;margin-top:3px;padding:0 .1em}
.e{font-size:12px;line-height:16px;white-space:nowrap;color:#5b6b62}
footer{padding:0 16px 8px;display:grid;gap:12px;justify-items:center}
.ops{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;height:56px;width:100%;max-width:28rem}
.ops button{border:0;border-radius:12px;background:#2f5d4c;color:#fff;font-size:28px;font-weight:600;touch-action:manipulation}
.undo{width:48px;height:48px;border-radius:50%;border:1px solid #9aa79d;background:#fff}
</style>
<section class="frame"><div class="brand"></div><div class="head"><span>←</span><span>メイク24　0:42</span><span>…</span></div>
<main><div id="b"></div></main>
<footer><div class="ops"><button>＋</button><button>−</button><button>×</button><button>÷</button></div><button class="undo">↶</button></footer>
<div class="bottom"></div></section>
<script>
const q=JSON.parse(decodeURIComponent(location.hash.slice(1)));
const b=document.getElementById('b');b.className=q.layout;
for(const c of q.cards){const el=document.createElement('button');el.className='card'+(c?'':' gone')+(c&&c.on?' on':'');
 if(c){const m=/^(−?)(\d+)\/(\d+)$/.exec(c.v);const v=document.createElement('span');v.className='v';
  v.innerHTML=m?`${m[1]}<span class="f"><i>${m[2]}</i><i>${m[3]}</i></span>`:c.v;
  const e=document.createElement('span');e.className='e';e.textContent=c.e||'';el.append(v,e);b.append(el);
  let s=48;v.style.fontSize=s+'px';const W=el.clientWidth-12,H=el.clientHeight-28;
  while(s>4&&(v.offsetWidth>W||v.offsetHeight>H)){s-=.5;v.style.fontSize=s+'px'}
  let t=16;e.style.fontSize=t+'px';while(t>4&&e.offsetWidth>W){t-=.25;e.style.fontSize=t+'px'}
  el.dataset.value=s;el.dataset.expr=c.e?t:'';
 }else b.append(el)}
</script></html>"""

NODE = r"""
const [,, root, html, shots, casesFile] = process.argv;
const { chromium, devices } = require("playwright");
const { screenCheckContextOptions } = require(root + "/scripts/screen-check-devices.cjs");
const cases = JSON.parse(require("fs").readFileSync(casesFile, "utf8"));
(async () => {
  const browser = await chromium.launch();
  const out = { fit: [], glyph: [], touch: [], keys: [] };
  for (const device of ["iphone-16", "iphone-6", "pc"]) {
    const context = await browser.newContext(screenCheckContextOptions(device, devices));
    for (const c of cases) for (const layout of ["row", "grid"]) {
      const page = await context.newPage();
      await page.goto("file://" + html + "#" + encodeURIComponent(JSON.stringify({ layout, cards: c.cards })));
      const m = await page.evaluate(() => {
        const r = (e) => { const x = e.getBoundingClientRect(); return [x.width, x.height, x.right, x.bottom].map((n) => +n.toFixed(1)); };
        const cards = [...document.querySelectorAll(".card")];
        const all = [...cards, ...document.querySelectorAll("footer button")].map(r);
        return { card: r(cards[0]).slice(0, 2), op: r(document.querySelector(".ops button")).slice(0, 2), view: [innerWidth, innerHeight],
          inside: all.every((x) => x[2] <= innerWidth && x[3] <= innerHeight),
          value: cards.filter((e) => e.dataset.value).map((e) => +e.dataset.value), expr: cards.filter((e) => e.dataset.expr).map((e) => +e.dataset.expr) };
      });
      out.fit.push({ device, layout, name: c.name, ...m });
      if (shots) await page.screenshot({ path: `${shots}/${device}_${layout}_${c.id}.png` });
      await page.close();
    }
    await context.close();
  }
  const context = await browser.newContext(screenCheckContextOptions("iphone-16", devices));
  const page = await context.newPage();
  await page.setContent("<body></body>");
  out.glyph = await page.evaluate(() => {
    const rows = [];
    for (const family of ["system-ui", "Inter", "Liberation Sans", "DejaVu Sans"]) for (const weight of [500, 600]) {
      const wide = {};
      for (const ch of ["0", "1", "4", "8", "−", "+", "×", "÷", "("]) {
        const s = document.createElement("span"); s.style.cssText = `font:${weight} 100px '${family}';${family === "system-ui" ? "font-family:system-ui;" : ""}position:absolute;white-space:nowrap`;
        s.textContent = ch.repeat(10); document.body.append(s); wide[ch] = +(s.getBoundingClientRect().width / 1000).toFixed(3); s.remove();
      }
      rows.push({ family, weight, wide });
    }
    return rows;
  });
  // 縦に送れる中に札を置き、札の上から指を上へ 160px 動かす。送れない枠（今のプレイ画面）と比べる。
  for (const scroll of ["送れる", "送れない"]) for (const action of ["auto", "manipulation", "none"]) {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><div id="s" style="position:fixed;inset:0;overflow-y:${scroll === "送れる" ? "auto" : "hidden"}">
      <div style="height:300px"></div><button id="c" style="width:160px;height:160px;touch-action:${action}">8</button><div style="height:${scroll === "送れる" ? 900 : 0}px"></div></div></body>`);
    await page.evaluate(() => { window.n = { move: 0, cancel: 0, up: 0, click: 0 }; const c = document.getElementById("c");
      c.addEventListener("pointerdown", (e) => c.setPointerCapture(e.pointerId));
      for (const k of ["move", "cancel", "up"]) c.addEventListener("pointer" + k, () => window.n[k]++); c.addEventListener("click", () => window.n.click++); });
    await page.waitForTimeout(300);
    const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 80, y }] });
    await touch("touchStart", 380);
    for (let y = 370; y >= 220; y -= 10) { await touch("touchMove", y); await page.waitForTimeout(16); }
    await touch("touchEnd");
    await page.waitForTimeout(500);
    const n = await page.evaluate(() => ({ ...window.n, scrollTop: Math.round(document.getElementById("s").scrollTop) }));
    out.touch.push({ scroll, action, ...n });
  }
  // 記号のキーがそのまま event.key で届くか（米国配列の Chromium）
  await page.setContent("<body></body>");
  await page.evaluate(() => { window.k = []; addEventListener("keydown", (e) => window.k.push(e.key)); });
  for (const key of ["+", "-", "*", "/", "NumpadAdd", "NumpadSubtract", "NumpadMultiply", "NumpadDivide", "Shift+Equal", "Backspace", "Enter"]) {
    await page.evaluate(() => { window.k = []; }); await page.keyboard.press(key); out.keys.push([key, await page.evaluate(() => window.k.join(" "))]);
  }
  await browser.close();
  console.log(JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
"""

# 「けたの多い例」の数は、使う数の範囲で作れる数の上の見積もり（9^4、1÷(97×98)−99 など。問題集に出るとは限らない）。
# 整数の札の式は、かっこがいちばん多い長さの見本で、その数にはならない。
CASES = [
    {"id": "start1", "name": "始め 1けた（8 3 8 3）", "cards": [{"v": "8", "on": True}, {"v": "3"}, {"v": "8"}, {"v": "3"}]},
    {"id": "start2", "name": "始め 2けた（13 11 12 10）", "cards": [{"v": "13"}, {"v": "11"}, {"v": "12"}, {"v": "10"}]},
    {"id": "frac1", "name": "1〜9 の分数（1/3 と 8）", "cards": [None, {"v": "1/3", "e": "3−8÷3", "on": True}, {"v": "8"}, None]},
    {"id": "worst9", "name": "1〜9 のけたの多い例（−721/81・6561）", "cards": [{"v": "−721/81", "e": "8÷(9×9)−9"}, {"v": "6561", "e": "(9×9)×(9×9)"}, None, None]},
    {"id": "worst13", "name": "1〜13 のけたの多い例（−1715/132・28561）", "cards": [{"v": "−1715/132", "e": "1÷(11×12)−13"}, {"v": "28561", "e": "(13−12)÷(11−10)"}, None, None]},
    {"id": "worst99", "name": "1〜99 のけたの多い例（−941093/9506・96059601）", "cards": [{"v": "−941093/9506", "e": "1÷(97×98)−99"}, {"v": "96059601", "e": "(99−98)÷(97−96)"}, None, None]},
]


def cmd_browser(shots: str | None) -> None:
    root = Path(__file__).resolve().parents[5]
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
    node_path = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True, check=True).stdout.strip()
    with tempfile.TemporaryDirectory() as tmp:
        html, js, cases = Path(tmp, "mock.html"), Path(tmp, "run.cjs"), Path(tmp, "cases.json")
        html.write_text(MOCK, encoding="utf-8")
        js.write_text(NODE, encoding="utf-8")
        cases.write_text(json.dumps(CASES), encoding="utf-8")
        done = subprocess.run(
            ["node", str(js), str(root), str(html), shots or "", str(cases)],
            capture_output=True, text=True, env={**os.environ, "NODE_PATH": node_path},
        )
    if done.returncode:
        raise SystemExit(done.stderr)
    out = json.loads(done.stdout)
    print("## 見本を描いた寸法（px）と、字を縮めて収めたときの字の大きさ")
    print("| 端末 | 並べ方 | 札の中身 | 札 | 記号 | 札と全操作が画面の中 | 数の字 | 式の字 |")
    print("|---|---|---|---|---|---|---|---|")
    for r in out["fit"]:
        print(
            f"| {r['device']} {r['view'][0]}×{r['view'][1]} | {'2×2' if r['layout'] == 'grid' else '横1列'} | {r['name']} | {r['card'][0]}×{r['card'][1]} | "
            f"{r['op'][0]}×{r['op'][1]} | {'はい' if r['inside'] else 'いいえ'} | {'・'.join(map(str, r['value']))} | {'・'.join(map(str, r['expr'])) or '—'} |"
        )
    print("\n## 字の幅（em）")
    for g in out["glyph"]:
        print(f"- {g['family']} {g['weight']}: " + "、".join(f"{k} {v}" for k, v in g["wide"].items()))
    print("\n## 札の上から指を上へ 160px 動かしたとき（iPhone 16 相当・Chromium）")
    print("| 枠 | touch-action | pointermove | pointercancel | pointerup | click | 枠が送られた量 |")
    print("|---|---|---|---|---|---|---|")
    for t in out["touch"]:
        print(f"| {t['scroll']} | {t['action']} | {t['move']} | {t['cancel']} | {t['up']} | {t['click']} | {t['scrollTop']} |")
    print("\n## 記号のキーの event.key")
    print("、".join(f"{a} → {b}" for a, b in out["keys"]))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("digits", "layout", "taps", "ops"):
        sub.add_parser(name)
    sub.add_parser("browser").add_argument("--shots")
    args = parser.parse_args()
    if args.command == "browser":
        cmd_browser(args.shots)
    else:
        {"digits": cmd_digits, "layout": cmd_layout, "taps": cmd_taps, "ops": cmd_ops}[args.command]()


if __name__ == "__main__":
    main()
