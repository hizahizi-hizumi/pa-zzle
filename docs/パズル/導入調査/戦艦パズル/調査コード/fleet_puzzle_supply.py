#!/usr/bin/env python3
"""戦艦パズル（ゲーム ID fleet-puzzle）の問題供給の観点の調査コード。製品のコードではない。標準ライブラリだけを使う。

生成と分類は、難易度の観点が決めた案F（fleet_puzzle_levels.py）をそのまま使い、ここでは定義を変えない。
問題集を全部は作らず、レベルごとの標本から、件数の候補ごとの生成時間・似た問題・ファイルサイズを見積もる。

標本を作る（<D> はこのディレクトリ。1つの実行が約1分以内。候補番号の範囲が違うので同時に走らせてよい）:
  python3 <D>/fleet_puzzle_levels.py pool --level 1 --from 0   --count 12000 --out l1.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 2 --from 0   --count 6000  --out l2.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 3 --from 0   --count 3000  --out l3.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 4 --from 0   --count 400   --out l4a.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 4 --from 400 --count 600   --out l4b.jsonl
  python3 <D>/fleet_puzzle_levels.py pool --level 5 --from 0   --count 220   --out l5a.jsonl   # 220・440・660 からも同じ

集計する:
  python3 <D>/fleet_puzzle_supply.py yields  l*.jsonl     収率と時間（レベル・大きさ・船の一覧ごと）、件数ごとの生成時間
  python3 <D>/fleet_puzzle_supply.py similar l*.jsonl     回転・反転でそろえた重複、同じ・近い船の配置、件数ごとの見込み
  python3 <D>/fleet_puzzle_supply.py order   l*.jsonl     並び（前半と後半、同じ条件の連続、一番多い読みの流れ）
  python3 <D>/fleet_puzzle_supply.py pick    l*.jsonl     似た問題を除く規則と、大きさ・一覧ごとに順番に採る並びの費用
  python3 <D>/fleet_puzzle_supply.py bytes   l*.jsonl     1問の持ち方ごとのファイルサイズ
  python3 <D>/fleet_puzzle_supply.py verify  l*.jsonl     分類し直す時間と、答えが1つかの確かめ
  python3 <D>/fleet_puzzle_supply.py space                小さい盤で、違う船の配置がどれだけあるか
  python3 <D>/fleet_puzzle_supply.py play                 集め切る日数、新しい問題に当たる確率、台紙の広さ（計算）
"""
from __future__ import annotations

import gzip
import json
import math
import random
import statistics
import sys
import time
from collections import Counter, defaultdict
from functools import lru_cache

sys.dont_write_bytecode = True

from fleet_puzzle_levels import FLEETS, LEVELS, classify  # noqa: E402
from fleet_puzzle_model import Puzzle, bits, count_solutions, random_ships  # noqa: E402

COUNTS = (100, 200, 300, 500, 1000)  # 比べる件数（レベルごと）
NEAR = 2  # 船のマスの違い（片方にだけある船のマスの数）がこれ以下なら、近い配置と数える


def load(paths):
    q = [json.loads(s) for p in paths for s in open(p)]
    q.sort(key=lambda r: (r["want"], r["index"]))
    assert len({(r["want"], r["index"]) for r in q}) == len(q), "候補番号が重なっている"
    return q


def hits(Q, L):
    return [q for q in Q if q["want"] == L and q["level"] == L]


def wilson(h, n, z=1.96):
    p, d = h / n, 1 + z * z / n
    c, w = (p + z * z / 2 / n) / d, z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d
    return c - w, c + w


@lru_cache(None)
def turn_maps(n):
    """正方形の盤の、マスの番号の8通りの移し方。"""
    fs = [lambda r, c: (r, c), lambda r, c: (r, n - 1 - c), lambda r, c: (n - 1 - r, c), lambda r, c: (n - 1 - r, n - 1 - c)]
    fs += [lambda r, c, f=f: f(c, r) for f in fs[:4]]
    return [[(lambda t: t[0] * n + t[1])(f(i // n, i % n)) for i in range(n * n)] for f in fs]


def turned(cells, n):
    """マスの集まり（bit）を8通りに移したもの。"""
    b = list(bits(cells))
    return [sum(1 << m[i] for i in b) for m in turn_maps(n)]


def shown(q):
    return sum(1 << i for i, k in enumerate(q["key"].split("|")[4]) if k != ".")


def canon_problem(q):
    """船の配置と見せるマスを、回転・反転でそろえた値。数字と形は船の配置から決まる。"""
    n = q["size"][0]
    return n, min(zip(turned(q["ship"], n), turned(shown(q), n)))


def canon_numbers(q):
    """船の一覧と外の数字を、回転・反転でそろえた値。遊ぶ人が最初に見る数字が同じかを見る。"""
    r, c = q["key"].split("|")[2:4]
    return tuple(q["fleet"]), min((a[::i], b[::j]) for a, b in ((r, c), (c, r)) for i in (1, -1) for j in (1, -1))


def cmd_yields(Q):
    print("L | 候補 | 当たり | 収率（95%区間） | 1候補 平均/最大 ms | CPU秒/問 | " + " | ".join(f"{n}問 CPU分" for n in COUNTS))
    tot = 0
    for L in LEVELS:
        v = [q for q in Q if q["want"] == L]
        h = sum(q["level"] == L for q in v)
        ms = [q["ms"] for q in v]
        s = sum(ms) / 1000 / h
        tot += s
        lo, hi = wilson(h, len(v))
        print(L, len(v), h, f"{h / len(v):.3f}（{lo:.3f}〜{hi:.3f}）", f"{statistics.mean(ms):.1f}/{max(ms):.0f}", f"{s:.3f}",
              *(f"{s * n / 60:.1f}" for n in COUNTS), sep=" | ")
    print("合計", *(f"{n}問: {tot * n / 60:.1f}分" for n in COUNTS))
    for L in LEVELS:
        print(f"L{L} 大きさ×船の一覧ごとの 当たり/候補（問題集に占める割合）")
        total = len(hits(Q, L))
        for n in LEVELS[L]["sizes"]:
            for fl in FLEETS[n]:
                v = [q for q in Q if q["want"] == L and q["size"][0] == n and tuple(q["fleet"]) == fl]
                h = sum(q["level"] == L for q in v)
                print(f"  {n}×{n} {fl}: {h}/{len(v)} = {h / len(v):.2f}（{h / total:.0%}）")


def cmd_similar(Q):
    seen = {}
    for L in LEVELS:
        for q in hits(Q, L):
            seen.setdefault(canon_problem(q), []).append((L, q["index"]))
    print("回転・反転でそろえて同じ問題（全レベル）:", sum(len(v) - 1 for v in seen.values()))
    by_size = defaultdict(list)
    for L in LEVELS:
        for q in hits(Q, L):
            by_size[q["size"][0]].append((L, q["index"], q["ship"], turned(q["ship"], q["size"][0]), tuple(q["fleet"])))
    pairs = Counter()
    ex = {}
    for n, v in by_size.items():
        for i, (La, ia, _, ta, fa) in enumerate(v):
            for Lb, ib, sb, _, fb in v[:i]:
                d = min((t ^ sb).bit_count() for t in ta)
                if d <= 4:
                    for k in (0, 2, 4):
                        if d <= k:
                            pairs[n, min(La, Lb), max(La, Lb), k] += 1
                    ex.setdefault((n, d), ((La, ia), (Lb, ib)))
    print("組の数: 盤 レベル組 船のマスの違い 0以下/2以下/4以下 ÷ 全部の組")
    rate = Counter()
    for n in sorted(by_size):
        c = Counter(x[0] for x in by_size[n])
        for a in sorted(c):
            for b in sorted(c):
                if a <= b:
                    m = c[a] * (c[a] - 1) // 2 if a == b else c[a] * c[b]
                    print(f"  {n}×{n} L{a}-L{b} 問題 {c[a]},{c[b]}: {pairs[n, a, b, 0]}/{pairs[n, a, b, 2]}/{pairs[n, a, b, 4]} ÷ {m}")
    print("例（盤, 違い）:", ex)
    # 件数 N のときの組の見込み。標本の組の割合が N でも同じとして、組の数を (N/標本)^2 倍する。
    for k in (0, 2, 4):
        out = []
        for N in COUNTS:
            e = Counter()
            for (n, a, b, kk), x in pairs.items():
                if kk == k:
                    e[f"L{a}" if a == b else f"L{a}-L{b}"] += x * N / len(hits(Q, a)) * N / len(hits(Q, b))
            out.append(f"{N}問 {sum(e.values()):.1f}" + (" (" + "、".join(f"{x} {y:.1f}" for x, y in sorted(e.items())) + ")" if e else ""))
        print(f"違い {k} 以下の組の見込み:", " / ".join(out))
    for L in LEVELS:
        g = defaultdict(set)
        h = hits(Q, L)
        for q in h:
            g[canon_numbers(q)].add(canon_problem(q)[1][0])
        print(f"L{L} 当たり {len(h)}: 船の一覧と外の数字が同じ（回転・反転でそろえる）問題 {len(h) - len(g)}、うち船の配置が違うもの {sum(len(x) - 1 for x in g.values())}")


def flow(q):
    """止まった所の読みの種類の並び（終盤を除き、続く同じ読みは1つにまとめる）。"""
    out = []
    for t, und, *_ in q["stalls"]:
        if und > 6 and (not out or out[-1] != t):
            out.append(t)
    return ">".join(out)


def cmd_order(Q):
    for L in LEVELS:
        h = hits(Q, L)
        m = len(h) // 2
        a, b = h[:m], h[m:]
        key = "list_all" if L <= 2 else "look"
        row = []
        for name, f in ((key, lambda q: q["f"][key]), ("入口", lambda q: q["f"]["entry"]), ("船のマス", lambda q: q["f"]["ship"]),
                        ("見せる", lambda q: q["given"])):
            row.append(f"{name} {statistics.median(map(f, a))}/{statistics.median(map(f, b))}")
        cond = [(q["size"][0], tuple(q["fleet"])) for q in h]
        run = best = 1
        for x, y in zip(cond, cond[1:]):
            run = run + 1 if x == y else 1
            best = max(best, run)
        same = sum(x == y for x, y in zip(cond, cond[1:])) / (len(cond) - 1)
        fl = Counter(map(flow, h))
        look = sorted(q["f"][key] for q in h)
        print(f"L{L} {len(h)}問 前半/後半の中央値: {'、'.join(row)}。隣と大きさ・一覧が同じ {same:.2f}（最長 {best} 問続く）。"
              f"大きさの割合 {dict(Counter(q['size'][0] for q in h))}。読みの流れ {len(fl)} 通り、多い順 {fl.most_common(3)}。"
              f"{key} の最大 {look[-1]}、90% {look[int(.9 * len(look))]}")


def cmd_pick(Q):
    # 1. 候補番号の順に採り、すでに採ったものと似た問題を除く。同じ大きさなら、レベルをまたいで比べる。
    for name, near, numbers in (("除かない", -1, False), ("船の配置が同じか、外の数字が同じ", 0, True),
                                (f"船のマスの違い {NEAR} 以下か、外の数字が同じ", NEAR, True), ("船のマスの違い 4 以下か、外の数字が同じ", 4, True)):
        for per in (500, 1000):
            taken, nums, out = defaultdict(list), set(), []
            for L in (1, 2):  # 似た問題が出たのは L1・L2 の盤だけ
                got = drop = 0
                last = None
                for q in hits(Q, L):
                    if got == per:
                        break
                    n = q["size"][0]
                    ts = turned(q["ship"], n)
                    if numbers and canon_numbers(q) in nums or any((t ^ s).bit_count() <= near for s in taken[n] for t in ts):
                        drop += 1
                        continue
                    taken[n].append(q["ship"])
                    nums.add(canon_numbers(q))
                    got += 1
                    last = q["index"]
                out.append(f"L{L} {got}問（除いた {drop}、候補番号 {last} まで）")
            print(f"- {name}: 各{per}問 " + "、".join(out))
    # 2. 大きさ×船の一覧の組から順番に1問ずつ採る（組の数は同じになり、隣どうしの組は必ず違う）
    print("大きさ×船の一覧ごとに同じ数だけ採るときの CPU秒/問（候補番号の順に採るときとの比）と、組ごとの読みの量の中央値")
    for L in LEVELS:
        key = "list_all" if L <= 2 else "look"
        cost, med = [], []
        allv = [q for q in Q if q["want"] == L]
        for n in LEVELS[L]["sizes"]:
            for fl in FLEETS[n]:
                v = [q for q in allv if q["size"][0] == n and tuple(q["fleet"]) == fl]
                h = [q for q in v if q["level"] == L]
                cost.append(sum(q["ms"] for q in v) / 1000 / len(h))
                med.append(f"{n}×{n}/{sum(fl)}マス {statistics.median(q['f'][key] for q in h)}")
        base = sum(q["ms"] for q in allv) / 1000 / len(hits(Q, L))
        print(f"L{L}: {statistics.mean(cost):.3f}（{statistics.mean(cost) / base:.2f}倍）、一番かかる組 {max(cost):.2f}秒/問。{key} {'、'.join(med)}")
    v = [q["f"]["look"] for q in hits(Q, 5)]
    print("L5 の先読みの分布:", sorted(Counter(v).items()))


def cmd_bytes(Q):
    m = min(len(hits(Q, L)) for L in LEVELS)

    def ints(q):
        return [q["f"]["look"], q["f"]["two"], q["f"]["list_all"], len(q["stalls"])]

    def compact(q):
        n = q["size"][0]
        return [n, FLEETS[n].index(tuple(q["fleet"])), f"{q['ship']:x}", list(bits(shown(q)))]

    forms = {
        "盤面の文字列だけ（key）": lambda q: [q["key"]],
        "盤面の文字列＋小さな整数4つ": lambda q: [q["key"], *ints(q)],
        "大きさ・一覧の番号・答えの船（16進）・見せるマスの番号＋整数4つ": lambda q: [*compact(q), *ints(q)],
        "候補番号だけ＋整数4つ（毎回作り直す）": lambda q: [q["index"], *ints(q)],
    }
    print(f"各レベル {m} 問の標本から、件数に比例させた（gzip は標本より多くまとめるほど少し縮むので、多めの見積もり）")
    for name, f in forms.items():
        raw = json.dumps([[f(q) for q in hits(Q, L)[:m]] for L in LEVELS], separators=(",", ":")).encode()
        z = len(gzip.compress(raw, 9))
        print(f"- {name}: 1問 {len(raw) / 5 / m:.0f}B / gzip {z / 5 / m:.0f}B。" +
              "、".join(f"各{N}問 {len(raw) / m * N / 1000:.0f}/{z / m * N / 1000:.0f}KB" for N in COUNTS))


def cmd_verify(Q):
    for L in LEVELS:
        h = hits(Q, L)[:100]
        t = time.perf_counter()
        again = [classify(Puzzle.parse(q["key"])) for q in h]
        t1 = time.perf_counter()
        res = [count_solutions(Puzzle.parse(q["key"])) for q in h]
        t2 = time.perf_counter()
        ok = sum(c["level"] == L and c["f"] == q["f"] for c, q in zip(again, h))
        one = sum(n == 1 and not cut and next(iter(found)) == q["ship"] for (n, _, cut, found), q in zip(res, h))
        print(f"L{L} {len(h)}問: 分類と特徴が同じ {ok}、答えが1つで同じ {one}、1問 分類 {(t1 - t) / len(h) * 1000:.0f}ms・数え上げ {(t2 - t1) / len(h) * 1000:.0f}ms")


def cmd_space(sec=8.0):
    """無作為に置いた配置が、回転・反転でそろえて一致する割合の逆数 = 同じ出やすさなら何通りに当たるか。"""
    for n in (6, 7):
        for fl in FLEETS[n]:
            rng = random.Random(f"space/{n}/{fl}")
            c = Counter()
            k = 0
            t = time.time()
            while time.time() - t < sec:
                for _ in range(500):
                    c[min(turned(random_ships(n, n, fl, rng)[1], n))] += 1
                k += 500
            same = sum(x * (x - 1) // 2 for x in c.values())
            print(f"{n}×{n} {fl}: {k} 回置いて同じ配置の組 {same}、実効の配置の数 約 {k * (k - 1) / 2 / same if same else math.inf:,.0f}")


def cmd_play():
    print("N | 1日1/3/5/10問で集め切る日数 | k=30/100/300回遊んだ後、次が新しい確率（全状態から抽選） | 10問が占める割合")
    for N in COUNTS:
        print(N, "/".join(f"{math.ceil(N / d)}" for d in (1, 3, 5, 10)),
              "/".join(f"{(1 - 1 / N) ** k:.2f}" for k in (30, 100, 300)), f"{10 / N:.1%}", sep=" | ")
    # 台紙: frontend/src/features/zukan/ui/zukan-sheet-layout.ts の値と式（狭い画面）
    print("台紙の行の数と高さ（zukan-sheet-layout.ts の式。見える高さは 高さ−180）")
    for name, w, h in (("iPhone 6 相当", 375, 667), ("iPhone 16 相当", 393, 659)):
        width = w - 2 * (8 + round(min(8, max(5, w * .015))) + 8)
        for N in COUNTS:
            sq = 30 if N <= 250 else 24
            cols = width // sq
            rows = math.ceil(N / cols)
            print(f"  {name} {N}問: {cols}列×{rows}行、1枠 {width / cols:.1f}px、高さ {rows * width / cols:.0f}px（見える高さ {h - 180} の {rows * width / cols / (h - 180):.1f} 倍）")
    # 1問の時間の代わりに、盤の大きさが同じ美術館の基準時間の中央値を使う（美術館成績評価.md の W4）
    for s, L in zip((76, 123, 156, 205, 277), LEVELS):
        print(f"L{L} 1問 {s}秒とすると:", "、".join(f"{N}問 {s * N / 3600:.0f}時間" for N in COUNTS))


if __name__ == "__main__":
    cmd, paths = sys.argv[1], sys.argv[2:]
    {"yields": cmd_yields, "similar": cmd_similar, "order": cmd_order, "pick": cmd_pick, "bytes": cmd_bytes, "verify": cmd_verify,
     "space": lambda *_: cmd_space(), "play": lambda *_: cmd_play()}[cmd](load(paths) if paths else None)
