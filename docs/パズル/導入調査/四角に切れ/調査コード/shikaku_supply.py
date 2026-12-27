#!/usr/bin/env python3
"""四角に切れ（ゲーム ID shikaku）の問題供給の観点の調査コード。

各レベル500問を、難易度の観点が採った案E の分類で、盤の大きさごとにそろえられるかを確かめるために書いた。
標準ライブラリだけを使い、seed を固定する。製品のコードではない。
生成・特徴・分類は shikaku_difficulty.py（同じディレクトリ）を import して使い、定義は変えていない。

コマンド（<F> はこのファイル、<O> は手元の一時ディレクトリ。出力の JSONL はリポジトリに置かない）:
  python3 <F> rate --reps 150                                  # 盤の大きさ × 数の選び方ごとの、一意の割合・読める割合・時間
  python3 <F> collect --level 1 --per-size 500 --out <O>/L1.jsonl
  python3 <F> collect --level 2 --per-size 250 --out <O>/L2.jsonl     # L3・L4 も同じ。L5 は --per-size 100
  python3 <F> yields --inp <O>/L?.jsonl                        # 収率・CPU 時間・各500問への換算
  python3 <F> similar --inp <O>/L?.jsonl                       # 重複と、似た問題の組
  python3 <F> order --inp <O>/L?.jsonl                         # 大きさの混ぜ方
  python3 <F> poolsize --inp <O>/L?.jsonl --games-dir <R>/frontend/src/games
  python3 <F> verify --inp <O>/L?.jsonl                        # 作り直し・分析し直し・答えの求め直しの時間
"""
from __future__ import annotations

import argparse
import glob
import gzip
import importlib
import json
import math
import os
import random
import statistics
import sys
import time
from collections import Counter
from multiprocessing import Pool

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
D = importlib.import_module("shikaku_difficulty")

TARGET = 500
SEED_OFFSET = 500000  # 難易度の観点の supply（レベル×1,000,000＋番号）と別の候補にする
FULL = lambda d: (1 << (d["H"] * d["W"])) - 1
CLUES = lambda d: dict(map(tuple, d["clues"]))
SIZE = lambda d: f"{d['W']}×{d['H']}"


def pq(v):
    return D.qs(v)


def wilson(k, n):
    z = 1.96
    p = k / n
    c = (p + z * z / 2 / n) / (1 + z * z / n)
    h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n)
    return c - h, c + h


# ---- 盤の大きさごとの一意の割合 ----------------------------------------------------

def rate_one(a):
    """D.generate と同じ手順・同じ乱数で作り、途中の盤を調べる。"""
    H, W, prof, seed = a
    rng = random.Random(f"{H}x{W}:{prof}:any:{seed}")
    full = (1 << (H * W)) - 1
    t = time.process_time()
    rects = D.partition(H, W, prof, rng)
    if rects is None:
        return {"none": 1}
    pos = [D.rand_cell(m, rng) for m in rects]
    out = {}
    extra = 0.0
    for step in range(26):
        clues = {p: m.bit_count() for p, m in zip(pos, rects)}
        al = D.placements(H, W, clues)
        ok, rest = D.solve(al, full)
        if step == 0:
            s = time.process_time()
            out["uniq0"], out["nodes0"] = D.count_solutions(al, full)
            out["read0"] = ok
            extra += time.process_time() - s
        if ok:
            break
        und = [i for i, l in enumerate(rest) if len(l) > 1]
        for i in rng.sample(und, max(1, min(len(und), 2))):
            pos[i] = D.rand_cell(rects[i], rng)
    out["ok"], out["step"] = ok, step
    out["ms"] = (time.process_time() - t - extra) * 1000
    if ok:
        c2, s2 = D.generate(H, W, prof, seed)
        assert c2 == clues and s2 == step
    else:
        out["uniqEnd"], _ = D.count_solutions(al, full)
    return out


def cmd_rate(a):
    for W, H in [tuple(map(int, s.split("x"))) for s in a.sizes.split(",")]:
        allr = []
        for prof in a.profs.split(","):
            with Pool(a.procs) as pool:
                R = pool.map(rate_one, [(H, W, prof, 700000 + s) for s in range(a.reps)], chunksize=5)
            none = sum("none" in r for r in R)
            R = [r for r in R if "none" not in r]
            allr += R
            show_rate(f"{W}×{H} {prof}", R)
            print(f"      敷き詰められず候補にならない {none}/{a.reps}")
        show_rate(f"{W}×{H} 計", allr)


def show_rate(name, R):
    n = len(R)
    bad = [r for r in R if not r["ok"]]
    print(f"{name:12} 候補 {n} 置き直す前: 答え1つ {sum(r['uniq0'] == 1 for r in R)/n:.2f} 読める {sum(r['read0'] for r in R)/n:.2f}"
          f" | 25回まで置き直す: 読める {1-len(bad)/n:.3f}（失敗 {len(bad)}: 答え複数 {sum(r['uniqEnd'] > 1 for r in bad)}・答え1つだが読めない {sum(r['uniqEnd'] == 1 for r in bad)}）"
          f" 置き直し {pq([r['step'] for r in R])} 生成ms 平均 {statistics.fmean(r['ms'] for r in R):.1f} 分布 {pq([r['ms'] for r in R])} 探索の節点の最大 {max(r['nodes0'] for r in R)}")


# ---- 盤の大きさごとに集める -----------------------------------------------------------

def collect_job(a):
    l, si, k = a
    W, H = D.SIZES["tall"][l][si]
    ps = D.LEVEL_PROFS[l]
    t = time.process_time()
    d = D.survey_one((H, W, ps[k % len(ps)], "any", l * 1000000 + SEED_OFFSET + k))
    d["cpu"] = time.process_time() - t
    d["index"], d["size"] = k, si
    d["lv"] = D.level("E", d, "tall") if d["kind"] not in ("fail", "none") else -1
    return d


def cmd_collect(a):
    """大きさごとに別の流れで、番号の順に採る。見た候補は全部（採らない候補は要約だけ）残す。"""
    t = time.time()
    with Pool(a.procs) as pool, open(a.out, "w") as f:
        for si in range(len(D.SIZES["tall"][a.level])):
            got = k = 0
            seen = set()
            while got < a.per_size:
                for d in pool.map(collect_job, [(a.level, si, i) for i in range(k, k + 100)], chunksize=5):
                    if got >= a.per_size:
                        break
                    d["level"] = a.level
                    d["take"] = False
                    if d["lv"] == a.level:
                        c = D.canon(d)
                        d["dup"] = c in seen
                        seen.add(c)
                        d["take"] = not d["dup"]
                        got += d["take"]
                    if not d["take"]:
                        d = {x: d.get(x) for x in ("H", "W", "prof", "seed", "index", "size", "level", "lv", "kind", "cpu", "take", "dup", "ms")}
                    f.write(json.dumps(d) + "\n")
                k += 100
            print(f"L{a.level} {D.SIZES['tall'][a.level][si]} {got}問 {time.time()-t:.0f}秒", flush=True)


def load(paths):
    G = {}
    for p in sorted(paths):
        for x in open(p):
            d = json.loads(x)
            G.setdefault(d["level"], []).append(d)
    return dict(sorted(G.items()))


def cmd_yields(a):
    G = load(a.inp)
    tot = natural = 0.0
    for l, C in G.items():
        sizes = sorted({d["size"] for d in C})
        need = TARGET / len(sizes)
        per = {}
        for s in sizes:
            c = [d for d in C if d["size"] == s]
            t = [d for d in c if d["take"]]
            cpu = sum(d["cpu"] for d in c)
            lo, hi = wilson(len(t), len(c))
            per[s] = (len(t) / len(c), cpu / len(c))
            print(f"L{l} {SIZE(c[0])} 採った {len(t)} 候補 {len(c)} 候補/問 {len(c)/len(t):.1f}（95% {1/hi:.1f}〜{1/lo:.1f}） CPU秒/問 {cpu/len(t):.3f}"
                  f" 1候補ms 平均 {1000*cpu/len(c):.1f} p95 {1000*sorted(d['cpu'] for d in c)[int(len(c)*.95)]:.0f} 重複 {sum(bool(d.get('dup')) for d in c)}"
                  f" {need:.0f}問のCPU {need*cpu/len(t):.0f}秒・候補 {need*len(c)/len(t):.0f} 行き先 {dict(sorted(Counter(d['lv'] for d in c).items()))}")
            tot += need * cpu / len(t)
            for p in D.LEVEL_PROFS[l]:
                x = [d for d in c if d["prof"] == p]
                y = sum(d["take"] for d in x)
                print(f"      {p:5} 候補 {len(x)} 採った {y} CPU秒/問 {sum(d['cpu'] for d in x)/y if y else float('nan'):.2f}")
        ys, cs = zip(*per.values())
        natural += TARGET * sum(cs) / sum(ys)
        print(f"   交互に候補を作り、当たった順に採ると 割合 {[round(y/sum(ys), 2) for y in ys]}")
        for s in sizes:
            t = [d for d in C if d["take"] and d["size"] == s]
            print(f"   {SIZE(t[0])} " + " ".join(f"{k} {pq([d[k] for d in t])}" for k in ("n", "la", "chain", "holdMax", "cand", "entry", "areaMax")))
        if l == 5:
            for s in sizes:
                t = [d for d in C if d["take"] and d["size"] == s]
                k = sum(d["chain"] >= 2 for d in t)
                print(f"   L5 {SIZE(t[0])} のうち2手先以上が2回以上 {k}/{len(t)}")
    print(f"各{TARGET}問のCPU: 大きさを半分ずつ {tot/60:.1f}分、当たった順 {natural/60:.1f}分")


# ---- 似た問題 --------------------------------------------------------------------------

def syms(H, W, pts):
    """回転・反転した (マスの番号, 値) の集合。縦横の寸法が同じものだけ（正方形8通り、長方形4通り）。"""
    out = []
    h, w = H, W
    for _ in range(4):
        for m in (pts, [(r, w - 1 - c, n) for r, c, n in pts]):
            if (h, w) == (H, W):
                out.append(frozenset((r * W + c, n) for r, c, n in m))
        pts = [(c, h - 1 - r, n) for r, c, n in pts]
        h, w = w, h
    return out


def bits(s):
    m = 0
    for p, n in s:
        m |= 1 << (p * 25 + n)
    return m


def answer(d):
    ok, rest = D.solve(D.placements(d["H"], d["W"], CLUES(d)), FULL(d))
    assert ok
    return [l[0] for l in rest]


def corners(d, rects):
    """答えの四角を (左上のマス, 右下のマス) で表す。"""
    return [(((m & -m).bit_length() - 1), m.bit_length() - 1) for m in rects]


def rect_syms(H, W, cs):
    """答えの四角の回転・反転。各四角を中心の位置と幅で表す。"""
    items = [((a // W + b // W), (a % W + b % W), abs(b % W - a % W) + 1, abs(b // W - a // W) + 1) for a, b in cs]
    out = []
    h, w = H, W
    for _ in range(4):
        for m in (items, [(r, 2 * (w - 1) - c, x, y) for r, c, x, y in items]):
            if (h, w) == (H, W):
                out.append(frozenset(m))
        items = [(c, 2 * (h - 1) - r, y, x) for r, c, x, y in items]
        h, w = w, h
    return out


def jac(i, a, b):
    return i / (a + b - i)


def cmd_similar(a):
    G = load(a.inp)
    P = [d for g in G.values() for d in g if d["take"]]
    for d in P:
        pts = [(p // d["W"], p % d["W"], n) for p, n in d["clues"]]
        d["cs"] = [bits(s) for s in syms(d["H"], d["W"], pts)]
        d["rs"] = rect_syms(d["H"], d["W"], corners(d, answer(d)))
    print("回転・反転・転置でそろえた重複（全レベル）", len(P) - len({D.canon(d) for d in P}))
    groups = {}
    for d in P:
        groups.setdefault((d["level"], SIZE(d)), []).append(d)
    for (l, s), g in groups.items():
        near = {2: 0, 4: 0, 6: 0}
        cj, rj = [], []
        bestc = [0.0] * len(g)
        same = 0
        for i in range(len(g)):
            for j in range(i):
                x, y = g[i], g[j]
                k = max((x["cs"][0] & c).bit_count() for c in y["cs"])
                diff = x["n"] + y["n"] - 2 * k
                for t in near:
                    near[t] += diff <= t
                v = jac(k, x["n"], y["n"])
                cj.append(v)
                bestc[i] = max(bestc[i], v)
                bestc[j] = max(bestc[j], v)
                r = jac(max(len(x["rs"][0] & q) for q in y["rs"]), x["n"], y["n"])
                rj.append(r)
                same += r == 1
        cj.sort()
        rj.sort()
        print(f"L{l} {s} {len(g)}問 組 {len(cj)}: 数字の一致（向きを合わせた最大） 中央 {statistics.median(cj):.2f} p99 {cj[int(len(cj)*.99)]:.2f} 最大 {cj[-1]:.2f}"
              f" | 違う数字の数が2・4・6以下の組 {list(near.values())} | 答えの四角の一致 中央 {statistics.median(rj):.2f} p99 {rj[int(len(rj)*.99)]:.2f} 最大 {rj[-1]:.2f} 答えが同じ組 {same}"
              f" | 0.5以上の組 数字 {sum(v >= .5 for v in cj)} 答え {sum(v >= .5 for v in rj)}")
    for l1, l2 in ((1, 2), (2, 3), (3, 4), (4, 5)):
        for (l, s), g in groups.items():
            if l == l1 and (l2, s) in groups:
                m = max(jac(max((x["cs"][0] & c).bit_count() for c in y["cs"]), x["n"], y["n"]) for x in g for y in groups[l2, s])
                print(f"隣のレベル L{l1}/L{l2} {s} 数字の一致の最大 {m:.2f}")
    for t in (1.0, 0.7, 0.5):  # 下のレベルから番号の順に採り、答えの四角が t 以上一致する問題が既にあれば外す
        kept, out = {}, Counter()
        for l in G:
            for d in arrange(G[l], "block"):
                k = kept.setdefault(SIZE(d), [])
                if any(jac(max(len(x["rs"][0] & q) for q in d["rs"]), x["n"], d["n"]) >= t for x in k):
                    out[f"L{l} {SIZE(d)}"] += 1
                else:
                    k.append(d)
        print(f"答えの四角が {t} 以上一致する問題を、レベルをまたいで除くと外れる数", dict(out))
    for l in G:
        o = arrange(G[l], "block")
        v = [jac((x["cs"][0] & y["cs"][0]).bit_count(), x["n"], y["n"]) for x, y in zip(o, o[1:]) if SIZE(x) == SIZE(y)]
        w = [jac(max((x["cs"][0] & c).bit_count() for c in y["cs"]), x["n"], y["n"]) for x, y in zip(o, o[1:]) if SIZE(x) == SIZE(y)]
        ms = sum(sorted(n for _, n in x["clues"]) == sorted(n for _, n in y["clues"]) for x, y in zip(o, o[1:]))
        print(f"L{l} 隣り合う番号（同じ大きさ {len(v)}組）: 同じ場所の同じ数字の割合 平均 {statistics.fmean(v):.3f} 最大 {max(v):.2f}、向きを合わせた最大 {max(w):.2f}、数字の組が同じ {ms}")


# ---- 並び --------------------------------------------------------------------------------

def arrange(C, how):
    """how: natural 当たった順 / quota 当たった順で、片方が埋まったら残りだけ / alt 1問おき / block 10問ごとに半分ずつ入れて固定 seed で混ぜる"""
    t = [d for d in C if d["take"]]
    by = {}
    for d in t:
        by.setdefault(d["size"], []).append(d)
    for g in by.values():
        g.sort(key=lambda d: d["index"])
    if len(by) == 1:
        return by[0]
    if how in ("natural", "quota"):
        o = sorted(t, key=lambda d: (d["index"], d["size"]))
        if how == "natural":
            last = min(g[-1]["index"] for g in by.values())  # どちらの流れも調べた範囲だけ
            o = [d for d in o if d["index"] <= last]
        return o
    a, b = by[0], by[1]
    if how == "alt":
        return [d for p in zip(a, b) for d in p]
    rng = random.Random(f"order:{C[0]['level']}")
    o = []
    for i in range(0, len(a), 5):
        x = a[i:i + 5] + b[i:i + 5]
        rng.shuffle(x)
        o += x
    return o


def cmd_order(a):
    for l, C in load(a.inp).items():
        if len({d["size"] for d in C}) > 1:
            for how in ("natural", "quota", "alt", "block"):
                o = arrange(C, how)
                run = best = 1
                for x, y in zip(o, o[1:]):
                    run = run + 1 if x["size"] == y["size"] else 1
                    best = max(best, run)
                col = {}
                for w in (13, 14, 20):  # 台紙の列数: 幅375px・390px・PC（500問）
                    sh = [statistics.fmean(d["size"] for d in o[c::w]) for c in range(w)]
                    col[w] = f"{min(sh):.2f}〜{max(sh):.2f}"
                dec = [round(statistics.fmean(d["size"] for d in o[i * len(o) // 5:(i + 1) * len(o) // 5]), 2) for i in range(5)]
                print(f"L{l} {how:7} {len(o)}問 広い盤の割合 {statistics.fmean(d['size'] for d in o):.2f} 同じ大きさが続く最長 {best} 先頭から5等分した割合 {dec} 列ごとの割合 {col}")
        o = arrange(C, "block")
        h = len(o) // 2
        print(f"L{l} 前半/後半の中央値", {k: "%.3g/%.3g" % (statistics.median(d[k] for d in o[:h]), statistics.median(d[k] for d in o[h:])) for k in ("cells", "n", "la", "holdMax", "cand", "entry", "areaMax")})


# ---- 問題集の大きさ ------------------------------------------------------------------------

SYM = "0123456789abcdefghijklmnopqrstuvwxyz"


def enc_cells(d):
    c = CLUES(d)
    return "/".join("".join(SYM[c[r * d["W"] + x]] if r * d["W"] + x in c else "." for x in range(d["W"])) for r in range(d["H"]))


def enc_gap(d):
    """空きの数を A〜Z（26まで）、数字を 36進の小文字で。"""
    out, gap, c = "", 0, CLUES(d)
    for p in range(d["H"] * d["W"]):
        if p in c:
            while gap:
                out += chr(64 + min(gap, 26))
                gap -= min(gap, 26)
            out += SYM[c[p]]
        else:
            gap += 1
    return out


def enc_answer(d):
    """数字の順に、四角の左上までの行・列のずれと幅。"""
    out = ""
    for (p, _), (a, b) in zip(sorted(d["clues"]), corners(d, answer(d))):
        W = d["W"]
        out += SYM[p // W - a // W] + SYM[p % W - a % W] + SYM[b % W - a % W + 1]
    return out


FORMS = {
    "盤面の文字列": lambda d: [enc_cells(d)],
    "盤面＋番号・数の選び方・小さな整数3つ": lambda d: [d["seed"], d["prof"][0], enc_cells(d), d["la"], d["chain"], d["holdMax"]],
    "空きの数で縮めた盤面＋同じ値": lambda d: [d["seed"], d["prof"][0], d["W"], enc_gap(d), d["la"], d["chain"], d["holdMax"]],
    "盤面＋同じ値＋答え": lambda d: [d["seed"], d["prof"][0], enc_cells(d), d["la"], d["chain"], d["holdMax"], enc_answer(d)],
    "番号と数の選び方・大きさ・整数3つだけ": lambda d: [d["seed"], d["prof"][0], d["W"], d["H"], d["la"], d["chain"], d["holdMax"]],
}


def sizes_of(rows):
    s = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode()
    return len(s), len(gzip.compress(s, 9))


def cmd_poolsize(a):
    G = load(a.inp)
    for name, f in FORMS.items():
        R = {l: [f(d) for d in arrange(C, "block")] for l, C in G.items()}
        js = gz = 0.0
        for r in R.values():
            n = len(r)
            (j1, g1), (j2, g2) = sizes_of(r[:n // 2]), sizes_of(r)
            js += j2 + (TARGET - n) * j2 / n
            gz += g2 + (TARGET - n) * (g2 - g1) / (n - n // 2)
        full = {l: r[:TARGET] for l, r in R.items()}
        print(f"{name}: 5レベル×{TARGET} の見込み JSON {js/1000:.0f} KB gzip {gz/1000:.0f} KB（手元の {sum(map(len, full.values()))}問は {[round(x/1000) for x in sizes_of(full)]}）")
    for p in sorted(glob.glob(os.path.join(a.games_dir, "*/problem/problem-pool.json"))):
        b = open(p, "rb").read()
        L = json.loads(b).get("levels", {})
        cnt = [len(x) for x in L.values()] if isinstance(L, dict) else len(L)
        m = json.dumps(json.loads(b), ensure_ascii=False, separators=(",", ":")).encode()
        print(p.split("/")[-3], cnt, f"JSON {len(m)/1000:.0f} KB gzip {len(gzip.compress(m, 9))/1000:.0f} KB")


# ---- 確かめ直す時間 --------------------------------------------------------------------------

def cmd_verify(a):
    G = load(a.inp)
    T = Counter()
    for l, C in G.items():
        P = [d for d in C if d["take"]]
        ms = {"作り直し": [], "特徴と分類": [], "答えの数": [], "答えを読みで求める": []}
        nodes = 0
        for d in P:
            c, full = CLUES(d), FULL(d)
            t = [time.process_time()]
            g, _ = D.generate(d["H"], d["W"], d["prof"], d["seed"])
            t.append(time.process_time())
            e = dict(d)
            e.update(D.features(d["H"], d["W"], c))
            t.append(time.process_time())
            k, nd = D.count_solutions(D.placements(d["H"], d["W"], c), full)
            t.append(time.process_time())
            D.solve(D.placements(d["H"], d["W"], c), full)
            t.append(time.process_time())
            assert g == c and k == 1 and D.level("E", e, "tall") == l
            nodes = max(nodes, nd)
            for x, y, z in zip(ms, t, t[1:]):
                ms[x].append((z - y) * 1000)
        for x, v in ms.items():
            T[x] += TARGET * statistics.fmean(v) / 1000
        print(f"L{l} {len(P)}問 全問一致・答え1つ 探索の節点の最大 {nodes} " + " ".join(f"{x} 平均{statistics.fmean(v):.1f}ms 最大{max(v):.0f}ms" for x, v in ms.items()))
    print("5レベル×500 の見込み（秒、Python 1プロセス）", {k: round(v, 1) for k, v in T.items()})


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("rate")
    p.add_argument("--sizes", default="7x7,8x8,9x9,10x10,10x12", help="横x縦")
    p.add_argument("--profs", default="mid,big,huge")
    p.add_argument("--reps", type=int, default=150)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_rate)
    p = sp.add_parser("collect")
    p.add_argument("--level", type=int, required=True)
    p.add_argument("--per-size", type=int, required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_collect)
    for name, f in (("yields", cmd_yields), ("similar", cmd_similar), ("order", cmd_order), ("poolsize", cmd_poolsize), ("verify", cmd_verify)):
        p = sp.add_parser(name)
        p.add_argument("--inp", nargs="+", required=True)
        if name == "poolsize":
            p.add_argument("--games-dir", required=True)
        p.set_defaults(f=f)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
