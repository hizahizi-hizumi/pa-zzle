#!/usr/bin/env python3
"""テントと木（ゲーム ID tents）の問題供給の観点の調査コード。

`/add-puzzle` の調査で、問題集の件数の候補（各レベル 200・300・500・1,000問）を、難易度の観点が決めた案I と
盤面の大きさでそろえられるかを確かめるために書いた。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。
盤面・生成・読み・分類は `tents_difficulty.py`（同じディレクトリ）を import して使い、定義は変えていない。

候補の流れ: レベルごとに、そのレベルの大きさ・木の付け方・木の本数（1本きざみ）を巡回する。候補 k の seed は
SEED_BASE + レベル × 10^9 + k。採るかどうかは候補番号の順に決めるので、分けて流しても結果は変わらない。
似た問題: 回転・反転の8通りのどれかで重ねたとき、木の置き方の違い（片方だけに木があるマスの数）が2以下。
同じ大きさの、すでに採った全レベルの問題と比べる（レベル1から順に採る）。

コマンド（<D> はこのファイルのあるディレクトリ、<R> はリポジトリのルート）
  pool      1つのレベルの候補番号の範囲を流し、当たりを JSONL に書く（1コア）
  same      早く捨てる分類が、全部を分析する分類と同じかを確かめる
  uniq      大きさごとの、答えが1つに決まる割合と1候補の時間
  counts    件数ごとの候補・時間・似た問題・大きさの内訳・特徴
  trees     採った問題の木の本数の散らばり
  near      似た問題の線（木の違いのマス数）ごとに除かれる数と、最も近い問題までの違い
  order     並べ方ごとの、番号の前半と後半の違いと、隣り合う問題の偏り
  encode    盤面の持ち方ごとの大きさ（JSON と gzip）と、元に戻るかの確かめ
  load      読み込み時に答えと難易度の量を求める時間
  days      全部集める日数、同じ問題に当たる割合（計算。人の実測ではない）
  sheet     件数ごとの図鑑の台紙の高さ（計算）
  poolsize  既存ゲームの問題集の件数と大きさ

再現（pool は1コアで L1 1分・L2 2分・L3 9分・L4 13分・L5 約75分。ほかは数分以内。same だけ約6分）
  pool --level 1 --count 900000 --out p1.jsonl ／ --level 2 --count 900000 --out p2.jsonl
  pool --level 3 --start 0 --count 1000000 --out p3-0.jsonl     （start を 1000000 ずつ足して p3-1・p3-2）
  pool --level 4 --start 0 --count 600000 --out p4-0.jsonl      （start を 600000 ずつ足して p4-1・p4-2）
  pool --level 5 --start 0 --count 500000 --out p5-0.jsonl      （start を 500000 ずつ足して p5-11 まで）
  （密度4通りとの比べは、--four を付けて L1・L2 各 900000、L3 3000000、L4 1500000、L5 2000000）
  counts・trees・near・order・encode・load は --inp p*.jsonl を渡す。same --count 60000 ／ uniq --count 4200 ／ days ／ sheet
  poolsize --games <R>/frontend/src/games
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
import os
import statistics
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tents_difficulty as D  # noqa: E402

LEVELS = D.LEVELS
SEED_BASE = 7_000_000_000_000
NEAR = 2
COUNTS = (200, 300, 500, 1000)
# そのレベルの問題の、最も深い段の範囲（tents_difficulty.KIND）
DEEPEST = {v: [t for t, w in D.KIND.items() if w == v] for v in LEVELS}


def trees_of(lv, n):
    """木の本数の範囲（図鑑の観点の頼みで1本きざみ）。両端は難易度の観点の密度 0.15〜0.22。レベル5の22本はほとんど出ないので外す。"""
    return list(range(round(0.15 * n * n), round(0.22 * n * n) + 1 - (lv == 5)))


def condition(lv, k, four=False):
    """候補 k の (大きさ, 密度, 木の付け方)。大きさ → 付け方 → 木の本数の順に巡回し、どの大きさにも同じ数の候補を当てる。

    four は、難易度の観点の作り方（密度4通り。レベル3・5は 0.22 を外す）。比べるためだけに残す。
    """
    lo, hi = D.SIZES["重ねて広げる"][lv]
    if four:
        c = [(n, d, st) for d in D.DENSITIES[:3 if lv in (3, 5) else 4] for st in D.STYLES for n in range(lo, hi + 1)]
        return c[k % len(c)]
    k, i = divmod(k, hi - lo + 1)
    k, j = divmod(k, len(D.STYLES))
    n = lo + i
    t = trees_of(lv, n)
    return n, t[k % len(t)] / (n * n), D.STYLES[j]


def seed_of(lv, k):
    return SEED_BASE + lv * 10 ** 9 + k


def judge(p, lv):
    """そのレベルに入るなら特徴の記録を、入らなければ None を返す。

    軽い条件から見て早く捨てる。残った候補は全部を分析して案I で分類するので、当たりは全部を分析したときと同じ（same で確かめる）。
    """
    band = D.BANDS[lv]
    total = p.cand.bit_count()
    T, N = 0, p.N0
    nt, nn = p.basic(T, N)
    T1, N1 = p.normalize(nt, N | nn)
    entry = 1 - (p.g.full & ~T1 & ~N1).bit_count() / total
    if not band["entry"][0] <= round(entry, 4) <= band["entry"][1]:
        return None
    if D.pairings(p, p.answer) != 1:
        return None
    st = []
    solved, T, N, _, _ = p.solve(range(D.P, min(DEEPEST[lv])), stalls=st)
    if solved or len(st) > band["stalls"][1]:
        return None
    if not p.solve(range(D.P, max(DEEPEST[lv]) + 1), stalls=st, start=(T, N))[0]:
        return None
    if not band["stalls"][0] <= len(st) <= band["stalls"][1]:
        return None
    x = {"status": "solved", "n": p.n, "k": p.trees.bit_count(), **D.analyze(p)}
    return x if D.classify(x) == lv else None


# ---- 流す ---------------------------------------------------------------------


def cmd_pool(a):
    tab = {}
    t0 = time.time()
    found = 0
    with open(a.out, "w") as fh:
        for k in range(a.start, a.start + a.count):
            n, d, style = condition(a.level, k, a.four)
            s = time.perf_counter()
            p = D.candidate(n, d, style, seed_of(a.level, k))
            x = judge(p, a.level) if p else None
            ms = (time.perf_counter() - s) * 1000
            c = tab.setdefault(f"{n}/{round(d * n * n)}/{style}", [0, 0, 0.0])
            c[0] += 1
            c[2] += ms
            if x:
                found += 1
                c[1] += 1
                x.update(lv=a.level, i=k, d=d, style=style, trees=hex(p.trees), tents=hex(p.answer))
                fh.write(json.dumps(x) + "\n")
        fh.write(json.dumps({"scan": a.level, "start": a.start, "count": a.count, "tab": tab}) + "\n")
    print(f"L{a.level} {a.start}〜{a.start + a.count - 1} 当たり {found} {time.time() - t0:.0f}秒")


def read(paths):
    """レベルごとの当たり（候補番号の順）と、流した範囲。範囲に抜けがあれば止める。"""
    hits = {v: [] for v in LEVELS}
    scans = {v: [] for v in LEVELS}
    for f in paths:
        for line in open(f):
            x = json.loads(line)
            if "scan" in x:
                scans[x["scan"]].append(x)
            else:
                hits[x["lv"]].append(x)
    for v in LEVELS:
        hits[v].sort(key=lambda x: x["i"])
        at = 0
        for s in sorted(scans[v], key=lambda s: s["start"]):
            assert s["start"] == at, (v, at, s["start"])
            at += s["count"]
    return hits, scans


def syms(x):
    if "sy" not in x:
        x["sy"] = D.symmetries(x["n"], int(x["trees"], 16))
    return x["sy"]


def gap(x, y):
    """木の置き方の違い（回転・反転の8通りの最小）。"""
    t = int(y["trees"], 16)
    return min((q ^ t).bit_count() for q in syms(x))


def pick(hits, per, near=NEAR, levels=LEVELS):
    """レベル1から順に、候補番号の順で採る。(採った問題, 除いた問題, 見た候補の数) を返す。"""
    taken = {}
    out, dropped, seen = {}, {v: [] for v in LEVELS}, {}
    for v in levels:
        out[v] = []
        seen[v] = None
        for x in hits[v]:
            if len(out[v]) >= per:
                break
            box = taken.setdefault(x["n"], [])
            bad = next((y for y in box if gap(x, y) <= near), None)
            if bad is not None:
                dropped[v].append((x, bad))
                continue
            box.append(x)
            out[v].append(x)
            seen[v] = x["i"] + 1
    return out, dropped, seen


def ms_per_candidate(scans):
    c = sum(t[0] for s in scans for t in s["tab"].values())
    return sum(t[2] for s in scans for t in s["tab"].values()) / c


# ---- 確かめ -------------------------------------------------------------------


def cmd_same(a):
    for lv in LEVELS:
        both = diff = 0
        for k in range(a.count):
            n, d, style = condition(lv, k)
            p = D.candidate(n, d, style, seed_of(lv, 500_000_000 + k))
            if p is None:
                continue
            f = D.analyze(p)
            full = f["solved"] and D.classify({"status": "solved", "n": n, "k": p.trees.bit_count(), **f}) == lv
            fast = judge(p, lv) is not None
            both += full
            diff += full != fast
        print(f"L{lv} 候補 {a.count} 当たり {both} 食い違い {diff}", flush=True)


def cmd_uniq(a):
    print("| 大きさ | 候補 | 置けた | 答えが1つ | 早く捨てない分析の1候補 平均 / p95 |\n|---|---|---|---|---|")
    for n in range(6, 11):
        conds = [(t, st) for t in trees_of(0, n) for st in D.STYLES]
        ts, ok, uq = [], 0, 0
        byd = {}
        for k in range(a.count):
            t, st = conds[k % len(conds)]
            s = time.perf_counter()
            p = D.candidate(n, t / (n * n), st, SEED_BASE + 9 * 10 ** 9 + n * 10 ** 7 + k)
            u = False
            if p:
                ok += 1
                u = D.analyze(p)["solved"]
            ts.append((time.perf_counter() - s) * 1000)
            uq += u
            c = byd.setdefault(t, [0, 0])
            c[0] += 1
            c[1] += u
        ts.sort()
        print(f"| {n}×{n} | {a.count} | {ok / a.count:.2f} | {uq / a.count:.2f} | {statistics.mean(ts):.2f} / {ts[int(.95 * len(ts))]:.1f} ms |"
              + " 木の本数ごと " + " ".join(f"{t}本:{c[1] / c[0]:.2f}" for t, c in byd.items()), flush=True)


# ---- 集計 ---------------------------------------------------------------------


def wilson(h, n, z=1.96):
    p = h / n
    c = (p + z * z / (2 * n)) / (1 + z * z / n)
    w = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return c - w, c + w


def cmd_counts(a):
    hits, scans = read(a.inp)
    for v in LEVELS:
        n = sum(s["count"] for s in scans[v])
        if not n:
            continue
        lo, hi = wilson(len(hits[v]), n)
        print(f"L{v} 流した {n} 当たり {len(hits[v])} 候補/当たり {n / max(1, len(hits[v])):.0f}（95%区間 {1 / hi:.0f}〜{1 / lo:.0f}）"
              f" 1候補 {ms_per_candidate(scans[v]):.3f} ms")
        tab = {}
        for s in scans[v]:
            for key, t in s["tab"].items():
                size, d, st = key.split("/")
                for g in (f"{size}×{size}", f"{size}×{size}の木{d}本", st):
                    c = tab.setdefault(g, [0, 0, 0.0])
                    for j in range(3):
                        c[j] += t[j]
        print("   ", "  ".join(f"{g}: {c[1]}/{c[0]}（{c[2] / max(1, c[1]) / 1000:.2f}秒/問）" for g, c in tab.items()))
    print("\n| 件数 | L | そろった | 見た候補 | 候補/問 | 似ていて除いた（ほかのレベルと） | CPU 秒 | 大きさの内訳 |\n|---|---|---|---|---|---|---|---|")
    for per in COUNTS:
        got, drop, seen = pick(hits, per)
        total = 0.0
        for v in LEVELS:
            if not got[v]:
                continue
            sec = seen[v] * ms_per_candidate(scans[v]) / 1000
            total += sec
            sz = {}
            for x in got[v]:
                sz[x["n"]] = sz.get(x["n"], 0) + 1
            print(f"| {per} | {v} | {len(got[v])} | {seen[v]} | {seen[v] / len(got[v]):.0f} | {len(drop[v])}（{sum(y['lv'] != v for _, y in drop[v])}） | {sec:.0f} | "
                  + "・".join(f"{n}×{n} {c}" for n, c in sorted(sz.items())) + " |")
        print(f"| {per} | 計 | {sum(map(len, got.values()))} | | | | {total:.0f} | |")
    got, _, _ = pick(hits, a.per)
    print(f"\n採った各{a.per}問の特徴（10/50/90）\n| L | 木 | 手詰まり | 組 | 数字と組 | 1回に合わせるテント | 入口 | 2手先が出る | 組なしで解ける・組が2通り以上 |\n|---|---|---|---|---|---|---|---|---|")
    for v in LEVELS:
        F = [D.features(x) for x in got[v]]
        if F:
            g = lambda k: [f[k] for f in F]
            print(f"| {v} | {D.show(g('k'))} | {D.show(g('stalls'))} | {D.show(g('pair'))} | {D.show(g('heavy'))} | {D.show(g('items'))} | {D.show(g('entry'))} | {sum(t == D.C1 for t in g('top')) / len(F):.2f} | {sum(g('free')) + sum(not o for o in g('one'))} |")


def cmd_trees(a):
    """採った問題の、木の本数の散らばり。"""
    hits, _ = read(a.inp)
    got, _, _ = pick(hits, a.per)
    for v in LEVELS:
        c = {}
        for x in got[v]:
            c[x["k"]] = c.get(x["k"], 0) + 1
        if c:
            print(f"L{v} {len(got[v])}問 種類 {len(c)} 最も多い値 {max(c.values()) / len(got[v]):.0%} | " + " ".join(f"{k}本:{m}" for k, m in sorted(c.items())))


def cmd_near(a):
    hits, _ = read(a.inp)
    print("| 線（違い） | 件数 | 除いた L1〜L5 | そろった L1〜L5 |\n|---|---|---|---|")
    for per in (300, 500, 1000):
        for near in (-1, 0, 2, 4, 6):
            got, drop, _ = pick(hits, per, near)
            print(f"| {'除かない' if near < 0 else f'{near}以下'} | {per} | " + " / ".join(str(len(drop[v])) for v in LEVELS) + " | "
                  + " / ".join(str(len(got[v])) for v in LEVELS) + " |", flush=True)
    for per in (300, 500, 1000):
        got, _, _ = pick(hits, per, -1)
        print(f"\n除かずに各{per}問を採ったとき、同じ大きさの最も近い問題までの違い（最小 / 10 / 50 パーセンタイル）と、違い2以下の組・4以下の組")
        for v in LEVELS:
            best, p2, p4 = {}, 0, 0
            X = got[v]
            for i, x in enumerate(X):
                for j in range(i):
                    if X[j]["n"] == x["n"]:
                        g = gap(x, X[j])
                        p2 += g <= 2
                        p4 += g <= 4
                        best[i] = min(best.get(i, 99), g)
                        best[j] = min(best.get(j, 99), g)
            b = list(best.values())
            if b:
                print(f"L{v} {min(b)} / {D.pct(b, .1)} / {D.pct(b, .5)}  組 {p2} / {p4}  大きさごとの中央値 "
                      + " ".join(f"{n}×{n}:{D.pct([g for i, g in best.items() if X[i]['n'] == n], .5)}" for n in sorted({x['n'] for x in X})), flush=True)
    got, _, _ = pick(hits, a.per)
    print(f"\n採った各{a.per}問で、答えのテントの置き方の違いが2以下の組と、答えが同じ組")
    for v in LEVELS:
        same = close = 0
        T = [(x["n"], int(x["tents"], 16), D.symmetries(x["n"], int(x["tents"], 16))) for x in got[v]]
        for i, x in enumerate(T):
            for y in T[:i]:
                if x[0] == y[0]:
                    g = min((q ^ x[1]).bit_count() for q in y[2])
                    same += g == 0
                    close += 0 < g <= 2
        print(f"L{v} 同じ {same} 違い2以下 {close}")


def cmd_order(a):
    hits, _ = read(a.inp)
    got, _, _ = pick(hits, a.per)
    keys = {
        "候補番号の順": lambda x: x["i"],
        "大きさの順": lambda x: (x["n"], x["i"]),
        "手詰まりの少ない順": lambda x: (len(x["stalls"]), x["i"]),
        "木の少ない順": lambda x: (x["k"], x["i"]),
    }
    print("| 並べ方 | L | 前半 / 後半の平均: 大きさ | 木 | 手詰まり | 入口 | 番号と手詰まりの順位相関 | 隣と同じ大きさの割合 |\n|---|---|---|---|---|---|---|---|")
    for name, key in keys.items():
        for v in LEVELS:
            X = sorted(got[v], key=key)
            if len(X) < 4:
                continue
            h = len(X) // 2
            col = lambda f: f"{statistics.mean(map(f, X[:h])):.2f} / {statistics.mean(map(f, X[h:])):.2f}"
            run = sum(p["n"] == q["n"] for p, q in zip(X, X[1:])) / (len(X) - 1)
            print(f"| {name} | {v} | {col(lambda x: x['n'])} | {col(lambda x: x['k'])} | {col(lambda x: len(x['stalls']))} | {col(lambda x: x['entry'])} | "
                  f"{D.rank_corr(list(range(len(X))), [len(x['stalls']) for x in X]):.2f} | {run:.2f} |")


# ---- 持ち方 -------------------------------------------------------------------

B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
SKIP = 15  # 間隔がこれ以上なら、木を置かずに 15 マス進む字（"."）を先に書く


def owners(x):
    """木ごとのテントの向き（上0・右1・下2・左3）。組は1通りなので1つに決まる。"""
    p = D.puzzle_of(x)
    left_trees, left_tents, pair = set(p.tree_list), set(D.bits(p.answer)), {}
    while left_tents:
        moved = False
        for i in list(left_tents):
            c = [t for t in D.bits(p.g.orth[i] & p.trees) if t in left_trees]
            if len(c) == 1:
                pair[c[0]] = i
                left_tents.discard(i)
                left_trees.discard(c[0])
                moved = True
        for t in list(left_trees):
            c = [i for i in D.bits(p.g.orth[t] & p.answer) if i in left_tents]
            if len(c) == 1:
                pair[t] = c[0]
                left_tents.discard(c[0])
                left_trees.discard(t)
                moved = True
        assert moved
    n = p.n
    way = {-n: 0, 1: 1, n: 2, -1: 3}
    return {t: way[i - t] for t, i in pair.items()}


def enc_trees(x):
    """木1本を1字で書く: 前の木からの間隔（0〜14）× テントの向き4通り。"""
    out, prev = "", -1
    for t, w in sorted(owners(x).items()):
        g = t - prev - 1
        while g >= SKIP:
            out += "."
            g -= SKIP
        out += B64[g * 4 + w]
        prev = t
    return out


def dec_trees(n, s):
    trees = tents = 0
    at = -1
    for c in s:
        if c == ".":
            at += SKIP
            continue
        g, w = divmod(B64.index(c), 4)
        at += g + 1
        trees |= 1 << at
        tents |= 1 << at + (-n, 1, n, -1)[w]
    return trees, tents


def b64bits(v, nbits):
    return "".join(B64[v >> 6 * j & 63] for j in range((nbits + 5) // 6))


def rows(x, answer=True, sep="/"):
    n, T, A = x["n"], int(x["trees"], 16), int(x["tents"], 16) if answer else 0
    return sep.join("".join("T" if T >> r * n + c & 1 else "A" if A >> r * n + c & 1 else "." for c in range(n)) for r in range(n))


def amounts(x):
    """難易度の量の候補（難易度の資料 §11）: 基本の読みの回数、手詰まり、組の手詰まり、数字と組を合わせる手詰まり。"""
    f = D.features(x)
    return [f["rounds"], f["stalls"], f["pair"], f["heavy"]]


def cmd_encode(a):
    hits, _ = read(a.inp)
    nums = lambda x: "".join(str(v) for v in D.puzzle_of(x).nums)
    forms = {
        "行を / でつないだ文字（木 T・答え A）": lambda x: rows(x),
        "行を / でつないだ文字（木だけ）＋数字": lambda x: [rows(x, False), nums(x)],
        "木のビット＋数字（答えは読み込み時に解く）": lambda x: [x["n"], b64bits(int(x["trees"], 16), x["n"] ** 2), nums(x)],
        "木のビット＋答えのビット": lambda x: [x["n"], b64bits(int(x["trees"], 16), x["n"] ** 2), b64bits(int(x["tents"], 16), x["n"] ** 2)],
        "木1本1字（間隔×テントの向き）": lambda x: [x["n"], enc_trees(x)],
        "候補番号だけ（読み込み時に生成し直す）": lambda x: x["i"],
    }
    for v in LEVELS:
        for x in hits[v]:
            assert dec_trees(x["n"], enc_trees(x)) == (int(x["trees"], 16), int(x["tents"], 16))
    print("木1本1字: 当たり", sum(map(len, hits.values())), "問すべてで元に戻る")
    size = lambda d: (lambda b: (len(b), len(gzip.compress(b, 9))))(json.dumps(d, separators=(",", ":"), ensure_ascii=False).encode())
    print("| 持ち方 | 足すもの | " + " | ".join(f"各{p}問 JSON / gzip KB" for p in COUNTS) + " |\n|---|---|" + "---|" * len(COUNTS))
    got = {p: pick(hits, p)[0] for p in COUNTS}
    flat = lambda v: v if isinstance(v, list) else [v]
    for name, fn in forms.items():
        for extra, add in (("無し", lambda x: []), ("候補番号", lambda x: [x["i"]]), ("候補番号と難易度の量4つ", lambda x: [x["i"], *amounts(x)])):
            if name.startswith("候補番号"):
                if extra == "候補番号":
                    continue
                if extra != "無し":
                    add = amounts
            cells = []
            for p in COUNTS:
                doc = {"generatorVersion": "1", "levels": {str(v): [(lambda e: e[0] if len(e) == 1 else e)(flat(fn(x)) + add(x)) for x in got[p][v]] for v in LEVELS}}
                j, g = size(doc)
                cells.append(f"{j / 1000:.0f} / {g / 1000:.0f}" + ("" if all(len(got[p][v]) == p for v in LEVELS) else "（不足）"))
            print(f"| {name} | {extra} | " + " | ".join(cells) + " |")


def cmd_load(a):
    hits, _ = read(a.inp)
    got, _, _ = pick(hits, a.per)
    print("| L | 答えを求める 平均 / 最大 ms | 難易度の量を求める 平均 / 最大 ms | 生成し直す 平均 / 最大 ms | レベル全問の合計（答え / 量 / 生成）秒 |\n|---|---|---|---|---|")
    for v in LEVELS:
        t1, t2, t3 = [], [], []
        for x in got[v]:
            q = D.puzzle_of(x)
            p = D.Puzzle(q.n, q.trees, q.nums)
            s = time.perf_counter()
            ok, T, _, _, _ = p.solve(range(D.P, D.C1 + 1))
            t1.append((time.perf_counter() - s) * 1000)
            assert ok and T == q.answer
            s = time.perf_counter()
            D.analyze(q)
            t2.append((time.perf_counter() - s) * 1000)
            s = time.perf_counter()
            r = D.candidate(*condition(v, x["i"]), seed_of(v, x["i"]))
            t3.append((time.perf_counter() - s) * 1000)
            assert r.trees == q.trees and r.answer == q.answer
        m = lambda t: f"{statistics.mean(t):.2f} / {max(t):.1f}"
        print(f"| {v} | {m(t1)} | {m(t2)} | {m(t3)} | {sum(t1) / 1000:.2f} / {sum(t2) / 1000:.2f} / {sum(t3) / 1000:.2f} |")


# ---- 日数 ---------------------------------------------------------------------


def cmd_days(a):
    print("計算だけ。1日の問題数は仮に置いた値で、人の実測ではない\n")
    print("| 各レベルの件数 | 1レベルを集める日数 1日1問 / 3問 / 5問 | 全5レベル 同じ | 1問で埋まる割合 | 全状態から無作為に全問集める平均の回数 |\n|---|---|---|---|---|")
    for n in COUNTS:
        d = lambda t: " / ".join(f"{math.ceil(t / q):,}" for q in (1, 3, 5))
        print(f"| {n} | {d(n)} | {d(5 * n)} | {100 / n:.2f}% | {n * sum(1 / i for i in range(1, n + 1)):,.0f} |")
    print("\n全状態から無作為に k 回遊んだ後、次の1問が初めての問題である割合（直前の1問を除く分は無視）\n| 件数 | " + " | ".join(f"{k}回" for k in (30, 100, 200, 300, 500)) + " | 90% を保つ回数 |\n|---|---|---|---|---|---|---|")
    for n in COUNTS:
        print(f"| {n} | " + " | ".join(f"{(1 - 1 / n) ** k:.2f}" for k in (30, 100, 200, 300, 500)) + f" | {math.floor(math.log(.9) / math.log(1 - 1 / n))} |")


def cmd_sheet(a):
    """図鑑の台紙の高さ。マスの大きさと余白は frontend/src/features/zukan/ui/zukan-sheet-layout.ts の値を写した。"""
    print("| 端末 | 件数 | 列 × 行 | 台紙の高さ px | 見える高さの何倍か |\n|---|---|---|---|---|")
    for name, w, h in (("iPhone 16 相当", 393, 659), ("iPhone 6 相当", 375, 667), ("PC", 1280, 800)):
        for n in COUNTS:
            wide = w >= 1024
            width = 656 if wide else w - 2 * (8 + round(min(8, max(5, w * 0.015))) + 8)
            px = (40 if n <= 250 else 32 if n <= 500 else 26) if wide else (30 if n <= 250 else 24)
            col = width // px
            row = math.ceil(n / col)
            print(f"| {name} | {n} | {col} × {row} | {row * width / col:.0f} | {row * width / col / (h - 180):.1f} |")


def cmd_poolsize(a):
    for g in sorted(os.listdir(a.games)):
        f = os.path.join(a.games, g, "problem", "problem-pool.json")
        if os.path.exists(f):
            b = open(f, "rb").read()
            lv = json.loads(b)["levels"]
            print(f"{g}: {'/'.join(str(len(lv[k])) for k in sorted(lv))} JSON {len(b) / 1000:.0f} KB gzip {len(gzip.compress(b, 9)) / 1000:.0f} KB")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("pool")
    s.add_argument("--level", type=int, required=True)
    s.add_argument("--start", type=int, default=0)
    s.add_argument("--count", type=int, required=True)
    s.add_argument("--four", action="store_true", help="木の本数を密度4通りにする（比べる用）")
    s.add_argument("--out", required=True)
    s = sp.add_parser("same")
    s.add_argument("--count", type=int, default=12000)
    s = sp.add_parser("uniq")
    s.add_argument("--count", type=int, default=6000)
    for name, per in (("counts", 500), ("trees", 500), ("near", 500), ("order", 500), ("encode", 500), ("load", 200)):
        s = sp.add_parser(name)
        s.add_argument("--inp", nargs="+", required=True)
        s.add_argument("--per", type=int, default=per)
    sp.add_parser("days")
    sp.add_parser("sheet")
    s = sp.add_parser("poolsize")
    s.add_argument("--games", required=True)
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
