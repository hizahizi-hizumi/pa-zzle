"""ビルディングパズルの問題供給の計測: 件数・4×4 の割合・近い問題・生成時間・問題集の大きさ。標準ライブラリだけ。

作り方と分類は skyscrapers_difficulty.py の candidate・judge をそのまま使う。乱数は全部 seed 固定で、採る順は候補番号の順
（並べる数や止めた位置に依らない）。<pool> は作業用の JSONL で、リポジトリには置かない。

    python3 skyscrapers_supply.py cities                     4×4・5×5 の街の全数（向きを除く）と、レベル1・2の条件で解ける街の数
    python3 skyscrapers_supply.py city4 --tries 200          4×4 の街ごとに、レベル1の問題が何問取れるか
    python3 skyscrapers_supply.py pool --out <pool> --want 1=1500 2=960 3=500 4=250 5=100
                                                             （unique・flip の記録した値は 2=500 で止めた時点のもの）
    python3 skyscrapers_supply.py stats --pool <pool>        収率・時間・同じ問題・同じ街・近い問題
    python3 skyscrapers_supply.py rules --pool <pool>        レベル1の 4×4 の割合と、同じ街の上限ごとに、500問そろうか
    python3 skyscrapers_supply.py unique --pool <pool>       採る前の当たりの全部の、答えの数
    python3 skyscrapers_supply.py flip --pool <pool>         高さの大小の反転で、答え・数・レベルが保たれるか
    python3 skyscrapers_supply.py size --pool <pool>         1問の持ち方ごとの問題集の大きさ
    python3 skyscrapers_supply.py days                       件数ごとの、集めるのにかかる日数と、遊んだ問題に当たる割合
    python3 skyscrapers_supply.py expected --pool <pool> --out <パス>   移植の期待値（同じ問題・同じ街のキー、近さ、街の全数）
"""

import argparse
import gzip
import itertools
import json
import random
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor

from skyscrapers_difficulty import (
    MAKING, SIZES, candidate, clues_of, count_solutions, geometry, judge, pct, reduce_clues, solve, solved,
)
from skyscrapers_difficulty_plans import turned

WORKERS = 2


# ---- 向きを除いたキーと近さ


def turned_square(n, sq, k):
    """街の回転・裏返し。k の意味は turned（外の数字）と同じ。"""
    at = lambda r, c: sq[r * n + c]
    out = [[at(r, c) for c in range(n)] for r in range(n)]
    if k & 4:
        out = [list(x) for x in zip(*out)]
    if k & 1:
        out = [r[::-1] for r in out]
    if k & 2:
        out = out[::-1]
    return [h for r in out for h in r]


def city_key(n, sq):
    return min(tuple(turned_square(n, sq, k)) for k in range(8))


def problem_key(g, clues):
    return min(tuple(turned(g, clues, k)) for k in range(8))


def gap(g, a, b):
    """外の数字の違う所の数。b を回転・裏返しして最も小さくなる向きで数える（数字なしも1つの値とみなす）。"""
    return min(sum(x != y for x, y in zip(a, turned(g, b, k))) for k in range(8))


# ---- 街の全数


def all_squares(n):
    rows = list(itertools.permutations(range(1, n + 1)))

    def go(done):
        if len(done) == n:
            yield [h for r in done for h in r]
            return
        for r in rows:
            if all(x != y for d in done for x, y in zip(d, r)):
                yield from go(done + [r])

    yield from go([])


def solvable_job(job):
    n, squares = job
    g = geometry(n)
    out = []
    for sq in squares:
        clues = clues_of(g, sq)
        out.append(tuple(solved(solve(g, clues, w)[1]) for w in (4, 6, 10**9)))
    return out


def cmd_cities(_):
    for n in (4, 5):
        t = time.time()
        g = geometry(n)
        views = Counter()
        kept, total = [], 0
        for sq in all_squares(n):
            total += 1
            c = tuple(clues_of(g, sq))
            views[c] += 1
            if tuple(sq) == city_key(n, sq):
                kept.append((sq, c))
        single = [sq for sq, c in kept if views[c] == 1]
        chunks = [(n, single[i:i + 200]) for i in range(0, len(single), 200)]
        with ProcessPoolExecutor(WORKERS) as ex:
            flags = [x for part in ex.map(solvable_job, chunks) for x in part]
        print(f"{n}x{n}: 街 {total}、向きを除いて {len(kept)}。数字を全部出して答えが1つ {sum(views[c] for c in views if views[c] == 1)}"
              f"（向きを除いて {len(single)}）。1本の読みだけで解ける街（向きを除いて）: 重さ4まで {sum(f[0] for f in flags)}"
              f" / 6まで {sum(f[1] for f in flags)} / 上限なし {sum(f[2] for f in flags)}  {time.time() - t:.0f}秒")


def city4_job(job):
    sq, tries = job
    g = geometry(4)
    found = {}
    for t in range(tries):
        light, rounds, keep = MAKING[1][t % len(MAKING[1])]
        rng = random.Random(f"city4-{''.join(map(str, sq))}-{t}")
        clues = reduce_clues(g, clues_of(g, sq), rng, light, rounds, round(keep * 16))
        if judge(g, clues)[0] == 1:
            found.setdefault(problem_key(g, clues), t)
    return list(found)


def cmd_city4(args):
    g = geometry(4)
    squares = [sq for sq in all_squares(4) if tuple(sq) == city_key(4, sq)]
    squares = [sq for sq in squares if solved(solve(g, clues_of(g, sq), 4)[1])]
    with ProcessPoolExecutor(WORKERS) as ex:
        got = list(ex.map(city4_job, [(sq, args.tries) for sq in squares], chunksize=4))
    print(f"重さ4までで解ける 4×4 の街 {len(squares)}、レベル1の問題が取れる街 {sum(bool(x) for x in got)}、"
          f"違う問題 {sum(map(len, got))}、1つの街あたり {pct([len(x) for x in got if x], 0)}")
    for d in (1, 3, 4, 5, 6, 7, 8):
        per = []
        for probs in got:
            chosen = []
            for p in probs:
                if all(gap(g, p, q) >= d for q in chosen):
                    chosen.append(p)
            per.append(len(chosen))
        print(f"  同じ街どうしの近さ {d} 以上だけ採る: 計 {sum(per)}、1つの街あたり {pct([x for x in per if x], 0)}、"
              + "、".join(f"街ごとに{k}問まで {sum(min(k, x) for x in per)}" for k in (1, 2, 3, 5)))


# ---- 問題を集める


def pool_job(job):
    level, indexes = job
    out = []
    for i in indexes:
        t = time.process_time()
        n, how, p = candidate(level, i)
        got, why, f = judge(geometry(n), p[1]) if p else (None, "no-city", None)
        row = {"stream": level, "index": i, "n": n, "keep": how[2], "level": got, "why": why, "sec": time.process_time() - t}
        if got:
            row |= {"sq": p[0], "clues": p[1]} | {k: f[k] for k in ("stalls", "h7", "cross", "weight", "entry")}
        out.append(row)
    return out


def cmd_pool(args):
    """レベルごとに、当たりが want 問になる候補番号まで調べる。"""
    want = {int(k): int(v) for k, v in (x.split("=") for x in args.want)}
    with ProcessPoolExecutor(WORKERS) as ex, open(args.out, "a") as fh:
        for level, target in want.items():
            t, begin, hits, seen = time.time(), 0, 0, 0
            while hits < target:
                part = 16
                jobs = [(level, range(begin + k * part, begin + (k + 1) * part)) for k in range(8)]
                begin += 8 * part
                for row in itertools.chain.from_iterable(ex.map(pool_job, jobs)):
                    if hits < target:
                        seen += 1
                        hits += row["level"] == level
                        fh.write(json.dumps(row) + "\n")
            print(f"L{level} {hits}/{seen} {time.time() - t:.0f}秒", flush=True)


def load(path):
    rows = {}
    with open(path) as fh:
        for x in fh:
            r = json.loads(x)
            rows[r["stream"], r["index"]] = r
    return [rows[k] for k in sorted(rows)]


def hits_of(rows, level):
    return [r for r in rows if r["stream"] == level and r["level"] == level]


def wilson(k, n, z=1.96):
    p = k / n
    mid = p + z * z / (2 * n)
    half = z * ((p * (1 - p) + z * z / (4 * n)) / n) ** 0.5
    return (mid - half) / (1 + z * z / n), (mid + half) / (1 + z * z / n)


def cmd_stats(args):
    rows = load(args.pool)
    print("## 収率と時間（Python の CPU）")
    for lv in range(1, 6):
        whole = [r for r in rows if r["stream"] == lv]
        for n in ([None] if len(SIZES[lv]) == 1 else [None, *SIZES[lv]]):
            v = [r for r in whole if n in (None, r["n"])]
            k = sum(r["level"] == lv for r in v)
            sec = sum(r["sec"] for r in v)
            ts = sorted(r["sec"] for r in v)
            lo, hi = wilson(k, len(v))
            print(f"L{lv} {n or '全部'} {k}/{len(v)} = {k / len(v):.3f}（95% {lo:.3f}〜{hi:.3f}） 1問 {sec / k:.3f}秒"
                  f" 1候補 平均 {1000 * sec / len(v):.0f} / p95 {1000 * ts[int(0.95 * len(ts))]:.0f} / 最大 {1000 * ts[-1]:.0f} ms"
                  f" 500問 {500 * sec / k / 60:.1f}分（{500 * sec / len(v) / hi / 60:.1f}〜{500 * sec / len(v) / lo / 60:.1f}）")
        print("   外れ", dict(Counter(r["why"] if r["level"] is None else f"L{r['level']}" for r in whole if r["level"] != lv)))
        v = hits_of(rows, lv)
        print("   数字を残す下限ごと", dict(Counter(r["keep"] for r in v)), " ".join(
            f"{n}x{n}: 数字{pct([sum(c > 0 for c in r['clues']) for r in v if r['n'] == n])} 手詰まり{pct([r['stalls'] for r in v if r['n'] == n])}"
            for n in SIZES[lv]))

    print("## 同じ問題・同じ街（採る規則なし、当たりの先頭から）")
    cities = defaultdict(set)
    for lv in range(1, 6):
        for n in SIZES[lv]:
            g = geometry(n)
            v = [r for r in hits_of(rows, lv) if r["n"] == n][: args.first]
            probs = Counter(problem_key(g, r["clues"]) for r in v)
            towns = Counter(city_key(n, r["sq"]) for r in v)
            cities[lv, n] = set(towns)
            gaps = [[], []]
            turns = [[tuple(turned(g, r["clues"], k)) for k in range(8)] for r in v]
            keys = [city_key(n, r["sq"]) for r in v]
            for i in range(len(v)):
                for j in range(i):
                    d = min(sum(x != y for x, y in zip(turns[i][0], b)) for b in turns[j])
                    gaps[keys[i] == keys[j]].append(d)
            low = lambda xs: " ".join(f"≤{d}:{sum(x <= d for x in xs)}" for d in (0, 2, 4, 6))
            print(f"L{lv} {n}x{n} {len(v)}問: 違う問題 {len(probs)}、違う街 {len(towns)}、1つの街の最多 {max(towns.values(), default=0)}"
                  f" / 近さ（同じ街の組） {low(gaps[1])} 最小 {min(gaps[1], default='-')} / 近さ（違う街の組） {low(gaps[0])} 最小 {min(gaps[0], default='-')}")
    for (a, n), (b, m) in itertools.combinations(sorted(cities), 2):
        if n == m:
            print(f"L{a} と L{b} の {n}x{n} で同じ街 {len(cities[a, n] & cities[b, n])}")


# ---- 規則ごとに、そろうか


def choose(rows, level, quota, per_city, near, taken=None, everywhere=True):
    """候補番号の順に採る。quota は大きさごとの件数、per_city は大きさごとの同じ街の上限（書いていない大きさは1）、
    near は外の数字の違いの下限。everywhere なら同じ大きさの全部の問題と、そうでなければ同じ街の問題とだけ比べる。
    taken は先に採った問題（ほかのレベルを含む）。"""
    taken = taken if taken is not None else defaultdict(list)
    out, count, last, why = [], Counter(), 0, Counter()
    for r in hits_of(rows, level):
        n = r["n"]
        if count[n] >= quota.get(n, 0):
            continue
        g = geometry(n)
        town = city_key(n, r["sq"])
        if sum(t == town for t, _ in taken[n]) >= per_city.get(n, 1):
            why["同じ街"] += 1
            continue
        turns = [turned(g, r["clues"], k) for k in range(8)]
        if any(sum(x != y for x, y in zip(c, b)) < near for t, c in taken[n] if everywhere or t == town for b in turns):
            why["近い"] += 1
            continue
        taken[n].append((town, r["clues"]))
        count[n] += 1
        out.append(r)
        last = r["index"]
    return out, count, last, why


def cmd_rules(args):
    rows = load(args.pool)
    v = hits_of(rows, 1)
    print(f"L1 の当たり {len(v)}（{dict(Counter(r['n'] for r in v))}）、候補 {sum(r['stream'] == 1 for r in rows)}")
    for four, cap, near, everywhere in [(0, 1, 3, True)] + [
        (four, cap, near, everywhere)
        for four, caps in ((50, (1, 2)), (100, (1, 2, 3)), (150, (2, 3)), (250, (3, 5, 99)))
        for cap in caps for near, everywhere in ((1, True), (3, True), (4, True))
    ]:
        out, count, last, why = choose(rows, 1, {4: four, 5: 500 - four}, {4: cap}, near, None, everywhere)
        towns = Counter(city_key(4, r["sq"]) for r in out if r["n"] == 4)
        print(f"4×4 {four}問・同じ街 {cap}問まで・近さ {near} 以上（{'全部と' if everywhere else '同じ街とだけ'}）: 4×4 {count[4]}（街 {len(towns)}）"
              f" 5×5 {count[5]}、候補番号 {last} まで、飛ばした {dict(why)}")
    print("推奨の規則（4×4 は100問・同じ街2問まで、5×5 以上は街を1度だけ、近さ3以上、レベルをまたぐ）")
    taken = defaultdict(list)
    for lv in range(1, 6):
        quota = {1: {4: 100, 5: 400}}.get(lv, dict.fromkeys(SIZES[lv], 500 // len(SIZES[lv])))
        out, count, last, why = choose(rows, lv, quota, {4: 2}, 3, taken)
        print(f"L{lv} 当たり {len(hits_of(rows, lv))} → 採れた {dict(count)}（枠 {quota}）、候補番号 {last} まで、飛ばした {dict(why)}")


# ---- 答えが1つか（街の全数で確かめる。6×6・7×7 は skyscrapers_difficulty.py の探索で数える）


def count_job(job):
    n, clues = job
    return count_solutions(geometry(n), clues)


def cmd_unique(args):
    rows = [r for lv in range(1, 6) for r in hits_of(load(args.pool), lv)]
    for n in (4, 5):
        g = geometry(n)
        squares = list(all_squares(n))
        marks = [[bytearray(len(squares)) for _ in range(n + 1)] for _ in range(4 * n)]
        for i, sq in enumerate(squares):
            for p, c in enumerate(clues_of(g, sq)):
                marks[p][c][i] = 1
        sets = [[int.from_bytes(m, "big") for m in side] for side in marks]
        out = Counter()
        for r in rows:
            if r["n"] == n:
                left = -1
                for p, c in enumerate(r["clues"]):
                    if c:
                        left &= sets[p][c]
                out[left.bit_count()] += 1
        print(f"{n}x{n} 答えの数ごとの問題の数（全数で確かめた） {dict(out)}")
    with ProcessPoolExecutor(WORKERS) as ex:
        big = [(r["n"], r["clues"]) for r in rows if r["n"] >= 6]
        print("6x6・7x7（探索）", dict(Counter(ex.map(count_job, big, chunksize=20))))


# ---- 高さの大小の反転


def cmd_flip(args):
    rows = load(args.pool)
    for lv in range(1, 6):
        for n in SIZES[lv]:
            g = geometry(n)
            v = [r for r in hits_of(rows, lv) if r["n"] == n][: args.first]
            same_city = one = same_level = same_sum = 0
            for r in v:
                back = [n + 1 - h for h in r["sq"]]
                clues = [c if r["clues"][i] else 0 for i, c in enumerate(clues_of(g, back))]
                same_city += city_key(n, back) == city_key(n, r["sq"])
                ok = solved(solve(g, clues, 24, 1)[1])
                one += ok
                same_level += ok and judge(g, clues)[0] == lv
                same_sum += problem_key(g, clues) == problem_key(g, r["clues"])
            print(f"L{lv} {n}x{n} {len(v)}問: 反転した街が元の街の向き違い {same_city}、外の数字が同じ {same_sum}、"
                  f"同じ場所の数字だけで読んで解ける {one}、同じレベル {same_level}")


# ---- 問題集の大きさ


def text(clues):
    return "".join(str(c) if c else "." for c in clues)


def cmd_size(args):
    rows = load(args.pool)
    forms = {
        "外の数字の文字列": lambda r: text(r["clues"]),
        "外の数字＋作業量2つ": lambda r: [text(r["clues"]), r["stalls"], r["h7"]],
        "外の数字＋作業量3つ": lambda r: [text(r["clues"]), r["stalls"], r["h7"], r["cross"]],
        "外の数字＋答え＋作業量3つ": lambda r: [text(r["clues"]), "".join(map(str, r["sq"])), r["stalls"], r["h7"], r["cross"]],
        "候補番号＋作業量3つ": lambda r: [r["index"], r["stalls"], r["h7"], r["cross"]],
    }
    for name, form in forms.items():
        # 当たりがいちばん少ないレベルに件数をそろえて測り、1問あたりから見積もる
        k = min(500, *(len(hits_of(rows, lv)) for lv in range(1, 6)))
        body = json.dumps({"generatorVersion": "1", "levels": {lv: [form(r) for r in hits_of(rows, lv)[:k]] for lv in range(1, 6)}}, separators=(",", ":")).encode()
        raw, packed = len(body) / (5 * k), len(gzip.compress(body, 9)) / (5 * k)
        print(f"{name}: 1問 {raw:.1f} / gzip {packed:.1f} バイト（各{k}問で実測） → " + "、".join(
            f"各{m}問 {raw * 5 * m / 1000:.0f} / {packed * 5 * m / 1000:.0f} KB" for m in (200, 300, 500, 1000)))


# ---- 日数


def cmd_days(_):
    for total in (200, 300, 500, 1000):
        lucky = total * sum(1 / k for k in range(1, total + 1))
        limit = next(m for m in itertools.count(1) if 1 - (1 - 1 / total) ** (m + 1) > 0.1)
        print(f"各{total}問（計{5 * total}）: 1つのレベルを全部集める日数 " + "、".join(
            f"1日{k}問 {total / k:.0f}日" for k in (1, 3, 5, 10))
            + f"（全レベルはその5倍）。出題対象を全状態のまま全部に当たるまでの期待回数 {lucky:.0f}。"
            f"次の1問が遊んだ問題になる割合が10%以下 {limit}回まで、30回後 {1 - (1 - 1 / total) ** 30:.2f}、"
            f"100回後 {1 - (1 - 1 / total) ** 100:.2f}")


# ---- 移植の期待値


def cmd_expected(args):
    rows = load(args.pool)
    cases = []
    for lv in range(1, 6):
        for n in SIZES[lv]:
            g = geometry(n)
            v = [r for r in hits_of(rows, lv) if r["n"] == n][:4]
            for r in v:
                back = [n + 1 - h for h in r["sq"]]
                cases.append({
                    "level": lv, "n": n, "clues": text(r["clues"]), "answer": "".join(map(str, r["sq"])),
                    "problemKey": text(problem_key(g, r["clues"])), "cityKey": "".join(map(str, city_key(n, r["sq"]))),
                    "turns": [text(turned(g, r["clues"], k)) for k in range(8)],
                    "reversedCityKey": "".join(map(str, city_key(n, back))),
                    "gapToFirst": gap(g, v[0]["clues"], r["clues"]),
                })
    four = [r for r in hits_of(rows, 1) if r["n"] == 4]
    g = geometry(4)
    towns = defaultdict(list)
    for r in four:
        towns[city_key(4, r["sq"])].append(r)
    pairs = [{"a": text(a["clues"]), "b": text(b["clues"]), "gap": gap(g, a["clues"], b["clues"])}
             for v in list(towns.values())[:12] for a, b in [v[:2]] if len(v) > 1]
    out = {
        "about": "ビルディングパズルの問題供給の移植の期待値。clues は [行0の左, 行0の右, …, 列0の上, 列0の下, …] で「.」は数字なし。"
        "problemKey と cityKey は回転・裏返しの8通りのうち最小のもの（clues は数字なしを0として比べる）。gap は向きを合わせたときの、外の数字の違う所の数の最小。",
        "cases": cases, "sameCityPairs4x4": pairs,
    }
    with open(args.out, "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print(len(cases), len(pairs))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("cities").set_defaults(run=cmd_cities)
    p = sub.add_parser("city4")
    p.add_argument("--tries", type=int, default=200)
    p.set_defaults(run=cmd_city4)
    p = sub.add_parser("pool")
    p.add_argument("--out", required=True)
    p.add_argument("--want", nargs="+", required=True)
    p.set_defaults(run=cmd_pool)
    for name, run in (("stats", cmd_stats), ("rules", cmd_rules), ("unique", cmd_unique), ("flip", cmd_flip), ("size", cmd_size), ("expected", cmd_expected)):
        p = sub.add_parser(name)
        p.add_argument("--pool", required=True)
        p.add_argument("--first", type=int, default=250)
        if name == "expected":
            p.add_argument("--out", required=True)
        p.set_defaults(run=run)
    sub.add_parser("days").set_defaults(run=cmd_days)
    a = ap.parse_args()
    a.run(a)
