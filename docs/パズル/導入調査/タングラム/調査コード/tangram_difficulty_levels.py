"""タングラムの5段階の分け方を比べ、決めた分け方で小さな問題集を作る。

  python3 tangram_difficulty_levels.py plans <jsonl ...>                       分け方の案を比べる
  python3 tangram_difficulty_levels.py supply <seed の頭> <秒> <作り方の番号を並べたもの> [レベル]   決めた分け方で影を集める
  python3 tangram_difficulty_levels.py seeds <番> <分割数> <jsonl ...>         前に当たった seed だけを今の決まりで調べ直す
  python3 tangram_difficulty_levels.py near <レベル> <jsonl ...>               似た影の数
  python3 tangram_difficulty_levels.py pool <件数> <出力> <jsonl ...>          似た影を避けて選ぶ
  python3 tangram_difficulty_levels.py extra <番> <分割数> <レベルごとの数> <jsonl ...>  検査の量を足す
  python3 tangram_difficulty_levels.py report <jsonl ...>                      検査の表
  python3 tangram_difficulty_levels.py count <seed ...>                         調べた局面の数
  python3 tangram_difficulty_levels.py expected <件数> <pool の jsonl> <出力>  移植の期待値を書き出す
  python3 tangram_difficulty_levels.py scan <seed の頭> <秒> <作り方の番号を並べたもの>     1影1行の JSON（全部の特徴）
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tangram_difficulty import *  # noqa: E402,F403

# 作り方: (向きの組を混ぜるか, 付け方の候補の数, 角の下限, 角の上限)
RECIPES = [(False, 4, 4, 12), (False, 12, 4, 12), (False, 30, 4, 12), (True, 4, 4, 12), (True, 12, 4, 12), (True, 30, 4, 12)]
WIDTH, HEIGHT = 6.0, 5.0  # 影の横・縦の上限（u 単位）
EDGE = min(b["edge"] for b in LEVELS.values())


def key_of(out):
    return hashlib.md5("|".join(outline_key(out)).encode()).hexdigest()[:12]


def trial(solver, rng, big_first, cap=200):
    """手当たりしだいに当てはめる人が、埋め終わるまでに置く枚数（cap で打ち切り）。

    置けるのは、角が合ってはみ出さず重ならない所だけ。入るもののない角が残ったら、直前の1枚を外して別を試す。
    big_first は、残りのうち大きいピースから順に置く。そうでなければ、毎回でたらめな角を1つ選んで埋める。
    """
    sh, n = solver.sh, 0

    def go(st):
        nonlocal n
        if not any(st.left):
            return True
        if st.gone:
            return False
        if big_first:
            k = max((k for k in range(5) if st.left[k]), key=lambda k: (AREA2[k], -k))
            o = [c for c in st.cands if sh.pieces[c].kind == k] or list(st.corners[0])
        else:
            o = list(rng.choice(st.corners))
        rng.shuffle(o)
        for c in o:
            n += 1
            if n > cap:
                return None
            r = go(solver.place(st, c))
            if r or r is None:
                return r
        return False

    return n if go(solver.start) else cap


def scan_one(out, seed):
    """全部の特徴。views は4つの見方での特徴、ほかは始めの見方だけの、分類に使わない量。"""
    views = [features(turned(out, *v)) for v in VIEWS]
    if None in views:
        return dict(seed=seed, cap=True)
    sh = Shadow(out=out)
    S = Solver(sh)
    S.solutions(10 ** 5)
    rng = Random("trial" + key_of(out))
    return dict(seed=seed, outline=format_outline(out), key=key_of(out), size=[round(v, 2) for v in size_of(out)], views=views,
                all=S.read_all(), all_length=Solver(sh, length_rule=True).read_all(),
                big=[trial(S, rng, True) for _ in range(9)], any=[trial(S, rng, False) for _ in range(9)],
                seen=sum(S.greedy(rng, True)[0] for _ in range(5)) / 5)


def candidates(prefix, recipes, seconds):
    """seed `<頭>-<作り方>-<番号>` の影を順に作る。recipes の作り方を1つずつ巡回する。"""
    end, i = time.time() + seconds, 0
    while time.time() < end:
        seed = f"{prefix}-{recipes[i % len(recipes)]}-{i // len(recipes)}"
        i += 1
        out = make(seed)
        if out:
            yield seed, out


def make(seed):
    """seed から作った影の輪郭（製品の書き方）。大きさ・角の数・短すぎる辺・穴・くびれ・向きの組で外れたら None。"""
    mix, picks, low, high = RECIPES[int(seed.split("-")[1])]
    g = generate(Random(seed), mix, picks)
    if not g or (mix and len({SHAPES[j].cls for j, _ in g}) < 2):
        return None
    sh = Shadow(g)
    if not sh.out or not low <= len(sh.out) <= high or shortest(sh) < EDGE:
        return None
    out = upright(sh.out)
    w, h = size_of(out)
    return out if w <= WIDTH and h <= HEIGHT else None


def cmd_scan(prefix, seconds, recipes):
    seen = set()
    for seed, out in candidates(prefix, [int(c) for c in recipes], float(seconds)):
        k = key_of(out)
        if k not in seen:
            seen.add(k)
            print(json.dumps(scan_one(out, seed)), flush=True)


def band(v, cuts):
    return 1 + sum(v > c for c in cuts)


def by_length(f):
    """案B: 辺の長さも見る読み方の重さだけ。"""
    return band(f["length"][3], (4, 9, 14, 21)) if solved(f["length"]) else None


def by_chase(f):
    """案C: 角だけを見て先を追う読み方の段だけ。解けなければ L5。"""
    return (max(1, f["chase"][1]) if solved(f["chase"]) else 5) if solved(f["length"]) else None


def by_trial(f):
    """案D: 手当たりしだいに置く人の誤りの数だけ。"""
    return band(min(f["trial"]), (6, 12, 20, 34))


def by_look(f):
    """案E: 見た目（輪郭の角の数）だけ。少ないほど上。"""
    return 5 - min(4, max(0, f["corners"] - 7)) if f["corners"] < 12 else 1


PLANS = {"A 読み2つと手当たり": lambda f: classify(f)[1], "B 長さも見る読みの重さ": by_length, "C 先を追う段": by_chase,
         "D 手当たり": by_trial, "E 角の数": by_look}


def above(x, y):
    """y の1つが x の1つより大きい割合（同じ値は半分）。"""
    return sum((b > a) + (a == b) / 2 for a in x for b in y) / len(x) / len(y) if x and y else float("nan")


def middle(v):
    return sorted(v)[len(v) // 2]


def pct(v, d=0):
    v = sorted(v)
    return "/".join(f"{v[int((len(v) - 1) * p)]:.{d}f}" for p in (.1, .5, .9)) if v else "-"


def load(files):
    rows = {}
    for name in files:
        for line in open(name):
            r = json.loads(line)
            if "key" in r:
                rows[r["key"]] = r
    return list(rows.values())


OUTSIDE = {"手当たり（大きい順）": lambda r: middle(r["big"]), "手当たり（角から）": lambda r: middle(r["any"]),
           "全部追う重さ": lambda r: r["all"][1], "長さも見て全部追う重さ": lambda r: r["all_length"][1]}


def cmd_plans(*files):
    rows = load(files)
    print(len(rows), "影")
    for name, plan in PLANS.items():
        levels = [[plan(f) for f in r["views"]] for r in rows]
        first = [v[0] for v in levels]
        known = [v for v in levels if v[0]]
        print(f"\n== 案{name}  見方でレベルが変わる {sum(len(set(v)) > 1 for v in known) / len(known):.0%}"
              f"、2段以上 {sum(max(x or 9 for x in v) - min(x or 9 for x in v) > 1 and None not in v for v in known) / len(known):.0%}")
        group = {l: [r for r, x in zip(rows, first) if x == l] for l in range(1, 6)}
        for l, g in group.items():
            print(f"  L{l} {len(g):4d} ({len(g) / len(rows):.1%})", " ".join(f"{k} {pct([f(r) for r in g])}" for k, f in OUTSIDE.items()),
                  "一度で埋まる", f"{sum(r['seen'] for r in g) / max(1, len(g)):.0%}",
                  "角だけでは解けない", f"{sum(not solved(r['views'][0]['chase']) for r in g) / max(1, len(g)):.0%}",
                  "角", pct([r["views"][0]["corners"] for r in g]), "埋め方", pct([r["views"][0]["solutions"] for r in g]))
        for k, f in OUTSIDE.items():
            print("   隣より上になる割合", k, " ".join(f"{above([f(r) for r in group[l]], [f(r) for r in group[l + 1]]):.2f}" for l in range(1, 5)))


def classified(seed, out, levels):
    state, level, views = assess(out, levels)
    return state, level, dict(seed=seed, outline=format_outline(out), key=key_of(out), level=level, views=views)


def cmd_supply(prefix, seconds, recipes, level="all"):
    """4つの見方で同じレベルになる影を集める。最後の行に、調べた数・採れた数・時間を書く。"""
    levels = LEVELS if level == "all" else {int(level): LEVELS[int(level)]}
    seen, count, start = set(), Counter(), time.time()
    for seed, out in candidates(prefix, [int(c) for c in recipes], float(seconds)):
        k = key_of(out)
        if k in seen:
            count["同じ影"] += 1
            continue
        seen.add(k)
        count["調べた"] += 1
        state, l, row = classified(seed, out, levels)
        count[f"L{l}" if l else state] += 1
        if l:
            print(json.dumps(row), flush=True)
    print(json.dumps(dict(recipe=recipes, level=level, seconds=round(time.time() - start, 1), count=count), ensure_ascii=False))


def cmd_seeds(part, parts, *files):
    """ほかの命令の結果にある seed だけを、今の決まりで調べ直す。"""
    seeds = sorted({r["seed"] for f in files for r in map(json.loads, open(f)) if "seed" in r})
    for seed in seeds[int(part)::int(parts)]:
        out = make(seed)
        if out:
            state, l, row = classified(seed, out, LEVELS)
            if l:
                print(json.dumps(row), flush=True)


GRID = 24  # 影の重心から ±GRID 個の点。間隔は STEP（u 単位）
STEP = .15


def raster(out):
    """影の重心を原点にした格子の、影に入る点のビット。"""
    sh = Shadow(out=out)
    fl = [sh.fl[p] for p, _, _ in out]
    cross = [x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(fl, fl[1:] + fl[:1])]
    cx = sum((x1 + x2) * c for (x1, _), (x2, _), c in zip(fl, fl[1:] + fl[:1], cross)) / sum(cross) / 3
    cy = sum((y1 + y2) * c for (_, y1), (_, y2), c in zip(fl, fl[1:] + fl[:1], cross)) / sum(cross) / 3
    bits = 0
    for i in range(-GRID, GRID + 1):
        for j in range(-GRID, GRID + 1):
            if sh.around_point(cx + i * STEP * R2, cy + j * STEP * R2):
                bits |= 1 << (i + GRID) * (2 * GRID + 1) + j + GRID
    return bits


class Look:
    """似た影を見分けるための控え。"""

    def __init__(self, out):
        self.turns = [raster(turned(out, r, f)) for f in (0, 1) for r in range(8)]
        self.parts = set()
        sh = Shadow(out=out)
        for solution in Solver(sh).solutions(50):
            for c in solution:
                rest = union_outline([sh.pieces[x] for x in solution if x != c])
                if rest:
                    self.parts.add(outline_key(rest))

    def overlap(self, other):
        """重心を合わせ、45度ずつの回転と裏返しのうち、いちばん重なる向きでの、重なり ÷ 合わせた広さ。"""
        a = other.turns[0]
        return max((b & a).bit_count() / (b | a).bit_count() for b in self.turns)

    def resembles(self, other, limit):
        """1枚を除いた6枚の影が同じか、重なりが limit 以上。"""
        return bool(self.parts & other.parts) or self.overlap(other) >= limit


def cmd_near(level, *files):
    """同じレベルの影どうしで、いちばん似た相手との重なりの分布と、似た影を除いて残る数。"""
    rows = [r for r in load(files) if r.get("level") == int(level)]
    looks = [Look(parse_outline(r["outline"])) for r in rows]
    best = [max(a.overlap(b) for j, b in enumerate(looks) if j != i) for i, a in enumerate(looks)]
    print(f"L{level} {len(rows)}影 いちばん似た相手との重なり {pct(best, 2)} 最大 {max(best):.2f}")
    for limit in (.95, .9, .85, .8, .75, .7):
        kept = []
        for a in looks:
            if not any(a.resembles(b, limit) for b in kept):
                kept.append(a)
        print(f"   重なり {limit} 以上を除く: {len(kept)}", end="")
    print()


def cmd_pool(count, out, *files):
    """supply の結果から、レベルごとに count 影を選ぶ。

    作り方を1つずつ巡回して候補の順に見て、同じレベルの選んだ影と重なりが .7 以上か、ほかのレベルの選んだ影と .85 以上のものと、
    1枚を除いた6枚の影が同じものを除く。角の数が同じ影は3つまで。
    """
    rows, chosen = load(files), []
    for level in LEVELS:
        lanes = [[r for r in rows if r.get("level") == level and int(r["seed"].split("-")[1]) == k] for k in range(len(RECIPES))]
        order = [lane[i] for i in range(max(map(len, lanes))) for lane in lanes if i < len(lane)]
        mine = []
        for r in order:
            if len(mine) == int(count):
                break
            if sum(r["views"][0]["corners"] == m["views"][0]["corners"] for m, _ in mine) >= 3:
                continue
            look = Look(parse_outline(r["outline"]))
            if any(look.resembles(b, .7 if a["level"] == level else .85) for a, b in chosen + mine):
                continue
            mine.append((r, look))
        chosen += mine
        print(f"L{level} 候補 {len(order)} から {len(mine)}、見た数 {order.index(mine[-1][0]) + 1}")
    with open(out, "w") as f:
        for r, _ in chosen:
            f.write(json.dumps(r) + "\n")


def cmd_extra(part, parts, limit, *files):
    """レベルごとに先頭から limit 影に、分類に使わない量と、数え方を変えたときのレベルを足す。"""
    rows = [r for l in LEVELS for r in [r for r in load(files) if r.get("level") == l][:int(limit)]]
    for r in rows[int(part)::int(parts)]:
        out = parse_outline(r["outline"])
        sh = Shadow(out=out)
        r.update(scan_one(out, r["seed"]))
        r["entry"] = sum(len(o) <= 2 for o in Solver(sh).start.corners)
        r["turned"] = [classify(features(turned(out, *v)))[1] for v in ((1, 0), (3, 0), (1, 1), (3, 1))]
        r["reach"] = {}
        for name, kw in (("2個・3通り", dict(follow=2)), ("4個・3通り", dict(follow=4)), ("5個・3通り", dict(follow=5)),
                         ("3個・2通り", dict(branch=2)), ("3個・4通り", dict(branch=4))):
            f = dict(r["views"][0])
            f["chase"] = summary(Solver(sh, **kw))
            f["length"] = summary(Solver(sh, length_rule=True, **kw))
            f["keen"] = f["keen"] or summary(Solver(sh, keen=True, follow=5))
            r["reach"][name] = classify(f)[1]
        L = Solver(sh, length_rule=True, blur=.2)
        r["blur"] = summary(L)
        print(json.dumps(r, ensure_ascii=False), flush=True)


def cmd_report(*files):
    """extra の結果を、検査ごとの表にする。"""
    rows = load(files)
    group = {l: [r for r in rows if r["level"] == l] for l in LEVELS}
    v0 = lambda r: r["views"][0]
    facts = {
        "P段": lambda r: v0(r)["chase"][1] if solved(v0(r)["chase"]) else 9, "P重さ": lambda r: v0(r)["chase"][3] if solved(v0(r)["chase"]) else 999,
        "T段": lambda r: v0(r)["length"][1], "T重さ": lambda r: v0(r)["length"][3], "T1か所": lambda r: v0(r)["length"][2],
        "手当たり誤り": lambda r: min(v0(r)["trial"]), "P全部": lambda r: r["all"][1], "T全部": lambda r: r["all_length"][1],
        "大きい順": lambda r: middle(r["big"]), "角から": lambda r: middle(r["any"]), "角": lambda r: v0(r)["corners"],
        "埋め方": lambda r: v0(r)["solutions"], "入口": lambda r: r["entry"], "横": lambda r: r["size"][0], "縦": lambda r: r["size"][1], "最短辺": lambda r: v0(r)["edge"]}
    for name, f in facts.items():
        print(f"{name:8s}", " | ".join(f"{min(map(f, g)):.1f} {pct(list(map(f, g)), 1)} {max(map(f, g)):.1f}" for g in group.values()),
              " 隣より上", " ".join(f"{above(list(map(f, group[l])), list(map(f, group[l + 1]))):.2f}" for l in range(1, 5)))
    share = lambda g, f: f"{sum(map(f, g)) / len(g):.0%}"
    for name, f in {"件数": lambda r: 1, "2組が混ざる": lambda r: v0(r)["mixed"], "埋め方が2通り以上": lambda r: v0(r)["solutions"] > 1,
                    "始めの角に合わせられないピースがある": lambda r: v0(r)["alone"] > 0, "0.42u 以内に別の所": lambda r: v0(r)["near"] > 0,
                    "見えた所へ大きい順で一度で埋まる": lambda r: r["seen"], "大きい順の手当たりが10枚まで": lambda r: sum(x <= 10 for x in r["big"]) / 9,
                    "大きい順の手当たりが14枚まで": lambda r: sum(x <= 14 for x in r["big"]) / 9, "同 21枚まで": lambda r: sum(x <= 21 for x in r["big"]) / 9,
                    "同 35枚まで": lambda r: sum(x <= 35 for x in r["big"]) / 9,
                    "ほかの4つの向きでレベルが変わる": lambda r: any(x != r["level"] for x in r["turned"]),
                    "うち2段以上": lambda r: any(x and abs(x - r["level"]) > 1 for x in r["turned"]),
                    "打ち切りなしの P で L5 の重さに収まる": lambda r: r["all"][0] <= PEAK and r["all"][1] <= TOTAL,
                    "0.2u を見分けない人も T で解ける": lambda r: solved(r["blur"])}.items():
        print(name, " ".join(share(g, f) if name != "件数" else str(len(g)) for g in group.values()))
    for name in rows[0]["reach"]:
        print("追う上限", name, "で変わる", " ".join(share(g, lambda r: r["reach"][name] != r["level"]) for g in group.values()),
              " 2段以上", " ".join(share(g, lambda r: bool(r["reach"][name]) and abs(r["reach"][name] - r["level"]) > 1) for g in group.values()))
    print("作り方", {l: dict(Counter(r["seed"].split("-")[1] for r in g)) for l, g in group.items()})
    print("角の数", {l: dict(sorted(Counter(v0(r)["corners"] for r in g).items())) for l, g in group.items()})


def expected_case(seed):
    """移植で突き合わせる1つの seed の結果。generated は、影に使えるかを見る前の並べ方。"""
    mix, picks, _, _ = RECIPES[int(seed.split("-")[1])]
    g = generate(Random(seed), mix, picks)
    case = dict(seed=seed, generated=g and [[SHAPES[i].kind, SHAPES[i].r, SHAPES[i].flip, format_point(p)] for i, p in g])
    out = make(seed)
    if out is None:
        return dict(case, outline=None)
    sh = Shadow(out=out)
    S = Solver(sh)
    first = min(S.solutions(10 ** 5), key=lambda s: sorted(sh.rank[c] for c in s))
    state, level, _ = assess(out)
    views = [features(turned(out, *v)) for v in VIEWS]
    return dict(case, outline=format_outline(out), answer=format_answer(sh, first), state=state, level=level, views=views)


def cmd_count(*seeds):
    """読み方ごとに調べた局面の数。移植した探索が、同じ所で打ち切るかを突き合わせる。"""
    for seed in seeds:
        sh = Shadow(out=make(seed))
        S = Solver(sh)
        start_facts(S)
        summary(S)
        row = dict(seed=seed, corners=len(S.states))
        for name, kw in ("keenCorners", dict(keen=True, follow=5)), ("sides", dict(length_rule=True)):
            T = Solver(sh, **kw)
            summary(T)
            row[name] = len(T.states)
        print(json.dumps(row))


def cmd_expected(count, pool, path):
    """移植の期待値。選んだ問題集の全部と、`x-<作り方>-<番号>` の先頭から count 個。"""
    rng = Random("tangram-0-0")
    seeds = [r["seed"] for r in map(json.loads, open(pool))]
    cases = [expected_case(s) for s in seeds]
    extra = [expected_case(f"x-{i % len(RECIPES)}-{i // len(RECIPES)}") for i in range(int(count))]
    print(Counter((c.get("state"), c.get("level")) for c in cases), Counter((c.get("state", "使えない"), c.get("level")) for c in extra))
    data = dict(
        random=dict(seed="tangram-0-0", values=[rng.random() for _ in range(8)]),
        recipes=[dict(mixed=m, picks=p, corners=[a, b]) for m, p, a, b in RECIPES],
        size=dict(width=WIDTH, height=HEIGHT), views=[dict(turn=r, flip=f) for r, f in VIEWS],
        limits=dict(peak=PEAK, total=TOTAL, follow=3, branch=3, keenFollow=5), levels=LEVELS,
        shapes=[dict(kind=KINDS[x.kind], turn=x.r, flipped=bool(x.flip), corners=[format_point(v) for v in x.off]) for x in SHAPES],
        pool=cases, cases=extra)
    with open(path, "w") as f:
        f.write("{\n" + ",\n".join(f"{json.dumps(k)}: " + ("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in v) + "\n]"
                                                          if k in ("pool", "cases", "shapes") else json.dumps(v)) for k, v in data.items()) + "\n}\n")


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](*sys.argv[2:])
