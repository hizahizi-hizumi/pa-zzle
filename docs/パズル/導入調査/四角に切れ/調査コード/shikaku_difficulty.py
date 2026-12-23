#!/usr/bin/env python3
"""四角に切れ（ゲーム ID shikaku）の難易度の観点の調査コード。

難易度のつまみの案を比べるために書いた。標準ライブラリだけを使い、seed を固定する。製品のコードではない。

盤面は H 行 W 列、マスの番号は r*W+c、数字は {マス: 数} で表す。四角はマスのビットマスクで持つ。

読みの段（下の段を使い切ってから次を当てる。段の中では盤面全体へ同時に当てる）:
  K   置き方が1つに決まった数字の四角を置く（重なる置き方が消える）
  I   どう置いても入るマス: ある数字の残りの置き方すべてに入るマスは、その数字のもの
  U   1つの数字からしか届かないマスは、その数字のもの
  k0  この置き方だと、別の数字の置き方が1つも無くなる（四角どうしの性質から I と同じ強さ。資料 §2.2。実測でも 0 回）
  l0  この置き方だと、どの数字からも届かないマスが残る（U を含む、より広い読み）
  c1  仮に置いて K・I・U を1回進めると行き詰まる（2手先）
  c2  同じく2回進めると行き詰まる（3手先）

先読みは l0・c1・c2 を指す。難易度の案は level()、採った案は J（ADOPTED）、盤面の範囲は SIZES["tall"]。

コマンド（<F> はこのファイル。出力の JSON は手元の一時ディレクトリに置く）:
  python3 <F> survey --out s1.jsonl --reps 200                                                    # 盤面 7×7〜12×12・数の選び方5通り
  python3 <F> survey --out small.jsonl --sizes 7x7,8x8,9x9 --profs mid,big,huge --reps 1000 --seed0 10000
  python3 <F> survey --out big.jsonl --sizes 10x10,10x12 --profs mid,big,huge --reps 1500 --seed0 10000
  python3 <F> survey --out xl.jsonl --sizes 10x14,12x12 --profs mid,big,huge --reps 700 --seed0 10000
  python3 <F> survey --out mid.jsonl --sizes 8x8,9x9 --profs mid,big,huge --reps 4000 --seed0 30000
  python3 <F> deep --out L5.jsonl --start 0 --count 62400                                         # L5 の候補。62400・124800 からも続ける
  python3 <F> compare --inp small.jsonl big.jsonl --board tall --plans J --full --dump d_J.json   # 案 A〜G・I・J
  python3 <F> alternatives --inp mid.jsonl --deep L5.jsonl --out alt.json                         # L3 と L5 の分け方。naive --dump alt.json で D1
  python3 <F> variants --dump d_E.json --plan E --board tall --per 60                             # A3
  python3 <F> naive --dump d_E.json --per 40 --how single,basic                                   # D1
  python3 <F> climb --out cl.jsonl --sizes 10x10 --profs mid,big --reps 20 --steps 1500           # D2
  python3 <F> hide --inp big.jsonl --n 300                                                        # 数を伏せた数字を足す案
  python3 <F> supply --deep L5.jsonl --out sup.json --per 150                                     # 採った案の供給。以下はこの出力を使う
  python3 <F> check --dump sup.json ; naive --dump sup.json --per 150 ; variants --dump sup.json --plan J --board tall --per 400
  python3 <F> pick --dump sup.json ; show --seeds 50167333
  python3 <F> expected --dump sup.json --deep L5.jsonl --out shikaku_difficulty.expected.json
"""
from __future__ import annotations

import argparse
import functools
import json
import random
import statistics
import sys
import time
from multiprocessing import Pool

TIERS = ("K", "I", "U", "k0", "l0", "c1", "c2")
ENDGAME_CLUES = 3  # 置き方が決まっていない数字がこの数以下の先読みは「終盤」として分ける


# ---- 盤面と置き方 ----------------------------------------------------------

@functools.lru_cache(maxsize=None)
def rect_mask(W, r0, c0, h, w):
    row = ((1 << w) - 1) << c0
    m = 0
    for r in range(r0, r0 + h):
        m |= row << (r * W)
    return m


def placements(H, W, clues, hidden=()):
    """数字ごとの置き方（自分の数字だけを含み、数と面積が同じ四角）。hidden は数を伏せた数字（足す要素の案でだけ使う）。"""
    allc = 0
    for p in clues:
        allc |= 1 << p
    out = []
    for p, n in clues.items():
        r, c = divmod(p, W)
        others = allc & ~(1 << p)
        lst = []
        for h in range(1, H + 1):
            if p in hidden:
                ws = range(1, W + 1)
            elif n % h == 0 and n // h <= W:
                ws = (n // h,)
            else:
                continue
            for w in ws:
                for r0 in range(max(0, r - h + 1), min(r, H - h) + 1):
                    for c0 in range(max(0, c - w + 1), min(c, W - w) + 1):
                        m = rect_mask(W, r0, c0, h, w)
                        if not m & others:
                            lst.append(m)
        out.append(lst)
    return out


class Dead(Exception):
    pass


def unions(alive):
    us = []
    for l in alive:
        u = 0
        for m in l:
            u |= m
        us.append(u)
    return us


def owned(alive, full, use):
    """use の読みで、数字ごとに「その数字のもの」と言えるマス。矛盾なら Dead。"""
    n = len(alive)
    own = [0] * n
    for i, l in enumerate(alive):
        if not l:
            raise Dead
        if len(l) == 1:
            own[i] = l[0]
        elif "I" in use:
            a = full
            for m in l:
                a &= m
            own[i] = a
    if "U" in use:
        us = unions(alive)
        one = two = 0
        for u in us:
            two |= one & u
            one |= u
        if one != full:
            raise Dead
        only = one & ~two
        for i in range(n):
            own[i] |= only & us[i]
    return own


def basic_round(alive, full, use):
    own = owned(alive, full, use)
    tot = 0
    for o in own:
        if tot & o:
            raise Dead
        tot |= o
    out = []
    ch = False
    for l, o in zip(alive, own):
        bad = tot & ~o
        if len(l) == 1:
            out.append(l)
            continue
        nl = [m for m in l if m & o == o and not m & bad]
        if not nl:
            raise Dead
        if len(nl) != len(l):
            ch = True
        out.append(nl)
    return out, ch


def place(alive, i, m):
    return [([m] if j == i else [x for x in l if not x & m]) for j, l in enumerate(alive)]


def refuted(alive, full, i, m, kinds, depth, use="KIU"):
    """数字 i を m に置くと行き詰まるか。kinds: k（置き方の無い数字）/ l（届かないマス）。depth: 進める回数。"""
    t = place(alive, i, m)
    if "k" in kinds and any(not l for l in t):
        return True
    if "l" in kinds:
        cov = 0
        for l in t:
            for x in l:
                cov |= x
        if cov != full:
            return True
    if depth:
        try:
            for _ in range(depth):
                t, ch = basic_round(t, full, use)
                cov = 0
                for l in t:
                    for x in l:
                        cov |= x
                if cov != full:
                    return True
                if not ch:
                    break
        except Dead:
            return True
    return False


def look(alive, full, tier, one=False, rng=None):
    kinds, depth = {"k0": ("k", 0), "l0": ("l", 0), "c1": ("kl", 1), "c2": ("kl", 2), "c3": ("kl", 3)}[tier]
    items = [(i, m) for i, l in enumerate(alive) if len(l) > 1 for m in l]
    if one:
        rng.shuffle(items)
    rem = {}
    for i, m in items:
        if refuted(alive, full, i, m, kinds, depth):
            rem.setdefault(i, set()).add(m)
            if one:
                break
    if not rem:
        return alive, 0
    return [([m for m in l if m not in rem[i]] if i in rem else l) for i, l in enumerate(alive)], sum(map(len, rem.values()))


def solve(alive, full, tiers=TIERS, trace=None, one=False, rng=None):
    """段を下から当てる。戻り値 (解けたか, 残りの置き方)。trace に (段, 消えた置き方, 未決の数字, 未決のマス) を足す。"""
    use = "K"
    order = list(tiers)
    while True:
        if all(len(l) == 1 for l in alive):
            tot = 0
            for l in alive:
                if tot & l[0]:
                    return False, alive
                tot |= l[0]
            return tot == full, alive
        done = False
        for t in order:
            if t in "KIU":
                new, ch = basic_round(alive, full, t if t == "K" else "K" + t)
                k = sum(map(len, alive)) - sum(map(len, new)) if ch else 0
            else:
                new, k = look(alive, full, t, one, rng)
            if k:
                if trace is not None:
                    und = sum(len(l) > 1 for l in alive)
                    placed = 0
                    for l in alive:
                        if len(l) == 1:
                            placed |= l[0]
                    trace.append((t, k, und, (full & ~placed).bit_count(), sum(map(len, alive))))
                alive = new
                if any(not l for l in alive):
                    raise Dead
                done = True
                break
        if not done:
            return False, alive


def hold_depths(alive0, full, mode="par"):
    """置いた四角だけを盤面に残し、頭の中の絞り込みは四角を置くたびに忘れるとしたとき、
    次の四角が決まるまでに読みを何回重ねるか。基本の読み（K・I・U）は盤面全体へ同時に1回と数え、
    進まなければ、効くいちばん浅い先読みを1回と数える。先読みを使った区間は負の数で返す。
    mode（数え方の変種）: seq は I を使い切ってから U を当てる。deep は先読みで l0・c1・c2 を同時に当てる。"""
    placed = {}
    out = []
    n = len(alive0)
    while len(placed) < n:
        tot = 0
        for m in placed.values():
            tot |= m
        a = [([placed[i]] if i in placed else [m for m in l if not m & tot]) for i, l in enumerate(alive0)]
        d = 0
        need_look = False
        while True:
            new = [i for i, l in enumerate(a) if len(l) == 1 and i not in placed]
            if new:
                break
            b, ch = basic_round(a, full, "KI" if mode == "seq" else "KIU")
            if not ch and mode == "seq":
                b, ch = basic_round(a, full, "KIU")
            d += 1
            if not ch:
                need_look = True
                for t in ("c2", "c1") if mode == "deep" else ("k0", "l0", "c1", "c2"):
                    b, k = look(a, full, t)
                    if k:
                        break
                else:
                    return None
            a = b
        for i in new:
            placed[i] = a[i][0]
        out.append(-d if need_look else d)
    return out


def deep_batches(alive0, full, tier="c2"):
    """1手先までを使い切ってから、tier の先読みを盤面全体へ同時に当てることを繰り返した回数（終盤を除く）。
    読みは置き方を減らすだけなので、tier までの深さをどの順に使っても、これより少ない回数では解けない（導出）。"""
    tr = []
    solve(alive0, full, ("K", "I", "U", "l0", tier), tr)
    return sum(t[0] == tier and t[2] > ENDGAME_CLUES for t in tr)


# ---- 一意性（読むモデルと別の手順で数える） ----------------------------------

def count_solutions(alive, full, limit=2, node_cap=200000):
    n = len(alive)
    by_cell = {}
    for i, l in enumerate(alive):
        for m in l:
            x = m
            while x:
                b = x & -x
                by_cell.setdefault(b, []).append((i, m))
                x ^= b
    nodes = 0
    found = 0

    def rec(filled, used):
        nonlocal nodes, found
        if filled == full:
            found += 1
            return
        nodes += 1
        if nodes > node_cap:
            raise TimeoutError
        best = None
        x = full & ~filled
        while x:
            b = x & -x
            x ^= b
            opts = [(i, m) for i, m in by_cell.get(b, ()) if not used >> i & 1 and not m & filled]
            if best is None or len(opts) < len(best):
                best = opts
                if len(opts) <= 1:
                    break
        for i, m in best:
            rec(filled | m, used | 1 << i)
            if found >= limit:
                return

    try:
        rec(0, 0)
    except TimeoutError:
        return -1, nodes
    return found, nodes


# ---- 生成 --------------------------------------------------------------------

PROFILES = {
    # 四角の面積の重み。small: 小さい数、mid: 中くらい、big: 置き方の多い大きな数、prime: 細長くしか切れない数を混ぜる
    "small": {2: 2, 3: 4, 4: 5, 5: 3, 6: 4, 8: 1},
    "mid": {3: 2, 4: 4, 5: 2, 6: 5, 8: 4, 9: 2, 10: 1, 12: 1},
    "big": {4: 2, 6: 4, 8: 5, 9: 4, 10: 3, 12: 5, 15: 2, 16: 2},
    "huge": {6: 2, 8: 3, 9: 2, 10: 2, 12: 5, 15: 2, 16: 3, 18: 3, 20: 2, 24: 1},
    "prime": {2: 1, 3: 4, 5: 5, 7: 4, 4: 2, 6: 2, 8: 1},
}


def partition(H, W, prof, rng, tries=60):
    """空いている隣が最も少ないマスから、そのマスを含む四角を重みで選んで敷き詰める。面積1は作らない。"""
    full = (1 << (H * W)) - 1
    ws = PROFILES[prof]
    for _ in range(tries):
        free = full
        rects = []
        ok = True
        while free:
            best = None
            for p in range(H * W):
                if not free >> p & 1:
                    continue
                r, c = divmod(p, W)
                k = (r > 0 and free >> (p - W) & 1) + (r < H - 1 and free >> (p + W) & 1) + \
                    (c > 0 and free >> (p - 1) & 1) + (c < W - 1 and free >> (p + 1) & 1)
                key = (k, rng.random())
                if best is None or key < best[0]:
                    best = (key, p)
            p = best[1]
            r, c = divmod(p, W)
            opts = []
            wts = []
            for n, wt in ws.items():
                for h in range(1, H + 1):
                    if n % h or n // h > W:
                        continue
                    w = n // h
                    asp = max(h, w) / min(h, w)
                    f = 0.35 if min(h, w) == 1 and n >= 5 and prof != "prime" else (0.6 if asp >= 4 else 1.0)
                    for r0 in range(max(0, r - h + 1), min(r, H - h) + 1):
                        for c0 in range(max(0, c - w + 1), min(c, W - w) + 1):
                            m = rect_mask(W, r0, c0, h, w)
                            if m & ~free == 0:
                                opts.append(m)
                                wts.append(wt * f / n)
            if not opts:
                ok = False
                break
            m = rng.choices(opts, wts)[0]
            rects.append(m)
            free &= ~m
        if ok:
            return rects
    return None


def rand_cell(m, rng):
    k = rng.randrange(m.bit_count())
    while k:
        m &= m - 1
        k -= 1
    return (m & -m).bit_length() - 1


CAP = {"any": TIERS, "l0": TIERS[:5], "k0": TIERS[:4], "basic": TIERS[:3]}


def generate(H, W, prof, seed, repair=25, cap="any"):
    """敷き詰め → 数字の位置を無作為に置く → 読むモデルで残った数字の位置だけ置き直す、を repair 回まで。"""
    rng = random.Random(f"{H}x{W}:{prof}:{cap}:{seed}")
    rects = partition(H, W, prof, rng)
    if rects is None:
        return None, 0
    full = (1 << (H * W)) - 1
    pos = [rand_cell(m, rng) for m in rects]
    for step in range(repair + 1):
        clues = {p: m.bit_count() for p, m in zip(pos, rects)}
        al = placements(H, W, clues)
        try:
            ok, rest = solve(al, full, CAP[cap])
        except Dead:
            raise AssertionError("読みが解を消した")
        if ok:
            assert [l[0] for l in rest] == rects
            return clues, step
        und = [i for i, l in enumerate(rest) if len(l) > 1]
        for i in rng.sample(und, max(1, min(len(und), 2))):
            pos[i] = rand_cell(rects[i], rng)
    return None, repair


# ---- 特徴 --------------------------------------------------------------------

def closure_kind(al, full):
    """どの読みまで許せば解けるか。読みの組ごとの閉包で決めるので、当てる順に依らない。"""
    for name, ts in (("K", "K"), ("KI", "KI"), ("KU", "KU"), ("KIU", "KIU")):
        if solve(al, full, tuple(ts))[0]:
            return name
    for i in range(4, 8):
        if solve(al, full, TIERS[:i])[0]:
            return TIERS[i - 1]
    return "none"


def features(H, W, clues):
    full = (1 << (H * W)) - 1
    al = placements(H, W, clues)
    tr = []
    ok, rest = solve(al, full, TIERS, tr)
    if not ok:
        return {"kind": "none"}
    n = len(al)
    kind = closure_kind(al, full)
    late = [t for t in tr if t[0] in TIERS[3:] and t[2] <= ENDGAME_CLUES]
    main = [t for t in tr if t[0] in TIERS[3:] and t[2] > ENDGAME_CLUES]
    cnt = {t: sum(x[0] == t for x in main) for t in TIERS[3:]}
    ini = [len(l) for l in al]
    r1, _ = basic_round(al, full, "KIU")
    hold = hold_depths(al, full) or [0]
    rects = [l[0] for l in rest]

    def dims(m):
        cols = 0
        rows = 0
        rw = (1 << W) - 1
        for r in range(H):
            x = m >> (r * W) & rw
            if x:
                rows += 1
                cols = x.bit_count()
        return rows, cols
    ds = [dims(m) for m in rects]
    shape = {}
    for d in ds:
        shape[d] = shape.get(d, 0) + 1
    first = next((i for i, t in enumerate(tr) if t[0] in TIERS[3:]), None)
    left0 = tr[first][3] / (H * W) if first is not None else 0.0
    return {
        "kind": kind, "n": n, "cells": H * W,
        "k0": cnt["k0"], "l0": cnt["l0"], "c1": cnt["c1"], "c2": cnt["c2"],
        "la": len(main), "chain": cnt["c1"] + cnt["c2"], "late": len(late), "lateChain": sum(t[0] in ("c1", "c2") for t in late),
        "I": sum(t[0] == "I" for t in tr), "U": sum(t[0] == "U" for t in tr), "K": sum(t[0] == "K" for t in tr),
        "cand": statistics.fmean(ini), "candMax": max(ini), "wide": sum(x >= 8 for x in ini) / n,
        "single0": sum(x == 1 for x in ini) / n,
        "entry": sum(len(l) == 1 for l in r1) / n,
        "holdMax": max(abs(x) for x in hold), "hold2": sum(abs(x) >= 2 for x in hold), "steps": len(hold),
        "stallLeft": left0,
        "narrow": min((t[1] / t[4] for t in main), default=1.0),
        "area": H * W / n, "areaMax": max(clues.values()),
        "sq2": shape.get((2, 2), 0) / n, "strip": sum(1 in d for d in ds) / n,
        "top": max(shape.values()) / n, "shapes": len(shape),
        "prime": sum(x in (2, 3, 5, 7, 11, 13) for x in clues.values()) / n,
    }


# ---- 天井を測る山登り ------------------------------------------------------------

def climb_one(a):
    """数字の位置の移動と、2つで長方形になる四角の切り直しで、先読みの多い盤を探す（天井 D2 用。供給には使わない）。"""
    H, W, prof, seed, steps = a
    rng = random.Random(f"climb:{H}x{W}:{prof}:{seed}")
    clues = None
    s = seed * 1000
    while clues is None:
        clues, _ = generate(H, W, prof, s)
        s += 1
    full = (1 << (H * W)) - 1
    byrect = [l[0] for l in solve(placements(H, W, clues), full)[1]]
    pos = [next(p for p in clues if m >> p & 1) for m in byrect]

    def score(rects, pos):
        cl = {p: m.bit_count() for p, m in zip(pos, rects)}
        tr = []
        ok, _ = solve(placements(H, W, cl), full, TIERS, tr)
        if not ok:
            return None, cl
        t = [x for x in tr if x[2] > ENDGAME_CLUES]
        c2 = sum(x[0] == "c2" for x in t)
        c = sum(x[0] == "c1" for x in t) + c2
        l0 = sum(x[0] == "l0" for x in t)
        return c * 3 + c2 * 2 + l0, cl

    cur, cl = score(byrect, pos)
    best = (cur, cl)
    t0 = time.time()
    for k in range(steps):
        r2, p2 = list(byrect), list(pos)
        if rng.random() < 0.7:
            i = rng.randrange(len(r2))
            p2[i] = rand_cell(r2[i], rng)
        else:
            i, j = rng.sample(range(len(r2)), 2)
            u = r2[i] | r2[j]
            cs = [divmod(p, W) for p in range(H * W) if u >> p & 1]
            r0, r1 = min(x[0] for x in cs), max(x[0] for x in cs)
            c0, c1 = min(x[1] for x in cs), max(x[1] for x in cs)
            if (r1 - r0 + 1) * (c1 - c0 + 1) != len(cs):
                continue
            h, w = r1 - r0 + 1, c1 - c0 + 1
            cuts = [("h", x) for x in range(1, h)] + [("v", x) for x in range(1, w)]
            d, x = rng.choice(cuts)
            A = rect_mask(W, r0, c0, x, w) if d == "h" else rect_mask(W, r0, c0, h, x)
            B = u & ~A
            if min(A.bit_count(), B.bit_count()) < 2 or max(A.bit_count(), B.bit_count()) > 24:
                continue
            r2[i], r2[j] = A, B
            p2[i], p2[j] = rand_cell(A, rng), rand_cell(B, rng)
        sc, cl = score(r2, p2)
        if sc is None:
            continue
        T = 0.8 * (1 - k / steps) + 0.05
        if sc >= cur or rng.random() < pow(2.718281828, (sc - cur) / T):
            byrect, pos, cur = r2, p2, sc
            if sc > best[0]:
                best = (sc, cl)
    d = {"H": H, "W": W, "prof": prof, "cap": "climb", "seed": seed, "step": 0,
         "clues": [[p, n] for p, n in sorted(best[1].items())]}
    d.update(features(H, W, best[1]))
    d["ms"] = round((time.time() - t0) * 1000)
    return d


def cmd_climb(a):
    jobs = [(H, W, p, s, a.steps) for H, W in parse_sizes(a.sizes) for p in a.profs.split(",") for s in range(a.reps)]
    with Pool(a.procs) as pool, open(a.out, "w") as f:
        for d in pool.imap(climb_one, jobs):
            f.write(json.dumps(d) + "\n")


# ---- 足す要素: 数を伏せた数字「?」（比べるためだけ） ---------------------------------

def hide_one(a):
    """一意に解ける盤の数を、読むモデルで解ける間だけ無作為の順に伏せる。"""
    d, share = a
    H, W = d["H"], d["W"]
    clues = dict(map(tuple, d["clues"]))
    full = (1 << (H * W)) - 1
    rng = random.Random(f"hide:{H}x{W}:{d['prof']}:{d['seed']}")
    hid = set()
    order = sorted(clues)
    rng.shuffle(order)
    for p in order:
        if len(hid) >= share * len(clues):
            break
        try:
            if solve(placements(H, W, clues, hid | {p}), full)[0]:
                hid.add(p)
        except Dead:
            pass
    al = placements(H, W, clues, hid)
    tr = []
    solve(al, full, TIERS, tr)
    return {"kind": closure_kind(al, full), "hid": len(hid), "n": len(clues),
            "la": sum(t[0] in TIERS[3:] and t[2] > ENDGAME_CLUES for t in tr),
            "chain": sum(t[0] in ("c1", "c2") and t[2] > ENDGAME_CLUES for t in tr),
            "cand": statistics.fmean(map(len, al)), "base": d["kind"]}


def cmd_hide(a):
    D = [d for d in load(a.inp) if [d["W"], d["H"]] == [10, 10]][:a.n]
    for share in (0.0, 0.2, 0.4):
        with Pool(a.procs) as pool:
            R = pool.map(hide_one, [(d, share) for d in D], chunksize=2)
        c = {}
        for r in R:
            c[r["kind"]] = c.get(r["kind"], 0) + 1
        print("伏せる割合の目安", share, "件数", len(R), "読み", c, "伏せた数", qs([r["hid"] / r["n"] for r in R]),
              "先読み", qs([r["la"] for r in R]), "2手先以上", qs([r["chain"] for r in R]), "置き方の平均", qs([r["cand"] for r in R]))


# ---- 案の比較 ------------------------------------------------------------------

def load(paths):
    out = []
    for p in paths:
        with open(p) as f:
            out += [json.loads(x) for x in f]
    return [d for d in out if d["kind"] not in ("fail", "none")]


def qs(v, extra=True):
    v = sorted(v)
    if not v:
        return "-"
    t = [v[min(len(v) - 1, int(len(v) * p))] for p in (0.1, 0.5, 0.9)]
    return "/".join(f"{x:.2f}".rstrip("0").rstrip(".") for x in t)


# 規模の許す範囲（横, 縦）。sq: 横10・縦10まで。tall: 横10のまま縦に伸ばす。wide: 横12まで
SIZES = {
    "sq": {1: [(7, 7)], 2: [(7, 7), (8, 8)], 3: [(8, 8), (9, 9)], 4: [(9, 9), (10, 10)], 5: [(10, 10)]},
    "tall": {1: [(7, 7)], 2: [(7, 7), (8, 8)], 3: [(8, 8), (9, 9)], 4: [(9, 9), (10, 10)], 5: [(10, 10), (10, 12)]},
    "tall14": {1: [(7, 7)], 2: [(7, 7), (8, 8)], 3: [(8, 8), (9, 9)], 4: [(9, 9), (10, 10), (10, 12)], 5: [(10, 12), (10, 14)]},
    "wide": {1: [(7, 7)], 2: [(7, 7), (8, 8)], 3: [(8, 8), (9, 9)], 4: [(9, 9), (10, 10)], 5: [(10, 10), (12, 12)]},
}
RANK = {"K": 1, "KI": 2, "KU": 3, "KIU": 3, "k0": 4, "l0": 4, "c1": 5, "c2": 5}
CAND = {1: (0, 5), 2: (3, 7), 3: (4, 99), 4: (5, 99), 5: (5.5, 99)}
COUNT = {1: 8, 2: 8, 3: 10, 4: 11, 5: 12}  # 四角の数の下限（少なすぎて一目で終わる盤を除くためだけの線）
ENTRY = {1: (0.4, 0.85), 2: (0, 0.75), 3: (0, 0.5), 4: (0, 1), 5: (0, 1)}  # 入口: 最初の1回の読みで決まる数字の割合
HOLD_CAP = {4: 9, 5: 16}  # 極端に重い盤を除く、重ねる読みの上限
HOLD = {1: 0, 2: 0, 3: 1, 4: 3, 5: 7}


def plain_ok(d):
    """単調な盤を除く線: 幅1の帯が6割まで、2×2 が25%まで、同じ寸法の四角が35%まで。"""
    return d["strip"] <= 0.6 and d["sq2"] <= 0.25 and d["top"] <= 0.35


ADOPTED = "J"


def rank_kind(d):
    r = RANK[d["kind"]]
    if r == 4 and d["la"] == 0 or r == 5 and d["chain"] == 0:
        return 0  # 先読みが終盤だけ
    return r


def fits(r, d):
    """案E・G の、読みの種類のほかの条件。"""
    if not r or not plain_ok(d) or d["n"] < COUNT[r]:
        return False
    if not CAND[r][0] <= d["cand"] < CAND[r][1] or not ENTRY[r][0] <= d["entry"] <= ENTRY[r][1]:
        return False
    return r < 4 or d["holdMax"] <= HOLD_CAP[r]


def level(plan, d, sizes="sq"):
    ok = [l for l, s in SIZES[sizes].items() if (d["W"], d["H"]) in s]
    r = rank_kind(d)
    la = d["la"]
    if plan == "A":  # 規模だけ（隣と重なる盤は狭い側）
        return ok[0] if ok else 0
    if plan == "B":  # 置き方の多さ（最初の置き方の平均）だけ
        want = 1 + sum(d["cand"] >= x for x in (3, 4.5, 6, 8))
    elif plan == "C":  # 読みの種類
        want = r
    elif plan == "D":  # 四角を1つ置くまでに重ねる読みの回数
        want = 1 + sum(d["holdMax"] >= x for x in (1, 2, 4, 7))
    elif plan == "E":  # 読みの種類 × 置き方の多さの帯 × 単調さの線
        want = r if fits(r, d) else 0
    elif plan == "J":  # 採った案。E の L3 を「I と U の両方が要る」、L5 を「2手先が2回以上要る」に絞る
        want = r if fits(r, d) and not (r == 3 and d["kind"] != "KIU") and not (r == 5 and d["chain"] < 2) else 0
    elif plan == "F":  # 先読みの回数
        want = 1 + sum(la >= x for x in (1, 2, 3, 5))
    elif plan == "G":  # E に、上の2つのレベルで重ねる読みの下限を足す
        want = r if fits(r, d) and d["holdMax"] >= HOLD[r] else 0
    elif plan == "I":  # 入口の狭さ（最初の1回の読みで決まる数字の割合）
        want = 1 + sum(d["entry"] < x for x in (0.6, 0.4, 0.25, 0.12))
    else:
        raise ValueError(plan)
    return want if want in ok else 0


def spearman(a, b):
    def rk(v):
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
    if len(a) < 3 or len(set(a)) == 1 or len(set(b)) == 1:
        return float("nan")
    return statistics.correlation(rk(a), rk(b))


SHOW = ("n", "la", "chain", "l0", "holdMax", "hold2", "cand", "wide", "entry", "narrow", "areaMax", "strip", "sq2", "top", "prime")


def cmd_compare(a):
    D = load(a.inp)
    for plan in a.plans.split(","):
        G = {l: [] for l in range(1, 6)}
        tried = {l: 0 for l in G}
        for d in D:
            for l, s in SIZES[a.board].items():
                tried[l] += (d["W"], d["H"]) in s
            l = level(plan, d, a.board)
            if l:
                G[l].append(d)
        print(f"== 案{plan}（盤面 {a.board}）件数/その規模の候補:", {l: f"{len(g)}/{tried[l]}" for l, g in G.items()})
        for f in SHOW if a.full else ("n", "la", "chain", "holdMax", "cand", "entry", "narrow"):
            print("  %-8s" % f, " | ".join(qs([d[f] for d in G[l]]) for l in G))
        print("   読みの種類", {l: {k: sum(d["kind"] == k for d in g) for k in RANK if any(d["kind"] == k for d in g)} for l, g in G.items()})
        for l in range(1, 5):
            for s in SIZES[a.board][l]:
                if s in SIZES[a.board][l + 1]:
                    x, y = [[d for d in G[k] if (d["W"], d["H"]) == s] for k in (l, l + 1)]
                    print(f"   同じ {s[0]}×{s[1]} L{l}/L{l+1}: 先読み {qs([d['la'] for d in x])} | {qs([d['la'] for d in y])}  重ねる読み {qs([d['holdMax'] for d in x])} | {qs([d['holdMax'] for d in y])}  置き方 {qs([d['cand'] for d in x])} | {qs([d['cand'] for d in y])}")
        allg = [(l, d) for l, g in G.items() for d in g]
        print("   規模とレベルの順位相関 %.2f" % spearman([d["cells"] for _, d in allg], [l for l, _ in allg]))
        for l, g in G.items():
            print(f"   L{l} の中の順位相関  先読み×四角の数 %.2f  重ねる読み×四角の数 %.2f  先読み×置き方 %.2f  先読み×重ねる読み %.2f" % (
                spearman([d["la"] for d in g], [d["n"] for d in g]), spearman([d["holdMax"] for d in g], [d["n"] for d in g]),
                spearman([d["la"] for d in g], [d["cand"] for d in g]), spearman([d["la"] for d in g], [d["holdMax"] for d in g])))
        if a.dump:
            with open(a.dump, "w") as f:
                json.dump({l: g for l, g in G.items()}, f)


# ---- 素朴な解き方（検査 D1） --------------------------------------------------------

def naive(d, how, seed, budget):
    """見えるのは、置いた四角・数に合うか・空いたマスだけ（答えと合っているかは見えない）。
    random: 数字を無作為の順に取り、数に合う四角を置く。置けない数字か、どの四角でも埋められない空きマスができたら最後の1つを戻す
    corner: 左上の空きマスから順に、そこを埋められる四角を置く。無ければ戻す（一度試した置き方は覚えている）
    single: 置き方が1つの数字を置き、止まったら置き方の少ない数字に当てずっぽうで置く
    must:   K・I で進め（届くのは1つ、は使わない）、止まったら当てずっぽうで置く。only は K・U で同じ
    basic:  K・I・U で進め、止まったら当てずっぽうで置く
    shallow: basic と同じだが、覚えられるのは2回分の絞り込みまで（四角を置くたびに忘れる）。人に近い弱い側
    戻り値 (解けたか, 置いた回数, 戻した回数)。"""
    H, W = d["H"], d["W"]
    clues = dict(map(tuple, d["clues"]))
    full = (1 << (H * W)) - 1
    rng = random.Random(f"{how}:{d['seed']}:{seed}")
    al0 = placements(H, W, clues)
    n = len(al0)
    limit = budget * n
    puts = undo = 0
    stack = []  # (直前の状態, 試した (i, m))
    al = al0
    done = set()
    use = {"single": "K", "must": "KI", "only": "KU", "basic": "KIU", "shallow": "KIU"}.get(how)

    def dead(al, done):
        cov = 0
        for l in al:
            if not l:
                return True
            for m in l:
                cov |= m
        return cov != full

    def advance(al, done):
        nonlocal puts
        if use is None:
            return al, done
        if how == "shallow":
            while True:
                t = al  # 盤面から見えるのは置いた四角と、それに重なる置き方が消えることだけ
                new = []
                for r in range(3):
                    new = [i for i, l in enumerate(t) if len(l) == 1 and i not in done]
                    if new or r == 2:
                        break
                    t, ch = basic_round(t, full, "KIU")
                    if not ch:
                        break
                if not new:
                    return al, done
                for i in new:
                    done = done | {i}
                    puts += 1
                    al = place(al, i, t[i][0])
                    if any(not l for l in al):
                        raise Dead
        while True:
            for i, l in enumerate(al):
                if len(l) == 1 and i not in done:
                    done = done | {i}
                    puts += 1
            al, ch = basic_round(al, full, use)
            if not ch:
                return al, done

    state = None
    try:
        al, done = advance(al, frozenset())
    except Dead:
        raise AssertionError
    while True:
        if len(done) == n:
            tot = 0
            for l in al:
                tot |= l[0]
            if tot == full:
                return True, puts, undo
        if puts >= limit:
            return False, puts, undo
        opts = []
        if not dead(al, done):
            if how == "corner":
                tot = 0
                for i in done:
                    tot |= al[i][0]
                e = full & ~tot
                b = e & -e
                opts = [(i, m) for i, l in enumerate(al) if i not in done for m in l if m & b]
            elif how == "random":
                i = rng.choice([i for i in range(n) if i not in done])
                opts = [(i, m) for m in al[i]]
            else:
                k = min(len(l) for i, l in enumerate(al) if i not in done)
                i = rng.choice([i for i, l in enumerate(al) if i not in done and len(l) == k])
                opts = [(i, m) for m in al[i]]
        if opts:
            i, m = rng.choice(opts)
            stack.append((al, done, i, m))
            puts += 1
            na, nd = place(al, i, m), done | {i}
        else:
            na = None
        while True:
            if na is not None:
                try:
                    al, done = advance(na, nd)
                    if not dead(al, done):
                        break
                except Dead:
                    pass
            if not stack:
                return False, puts, undo
            pal, pdone, i, m = stack.pop()
            undo += 1
            if puts + undo >= 4 * limit:
                return False, puts, undo
            na = [([x for x in l if x != m] if j == i else l) for j, l in enumerate(pal)]
            nd = pdone
            if not na[i]:
                na = None


def naive_job(a):
    d, how, s, b = a
    return naive(d, how, s, b)


def cmd_naive(a):
    G = json.load(open(a.dump))
    for how in a.how.split(","):
        for l, g in G.items():
            g = g[:]
            random.Random(7).shuffle(g)
            jobs = [(d, how, s, a.budget) for d in g[:a.per] for s in range(a.tries)]
            with Pool(a.procs) as pool:
                R = pool.map(naive_job, jobs, chunksize=4)
            ok = [r for r in R if r[0]]
            ns = [d["n"] for d in g[:a.per] for _ in range(a.tries)]
            print(f"{how} L{l} 問題 {len(g[:a.per])} 解けた {len(ok)/max(1,len(R)):.2f} 戻しなし {sum(r[0] and r[2]==0 for r in R)/max(1,len(R)):.2f}"
                  f" 戻した回数(全体) {qs([r[2] for r in R])} 置いた回数÷四角の数(解けた) {qs([r[1]/n for r, n in zip(R, ns) if r[0]])}")


# ---- 数え方の変種（検査 A3） ----------------------------------------------------------

def variant_one(a):
    d, plan, board = a
    H, W = d["H"], d["W"]
    clues = dict(map(tuple, d["clues"]))
    full = (1 << (H * W)) - 1
    base = level(plan, d, board)
    out = {}
    # 盤面の転置（正方形だけレベルの盤面の範囲が同じ）
    if H == W:
        t = {(p % W) * W + p // W: n for p, n in clues.items()}
        e = dict(d); e.update(features(W, H, t))
        out["transpose"] = level(plan, e, board)
    t = {H * W - 1 - p: n for p, n in clues.items()}
    e = dict(d); e.update(features(H, W, t))
    out["rot180"] = level(plan, e, board)
    # 先読みの結論を1つずつ当てる
    tr = []
    solve(placements(H, W, clues), full, TIERS, tr, one=True, rng=random.Random(2))
    m = [x for x in tr if x[0] in TIERS[3:] and x[2] > ENDGAME_CLUES]
    e = dict(d); e["la"] = len(m); e["chain"] = sum(x[0] in ("c1", "c2") for x in m)
    out["one"] = level(plan, e, board)
    # 終盤の線
    tr = []
    solve(placements(H, W, clues), full, TIERS, tr)
    for k in (0, 5):
        m = [x for x in tr if x[0] in TIERS[3:] and x[2] > k]
        e = dict(d); e["la"] = len(m); e["chain"] = sum(x[0] in ("c1", "c2") for x in m)
        out[f"endgame{k}"] = level(plan, e, board)
    for mode in ("seq", "deep"):
        h = hold_depths(placements(H, W, clues), full, mode) or [0]
        e = dict(d); e["holdMax"] = max(abs(x) for x in h)
        out["hold_" + mode] = level(plan, e, board)
    # 手詰まりで浅い読みと深い読みを同時に使う（2手先から当てる）
    tr = []
    solve(placements(H, W, clues), full, ("K", "I", "U", "c1", "c2"), tr)
    m = [x for x in tr if x[0] in TIERS[3:] and x[2] > ENDGAME_CLUES]
    e = dict(d); e["la"] = len(m)
    if d["chain"]:
        e["chain"] = len(m)
    out["deepfirst"] = level(plan, e, board)
    # 3手先までを全部同時に当てる
    e = dict(d)
    if d["chain"]:
        e["chain"] = deep_batches(placements(H, W, clues), full)
    out["c2first"] = level(plan, e, board)
    return base, out


def cmd_variants(a):
    G = json.load(open(a.dump))
    P = []
    for l, g in G.items():
        random.Random(3).shuffle(g)
        P += g[:a.per]
    with Pool(a.procs) as pool:
        R = pool.map(variant_one, [(d, a.plan, a.board) for d in P], chunksize=4)
    for v in ("transpose", "rot180", "one", "endgame0", "endgame5", "hold_seq", "hold_deep", "deepfirst", "c2first"):
        ch = {}
        n = 0
        for b, o in R:
            if v in o:
                n += 1
                if o[v] != b:
                    ch[f"L{b}→{o[v]}"] = ch.get(f"L{b}→{o[v]}", 0) + 1
        print(v, f"{sum(ch.values())}/{n}", ch)


# ---- 採った案の供給（検査 E1〜E3） ------------------------------------------------------

LEVEL_PROFS = {1: ("small", "mid", "big"), 2: ("mid", "big"), 3: ("mid", "big", "huge"), 4: ("mid", "big", "huge"), 5: ("mid", "big", "huge")}


def canon(d):
    """回転・反転でそろえたキー。"""
    H, W = d["H"], d["W"]
    pts = [(p // W, p % W, n) for p, n in d["clues"]]
    best = None
    for _ in range(4):
        for m in (pts, [(r, W - 1 - c, n) for r, c, n in pts]):
            k = (H, W, tuple(sorted(m)))
            if best is None or k < best:
                best = k
        pts = [(c, H - 1 - r, n) for r, c, n in pts]
        H, W = W, H
    return best


def supply_job(a):
    l, k = a
    ss = SIZES["tall"][l]
    ps = LEVEL_PROFS[l]
    H, W = ss[k % len(ss)][1], ss[k % len(ss)][0]
    d = survey_one((H, W, ps[k // len(ss) % len(ps)], "any", l * 1000000 + k))
    d["index"] = k
    return d


def cmd_supply(a):
    G = {}
    allk = {}
    with Pool(a.procs) as pool:
        for l in range(1, 5):
            got, seen, cpu, dup, k = [], 0, 0.0, 0, 0
            others = {}
            while len(got) < a.per and k < a.max:
                for d in pool.map(supply_job, [(l, i) for i in range(k, k + 200)], chunksize=10):
                    if len(got) >= a.per:
                        break
                    seen += 1
                    cpu += d["ms"] / 1000
                    v = level(ADOPTED, d, "tall") if d["kind"] not in ("fail", "none") else -1
                    others[v] = others.get(v, 0) + 1
                    if v == l:
                        c = canon(d)
                        if c in allk:
                            dup += 1
                            continue
                        allk[c] = 1
                        got.append(d)
                k += 200
            G[l] = got
            from collections import Counter
            print(f"L{l} {len(got)}問 見た候補 {seen} 候補/問 {seen/max(1,len(got)):.1f} CPU秒/問 {cpu/max(1,len(got)):.2f} 重複 {dup} 分類 {dict(sorted(others.items()))}"
                  f" 盤 {dict(Counter(str(d['W'])+'x'+str(d['H']) for d in got))} 数の選び方 {dict(Counter(d['prof'] for d in got))}")
    # L5 は deep で作った候補から番号の順に採る
    with open(a.deep) as f:
        L = [d for d in map(json.loads, f) if level(ADOPTED, d, "tall") == 5]
    with open(a.deep + ".tot") as f:
        tot = json.load(f)
    G[5] = []
    for d in L:
        c = canon(d)
        if c not in allk:
            allk[c] = 1
            G[5].append(d)
    n, cpu = sum(v[0] for v in tot.values()), sum(v[1] for v in tot.values())
    print(f"L5 {len(G[5])}問 見た候補 {n} 候補/問 {n/len(G[5]):.0f} CPU秒/問 {cpu/len(G[5]):.1f} 重複 {len(L)-len(G[5])}")
    for k, (n, cpu) in tot.items():
        g = [d for d in G[5] if f"{d['W']}x{d['H']}:{d['prof']}" == k]
        print("  ", k, f"候補 {n} 採れた {len(g)} CPU秒/問 {cpu/max(1,len(g)):.1f}")
    with open(a.out, "w") as f:
        json.dump(G, f)


def cmd_alternatives(a):
    """L3 と L5 の分け方の候補を、ほかの条件をそろえて並べる。--out は naive の --dump に渡せる。"""
    R = load([a.inp])
    G = {}
    for s in ((8, 8), (9, 9)):
        S = [d for d in R if (d["W"], d["H"]) == s and d["kind"] in ("KI", "KU", "KIU")]
        for name, r, kind in (("L2=KI", 2, "KI"), ("L3=KU", 3, "KU"), ("L3=KIU", 3, "KIU")):
            G[f"{s[0]}x{s[1]} {name}"] = [d for d in S if d["kind"] == kind and fits(r, d)]
    with open(a.deep) as f:
        E = [d for d in map(json.loads, f) if level("E", d, "tall") == 5]
    G["L5 2手先1回以上"] = E
    G["L5 2手先2回以上"] = [d for d in E if d["chain"] >= 2]
    G["L5 3手先まで同時でも2回以上"] = [d for d in E if d["deep2"] >= 2]
    for k, g in G.items():
        print(k, len(g), {f: qs([d[f] for d in g]) for f in ("n", "la", "chain", "holdMax", "cand", "entry", "narrow")})
    with open(a.out, "w") as f:
        json.dump(G, f)


def rows(d):
    H, W = d["H"], d["W"]
    c = dict(map(tuple, d["clues"]))
    return [" ".join(f"{c.get(r*W+x, '.'):>2}" for x in range(W)) for r in range(H)]


def cmd_pick(a):
    """代表（特徴が中央値に近い）・最弱・最も重い問題。"""
    G = json.load(open(a.dump))
    fs = ("n", "la", "holdMax", "cand", "entry", "strip")
    for l, g in G.items():
        med = {f: statistics.median(d[f] for d in g) for f in fs}
        sd = {f: statistics.pstdev([d[f] for d in g]) or 1 for f in fs}
        dist = lambda d: sum(abs(d[f] - med[f]) / sd[f] for f in fs)
        w = lambda d: (d["chain"], d["la"], d["holdMax"], -d["entry"])
        for name, d in (("代表", min(g, key=dist)), ("最弱", min(g, key=w)), ("最も重い", max(g, key=w))):
            print(f"L{l} {name} index {d['index']} seed {d['seed']} {d['W']}×{d['H']} {d['prof']}", {f: round(d[f], 2) for f in ("n", "la", "chain", "holdMax", "cand", "entry", "strip")}, d["kind"])
            if name == "代表" or l == "5":
                print("\n".join(rows(d)))


def cmd_show(a):
    """supply の seed（レベル×1,000,000＋番号）から盤を作り直して表示する。"""
    for seed in a.seeds.split(","):
        k = int(seed)
        d = deep_one(deep_job(k - DEEP_SEED0)) if k >= DEEP_SEED0 else supply_job((k // 1000000, k % 1000000))
        print(seed, f"{d['W']}×{d['H']} L{level(ADOPTED, d, 'tall')}", {k: round(d[k], 2) for k in ("n", "la", "chain", "holdMax", "cand", "entry")}, d["kind"])
        print("\n".join(rows(d)))


def cmd_check(a):
    """採った案の問題での分布・一意性・推論の種類・近い問題・同じ盤で中央値に近い境界の対。"""
    G = {int(l): g for l, g in json.load(open(a.dump)).items()}
    bad = top = 0
    for g in G.values():
        for d in g:
            H, W = d["H"], d["W"]
            k, nodes = count_solutions(placements(H, W, dict(map(tuple, d["clues"]))), (1 << (H * W)) - 1)
            bad += k != 1
            top = max(top, nodes)
    print("答えが1つでない問題", bad, "解の探索の節点の最大", top)
    for f in ("cells",) + SHOW + ("late",):
        print("%-8s" % f, " | ".join(f"{qs([d[f] for d in g])}（{min(d[f] for d in g):.2g}〜{max(d[f] for d in g):.3g}）" for g in G.values()))
    for l, g in G.items():
        print(f"L{l} 読みが要る割合", {k: round(sum(bool(d[k]) for d in g) / len(g), 2) for k in ("I", "U", "l0", "c1", "c2", "late")},
              "先読み×四角の数 %.2f 先読み×マスの数 %.2f" % tuple(spearman([d["la"] for d in g], [d[k] for d in g]) for k in ("n", "cells")))
    near = 0
    for g in G.values():
        S = [(d["W"], d["H"], set(canon(d)[2])) for d in g]
        near += sum(S[i][:2] == S[j][:2] and len(S[i][2] ^ S[j][2]) <= 4 for i in range(len(S)) for j in range(i))
    print("違う数字が2個以下の組", near)
    print("規模とレベルの順位相関 %.2f" % spearman([d["cells"] for g in G.values() for d in g], [l for l, g in G.items() for _ in g]))
    fs = ("la", "holdMax", "cand", "entry", "n")
    for l in range(1, 5):
        for s in SIZES["tall"][l]:
            if s in SIZES["tall"][l + 1]:
                for k in (l, l + 1):
                    g = [d for d in G[k] if (d["W"], d["H"]) == s]
                    med = {f: statistics.median(d[f] for d in g) for f in fs}
                    sd = {f: statistics.pstdev([d[f] for d in g]) or 1 for f in fs}
                    d = min(g, key=lambda d: sum(abs(d[f] - med[f]) / sd[f] for f in fs))
                    print("境界", s, f"L{k} seed {d['seed']}", {f: round(d[f], 2) for f in fs}, d["kind"])


def cmd_expected(a):
    G = json.load(open(a.dump))
    cases = []
    P = [(l, d) for l, g in G.items() for d in g[:a.per]]
    for s in range(a.other):  # どのレベルにも当たらない盤も含める
        d = survey_one((9, 9, ("small", "mid", "big")[s % 3], "any", 900000 + s))
        if d["kind"] != "fail":
            P.append((level(ADOPTED, d, "tall"), d))
    with open(a.deep) as f:  # 2手先が1回だけの盤（L5 に入らない側の境目）
        P += [(level(ADOPTED, d, "tall"), d) for d in map(json.loads, f) if level("E", d, "tall") == 5 and d["chain"] == 1][:a.edge]
    for l, d in P:
        H, W = d["H"], d["W"]
        full = (1 << (H * W)) - 1
        al = placements(H, W, dict(map(tuple, d["clues"])))
        sols, nodes = count_solutions(al, full)
        tr = []
        ok, rest = solve(al, full, TIERS, tr)
        cases.append({"seed": d["seed"], "width": W, "height": H, "profile": d["prof"], "clues": d["clues"], "level": int(l),
                      "solutions": sols, "exactNodes": nodes, "placementCounts": [len(x) for x in al],
                      "stalls": [{"tier": t[0], "removed": t[1], "openClues": t[2], "openCells": t[3]} for t in tr if t[0] in TIERS[3:]],
                      "holds": hold_depths(al, full),
                      "features": {k: (round(d[k], 6) if isinstance(d[k], float) else d[k]) for k in
                                   ("kind", "n", "la", "l0", "c1", "c2", "holdMax", "hold2", "cand", "wide", "entry", "narrow", "strip", "sq2", "top")}})
    assert all(c["solutions"] == 1 for c in cases)
    with open(a.out, "w") as f:
        json.dump({"generator": "shikaku_difficulty.py expected（案J、盤面 tall）", "endgameClues": ENDGAME_CLUES,
                   "sizes": {str(k): v for k, v in SIZES["tall"].items()}, "candBand": {str(k): v for k, v in CAND.items()},
                   "kinds": {"1": ["K"], "2": ["KI"], "3": ["KIU"], "4": ["l0"], "5": ["c1", "c2"]}, "chainFloor": {"5": 2},
                   "countFloor": COUNT, "entryBand": {str(k): v for k, v in ENTRY.items()}, "holdCap": {str(k): v for k, v in HOLD_CAP.items()}, "cases": cases}, f, ensure_ascii=False, indent=1)
    print(len(cases), "問", "解の数がすべて1")


# ---- コマンド ------------------------------------------------------------------

def survey_one(a):
    H, W, prof, cap, seed = a
    t = time.time()
    clues, step = generate(H, W, prof, seed, cap=cap)
    d = {"H": H, "W": W, "prof": prof, "cap": cap, "seed": seed, "step": step}
    if clues is None:
        d["kind"] = "fail"
    else:
        d["clues"] = [[p, n] for p, n in sorted(clues.items())]
        d.update(features(H, W, clues))
    d["ms"] = round((time.time() - t) * 1000, 1)
    return d


def deep_one(a):
    """2手先が要る盤だけに特徴を付ける（L5 の候補を多く見るため）。"""
    H, W, prof, seed = a
    t = time.process_time()
    clues, step = generate(H, W, prof, seed)
    d = {"H": H, "W": W, "prof": prof, "cap": "any", "seed": seed, "step": step, "kind": "fail"}
    if clues is not None:
        full = (1 << (H * W)) - 1
        al = placements(H, W, clues)
        d["kind"] = "other"
        if not solve(al, full, TIERS[:5])[0]:
            d["clues"] = [[p, n] for p, n in sorted(clues.items())]
            d.update(features(H, W, clues))
            d["deep2"] = deep_batches(al, full)
    d["ms"] = round((time.process_time() - t) * 1000, 1)
    return d


DEEP_SEED0 = 50000000  # 採った案の L5 の候補の seed。番号 k の盤の大きさと数の選び方は deep_job で決まる
DEEP_PROFS = ("big", "mid", "big", "huge")  # 2手先が重なりやすい大きめの数を半分にする


def deep_job(k):
    H, W = ((10, 10), (12, 10))[k % 2]
    return H, W, DEEP_PROFS[k // 2 % 4], DEEP_SEED0 + k


def cmd_deep(a):
    """番号 start から count 個の候補を順に作り、2手先が要る盤だけを追記する。条件ごとの候補の数と CPU 秒を <out>.tot に足す。
    --limit 秒で止まり、次の start を表示する。"""
    t = time.time()
    try:
        with open(a.out + ".tot") as f:
            tot = json.load(f)
    except FileNotFoundError:
        tot = {}
    k = a.start
    with Pool(a.procs) as pool, open(a.out, "a") as f:
        while k < a.start + a.count and time.time() - t < a.limit:
            for d in pool.map(deep_one, [deep_job(i) for i in range(k, k + 1200)], chunksize=20):
                c = tot.setdefault(f"{d['W']}x{d['H']}:{d['prof']}", [0, 0.0])
                c[0] += 1
                c[1] += d["ms"] / 1000
                if "clues" in d:
                    d["index"] = d["seed"] - DEEP_SEED0
                    f.write(json.dumps(d) + "\n")
            k += 1200
            f.flush()
            with open(a.out + ".tot", "w") as g:  # 途中で止められても、書けた所までの数が合うようにする
                json.dump(tot, g)
    print("次の start", k, {k: (n, round(c)) for k, (n, c) in tot.items()})


def parse_sizes(s):
    return [tuple(map(int, reversed(x.split("x")))) for x in s.split(",")]  # 横x縦 → (H, W)


def cmd_survey(a):
    jobs = [(H, W, p, c, s) for s in range(a.seed0, a.seed0 + a.reps) for H, W in parse_sizes(a.sizes)
            for p in a.profs.split(",") for c in a.caps.split(",")]
    t = time.time()
    with Pool(a.procs) as pool, open(a.out, "w") as f:
        for d in pool.imap(survey_one, jobs, chunksize=4):
            f.write(json.dumps(d) + "\n")
    print(len(jobs), "候補", round(time.time() - t, 1), "秒")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("survey")
    p.add_argument("--out", required=True)
    p.add_argument("--sizes", default="7x7,8x8,9x9,10x10,10x12,10x14,12x12", help="横x縦")
    p.add_argument("--profs", default="small,mid,big,huge,prime")
    p.add_argument("--caps", default="any")
    p.add_argument("--reps", type=int, default=20)
    p.add_argument("--seed0", type=int, default=0)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_survey)
    p = sp.add_parser("deep")
    p.add_argument("--out", required=True)
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--count", type=int, default=10 ** 7)
    p.add_argument("--limit", type=float, default=560)
    p.add_argument("--procs", type=int, default=3)
    p.set_defaults(f=cmd_deep)
    p = sp.add_parser("climb")
    p.add_argument("--out", required=True)
    p.add_argument("--sizes", default="10x10")
    p.add_argument("--profs", default="mid,big")
    p.add_argument("--reps", type=int, default=6)
    p.add_argument("--steps", type=int, default=300)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_climb)
    p = sp.add_parser("hide")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--n", type=int, default=100)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_hide)
    p = sp.add_parser("compare")
    p.add_argument("--inp", nargs="+", required=True)
    p.add_argument("--plans", default="A,B,C,D,E,F,G,I")
    p.add_argument("--board", default="sq", choices=list(SIZES))
    p.add_argument("--dump")
    p.add_argument("--full", action="store_true")
    p.set_defaults(f=cmd_compare)
    p = sp.add_parser("naive")
    p.add_argument("--dump", required=True)
    p.add_argument("--how", default="random,corner,single,must,only,shallow,basic")
    p.add_argument("--per", type=int, default=30)
    p.add_argument("--tries", type=int, default=3)
    p.add_argument("--budget", type=int, default=5)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_naive)
    p = sp.add_parser("variants")
    p.add_argument("--dump", required=True)
    p.add_argument("--plan", required=True)
    p.add_argument("--board", default="sq")
    p.add_argument("--per", type=int, default=60)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_variants)
    p = sp.add_parser("alternatives")
    p.add_argument("--inp", required=True)
    p.add_argument("--deep", required=True)
    p.add_argument("--out", required=True)
    p.set_defaults(f=cmd_alternatives)
    p = sp.add_parser("supply")
    p.add_argument("--deep", required=True, help="deep の出力。L5 をここから採る")
    p.add_argument("--out", required=True)
    p.add_argument("--per", type=int, default=100)
    p.add_argument("--max", type=int, default=60000)
    p.add_argument("--procs", type=int, default=2)
    p.set_defaults(f=cmd_supply)
    p = sp.add_parser("pick")
    p.add_argument("--dump", required=True)
    p.set_defaults(f=cmd_pick)
    p = sp.add_parser("show")
    p.add_argument("--seeds", required=True)
    p.set_defaults(f=cmd_show)
    p = sp.add_parser("check")
    p.add_argument("--dump", required=True)
    p.set_defaults(f=cmd_check)
    p = sp.add_parser("expected")
    p.add_argument("--dump", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--deep", required=True, help="deep の出力")
    p.add_argument("--edge", type=int, default=5)
    p.add_argument("--per", type=int, default=8)
    p.add_argument("--other", type=int, default=20)
    p.set_defaults(f=cmd_expected)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
