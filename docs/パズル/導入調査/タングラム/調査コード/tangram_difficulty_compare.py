"""タングラムの L5 の候補を、詰め込みパズルの L5 の読みと並べて測る。

  python3 tangram_difficulty_compare.py check [件数]                          解法器の確かめ（正方形は8通り、生成に使った埋め方を必ず含む）
  python3 tangram_difficulty_compare.py sample <seed> <秒> <混ぜる 0/1> <picks> <角の下限> <角の上限>   1影1行の JSON
  python3 tangram_difficulty_compare.py table <jsonl ...>                     集計
  python3 tangram_difficulty_compare.py near <seed> <秒> <境目> <T か T.> <jsonl ...>   当たった影の近くを探す
  python3 tangram_difficulty_compare.py spread <境目> <T か T.> <jsonl ...>    似た影を除いた数
  python3 tangram_difficulty_compare.py swap <seed> <秒>                      見えた形と同じ形のピースで行き詰まるか
  python3 tangram_difficulty_compare.py count <seed> <秒> <picks>             2組の向きが混ざる別々の影が何個あるかの見積もり

読み方（どれも詰め込みパズルの human-solver.ts と同じ段・重さで数える）
  P  詰め込みパズルの基準の読み方。P+ は見落とさない人の読み方（5個先まで・1枚しか入らない所の占有）
  T  P に、両端が出っ張った辺の長さを 1 と √2 の和に分ける見方を足す。T. は長さの差 0.2u 以下を見分けられない人
  O  P に、どの種類のピースがどちらの向きの組かを教える。1組だけの影では、1つのことに気づいた後に当たる
"""
import hashlib
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tangram_difficulty import *  # noqa: E402,F403

# 詰め込みパズルの L5 の上限（frontend/src/games/packing-puzzle/difficulty.ts）
PEAK, TOTAL = 40, 84


def brief(solver):
    trail, stuck = solver.read()
    return [stuck, max((t[0] for t in trail), default=-1), max((t[1] for t in trail), default=0), sum(t[1] for t in trail)]


def within(a):
    """詰め込みパズルの L5 までの段と重さで解ける。"""
    return not a[0] and a[2] <= PEAK and a[3] <= TOTAL


def shadows(seed, seconds, mix, picks, low, high):
    rng = Random(seed)
    end = time.time() + seconds
    while time.time() < end:
        g = generate(rng, mix, picks)
        if not g or (mix and len({SHAPES[i].cls for i, _ in g}) < 2):
            continue
        sh = Shadow(g)
        if not sh.out or not low <= len(sh.out) <= high:
            continue
        w, h = size_of(upright(sh.out))
        if w <= 8.6 and h <= 7.6:
            yield rng, g, sh


def usable(g, low, high):
    """大きさと角の数に収まる影。収まらなければ None。"""
    if not g or len({SHAPES[i].cls for i, _ in g}) < 2:
        return None
    sh = Shadow(g)
    if not sh.out or not low <= len(sh.out) <= high:
        return None
    w, h = size_of(upright(sh.out))
    return sh if w <= 8.6 and h <= 7.6 else None


def measure(rng, g, sh):
    S = Solver(sh)
    sols = S.solutions(limit=10 ** 5)
    r = dict(tiles=g, n=len(sh.out), key=hashlib.md5("|".join(outline_key(sh.out)).encode()).hexdigest()[:12],
             sols=len(sols), P=brief(S), W=S.expected_wrong())
    told = {k: {sh.pieces[c].cls for s in sols for c in s if sh.pieces[c].kind == k} for k in range(5)}
    flips = {SHAPES[sh.pieces[c].shape].flip for s in sols for c in s if sh.pieces[c].kind == 4}
    r["classes"] = len({c for v in told.values() for c in v})
    if within(r["P"]):
        return r
    r["greedy"] = [sum(S.greedy(rng, b)[0] for _ in range(5)) / 5 for b in (False, True)]
    r["P+"] = brief(Solver(sh, keen=True, follow=5))
    if within(r["P+"]):
        return r
    r["all"] = S.read_all()
    for name, blur in (("T", 0), ("T.", .2)):
        L = Solver(sh, length_rule=True, blur=blur)
        r[name], r["all" + name], r["W" + name] = brief(L), L.read_all(), L.expected_wrong()
    r["O"] = brief(Solver(sh, told=told))
    r["V"] = brief(Solver(sh, flip=flips))
    return r


def cmd_sample(seed, seconds, mix, picks, low, high):
    seen = set()
    for rng, g, sh in shadows(int(seed), float(seconds), mix == "1", int(picks), int(low), int(high)):
        try:
            r = measure(rng, g, sh)
        except OverflowError:
            r = dict(cap=True)
        if r.get("key") not in seen:
            seen.add(r.get("key"))
            print(json.dumps(r), flush=True)


def pct(v):
    v = sorted(v)
    return "/".join(f"{v[int((len(v) - 1) * p)]:.0f}" for p in (.1, .5, .9)) if v else "-"


def cmd_table(*files):
    rows, cap = {}, 0
    for f in files:
        for line in open(f):
            r = json.loads(line)
            if r.get("cap"):
                cap += 1
            else:
                rows[r["key"]] = r
    print("打ち切り", cap)
    for classes in (1, 2):
        for low, high in ((4, 8), (9, 10), (11, 12), (4, 12)):
            X = [r for r in rows.values() if r["classes"] == classes and low <= r["n"] <= high]
            if not X:
                continue
            A = [r for r in X if "O" in r]
            n = len(X)
            share = lambda v: f"{len(v)} ({100 * len(v) / n:.2f}%)"
            T, D = [r for r in A if within(r["T"])], [r for r in A if within(r["T."])]
            heavy = lambda r: max(r["all"][0] / PEAK, r["all"][1] / TOTAL) > 1
            flat = lambda v, k: [r for r in v if r[k][1] <= 3]
            print(f"\n== 向き{classes}組 角{low}〜{high}: {n}影  埋め方 {pct([r['sols'] for r in X])}  試す誤り {pct([r['W'] for r in X])}")
            print("  P で解ける段", dict(sorted(Counter(r["P"][1] for r in X if within(r["P"])).items())), " P と P+ で解けない", share(A))
            print("  うち T で解ける", share(T), " 段3まで", share(flat(T, "T")), " 段3まで・重さ8以上", share([r for r in flat(T, "T") if r["T"][3] >= 8]))
            print("  うち T. で解ける", share(D), " 段3まで", share(flat(D, "T.")), " 段3まで・重さ8以上", share([r for r in flat(D, "T.") if r["T."][3] >= 8]))
            B = [r for r in A if heavy(r)]
            print("  深さの上限を外しても P の重さが L5 の上限を超える", share(B), " T", share([r for r in B if within(r["T"])]),
                  " T 段3まで", share([r for r in B if within(r["T"]) and r["T"][1] <= 3]), " T.", share([r for r in B if within(r["T."])]),
                  " T. 段3まで", share([r for r in B if within(r["T."]) and r["T."][1] <= 3]))
            print("  T で解ける影: 全部追う重さ P", pct([r["all"][1] for r in T]), "T", pct([r["allT"][1] for r in T]),
                  " 減る割合% ", pct([100 - 100 * r["allT"][1] / r["all"][1] for r in T]), " T.", pct([r["allT."][1] for r in D]),
                  " 試す誤り P", pct([r["W"] for r in T]), "T", pct([r["WT"] for r in T]), " 大きいピースから見えた所へ置くと埋まる", f"{sum(r['greedy'][1] for r in T) / max(1, len(T)):.0%}")
            print("  向きを教えると解ける", share([r for r in A if within(r["O"])]), " 裏表を教えると解ける", share([r for r in A if within(r["V"])]))


def cmd_count(seed, seconds, picks):
    keys = {}
    for _, _, sh in shadows(int(seed), float(seconds), True, int(picks), 4, 12):
        k = hashlib.md5("|".join(outline_key(sh.out)).encode()).hexdigest()
        keys.setdefault(k, [len(sh.out), 0])[1] += 1
    for low, high in ((4, 8), (9, 10), (11, 12), (4, 10), (4, 12)):
        f = Counter(v for n, v in keys.values() if low <= n <= high)
        print(f"picks {picks} 角 {low}〜{high}: {sum(k * v for k, v in f.items())}回で別々の影 {sum(f.values())}、"
              f"見積もり（Chao1 の下限）{sum(f.values()) + f[1] ** 2 / 2 / max(1, f[2]):.0f}")


STRICT = {
    "手順": lambda r, t: within(r[t]),
    "手順・枝なし": lambda r, t: within(r[t]) and r[t][1] <= 3,
    "重さ": lambda r, t: within(r[t]) and (r["all"][0] > PEAK or r["all"][1] > TOTAL),
    "重さ・枝なし": lambda r, t: within(r[t]) and r[t][1] <= 3 and (r["all"][0] > PEAK or r["all"][1] > TOTAL),
}


def cmd_near(seed, seconds, name, reader, *files):
    """境目 name（STRICT）に reader（T か T.）で当たる影から1〜3枚を付け直して、同じ境目に当たる影を探す。"""
    rng = Random(int(seed))
    rows = [json.loads(x) for f in files for x in open(f)]
    base = [r for r in rows if r.get("classes") == 2 and "O" in r and STRICT[name](r, reader)]
    if not base:  # 当たる影がまだ無ければ、条件を1つ緩めた影の近くを探す
        base = [r for r in rows if r.get("classes") == 2 and "O" in r
                and (STRICT["重さ・枝なし"](r, "T") or STRICT["重さ"](r, "T.") or STRICT["手順・枝なし"](r, "T."))]
    seen = {r["key"] for r in base}
    first, tried, found = len(base), 0, []
    end = time.time() + float(seconds)
    while time.time() < end and base:
        g = vary(rng, rng.choice(base)["tiles"])
        sh = usable(g, 4, 12)
        if not sh or hashlib.md5("|".join(outline_key(sh.out)).encode()).hexdigest()[:12] in seen:
            continue
        try:
            r = measure(rng, g, sh)
        except OverflowError:
            continue
        seen.add(r["key"])
        tried += 1
        if r["classes"] == 2 and "O" in r and STRICT[name](r, reader):
            base.append(r)
            found.append(r)
            print(json.dumps(r), flush=True)
    print(f"{name} {reader}: 元 {first}、付け直して調べた影 {tried}、当たり {len(found)}", file=sys.stderr)


def cmd_spread(name, reader, *files):
    """境目に当たる影のうち、似た影を除いた数。1枚を除いた6枚の影が同じになるものを、似た影とみなす。"""
    rows = {}
    for f in files:
        for x in open(f):
            r = json.loads(x)
            if r.get("classes") == 2 and "O" in r and STRICT[name](r, reader):
                rows[r["key"]] = r
    used, kept = set(), 0
    for r in rows.values():
        keys = set()
        for i in range(7):
            sh = Shadow(r["tiles"][:i] + r["tiles"][i + 1:])
            if sh.out:
                keys.add(outline_key(sh.out))
        if not keys & used:
            kept += 1
            used |= keys
    print(f"{name} {reader}: {len(rows)}影、似た影を除くと {kept}")


def cmd_swap(seed, seconds):
    """見えた形と同じ形のピースを入れて行き詰まることがあるか。

    ある埋め方で、1枚のピースと同じ形の所が2枚以上でできているとき、そこへその1枚を入れても最後まで埋まるかを数える。
    """
    n = spots = bad = 0
    for mix in (False, True):
        for _, _, sh in shadows(int(seed) + mix, float(seconds) / 2, mix, 8, 4, 12):
            S = Solver(sh)
            sols = S.solutions(10 ** 5)
            n += 1
            for c in S.start.cands:
                for s in sols:
                    over = [x for x in s if x != c and sh.clash(x, c)]
                    if c not in s and len(over) > 1 and sum(AREA2[sh.pieces[x].kind] for x in over) == AREA2[sh.pieces[c].kind]:
                        spots += 1
                        bad += not S.completable(S.place(S.start, c))
                        break
    print(f"{n}影、別の組でできた同じ形の所 {spots}、その形のピースを入れると埋まらなくなる所 {bad}")


def cmd_check(count="60"):
    rng = Random(3)
    while True:
        g = generate(rng, False, 40)
        if g and (sh := Shadow(g)).out and len(sh.out) == 4 and size_of(upright(sh.out))[0] < 2.9:
            break
    print("正方形の埋め方", len(Solver(sh).solutions()), "辺の長さを読んでも", len(Solver(sh, length_rule=True).solutions()))
    bad = n = 0
    for _, g, sh in shadows(5, 600, True, 4, 4, 12):
        n += 1
        answer = frozenset(sh.get(*t) for t in g)
        a = set(Solver(sh).solutions(10 ** 5))
        b = set(Solver(sh, length_rule=True).solutions(10 ** 5))
        bad += answer not in a or a != b
        if n >= int(count):
            break
    print(n, "影で、生成に使った埋め方が抜けた・長さの見方で埋め方が変わった:", bad)


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](*sys.argv[2:])
