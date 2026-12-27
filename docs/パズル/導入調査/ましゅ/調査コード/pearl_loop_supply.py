#!/usr/bin/env python3
"""ましゅ（アプリの表示名は真珠つなぎ、ゲーム ID pearl-loop）の問題供給の観点の調査コード。

標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
生成・特徴・分類は `pearl_loop_difficulty.py`（同じディレクトリ）の案I を import して使い、定義は変えていない。

足したもの:
  shape(rows, sol)   輪の位置と、丸の散らばりの特徴
  Picker             採るときの規則（候補番号の順に見て、採るか、外す理由を返す）
  edge_known()       「輪はどの端からも1列以内まで来る」を知っている人の読み（近道を測るときだけ足す）

再現（<F> はこのファイル、<D> は pearl_loop_difficulty.py。jsonl は一時の場所に置く。PyPy でも同じ結果になる）:
  python3 <D> pool --out a13.jsonl --n 650 --deadline 3000 --sizes "1:6x6,6x8;2:6x8,7x8;3:7x8,8x8"
  python3 <D> pool --out a4.jsonl --n 520 --tries 1000000 --deadline 90000 --sizes "4:8x8,8x9"
  python3 <D> pool --out a5.jsonl --n 500 --tries 1000000 --deadline 90000 --sizes "5:8x9,8x10"
  python3 <F> stats --inp a13.jsonl,a4.jsonl,a5.jsonl      # 広さごとの収率と時間（続きのファイルは番号の順に並べる）
  python3 <F> looks --inp ...                              # 輪の位置・丸の散らばりの分布と、規則の候補ごとに外れる数
  python3 <F> near --inp ... [--picked]                    # 近い問題（輪・丸）。--picked は規則をかけて採った後
  python3 <F> rules --inp ... --n 500                      # 規則をかけて採る。収率・分布・並び・大きさ
  python3 <F> flow --inp ...                               # 解く流れが同じ問題の多さ
  python3 <F> shortcut --inp ...                           # 採るときの決まりを知っている人の近道
  python3 <F> unique --inp ...                             # 答えの数を読みを使わずに数える時間、作り直しと測り直しの時間
  python3 <F> days                                         # 集める日数と、新しい問題に当たる割合（計算だけ）
  python3 <F> cost --speed 0.74,2.7,5.3                    # 生成の時間と見る候補の数の見積もり（計算だけ。収率は --per・--sec で替える）
  python3 <F> show --inp ... --level 5 --key blank --n 4   # 極端な盤を並べて見る
  python3 <F> cases --inp ...                              # 期待値に使う盤（PAIRS・BOARDS）を束から選ぶ
  python3 <F> expected --out <F のディレクトリ>/pearl_loop_supply.expected.json
"""
from __future__ import annotations

import argparse
import gzip
import json
import multiprocessing
import os
import random
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pearl_loop_difficulty as M  # noqa: E402

LEVELS = (1, 2, 3, 4, 5)


def q(x, ps=(.1, .5, .9), nd=2):
    x = sorted(x)
    return "/".join(f"{round(x[min(len(x) - 1, int(p * len(x)))], nd):g}" for p in ps) if x else "-"


def read(paths):
    """{レベル: 候補の一覧（番号の順）}。書きかけの行は読まない。番号の抜けは、後ろをつめて使い、件数だけ数える"""
    R = {k: {} for k in LEVELS}
    for path in paths.split(","):
        if not os.path.exists(path):
            continue
        for s in open(path):
            if s.endswith("\n"):
                d = json.loads(s)
                d["file"] = os.path.basename(path)
                R[d["want"]][d["i"]] = d
    return {k: [v[i] for i in sorted(v)] for k, v in R.items()}


def hits(R):
    return {k: [d for d in v if d["why"] == "ok"] for k, v in R.items()}


def size_of(d):
    return f"{d['W']}x{d['H']}"


def cmd_stats(a):
    R = read(a.inp)
    print("L 広さ | 候補 | 採れた | 候補/問 | 落ちた理由")
    for k, v in R.items():
        for sz in sorted({size_of(d) for d in v}):
            w = [d for d in v if size_of(d) == sz]
            why = {}
            for d in w:
                why[d["why"]] = why.get(d["why"], 0) + 1
            n = why.pop("ok", 0)
            print(f"L{k} {sz} | {len(w)} | {n} | {len(w) / max(1, n):.1f} | " + " ".join(f"{x} {c / len(w):.2f}" for x, c in sorted(why.items())))
    print("ファイルごとの CPU 秒（t は測った処理系の CPU 秒）: ファイル L 広さ | 候補 | 1候補の平均 ms | CPU 秒/問 | 採れた候補の平均 ms")
    for k, v in R.items():
        for f in sorted({d["file"] for d in v}):
            for sz in sorted({size_of(d) for d in v}):
                w = [d for d in v if d["file"] == f and size_of(d) == sz]
                g = [d["t"] for d in w if d["why"] == "ok"]
                if w:
                    T = sum(d["t"] for d in w)
                    print(f"{f} L{k} {sz} | {len(w)} | {1000 * T / len(w):.0f} | {T / max(1, len(g)):.1f} | {1000 * sum(g) / max(1, len(g)):.0f}")


# --- 輪の位置と丸の散らばり ----------------------------------------------------


def faces_of(sol, g):
    """輪の内側の面（4つのマスの中心で囲まれた四角）のビット"""
    out = 0
    for r in range(g.H - 1):
        v = 0
        for c in range(g.W - 1):
            v ^= sol >> (g.N + r * g.W + c) & 1
            out |= v << (r * (g.W - 1) + c)
    return out


def rectangle(free, W, H):
    """free のマスだけでできた長方形の最大の面積"""
    best, h = 0, [0] * W
    for r in range(H):
        h = [h[c] + 1 if free[r * W + c] else 0 for c in range(W)]
        for c in range(W):
            low = h[c]
            for e in range(c, W):
                low = min(low, h[e])
                if not low:
                    break
                best = max(best, low * (e - c + 1))
    return best


def group(cells, W, H):
    """縦・横・斜めにつながった丸の、いちばん大きい固まり"""
    left, best = set(cells), 0
    while left:
        st, n = [left.pop()], 0
        while st:
            r, c = divmod(st.pop(), W)
            n += 1
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    j = (r + a) * W + c + b
                    if 0 <= r + a < H and 0 <= c + b < W and j in left:
                        left.discard(j)
                        st.append(j)
        best = max(best, n)
    return best


def empties(cells, W, H):
    """上・下・左・右の端から、cells が1つも無い段・列が何本続くか"""
    rs, cs = [i // W for i in cells], [i % W for i in cells]
    return min(rs), H - 1 - max(rs), min(cs), W - 1 - max(cs)


def shape(rows, sol):
    W, H = len(rows[0]), len(rows)
    g, N = M.Geo(W, H), W * H
    text = "".join(rows)
    pearls = [i for i in range(N) if text[i] != "."]
    on = [i for i in range(N) if sol & g.inc[i]]
    t, b, l, r = empties(on, W, H)
    half = lambda f: sum(map(f, pearls)) / len(pearls)
    halves = [half(lambda i: i // W < H // 2), half(lambda i: i // W >= H - H // 2), half(lambda i: i % W < W // 2), half(lambda i: i % W >= W - W // 2)]
    return {
        "box": (W - l - r) * (H - t - b),                       # 輪を囲む長方形のマスの数
        "margins": t + b + l + r,                               # 輪が通らない端の段・列の数（生成の決まりで、どの端も1まで）
        "unused": 1 - len(on) / N,                              # 輪が通らないマスの割合
        "hole": rectangle([i not in on for i in range(N)], W, H) / N,  # 輪が通らない長方形の最大の面積 ÷ マスの数
        "edge": max(empties(pearls, W, H)),                     # 丸の無い段・列が、端から続く本数の最大
        "blank": rectangle([ch == "." for ch in text], W, H) / N,  # 丸の無い長方形の最大の面積 ÷ マスの数
        "cluster": group(pearls, W, H) / len(pearls),           # つながった丸（斜めも隣とみなす）の最大の固まり ÷ 丸の数
        "half": max(halves),                                    # 盤の半分に入る丸の割合の最大（真ん中の段・列は数えない）
        "inside": bin(faces_of(sol, g)).count("1") / ((W - 1) * (H - 1)),  # 輪が囲む面の割合
    }


CHECKS = {
    "輪の周りが4つの端とも空く": lambda f: f["margins"] >= 4,
    "輪の周りが3つ以上の端で空く": lambda f: f["margins"] >= 3,
    "輪が通らない長方形が2割以上": lambda f: f["hole"] >= .2,
    "丸の無い端が2本以上": lambda f: f["edge"] >= 2,
    "丸の無い端が3本以上": lambda f: f["edge"] >= 3,
    "丸の無い長方形が3割以上": lambda f: f["blank"] >= .3,
    "丸の無い長方形が3割5分以上": lambda f: f["blank"] >= .35,
    "丸の無い長方形が4割以上": lambda f: f["blank"] >= .4,
    "盤の半分に丸の8割以上": lambda f: f["half"] >= .8,
    "盤の半分に丸の8割5分以上": lambda f: f["half"] >= .85,
    "丸の9割以上が1つの固まり": lambda f: f["cluster"] >= .9,
}


def cmd_looks(a):
    P = hits(read(a.inp))
    F = {k: [shape(d["rows"], int(d["sol"], 16)) for d in v[: a.n]] for k, v in P.items()}
    print("問題数", {k: len(v) for k, v in F.items()})
    for key in F[1][0]:
        print(f"{key:8s}", " | ".join(f"L{k} {q([f[key] for f in v], (0, .1, .5, .9, 1))}" for k, v in F.items()))
    print("規則の候補ごとに外れる割合（L1〜L5）")
    for name, t in CHECKS.items():
        print(f"  {name}", " ".join(f"{sum(map(t, v)) / max(1, len(v)):.3f}" for v in F.values()))


# --- 近い問題と採るときの規則 ---------------------------------------------------


def turns_of(W, H):
    """マスの並べ替え。縦長の盤は反転と180度回転の4通り、正方形は90度回転も合わせた8通り"""
    out = []
    for swap in ((0, 1) if W == H else (0,)):
        for v in (0, 1):
            for h in (0, 1):
                p = []
                for r in range(H):
                    for c in range(W):
                        r2, c2 = (H - 1 - r if v else r), (W - 1 - c if h else c)
                        p.append(c2 * W + r2 if swap else r2 * W + c2)
                out.append(p)
    return out


PERMS: dict = {}


def masks(d):
    """向きごとの (輪の内側の面, 白い丸, 黒い丸) のビット"""
    W, H = d["W"], d["H"]
    g, text = M.Geo(W, H), "".join(d["rows"])
    if (W, H) not in PERMS:
        PERMS[W, H] = turns_of(W, H), turns_of(W - 1, H - 1)
    I = faces_of(int(d["sol"], 16), g)
    return [(sum((I >> k & 1) << i for i, k in enumerate(pf)), sum((text[k] == "W") << i for i, k in enumerate(pc)),
             sum((text[k] == "B") << i for i, k in enumerate(pc))) for pc, pf in zip(*PERMS[W, H])]


def ones(x):
    return bin(x).count("1")


def loop_gap(m, old, faces):
    """輪の内側の面の違い ÷ 面の数。向きをそろえて最も近いもの"""
    return min(ones(m[0][0] ^ x[0]) for x in old) / faces


def pearl_same(m, old):
    """同じ場所に同じ色の丸がある割合（丸の少ないほうを分母にする）。向きをそろえて最も近いもの"""
    n = min(ones(m[0][1] | m[0][2]), ones(old[0][1] | old[0][2]))
    return max(ones(m[0][1] & x[1]) + ones(m[0][2] & x[2]) for x in old) / n


# 採るときの規則。採用は近い輪だけ
LOOP_GAP = .1    # 同じ広さの採った問題と、輪の内側の面の違いがこの割合以下なら外す
EDGE = 1         # 比べた案: 丸の無い段・列が、端から続いてよい本数
BLANK = .35      # 比べた案: 丸の無い長方形の面積 ÷ マスの数が、この値以上なら外す


class Picker:
    """候補番号の順に見て、採るなら None、外すなら理由を返す。採った問題は全レベルを通して覚える"""

    def __init__(self, gap=LOOP_GAP, edge=99, blank=9):
        self.edge, self.blank, self.gap, self.kept = edge, blank, gap, {}

    def __call__(self, d):
        if "shape" not in d:
            d["shape"], d["masks"] = shape(d["rows"], int(d["sol"], 16)), masks(d)
        if d["shape"]["edge"] > self.edge:
            return "edge"
        if d["shape"]["blank"] >= self.blank:
            return "blank"
        old = self.kept.setdefault((d["W"], d["H"]), [])
        faces = (d["W"] - 1) * (d["H"] - 1)
        if any(loop_gap(d["masks"], m, faces) <= self.gap for m in old):
            return "similar"
        old.append(d["masks"])
        return None


def pick_all(R, n, **kw):
    """規則をかけて各レベル n 問まで採る。(採った問題, 理由の数, 見た候補の数)"""
    p, out, why, seen = Picker(**kw), {}, {}, {}
    for k in LEVELS:
        out[k], why[k], seen[k] = [], {}, 0
        for d in R[k]:
            if len(out[k]) >= n:
                break
            seen[k] += 1
            if d["why"] != "ok":
                continue
            r = p(d) or "ok"
            why[k][r] = why[k].get(r, 0) + 1
            if r == "ok":
                out[k].append(d)
    return out, why, seen


def cmd_near(a):
    R = read(a.inp)
    P = pick_all(R, a.n)[0] if a.picked else {k: v[: a.n] for k, v in hits(R).items()}
    S = {}
    for k, v in P.items():
        for d in v:
            S.setdefault((d["W"], d["H"]), []).append((k, d, masks(d)))
    for (W, H), v in sorted(S.items()):
        faces, D, same = (W - 1) * (H - 1), [], []
        near = [[1, 0] for _ in v]
        exact, close = 0, []
        for i in range(len(v)):
            for j in range(i):
                x, y = loop_gap(v[i][2], v[j][2], faces), pearl_same(v[i][2], v[j][2])
                exact += any(v[i][2][0][1:] == m[1:] for m in v[j][2])
                D.append(x)
                same.append(y)
                if x <= .1:
                    close.append((v[i][0], v[j][0]))
                for t in (i, j):
                    near[t] = [min(near[t][0], x), max(near[t][1], y)]
        print(f"{W}x{H} {len(v)}問 丸が全部同じ {exact}組・輪が同じ {sum(x == 0 for x in D)}組 | 任意の2問の輪の違い 最小/1%/50% {q(D, (0, .01, .5))}、"
              f"丸の一致 50/99%/最大 {q(same, (.5, .99, 1))} | 最も近い問題まで 輪 {q([x for x, _ in near])}・丸 {q([y for _, y in near])} | "
              f"輪の違い 5%以下 {sum(x <= .05 for x in D)}組・10%以下 {sum(x <= .1 for x in D)}組（レベルをまたぐ {sum(x != y for x, y in close)}組）・"
              f"15%以下 {sum(x <= .15 for x in D)}組、丸の一致が半分以上 {sum(y >= .5 for y in same)}組・7割以上 {sum(y >= .7 for y in same)}組")


FEATS = {"マス": lambda f: f["W"] * f["H"], "輪の長さ": lambda f: f["length"], "丸": lambda f: f["pearls"], "黒": lambda f: f["black"],
         "入口": lambda f: f["first"], "手詰まり": lambda f: len(f["log"]), "先読み": lambda f: sum(t == "G" for t, _ in f["log"]),
         "深さ": lambda f: f["d"], "段": lambda f: f["T"], "当てて終わる": lambda f: f["luck"], "基本の回数": lambda f: f["rounds"]}


def record(d):
    """問題集の1問: 候補番号・横の数・丸の並び・図鑑と採点が読みそうな小さな整数4つ"""
    f = d["f"]
    return [d["i"], d["W"], "".join(d["rows"]), f["length"], f["rounds"], len(f["log"]), sum(t == "G" for t, _ in f["log"])]


def tight(text):
    """空きマスの続きを英小文字1字（a=1つ）に縮めた並び"""
    out, n = "", 0
    for ch in text + "$":
        if ch == ".":
            n += 1
            continue
        while n > 0:
            out += chr(96 + min(n, 26))
            n -= 26
        n = 0
        out += "" if ch == "$" else ch
    return out


def cmd_rules(a):
    R = read(a.inp)
    base = {k: v[: a.n] for k, v in hits(R).items()}
    trials = {"近い輪（採用）": {}, **{f"近い輪 {x}": {"gap": x} for x in (0, .05, .08, .12, .15)}, "丸の無い端だけ": {"gap": -1, "edge": EDGE},
              "丸の無い長方形だけ": {"gap": -1, "blank": BLANK}, "3つとも": {"edge": EDGE, "blank": BLANK}}
    for name, kw in trials.items():
        out, why, seen = pick_all(R, a.n, **kw)
        print(name, " ".join(f"L{k} {len(out[k])}問/{sum(why[k].values())} { {x: c for x, c in why[k].items() if x != 'ok'} }" for k in LEVELS))
    out, why, seen = pick_all(R, a.n)
    for k in LEVELS:
        v, h = out[k], len(out[k]) // 2
        if not v:
            continue
        sizes, crit, share = {}, {}, {}
        for d in v:
            for t, key in ((sizes, size_of(d)), (crit, f"{d['crit']}{d['density']}"), (share, d["share"])):
                t[key] = t.get(key, 0) + 1
        run = best = 1
        for x, y in zip(v, v[1:]):
            run = run + 1 if size_of(x) == size_of(y) else 1
            best = max(best, run)
        print(f"L{k} 採った {len(v)}・見た候補 {seen[k]}（{seen[k] / len(v):.1f}/問）・外した割合 {1 - len(v) / sum(why[k].values()):.3f} {why[k]} "
              f"広さ {sizes} 外し方 {crit} 内側 {share} 同じ広さの続き最長 {best}")
        small = [d["W"] * d["H"] == min(x["W"] * x["H"] for x in v) for d in v]
        print("   狭いほうの広さの割合（前から4等分）", " ".join(f"{sum(small[len(v) * t // 4: len(v) * (t + 1) // 4]) / (len(v) / 4):.2f}" for t in range(4)))
        for name, fn in FEATS.items():
            print(f"   {name}: 規則なし {q([fn(d['f']) for d in base[k]])} → あり {q([fn(d['f']) for d in v])}"
                  f"、前半 {q([fn(d['f']) for d in v[:h]])}・後半 {q([fn(d['f']) for d in v[h:]])}")
    pool = {k: v for k, v in out.items() if v}
    n = sum(map(len, pool.values()))

    def kb(fn):
        """1レベル500問ずつの大きさの見積もり（レベルごとの1問あたりの大きさ × 500）"""
        raw = gz = 0
        for v in pool.values():
            b = json.dumps([fn(d) for d in v], separators=(",", ":")).encode()
            raw += len(b) / len(v) * 500
            gz += len(gzip.compress(b, 9, mtime=0)) / len(v) * 500
        return f"{raw / 1024:.0f} KB / gzip {gz / 1024:.0f} KB"

    print(f"大きさ（{n}問から、各500問に換算）: 全項目 {kb(record)}、丸の並びを縮める {kb(lambda d: [*record(d)[:2], tight(record(d)[2]), *record(d)[3:]])}、"
          f"＋答えの糸 {kb(lambda d: [*record(d), d['sol']])}、番号と整数だけ {kb(lambda d: [record(d)[0], *record(d)[3:]])}")


# --- 解く流れ ------------------------------------------------------------------


def opening(d):
    """最初に丸1つだけで糸が決まる丸の種類の数: (端の白, 端の黒, 端から2本目の黒)"""
    b = M.Board(d["rows"])
    W, H, n = d["W"], d["H"], [0, 0, 0]
    for i in b.pearls:
        if b.g.look(b.cell[i], 0, 0)[0]:
            r, c = divmod(i, W)
            edge = min(r, H - 1 - r, c, W - 1 - c)
            n[0 if b.type[i] == "W" else 1 if edge == 0 else 2] += 1
    return tuple(n)


def cmd_flow(a):
    P = pick_all(read(a.inp), a.n)[0]
    for k, v in P.items():
        kinds = [tuple(map(tuple, d["f"]["log"])) for d in v]
        full = [(x, d["f"]["rounds"], opening(d)) for x, d in zip(kinds, v)]
        for name, K in (("手詰まりの並び", kinds), ("＋基本の回数と最初に決まる丸の種類", full)):
            c = {}
            for x in K:
                c[x] = c.get(x, 0) + 1
            top = sorted(c.values(), reverse=True)
            pair = sum(t * (t - 1) for t in top) / max(1, len(K) * (len(K) - 1))
            print(f"L{k} {len(v)}問 {name}: {len(c)}種類、最多 {top[0] / len(K):.2f}、任意の2問が同じ {pair:.3f}、続く2問が同じ {sum(x == y for x, y in zip(K, K[1:])) / max(1, len(K) - 1):.3f}")


# --- 採るときの決まりを知っている人の近道 -------------------------------------------


def sides_of(b):
    """丸の無い端の2段（列）ごとの (その中の辺, 3本目との間の辺)"""
    g, out = b.g, []
    lines = [([r * g.W + c for r in rs for c in range(g.W)]) for rs in ((0, 1), (g.H - 1, g.H - 2))]
    lines += [([r * g.W + c for c in cs for r in range(g.H)]) for cs in ((0, 1), (g.W - 1, g.W - 2))]
    for cells in lines:
        if any(b.type[i] for i in cells):
            continue
        z, inside, cross = set(cells), 0, 0
        for i in cells:
            for e, j in zip(g.edge[i], g.nb[i]):
                if e >= 0:
                    inside |= 1 << e
                    if j not in z:
                        cross |= 1 << e
        out.append((inside, cross))
    return out


def edge_rule(b, on, off):
    """丸の無い端の2本を輪が必ず通る、という決まりから言える糸。境を渡る辺は2本要る"""
    got = 0
    for inside, cross in b.sides:
        if on & inside:
            continue
        left = cross & ~off
        n = bin(left).count("1")
        if n < 2:
            raise M.Bad
        if n == 2:
            got |= left
    return got


def closed(t):
    """盤の線が輪になっているだけで、ほかの行き詰まりが無いか"""
    g, up = t.b.g, list(range(t.b.g.N))
    if any(bin(t.on & m).count("1") > 2 for m in g.inc):
        return False

    def find(x):
        while up[x] != x:
            x = up[x]
        return x

    for e in M.bits(t.on):
        x, y = map(find, g.ends[e])
        if x == y:
            return True
        up[x] = y
    return False


def edge_known():
    """読みの全部に edge_rule を足す（この処理の中だけ。元のコードは変えない）"""
    make, loop, pair, suppose = M.Board.__init__, M.State.by_loop, M.State.by_pair, M.State.suppose

    def init(self, rows):
        make(self, rows)
        self.sides = sides_of(self)

    def with_edge(fn):
        def tier(s):
            on, off = fn(s)
            return on | (edge_rule(s.b, s.on, s.off) & ~s.on), off
        return tier

    def think(self, e, val, n, loop=True):
        r = suppose(self, e, val, n, loop)
        if r or not self.b.sides:
            return r
        t = self.copy()
        t.dirty = set()
        r = 1
        try:
            t.put(*((1 << e, 0) if val else (0, 1 << e)))
            for r in range(1, n + 1):
                on = edge_rule(t.b, t.on, t.off)
                off = 0
                for i in t.dirty:
                    v = t.b.g.look(t.b.cell[i], t.on, t.off)
                    if v is None:
                        return r
                    on |= v[0]
                    off |= v[1]
                t.dirty = set()
                if not (on & ~t.on) | (off & ~t.off):
                    return 0
                t.put(on, off)
        except M.Bad:
            return 0 if not loop and closed(t) else r
        except M.Solved:
            return 0
        return 0

    M.Board.__init__ = init
    M.TIERS["R"] = with_edge(loop)
    M.TIERS["M"] = with_edge(pair)
    M.State.suppose = think


def _shortcut_one(d):
    f = M.analyze(d["rows"], int(d["sol"], 16), rich=True)
    return f, M.plan_level("I", f)


def control(jobs):
    """近道の読みの確かめ: 答えに無い辺の8割を×にした盤で、言えることがあり、答えと食い違わないか。あわせて、
    読みだけで止まった所で、丸の無い端の2本へ渡る辺がまだ何本空いているか（2本以下にならないと、近道は何も言えない）"""
    rng, fire, wrong, n, left = random.Random(1), 0, 0, 0, {}
    for k, d in jobs:
        b = M.Board(d["rows"])
        b.sides, sol = sides_of(b), int(d["sol"], 16)
        for _ in range(5):
            n += 1
            try:
                got = edge_rule(b, 0, sum(1 << e for e in M.bits(b.g.all & ~sol) if rng.random() < .8))
                fire += bool(got)
                wrong += bool(got & ~sol)
            except M.Bad:
                wrong += 1
        for use in ("", "RM", M.FULL):
            s, ok = M.close(b, use)
            for inside, cross in b.sides if not ok else ():
                key = "糸がもう入っている" if s.on & inside else bin(cross & ~s.off).count("1")
                left.setdefault(use or "丸1つ", {}).setdefault(key, 0)
                left[use or "丸1つ"][key] += 1
    print(f"対照 {n}盤: 近道の読みが何か言えた {fire / n:.2f}、答えとの食い違い {wrong}")
    print("止まった所で、端へ渡る空いた辺の本数（知っている読みごと）", {u: dict(sorted(c.items(), key=str)) for u, c in left.items()})


def cmd_shortcut(a):
    P = hits(read(a.inp))
    jobs = [(k, d) for k, v in P.items() for d in v[: a.n] if max(empties([i for i, ch in enumerate("".join(d["rows"])) if ch != "."], d["W"], d["H"])) >= 2]
    control(jobs)
    boards = [d for _, d in jobs]
    with multiprocessing.Pool(a.procs) as pool:  # 知らない人。束の値ではなく、同じ読みで測り直したものと比べる
        plain = pool.map(_shortcut_one, boards, 2)
    with multiprocessing.Pool(a.procs, initializer=edge_known) as pool:
        got = pool.map(_shortcut_one, boards, 2)
    total = {k: len(v[: a.n]) for k, v in P.items()}
    looks = lambda f: sum(t == "G" for t, _ in f["log"])
    for k in LEVELS:
        v = [(d["seed"], x, y) for (lv, d), x, y in zip(jobs, plain, got) if lv == k]
        same = [s for s, (f, _), (g, _) in v if f == g]
        less = [s for s, (f, _), (g, _) in v if (g["d"], g["T"], looks(g)) < (f["d"], f["T"], looks(f))]
        moved = [s for s, (_, x), (_, y) in v if x != y]
        print(f"L{k} {total[k]}問のうち、丸の無い端が2本以上 {len(v)}。知っていても特徴が全部同じ {len(same)}、先読みが軽くなる {len(less)}、レベルが変わる {len(moved)} {moved[:8]}")


# --- 答えの数と、作り直しの時間 ----------------------------------------------------


def _unique_one(d):
    t = time.process_time()
    n = M.count_loops(d["rows"])
    a = time.process_time()
    ok = M.analyze(d["rows"], int(d["sol"], 16), rich=True) == d["f"]
    b = time.process_time()
    c = M.generate(*M.candidate(d["want"], d["i"], M.SIZES[d["want"]]))
    return n, ok and c.get("rows") == d["rows"], a - t, b - a, time.process_time() - b


def cmd_unique(a):
    P = {k: v[: a.n] for k, v in hits(read(a.inp)).items()}
    t0 = time.time()
    with multiprocessing.Pool(a.procs) as pool:
        for k, v in P.items():
            got = pool.map(_unique_one, v, 2)
            if got:
                print(f"L{k} {len(v)}問 答えが1つ {sum(g[0] == 1 for g in got)}・作り直しと特徴が一致 {sum(g[1] for g in got)}。1問の CPU ms（平均／最大）: "
                      + "、".join(f"{name} {1000 * sum(g[c] for g in got) / len(got):.0f}/{1000 * max(g[c] for g in got):.0f}" for name, c in (("数え上げ", 2), ("測り直し", 3), ("作り直し", 4))), flush=True)
    print(f"経過 {time.time() - t0:.0f}秒（{a.procs}プロセス）")


# --- 件数 -----------------------------------------------------------------------


def cmd_days(a):
    """導出。未挑戦に絞れば1日 k 問で N/k 日。絞らずに均等に引くと、n 回遊んだ後の次の1問が新しい確率は (1-1/N)^n（直前の問題を除くことは無視）"""
    print("1レベルの件数 | 1日1問・3問・10問で全部遊ぶ日数（未挑戦に絞る） | 絞らずに30・100・300回遊んだ後、次の1問が新しい確率 | 絞らずに全部集まるまでの回数の平均")
    for N in (100, 200, 300, 500, 1000):
        print(N, "|", " / ".join(f"{N / k:.0f}" for k in (1, 3, 10)), "|", " / ".join(f"{(1 - 1 / N) ** n:.2f}" for n in (30, 100, 300)), "|", round(N * sum(1 / i for i in range(1, N + 1))))


def cmd_cost(a):
    """生成の時間と、見る候補の数の見積もり（導出）。収率と1問の CPU 秒は難易度の資料 §6、--lost は近い輪で外れる割合"""
    nums = lambda t: [float(x) for x in t.split(",")]
    per, sec, lost, speed = nums(a.per), nums(a.sec), nums(a.lost), nums(a.speed)
    for n in (300, 500, 1000):
        cand = [n / (1 - x) * c for x, c in zip(lost, per)]
        h = sum(n / (1 - x) * c for x, c in zip(lost, sec)) / 3600
        print(f"各{n}問: 候補 {' / '.join(f'{c:,.0f}' for c in cand)}、測った処理系で CPU {h:.1f} 時間、"
              + "、".join(f"{x:g}倍速なら {h / x:.1f} 時間（3並列 {h / x / 3:.1f}）" for x in speed))


# --- 見る・期待値 -----------------------------------------------------------------


def cmd_show(a):
    v = hits(read(a.inp))[a.level][: a.count]
    v = sorted(v, key=lambda d: shape(d["rows"], int(d["sol"], 16))[a.key], reverse=not a.low)[: a.n]
    for d in v:
        s = shape(d["rows"], int(d["sol"], 16))
        g, sol = M.Geo(d["W"], d["H"]), int(d["sol"], 16)
        print(d["seed"], {k: round(x, 2) for k, x in s.items()})
        for r, row in enumerate(d["rows"]):
            print("  ", "".join(ch + ("-" if g.edge[r * g.W + c][1] >= 0 and sol >> g.edge[r * g.W + c][1] & 1 else " ") for c, ch in enumerate(row)))
            if r < g.H - 1:
                print("  ", "".join(("|" if sol >> (g.N + r * g.W + c) & 1 else " ") + " " for c in range(g.W)))


# 期待値に使う盤の (レベル, 番号)。cases で束から選んだもの
PAIRS = (((1, 2), (1, 38)), ((1, 18), (1, 72)), ((1, 41), (1, 151)), ((1, 165), (1, 235)), ((2, 385), (2, 939)), ((2, 2067), (2, 2263)),
         ((3, 3053), (3, 4367)), ((3, 2319), (3, 2485)), ((4, 52465), (4, 87169)), ((4, 83671), (4, 87169)), ((5, 46165), (5, 59161)))
BOARDS = ((1, 0), (2, 8), (3, 41), (4, 1389), (5, 556))


def made(level, i):
    d = M.generate(*M.candidate(level, i, M.SIZES[level]))
    assert d["why"] == "ok"
    return d


def cmd_cases(a):
    """束から、期待値に使う盤を選ぶ: 広さごとに、近い輪の境のすぐ下とすぐ上の組。レベルごとに、番号の最も若い問題"""
    P = hits(read(a.inp))
    seen, best = {}, {}
    for d in [d for v in P.values() for d in v]:
        size, m = (d["W"], d["H"]), masks(d)
        for e, x in seen.setdefault(size, []):
            gap = loop_gap(m, x, (d["W"] - 1) * (d["H"] - 1))
            t = best.setdefault(size, {})
            name = gap <= LOOP_GAP
            if name not in t or abs(gap - LOOP_GAP) < abs(t[name][0] - LOOP_GAP):
                t[name] = gap, ((e["want"], e["i"]), (d["want"], d["i"]))
        seen[size].append((d, m))
    print("PAIRS =", tuple(t[x][1] for _, t in sorted(best.items()) for x in sorted(t)))
    print("BOARDS =", tuple((k, v[0]["i"]) for k, v in P.items() if v))


def cmd_expected(a):
    """移植の期待値: 輪の近さ（組）、番号の順に採ったときの採否（並び）、答えの数（1つでない盤を含む）。束は要らない"""
    pairs = []
    for one, two in PAIRS:
        x, y = made(*one), made(*two)
        gap = loop_gap(masks(x), masks(y), (x["W"] - 1) * (x["H"] - 1))
        pairs.append({"gap": round(gap, 4), "pearl_same": round(pearl_same(masks(x), masks(y)), 4), "similar": gap <= LOOP_GAP,
                      "a": {"rows": x["rows"], "sol": x["sol"]}, "b": {"rows": y["rows"], "sol": y["sol"]}})
    p, picks, i = Picker(), [], 0
    while sum(x["similar"] for x in picks) < 3:
        d = M.generate(*M.candidate(1, i, M.SIZES[1]))
        if d["why"] == "ok" and d["W"] == d["H"] and M.plan_level("I", M.analyze(d["rows"], int(d["sol"], 16), rich=True)) == 1:
            picks.append({"seed": d["seed"], "rows": d["rows"], "sol": d["sol"], "similar": p(d) == "similar"})
        i += 1
    counts = []
    for one in BOARDS:
        rows = made(*one)["rows"]
        cells, W = "".join(rows), len(rows[0])
        first = min(i for i, ch in enumerate(cells) if ch != ".")
        flip = cells[:first] + ("B" if cells[first] == "W" else "W") + cells[first + 1:]  # 最初の丸の色を変える
        few = "".join(ch if ch == "." or i % 3 else "." for i, ch in enumerate(cells))  # 番号が3の倍数のマスの丸を外す
        counts += [{"rows": r, "count": min(2, M.count_loops(r))} for r in (rows, M.rows_of(flip, W), M.rows_of(few, W))]
    head = {"generator": "pearl_loop_supply.py expected", "loop_gap": LOOP_GAP, "sol": "pearl_loop_difficulty.py と同じ16進",
            "gap": "輪の内側の面の違い ÷ 面の数 (W-1)*(H-1)。縦長の盤は反転と180度回転の4通り、正方形は90度回転も合わせた8通りで最も近いもの",
            "picks": "レベル1の 6×6 だけを番号の順に見て、近い輪の規則をかけたときの採否", "count": "答えの数。2 は2つ以上"}
    part = lambda name, v: f', "{name}": [\n' + ",\n".join(json.dumps(c, ensure_ascii=False) for c in v) + "\n]"
    with open(a.out, "w") as fp:
        fp.write(json.dumps(head, ensure_ascii=False)[:-1] + part("pairs", pairs) + part("picks", picks) + part("counts", counts) + "}\n")
    print([(x["gap"], x["similar"]) for x in pairs], sum(x["similar"] for x in picks), "/", len(picks), "外す。答えの数", [c["count"] for c in counts])


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    for name, fn, n in (("stats", cmd_stats, 0), ("looks", cmd_looks, 100000), ("near", cmd_near, 500), ("rules", cmd_rules, 500), ("flow", cmd_flow, 500),
                        ("shortcut", cmd_shortcut, 100000), ("unique", cmd_unique, 100000), ("days", cmd_days, 0), ("cost", cmd_cost, 0), ("cases", cmd_cases, 0), ("show", cmd_show, 4), ("expected", cmd_expected, 0)):
        s = sub.add_parser(name)
        s.add_argument("--inp", default="", help="pool の出力。カンマで並べる")
        s.add_argument("--n", type=int, default=n)
        s.add_argument("--procs", type=int, default=2)
        s.add_argument("--per", default="1.8,13,18,1306,1159", help="レベルごとの候補/問")
        s.add_argument("--sec", default="0.03,0.2,0.5,56,89", help="レベルごとの CPU 秒/問（PyPy）")
        s.add_argument("--lost", default="0.27,0.13,0.04,0.02,0", help="レベルごとの、近い輪で外れる割合")
        s.add_argument("--speed", default="1", help="--sec に対する速さの倍率。カンマで並べる")
        s.add_argument("--picked", action="store_true")
        s.add_argument("--level", type=int, default=5)
        s.add_argument("--key", default="blank")
        s.add_argument("--low", action="store_true")
        s.add_argument("--count", type=int, default=100000)
        s.add_argument("--out", default="")
        s.set_defaults(fn=fn)
    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
