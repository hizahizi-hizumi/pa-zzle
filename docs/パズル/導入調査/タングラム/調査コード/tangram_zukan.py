"""タングラムの図鑑の特徴の候補を測る。標準ライブラリだけで動く。影の生成と分類は tangram_difficulty.py・tangram_difficulty_levels.py のまま使う。

  python3 tangram_zukan.py collect <seed の頭> <秒> <作り方の番号> <レベルか all>   分類できた影を1行の JSON で書き出す（標準出力）
  python3 tangram_zukan.py first <seed の頭> <秒> <作り方の番号> <レベルか all か any>   同じことを、始めの見方だけで行う（相関の件数を増やす）
  python3 tangram_zukan.py shapes <seed の頭> <作り方ごとの数> <作り方の番号>       レベルを調べない影を、作り方ごとに決めた数だけ書き出す
  python3 tangram_zukan.py measure <collect と first の結果 ...>                   期待値の50問と集めた影を、レベルごとに測る
  python3 tangram_zukan.py spread <shapes の結果 ...>                              レベルを分けずに、作り方ごとの分布と特徴どうしの重なりを測る
  python3 tangram_zukan.py pool                                                    期待値の50問の値

作り方 0〜5 は tangram_difficulty_levels.py と同じ。6 は、500問にするときに足す picks 1（向きの組を混ぜる）。
調査で流した組（<頭>:<作り方>:<レベル>。どれも60秒）
  collect  za zd zg zj zm zp zs:0123456:1  zb ze zh zk zn zq zt:6345:5  zc zi zo zu:0123456:4  zf zl zr:0123456:all
  first    ya yb yc:0123456:any  yd yg yj xm:0123456:1  xg xh xi xp xq:63:1  xu:0123:1  yf yi:0123456:4  xf xl xr:63:4
           ye yh yk:6345:5  xd xe xj xk:6:5  xn xo:63:5  xs xt:34:5  yl:0123456:all  xa xb xc:6:all
  shapes   s:500:0123456
collect と first は秒で打ち切るので、影の数は機械の速さで変わる。同じ seed の影と値は変わらない。
"""
import json
import math
import os
import sys
import time
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import tangram_difficulty_levels as levels  # noqa: E402
from tangram_difficulty import (  # noqa: E402
    EPS, LEVELS, R2, UNIT, Random, assess, classify, direction, features, format_outline,
    length, parse_outline, size_of, solved, xy)

levels.RECIPES.append((True, 1, 4, 12))
EXPECTED = os.path.join(HERE, "tangram_difficulty.expected.json")


# ---------------------------------------------------------------- 影の輪郭だけから数える特徴
def cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def area(pts):
    return abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2


def hull(pts):
    """凸包の角。同じ直線の上の点は除く。"""
    pts = sorted(pts)
    out = []
    for seq in (pts, pts[::-1]):
        part = []
        for p in seq:
            while len(part) > 1 and cross(part[-2], part[-1], p) <= EPS:
                part.pop()
            part.append(p)
        out += part[:-1]
    return out


def groups(flags):
    """輪になった並びで、真が続くまとまりの数。"""
    return sum(f and not flags[i - 1] for i, f in enumerate(flags))


def dented(pts):
    """へこんだ所の数。まっすぐな棒を外から当てたときに、棒と影の間にできるすき間の数。"""
    h = hull(pts)
    on = [any(abs(cross(a, b, p)) <= EPS for a, b in zip(h, h[1:] + h[:1])) for p in pts]
    n = len(pts)
    # 隣り合う角が両方とも棒に触れていても、棒の同じ辺の上に無ければ影は出っ張ったまま。間に触れない角があるものを1つと数える
    return groups([not v for v in on]) if n else 0


def prongs(sizes):
    """飛び出した所の数。へこんだ角にはさまれた出っ張った角の並びのうち、合わせて180度以上曲がるもの。"""
    n = len(sizes)
    first = next((i for i, v in enumerate(sizes) if v > 4), None)
    if first is None:
        return 0
    count = turn = 0
    for i in range(1, n + 1):
        v = sizes[(first + i) % n]
        if v > 4:
            count += turn >= 4
            turn = 0
        else:
            turn += 4 - v
    return count


def necks(pts, sizes, limit=1.01, least=1.0):
    """くびれの数。へこんだ角から影の中を通って向かいの辺へ引いた limit u 以下の線で、両側に least u² 以上が残るもの。近いものは1つとする。"""
    n, mids = len(pts), []
    for i in range(n):
        if sizes[i] <= 4:
            continue
        s = direction(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1])
        best = None
        for d in range(1, sizes[i]):
            ux, uy = UNIT[(s + d) % 8]
            x, y = pts[i]
            for j in range(n):
                if j == i or (j + 1) % n == i:
                    continue
                (x1, y1), (x2, y2) = pts[j], pts[(j + 1) % n]
                den = ux * (y2 - y1) - uy * (x2 - x1)
                if abs(den) < EPS:
                    continue
                t = ((x1 - x) * (y2 - y1) - (y1 - y) * (x2 - x1)) / den
                w = ((x1 - x) * uy - (y1 - y) * ux) / den
                if t > EPS and -EPS <= w <= 1 + EPS and (best is None or (t, j) < best[:2]):
                    first = all(not hits(pts, k, x, y, ux, uy, t) for k in range(n) if k not in (i, (i - 1) % n))
                    if first:
                        best = (t, j, (x + ux * t, y + uy * t))
        if not best or best[0] / R2 > limit:
            continue
        t, j, q = best
        side, k = [pts[i]], (i + 1) % n
        while True:
            side.append(pts[k])
            if k == j:
                break
            k = (k + 1) % n
        a = area(side + [q]) / 2
        if least - EPS <= a <= 8 - least + EPS:
            mid = ((pts[i][0] + q[0]) / 2, (pts[i][1] + q[1]) / 2)
            if all(math.dist(mid, m) / R2 > 1 for m in mids):
                mids.append(mid)
    return len(mids)


def hits(pts, k, x, y, ux, uy, t):
    """(x, y) から t 進む間に、辺 k に触れるか（端の t は除く）。"""
    (x1, y1), (x2, y2) = pts[k], pts[(k + 1) % len(pts)]
    den = ux * (y2 - y1) - uy * (x2 - x1)
    if abs(den) < EPS:
        return False
    a = ((x1 - x) * (y2 - y1) - (y1 - y) * (x2 - x1)) / den
    w = ((x1 - x) * uy - (y1 - y) * ux) / den
    return EPS < a < t - EPS and -EPS <= w <= 1 + EPS


def symmetric(out):
    """左右対称か、180度回して同じ形か。"""
    n = len(out)
    size = [s for _, _, s in out]
    side = [length(out[(i + 1) % n][0] - p, s) for i, (p, s, _) in enumerate(out)]
    half = n % 2 == 0 and all(size[i] == size[i - n // 2] and side[i] == side[i - n // 2] for i in range(n))
    # 裏返すと、角の並びは逆、辺 i（角 i から i+1）は角 k-i-1 から始まる辺になる
    mirror = any(all(size[i] == size[(k - i) % n] and side[i] == side[(k - i - 1) % n] for i in range(n)) for k in range(n))
    return half or mirror


def look(out):
    """影の輪郭だけから数える候補。out は画面に置く向き。"""
    pts = [xy(p) for p, _, _ in out]
    sizes = [s for _, _, s in out]
    w, h = size_of(out)
    n = len(out)
    side = [(s % 2, length(out[(i + 1) % n][0] - p, s)) for i, (p, s, _) in enumerate(out)]
    series = {(odd + (v[0] == 0)) % 2 if 0 in v else 2 for odd, v in side}
    chord = max(math.dist(a, b) for a in pts for b in pts) / R2
    thin = min(max(x * -uy + y * ux for x, y in pts) - min(x * -uy + y * ux for x, y in pts)
               for ux, uy in UNIT[:4]) / R2
    return {
        "角": n,
        "とがった角": sizes.count(1),
        "直角": sizes.count(2),
        "へこんだ角": sum(v > 4 for v in sizes),
        "へこんだ所": dented(pts),
        "飛び出した所": prongs(sizes),
        "くびれ": necks(pts, sizes),
        "斜めの辺": sum(s % 2 for _, s, _ in out),
        "縦横の辺": sum(s % 2 == 0 for _, s, _ in out),
        "辺の長さの種類": len({v for _, v in side}),
        "細長さ": round(chord / thin, 4),
        "長い差し渡し": round(chord, 4),
        "横÷縦": round(w / h, 4),
        "すき間の広さ": round(area(hull(pts)) / 2 - 8, 4),
        "対称": int(symmetric(out)),
        "2つの系列の辺": int(len(series) > 1 or 2 in series),
    }


# 読みの量。どれも値が大きいほど重い
READING = {
    "角だけの重さ": lambda v: v["chase"][3] if solved(v["chase"]) else None,
    "長さも見る重さ": lambda v: v["length"][3],
    "手当たりの誤り": lambda v: min(v["trial"]),
    "埋め方の数": lambda v: v["solutions"],
}


BEST = ("角", "とがった角")
PAIRS = (("角", "とがった角"), ("角", "へこんだ所"), ("角", "くびれ"), ("角", "斜めの辺"), ("角", "直角"), ("とがった角", "へこんだ所"), ("とがった角", "斜めの辺"),
         ("とがった角", "直角"), ("とがった角", "辺の長さの種類"))


# ---------------------------------------------------------------- 集める
def cmd_collect(prefix, seconds, recipes, level="all"):
    bands = LEVELS if level == "all" else {int(level): LEVELS[int(level)]}
    seen, looked, start = set(), 0, time.time()
    for seed, out in levels.candidates(prefix, [int(c) for c in recipes], float(seconds)):
        k = levels.key_of(out)
        if k in seen:
            continue
        seen.add(k)
        looked += 1
        _, found, views = assess(out, bands)
        if found and bands is not LEVELS:  # もっと上のレベルの範囲にも当たる影を、そのレベルに直す
            _, found, views = assess(out)
        if found:
            print(json.dumps(dict(seed=seed, key=k, level=found, outline=format_outline(out), view=views[0])), flush=True)
    print(f"{prefix} 作り方 {recipes} レベル {level}: 調べた {looked}、{time.time() - start:.0f}秒", file=sys.stderr)


def cmd_first(prefix, seconds, recipes, level="all"):
    """相関の件数を増やすための影。始めの見方だけで分類する（問題集に入れる影は4つの見方で決めるので、その約半分は捨てられる）。

    level が any なら分類せず、辺の長さも見る読みで解ける影を全部書き出す（level は 0）。
    """
    bands = None if level == "any" else LEVELS if level == "all" else {int(level): LEVELS[int(level)]}
    seen, looked = set(), 0
    for seed, out in levels.candidates(prefix, [int(c) for c in recipes], float(seconds)):
        k = levels.key_of(out)
        if k in seen:
            continue
        seen.add(k)
        looked += 1
        f = features(out, bands)
        if bands is None:
            found = 0 if f and solved(f["length"]) else None
        else:
            found = classify(f, bands)[1]
            if found and bands is not LEVELS:
                f = features(out)
                found = classify(f)[1]
        if found is not None:
            print(json.dumps(dict(seed=seed, key=k, level=found, first=True, outline=format_outline(out), view=f)), flush=True)
    print(f"{prefix} 始めの見方だけ 作り方 {recipes} レベル {level}: 調べた {looked}、{seconds}秒", file=sys.stderr)


def cmd_shapes(prefix, count, recipes):
    for recipe in recipes:
        found = i = 0
        while found < int(count):
            out = levels.make(f"{prefix}-{recipe}-{i}")
            i += 1
            if out:
                found += 1
                print(json.dumps(dict(seed=f"{prefix}-{recipe}-{i - 1}", key=levels.key_of(out), outline=format_outline(out))))


def read(files):
    """同じ影は1つにする。"""
    rows = {}
    for name in files:
        for line in open(name):
            r = json.loads(line)
            rows.setdefault(r["key"], r)
    return list(rows.values())


def chosen():
    rows = []
    for c in json.load(open(EXPECTED))["pool"]:
        rows.append(dict(seed=c["seed"], key=levels.key_of(parse_outline(c["outline"])), level=c["level"], outline=c["outline"], view=c["views"][0]))
    return rows


# ---------------------------------------------------------------- 測る
def ranks(v):
    order = sorted(range(len(v)), key=v.__getitem__)
    out, i = [0] * len(v), 0
    while i < len(v):
        j = i
        while j < len(v) and v[order[j]] == v[order[i]]:
            j += 1
        for k in order[i:j]:
            out[k] = (i + j - 1) / 2
        i = j
    return out


def rho(x, y):
    """順位相関（Spearman）。片方の値が1種類なら None。"""
    a, b = ranks(x), ranks(y)
    m = (len(x) - 1) / 2
    sx, sy = math.sqrt(sum((p - m) ** 2 for p in a)), math.sqrt(sum((q - m) ** 2 for q in b))
    return None if not sx or not sy else sum((p - m) * (q - m) for p, q in zip(a, b)) / sx / sy


def interval(x, y, rng, times=400):
    v = []
    for _ in range(times):
        pick = [rng.below(len(x)) for _ in x]
        r = rho([x[i] for i in pick], [y[i] for i in pick])
        if r is not None:
            v.append(r)
    v.sort()
    return (v[int(len(v) * .025)], v[int(len(v) * .975) - 1]) if v else None


def show(r):
    return "  — " if r is None else f"{r:+.2f}"


def options(values, width):
    """frontend/src/features/zukan/zukan-filter.ts と同じまとめ方。8種類までは値ごと、9種類からは幅でまとめる。"""
    kinds = Counter(values)
    if len(kinds) <= 8 or width is None:
        return sorted((k, k, c) for k, c in kinds.items())
    box = {}
    for v in values:
        box.setdefault(v // width, []).append(v)
    return [(min(b), max(b), len(b)) for _, b in sorted(box.items())]


def split(values):
    kinds = Counter(values)
    return f"{len(kinds)}種 最多{max(kinds.values()) / len(values):.0%} {min(values)}〜{max(values)}"


def cmd_pool():
    for i, r in enumerate(chosen()):
        f = look(parse_outline(r["outline"]))
        print(f"L{r['level']}-{i % 10 + 1:<2d}", " ".join(f"{k}{v}" for k, v in f.items()))


def sample(files):
    """(4つの見方で同じレベルになった影, 始めの見方だけで分類した影も足したもの, レベルを問わない影)。期待値の50問は全部に入れる。"""
    pool = chosen()
    have = {r["key"] for r in pool}
    found = [r for r in read(files) if r["key"] not in have]
    for r in pool + found:
        r["look"] = look(parse_outline(r["outline"]))
    sure = pool + [r for r in found if r["level"] and not r.get("first")]
    free = [r for r in found if r["level"] == 0]
    for r in free:
        r["state"] = classify(r["view"])[1]
    wide = [(r["level"], r) for r in sure + [r for r in found if r["level"] and r.get("first")]] + [(r["state"], r) for r in free if r["state"]]
    return pool, sure, wide, free


def cmd_measure(*files):
    pool, sure, wide, free = sample(files)
    names = list(pool[0]["look"])
    ten = {l: [r for r in pool if r["level"] == l] for l in LEVELS}
    by = {l: [r for r in sure if r["level"] == l] for l in LEVELS}
    more = {l: [r for k, r in wide if k == l] for l in LEVELS}
    late = {l: [r for r in g if r["seed"].split("-")[1] in "3456"] for l, g in more.items()}
    loose = {l: [r for r in g if r["seed"].split("-")[1] == "6"] for l, g in more.items()}
    rng = Random("tangram-zukan")
    sizes = lambda g: [len(v) for v in g.values()]
    print("影の数 L1〜L5: (10) 選んだ問題", sizes(ten), " (四) 4つの見方でレベルが同じ", sizes(by), " (広) 始めの見方だけの影も足す", sizes(more),
          " (混) そのうち向きの組が混ざる作り方", sizes(late), " (散) picks 1 だけ", sizes(loose),
          " (全) レベルを問わない", len(free))
    print("作り方ごとの数（広）", [dict(sorted(Counter(r["seed"].split("-")[1] for r in g).items())) for g in more.values()])
    print("\n§1 レベルの中で値が分かれるか（L1〜L5。種類と、最も多い値の割合）")
    for k in names:
        for tag, group in (("10", ten), ("四", by), ("広", more), ("混", late), ("散", loose)):
            print(f"  {k:10s} ({tag})", " | ".join(split([r["look"][k] for r in g]) for g in group.values()))
    print("\n§2 特徴どうしの順位相関（広。レベルごとの値の、件数で重みを付けた平均）")
    for a in names:
        line = []
        for b in names:
            v = [(rho([r["look"][a] for r in g], [r["look"][b] for r in g]), len(g)) for g in more.values()]
            v = [(x, n) for x, n in v if x is not None]
            line.append(show(sum(x * n for x, n in v) / sum(n for _, n in v) if v else None))
        print(f"  {a:10s}", " ".join(line))
    for a, b in PAIRS:
        print(f"  {a}×{b}", " ".join(show(rho([r["look"][a] for r in g], [r["look"][b] for r in g])) for g in more.values()))
    print("\n§3 読みの量との順位相関（広の L1〜L5、全。[ ] は 95% 区間）")
    for k in names:
        for name, f in READING.items():
            cells = []
            for g in [*more.values(), free]:
                pair = [(r["look"][k], f(r["view"])) for r in g if f(r["view"]) is not None]
                x, y = [p for p, _ in pair], [q for _, q in pair]
                v = rho(x, y) if pair else None
                ci = interval(x, y, rng) if v is not None and k in BEST else None
                cells.append(show(v) + (f"[{ci[0]:+.2f},{ci[1]:+.2f}]" if ci else ""))
            print(f"  {k:10s} {name:10s}", " | ".join(cells))
    print("\n§4 レベルの写しになるか（広。同じ数ずつでの全体の順位相関、隣の上のレベルのほうが大きい割合、10/50/90%）")
    for k in names:
        v = {l: [r["look"][k] for r in g] for l, g in more.items()}
        each = min(len(g) for g in more.values())
        x = [(a, l) for l in LEVELS for a in v[l][:each]]
        print(f"  {k:10s} {show(rho([a for a, _ in x], [l for _, l in x]))} ", " ".join(f"{levels.above(v[l], v[l + 1]):.2f}" for l in range(1, 5)),
              " ", " ".join(levels.pct(v[l], 1) for l in LEVELS))
    print("\n§5 絞り込みの選択肢（勧める2つ。値:件数）")
    for k in BEST:
        for tag, group in (("10", ten), ("広", more), ("散", loose)):
            for l, g in group.items():
                print(f"  {k:8s} ({tag}) L{l}", " ".join(f"{a}:{c}" for a, _, c in options([r["look"][k] for r in g], None)))
    print("\n§6 勧める2つを両方選んだときに残る割合（広。影1つにつき、自分と同じ値の影の割合の平均）")
    for l, g in more.items():
        c = Counter(tuple(r["look"][k] for k in BEST) for r in g)
        print(f"  L{l} 組 {len(c)}、平均 {sum(n * n for n in c.values()) / len(g) ** 2:.0%}、最多 {max(c.values()) / len(g):.0%}")
    print("\n§7 同じレベル・同じ作り方の中での 角×とがった角（広。10影以上の組。レベル-作り方:相関(件数)）")
    cells = []
    for l, g in more.items():
        for recipe in "0123456":
            pick = [r["look"] for r in g if r["seed"].split("-")[1] == recipe]
            if len(pick) >= 10:
                v = rho(*([x[k] for x in pick] for k in BEST))
                cells.append((v, len(pick)))
                print(f"  {l}-{recipe}:{show(v)}({len(pick)})", end="")
    print(f"\n  件数で重みを付けた平均 {show(sum(v * n for v, n in cells) / sum(n for _, n in cells))}")
    print("  選んだ50問", " ".join(show(rho(*([r["look"][k] for r in g] for k in BEST))) for g in ten.values()))
    print("\n§8 細長さを3つに分けたとき（1.5 未満・1.5〜2・2 以上の割合。10 と 広）")
    for l in LEVELS:
        print(f"  L{l}", " / ".join(" ".join(f"{sum(a <= r['look']['細長さ'] < b for r in g) / len(g):.0%}" for a, b in ((0, 1.5), (1.5, 2), (2, 99)))
                                    for g in (ten[l], more[l])))


def cmd_spread(*files):
    rows = read(files)
    for r in rows:
        r["look"] = look(parse_outline(r["outline"]))
    names = list(rows[0]["look"])
    by = {}
    for r in rows:
        by.setdefault(r["seed"].split("-")[1], []).append(r)
    print("違う影の数", {k: len(g) for k, g in by.items()})
    for k in names:
        if isinstance(rows[0]["look"][k], int):
            print(f"  {k:10s}", " | ".join(" ".join(f"{a}:{c / len(g):.0%}" for a, _, c in options([r["look"][k] for r in g], None)) for g in by.values()))
    print("特徴どうしの順位相関（作り方ごと）")
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            print(f"  {a}×{b}", " ".join(show(rho([r["look"][a] for r in g], [r["look"][b] for r in g])) for g in by.values()))


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](*sys.argv[2:])
