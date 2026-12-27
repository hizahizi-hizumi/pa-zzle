"""難易度のつまみの案 A〜G を同じ盤面の集まりで比べる。

  python3 packing_puzzle_difficulty_compare.py survey 盤面.jsonl [並列数]   無作為の盤面を番号順に作って測る
  python3 packing_puzzle_difficulty_compare.py plans 盤面.jsonl [並列数]    案の表（数え方の変種は案・レベルごとに30盤面まで）
  python3 packing_puzzle_difficulty_compare.py yields [並列数]              作り方ごとの、答えが1つになる割合と時間
"""
import json
import multiprocessing as mp
import sys
import time
from collections import Counter

from packing_puzzle_difficulty import (WEIGHTS, Random, Reader, analyze, assess, classify, expected_wrong, generate,
                                       transform, trial)

SEEDS = {(5, 5): 400, (6, 5): 500, (6, 6): 600, (7, 6): 800, (7, 7): 1000, (8, 7): 2700, (8, 8): 5400}
SHARES = (.10, .13, .16, .19, .22)
VARIANTS = {
    "狭い所の上限4": dict(see=4), "狭い所の上限8": dict(see=8), "絞る所の候補を24まで": dict(focus=24),
    "ピース側の読みなし": dict(piece_spots=False), "すき間は4マス未満だけ見る": dict(small_gap_only=True),
    "外した候補を盤面全体で覚える": dict(remember="board"),
    "1個ずつ置く（軽い所から）": dict(together=False), "1個ずつ置く（重い所から）": dict(together="last"),
}


def board_of(r):
    return generate(r["seed"], r["H"], r["W"], r["cut"], r["holes"], weights=WEIGHTS)


def survey_one(a):
    H, W, n = a
    shares = SHARES if H * W < 56 else SHARES[2:]
    cut, holes = round(H * W * shares[n % len(shares)]), n // len(shares) % 3
    seed = f"survey-{H}x{W}-{n}"
    t0 = time.process_time()
    made = generate(seed, H, W, cut, holes, weights=WEIGHTS)
    t1 = time.process_time()
    if not made:
        return dict(H=H, W=W, none=True, gen=t1 - t0)
    status, level, f = assess(*made)
    t2 = time.process_time()
    reader = Reader(*made)
    if f["stuck"]:
        f["wrong"] = expected_wrong(reader)
    f.update(seed=seed, cut=cut, holes=holes, status=status, level=level, gen=t1 - t0, read=t2 - t1)
    rng = Random("trial-" + seed)
    for spot in ("narrow", "wall", "corner"):
        f["T" + spot] = [trial(reader, rng, spot, cap=20 * f["pieces"])[0] for _ in range(3)]
    return f


def variant_one(r):
    made = board_of(r)
    out = {"そのまま": {**r}}
    for name, kw in VARIANTS.items():
        f = analyze(*made, **kw)[0]
        out[name] = {**r, **f, "deep_each": f["deep"] if "together" in kw else r["deep_each"]}
    for k in (1, 6):
        b, ps = transform(*made, k)
        f, reader = analyze(b, ps)
        out[f"向きを変える（{k}）"] = {**r, **f, "wrong": expected_wrong(reader)}
    return r["seed"], out


def size_of(r):
    return tuple(sorted((r["H"], r["W"])))


SIZES = {1: ((5, 5), (5, 6)), 2: ((5, 6), (6, 6)), 3: ((6, 6), (6, 7)), 4: ((6, 7), (7, 7), (7, 8)), 5: ((7, 8), (8, 8))}


def banded(value, bands, stuck_ok=False):
    def plan(r):
        if r["stuck"] and not stuck_ok:
            return None
        v = value(r)
        if v is None:
            return None
        return next((lv for lv, (lo, hi) in bands.items() if lo <= v < hi and size_of(r) in SIZES[lv]), None)
    return plan


def wrong_rate(r):
    return None if r["wrong"] is None else r["wrong"] / r["pieces"]


def plan_a(r):
    return {(5, 5): 1, (5, 6): 2, (6, 6): 2, (6, 7): 3, (7, 7): 4, (7, 8): 4, (8, 8): 5}[size_of(r)]


def kind(r):
    return min(r["top"], 3) + (r["top"] == 3 and r["deep"] >= 2)


def plan_f(r):
    return classify(r)[1]


def plan_g(r):
    if r["stuck"] and r["wrong"] is not None and size_of(r) in SIZES[5] and 3 <= wrong_rate(r) <= 12:
        return 5
    lv = plan_f(r)
    return None if lv == 5 else lv


INF = 10 ** 9
PLANS = {
    "A 広さだけ": plan_a,
    "B 要る読みの種類と回数": banded(kind, {i + 1: (i, i + 1) for i in range(5)}),
    "C 1か所を読む重さ": banded(lambda r: r["peak"], {1: (0, 1), 2: (1, 4), 3: (4, 10), 4: (10, 20), 5: (20, INF)}),
    "D 試して外す数": banded(wrong_rate, {1: (0, .25), 2: (.25, .75), 3: (.75, 1.5), 4: (1.5, 3), 5: (3, INF)}, True),
    "E 一目で分かる所の少なさ": banded(lambda r: r["glance"], {1: (.8, 2), 2: (.6, .8), 3: (.4, .6), 4: (.2, .4), 5: (0, .2)}),
    "F 種類と回数+重さ+入口+試す数": plan_f,
    "G Fの1〜4+試し置きが要る5": plan_g,
}


def quant(v, ps=(.1, .5, .9)):
    v = sorted(v)
    return "/".join(f"{v[min(len(v) - 1, int(len(v) * p))]:.3g}" for p in ps) if v else "-"


def above(hi, lo):
    """上のレベルの1問が下のレベルの1問より大きい割合（同点は半分）。"""
    if not hi or not lo:
        return float("nan")
    return sum((a > b) + .5 * (a == b) for a in hi for b in lo) / len(hi) / len(lo)


def spearman(x, y):
    def rank(v):
        o = sorted(range(len(v)), key=v.__getitem__)
        out = [0] * len(v)
        i = 0
        while i < len(o):
            j = i
            while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
                j += 1
            for k in range(i, j + 1):
                out[o[k]] = (i + j) / 2
            i = j + 1
        return out
    a, b = rank(x), rank(y)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    sa, sb = sum((p - ma) ** 2 for p in a), sum((q - mb) ** 2 for q in b)
    return sum((p - ma) * (q - mb) for p, q in zip(a, b)) / (sa * sb) ** .5 if sa and sb else 0.0


def effort(r, spot="Twall"):
    """試す人が置いた数 ÷ ピースの数（3回の中央値。上限の20倍で打ち切り）。"""
    return sorted((20 if v is None else v / r["pieces"]) for v in r[spot])[1]


def yield_one(a):
    """1つの作り方で60秒（CPU）候補を番号順に作る。"""
    name, H, W, share, kw = a
    t0 = time.process_time()
    why, nodes, n, readable, five = Counter(), [], 0, 0, 0
    while time.process_time() - t0 < 60:
        info = {}
        made = generate(f"yield-{H}x{W}-{n}", H, W, round(H * W * share), n % 3, info=info, **{"weights": WEIGHTS, **kw})
        n += 1
        why[info["why"]] += 1
        nodes.append(info["nodes"])
        if made and "読む" in name:
            f = assess(*made)[2]
            readable += not f["stuck"]
            if not f["stuck"] and f["wrong"] is not None:
                five += classify({**f, "H": 8, "W": 8})[1] == 5   # 広さの条件だけ外して L5 の組に当てる
    nodes = sorted(x for x in nodes if x)
    whole = why["ok"] + why["multiple"] + why["cap"]
    return (f"{name} {H}x{W} 欠けと穴{share:.0%} 番号{n} 切り分け失敗{why['dissect']} 答えが1つ {why['ok']}/{whole} ({why['ok'] / max(whole, 1):.0%}) "
            f"{why['ok'] / 60:.2f}問/秒 局面 {quant(nodes, (.5, .9, .99))}" + (f" 3手先まで {readable} L5の組 {five}" if "読む" in name else ""))


def yields(procs):
    jobs = [("基準", 8, 8, x, {}) for x in (.05, .10, .16, .22)]
    jobs += [("4・5・6マスを等しく", 8, 8, .16, dict(weights=(1, 1, 1))), ("小さいピースを多く", 8, 8, .16, dict(weights=(3, 2, 1))),
             ("同じ形を許す", 8, 8, .16, dict(distinct=False)), ("2つ目の答えを見て切り直す", 8, 8, .16, dict(repair=10))]
    jobs += [("読むまで", H, W, .19, {}) for H, W in ((8, 8), (9, 8), (9, 9))]
    with mp.Pool(procs) as pool:
        for line in pool.imap(yield_one, jobs):
            print(line, flush=True)


def main():
    if sys.argv[1] == "yields":
        return yields(int(sys.argv[2]) if len(sys.argv) > 2 else 3)
    cmd, path = sys.argv[1:3]
    procs = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    if cmd == "survey":
        jobs = [(H, W, n) for (H, W), c in SEEDS.items() for n in range(c)]
        with mp.Pool(procs) as pool, open(path, "w") as out:
            for r in pool.imap(survey_one, jobs, chunksize=20):
                out.write(json.dumps(r) + "\n")
        return
    rows = [json.loads(x) for x in open(path)]
    made = [r for r in rows if not r.get("none")]
    cost = Counter()
    seen = Counter()
    for r in rows:
        cost[size_of(r)] += r["gen"] + r.get("read", 0)
        seen[size_of(r)] += 1
    print("広さごと: 番号の数 / 答えが1つ / 3手先までで読み切れる / 1番号の秒")
    for s in sorted(seen):
        u = [r for r in made if size_of(r) == s]
        print("  ", s, seen[s], len(u), sum(not r["stuck"] for r in u), f"{cost[s] / seen[s]:.3f}")
    picks = {}
    for name, plan in PLANS.items():
        by = {lv: [r for r in made if plan(r) == lv] for lv in range(1, 6)}
        picks[name] = by
    need = {r["seed"]: r for by in picks.values() for v in by.values() for r in v[:30]}
    with mp.Pool(procs) as pool:
        var = dict(pool.imap_unordered(variant_one, need.values(), chunksize=4))
    for name, plan in PLANS.items():
        by = picks[name]
        print(f"\n## {name}")
        for lv in range(1, 6):
            v = by[lv]
            if not v:
                print(f"  L{lv} 0")
                continue
            s = {size_of(r) for r in v}
            tries = sum(seen[x] for x in s)
            sec = sum(cost[x] for x in s)
            print(f"  L{lv} {len(v)}問 {sec / len(v):.2f}秒/問 {len(v) / tries:.3f}", "ピース", quant([r["pieces"] for r in v]),
                  "試す(くぼみ)", quant([effort(r) for r in v]), "5倍以内", f"{sum(effort(r) <= 5 for r in v) / len(v):.2f}",
                  "試す(左上)", quant([effort(r, "Tcorner") for r in v]), "重さ", quant([r["peak"] for r in v]),
                  "2手先以上", quant([r["deep"] for r in v]), "読み切れない", f"{sum(r['stuck'] > 0 for r in v) / len(v):.2f}")
        print("   隣より上(試す)", [f"{above([effort(r) for r in by[i + 1]], [effort(r) for r in by[i]]):.2f}" for i in range(1, 5)],
              "隣より上(重さ)", [f"{above([r['peak'] for r in by[i + 1] if not r['stuck']], [r['peak'] for r in by[i] if not r['stuck']]):.2f}" for i in range(1, 5)])
        flat = [(lv, r) for lv in by for r in by[lv]]
        print("   レベルと広さの順位相関", f"{spearman([a for a, _ in flat], [r['cells'] for _, r in flat]):.2f}",
              "レベルの中の 試す数とピース数", [f"{spearman([effort(r) for r in by[i]], [r['pieces'] for r in by[i]]):.2f}" if len(by[i]) > 2 else "-" for i in range(1, 6)])
        for vn in [*VARIANTS, "向きを変える（1）", "向きを変える（6）"]:
            line = []
            for lv in range(1, 6):
                p = by[lv][:30]
                got = [plan(var[r["seed"]][vn]) for r in p]
                near = sum(g is None for g in got)
                off = sum(g is not None and g != lv for g in got)
                far = sum(g is not None and abs(g - lv) > 1 for g in got)
                line.append(f"{off}+{near}外/{len(p)}" + (f"(2段{far})" if far else ""))
            print("   変種", vn, line)


if __name__ == "__main__":
    main()
