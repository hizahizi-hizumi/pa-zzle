#!/usr/bin/env python3
"""経路接続の難易度の調査: つまみの案を同じ候補の上で比べる。

  plans     案 × 測った量（レベルごとの件数・逆転・重なり・規模との相関・素朴な解き方・収率）
  sizes     盤面の大きさごとの、読みの種類の割合・手詰まりの数・収率
  detail    採る案のレベルごとの分布（検査 B・C・A5）
  variants  数え方の変種でレベルが変わる割合（検査 A3）
  naive     素朴な解き方で押し切れる割合（検査 D1）
  yield     条件ごと・レベルごとの収率（検査 E1）
  near      近い問題と、どのレベルにも入らない候補の内訳（検査 E3・A1）
  exact     一意性を別の解探索で確かめる
  reps      代表・最も弱い・最も強い問題を文字の格子で出す
  expected  採った案の結果を移植の期待値に書き出す
  uniq      「答えは1通り」を知る人の近道（検査 D3）

資料の数値の再現（<D> はこのファイルのあるディレクトリ。生成は Python 3.13・1プロセスでのべ約2時間）:
  gen="python3 <D>/line_connect_difficulty_survey.py --out f.jsonl"   # 同じ --out に追記し、済んだ候補は飛ばす
  $gen --seeds 0-58 --cond 5x5:4:6:0,5x5:5:6:0,5x6:4:6:0,6x6:4:6:0,6x6:5:6:0,6x6:6:6:0,6x7:5:6:0
  $gen --seeds 0-57 --cond 6x8:6:6:0,7x7:5:6:0,7x7:6:6:0,7x7:7:6:0
  $gen --seeds 0-21 --cond 7x8:6:6:0,8x8:6:6:0,8x8:7:6:0,8x8:8:6:0,8x8:9:6:0
  $gen --seeds 0-20 --cond 7x9:7:6:0,8x9:8:6:0,8x10:8:6:0
  $gen --seeds 0-6 --cond 9x9:8:6:0,9x9:9:6:0,9x9:10:6:0,9x9:12:2:0,9x11:11:6:0
  $gen --seeds 0-5 --cond 10x10:10:6:0,10x10:12:2:0
  $gen --seeds 100-128 --cond 7x8:6:4:0,7x9:7:4:0,8x8:6:4:0,8x8:7:4:0,8x9:7:4:0,8x9:8:4:0
  $gen --seeds 100-127 --cond 8x10:8:4:0,8x10:9:4:0
  $gen --seeds 100-121 --cond 9x9:8:4:0
  $gen --seeds 100-120 --cond 9x9:9:4:0,9x11:11:4:0,10x10:11:4:0
  $gen --seeds 100-101 --cond 9x9:10:4:0
  $gen --seeds 100-118 --cond 7x7:6:4:60
  $gen --seeds 100-117 --cond 7x9:7:4:60,8x8:7:4:60,8x9:8:4:60,8x10:9:4:60
  # 200-205・250-255・300-306 は 7x9:7・8x8:6・8x8:7・8x8:8・8x9:8・8x10:9 の :4:60。時間で打ち切ったので、条件ごとの端の seed は資料の表に書いた
  # 穴のある盤面は別のファイルに: --seeds 100-120 --cond 7x7:6:4:0:4,8x8:7:4:0:4
  python3 <D>/line_connect_difficulty_naive.py --inp f.jsonl --out n.jsonl --tries 7
  python3 <D>/line_connect_difficulty_compare.py plans --inp f.jsonl --naive n.jsonl      # sizes・detail・naive・yield・near・exact・reps も同じ引数
  python3 <D>/line_connect_difficulty_compare.py uniq --inp f.jsonl --n 60
  python3 <D>/line_connect_difficulty_compare.py variants --inp f.jsonl --n 40
"""
import argparse
import json
import statistics
from collections import Counter

import line_connect_difficulty as lc

ENDGAME = 8


def load(files):
    seen, rows = set(), []
    for f in files:
        for x in open(f):
            r = json.loads(x)
            k = (r["cond"], r["seed"])
            if k not in seen:
                seen.add(k)
                rows.append(r)
    return rows


def feats(r, sv=None, endgame=ENDGAME):
    """分類と記録に使う特徴。手詰まりは終盤（未定のマス endgame 以下）を除いて数える。"""
    sv = sv or r["sv"]
    st = [s for s in sv["stalls"] if s["open"] > endgame]
    ch = [s for s in st if s["tier"] == "chain"]
    g = lc.Grid(r["W"], r["H"], r["holes"])
    man = [abs(p[0] % g.W - p[-1] % g.W) + abs(p[0] // g.W - p[-1] // g.W) for p in r["paths"]]
    return {
        "solved": sv["solved"], "cells": g.n - len(g.holes), "side": min(r["W"], r["H"]), "K": len(r["paths"]),
        "dead": sum(s["tier"] == "dead" for s in st), "cut": sum(s["tier"] == "cut" for s in st),
        "cross": sum(s["tier"] == "cross" for s in st), "neck": sum(s["tier"] == "neck" for s in st),
        "chain": len(ch), "deep": sum(1 for s in ch if s["d"] >= 2),
        "stalls": len(st),
        "maxd": max([s["d"] for s in sv["stalls"]], default=-1),
        "sumd": sum(s["d"] for s in ch),
        "narrow": sum(1 for s in st if s["k"] <= 2),
        "medk": statistics.median([s["k"] for s in st]) if st else 0,
        "entry": sv["entry"], "bends": r["bends"], "detour": r["detour"],
        "around": sum(1 for p, m in zip(r["paths"], man) if len(p) - 1 > m),
        "cells_per_line": (g.n - len(g.holes)) / len(r["paths"]),
        "touch": r["touch"], "uchain": r.get("uchain", 0),
    }


# ---------------------------------------------------------------- 案。レベル 1〜5 か None（どれにも当たらない）

BAND = {1: (25, 36), 2: (30, 49), 3: (42, 63), 4: (49, 72), 5: (63, 80)}  # マスの数


def band(level, f):
    if not level:
        return None
    lo, hi = BAND[level]
    return level if lo <= f["cells"] <= hi else None


def kind(f):
    """読みの種類の段: 1 基本 / 2 行き止まり・切り離し / 3 横切り・くびれ / 4 連鎖が1〜3回 / 5 連鎖が4回以上。"""
    if f["chain"]:
        return 5 if f["chain"] >= 4 else 4
    if f["cross"] or f["neck"]:
        return 3
    return 2 if f["dead"] or f["cut"] else 1


def plan_a(f):
    """A 規模だけ（9月の成立性調査の案）: マスの数で切る。"""
    c = f["cells"]
    return 1 if c <= 30 else 2 if c <= 42 else 3 if c <= 56 else 4 if c <= 64 else 5


def plan_b(f):
    """B 読みの深さだけ: 手詰まり無し / 1手先 / 連鎖1段 / 2段 / 3段以上。"""
    return {-1: 1, 0: 2, 1: 3, 2: 4}.get(f["maxd"], 5)


def plan_c(f):
    """C 手詰まりの回数だけ。"""
    s = f["stalls"]
    return 1 if s == 0 else 2 if s <= 2 else 3 if s <= 5 else 4 if s <= 9 else 5


def plan_d(f):
    """D 種類（行き止まりと切り離しを分け、横切り・くびれと短い連鎖を合わせる）× 規模の範囲。"""
    k = kind(f)
    return band({1: 1, 2: 3 if f["cut"] else 2, 3: 4}.get(k, k), f)


def plan_e(f):
    """E 種類（行き止まりと切り離しを合わせ、横切り・くびれと短い連鎖を分ける）× 規模の範囲。"""
    return band(kind(f), f)


def plan_f(f):
    """F E に、手詰まりの回数の範囲・連鎖の深さと長い連鎖の下限・「答えは1通り」の近道を使っても残る連鎖の下限・入口の上限を足す。"""
    k = kind(f)
    if k == 1 and f["maxd"] >= 0 or k in (2, 3) and f["maxd"] > 0:  # 終盤も含めた最も深い読み
        return None
    if f["entry"] > {1: 1, 2: 0.5, 3: 0.4, 4: 0.3, 5: 0.3}[k]:
        return None
    if k == 1 and f["around"] < 2 or k == 2 and not 2 <= f["stalls"] <= 5 or k == 3 and f["stalls"] < 3:
        return None
    if k == 4 and (f["maxd"] > 2 or f["stalls"] < 4 or f["chain"] < 2):
        return None
    if k == 5 and not (5 <= f["chain"] <= 14 and f["deep"] >= 3 and f["maxd"] <= 4 and f["uchain"] >= 4):
        return None
    return band(k, f)


def plan_g(f):
    """G F に、見つけにくさを足す: L5 は解き始めに決まる辺が 0.2 以下で、効く所が1〜2か所の手詰まりが5回以上。"""
    k = plan_f(f)
    if k == 5 and (f["narrow"] < 5 or f["entry"] > 0.2):
        return None
    return k


def plan_h(f):
    """H 試し引き: 素朴に引く人・1手先まで読む人が戻す回数の中央値で切る。"""
    if "g1" not in f:
        return None
    if f["g1"] == 0:
        return 1 if f["guess"] == 0 else 2 if f["guess"] <= 4 else 3
    return 4 if f["g1"] <= 4 else 5


PLANS = {"A": plan_a, "B": plan_b, "C": plan_c, "D": plan_d, "E": plan_e, "F": plan_f, "G": plan_g, "H": plan_h}


def rank_corr(x, y):
    def ranks(v):
        o = sorted(range(len(v)), key=v.__getitem__)
        r = [0.0] * len(v)
        i = 0
        while i < len(o):
            j = i
            while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
                j += 1
            for k in range(i, j + 1):
                r[o[k]] = (i + j) / 2
            i = j + 1
        return r
    if len(x) < 3 or len(set(x)) < 2 or len(set(y)) < 2:
        return float("nan")
    return statistics.correlation(ranks(x), ranks(y))


def q(v, d=1):
    if not v:
        return "—"
    v = sorted(v)
    n = len(v) - 1
    return "/".join(f"{round(v[round(n * p)], d):g}" for p in (0.1, 0.5, 0.9))


def prepare(a):
    rows = [r for r in load(a.inp) if r["ok"]]
    naive = {}
    for f in a.naive or []:
        for x in open(f):
            n = json.loads(x)
            naive[(n["cond"], n["seed"])] = n
    out = []
    for r in rows:
        f = feats(r)
        n = naive.get((r["cond"], r["seed"]))
        if n:
            f["guess"] = statistics.median(n["guess"])
            f["g1"] = statistics.median(n["guess1"])
            f["draw_ok"] = sum(x for x, _ in n["draw"]) / len(n["draw"])
            f["draw_n"] = statistics.median([y for _, y in n["draw"]])
            f["first"] = sum(x and y <= 1.5 for x, y in n["draw"]) / len(n["draw"])
        out.append((r, f))
    return out


def cmd_plans(a):
    data = prepare(a)
    print("候補", len(data))
    for name, fn in PLANS.items():
        lv = {k: [] for k in range(1, 6)}
        for r, f in data:
            k = fn(f)
            if k and f["maxd"] <= a.cap:
                lv[k].append((r, f))
        print(f"\n[{name}] {fn.__doc__.split('。')[0]}")
        x = [k for k in lv for _ in lv[k]]
        fs = [f for k in lv for _, f in lv[k]]
        print("  件数", {k: len(v) for k, v in lv.items()}, "マスの数との順位相関", round(rank_corr(x, [f["cells"] for f in fs]), 2))
        for m, d in (("cells", 0), ("stalls", 0), ("chain", 0), ("maxd", 0), ("narrow", 0), ("draw_ok", 2), ("guess", 0), ("g1", 1)):
            print(f"  {m:8}", " | ".join(q([f[m] for _, f in lv[k] if m in f], d) for k in lv))


def cmd_sizes(a):
    data = prepare(a)
    allrows = load(a.inp)
    by = {}
    for r, f in data:
        by.setdefault(r["cond"], []).append((r, f))
    print("条件 | できた/試した | 秒 p50 | 秒 p95 | つなぎ替え p50 | 基本/1手先/くびれ/連鎖1-3/連鎖4+ (%) | 連鎖 | 最深 | 効く所が少ない手詰まり | draw | guess1")
    for c, v in sorted(by.items(), key=lambda t: (t[1][0][1]["cells"], t[0])):
        al = [r for r in allrows if r["cond"] == c]
        ts = sorted(r["t"] for r in al)
        n = Counter(kind(f) for _, f in v)
        print(c, "|", f"{len(v)}/{len(al)}", "|", ts[len(ts) // 2], "|", ts[int(len(ts) * .95)], "|",
              sorted(r["moves"] for r in al)[len(al) // 2], "|",
              "/".join(str(round(100 * n[k] / len(v))) for k in range(1, 6)), "|",
              q([f["chain"] for _, f in v], 0), "|", q([f["maxd"] for _, f in v], 0), "|", q([f["narrow"] for _, f in v], 0), "|",
              q([f["draw_ok"] for _, f in v if "draw_ok" in f], 1), "|", q([f["g1"] for _, f in v if "g1" in f], 0))


def cmd_yield(a):
    """E1: 条件ごとに、採る案のどのレベルが何割採れるかと、1問あたりの秒数（Python・1プロセス）。"""
    fn = PLANS[a.plan]
    by = {}
    for r, f in prepare(a):
        by.setdefault((f["cells"], r["cond"]), []).append((fn(f), r["t"]))
    tot = Counter()
    for (_, c), v in sorted(by.items()):
        n = Counter(k for k, _ in v)
        tot.update(n)
        t = sum(x for _, x in v)
        print(c, len(v), " ".join(f"L{k}:{round(100 * n[k] / len(v))}%({t / n[k]:.1f}秒/問)" for k in range(1, 6) if n[k]), f"範囲外:{round(100 * n[None] / len(v))}%")
    print("合計", dict(tot))


VARIANTS = {
    "one（効く所を1つずつ当てる）": dict(one=True),
    "all0（行き止まり・切り離し・横切り・くびれを同時に）": dict(order="all0"),
    "rev（くびれ・横切り・切り離し・行き止まりの順）": dict(order="rev"),
    "on_only（通すと、だけを仮に決める）": dict(on_only=True),
    "tips（色の決まった線の先だけで読む）": dict(tips=True),
    "nocross（横切りを読まない）": dict(cross=False),
    "noneck（くびれを読まない）": dict(neck=False),
    "nocut（切り離しも横切りもくびれも読まない）": dict(cut=False, cross=False, neck=False),
    "wide（幅2の所を3本以上が通る読みも足す。検査 F1）": dict(neck="wide"),
    "transpose（縦横を入れ替える）": "transpose",
    "終盤6": 6,
    "終盤10": 10,
}


def transpose(r):
    W, H = r["W"], r["H"]
    t = dict(r)
    t["W"], t["H"] = H, W
    t["paths"] = [[(c % W) * H + c // W for c in p] for p in r["paths"]]
    t["holes"] = [(c % W) * H + c // W for c in r["holes"]]
    return t


def cmd_naive(a):
    """D1: 採る案のレベルごとに、素朴な解き方で押し切れる割合。"""
    fn = PLANS[a.plan]
    raw = {}
    for f in a.naive:
        for x in open(f):
            n = json.loads(x)
            raw[(n["cond"], n["seed"])] = n
    lv = {k: [] for k in range(1, 6)}
    for r, f in prepare(a):
        if fn(f) and (r["cond"], r["seed"]) in raw:
            lv[fn(f)].append((r, f, raw[(r["cond"], r["seed"])]))
    for k, v in lv.items():
        t = lambda key: [x for _, _, n in v for x in n[key]]
        pc = lambda xs, c: f"{round(100 * sum(map(c, xs)) / max(1, len(xs)))}%"
        K = [f["K"] for _, f, n in v for _ in n["guess"]]
        print(f"L{k} 問{len(v)} 試行{len(t('guess'))} | 引き直すだけ: 1回ずつで解けた {pc(t('draw'), lambda x: x[0] and x[1] <= 1.05)}"
              f" 線の3倍まで {pc(t('draw'), lambda x: x[0] and x[1] <= 3)} 30倍まで {pc(t('draw'), lambda x: x[0])}"
              f" | 決まる所を引いて当てずっぽう: 戻し0回 {pc(t('guess'), lambda x: x == 0)} 線の数まで {pc(list(zip(t('guess'), K)), lambda x: x[0] <= x[1])} 戻し {q(t('guess'), 0)}"
              f" | 1手先も読む: 戻し0回 {pc(t('guess1'), lambda x: x == 0)} 2回まで {pc(t('guess1'), lambda x: x <= 2)} 戻し {q(t('guess1'), 0)}")


def picked(a):
    """採る案のレベルごとに、先頭から n 問ずつ。"""
    fn = PLANS[a.plan]
    lv = {k: [] for k in range(1, 6)}
    for r, f in prepare(a):
        k = fn(f)
        if k and f["maxd"] <= a.cap and len(lv[k]) < a.n:
            lv[k].append((r, f))
    return lv


def cmd_variants(a):
    """A3: 同じ問題を数え方だけ変えて分類し直し、レベルが変わる割合。"""
    fn = PLANS[a.plan]
    lv = picked(a)
    print("問", {k: len(v) for k, v in lv.items()})
    for name, opt in VARIANTS.items():
        if a.only and a.only not in name:
            continue
        out = []
        for k, v in lv.items():
            if str(k) not in a.levels:
                continue
            c = Counter()
            for r, f in v:
                if isinstance(opt, int):
                    f2 = feats(r, endgame=opt)
                else:
                    r2 = transpose(r) if opt == "transpose" else r
                    g = lc.Grid(r2["W"], r2["H"], r2["holes"])
                    sv = lc.human_solve(g, lc.ends_of(r2["paths"]), **(opt if isinstance(opt, dict) else {}))[0]
                    if not sv["solved"]:
                        c["解けない"] += 1
                        continue
                    f2 = feats(r2, sv)
                k2 = fn(f2)
                c["同じ" if k2 == k else "どのレベルにも入らない" if k2 is None else f"{k2 - k:+d}段"] += 1
            out.append(f"L{k} " + ",".join(f"{x}{round(100 * y / max(1, len(v)))}%" for x, y in c.most_common()))
        print(f"{name}: " + " | ".join(out))


def cmd_uniq(a):
    """D3: 引き替えられる窓（2×4・3×3・3×4）を除く人の読みで分類し直す。自分に触れない線だけの問題の割合も。"""
    lv = picked(a)
    for k, v in lv.items():
        c = Counter()
        used = 0
        d0, d1 = [], []
        for r, f in v:
            g = lc.Grid(r["W"], r["H"], r["holes"])
            sv = lc.human_solve(g, lc.ends_of(r["paths"]), uniq=True)[0]
            assert sv["solved"] and not sv["bad"]
            f2 = feats(r, sv)
            used += any(s["uniq"] > 0 for s in sv["stalls"])
            c[kind(f2) - kind(f)] += 1
            d0.append(f["chain"])
            d1.append(f2["chain"])
        n = max(1, len(v))
        print(f"L{k} n={len(v)} 読みの種類の段の変化", {x: f"{round(100 * y / n)}%" for x, y in sorted(c.items())},
              "近道が効いた問題", f"{round(100 * used / n)}%", "連鎖", q(d0, 0), "→", q(d1, 0),
              "線が自分に触れない問題", f"{round(100 * sum(f['touch'] == 0 for _, f in v) / n)}%",
              "自分に触れる線の割合", q([f["touch"] for _, f in v], 2))


def canon(r):
    """丸の置き方を、回転・反転と色の付け替えで正規化したキー。"""
    W, H = r["W"], r["H"]
    best = None
    pts = [((p[0] % W, p[0] // W), (p[-1] % W, p[-1] // W)) for p in r["paths"]]
    for sw in (0, 1):
        for fx in (0, 1):
            for fy in (0, 1):
                def m(t):
                    x, y = t
                    x, y = (W - 1 - x if fx else x), (H - 1 - y if fy else y)
                    return (y, x) if sw else (x, y)
                k = (H if sw else W, tuple(sorted(tuple(sorted((m(a), m(b)))) for a, b in pts)))
                best = k if best is None or k < best else best
    return best


def cmd_near(a):
    """E3: 採る案の問題どうしで、丸の組がどれだけ同じか（回転・反転を含む）。E5: どのレベルにも入らない候補の内訳。"""
    lv = picked(a)
    rows = [r for v in lv.values() for r, _ in v]
    sets = []
    for r in rows:
        W, H = r["W"], r["H"]
        vs = set()
        for fx in (0, 1):
            for fy in (0, 1):
                for sw in ((0, 1) if W == H else (0,)):
                    def m(c):
                        x, y = c % W, c // W
                        x, y = (W - 1 - x if fx else x), (H - 1 - y if fy else y)
                        return (y, x) if sw else (x, y)
                    vs.add(frozenset(frozenset((m(p[0]), m(p[-1]))) for p in r["paths"]))
        sets.append(((W, H), vs))
    best = Counter()
    for i in range(len(rows)):
        for j in range(i):
            if sets[i][0] == sets[j][0]:
                me = next(iter(sets[i][1]))
                n = max(len(me & o) for o in sets[j][1])
                best[len(me) - n if n else 99] += 1
    print("同じ大きさの問題の対で、一致しない丸の組の数（99 は1つも一致しない）", dict(sorted(best.items())))
    out = Counter()
    for r, f in prepare(a):
        if PLANS[a.plan](f) is None:
            k = kind(f)
            lo, hi = BAND[k]
            out["80マスより広い" if f["cells"] > 80 else f"種類{k}で盤面が範囲より{'広い' if f['cells'] > hi else '狭い'}" if not lo <= f["cells"] <= hi else f"種類{k}で回数・深さの条件の外"] += 1
    print("範囲外の内訳", dict(out.most_common()))


def cmd_detail(a):
    lv = picked(a)
    print("件数", {k: len(v) for k, v in lv.items()})
    ms = [("cells", 0), ("K", 0), ("cells_per_line", 1), ("entry", 2), ("stalls", 0), ("dead", 0), ("cut", 0), ("cross", 0), ("neck", 0), ("chain", 0), ("deep", 0),
          ("maxd", 0), ("sumd", 0), ("narrow", 0), ("medk", 1), ("bends", 0), ("detour", 0), ("around", 0), ("touch", 2),
          ("draw_ok", 1), ("draw_n", 1), ("first", 1), ("guess", 0), ("g1", 0)]
    for m, d in ms:
        print(f"{m:15}", " | ".join(q([f[m] for _, f in v if m in f], d) + (f" [{min(f[m] for _, f in v):.{d}f}〜{max(f[m] for _, f in v):.{d}f}]" if v and all(m in f for _, f in v) else "") for v in lv.values()))
    print("推論の種類が現れる問題の割合（行き止まり/切り離し/くびれ/連鎖1段/2段/3段以上、終盤を除く）")
    for k, v in lv.items():
        n = max(1, len(v))
        g = lambda t: sum(any(t(s) for s in r["sv"]["stalls"] if s["open"] > ENDGAME) for r, _ in v)
        print(f"  L{k}", "/".join(f"{round(100 * x / n)}%" for x in (
            g(lambda s: s["tier"] == "dead"), g(lambda s: s["tier"] == "cut"), g(lambda s: s["tier"] == "neck"),
            g(lambda s: s["d"] == 1), g(lambda s: s["d"] == 2), g(lambda s: s["d"] >= 3))))
    print("レベルの中の順位相関（読みの量 と 作業量）")
    for k, v in lv.items():
        fs = [f for _, f in v]
        print(f"  L{k}", {f"{x}×{y}": round(rank_corr([f[x] for f in fs if x in f and y in f], [f[y] for f in fs if x in f and y in f]), 2)
                          for x, y in (("stalls", "cells"), ("chain", "cells"), ("stalls", "bends"), ("chain", "maxd"), ("chain", "narrow"), ("stalls", "g1" if fs and "g1" in fs[0] else "K"))})
    print("同じ大きさでの分かれ方（連鎖・効く所が少ない手詰まり・guess1 の中央値）")
    by = {}
    for k, v in lv.items():
        for r, f in v:
            by.setdefault((f["cells"], f"{r['W']}x{r['H']}"), {}).setdefault(k, []).append(f)
    med = lambda v, m: statistics.median([f[m] for f in v if m in f] or [-1])
    for c in sorted(by):
        print("  ", c[1], " ".join(f"L{k}:n{len(v)},手詰まり{med(v, 'stalls'):g},連鎖{med(v, 'chain'):g},狭い{med(v, 'narrow'):g},戻し{med(v, 'g1'):g}" for k, v in sorted(by[c].items())))
    keys = Counter(canon(r) for v in lv.values() for r, _ in v)
    print("回転・反転・色の付け替えで重なる問題", sum(x - 1 for x in keys.values()))
    print("生成条件", {f"L{k}": dict(Counter(r["cond"] for r, _ in v).most_common(6)) for k, v in lv.items()})


def grid_text(r, answer=False):
    """盤面を文字の格子で書く。丸は色ごとの英字、answer=True は答えの線の色を小文字で書く。"""
    W, H = r["W"], r["H"]
    c = ["#" if i in r["holes"] else "." for i in range(W * H)]
    for i, p in enumerate(r["paths"]):
        if answer:
            for x in p:
                c[x] = chr(97 + i)
        c[p[0]] = c[p[-1]] = chr(65 + i)
    return ["".join(c[y * W:(y + 1) * W]) for y in range(H)]


def cmd_exact(a):
    """一意性を、読むモデルとは別の解探索で確かめる。"""
    c, nodes = Counter(), []
    for r, _ in prepare(a):
        g = lc.Grid(r["W"], r["H"], r["holes"])
        try:
            s, n = lc.second_solution(g, r["paths"], 200000)
            c["一意" if s is None else "2通り以上"] += 1
            nodes.append(n)
        except lc.Budget:
            c["打ち切り"] += 1
    print(dict(c), "調べた局面", q(nodes, 0), "最大", max(nodes))


def cmd_reps(a):
    """レベルごとの代表（手詰まり・連鎖・最深が中央値に近い）・最も弱い問題・最も強い問題。"""
    for k, v in picked(a).items():
        med = {m: statistics.median([f[m] for _, f in v]) for m in ("stalls", "chain", "maxd", "cells")}
        rep = min(v, key=lambda t: sum(abs(t[1][m] - med[m]) for m in med))
        weak = min(v, key=lambda t: (t[1]["chain"], t[1]["stalls"], -t[1]["entry"]))
        top = max(v, key=lambda t: (t[1]["chain"], t[1]["stalls"]))
        for name, (r, f) in (("代表", rep), ("最も弱い", weak), ("最も強い", top)):
            print(f"L{k} {name} {r['cond']} seed {r['seed']}", {m: f.get(m) for m in ("stalls", "dead", "cut", "cross", "neck", "chain", "maxd", "g1", "guess")}, "入口", round(f["entry"], 2))
            print("  手詰まり", " ".join(s["tier"] + (str(s["d"]) if s["d"] else "") + f":{s['k']}/{s['open']}" for s in r["sv"]["stalls"]))
            for x, y in zip(grid_text(r), grid_text(r, True)):
                print("   ", x, " ", y)


EXPECTED_SOURCE = (
    "seed が 1000000 未満の盤面は line_connect_difficulty_survey.py が作ったもの（条件と seed は各 case の cond・seed。"
    "手直しのある条件「:60」の盤面は、横切りの読みを足す前の版で作った）。1000000 以上の盤面は、製品の生成器が同じ条件と seed で作ったもの")


def cmd_expected(a):
    """採った案の結果を、移植の期待値（検査 F2）に書き出す。各レベル n 問と、どのレベルにも入らない n 問。"""
    fn = PLANS[a.plan]
    lv = {k: [] for k in (1, 2, 3, 4, 5, None)}
    for r, f in prepare(a):
        k = fn(f)
        if len(lv[k]) >= a.n:
            continue
        g = lc.Grid(r["W"], r["H"], r["holes"])
        s, nodes = lc.second_solution(g, r["paths"], 200000)
        assert s is None
        lv[k].append({"cond": r["cond"], "seed": r["seed"], "width": r["W"], "height": r["H"], "level": k or "unlisted",
                      "rows": grid_text(r), "solution": r["paths"], "second_solution_nodes": nodes,
                      "entry": round(r["sv"]["entry"], 6),
                      "stalls": [{x: s[x] for x in ("tier", "d", "k", "open")} for s in r["sv"]["stalls"]],
                      "features": {m: f[m] for m in ("cells", "stalls", "dead", "cut", "cross", "neck", "chain", "deep", "maxd", "around", "uchain")}})
    json.dump({"generator": EXPECTED_SOURCE, "plan": a.plan,
               "endgame": ENDGAME, "bands": {str(k): v for k, v in BAND.items()},
               "cases": [c for v in lv.values() for c in v]}, open(a.out, "w"), ensure_ascii=False, indent=1)
    print({str(k): len(v) for k, v in lv.items()})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("--inp", nargs="+")
    ap.add_argument("--naive", nargs="*")
    ap.add_argument("--plan", default="F")
    ap.add_argument("--cap", type=int, default=99)
    ap.add_argument("--levels", default="1,2,3,4,5", help="variants: 測るレベル")
    ap.add_argument("--only", help="variants: この文字を含む変種だけ")
    ap.add_argument("--out")
    ap.add_argument("--n", type=int, default=10**9)
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
