#!/usr/bin/env python3
"""ぬりかべ 問題供給の調査コード（標準ライブラリだけ）。

導入調査の問題供給の観点で、件数・並び・問題集の大きさと、数字「1」の割合を下げる生成の仕方を比べる。
製品の実装はこのファイルに依存しない（`.claude/rules/research-artifacts.md`）。

難易度の観点の調査コードを import して使い、読むモデル（Reader）と案A の分類（classify("A", ...)）は変えない。

生成の変種（VARIANTS）:
- v1: 難易度の観点の版1 と同じ（make_problem_repaired を写したもの。seed ごとに同じ問題になることを `check` で確かめる）
- guided: 読むモデルが止まったら、別の答えを1つ探し、食い違う所だけを直す。
  数字を「別の答えでは海になる、同じ島のマス」へ動かすのを先に試し、だめなら食い違う所で島を伸ばすか分ける
- nosplit: 版1 の直しから「島を分ける」を除き、数字を動かすと島を伸ばすだけにする
- absorb: 答えの盤面を作った直後に、1マスの島を隣の海へ1マス伸ばしてから版1 と同じに直す
- polish: 版1 で作れた後、1マスの島を隣の海へ1マス伸ばし、読むモデルで解き切れるときだけ残す（磨き。40回まで試す）
- polishkeep: polish で、案A の分類が磨く前と同じままのときだけ残す（レベルを変えない磨き）
- polishkeep2: polishkeep に、1マスの島を海にして消す（海の 2×2 ができないとき）磨きを足したもの
- guided+polish / absorb+polish: 組み合わせ

コマンド:
- check: v1 が難易度の観点の make_problem_repaired と同じ問題を作るか
- gen: 変種で候補を流して JSONL に追記する（途中から再開できる。盤 5 の条件は流さない）
- summary: 変種ごとに、作れた割合・1 の割合・レベル別の件数と収率・時間を出す
- supply: 各レベル N 問をそろえる候補の数と CPU 時間を、測った収率から見積もる
- dups: 回転・反転で同じになる問題の数
- poolsize: 問題集の表し方ごとの JSON と gzip の大きさ（既存ゲームの problem-pool.json と比べる）
- feats: 変種ごと・レベルごとの特徴の分布
- d1 / d1sum: 素朴な解き方（難易度の観点の naive_trial）で解けた割合を変種ごとに比べる
- rank: 当たった候補を何倍か集め、1 の割合の低い順に採ったときの 1 の割合
- fresh: ランダム出題で k 回遊んだ後に次の1問がまだ遊んでいない確率
"""

from __future__ import annotations

import argparse
import glob
import gzip
import json
import os
import random
import sys
import time
from collections import Counter, defaultdict

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import nurikabe_difficulty as nd  # noqa: E402
import nurikabe_difficulty_compare as cmpmod  # noqa: E402

UNK, SEA, ISL = nd.UNK, nd.SEA, nd.ISL


# ---------------------------------------------------------------- 別の答え


def alt_solution(w, h, clues, planted, budget=4000):
    """数字の組に合う答えのうち、planted と違うものを1つ探す。無ければ None、打ち切りなら "timeout"。"""
    rd = nd.Reader(w, h, clues)
    g = rd.g
    nodes = 0

    def full_ok(st):
        cid, comps = rd.comps(st)
        for cp in comps:
            if len(cp["clues"]) != 1 or len(cp["cells"]) != rd.clue[cp["clues"][0]]:
                return False
        try:
            rd.basic_check(st, cid, comps)
        except nd.Contradiction:
            return False
        return True

    def rec(st):
        nonlocal nodes
        nodes += 1
        if nodes > budget:
            raise TimeoutError
        try:
            rd.propagate(st, (1, 2, 3))
        except nd.Contradiction:
            return None
        unk = [x for x in range(g.n) if st[x] == UNK]
        if not unk:
            if st != planted and full_ok(st):
                return list(st)
            return None
        # 答えと違う色を先に試す（別の答えを早く見つける）
        best = None
        for x in unk:
            if any(st[y] == ISL for y in g.nb[x]):
                best = x
                break
        if best is None:
            best = unk[0]
        first = SEA if planted[best] == ISL else ISL
        for v in (first, planted[best]):
            s2 = list(st)
            s2[best] = v
            r = rec(s2)
            if r is not None:
                return r
        return None

    try:
        return rec(rd.initial()), nodes
    except TimeoutError:
        return "timeout", nodes


# ---------------------------------------------------------------- 生成の変種


def absorb_singletons(g, island, cap, rng):
    """1マスの島を、隣の海へ1マス伸ばす（海が切れず、つながる島が cap 以下のとき）。"""
    comps = nd.islands_of(g, island)
    singles = [cells[0] for cells in comps if len(cells) == 1]
    rng.shuffle(singles)
    for s in singles:
        if not island[s]:
            continue
        # まだ1マスか（前の吸収でつながっていないか）
        if any(island[y] for y in g.nb[s]):
            continue
        nbs = [y for y in g.nb[s] if not island[y]]
        rng.shuffle(nbs)
        for y in nbs:
            if nd._merged_size(g, island, y) > cap:
                continue
            if not nd._sea_connected_without(g, island, y):
                continue
            island[y] = True
            break


def _solution(g, island):
    return [ISL if island[i] else SEA for i in range(g.n)]


def polish_ones(g, w, h, island, clues, cap, rng, max_tries, keep_class=None, delete=False):
    """作れた問題の1マスの島を隣の海へ伸ばし、読むモデルで解き切れるときだけ残す。

    keep_class があれば、案A の分類がそれと同じままのときだけ残す（レベルを変えない磨き）。
    delete なら、1マスの島を海にして消す（海の 2×2 ができないとき）のも候補に入れる（伸ばす先を y = -1 と書く）。

    返り値: (island, clues, feats, 試した回数, 残した回数)
    """
    tries = 0
    kept = 0
    feats = None
    failed = set()  # (1マスの島, 伸ばす先) で解き切れなかった組
    while tries < max_tries:
        comps = nd.islands_of(g, island)
        cands = []
        for cells in comps:
            if len(cells) != 1:
                continue
            s = cells[0]
            for y in g.nb[s]:
                if island[y] or (s, y) in failed:
                    continue
                if nd._merged_size(g, island, y) > cap:
                    continue
                if not nd._sea_connected_without(g, island, y):
                    continue
                cands.append((s, y))
            if delete and (s, -1) not in failed:
                island[s] = False
                pool = any(all(not island[z] for z in g.blocks[b]) for b in g.cell_blocks[s])
                island[s] = True
                if not pool:
                    cands.append((s, -1))
        if not cands:
            break
        s, y = rng.choice(sorted(cands))
        tries += 1
        if y >= 0:
            island[y] = True
            new_clues = nd._clues_for(g, island, clues, rng)
        else:
            island[s] = False
            new_clues = {c: v for c, v in clues.items() if c != s}
        rd = nd.Reader(w, h, new_clues)
        f, _ = rd.solve(solution=_solution(g, island))
        if f["status"] == "solved" and (keep_class is None or cmpmod.classify("A", f) == keep_class):
            clues = new_clues
            feats = f
            kept += 1
        else:
            if y >= 0:
                island[y] = False
            else:
                island[s] = True
            failed.add((s, y))
    return island, clues, feats, tries, kept


VARIANTS = {
    # 名前: dict(gen 答えの作り方の版, absorb, guided, p_move, p_split, polish)
    "v1": dict(absorb=False, guided=False, p_move=0.3, p_split=0.4, polish=0),
    "guided": dict(absorb=False, guided=True, p_move=0.3, p_split=0.4, polish=0),
    "nosplit": dict(absorb=False, guided=False, p_move=0.5, p_split=0.0, polish=0),
    "absorb": dict(absorb=True, guided=False, p_move=0.3, p_split=0.4, polish=0),
    "polish": dict(absorb=False, guided=False, p_move=0.3, p_split=0.4, polish=40),
    "polishkeep": dict(absorb=False, guided=False, p_move=0.3, p_split=0.4, polish=40, keep=True),
    "polishkeep2": dict(absorb=False, guided=False, p_move=0.3, p_split=0.4, polish=40, keep=True, delete=True),
    "guided+polish": dict(absorb=False, guided=True, p_move=0.3, p_split=0.4, polish=40),
    "absorb+polish": dict(absorb=True, guided=False, p_move=0.3, p_split=0.4, polish=40),
}


def make_variant(seed, variant, max_iters=40):
    """変種の生成。返り値 (問題 or None, 記録)。v1 は nd.make_problem_repaired と同じ乱数の使い方。"""
    opt = VARIANTS[variant]
    rng = random.Random(seed)
    cond = nd.CONDITIONS[seed % len(nd.CONDITIONS)]
    w, h, cap, grow = cond
    g = nd.geo(w, h)
    info = {"repairs": 0, "alt_calls": 0, "alt_nodes": 0, "alt_timeouts": 0, "alt_none": 0,
            "guided_moves": 0, "polish_tries": 0, "polish_kept": 0}
    island = nd.gen_solution(rng, w, h, cap, grow)
    if island is None:
        return None, info
    if opt["absorb"]:
        absorb_singletons(g, island, cap, rng)
    info["raw_sizes"] = sorted(len(c) for c in nd.islands_of(g, island))
    clues = nd._clues_for(g, island, {}, rng)
    p_move, p_split = opt["p_move"], opt["p_split"]
    solved = None
    for it in range(max_iters + 1):
        sol = _solution(g, island)
        rd = nd.Reader(w, h, clues)
        feats, st = rd.solve(solution=sol, max_tier=6)
        if feats["status"] == "solved":
            info["repairs"] = it
            solved = feats
            break
        if it == max_iters:
            break
        unk = [x for x in range(g.n) if st[x] == UNK]
        comps = nd.islands_of(g, island)
        cid = {}
        for k, cells in enumerate(comps):
            for x in cells:
                cid[x] = k
        if opt["guided"]:
            alt, nodes = alt_solution(w, h, clues, sol)
            info["alt_calls"] += 1
            info["alt_nodes"] += nodes
            if alt == "timeout":
                info["alt_timeouts"] += 1
                alt = None
            elif alt is None:
                info["alt_none"] += 1
            if alt is not None:
                diff = [x for x in range(g.n) if alt[x] != sol[x]]
                # 1) 数字を、別の答えでは海になる同じ島のマスへ動かす（大きさは変えない）
                movable = []
                for x in diff:
                    if island[x] and x not in clues:
                        k = cid[x]
                        movable.append((k, x))
                if movable and rng.random() < 0.8:
                    k, x = rng.choice(sorted(movable))
                    old = [c for c in comps[k] if c in clues][0]
                    del clues[old]
                    clues[x] = len(comps[k])
                    info["guided_moves"] += 1
                    continue
                # 2) 食い違う所で、島を伸ばす（答えの海を島に）か分ける（答えの島を海に）
                unk = diff  # 下の版1 と同じ直しを、食い違うマスに絞って行う
        near = set()
        for x in unk:
            if island[x]:
                near.add(cid[x])
            for y in g.nb[x]:
                if island[y]:
                    near.add(cid[y])
        for _try in range(20):
            op = rng.random()
            if op < p_move and near:
                k = rng.choice(sorted(near))
                cells = comps[k]
                if len(cells) == 1:
                    continue
                old = [c for c in cells if c in clues][0]
                new = rng.choice([c for c in cells if c != old])
                del clues[old]
                clues[new] = len(cells)
                break
            elif op < p_move + p_split:
                xs = [x for x in unk if island[x]]
                if not xs:
                    continue
                x = rng.choice(xs)
                if not any(not island[y] for y in g.nb[x]):
                    continue
                island[x] = False
                pool = any(all(not island[z] for z in g.blocks[b]) for b in g.cell_blocks[x])
                if pool:
                    island[x] = True
                    continue
                clues.pop(x, None)
                clues = nd._clues_for(g, island, clues, rng)
                break
            else:
                xs = [x for x in unk if not island[x]]
                if not xs:
                    continue
                x = rng.choice(xs)
                if nd._merged_size(g, island, x) > cap:
                    continue
                if not nd._sea_connected_without(g, island, x):
                    continue
                island[x] = True
                clues = nd._clues_for(g, island, clues, rng)
                break
    if solved is None:
        info["repairs"] = max_iters
        return None, info
    info["sizes_before_polish"] = sorted(len(c) for c in nd.islands_of(g, island))
    if opt["polish"]:
        keep_class = cmpmod.classify("A", solved) if opt.get("keep") else None
        info["class_before_polish"] = cmpmod.classify("A", solved)
        island, clues, f2, tries, kept = polish_ones(g, w, h, island, clues, cap, rng, opt["polish"], keep_class,
                                                    delete=opt.get("delete", False))
        info["polish_tries"] = tries
        info["polish_kept"] = kept
        if f2 is not None:
            solved = f2
    prob = {"seed": seed, "cond": list(cond), "w": w, "h": h, "clues": dict(clues),
            "solution": _solution(g, island), "feats": solved}
    return prob, info


# ---------------------------------------------------------------- コマンド


def cmd_check(args):
    """v1 が難易度の観点の生成と同じ問題を作るか。"""
    bad = 0
    n = 0
    for seed in range(args.start, args.start + args.count):
        if nd.CONDITIONS[seed % len(nd.CONDITIONS)][0] == 5:
            continue
        a, _ = nd.make_problem_repaired(seed)
        b, _ = make_variant(seed, "v1")
        n += 1
        if (a is None) != (b is None) or (a and (a["clues"] != b["clues"] or a["solution"] != b["solution"])):
            bad += 1
            print("mismatch", seed)
    print(f"checked {n}, mismatch {bad}")


def _done(path):
    if not os.path.exists(path):
        return set()
    with open(path) as f:
        return {json.loads(line)["seed"] for line in f if line.strip()}


def cmd_gen(args):
    done = _done(args.out)
    out = open(args.out, "a")
    t0 = time.time()
    for seed in range(args.start, args.start + args.count):
        if seed in done or seed % args.mod != args.rem:
            continue
        cond = list(nd.CONDITIONS[seed % len(nd.CONDITIONS)])
        if cond[0] == 5:
            continue  # 盤 5 はどのレベルの大きさの範囲にも入らない
        c0 = time.process_time()
        prob, info = make_variant(seed, args.variant)
        sec = round(time.process_time() - c0, 3)
        rec = {"seed": seed, "variant": args.variant, "cond": cond, "gen_sec": sec}
        rec.update({k: v for k, v in info.items()})
        if prob is None:
            rec["state"] = "gen-fail"
        else:
            f = prob["feats"]
            c1 = time.process_time()
            f2, _ = nd.Reader(prob["w"], prob["h"], prob["clues"]).solve()  # 答えなしで解き直す（--verify の時間）
            rec["verify_sec"] = round(time.process_time() - c1, 3)
            assert f2["max_tier"] == f["max_tier"] and f2["rounds"] == f["rounds"], seed
            rec.update(f)
            rec["state"] = "analyzed"
            rec["clues"] = {str(k): v for k, v in sorted(prob["clues"].items())}
            rec["level"] = cmpmod.classify("A", f)
        out.write(json.dumps(rec, ensure_ascii=False) + "\n")
        out.flush()
    out.close()
    print(f"done in {time.time()-t0:.1f}s", file=sys.stderr)


def read_all(paths):
    recs = []
    for p in paths:
        for q in sorted(glob.glob(p)):
            with open(q) as f:
                recs.extend(json.loads(line) for line in f if line.strip())
    return recs


def pct(vals, q):
    return cmpmod.pct(vals, q / 100)


def sizes_of(rec):
    """答えの島の大きさ（数字）の一覧。"""
    return list(rec["clues"].values())


def summarize(recs):
    """変種1つ分の集計。"""
    n = len(recs)
    ok = [r for r in recs if r["state"] == "analyzed"]
    res = {"candidates": n, "made": len(ok), "made_rate": round(len(ok) / n, 3) if n else 0}
    clues = [v for r in ok for v in sizes_of(r)]
    res["ones_share"] = round(sum(1 for v in clues if v == 1) / len(clues), 3) if clues else None
    res["two_share"] = round(sum(1 for v in clues if v == 2) / len(clues), 3) if clues else None
    res["big5_share"] = round(sum(1 for v in clues if v >= 5) / len(clues), 3) if clues else None
    res["mean_clue"] = round(sum(clues) / len(clues), 2) if clues else None
    raw = [v for r in recs if r.get("raw_sizes") for v in r["raw_sizes"]]
    res["raw_ones_share"] = round(sum(1 for v in raw if v == 1) / len(raw), 3) if raw else None
    # レベル別
    lv_count = Counter()
    lv_ones = defaultdict(list)
    lv_onesp = defaultdict(list)
    lv_big = defaultdict(list)
    lv_maxclue = defaultdict(list)
    lv_verify = defaultdict(list)
    out_count = Counter()
    for r in ok:
        lv = r["level"]
        if isinstance(lv, int):
            lv_count[lv] += 1
            cs = sizes_of(r)
            lv_ones[lv].extend(1 if v == 1 else 0 for v in cs)
            lv_onesp[lv].append(sum(1 for v in cs if v == 1) / len(cs))
            lv_big[lv].extend(1 if v >= 5 else 0 for v in cs)
            lv_maxclue[lv].append(max(cs))
            lv_verify[lv].append(r.get("verify_sec", 0))
        else:
            out_count[lv] += 1
    res["levels"] = {}
    tot_sec = sum(r["gen_sec"] for r in recs)
    for lv in range(1, 6):
        lo, hi = cmpmod.SIZE_RANGE[lv]
        den = [r for r in recs if lo <= r["cond"][0] <= hi]
        den_sec = sum(r["gen_sec"] for r in den)
        c = lv_count[lv]
        res["levels"][lv] = {
            "count": c,
            "yield": round(c / len(den), 4) if den else 0,
            "cpu_per_problem": round(den_sec / c, 1) if c else None,
            "ones_share": round(sum(lv_ones[lv]) / len(lv_ones[lv]), 3) if lv_ones[lv] else None,
            "ones_per_problem_p10_50_90": [round(pct(lv_onesp[lv], q), 2) for q in (10, 50, 90)] if lv_onesp[lv] else None,
            "big5_share": round(sum(lv_big[lv]) / len(lv_big[lv]), 3) if lv_big[lv] else None,
            "max_clue_p50_90": [pct(lv_maxclue[lv], q) for q in (50, 90)] if lv_maxclue[lv] else None,
            "verify_sec_mean": round(sum(lv_verify[lv]) / len(lv_verify[lv]), 2) if lv_verify[lv] else None,
        }
    res["out"] = dict(out_count)
    res["cpu_total"] = round(tot_sec, 1)
    # 盤の大きさごとの1候補の時間と作れた割合
    by_w = defaultdict(list)
    for r in recs:
        by_w[r["cond"][0]].append(r)
    res["by_size"] = {}
    for wv in sorted(by_w):
        rs = by_w[wv]
        secs = [r["gen_sec"] for r in rs]
        res["by_size"][wv] = {
            "n": len(rs),
            "made_rate": round(sum(1 for r in rs if r["state"] == "analyzed") / len(rs), 3),
            "sec_p50": round(pct(secs, 50), 2),
            "sec_p95": round(pct(secs, 95), 2),
            "sec_mean": round(sum(secs) / len(secs), 2),
        }
    g = [r for r in recs if r.get("alt_calls")]
    if g:
        res["alt"] = {
            "calls": sum(r["alt_calls"] for r in g),
            "timeouts": sum(r["alt_timeouts"] for r in g),
            "none": sum(r["alt_none"] for r in g),
            "guided_moves": sum(r["guided_moves"] for r in g),
        }
    p = [r for r in ok if r.get("polish_tries")]
    if p:
        res["polish"] = {
            "problems": len(p),
            "tries": sum(r["polish_tries"] for r in p),
            "kept": sum(r["polish_kept"] for r in p),
        }
        before = [v for r in ok for v in r.get("sizes_before_polish", [])]
        res["ones_share_before_polish"] = round(sum(1 for v in before if v == 1) / len(before), 3)
    res["repairs_p50"] = pct([r["repairs"] for r in ok], 50) if ok else None
    return res


def cmd_summary(args):
    recs = read_all(args.inp)
    byv = defaultdict(list)
    for r in recs:
        if args.variants and r["variant"] not in args.variants:
            continue
        if r["seed"] >= args.max_seed:
            continue
        byv[r["variant"]].append(r)
    # 同じ seed の範囲だけで比べる
    common = None
    for v, rs in byv.items():
        s = {r["seed"] for r in rs}
        common = s if common is None else common & s
    print(f"common seeds: {len(common)}")
    out = {}
    for v in sorted(byv):
        rs = [r for r in byv[v] if r["seed"] in common]
        out[v] = summarize(rs)
    if args.json:
        print(json.dumps(out, ensure_ascii=False, indent=1))
        return
    for v, s in out.items():
        print(f"== {v}: made {s['made']}/{s['candidates']} ({s['made_rate']}) raw1 {s['raw_ones_share']} "
              f"ones {s['ones_share']} twos {s['two_share']} big5 {s['big5_share']} mean {s['mean_clue']} "
              f"cpu {s['cpu_total']} repairs_p50 {s['repairs_p50']}")
        if "polish" in s:
            print(f"   polish {s['polish']} ones_before {s['ones_share_before_polish']}")
        if "alt" in s:
            print(f"   alt {s['alt']}")
        for lv, d in s["levels"].items():
            print(f"   L{lv} n={d['count']} yield={d['yield']} cpu/prob={d['cpu_per_problem']} ones={d['ones_share']} "
                  f"ones/prob={d['ones_per_problem_p10_50_90']} big5={d['big5_share']} max={d['max_clue_p50_90']} "
                  f"verify={d['verify_sec_mean']}")
        print(f"   out {s['out']}")
        for wv, d in s["by_size"].items():
            print(f"   w{wv} n={d['n']} made={d['made_rate']} sec p50/p95/mean={d['sec_p50']}/{d['sec_p95']}/{d['sec_mean']}")


def cmd_supply(args):
    """各レベル N 問をそろえる候補の数と CPU 時間を見積もる。

    盤の大きさ s ごとに、1候補の平均 CPU 秒 t_s と、その大きさの候補がレベル L に入る割合 r_{s,L} を測った値から取り、
    大きさごとの候補の数 n_s を、すべての L で sum_s n_s r_{s,L} >= N となる中で sum_s n_s t_s が最小になるように選ぶ
    （小さな線形計画を、大きさごとの候補の数を少しずつ増やす貪欲で近似する）。
    比べる用に、42条件を巡回して全レベルが N に届くまで流す場合も出す。
    """
    recs = [r for r in read_all(args.inp) if r["variant"] == args.variant]
    if args.max_ones is not None:
        for r in recs:
            if r["state"] == "analyzed":
                cs = sizes_of(r)
                if sum(1 for v in cs if v == 1) / len(cs) > args.max_ones:
                    r["level"] = "out:ones"
    by_w = defaultdict(list)
    for r in recs:
        by_w[r["cond"][0]].append(r)
    sizes = sorted(by_w)
    t = {s: sum(r["gen_sec"] for r in by_w[s]) / len(by_w[s]) for s in sizes}
    rate = {s: {lv: sum(1 for r in by_w[s] if r.get("level") == lv) / len(by_w[s]) for lv in range(1, 6)} for s in sizes}
    N = args.n
    for s in sizes:
        print(f"w{s}: t={t[s]:.2f}s rates " + " ".join(f"L{lv}={rate[s][lv]:.3f}" for lv in range(1, 6)))
    # 貪欲: 足りないレベルへの寄与 / 時間 が最も大きい大きさを1単位ずつ足す
    n_s = {s: 0 for s in sizes}
    step = 10
    got = {lv: 0.0 for lv in range(1, 6)}
    while any(got[lv] < N for lv in range(1, 6)):
        best = None
        for s in sizes:
            gain = sum(min(rate[s][lv] * step, max(0.0, N - got[lv])) for lv in range(1, 6))
            if gain <= 0:
                continue
            score = gain / (t[s] * step)
            if best is None or score > best[0]:
                best = (score, s)
        if best is None:
            print("cannot reach")
            return
        s = best[1]
        n_s[s] += step
        for lv in range(1, 6):
            got[lv] += rate[s][lv] * step
    cpu = sum(n_s[s] * t[s] for s in sizes)
    print(f"greedy（時間最小。大きさの混ざり方が寄る）: candidates {sum(n_s.values())} "
          + " ".join(f"w{s}={n_s[s]}" for s in sizes) + f" cpu {cpu/3600:.1f} h (4並列 {cpu/3600/4:.1f} h)")
    print("   got " + " ".join(f"L{lv}={got[lv]:.0f}" for lv in range(1, 6)))
    # 埋まったら止める巡回: 大きさを同じ数ずつ巡回し、その大きさが入りうるレベルがすべて N に届いたら、その大きさを止める。
    # どのレベルも、そのレベルの大きさを同じ数ずつ流した中から埋まるので、レベルの中の大きさの混ざり方は収率どおりになる。
    feeds = {s: [lv for lv in range(1, 6) if rate[s][lv] > 0] for s in sizes}
    fill_k = {}
    for lv in range(1, 6):
        tot = sum(rate[s][lv] for s in sizes)
        fill_k[lv] = N / tot if tot else float("inf")
    run_k = {s: max(fill_k[lv] for lv in feeds[s]) if feeds[s] else 0 for s in sizes}
    cpu3 = sum(run_k[s] * t[s] for s in sizes)
    print("fill（埋まったら止める巡回）: 1つの大きさあたりの候補 " + " ".join(f"w{s}={run_k[s]:.0f}" for s in sizes)
          + f" candidates {sum(run_k.values()):.0f} cpu {cpu3/3600:.1f} h (4並列 {cpu3/3600/4:.1f} h)")
    print("   レベルが埋まる候補の数（1つの大きさあたり） " + " ".join(f"L{lv}={fill_k[lv]:.0f}" for lv in range(1, 6)))


def canon_key(w, h, clues):
    keys = []
    for tt in range(8):
        cl = nd.transform_clues(w, h, clues, tt) if tt else {int(k): v for k, v in clues.items()}
        keys.append(tuple(sorted(cl.items())))
    return (w, h, min(keys))


def cmd_dups(args):
    recs = [r for r in read_all(args.inp) if r["state"] == "analyzed" and isinstance(r.get("level"), int)]
    byv = defaultdict(list)
    for r in recs:
        byv[r["variant"]].append(r)
    for v, rs in sorted(byv.items()):
        c = Counter(canon_key(r["w"], r["h"], r["clues"]) for r in rs)
        d = sum(n - 1 for n in c.values() if n > 1)
        print(f"{v}: problems {len(rs)} duplicate extra {d}")


B36 = "0123456789abcdefghijklmnopqrstuvwxyz"


def encodings(r):
    w, h = r["w"], r["h"]
    clues = {int(k): v for k, v in r["clues"].items()}
    # (a) 盤の行を1文字ずつ（空白は "."、数字は36進1文字）
    grid = "".join(B36[clues[i]] if i in clues else "." for i in range(w * h))
    # (b) 数字だけ: 前の数字からの間隔（36進1文字。36以上は "z" を続ける）と数字（36進1文字）
    s = []
    prev = -1
    for i in sorted(clues):
        gap = i - prev - 1
        while gap >= 35:
            s.append("z")
            gap -= 35
        s.append(B36[gap])
        s.append(B36[clues[i]])
        prev = i
    gaps = "".join(s)
    # (c) [マス, 数字] の組の並び
    pairs = [[i, clues[i]] for i in sorted(clues)]
    return {
        "grid": [w, h, grid],
        "gaps": [w, h, gaps],
        "pairs": [w, h, pairs],
        "gaps+seed": [r["seed"], w, h, gaps],
    }


def cmd_poolsize(args):
    recs = [r for r in read_all(args.inp) if r["state"] == "analyzed" and isinstance(r.get("level"), int)
            and r["variant"] == args.variant]
    # 測った問題は各レベル数十〜百問なので、重複して引くと gzip が効きすぎる。
    # 重複の無い問題だけで1問あたりのバイト数を求め、レベルごとに N 問へ掛けて足す（1問1行、既存ゲームと同じ形）。
    bylv = defaultdict(list)
    seen = set()
    for r in recs:
        k = canon_key(r["w"], r["h"], r["clues"])
        if k in seen:
            continue
        seen.add(k)
        bylv[r["level"]].append(r)
    for name in ("grid", "gaps", "pairs", "gaps+seed"):
        raw_total = 0.0
        ratio_parts = []
        for lv in range(1, 6):
            rs = bylv[lv]
            lines = "\n".join("      " + json.dumps(encodings(r)[name], separators=(",", ":")) + "," for r in rs).encode()
            raw_total += len(lines) / len(rs) * args.n
            ratio_parts.append(lines)
        allb = b"\n".join(ratio_parts)
        gz_total = raw_total * len(gzip.compress(allb, 9)) / len(allb)
        print(f"{name}: 1問1行 {raw_total/1024:.0f} KB gzip {gz_total/1024:.0f} KB "
              f"（各レベル {args.n} 問。重複の無い {sum(len(v) for v in bylv.values())} 問から、レベルごとの1問あたりの"
              f"バイト数と、全部をまとめて圧縮した比で求めた）")
    if args.games_dir:
        for p in sorted(glob.glob(os.path.join(args.games_dir, "*/problem/problem-pool.json"))):
            b = open(p, "rb").read()
            print(f"existing {p.split('/')[-3]}: {len(b)/1024:.0f} KB gzip {len(gzip.compress(b, 9))/1024:.0f} KB")


def cmd_feats(args):
    """変種ごと・レベルごとの特徴（10/50/90）。レベルの中の手応えが変わらないかを見る。"""
    recs = [r for r in read_all(args.inp) if r["state"] == "analyzed" and isinstance(r.get("level"), int)
            and r["seed"] < args.max_seed and (not args.variants or r["variant"] in args.variants)]
    byv = defaultdict(lambda: defaultdict(list))
    for r in recs:
        byv[r["variant"]][r["level"]].append(r)
    keys = ["rounds", "hard_rounds", "entry_ratio", "thin", "unknown0", "clue_count", "mean_clue", "max_clue"]
    for v in sorted(byv):
        print(f"== {v}")
        for lv in range(1, 6):
            rs = byv[v][lv]
            print(f"  L{lv} n={len(rs)} " + " ".join(
                f"{k}={'/'.join(str(pct([r[k] for r in rs], q)) for q in (10, 50, 90))}" for k in keys))


def cmd_d1(args):
    """素朴な解き方（難易度の観点の naive_trial。定石＋試し置きと戻し、上限 3×マス数）を変種の問題に当てる。"""
    recs = [r for r in read_all(args.inp) if r["state"] == "analyzed" and isinstance(r.get("level"), int)
            and r["variant"] == args.variant and r["seed"] % args.mod == args.rem]
    done = _done(args.out)
    out = open(args.out, "a")
    for r in recs:
        if r["seed"] in done:
            continue
        prob = nd.load_problem(r)
        oks = []
        for k in range(args.k):
            ok, paints, undos, guesses = nd.naive_trial(prob, random.Random(r["seed"] * 1009 + 100 + k), cap_factor=3)
            oks.append(ok)
        out.write(json.dumps({"seed": r["seed"], "variant": args.variant, "level": r["level"],
                              "solved": sum(1 for o in oks if o), "k": args.k}) + "\n")
        out.flush()


def cmd_d1sum(args):
    recs = read_all(args.inp)
    byv = defaultdict(lambda: defaultdict(list))
    for r in recs:
        byv[r["variant"]][r["level"]].append(r["solved"] / r["k"])
    for v in sorted(byv):
        print(f"{v}: " + " ".join(
            f"L{lv} n={len(byv[v][lv])} {'/'.join(str(pct(byv[v][lv], q)) for q in (10, 50, 90))}"
            for lv in range(1, 6) if byv[v][lv]))


def cmd_rank(args):
    """そのレベルに当たった候補を factor 倍集め、1 の割合の低い順に 1/factor を採ったときの 1 の割合（橋をかけろの集めて並べる形）。"""
    recs = [r for r in read_all(args.inp) if r["state"] == "analyzed" and isinstance(r.get("level"), int)
            and r["variant"] == args.variant]
    for factor in args.factors:
        parts = []
        for lv in range(1, 6):
            rs = [r for r in recs if r["level"] == lv]
            rs.sort(key=lambda r: (sum(1 for v in sizes_of(r) if v == 1) / len(sizes_of(r)), r["seed"]))
            take = rs[: max(1, round(len(rs) / factor))]
            cs = [v for r in take for v in sizes_of(r)]
            parts.append(f"L{lv} {sum(1 for v in cs if v == 1) / len(cs):.3f}")
        print(f"{args.variant} factor {factor}: " + " ".join(parts))


def cmd_fresh(args):
    for N in (200, 300, 500, 1000):
        print(f"N={N}: " + " ".join(f"k={k}: {(1-1/N)**k:.2f}" for k in (50, 100, 200, 300, 500)))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("check")
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--count", type=int, default=84)
    p.set_defaults(fn=cmd_check)
    p = sub.add_parser("gen")
    p.add_argument("--variant", required=True, choices=sorted(VARIANTS))
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--count", type=int, default=840)
    p.add_argument("--mod", type=int, default=1)
    p.add_argument("--rem", type=int, default=0)
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_gen)
    p = sub.add_parser("summary")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--json", action="store_true")
    p.add_argument("--variants", nargs="*")
    p.add_argument("--max-seed", type=int, default=840)
    p.set_defaults(fn=cmd_summary)
    p = sub.add_parser("supply")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--variant", required=True)
    p.add_argument("--n", type=int, default=500)
    p.add_argument("--max-ones", type=float, default=None)
    p.set_defaults(fn=cmd_supply)
    p = sub.add_parser("dups")
    p.add_argument("--inp", nargs="+", required=True)
    p.set_defaults(fn=cmd_dups)
    p = sub.add_parser("poolsize")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--variant", default="v1")
    p.add_argument("--n", type=int, default=500)
    p.add_argument("--games-dir")
    p.set_defaults(fn=cmd_poolsize)
    p = sub.add_parser("feats")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--variants", nargs="*")
    p.add_argument("--max-seed", type=int, default=840)
    p.set_defaults(fn=cmd_feats)
    p = sub.add_parser("d1")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--variant", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--k", type=int, default=5)
    p.add_argument("--mod", type=int, default=1)
    p.add_argument("--rem", type=int, default=0)
    p.set_defaults(fn=cmd_d1)
    p = sub.add_parser("d1sum")
    p.add_argument("--inp", nargs="+", required=True)
    p.set_defaults(fn=cmd_d1sum)
    p = sub.add_parser("rank")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--variant", required=True)
    p.add_argument("--factors", nargs="+", type=float, default=[1, 1.5, 2, 3])
    p.set_defaults(fn=cmd_rank)
    p = sub.add_parser("fresh")
    p.set_defaults(fn=cmd_fresh)
    args = ap.parse_args()
    if not getattr(args, "fn", None):
        ap.print_help()
        return
    args.fn(args)


if __name__ == "__main__":
    main()
