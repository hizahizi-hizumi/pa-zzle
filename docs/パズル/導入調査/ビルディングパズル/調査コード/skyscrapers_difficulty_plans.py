"""ビルディングパズルの難易度: つまみの案と盤面の大きさを、同じ候補の集まりで比べる。標準ライブラリだけ。

    python3 skyscrapers_difficulty_plans.py pool --out pool.jsonl      候補の集まりを作る（約6分）
    python3 skyscrapers_difficulty_plans.py compare --pool pool.jsonl  案を比べる
    python3 skyscrapers_difficulty_plans.py weights --pool pool.jsonl  重さの別の数え方と、残す数字の量を比べる
    python3 skyscrapers_difficulty_plans.py levels --deep              採った案をレベルごとに測る
    python3 skyscrapers_difficulty_plans.py levels --assign "全部 6×6"  大きさの割り当て方を比べる
    python3 skyscrapers_difficulty_plans.py ceiling                    7×7 で L4 と L5（1手先・2手先）を比べる（約6分）
    python3 skyscrapers_difficulty_plans.py quality --pool levels.jsonl  重複・相関・弱い問題（levels --out の結果を読む）
    python3 skyscrapers_difficulty_plans.py show 5-3                   流れ5 の 3番の候補を、読む順に書き出す
"""

import argparse
import json
import random
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor

import skyscrapers_difficulty as K
from skyscrapers_difficulty import (
    CAP, CROSS_MAX, NO_LIMIT, SIZES, Dead, arrangements, bases_of, candidate, classify,
    clues_of, cross_effect, features, geometry, is_open, judge, line_effect, make, pct, singles, start,
)

# ---- 素朴な解き方（検査 D1）


class Limit(Exception):
    pass


def naive(g, clues, rng, reader, limit):
    """読める所まで読み、止まったら候補の最も少ないマスに当てずっぽうで建てる人。
    reader "red" は外の数字を読まず、行と列の重複と、全部建った行・列の赤だけを見る。
    "basic" は基本まで、"light" は重さ6までの1本の読みまで使う。
    取り下げが limit を超えたらやめる。(解けたか, 取り下げ)"""
    bases = bases_of(g, clues)
    down = 0

    def settle(cand):
        while True:
            singles(g, cand)
            for li, line in enumerate(g.lines):
                if not is_open(cand, line) and not arrangements(g, cand, line, bases[li]):
                    raise Dead
            if reader != "light":
                return
            reads = []
            for li, line in enumerate(g.lines):
                if is_open(cand, line):
                    w, eff = line_effect(g, cand, line, bases[li])
                    if eff and w <= 6:
                        reads.append(eff)
            if not reads:
                return
            for i, keep in reads[0]:
                cand[i] &= keep

    def built(cand):
        return sum(m & (m - 1) == 0 for m in cand)

    def go(cand, before):
        """before はこの枝に入る前に建っていた数。"""
        nonlocal down
        try:
            settle(cand)
        except Dead:
            down += max(1, built(cand) - before)
            if down > limit:
                raise Limit from None
            return False
        opens = [i for i, m in enumerate(cand) if m & (m - 1)]
        if not opens:
            return True
        here = built(cand)
        i = min(opens, key=lambda k: (cand[k].bit_count(), rng.random()))
        hs = [h for h in range(g.n) if cand[i] >> h & 1]
        rng.shuffle(hs)
        for h in hs:
            c2 = cand[:]
            c2[i] = 1 << h
            if go(c2, here):
                return True
        down += max(1, here - before)
        if down > limit:
            raise Limit
        return False

    first = [g.full] * (g.n * g.n) if reader == "red" else start(g, clues)
    try:
        return go(first, 0), down
    except Limit:
        return False, down


def naive_rates(n, clues, seed, tries=5):
    """取り下げ n² 棟（1回分の建て直し）までに解けた割合と、取り下げ0で解けた割合。"""
    g = geometry(n)
    out = {}
    for reader in ("red", "basic", "light"):
        runs = [naive(g, clues, random.Random(f"naive-{seed}-{t}"), reader, n * n) for t in range(tries)]
        out[reader] = [sum(ok for ok, _ in runs) / tries, sum(ok and d == 0 for ok, d in runs) / tries]
    return out


# ---- 数え方の変種（検査 A3）


def prefix_weight(g, cand, line, base, clue):
    """片側だけに数字のある1本を、その側からいちばん高いビルまでの並びだけで数えた重さ。"""
    v = arrangements(g, cand, line, base)
    a, b = clue
    if bool(a) == bool(b):
        return v.bit_count()
    seen = set()

    def walk(v, k, prefix):
        order = k if a else g.n - 1 - k
        for h in range(g.n):
            x = v & g.at[order][h]
            if x:
                if h == g.n - 1:
                    seen.add(prefix + (h,))
                else:
                    walk(x, k + 1, prefix + (h,))

    walk(v, 0, ())
    return len(seen)


def variant_weight(g, clues, kind):
    """1本の読みだけで解くときの、いちばん重い読みの重さ。数え方を変えたもの。解けなければ None。
    prefix   … いちばん高いビルより奥を数えない
    refute   … 消す高さ1つごとに、そこにその高さを置いた並び（外の数字に合わないもの）を数える
    """
    cand = start(g, clues)
    singles(g, cand)
    views = [
        (line, g.fits(clues[2 * li], clues[2 * li + 1]), (clues[2 * li], clues[2 * li + 1]))
        for li, line in enumerate(g.lines)
    ]
    top = 0
    while any(m & (m - 1) for m in cand):
        reads = []
        for line, base, clue in views:
            if not is_open(cand, line):
                continue
            w, eff = line_effect(g, cand, line, base)
            if not eff:
                continue
            if kind == "prefix":
                w = prefix_weight(g, cand, line, base, clue)
            if kind == "refute":
                everything = arrangements(g, cand, line, g.every)
                for i, keep in eff:
                    p = line.index(i)
                    for h in range(g.n):
                        if (cand[i] & ~keep) >> h & 1:
                            reads.append(((everything & g.at[p][h]).bit_count(), [(i, ~(1 << h))]))
            else:
                reads.append((w, eff))
        if not reads:
            return None
        w = min(r[0] for r in reads)
        top = max(top, w)
        for x, eff in reads:
            if x == w:
                for i, keep in eff:
                    cand[i] &= keep
        singles(g, cand)
    return top


# ---- 案（どの案も、上の案ほど多くの難しさの源を組み合わせる）


def bands(value, cuts):
    """cuts は上限の並び。超えたら None。"""
    for level, top in enumerate(cuts, 1):
        if value <= top:
            return level
    return None


def memoless_ok(f):
    return f["memoless"] is not None and f["memoless"] <= 4


def plan_weight(f):
    return None if f["need_cross"] else bands(f["line_weight"], (3, 6, 12, 24, 48))


def plan_kind(f):
    if f["need_cross"]:
        return 4 if f["cross"] == 1 else 5
    if f["line_weight"] > CAP:
        return None
    return 1 if memoless_ok(f) else 2 if f["carry"] == 1 else 3


def plan_depth(f):
    return bands(f["stalls"], (2, 5, 8, 12, 99))


def plan_entry(f):
    return bands(-f["entry"], (-0.32, -0.24, -0.16, -0.08, 0))


def plan_blank(f):
    return bands(f["blank"], (0.35, 0.45, 0.55, 0.65, 1))


def plan_waste(f):
    return bands(f["waste"], (0.4, 0.5, 0.6, 0.75, 1))


def plan_kind_weight(f):
    """メモなし → 重さ6まで → 12まで → 24まで → 突き合わせ。"""
    if f["need_cross"]:
        return 5
    if memoless_ok(f):
        return 1
    if f["memoless"] is not None:
        return None
    w = f["line_weight"]
    return 2 if w <= 6 else 3 if w <= 12 else 4 if w <= CAP else None


def plan_full(f):
    """種類 × 重さ × 重ねる回数。上のレベルはどの系統も下げない。"""
    level = plan_kind_weight(f)
    if level == 2 and f["carry"] > 1:
        return None
    if level == 3 and f["h7"] < 2:
        return None
    if level == 4 and (f["carry"] < 2 or f["h7"] < 3):
        return None
    if level == 5 and (f["cross"] < 2 or f["h7"] < 3):
        return None
    return level


PLANS = {
    "A 重さだけ": (plan_weight, "line_weight"),
    "B 読みの種類だけ": (plan_kind, None),
    "C 手詰まりの回数": (plan_depth, "stalls"),
    "D 入口の狭さ": (plan_entry, "entry"),
    "E 数字を減らす": (plan_blank, "blank"),
    "F 空振りの多さ": (plan_waste, "waste"),
    "G 種類×重さ": (plan_kind_weight, None),
    "H 種類×重さ×重ね": (plan_full, None),
}


def ranks(xs):
    order = sorted(range(len(xs)), key=xs.__getitem__)
    out = [0.0] * len(xs)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and xs[order[j + 1]] == xs[order[i]]:
            j += 1
        for k in range(i, j + 1):
            out[order[k]] = (i + j) / 2
        i = j + 1
    return out


def rho(xs, ys):
    """順位相関。"""
    if len(xs) < 3:
        return None
    a, b = ranks(xs), ranks(ys)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va, vb = sum((x - ma) ** 2 for x in a), sum((y - mb) ** 2 for y in b)
    if not va or not vb:
        return None
    return round(sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (va * vb) ** 0.5, 2)


# ---- 候補の集まり


def pool_job(job):
    n, light, rounds, keep, seeds = job
    g = geometry(n)
    out = []
    for s in seeds:
        p = make(n, f"pool-{s}", light, rounds, keep)
        if not p:
            continue
        f = features(g, p[1])
        if f is None:
            continue
        f |= {"seed": s, "gen": [light, rounds, keep], "sq": p[0], "clue_list": p[1]}
        f["naive"] = naive_rates(n, p[1], f"{n}-{light}-{rounds}-{keep}-{s}")
        f["variant"] = {k: None if f["need_cross"] else variant_weight(g, p[1], k) for k in ("prefix", "refute")}
        out.append(f)
    return out


def cmd_pool(args):
    jobs = []
    for n in args.sizes:
        for light in (4, 6, 12, 24, NO_LIMIT):
            for rounds in (0, 2):
                for keep in (0.0, 0.4, 0.6):
                    for i in range(2):
                        jobs.append((n, light, rounds, keep, range(i, args.count, 2)))
    with ProcessPoolExecutor(4) as ex, open(args.out, "w") as fh:
        for rows in ex.map(pool_job, jobs):
            for r in rows:
                fh.write(json.dumps(r) + "\n")


def load(path):
    with open(path) as fh:
        return [json.loads(x) for x in fh]


def mean(xs):
    xs = list(xs)
    return f"{sum(xs) / len(xs):.2f}" if xs else "-"


def cmd_compare(args):
    pool = [f for f in load(args.pool) if f["n"] in args.sizes]
    print(f"候補 {len(pool)}問（{dict(Counter(f['n'] for f in pool))}）")
    for name, (plan, key) in PLANS.items():
        levels = defaultdict(list)
        for f in pool:
            levels[plan(f)].append(f)
        print(f"\n## {name}  範囲外 {len(levels[None])}")
        for lv in range(1, 6):
            v = levels[lv]
            if not v:
                print(f"L{lv} 0問")
                continue
            print(
                f"L{lv} {len(v)}問 大きさ{dict(sorted(Counter(f['n'] for f in v).items()))}"
                f" 重さ{pct([f['weight'] for f in v])} 7以上{pct([f['h7'] for f in v])} 重ね{pct([f['carry'] for f in v])}"
                f" 突き合わせ{pct([f['cross'] for f in v])} 手詰まり{pct([f['stalls'] for f in v])}"
                f" 入口{pct([f['entry'] for f in v])} 空振り{pct([f['waste'] for f in v])}"
                f" 素朴に解けた: 基本 {mean(f['naive']['basic'][0] for f in v)} 軽い読み {mean(f['naive']['light'][0] for f in v)}"
            )
        got = [(plan(f), f) for f in pool if plan(f)]
        print("  大きさとの順位相関", rho([a for a, _ in got], [f["n"] for _, f in got]), end="")
        for n in args.sizes:
            print(f" / {n}: 手詰まりと", rho([a for a, f in got if f["n"] == n], [f["stalls"] for _, f in got if f["n"] == n]), end="")
        print()


def cmd_weights(args):
    pool = load(args.pool)
    for n in (5, 6, 7):
        v = [f for f in pool if f["n"] == n and not f["need_cross"]]
        print(f"{n}x{n} 重さとの順位相関: " + " ".join(f"{k} {rho([f['weight'] for f in v], [f['variant'][k] for f in v])}" for k in ("prefix", "refute")))
        for lv in range(1, 5):
            w = [f for f in v if plan_full(f) == lv]
            print(f"  L{lv} {len(w)}問 重さ{pct([f['weight'] for f in w])} prefix{pct([f['variant']['prefix'] for f in w])} refute{pct([f['variant']['refute'] for f in w])}")
        for k in (0.0, 0.4, 0.6):
            w = [f for f in pool if f["n"] == n and f["gen"][2] == k and f["gen"][0] >= CAP]
            print(f"  数字を残す下限{k} {len(w)}問 数字{pct([f['clues'] for f in w])} 重さ{pct([f['weight'] for f in w])} 突き合わせが要る{mean(f['need_cross'] for f in w)} 7以上{pct([f['h7'] for f in w])}")


# ---- 採った案を、大きさの割り当て方ごとに測る

ASSIGN = {
    "重ねて広げる": SIZES,
    **{f"全部 {n}×{n}": {k: (n,) for k in range(1, 6)} for n in (5, 6, 7, 8)},
    "重ねない": {1: (4,), 2: (5,), 3: (6,), 4: (7,), 5: (7,)},
    "L5 も 6〜7": {**SIZES, 5: (6, 7)},
}


def turned(g, clues, k):
    """盤面を回転・裏返しした外の数字（k = 0..7）。"""
    n = g.n
    rows, cols = [clues[2 * i:2 * i + 2] for i in range(n)], [clues[2 * i:2 * i + 2] for i in range(n, 2 * n)]
    if k & 4:
        rows, cols = cols, rows
    if k & 1:
        rows, cols = [r[::-1] for r in rows], cols[::-1]
    if k & 2:
        rows, cols = rows[::-1], [c[::-1] for c in cols]
    return [x for pair in rows + cols for x in pair]


def level_job(job):
    level, name, indexes, deep = job
    sizes = ASSIGN[name]
    out, why, sec = [], Counter(), 0
    for i in indexes:
        t = time.process_time()
        n, how, p = candidate(level, i, sizes)
        got, reason, f = judge(geometry(n), p[1], sizes) if p else (None, "no-city", None)
        sec += time.process_time() - t
        if got != level:
            why[reason if got is None else f"L{got}"] += 1
            continue
        g = geometry(n)
        f |= {"index": i, "how": list(how), "sq": p[0], "clue_list": p[1]}
        f["naive"] = naive_rates(n, p[1], f"{level}-{i}")
        if deep:
            flips = {}
            rng = random.Random(f"one-{level}-{i}")
            flips["向き"] = max(
                (abs((classify(features(g, turned(g, p[1], k)), sizes)[0] or 9) - level) for k in range(1, 8)), default=0)
            for label, kw in (("片側ずつ読む", {"way": "oneside"}), ("数字の無い1本を読まない", {"way": "noset"}), ("1つずつ当てる", {"one": rng})):
                h = features(g, p[1], **kw)
                if h and h["need_cross"]:
                    h["cross"] = min(h["cross"], CROSS_MAX)  # 上限は同時に当てる数え方で決めるので、ここでは当てない
                flips[label] = [classify(h, sizes)[0], nested(h)]
            f["flips"] = flips
        out.append(f)
    return level, name, out, why, sec


def nested(f):
    """回数の条件を外して、いちばん弱い読み手だけで見たレベル。"""
    return plan_kind_weight(f) if f else None


def cmd_levels(args):
    for name in args.assign:
        groups = {}
        jobs = [(lv, name, range(i, args.count, 8), args.deep) for lv in args.only for i in range(8)]
        with ProcessPoolExecutor(4) as ex:
            for lv, _, rows, why, sec in ex.map(level_job, jobs):
                e = groups.setdefault(lv, [[], Counter(), 0])
                e[0] += rows
                e[1] += why
                e[2] += sec
        print(f"\n# {name} {ASSIGN[name]}")
        for lv, (v, why, sec) in groups.items():
            print(f"L{lv} {len(v)}/{args.count} 1問 CPU {sec / max(1, len(v)):.2f}秒 外れ{dict(why)}")
            if not v:
                continue
            for n in [None] + (sorted({f["n"] for f in v}) if len({f["n"] for f in v}) > 1 else []):
                w = [f for f in v if n in (None, f["n"])]
                print(f"   {n or '全部'} {len(w)}問 " + " ".join(f"{label}{pct([f[k] for f in w])}" for label, k in COLUMNS))
            print("   素朴（取り下げ n² まで / 0）: " + " ".join(
                f"{r} {mean(f['naive'][r][0] for f in v)}/{mean(f['naive'][r][1] for f in v)}" for r in ("red", "basic", "light")))
            print("   作業量（手詰まりの回数）との順位相関: " + " ".join(
                f"{k} {rho([f[k] for f in v], [f['stalls'] for f in v])}" for k in ("weight", "h7", "cross", "entry", "waste")))
            if args.deep:
                print("   数え方でレベルが変わる: 向き", mean(f["flips"]["向き"] > 0 for f in v), " ".join(
                    f"{k} {mean(f['flips'][k][0] != lv for f in v)}（読み手の段だけなら {mean(f['flips'][k][1] != lv for f in v)} {dict(Counter(str(f['flips'][k][1]) for f in v))}）"
                    for k in ("片側ずつ読む", "数字の無い1本を読まない", "1つずつ当てる")))
        if 4 in groups and 5 in groups:
            print("作業量をそろえた層（7×7、手詰まり 12〜16回）:")
            for lv in (4, 5):
                w = [f for f in groups[lv][0] if f["n"] == 7 and 12 <= f["stalls"] <= 16]
                print(f"   L{lv} {len(w)}問 " + " ".join(f"{label}{pct([f[k] for f in w])}" for label, k in COLUMNS), "素朴 light", mean(f["naive"]["light"][0] for f in w))
        if args.out:
            with open(args.out, "w") as fh:
                for lv, (v, _, _) in groups.items():
                    for f in v:
                        fh.write(json.dumps(f | {"level": lv}, ensure_ascii=False) + "\n")


COLUMNS = (
    ("重さ", "weight"), ("重ね", "carry"), ("待ち", "wait"), ("7以上", "h7"), ("13以上", "h13"), ("突き合わせ", "cross"),
    ("手詰まり", "stalls"), ("入口", "entry"), ("空振り", "waste"), ("効くのが1本", "narrow"), ("最後の外の数字", "last_view"), ("数字", "clues"),
)


# ---- 7×7 での L4 と L5（検査 D1・D2・A5）

def ceiling_job(job):
    level, rounds, indexes = job
    K.ROUNDS = rounds
    sizes = {**SIZES, 4: (7,), 5: (7,)}
    K.MAKING[5] = [(CAP, rounds, k) for k in (0.0, 0.4, 0.55)]
    g = geometry(7)
    out, t = [], time.process_time()
    for i in indexes:
        _, _, p = candidate(level, i, sizes)
        if not p:
            continue
        got, _, f = judge(g, p[1], sizes)
        if got == level:
            runs = [naive(g, p[1], random.Random(f"{level}-{i}-{k}"), "light", 3 * 49) for k in range(20)]
            f["down"] = [d if ok else 999 for ok, d in runs]
            out.append(f)
    return level, rounds, out, time.process_time() - t


def cmd_ceiling(_):
    jobs = [(lv, r, range(i, count, 16)) for lv, r, count in ((4, 1, 800), (5, 1, 1200), (5, 2, 1000)) for i in range(16)]
    groups = defaultdict(list)
    with ProcessPoolExecutor(4) as ex:
        for lv, r, rows, _ in ex.map(ceiling_job, jobs):
            groups[lv, r] += rows
    for lo, hi in ((0, 99), (9, 12), (12, 16), (16, 22)):
        for (lv, r), v in groups.items():
            w = [f for f in v if lo <= f["stalls"] <= hi]
            d = [x for f in w for x in f["down"]]
            print(f"手詰まり {lo}〜{hi} L{lv}（{r}手先まで） {len(w)}問 軽い読み+当てずっぽうで解けた: 取り下げ n² まで "
                  f"{mean(x <= 49 for x in d)} 3n² まで {mean(x <= 147 for x in d)} 7以上{pct([f['h7'] for f in w])} 重さ{pct([f['weight'] for f in w])}")


def cmd_quality(args):
    rows = load(args.pool)
    seen, cities = Counter(), Counter()
    for f in rows:
        g = geometry(f["n"])
        seen[min(tuple(turned(g, f["clue_list"], k)) for k in range(8))] += 1
        cities[f["level"], f["n"], min(tuple(turned(g, clues_of(g, f["sq"]), k)) for k in range(8))] += 1
    print("外の数字が向きを除いて同じ問題の組", sum(c - 1 for c in seen.values()))
    for lv in range(1, 6):
        v = [f for f in rows if f["level"] == lv]
        for n in sorted({f["n"] for f in v}):
            print(f"L{lv} {n}x{n} {sum(f['n'] == n for f in v)}問 違う街 {sum(k[:2] == (lv, n) for k in cities)}")
        print("   相関 " + " ".join(f"{a}~{b} {rho([f[a] for f in v], [f[b] for f in v])}" for a, b in (("weight", "h7"), ("weight", "cross"), ("h7", "cross"), ("weight", "entry"), ("clues", "stalls"), ("clues", "weight")) if all(f[a] is not None and f[b] is not None for f in v)))
        order = sorted(v, key=lambda f: (f["cross"], f["h7"], f["weight"], f["stalls"]))
        mid = sorted(v, key=lambda f: abs(ranks_at(v, "stalls", f) - 0.5) + abs(ranks_at(v, "h7", f) - 0.5) + abs(ranks_at(v, "weight", f) - 0.5))
        for label, w in (("弱い", order[:3]), ("強い", order[-2:]), ("代表", mid[:3])):
            print(f"   {label} " + " / ".join(f"{lv}-{f['index']} {f['n']}x{f['n']} 重さ{f['weight']} 7以上{f['h7']} 突{f['cross']} 手詰{f['stalls']} 終盤{f['last_view']}" for f in w))
    print("同じ大きさでの系統どうし（全レベル）: " + " ".join(
        f"{n}: 重さ~手詰まり {rho([f['weight'] for f in rows if f['n'] == n], [f['stalls'] for f in rows if f['n'] == n])}" for n in (5, 6, 7)))
    print("大きさとレベルの順位相関", rho([f["level"] for f in rows], [f["n"] for f in rows]))


def ranks_at(rows, key, f):
    return (sum(x[key] < f[key] for x in rows) + sum(x[key] <= f[key] for x in rows)) / 2 / len(rows)


def cmd_show(args):
    level, index = map(int, args.id.split("-"))
    n, how, p = candidate(level, index)
    g = geometry(n)
    sq, clues = p
    print(args.id, n, how, judge(g, clues))
    print("     " + " ".join(str(clues[2 * (n + c)] or ".") for c in range(n)))
    for r in range(n):
        print(f"  {clues[2 * r] or '.'}  " + " ".join(str(h) for h in sq[r * n:r * n + n]) + f"  {clues[2 * r + 1] or '.'}")
    print("     " + " ".join(str(clues[2 * (n + c) + 1] or ".") for c in range(n)))

    def text(m):
        return "".join(str(h + 1) for h in range(n) if m >> h & 1)

    def board(cand):
        for r in range(n):
            print("   " + " ".join(f"{text(m):>{n}}" for m in cand[r * n:r * n + n]))

    names = [f"{r + 1}行" for r in range(n)] + [f"{c + 1}列" for c in range(n)]
    cand = start(g, clues)
    singles(g, cand)
    print("基本のあと")
    board(cand)
    bases = bases_of(g, clues)
    while any(is_open(cand, line) for line in g.lines):
        reads = []
        for li, line in enumerate(g.lines):
            if is_open(cand, line):
                w, eff = line_effect(g, cand, line, bases[li])
                if eff and w <= CAP:
                    reads.append((w, li, eff))
        if reads:
            w = min(r[0] for r in reads)
            for x, li, eff in reads:
                if x == w:
                    print(f"- {names[li]}（{clues[2 * li] or '.'}・{clues[2 * li + 1] or '.'}）の並び {w}通り: "
                          + "、".join(f"({i // n + 1},{i % n + 1}) {text(cand[i])}→{text(cand[i] & k)}" for i, k in eff))
                    for i, k in eff:
                        cand[i] &= k
        else:
            eff = cross_effect(g, cand, bases, K.ROUNDS)
            print("- 突き合わせ: " + "、".join(f"({i // n + 1},{i % n + 1}) は {text(cand[i] & ~k)} でない" for i, k in eff.items()))
            for i, k in eff.items():
                cand[i] = k
        singles(g, cand)
        if args.boards:
            board(cand)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("pool")
    p.add_argument("--sizes", type=int, nargs="+", default=[4, 5, 6, 7])
    p.add_argument("--count", type=int, default=20)
    p.add_argument("--out", required=True)
    p.set_defaults(run=cmd_pool)
    p = sub.add_parser("compare")
    p.add_argument("--sizes", type=int, nargs="+", default=[4, 5, 6, 7])
    p.add_argument("--pool", required=True)
    p.set_defaults(run=cmd_compare)
    p = sub.add_parser("weights")
    p.add_argument("--pool", required=True)
    p.set_defaults(run=cmd_weights)
    p = sub.add_parser("levels")
    p.add_argument("--assign", nargs="+", default=["重ねて広げる"], choices=list(ASSIGN))
    p.add_argument("--count", type=int, default=120)
    p.add_argument("--only", type=int, nargs="+", default=[1, 2, 3, 4, 5])
    p.add_argument("--deep", action="store_true")
    p.add_argument("--out")
    p.set_defaults(run=cmd_levels)
    p = sub.add_parser("ceiling")
    p.set_defaults(run=cmd_ceiling)
    p = sub.add_parser("quality")
    p.add_argument("--pool", required=True)
    p.set_defaults(run=cmd_quality)
    p = sub.add_parser("show")
    p.add_argument("id")
    p.add_argument("--boards", action="store_true")
    p.set_defaults(run=cmd_show)
    a = ap.parse_args()
    a.run(a)
