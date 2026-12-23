#!/usr/bin/env python3
"""経路接続（ゲーム ID line-connect）の問題供給の観点の調査コード。

分類（案F）と生成は難易度の観点の line_connect_difficulty*.py を import して使い、変えない。
標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。

  collect   生成の条件ごとに候補を作り、特徴を JSONL に追記する。途中から再開できる
  measure   分類に当たった問題に、除く条件に使う量（下の measure()）を足して書く
  alone     1本ずつ決まる・短い線・隣り合う丸の組・1本に偏る、の割合と、除く条件に当たる割合
  narrow    狭い盤面で、候補を増やすと似ていない問題が何問まで残るか
  near      同じ問題・よく似た問題の数と、除いたときに残る数
  supply    流れ（盤面 × 線の本数）ごとの収率と時間、レベルごと500問の見積もり
  pool      除く条件と盤面ごとの数を当てて、実際に500問まで組み立て（L1・L2）、並べ方を比べる
  size      1問の表し方ごとの大きさ
  pools     既存ゲームの問題集の件数と大きさ
  newprob   ランダム出題で k 回遊んだ後に、次の1問が新しい確率（導出）
  check     measure() の中の解探索を、別の作りの検算と突き合わせる
  expected  難易度の観点の期待値の48問で、除く条件に使う量を書き出す（移植の期待値）

再現（<D> はこのファイルのあるディレクトリ。生成は Python 3.13、2プロセスを並べて流し、のべ約2.3時間）:
  C="python3 <D>/line_connect_supply.py"
  $C collect --out s.jsonl --limit 1e9 --n <個数> --conds <条件>   # 条件ごとの個数（seed 1000 から続き番号）:
    5x5:4:6:0 1255、5x5:5:6:0 1254、5x6:4:6:0 742、5x6:5:6:0 741、6x6:5:6:0 430、6x6:6:6:0 370、6x7:5:6:0 345、6x7:6:6:0 185、
    6x8:6:6:0 210、6x8:7:6:0 183、7x7:5:6:0 60、7x7:6:6:0 267、7x7:7:6:0 166、7x8:6:4:0 88、7x8:7:4:0 88、7x9:7:4:0 97、7x9:7:6:0 96、7x9:8:4:0 100、
    8x8:6:4:0・8x8:7:4:0・8x9:7:4:0・8x9:8:4:0 各40、7x9:7:4:60 35、7x9:8:4:60 24、8x8:6:4:60 23、8x8:7:4:60 22、8x8:8:4:60 22、
    8x9:7:4:60 14、8x9:8:4:60 19、8x10:8:4:60 14、8x10:9:4:60 14
  # e.jsonl は難易度の観点の候補（作り方は line_connect_difficulty_compare.py の冒頭）、z.jsonl は図鑑の観点の x3・x5・y4・y5（line_connect_zukan.py の冒頭）
  $C measure --inp s.jsonl e.jsonl z.jsonl --out m.jsonl
  $C alone --inp m.jsonl          # near・check --n 400 も同じ引数
  $C supply --inp s.jsonl --extra e.jsonl z.jsonl --measured m.jsonl
  $C pool --inp s.jsonl --measured m.jsonl --out p.jsonl
  $C size --inp p.jsonl m345.jsonl   # m345.jsonl は m.jsonl のうち L3〜L5 で、除く条件に当たらず STREAMS の条件にあるもの
  $C narrow --level 1 --sizes 5x5 --want 2400 --limit 300   # 5x6 は 1000 まで、6x6 は 400 まで進めて止めた
"""
import argparse
import glob
import gzip
import json
import math
import os
import time
from collections import Counter, defaultdict

import line_connect_difficulty as lc
import line_connect_difficulty_compare as cmp
import line_connect_difficulty_survey as survey

# 供給の案。レベル → 盤面 → 生成の条件（線の本数:許す深さ:手直し）。難易度の観点の収率の表（経路接続難易度.md §6.2）で当たった条件から選んだ。
# 図鑑で「線の本数」が盤面の言い換えにならないよう、どの盤面にも2種類以上の本数を置く。
STREAMS = {
    1: {"5x5": ["4:6:0", "5:6:0"], "5x6": ["4:6:0", "5:6:0"], "6x6": ["5:6:0", "6:6:0"]},
    2: {"5x6": ["4:6:0", "5:6:0"], "6x6": ["5:6:0", "6:6:0"], "6x7": ["5:6:0", "6:6:0"], "6x8": ["6:6:0", "7:6:0"], "7x7": ["6:6:0", "7:6:0"]},
    3: {"6x7": ["5:6:0", "6:6:0"], "6x8": ["6:6:0", "7:6:0"], "7x7": ["6:6:0", "7:6:0"], "7x8": ["6:4:0", "7:4:0"], "7x9": ["7:6:0", "8:4:0"]},
    4: {"7x7": ["5:6:0", "6:6:0"], "7x8": ["6:4:0", "7:4:0"], "7x9": ["7:4:0", "8:4:0"], "8x8": ["6:4:0", "7:4:0"], "8x9": ["7:4:0", "8:4:0"]},
    5: {"7x9": ["7:4:60", "8:4:60"], "8x8": ["6:4:60", "7:4:60", "8:4:60"], "8x9": ["7:4:60", "8:4:60"], "8x10": ["8:4:60", "9:4:60"]},
}
FIRST_SEED = 1000  # 難易度の観点の候補（seed 0〜306）と重ならない
TARGET = 500


def candidate(cond, seed):
    size, K, cap, hard = cond.split(":")
    W, H = map(int, size.split("x"))
    t0 = time.process_time()
    g, p, n = survey.make(W, H, int(K), int(cap), int(hard), 0, seed)
    r = {"cond": cond, "seed": seed, "W": W, "H": H, "K": int(K), "cap": int(cap), "hard": int(hard), "holes": [], "ok": bool(p), "moves": n}
    if p:
        r["paths"] = p
        r.update(survey.read(g, p))
        r.update(survey.shape(g, p))
    r["t"] = round(time.process_time() - t0, 3)
    return r


def level_of(r):
    return cmp.plan_f(cmp.feats(r)) if r["ok"] else None


def cmd_collect(a):
    """--conds の条件ごとに、seed 1000 から --n 個の候補を作る。--conds が無ければ、そのレベルの流れの全条件。途中から再開できる。"""
    t0 = time.time()
    conds = a.conds.split(",") if a.conds else [f"{z}:{c}" for z, cs in STREAMS[a.level].items() for c in cs]
    done = {(r["cond"], r["seed"]) for r in map(json.loads, open(a.out))} if os.path.exists(a.out) else set()
    with open(a.out, "a") as f:
        for cond in conds:
            for seed in range(FIRST_SEED, FIRST_SEED + a.n):
                if (cond, seed) not in done and time.time() - t0 < a.limit:
                    f.write(json.dumps(candidate(cond, seed)) + "\n")
                    f.flush()


# ---------------------------------------------------------------- 除く条件に使う量

def _hidden_search(S, budget):
    budget[0] -= 1
    if budget[0] < 0:
        raise lc.Budget
    if S.left == 0:
        return True
    c = lc._pick(S)
    e = next(k for k, _ in S.g.inc[c] if S.st[k] < 0)
    for v in (1, 0):
        mark = len(S.trail)
        f = set()
        if S.put(e, v, f) and S.run(f, cut=False) < 0 and _hidden_search(S, budget):
            return True
        S.undo(mark)
    return False


def second_without_colors(g, paths, nodes=20000):
    """色を隠し、どの丸とどの丸が組かを知らないときの、別の埋め方の辺。無ければ None。"""
    P = lc.edges_of(g, paths)
    S = lc.State(g, {c: 0 for c in lc.ends_of(paths)})
    budget = [nodes]
    S.run(set(range(g.n)), cut=False)
    while S.left:
        c = lc._pick(S)
        e = next((k for k, _ in g.inc[c] if S.st[k] < 0 and P[k]), None)
        if e is None:
            e = next(k for k, _ in g.inc[c] if S.st[k] < 0)
        mark = len(S.trail)
        f = set()
        if S.put(e, 1 - P[e], f) and S.run(f, cut=False) < 0 and _hidden_search(S, budget):
            return S.st[:]
        S.undo(mark)
        f = set()
        S.put(e, P[e], f)
        S.run(f, cut=False)
    return None


def routes(S, a, b, cap):
    """a から b への道のうち、引いた直後に行き止まりも切り離しも見えないもの。2本見つかるか cap 歩で止める。"""
    g = S.g
    found, steps = [], [0]

    def go(c):
        for e, x in g.inc[c]:
            if S.st[e] >= 0:
                continue
            steps[0] += 1
            if steps[0] > cap:
                return True
            mark = len(S.trail)
            f = set()
            if S.put(e, 1, f) and S.run(f, 0) < 0:
                if x == b:
                    found.append([t[0] for t in S.trail if len(t) > 1])
                    if len(found) > 1:
                        S.undo(mark)
                        return True
                elif go(x):
                    S.undo(mark)
                    return True
            S.undo(mark)
        return False
    over = go(a)
    return found, over and len(found) < 2


def one_by_one(g, terms, cap=3000):
    """ほかの線の引き方を考えず、1本だけを見て決まる線。

    1本について、丸から丸への道を全部試し、引いた直後に行き止まりも切り離しも見えない道が1本だけなら「決まる」。
    返り値: (決まった線を引きながら進めて、最後までに決まる線の数, 何も引いていない盤で決まる線の数, cap で打ち切った回数)。
    人が全部の道を試せるとは限らないので、決まる線は多めに数える。
    """
    S = lc.State(g, terms)
    if S.run(set(range(g.n)), 0) >= 0:
        raise AssertionError("解のある盤面で矛盾")
    ends = {}
    for c, k in sorted(terms.items()):
        ends.setdefault(k, []).append(c)
    left = set(ends)
    first, over = None, 0
    while left:
        hit = []
        for k in sorted(left):
            r, o = routes(S, *ends[k], cap)
            over += bool(o)
            if len(r) == 1 and not o:
                hit.append((k, r[0]))
        if first is None:
            first = len(hit)
        if not hit:
            break
        for k, es in hit:
            for e in es:
                f = set()
                if S.st[e] < 0 and not (S.put(e, 1, f) and S.run(f, 0) < 0):
                    raise AssertionError("決まった線で矛盾")
            left.discard(k)
    return len(ends) - len(left), first, over


def measure(r):
    g = lc.Grid(r["W"], r["H"])
    W = r["W"]
    try:
        colors = second_without_colors(g, r["paths"]) is not None
    except lc.Budget:
        colors = None
    alone, first, over = one_by_one(g, lc.ends_of(r["paths"]))
    lens = [len(p) for p in r["paths"]]
    man = [abs(p[0] % W - p[-1] % W) + abs(p[0] // W - p[-1] // W) for p in r["paths"]]
    return {"colors": colors, "alone": alone, "first": first, "over": over, "short": sum(n <= 4 for n in lens),
            "three": sum(n == 3 for n in lens), "direct": sum(n - 1 == d for n, d in zip(lens, man)),
            "adjacent": sum(d == 1 for d in man), "longest": max(lens)}


RULES = {
    "独立（どの線も、何も引いていない盤で1本だけ見て決まる）": lambda r, k, m: m["first"] == r["K"],
    "順に1本ずつ（決まった線を引いていけば、全部1本ずつ決まる）。L3以上だけ": lambda r, k, m: k >= 3 and m["alone"] == r["K"],
    "短い線ばかり（4マス以下の線が過半数）": lambda r, k, m: 2 * m["short"] > r["K"],
    "隣り合う丸ばかり（組の丸が隣り合う線が半数以上）": lambda r, k, m: 2 * m["adjacent"] >= r["K"],
    "1本に偏る（最も長い線が盤の半分を超える）": lambda r, k, m: 2 * m["longest"] > r["W"] * r["H"],
}


def dropped(r):
    return any(f(r, r["level"], r["m"]) for f in RULES.values())


def cmd_measure(a):
    done = set()
    if os.path.exists(a.out):
        done = {(r["level"], r["cond"], r["seed"]) for r in map(json.loads, open(a.out))}
    with open(a.out, "a") as f:
        for r in cmp.load(a.inp):
            k = level_of(r)
            if k and (k, r["cond"], r["seed"]) not in done:
                r["level"], r["m"] = k, measure(r)
                f.write(json.dumps(r) + "\n")


def by_level(a):
    lv = {k: [] for k in range(1, 6)}
    seen = set()
    for f in a.inp:
        for r in map(json.loads, open(f)):
            if (r["cond"], r["seed"]) not in seen:
                seen.add((r["cond"], r["seed"]))
                lv[r["level"]].append(r)
    for v in lv.values():
        v.sort(key=lambda r: (r["W"] * r["H"], r["W"], r["seed"], r["cond"]))
    return lv


def q(v, d=2):
    if not v:
        return "—"
    v = sorted(v)
    n = len(v) - 1
    return "/".join(f"{round(v[round(n * p)], d):g}" for p in (0.1, 0.5, 0.9)) + f" [{round(v[0], d):g}〜{round(v[-1], d):g}]"


def pct(x, n):
    return f"{x}/{n}({100 * x / max(1, n):.0f}%)"


def cmd_alone(a):
    lv = by_level(a)
    print("問", {k: len(v) for k, v in lv.items()})
    names = {"colors": "色を隠すと別の埋め方がある問題", "over": "打ち切りのあった問題"}
    for m, t in names.items():
        print(t, " | ".join(pct(sum(bool(r["m"][m]) for r in v), len(v)) for v in lv.values()), "不明", sum(r["m"]["colors"] is None for v in lv.values() for r in v) if m == "colors" else "")
    for m, t in (("first", "何も引いていない盤で1本だけ見て決まる線の割合"), ("alone", "順に1本ずつ決まる線の割合"), ("three", "3マスの線の割合"),
                 ("short", "4マス以下の線の割合"), ("direct", "近道どおりの線の割合"), ("adjacent", "隣り合う丸の組の割合")):
        print(t, " | ".join(q([r["m"][m] / r["K"] for r in v]) for v in lv.values()))
    print("最も長い線 ÷ マスの数", " | ".join(q([r["m"]["longest"] / r["W"] / r["H"] for r in v]) for v in lv.values()))
    print("丸のマスの割合", " | ".join(q([2 * r["K"] / r["W"] / r["H"] for r in v]) for v in lv.values()))
    for t, f in RULES.items():
        print("除く:", t, " | ".join(pct(sum(f(r, k, r["m"]) for r in v), len(v)) for k, v in lv.items()))
    print("除く: どれか", " | ".join(pct(sum(map(dropped, v)), len(v)) for v in lv.values()))
    print("条件を付けない「順に1本ずつ」", " | ".join(pct(sum(r["m"]["alone"] == r["K"] for r in v), len(v)) for v in lv.values()))
    for t, f in (("手詰まり", "stalls"), ("連鎖", "chain"), ("最も深い読み", "maxd"), ("マスの数", "cells"), ("線の本数", "K")):
        print(f"除く前 → 後の{t}", " | ".join(q([cmp.feats(r)[f] for r in v], 0) + " → " + q([cmp.feats(r)[f] for r in v if not dropped(r)], 0) for v in lv.values()))
    by = defaultdict(list)
    for k, v in lv.items():
        for r in v:
            by[(k, r["W"] * r["H"], f"{r['W']}x{r['H']}:{r['K']}")].append(dropped(r))
    print("流れごとの除く割合", {f"L{k} {c}": pct(sum(v), len(v)) for (k, _, c), v in sorted(by.items())})


# ---------------------------------------------------------------- 同じ問題・よく似た問題

def forms(r):
    """回転・反転した形ごとの (丸の組, 丸のマス, 答えの辺)。縦長は縦長のままの4つ、正方形は8つ。色は使わない。"""
    W, H = r["W"], r["H"]
    out = []
    for sw in ((0, 1) if W == H else (0,)):
        for fx in (0, 1):
            for fy in (0, 1):
                def m(c):
                    x, y = c % W, c // W
                    x, y = (W - 1 - x if fx else x), (H - 1 - y if fy else y)
                    return x * W + y if sw else y * W + x
                dots = ed = 0
                for p in r["paths"]:
                    t = [m(c) for c in p]
                    dots |= 1 << t[0] | 1 << t[-1]
                    for x, y in zip(t, t[1:]):
                        ed |= 1 << 2 * min(x, y) + (abs(x - y) != 1)
                out.append((frozenset(tuple(sorted((m(p[0]), m(p[-1])))) for p in r["paths"]), dots, ed))
    return out


def distance(me, others):
    """(一致しない丸の組の数, 答えの線の違いの割合)。回転・反転のうち、それぞれ最も近い形で測る。

    答えの線の違い = 片方だけにある辺の数 ÷ 両方の辺の数の和。0 なら線の引き方が同じ。
    """
    p, _, e = me
    return (min(max(len(p), len(o[0])) - len(p & o[0]) for o in others),
            min((e ^ o[2]).bit_count() / (e.bit_count() + o[2].bit_count()) for o in others))


def is_near(d, pairs=2, lines=0.1):
    """よく似た問題: 丸の組の違いが2組以下か、答えの線の違いが1割以下。"""
    return d[0] <= pairs or d[1] <= lines


def thin(rows, near=is_near, kept=None):
    """先に採った問題と似ているものを除く。盤面の大きさが同じ問題どうしだけを比べる（レベルはまたぐ）。"""
    kept = defaultdict(list) if kept is None else kept
    out = []
    for r in rows:
        f = forms(r)
        pool = kept[(r["W"], r["H"])]
        if any(near(distance(f[0], o)) for o in pool):
            continue
        pool.append(f)
        out.append(r)
    return out


def cmd_near(a):
    lv = by_level(a)
    by = defaultdict(list)
    for v in lv.values():
        for r in v:
            by[(r["W"] * r["H"], r["W"], r["H"])].append((r, forms(r)))
    for (_, W, H), v in sorted(by.items()):
        pairs, lines, near = Counter(), [], 0
        for i, (_, f) in enumerate(v):
            for _, o in v[:i]:
                d = distance(f[0], o)
                pairs[d[0]] += 1
                lines.append(d[1])
                near += is_near(d)
        lines.sort()
        print(f"{W}x{H} 問{len(v)} 対{len(lines)} 一致しない組が 0/1/2/3 の対 {'/'.join(str(pairs[i]) for i in range(4))}"
              f" 答えの線の違い 最小{lines[0]:.2f} 1%{lines[len(lines) // 100]:.2f} 中央{lines[len(lines) // 2]:.2f}"
              f" 1割以下の対 {sum(x <= 0.1 for x in lines)} 似た対 {near}")
    keys = Counter(cmp.canon(r) for v in lv.values() for r in v)
    print("回転・反転・色の付け替えで同じ問題", sum(x - 1 for x in keys.values()))
    print("手詰まりの並び（種類・深さ・効く所の数）が同じ問題", {k: len(v) - len({(r["W"], r["H"], tuple((s["tier"], s["d"], s["k"]) for s in r["sv"]["stalls"])) for r in v}) for k, v in lv.items()})
    for t, f in (("組1以下", lambda d: d[0] <= 1), ("組2以下", lambda d: d[0] <= 2), ("線1割以下", lambda d: d[1] <= 0.1),
                 ("組2以下か線1割以下", is_near), ("組2以下か線1.5割以下", lambda d: d[0] <= 2 or d[1] <= 0.15), ("組3以下か線1割以下", lambda d: d[0] <= 3 or d[1] <= 0.1)):
        kept = defaultdict(list)
        out = []
        for k, v in lv.items():
            left = thin(v, f, kept)
            c0 = Counter(f"{r['W']}x{r['H']}" for r in v)
            c1 = Counter(f"{r['W']}x{r['H']}" for r in left)
            out.append(f"L{k} " + " ".join(f"{s}:{c1[s]}/{n}" for s, n in c0.items()))
        print("残る数", t, " | ".join(out))
    # 集めた数が増えるほど、新しい候補が似た問題に当たる割合（いちばん狭い盤面）
    for size in ("5x5", "5x6", "6x6"):
        kept, hits = [], []
        for r in lv[1]:
            if f"{r['W']}x{r['H']}" == size and not dropped(r):
                f = forms(r)
                bad = any(is_near(distance(f[0], o)) for o in kept)
                hits.append(bad)
                if not bad:
                    kept.append(f)
        n = max(1, len(hits) // 4)
        print(f"L1 {size} 候補の順に4等分した、似た問題に当たる割合", [f"{100 * sum(hits[i:i + n]) / n:.0f}%" for i in range(0, 4 * n, n)], "残り", len(kept))


def cmd_narrow(a):
    """狭い盤面で、--want 問の当たりが出るまで候補を増やし、除く条件と似た問題の条件を通って残る数の増え方を見る（ほかの盤面と混ぜない）。"""
    for size in a.sizes.split(","):
        conds = STREAMS[a.level][size]
        rules = {"丸の組2以下か線1割以下": is_near, "丸の組2以下": lambda d: d[0] <= 2, "丸の組1以下か線1割以下": lambda d: d[0] <= 1 or d[1] <= 0.1}
        kept = {n: [] for n in rules}
        i = hit = good = 0
        t, t0 = 0.0, time.time()
        while hit < a.want and time.time() - t0 < a.limit:
            r = candidate(f"{size}:{conds[i % len(conds)]}", 100000 + i // len(conds))
            i += 1
            t += r["t"]
            if level_of(r) != a.level:
                continue
            hit += 1
            r["level"], r["m"] = a.level, measure(r)
            if not dropped(r):
                good += 1
                f = forms(r)
                for n, rule in rules.items():
                    if not any(rule(distance(f[0], o)) for o in kept[n]):
                        kept[n].append(f)
            if hit % (a.want // 8) == 0:
                print(f"L{a.level} {size} 候補{i} 当たり{hit} 除く条件を通った{good} 残り { {n: len(v) for n, v in kept.items()} } 生成{t:.0f}秒", flush=True)


def wilson(x, n, z=1.96):
    if not n:
        return 0, 1
    p = x / n
    c = p + z * z / 2 / n
    h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n)
    return (c - h) / (1 + z * z / n), (c + h) / (1 + z * z / n)


def quotas(level):
    """盤面ごとに同じ数、その中は線の本数ごとに同じ数で、計500問。割り切れない分は後ろ（広い盤面・多い本数）へ。"""
    def split(n, keys):
        base, rest = divmod(n, len(keys))
        return {k: base + (i >= len(keys) - rest) for i, k in enumerate(keys)}
    return {f"{z}:{c}": m for z, n in split(TARGET, list(STREAMS[level])).items() for c, m in split(n, STREAMS[level][z]).items()}


def cmd_supply(a):
    """流れ（盤面 × 線の本数）ごとの収率と時間、レベルごとに計500問の見積もり。

    当たりの割合は --inp と --extra（難易度・図鑑の観点の候補）の両方で、1候補の秒は --inp だけ（CPU 時間）で求める。
    似た問題で落ちる分は、狭い盤面で採るほど増えるので入れない（L1・L2 は pool で実際に測る）。
    """
    good = {(r["level"], r["cond"], r["seed"]) for r in map(json.loads, open(a.measured)) if not dropped(r)}
    own, both = defaultdict(list), defaultdict(list)
    for r in cmp.load(a.inp):
        own[r["cond"]].append(r)
    for r in cmp.load(a.inp + a.extra):
        both[r["cond"]].append(r)
    total = [0.0] * 5
    for k in STREAMS:
        T = [0.0] * 5
        mix = defaultdict(list)
        for c, need in quotas(k).items():
            v = both[c]
            hit = sum(level_of(r) == k for r in v)
            ok = sum((k, c, r["seed"]) in good for r in v)
            ts = sorted(r["t"] for r in own[c])
            t = sum(ts) / len(ts)
            lo, hi = wilson(ok, len(v))
            est = [need * t * len(v) / max(hit, 0.5), need * t * len(v) / max(ok, 0.5), need * t / hi, need * t / lo if lo else math.inf]
            T = [x + y for x, y in zip(T, est)] + T[4:]
            mix[c.split(":")[0]].append((c, ok / len(v), t, need))
            print(f"L{k} {c} 候補{len(v)} 当たり{hit}({100 * hit / len(v):.0f}%) 除いた後{ok}({100 * ok / len(v):.1f}%) 1候補 平均{t:.2f}秒 p95 {ts[int(len(ts) * .95)]:.2f}（{len(ts)}候補）"
                  f" | 1問 {len(v) / max(ok, 0.5):.1f}候補 {t * len(v) / max(ok, 0.5):.1f}秒 | {need}問 {est[1] / 60:.1f}分（{est[2] / 60:.1f}〜{est[3] / 60:.1f}）")
        for z, m in mix.items():  # 本数の数を決めず、1候補ずつ巡回する場合
            rate = sum(x[1] for x in m)
            T[4] += sum(x[3] for x in m) * sum(x[2] for x in m) / rate
            print(f"    {z} 本数を巡回するだけなら、採れる問題の内訳 " + " ".join(f"{c.split(':')[1]}本 {100 * x / rate:.0f}%" for c, x, _, _ in m))
        print(f"  L{k} 計500問: 除かないと {T[0] / 60:.0f}分、除くと {T[1] / 60:.0f}分（{T[2] / 60:.0f}〜{T[3] / 60:.0f}）。本数を巡回するだけなら {T[4] / 60:.0f}分")
        total = [x + y for x, y in zip(total, T)]
    print(f"全レベル: 除かないと {total[0] / 3600:.1f}時間、除くと {total[1] / 3600:.1f}時間（{total[2] / 3600:.1f}〜{total[3] / 3600:.1f}）。本数を巡回するだけなら {total[4] / 3600:.1f}時間。Python・1プロセスの CPU 時間")
    print("作れなかった候補", sum(not r["ok"] for v in both.values() for r in v), "/", sum(map(len, both.values())))


def assemble(rows, measured, levels):
    """流れごとに候補を番号順に見て、当たり・除く条件・似た問題の順に確かめ、決めた数まで採る。"""
    ms = {(r["level"], r["cond"], r["seed"]): r for r in map(json.loads, open(measured))}
    by_cond = defaultdict(list)
    for r in sorted(rows, key=lambda r: r["seed"]):
        if r["seed"] >= FIRST_SEED:
            by_cond[r["cond"]].append(r)
    kept = defaultdict(list)
    out, log = {}, []
    for k in levels:
        out[k] = []
        for c, want in quotas(k).items():
            got, seen, sec, hit, rule, near = [], 0, 0.0, 0, 0, 0
            for r in by_cond[c]:
                if len(got) == want:
                    break
                seen += 1
                sec += r["t"]
                if level_of(r) != k:
                    continue
                hit += 1
                r = ms[(k, c, r["seed"])]
                if dropped(r):
                    rule += 1
                elif not thin([r], kept=kept):
                    near += 1
                else:
                    got.append(r)
            out[k].append(got)
            log.append((k, c, want, len(got), seen, hit, rule, near, sec))
    return out, log


def interleave(groups):
    """流れごとの列を、件数の比で均等に混ぜる。それぞれの中の順は保つ。隣に同じ盤面が続かないよう、本数の順・盤面の順に並べる。"""
    groups = sorted((g for g in groups if g), key=lambda g: (g[0]["K"] % 2, g[0]["W"] * g[0]["H"]))
    slots = [((i + 0.5) / len(v), j, r) for j, v in enumerate(groups) for i, r in enumerate(v)]
    return [r for _, _, r in sorted(slots, key=lambda t: t[:2])]


def cmd_pool(a):
    """--levels のレベルを実際に500問まで組み立て、並べ方を比べる。"""
    out, log = assemble(cmp.load(a.inp), a.measured, [int(x) for x in a.levels.split(",")])
    for k, c, want, got, seen, hit, rule, near, sec in log:
        print(f"L{k} {c} {got}/{want}問 候補{seen} 当たり{hit} 除く条件で{rule} 似た問題で{near} 1問{seen / max(1, got):.1f}候補 生成{sec:.0f}秒")
    for k, g in out.items():
        even = interleave(g)
        cyc = sorted(even, key=lambda r: (r["seed"], r["cond"]))
        hard = sorted(even, key=lambda r: (len(r["sv"]["stalls"]), r["W"] * r["H"]))
        for name, o in (("均等に混ぜる", even), ("候補番号の順", cyc), ("読みの少ない順", hard)):
            run = best = 1
            for x, y in zip(o, o[1:]):
                run = run + 1 if (x["W"], x["H"]) == (y["W"], y["H"]) else 1
                best = max(best, run)
            med = lambda v, f: sorted(map(f, v))[len(v) // 2]
            part = [o[i:i + 100] for i in range(0, len(o), 100)]
            print(f"L{k} {len(o)}問 {name}: 同じ盤面の続き最長{best} 100問ごとの中央値 マス{[med(p, lambda r: r['W'] * r['H']) for p in part]} 手詰まり{[med(p, lambda r: len(r['sv']['stalls'])) for p in part]}"
                  f" 最後の100問の盤面 {dict(sorted(Counter(str(r['W']) + 'x' + str(r['H']) for r in o[-100:]).items()))}")
    if a.out:
        with open(a.out, "w") as f:
            for g in out.values():
                for r in interleave(g):
                    f.write(json.dumps(r) + "\n")


# ---------------------------------------------------------------- 問題集の大きさ

CODE = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_.~!*()@$+,;:=?&%"  # 80 文字。マス番号を1文字にする


def encodings(r, i):
    st = r["sv"]["stalls"]
    work = [len(st), sum(s["tier"] == "chain" for s in st), sum(s["d"] for s in st)]
    rows = "/".join(cmp.grid_text(r))
    dots = "".join(CODE[p[0]] + CODE[p[-1]] for p in r["paths"])
    who = {c: k for k, p in enumerate(r["paths"]) for c in p}
    route = []
    W, H = r["W"], r["H"]
    es = {frozenset(t) for p in r["paths"] for t in zip(p, p[1:])}
    bits = [int(frozenset((c, c + 1)) in es) if c % W + 1 < W else 0 for c in range(W * H)]
    bits += [int(frozenset((c, c + W)) in es) for c in range(W * (H - 1))]
    route = f"{int('1' + ''.join(map(str, bits)), 2):x}"
    del who
    num = r["level"] * 1000000 + i
    return {
        "盤面の文字列": [rows],
        "候補番号＋線の本数＋盤面の文字列＋読みの量3つ": [num, r["K"], rows, *work],
        "上に答えの線を足す": [num, r["K"], rows, route, *work],
        "候補番号＋幅＋高さ＋丸のマス（1文字ずつ）＋読みの量3つ": [num, W, H, dots, *work],
        "候補番号＋幅＋高さ＋線の本数＋読みの量3つ（遊ぶ時に作り直す）": [num, W, H, r["K"], *work],
    }


def cmd_size(a):
    lv = by_level(a)
    names = list(encodings(lv[1][0], 0))
    for name in names:
        raw = zipped = 0
        per = []
        for k, v in lv.items():
            v = v[:TARGET]
            s = json.dumps([encodings(r, i * 7 + 3)[name] for i, r in enumerate(v)], separators=(",", ":")).encode()
            z = len(gzip.compress(s, 9))
            raw += len(s) * TARGET / len(v)
            zipped += z * TARGET / len(v)
            per.append(f"{len(s) / len(v):.0f}/{z / len(v):.0f}")
        print(f"{name}: 各500問で JSON {raw / 1000:.0f} KB、gzip {zipped / 1000:.0f} KB（1問 B、JSON/gzip: {' '.join(per)}）")


def cmd_pools(a):
    for f in sorted(glob.glob(f"{a.games_dir}/*/problem/problem-pool.json")):
        b = open(f, "rb").read()
        lv = json.loads(b)["levels"]
        print(f.split("/")[-3], [len(v) for v in lv.values()], f"JSON {len(b) / 1000:.0f} KB gzip {len(gzip.compress(b, 9)) / 1000:.0f} KB")


def cmd_newprob(a):
    for n in (300, 500, 1000):
        print(n, {k: round((1 - 1 / n) ** k, 2) for k in (30, 100, 300, 500)})


# ---------------------------------------------------------------- 検算と期待値

def cmd_check(a):
    """色を隠したときの別の埋め方が本物か、1本ずつ決めた線が答えと同じか、似た問題の距離が回転・反転で変わらないか。"""
    c = Counter()
    for v in by_level(a).values():
        for r in v[:a.n]:
            g = lc.Grid(r["W"], r["H"])
            terms = lc.ends_of(r["paths"])
            st = second_without_colors(g, r["paths"])
            deg = [0] * g.n
            root = list(range(g.n))

            def find(x):
                while root[x] != x:
                    x = root[x]
                return x
            ok = st != lc.edges_of(g, r["paths"])
            for e, (x, y) in enumerate(g.E):
                if st[e]:
                    deg[x] += 1
                    deg[y] += 1
                    ok &= find(x) != find(y)  # 輪が無い
                    root[find(x)] = find(y)
            ok &= all(deg[x] == (1 if x in terms else 2) for x in range(g.n))
            c["色なしの別の埋め方が決まりどおり" if ok else "色なしの別の埋め方が誤り"] += 1
            # 1本ずつの道の数え上げを、State を使わない総当たりと比べる（25マスの盤だけ）
            if g.n <= 25:
                S = lc.State(g, terms)
                S.run(set(range(g.n)), 0)
                for p in r["paths"]:
                    a1 = min(2, len(routes(S, p[0], p[-1], 10**9)[0]))
                    b1 = min(2, brute_routes(g, terms, p[0], p[-1]))
                    c["道の数が一致" if a1 == b1 else "道の数が不一致"] += 1
            t = cmp.transpose(r) if r["W"] == r["H"] else {**r, "paths": [[(x // r["W"] + 1) * r["W"] - 1 - x % r["W"] for x in p][::-1] for p in r["paths"]][::-1]}
            c["写しとの距離0" if distance(forms(t)[0], forms(r)) == (0, 0) else "写しとの距離が0でない"] += 1
    print(dict(c))


def brute_routes(g, terms, a, b):
    """a から b への道を総当たりで出し、残りのマスに通り道が足りるか・切り離されないかを別の書き方で確かめて数える。"""
    n = [0]

    def ok(path):
        on = set(path)
        rest = [c for c in range(g.n) if c not in on]
        for c in rest:
            free = [x for x in g.nb[c] if x not in on and (c not in terms or x not in terms or terms[x] == terms[c])]
            if len(free) < (1 if c in terms else 2):
                return False
        comp = {}
        for s in rest:
            if s in terms or s in comp:
                continue
            comp[s] = s
            q = [s]
            while q:
                for x in g.nb[q.pop()]:
                    if x not in on and x not in terms and x not in comp:
                        comp[x] = s
                        q.append(x)
        used = set()
        ends = {}
        for c, k in terms.items():
            if c not in on:
                ends.setdefault(k, []).append(c)
        for x, y in ends.values():
            both = {comp[z] for z in g.nb[x] if z in comp} & {comp[z] for z in g.nb[y] if z in comp}
            used |= both
            if not both and y not in g.nb[x]:
                return False
        return used == set(comp.values())

    def go(path, on):
        for x in g.nb[path[-1]]:
            if x == b:
                n[0] += ok(path + [b])
            elif x not in on and x not in terms:
                on.add(x)
                go(path + [x], on)
                on.discard(x)
    go([a], {a})
    return n[0]


def cmd_expected(a):
    """難易度の期待値の盤面で、除く条件に使う量と、いちばん似ている問題との距離を書く。盤面は載せず、cond と seed で指す。"""
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "line_connect_difficulty.expected.json")
    cases = json.load(open(src))["cases"]
    rows = [{"cond": c["cond"], "seed": c["seed"], "W": c["width"], "H": c["height"], "K": len(c["solution"]), "paths": c["solution"], "level": c["level"]} for c in cases]
    out = []
    for i, r in enumerate(rows):
        m = measure(r)
        k = r["level"] if isinstance(r["level"], int) else 0
        near = [(*distance(forms(r)[0], forms(o)), o["cond"], o["seed"]) for j, o in enumerate(rows) if j != i and (o["W"], o["H"]) == (r["W"], r["H"])]
        best = min(near, default=None)
        out.append({"cond": r["cond"], "seed": r["seed"], "level": r["level"],
                    "second_fill_without_colors": m["colors"], "lines_fixed_alone_in_order": m["alone"], "lines_fixed_alone_at_start": m["first"],
                    "route_limit_hits": m["over"], "lines_up_to_4_cells": m["short"], "adjacent_dot_pairs": m["adjacent"], "longest_line_cells": m["longest"],
                    "dropped_by": [n for n, f in enumerate(RULES.values(), 1) if k and f(r, k, m)],
                    "nearest_same_size": best and {"cond": best[2], "seed": best[3], "different_pairs": best[0], "different_lines": round(best[1], 6)}})
    json.dump({"boards": "line_connect_difficulty.expected.json（cond と seed で引く）", "route_step_limit": 3000,
               "rules": {str(i): n for i, n in enumerate(RULES, 1)}, "near_rule": is_near.__doc__, "cases": out}, open(a.out, "w"), ensure_ascii=False, indent=1)
    print(len(out), Counter(str(c["dropped_by"]) for c in out))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("--level", type=int)
    ap.add_argument("--sizes")
    ap.add_argument("--want", type=int, default=2400)
    ap.add_argument("--conds")
    ap.add_argument("--limit", type=float, default=560)
    ap.add_argument("--inp", nargs="+", default=[])
    ap.add_argument("--extra", nargs="+", default=[])
    ap.add_argument("--measured")
    ap.add_argument("--levels", default="1,2")
    ap.add_argument("--out")
    ap.add_argument("--n", type=int, default=60)
    ap.add_argument("--games-dir")
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
