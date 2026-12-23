#!/usr/bin/env python3
"""戦艦パズル（ゲーム ID fleet-puzzle）の難易度の観点の計測。標準ライブラリだけ。seed は固定。

`/add-puzzle` の調査で、つまみの案 A〜F と盤面の大きさを比べ、決めた案F を検査するために書いた。製品のコードではない。
読むモデルと生成は fleet_puzzle_model.py、決めた案の生成と分類は fleet_puzzle_levels.py。

再現（<D> はこのディレクトリ。1回は長くて約1分。並列は3）:
  python3 <D>/fleet_puzzle_difficulty.py survey --sizes 6 --reps 100 --out v6.jsonl     # 7: 80、8: 40、9: 20、10: 14
  python3 <D>/fleet_puzzle_difficulty.py survey --sizes 10 --reps 10 --caps f3 --out w10.jsonl   # 3手先まで許す
  python3 <D>/fleet_puzzle_difficulty.py compare --inp v6.jsonl v7.jsonl v8.jsonl v9.jsonl v10.jsonl
  python3 <D>/fleet_puzzle_difficulty.py sizes --inp v6.jsonl v7.jsonl v8.jsonl v9.jsonl v10.jsonl w10.jsonl
  python3 <D>/fleet_puzzle_difficulty.py fleetsurvey --sizes 10 --from 1000 --count 60 --out f10.jsonl  # 船の数と広い盤面。6〜8: 100、9〜11: 60、12: 42。範囲を分けてよい
  python3 <D>/fleet_puzzle_difficulty.py fleets --inp f*.jsonl
  python3 <D>/fleet_puzzle_difficulty.py shown --inp v6.jsonl v7.jsonl v8.jsonl v9.jsonl v10.jsonl
  python3 <D>/fleet_puzzle_difficulty.py variants --inp v6.jsonl v7.jsonl v8.jsonl v9.jsonl v10.jsonl
  python3 <D>/fleet_puzzle_difficulty.py naive --inp v6.jsonl v7.jsonl v8.jsonl v9.jsonl v10.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 1 --from 0 --count 2000 --out p1.jsonl   # 2: 1500、3: 1500、4: 600、5: 0から250ずつ3本
  python3 <D>/fleet_puzzle_difficulty.py checks --inp p*.jsonl       # variants・naive も p*.jsonl と --plans F で流す
  python3 <D>/fleet_puzzle_difficulty.py pick --inp p*.jsonl         # 代表・最も弱い・最も強い問題
  python3 <D>/fleet_puzzle_difficulty.py trace '<盤面の文字列>'         # 読みの道筋を盤面で出す
  python3 <D>/fleet_puzzle_difficulty.py exact                       # 解の数え上げを、採点の調査の総当たりと突き合わせる
  python3 <D>/fleet_puzzle_difficulty.py expected --out <D>/fleet_puzzle_difficulty.expected.json
"""
from __future__ import annotations

import argparse
import json
import multiprocessing as mp
import random
import statistics as st
import time
from collections import Counter

from fleet_puzzle_levels import (ENDGAME, FLEETS, LEVELS, LOOK, analyze, candidate, classify, feat, generate,
                                 kinds_count, reading_level)
from fleet_puzzle_model import Contradiction, Puzzle, Solver, bits, count_solutions, geo, kinds_of, make_puzzle, random_ships

SURVEY_FLEETS = {**FLEETS, 8: ((4, 3, 2, 2, 1, 1, 1), *FLEETS[8])}


# 船の数の比較: 採った一覧（FLEETS）の前後に、少ない案と多い案を足す。11×11・12×12 は 10×10 の3種類と密度をそろえた一覧
FEWER = {6: ((3, 2, 1, 1),), 7: ((3, 2, 2, 1, 1),), 8: ((3, 2, 2, 1, 1, 1), (4, 3, 2, 2, 1, 1, 1)),
         9: ((4, 3, 2, 2, 1, 1, 1),), 10: ((4, 3, 3, 2, 2, 1, 1, 1),)}
MORE = {6: ((3, 3, 2, 2, 1, 1, 1),), 7: ((4, 3, 3, 2, 2, 1, 1, 1),), 8: ((4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1),),
        9: ((5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1),), 10: ((5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1),)}
SAME_DENSITY = {11: ((4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1), (5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1),
                     (5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1)),
                12: ((4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1), (5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1),
                     (5, 5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1))}


def one(job):
    n, fleet, cap, start, bias, seed = job
    t = time.perf_counter()
    p, S = make_puzzle(n, n, fleet, random.Random(f"survey/{job}"), cap, start=start, bias=bias)
    ms = round((time.perf_counter() - t) * 1000, 1)
    r = analyze(p)
    assert r.pop("S") == S
    return {"key": p.key(), "size": [n, n], "fleet": p.fleet, "cap": cap, "bias": bias, "start": start > 0,
            "given": len(p.givens), "kinds": kinds_count(p), "zero": sum(c == 0 for c in p.counts), "ms": ms, **r}


def cmd_survey(a):
    n = a.sizes
    jobs = [(n, fl, cap, start, bias, s) for fl in SURVEY_FLEETS[n] for cap in a.caps.split(",")
            for start, bias in ((0, "any"), (0, "ship"), (0, "sea"), (n, "any")) for s in range(a.reps)]
    t = time.time()
    with mp.Pool(3) as pool, open(a.out, "w") as f:
        for r in pool.imap(one, jobs, chunksize=4):
            f.write(json.dumps(r) + "\n")
    print(len(jobs), "件", round(time.time() - t, 1), "秒")


# ---------------------------------------------------------------------------
# 案

GROW = {lv: s["sizes"] for lv, s in LEVELS.items()}


def plan_A(f):
    """読みの種類だけ。一覧が要るかは問わない。"""
    if f["step"] == 0:
        return 2 if f["place"] else 1
    if f["step"] == 1:
        return 4 if f["f1"] else 3 if f["a1"] and not f["f1_all"] else None
    return 5 if f["step"] == 2 and f["two"] else None


def plan_B(f):
    """先読みの回数だけ。"""
    if f["step"] > 2:
        return None
    n = f["look"]
    return 1 if n == 0 else 2 if n <= 1 else 3 if n <= 3 else 4 if n <= 6 else 5


def plan_C(f):
    """先読みの深さだけ: なし（一覧も要らない）・なし（一覧が要る）・1手先・2手先が1〜2回・3回以上。"""
    if f["step"] == 0:
        return 2 if f["need_list"] else 1
    if f["step"] == 1:
        return 3 if f["look"] else None
    return None if f["step"] > 2 or not f["two"] else 4 if f["two"] <= 2 else 5


def plan_D(f):
    """一覧を使う読みの回数だけ。"""
    if f["step"] > 2:
        return None
    return min(5, f["list"] + 1)


def plan_E(f):
    """見せるマスの少なさ × 先読みの有無。"""
    if f["step"] > 2:
        return None
    d = f["given"] / f["size"] ** 2
    if f["step"] == 0:
        return 1 if d >= 0.06 else 2
    if f["step"] == 1:
        return 3 if d >= 0.04 else 4
    return 5 if d < 0.04 else None


def plan_F(f):
    """案A に「どのレベルも一覧が無いと解けない」、L1・L2 は「形も無いと解けない」、L4・L5 の重なり、入口の上限を足す。"""
    return reading_level(f)


PLANS = {"A": plan_A, "B": plan_B, "C": plan_C, "D": plan_D, "E": plan_E, "F": plan_F}


def level(f, plan, sizes=GROW):
    if not f["solved"]:
        return None
    lv = PLANS[plan](f)
    return lv if lv and (sizes is None or f["size"] in sizes[lv]) else None


def pct(xs, ps=(10, 50, 90)):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return "-"
    return "/".join(f"{xs[min(len(xs) - 1, len(xs) * p // 100)]:.3g}" for p in ps)


def spearman(a, b):
    def rank(v):
        o = sorted(range(len(v)), key=v.__getitem__)
        out = [0.0] * len(v)
        i = 0
        while i < len(o):
            j = i
            while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
                j += 1
            for k in range(i, j + 1):
                out[o[k]] = (i + j) / 2
            i = j + 1
        return out
    if len(a) < 3 or len(set(a)) < 2 or len(set(b)) < 2:
        return None
    return round(st.correlation(rank(a), rank(b)), 2)


def load(paths, sea=False):
    """海ばかり見せる候補（bias sea）は、比べるとき以外は外す。"""
    R = [json.loads(x) for p in paths for x in open(p)]
    return [r for r in R if sea or r["bias"] != "sea"]


COLS = ("given", "entry", "look", "two", "list_all", "narrow", "ship")


def table(rows, extra=""):
    """rows: [(レベル, 特徴)]"""
    for L in range(1, 6):
        fs = [f for lv, f in rows if lv == L]
        if not fs:
            print(f"L{L} 0件")
            continue
        print(f"L{L} {len(fs)}件", " ".join(f"{c}={pct([f[c] for f in fs], (0, 10, 50, 90, 100))}" for c in COLS))
        print("    一覧が要る={:.2f} 形が要る={:.2f} 数字と斜めと1手先では解けない={:.2f}".format(
            *(st.mean(f[k] for f in fs) for k in ("need_list", "need_kind", "not_plain"))),
            "要る段", {t: round(st.mean(f[t] > 0 for f in fs), 2) for t in ("shape", "run", "place", "line", "a1", "f1", "two")},
            "先読み×船のマス", spearman([f["look"] for f in fs], [f["ship"] for f in fs]))


def cmd_compare(a):
    R = load(a.inp)
    F = [feat(r) for r in R]
    print("候補", len(R))
    for plan in a.plans.split(","):
        print(f"\n== 案{plan}: {PLANS[plan].__doc__.strip()}")
        rows = [(level(f, plan), f) for f in F]
        table(rows)
        print("その大きさの候補のうち当たる割合", {f"L{L}": round(sum(lv == L for lv, _ in rows) / sum(f["size"] in GROW[L] for f in F), 3) for L in GROW})
        ok = [(lv, f) for lv, f in rows if lv]
        print("順位相関 規模×レベル", spearman([f["size"] for _, f in ok], [lv for lv, _ in ok]),
              "先読み×一覧の読み", spearman([f["look"] for _, f in ok], [f["list"] for _, f in ok]),
              "先読み×見せる割合", spearman([f["look"] for _, f in ok], [f["given"] / f["size"] ** 2 for _, f in ok]))


ASSIGN = {"全部8×8": {L: (8,) for L in range(1, 6)}, "全部10×10": {L: (10,) for L in range(1, 6)},
          "重ねずに広げる": {L: (L + 5,) for L in range(1, 6)}, "1つ重ねて広げる": GROW}


def cmd_sizes(a):
    R = load(a.inp)
    F = [feat(r) for r in R]
    print("== 大きさごと（案によらない。f2 は2手先まで、f3 は3手先まで許した候補）")
    for n, cap in [(n, "f2") for n in range(6, 11)] + [(10, "f3")]:
        v = [(r, f) for r, f in zip(R, F) if f["size"] == n and r["cap"] == cap]
        fs = [f for _, f in v]
        if v:
            print(f"{n}x{n} {cap} {len(v)}件 3手先が要る={st.mean(f['step'] == 3 for f in fs):.2f} 先読み={pct([f['look'] for f in fs], (10, 50, 90, 100))} 2手先={pct([f['two'] for f in fs], (10, 50, 90, 100))}",
                  f"一覧={pct([f['list'] for f in fs])} 見つけにくさ={pct([f['narrow'] for f in fs])}",
                  f"100マスあたりの先読み={st.mean(f['look'] for f in fs) / n / n * 100:.2f} 船のマス={pct([f['ship'] for f in fs], (50,))}",
                  f"見せる数={pct([f['given'] for f in fs])} 先読み×船のマス={spearman([f['look'] for f in fs], [f['ship'] for f in fs])}",
                  f"L5の読みに当たる={st.mean(reading_level(f) == 5 for f in fs):.2f} 生成ms={pct([r['ms'] for r, _ in v])}")
    for name, sizes in ASSIGN.items():
        print(f"== 割り当て {name}")
        rows = [(level(f, "F", sizes), f) for f in F]
        for L in range(1, 6):
            fs = [f for lv, f in rows if lv == L]
            print(f"  L{L} {len(fs)}件", " ".join(f"{c}={pct([f[c] for f in fs])}" for c in ("look", "two", "list", "narrow", "entry")))


def cmd_fleetsurvey(a):
    """船の一覧の比較用の候補。一覧ごとに同じ数だけ、2手先まで許した候補と、その大きさのレベルが使う段の候補を作る。"""
    n = a.sizes
    fleets = SAME_DENSITY.get(n) or (*FEWER[n], *FLEETS[n], *MORE[n])
    caps = sorted({"f2"} | {s["cap"] for s in LEVELS.values() if n in s["sizes"]})
    jobs = [(n, fl, cap, start, bias, s) for s in range(a.lo, a.lo + a.count) for fl in fleets for cap in caps
            for start, bias in ((0, "any"), (0, "ship"), (n, "any"))]
    t = time.time()
    with mp.Pool(a.procs) as pool, open(a.out, "w") as f:
        for r in pool.imap(one, jobs, chunksize=4):
            f.write(json.dumps(r) + "\n")
    print(n, len(jobs), "件", round(time.time() - t, 1), "秒")


def mean_se(xs):
    return f"{st.mean(xs):.2f}±{st.stdev(xs) / len(xs) ** 0.5:.2f}"


def cmd_fleets(a):
    """船の一覧ごとの、読みの重さ（2手先まで許した候補）と、レベルごとの当たる割合。"""
    rows = {}
    for r in load(a.inp):
        rows.setdefault((r["size"][0], tuple(r["fleet"])), []).append((r["cap"], r["ms"], feat(r)))

    def line(name, cells, v):
        fs = [f for cap, _, f in v if cap == "f2"]
        n = fs[0]["size"]
        hit = {f"L{L}": round(st.mean(reading_level(f) == L for f in w), 3) for L, spec in LEVELS.items()
               if n in spec["sizes"] and (w := [f for cap, _, f in v if cap == spec["cap"]])}
        print(f"{name} {cells / n / n:.2f} {len(fs)}件 先読み={pct([f['look'] for f in fs])} 平均{mean_se([f['look'] for f in fs])}",
              f"100マスあたり{mean_se([f['look'] / n / n * 100 for f in fs])} 船のマス1つあたり{st.mean(f['look'] / f['ship'] for f in fs):.3f} 2手先={pct([f['two'] for f in fs])} 平均{mean_se([f['two'] for f in fs])}",
              f"見つけにくさ={pct([f['narrow'] for f in fs])} 見せる数={pct([f['given'] for f in fs])}",
              f"L5の読み={st.mean(reading_level(f) == 5 for f in fs):.3f}",
              "その中の " + " ".join(f"{c}={pct([f[c] for f in fs if reading_level(f) == 5])}" for c in ("look", "two", "narrow")),
              f"生成ms={pct([ms for cap, ms, _ in v if cap == 'f2'])} 当たる割合 {hit}")

    for n in sorted({n for n, _ in rows}):
        kinds = {**{fl: "少ない" for fl in FEWER.get(n, ())}, **{fl: "採用" for fl in FLEETS.get(n, ())},
                 **{fl: "多い" for fl in MORE.get(n, ())}, **{fl: "密度をそろえた" for fl in SAME_DENSITY.get(n, ())}}
        for fl, kind in kinds.items():
            line(f"{n}x{n} {kind} {''.join(map(str, fl))} {sum(fl)}マス", sum(fl), rows[n, fl])
        main = [fl for fl, kind in kinds.items() if kind in ("採用", "密度をそろえた")]
        line(f"{n}x{n} 合計（採用・密度をそろえた）", st.mean(map(sum, main)), [x for fl in main for x in rows[n, fl]])


def cmd_shown(a):
    """最初から見せるマスの数・種類、0 の行と列、船の一覧で、読みがどう変わるか。"""
    R = load(a.inp, sea=True)
    rows = [(level(f, "F"), r, f) for r in R for f in (feat(r),)]
    for name, key in (("見せ方", lambda r, f: r["bias"] + ("+最初に一辺の数" if r["start"] else "")),
                      ("船の一覧", lambda r, f: (f["size"], *r["fleet"])), ("0の行と列", lambda r, f: min(r["zero"], 4))):
        print("==", name)
        for L in range(1, 6):
            d = {}
            for lv, r, f in rows:
                if lv == L:
                    d.setdefault(key(r, f), []).append((r, f))
            for k in sorted(d):
                v = d[k]
                print(f"  L{L} {k} {len(v)}件 海={pct([r['kinds'].get('sea', 0) for r, _ in v])}",
                      " ".join(f"{c}={pct([f[c] for _, f in v])}" for c in ("given", "entry", "look", "two", "list_all", "narrow")))
    print("== レベルの中の順位相関（難しさ: L1・L2 は一覧の読みの回数、L3〜L5 は先読みの回数。海ばかりの候補を除く）")
    for L in range(1, 6):
        v = [(r, f) for lv, r, f in rows if lv == L and r["bias"] != "sea"]
        d = [f["look"] if L > 2 else f["list_all"] for _, f in v]
        print(f"  L{L}", {n: spearman(d, x) for n, x in (
            ("0の行と列", [r["zero"] for r, _ in v]), ("見せる数", [f["given"] for _, f in v]), ("海", [r["kinds"].get("sea", 0) for r, _ in v]),
            ("端", [r["kinds"].get("end", 0) for r, _ in v]), ("途中", [r["kinds"].get("mid", 0) for r, _ in v]),
            ("1マス", [r["kinds"].get("one", 0) for r, _ in v]), ("入口", [f["entry"] for _, f in v]))})


# ---------------------------------------------------------------------------
# 素朴な解き方（検査 D1）


def notice(sv: Solver, S, W):
    """合意した途中の知らせ: くっつき・数字の超過・長すぎ・多すぎ（まわりが全部海の船だけを数える）。"""
    p, g = sv.p, sv.g
    if g.diag(S) & S or any((S & m).bit_count() > k for m, k in zip(g.lines, p.counts)):
        return True
    done = Counter()
    for m in sv.runs(S):
        L = m.bit_count()
        if L > p.fleet[0]:
            return True
        if sv.halo(m) & ~W == 0:
            done[L] += 1
    return any(v > p.fleet.count(L) for L, v in done.items())


def guess_play(p: Puzzle, rng, assist: bool, lister=False, cap=2000):
    """数字・斜め・形だけを読み、止まったら未定のマスに船を当てずっぽうで置く。行き詰まったら戻して海にする。

    lister=True は一覧の読み（run・place・line）もできる人。assist=True は知らせが出たらすぐ戻す。False は数字が足りない・合わないときと、最後に一覧と合わないときに気づく。
    戻り値 (仮置きの数, 戻した数)。
    """
    sv = Solver(p, "shape")
    n = {"put": 0, "undo": 0}
    want = Counter(p.fleet)

    def settle(S, W):
        while True:
            if assist and notice(sv, S, W):
                raise Contradiction
            a, b = sv.basic_once(S, W)
            a, b = sv.shape_once(a, b)
            sv.check(a, b)
            if lister and (a, b) == (S, W):
                left, cand, opened, done = sv.refresh(S, W, sv.cand)
                a, b = sv.run_once(S, W, left, cand, opened)
                a, b, cand = sv.place_once(a, b, left, cand, opened)
                if (a, b) == (S, W):
                    a, b = sv.line_once(S, W, left, cand, done)
            if (a, b) == (S, W):
                return S, W
            S, W = a, b

    def play(S, W):
        while True:
            try:
                S, W = settle(S, W)
            except Contradiction:
                return False
            U = p.g.full & ~S & ~W
            if S.bit_count() == p.total or not U:
                return Counter(m.bit_count() for m in sv.runs(S)) == want
            if n["undo"] >= cap:
                return True
            b = 1 << rng.choice(list(bits(U)))
            n["put"] += 1
            if play(S | b, W):
                return True
            n["undo"] += 1
            W |= b

    play(sv.S, sv.W)
    return n["put"], n["undo"]


PLAYERS = {"知らせあり": (True, False), "知らせなし": (False, False), "知らせあり・一覧も読む": (True, True)}


def naive_one(job):
    key, tries, seed = job
    p = Puzzle.parse(key)
    out = {}
    for name, (assist, lister) in PLAYERS.items():
        out[name] = [guess_play(p, random.Random(f"{seed}/{t}/{key}"), assist, lister) for t in range(tries)]
    # 先読みで止まった所で、答えに無いマスに船を1つ置いたとき、その場で知らせが出る割合
    full = Solver(p)
    full.run()
    sv = Solver(p)
    hit = tot = 0
    while not sv.solved():
        S, W = sv.S, sv.W
        t = sv.step()
        if t in LOOK:
            for i in bits(p.g.full & ~S & ~W & ~full.S):
                tot += 1
                hit += notice(sv, S | 1 << i, W)
    return out, hit, tot


def cmd_naive(a):
    F = [(r, feat(r)) for r in load(a.inp)]
    for plan in a.plans.split(","):
        print(f"== 案{plan}")
        for L in range(1, 6):
            keys = [r["key"] for r, f in F if level(f, plan) == L]
            random.Random(3).shuffle(keys)
            keys = keys[:a.n]
            with mp.Pool(3) as pool:
                rs = pool.map(naive_one, [(k, a.tries, L) for k in keys])
            line = [f"L{L} {len(keys)}問"]
            for name in PLAYERS:
                u = [x[1] for o, _, _ in rs for x in o[name]]
                line.append(f"{name}: 1回目で解けた {st.mean(x == 0 for x in u):.2f} 戻した数 {pct(u, (10, 50, 90, 100))} 10回以内 {st.mean(x <= 10 for x in u):.2f}")
            hit, tot = sum(x[1] for x in rs), sum(x[2] for x in rs)
            line.append(f"先読みの局面で誤りにすぐ知らせが出る {hit / tot:.3f} ({tot})" if tot else "先読みなし")
            print("\n    ".join(line), flush=True)


# ---------------------------------------------------------------------------
# 数え方の変種（検査 A3）


def transpose(p: Puzzle) -> Puzzle:
    turn = dict(zip("LRTBMO~", "TBLRMO~"))
    g = {(i % p.W) * p.H + i // p.W: turn[k] for i, k in p.givens.items()}
    return Puzzle(p.W, p.H, p.fleet, p.counts[p.H:] + p.counts[:p.H], g)


def variant_one(job):
    r, plan = job
    out = {}

    def lv(r2, endgame=ENDGAME):
        return level(feat(r2, endgame), plan)

    out["基準"] = lv(r)
    for e in (4, 8, 10):
        out[f"終盤{e}"] = lv(r, e)
    p = Puzzle.parse(r["key"])

    def redo(sv):
        assert sv.run()
        return {**r, "stalls": [(s["tier"], s["und"], s["cells"], s["hits"]) for s in sv.stalls]}

    for k in range(3):
        out[f"1つずつ{k}"] = lv(redo(Solver(p, one_by_one=k)))
    out["転置"] = lv({**r, **{k: v for k, v in analyze(transpose(p)).items() if k != "S"}})
    return out


def cmd_variants(a):
    R = [(r, feat(r)) for r in load(a.inp)]
    for plan in a.plans.split(","):
        pool_ = [r for r, f in R if level(f, plan)]
        random.Random(5).shuffle(pool_)
        by = {L: [r for r in pool_ if level(feat(r), plan) == L][:a.n] for L in range(1, 6)}
        jobs = [(r, plan) for v in by.values() for r in v]
        with mp.Pool(3) as pool:
            rs = pool.map(variant_one, jobs)
        print(f"== 案{plan} {len(jobs)}問")
        for v in rs[0]:
            if v == "基準":
                continue
            moved = Counter((o["基準"], o[v]) for o in rs if o["基準"] != o[v])
            print(f"{v}: 変わった {sum(moved.values()) / len(rs):.3f}", {f"L{a_}→{'外' if b is None else f'L{b}'}": n for (a_, b), n in sorted(moved.items(), key=str)})



# ---------------------------------------------------------------------------
# 決めた案の検査


def turns(p: Puzzle):
    """回転・反転した8通りの盤面の文字列。"""
    q = p
    for _ in range(4):
        yield q.key()
        t = transpose(q)
        yield t.key()
        # 転置してから左右を反転すると90度の回転になる
        W = t.W
        turn = dict(zip("LRTBMO~", "RLTBMO~"))
        q = Puzzle(t.H, W, t.fleet, t.counts[:t.H] + t.counts[t.H:][::-1],
                   {i // W * W + W - 1 - i % W: turn[k] for i, k in t.givens.items()})


def exact_one(key):
    n, nodes, cut, found = count_solutions(Puzzle.parse(key))
    return n, nodes, cut, next(iter(found), None)


def cmd_checks(a):
    Q = load(a.inp)
    print("状態", {L: dict(Counter((q["status"], q["reason"] or q["level"]) for q in Q if q["want"] == L)) for L in range(1, 6)})
    for L in range(1, 6):
        v = [q for q in Q if q["want"] == L]
        ms = [q["ms"] for q in v]
        hit = sum(q["level"] == L for q in v)
        print(f"L{L} 候補 {len(v)} 当たり {hit} ({hit / len(v):.3f}) 1候補ms={pct(ms, (50, 95, 100))} 1問あたり {sum(ms) / max(hit, 1) / 1000:.2f}秒")
        cond = Counter((q["size"][0], "".join(map(str, q["fleet"])), q["bias"], q["start"]) for q in v if q["level"] == L)
        allc = {(q["size"][0], "".join(map(str, q["fleet"])), q["bias"], q["start"]) for q in v}
        print("   条件ごとの当たり 最小/最大", min(cond[c] for c in allc), max(cond.values()), "条件数", len(allc))
    ok = [q for q in Q if q["level"] == q["want"]]
    table([(q["level"], q["f"]) for q in ok])
    print("規模×レベル", spearman([q["f"]["size"] for q in ok], [q["level"] for q in ok]))
    for L in range(1, 6):
        v = [q for q in ok if q["level"] == L]
        d = [q["f"]["look"] if L > 2 else q["f"]["list_all"] for q in v]
        print(f"L{L} 相関 船のマス {spearman(d, [q['f']['ship'] for q in v])} 空いているマス {spearman(d, [q['size'][0] ** 2 - q['given'] for q in v])}",
              "見せる海", pct([q["kinds"].get("sea", 0) for q in v]), "0の行と列", pct([q["zero"] for q in v]),
              "2手先で止まった回数", Counter(s[0] for q in v for s in q["stalls"] if s[0] in ("a2", "f2")))
        for n in LEVELS[L]["sizes"]:
            for fl in FLEETS[n]:
                w = [q["f"] for q in v if q["size"][0] == n and tuple(q["fleet"]) == fl]
                print(f"   {n}x{n} {fl} {len(w)}件 密度 {sum(fl) / n / n:.2f}", " ".join(f"{c}={pct([f[c] for f in w])}" for c in ("look", "two", "list_all", "narrow", "entry")))
    print("同じ大きさでの隣のレベル（B2）")
    for n, pair in ((7, (1, 2)), (8, (2, 3)), (9, (3, 4)), (10, (4, 5))):
        for L in pair:
            w = [q["f"] for q in ok if q["level"] == L and q["size"][0] == n]
            print(f"   {n}x{n} L{L} {len(w)}件", " ".join(f"{c}={pct([f[c] for f in w])}" for c in ("list_all", "look", "two", "narrow", "entry")))
    keys = Counter(min(turns(Puzzle.parse(q["key"]))) for q in ok)
    layout = Counter((tuple(q["size"]), q["ship"]) for q in ok)
    print("回転・反転でそろえた重複", sum(v - 1 for v in keys.values()), "同じ配置", sum(v - 1 for v in layout.values()), "/", len(ok))
    with mp.Pool(3) as pool:
        ex = pool.map(exact_one, [q["key"] for q in ok], chunksize=8)
    print("解の数え上げ: 1つでない", sum(e[0] != 1 for e in ex), "打ち切り", sum(e[2] for e in ex), "答えが違う",
          sum(e[3] != q["ship"] for e, q in zip(ex, ok)), "節の数の最大", max(e[1] for e in ex))


def picture(p: Puzzle, S=0, W=0):
    """数字つきの盤面。見せるマスは種類の文字、読みで決まった船は #、海は -。"""
    rows = ["    " + " ".join(map(str, p.counts[p.H:]))]
    for r in range(p.H):
        cells = (p.givens.get(i, "#" if S >> i & 1 else "-" if W >> i & 1 else ".") for i in range(r * p.W, (r + 1) * p.W))
        rows.append(f"  {p.counts[r]} " + " ".join(cells))
    return "\n".join(rows)


def cmd_pick(a):
    """レベルごとの代表（特徴が中央値に近い）、いちばん弱い・強い問題。"""
    Q = load(a.inp)
    cols = ("look", "two", "list_all", "entry", "given")
    for L in range(1, 6):
        v = [q for q in Q if q["level"] == L == q["want"]]
        hard = (lambda q: (q["f"]["two"], q["f"]["look"], q["f"]["list_all"])) if L > 2 else (lambda q: (q["f"]["list"], q["f"]["list_all"], -q["f"]["entry"]))
        mid = {c: st.median(q["f"][c] for q in v) for c in cols}
        rep = min(v, key=lambda q: (sum(abs(q["f"][c] - mid[c]) / (st.pstdev([x["f"][c] for x in v]) or 1) for c in cols), q["index"]))
        for name, q in (("代表", rep), ("最も弱い", min(v, key=hard)), ("最も強い", max(v, key=hard))):
            print(f"L{L} {name} 候補{q['index']} {q['key']}", {c: q["f"][c] for c in (*cols, "narrow")})


def cmd_trace(a):
    """1問を読むモデルで解き、止まるたびに盤面と使った段を出す。"""
    p = Puzzle.parse(a.key)
    print("船", p.fleet)
    print(picture(p))
    sv = Solver(p)
    while not sv.solved():
        S, W = sv.S, sv.W
        t = sv.step()
        if t is None:
            print("止まった")
            break
        if t != "basic":
            new = [f"{'船' if sv.S >> i & 1 else '海'}({i // p.W + 1}行{i % p.W + 1}列)" for i in bits((sv.S | sv.W) & ~(S | W))]
            print(f"-- 未定 {sv.stalls[-1]['und']}\n{picture(p, S, W)}\n{t}: {' '.join(new)}")
    print(picture(p, sv.S, p.g.full & ~sv.S))


def cmd_exact(a):
    import contextlib
    import io
    with contextlib.redirect_stdout(io.StringIO()):
        import fleet_puzzle_scoring as sc  # 採点の調査の総当たり（読むモデルを使わない別の実装）
    n = multi = 0
    for N, F, ks, reps in ((5, (3, 2, 1, 1), (0, 1, 2), 60), (6, (3, 2, 2, 1, 1, 1), (0, 1, 2, 3), 60), (7, (4, 3, 2, 2, 1, 1), (2, 3), 15)):
        for k in ks:
            for sd in range(reps):
                rng = random.Random(f"exact/{N}/{k}/{sd}")
                ships, S = random_ships(N, N, F, rng)
                cnt = [(S & m).bit_count() for m in geo(N, N, max(F)).lines]
                kd = {i: c for s in ships for i, c in kinds_of(s)}
                p = Puzzle(N, N, F, cnt, {i: kd.get(i, "~") for i in rng.sample(range(N * N), k)})
                _, _, cut, sols = count_solutions(p, 10**9, 10**7)
                ref = set()
                for s in sc.solutions(N, list(p.fleet), cnt[:N], cnt[N:], {}, 10**9, 10**8):
                    m = sum(1 << (r * N + c) for r, c in s)
                    if all(shape_at(m, i, N) == kk for i, kk in p.givens.items()):
                        ref.add(m)
                assert not cut and ref == sols
                sv = Solver(p)
                sv.run()
                assert all(sv.S & ~s == 0 and sv.W & s == 0 for s in sols)  # 読みはどの答えでも成り立つ
                n += 1
                multi += len(sols) > 1
    print("一致", n, "うち答えが2つ以上", multi)


def shape_at(m, i, N):
    if not m >> i & 1:
        return "~"
    r, c = divmod(i, N)
    u, d, l, ri = (0 <= y < N and 0 <= x < N and m >> (y * N + x) & 1 for y, x in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)))
    if not (u or d or l or ri):
        return "O"
    if u and d or l and ri:
        return "M"
    return "L" if ri else "R" if l else "T" if d else "B"


def cmd_expected(a):
    out = {"note": "移植の期待値（検査 F2）。key の盤面を分析・分類・数え上げした結果。Python の乱数に依るので生成は突き合わせない",
           "endgame": ENDGAME, "levels": LEVELS, "fleets": FLEETS, "cases": []}

    def add(key, why):
        p = Puzzle.parse(key)
        c = classify(p)
        n, nodes, cut, found = count_solutions(p)
        case = {"why": why, "key": key, "solutions": n, "nodes": nodes, "cut": cut, "status": c["status"], "reason": c["reason"],
                "level": c["level"], "stalls": c["stalls"], "features": c["f"]}
        if n == 1:
            case["ships"] = [i for i in bits(next(iter(found)))]
        out["cases"].append(case)

    for L in LEVELS:
        i = 0
        for _ in range(8):
            q = generate(L, i)
            add(q["key"], f"L{L} 候補 {q['index']}")
            i = q["index"] + 1
        miss = [q for q in (candidate(L, j) for j in range(12)) if q["level"] != L][:3]
        for q in miss:
            add(q["key"], f"L{L} に当たらない候補 {q['index']}")
    rng = random.Random("expected/other")  # 3手先が要る・読むモデルが止まる・答えが2つ以上
    got = Counter()
    while min(got[k] for k in ("requires-trial", "unsupported", "invalid")) < 3:
        n, fl = 7, FLEETS[7][0]
        if got["requires-trial"] < 3:
            p, _ = make_puzzle(n, n, fl, rng, "f3")
        else:
            ships, S = random_ships(n, n, fl, rng)
            kd = {i: k for s in ships for i, k in kinds_of(s)}
            p = Puzzle(n, n, fl, [(S & m).bit_count() for m in geo(n, n, 4).lines], {i: kd.get(i, "~") for i in rng.sample(range(n * n), rng.randint(0, 2))})
        c = classify(p)
        k = c["reason"] if c["reason"] == "requires-trial" else c["status"]
        if k in ("requires-trial", "unsupported", "invalid") and got[k] < 3:
            got[k] += 1
            add(p.key(), k)
    with open(a.out, "w") as f:
        f.write("{\n" + ",\n".join(f' "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in out.items() if k != "cases"))
        f.write(',\n "cases": [\n  ' + ",\n  ".join(json.dumps(c, ensure_ascii=False) for c in out["cases"]) + "\n ]\n}\n")
    print(len(out["cases"]), "件", dict(Counter(c["status"] for c in out["cases"])))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("survey")
    s.add_argument("--sizes", type=int, required=True)
    s.add_argument("--caps", default="place,f1,f2")
    s.add_argument("--reps", type=int, default=10)
    s.add_argument("--out", required=True)
    s.set_defaults(fn=cmd_survey)
    s = sp.add_parser("fleetsurvey")
    s.add_argument("--sizes", type=int, required=True)
    s.add_argument("--from", dest="lo", type=int, default=1000)
    s.add_argument("--count", type=int, default=50)
    s.add_argument("--procs", type=int, default=3)
    s.add_argument("--out", required=True)
    s.set_defaults(fn=cmd_fleetsurvey)
    for name, fn in (("fleets", cmd_fleets), ("compare", cmd_compare), ("sizes", cmd_sizes), ("shown", cmd_shown), ("naive", cmd_naive),
                     ("variants", cmd_variants), ("checks", cmd_checks), ("pick", cmd_pick)):
        s = sp.add_parser(name)
        s.add_argument("--inp", nargs="+", required=True)
        s.add_argument("--plans", default="A,B,C,D,E,F")
        s.add_argument("--n", type=int, default=40)
        s.add_argument("--tries", type=int, default=3)
        s.set_defaults(fn=fn)
    sp.add_parser("exact").set_defaults(fn=cmd_exact)
    s = sp.add_parser("trace")
    s.add_argument("key")
    s.set_defaults(fn=cmd_trace)
    s = sp.add_parser("expected")
    s.add_argument("--out", required=True)
    s.set_defaults(fn=cmd_expected)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
