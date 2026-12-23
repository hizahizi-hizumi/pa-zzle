#!/usr/bin/env python3
"""経路接続（ゲーム ID line-connect）の採点の前提の調査コード。

決まった5つのレベル（難易度の観点の案F）の問題で、読まずに試す解き方の損と、線の引き直しが何を表すかを測る。
盤面・読むモデル・生成・素朴な解き方は難易度と問題供給の観点のコードを import して使い、変えない。
標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。人の時間は測らない。

問題: 問題供給の条件（STREAMS）ごとに seed 1000 から作り、レベルに当たって除く条件に当たらないものを QUOTA 問ずつ。
      それに、line_connect_difficulty.expected.json のうち、レベルが付いて除く条件に当たらないものを足す（調べた時点の期待値は48問で、足したのは31問）。

再現（<D> はこのファイルのあるディレクトリ。どれも途中から再開できるので、--limit 秒で区切ってくり返す。2プロセスまで並べた）:
  C="python3 <D>/line_connect_scoring.py"
  $C collect --out p0.jsonl --part 0/2 --limit 55      # 「残り0」になるまで。--part 1/2 も同じ
  $C measure --inp p0.jsonl p1.jsonl --out m0.jsonl --part 0/2 --limit 55
  $C report --inp m0.jsonl m1.jsonl

決まった問題集（各レベル500問）で測り、案の配点で模型ごとの点を比べるとき:
  P=frontend/src/games/line-connect/problem/problem-pool.json
  $C pool --inp $P --out q.jsonl --each 40              # レベルごとに等間隔で選ぶ
  $C measure --pool-only --inp q.jsonl --out n0.jsonl --part 0/3 --limit 550
  $C points --inp n0.jsonl n1.jsonl n2.jsonl
  $C reference --inp $P                                 # 2,500問の基準時間の分布
"""
import argparse
import itertools
import json
import os
import random
import statistics
import time
from collections import Counter

import line_connect_difficulty as lc
import line_connect_difficulty_compare as cmp
import line_connect_difficulty_naive as naive
import line_connect_supply as supply

QUOTA = {1: 7, 2: 4, 3: 4, 4: 4, 5: 3}  # 生成の条件（盤面と線の本数）1つあたりの問題数
DRAW_CAP = 20000  # 順に試す模型が調べる線の本数の上限
STEP_CAP = 300000  # 1つの局面で線の引き方を探す歩数の上限
TRIES = 5  # 乱数で動く模型を、1問につき試す回数
HERE = os.path.dirname(os.path.abspath(__file__))


# ---------------------------------------------------------------- 問題を集める

def cmd_collect(a):
    i, m = map(int, a.part.split("/"))
    t0 = time.time()
    rows = [json.loads(x) for x in open(a.out)] if os.path.exists(a.out) else []
    seen = {(r["level_wanted"], r["cond"]): r["seed"] for r in rows}
    kept = Counter((r["level_wanted"], r["cond"]) for r in rows if r["kept"])
    jobs = [(k, f"{z}:{c}") for k, zs in supply.STREAMS.items() for z, cs in zs.items() for c in cs][i::m]
    left = 0
    with open(a.out, "a") as f:
        for job in jobs:
            level, cond = job
            seed = seen.get(job, supply.FIRST_SEED - 1)
            while kept[job] < QUOTA[level] and time.time() - t0 < a.limit:
                seed += 1
                r = supply.candidate(cond, seed)
                r["level"], r["level_wanted"], r["kept"] = supply.level_of(r), level, False
                if r["level"] == level:
                    r["m"] = supply.measure(r)
                    r["kept"] = not supply.dropped(r)
                kept[job] += r["kept"]
                f.write(json.dumps(r if r["kept"] else {x: r[x] for x in ("cond", "seed", "level", "level_wanted", "kept")}) + "\n")
                f.flush()
            left += QUOTA[level] - kept[job]
    print("残り", left)


def pool_board(entry):
    """問題集の1問から、盤面と丸。"""
    rows = entry[1].split("/")
    marks = sorted({c for c in entry[1] if c.isalpha()})
    return lc.Grid(len(rows[0]), len(rows)), {i: marks.index(c) + 1 for i, c in enumerate("".join(rows)) if c.isalpha()}


def cmd_pool(a):
    with open(a.out, "w") as f:
        for level, entries in json.load(open(a.inp[0]))["levels"].items():
            for i in range(a.each):
                e = entries[i * len(entries) // a.each]
                g, terms = pool_board(e)
                S = lc.human_solve(g, terms)[1]
                paths = [line_of(S, *dots) for _, dots in sorted(ends(terms).items())]
                assert sum(map(len, paths)) == g.n
                f.write(json.dumps({"cond": "pool", "seed": e[0], "W": g.W, "H": g.H, "paths": paths, "level": int(level), "K": len(paths),
                                    "reading": e[4], "lookahead": e[5], "kept": True}) + "\n")


def line_of(S, a, z):
    """読み終えた盤で、丸 a から丸 z までの線。"""
    p = [a]
    while p[-1] != z:
        p.append(next(d for e, d in S.g.inc[p[-1]] if S.st[e] == 1 and (len(p) < 2 or d != p[-2])))
    return p


def load(files, pool_only=False):
    out = [r for f in files for r in map(json.loads, open(f)) if r["kept"]]
    if pool_only:
        return out
    drop = {(c["cond"], c["seed"]) for c in json.load(open(os.path.join(HERE, "line_connect_supply.expected.json")))["cases"] if c["dropped_by"]}
    for c in json.load(open(os.path.join(HERE, "line_connect_difficulty.expected.json")))["cases"]:
        if c["level"] in QUOTA and (c["cond"], c["seed"]) not in drop:
            out.append({"cond": c["cond"], "seed": c["seed"], "W": c["width"], "H": c["height"], "paths": c["solution"], "level": c["level"],
                        "K": len(c["solution"])})
    return sorted(out, key=lambda r: (r["level"], r["cond"], r["seed"]))


# ---------------------------------------------------------------- 盤の上の線

def glance(g, terms, owner, done):
    """つなぎ終えた線だけの盤に、見て分かる行き詰まりがあるか。

    空きマスを通り抜ける隣が足りない・丸から出られない・組の丸か空きの区画が切り離された、のどれか。
    """
    free = [not owner[c] and terms.get(c) not in done for c in range(g.n)]
    for c in range(g.n):
        if free[c] and sum(free[d] for d in g.nb[c]) < (1 if c in terms else 2):
            return True
    seen = set()
    for s in range(g.n):
        if not free[s] or s in seen:
            continue
        seen.add(s)
        queue, dots = [s], Counter()
        while queue:
            c = queue.pop()
            if c in terms:
                dots[terms[c]] += 1
            for d in g.nb[c]:
                if free[d] and d not in seen:
                    seen.add(d)
                    queue.append(d)
        if not dots or 1 in dots.values():
            return True
    return False


def basic_ok(g, terms, lines):
    """つなぎ終えた線を置いて、基本の読みを進めても矛盾が出ないか。"""
    S = lc.State(g, terms)
    front = set(range(g.n))
    return all(S.put(g.eid[(x, y)], 1, front) for p in lines for x, y in zip(p, p[1:])) and S.run(front, cut=False) < 0


def ends(terms):
    out = {}
    for c, k in sorted(terms.items()):
        out.setdefault(k, []).append(c)
    return out


def ways(g, terms, owner, k, rng, steps):
    """色 k の線の引き方を短い順に1本ずつ返す。steps[0] は残りの歩数で、使い切ったら負にして終わる。"""
    a, z = ends(terms)[k]
    free = [not owner[c] and terms.get(c, k) == k for c in range(g.n)]
    dist = {z: 0}
    queue = [z]
    for c in queue:
        for d in g.nb[c]:
            if free[d] and d not in dist:
                dist[d] = dist[c] + 1
                queue.append(d)
    if a not in dist:
        return
    path, used = [a], {a}

    def walk(budget):
        steps[0] -= 1
        c = path[-1]
        if c == z:
            if len(path) - 1 == budget:
                yield path[:]
            return
        for d in rng.sample(g.nb[c], len(g.nb[c])):
            if steps[0] < 0:
                return
            if d in dist and d not in used and len(path) + dist[d] <= budget:
                path.append(d)
                used.add(d)
                yield from walk(budget)
                path.pop()
                used.discard(d)

    for budget in range(dist[a], sum(free), 2):
        yield from walk(budget)


def same(p, q):
    return p == q or p == q[::-1]


def length(g, terms, k):
    a, z = ends(terms)[k]
    return abs(a % g.W - z % g.W) + abs(a // g.W - z // g.W)


# ---------------------------------------------------------------- 計測

def drawable(g, terms):
    """読むモデルで決まった線の辺のうち、決まった時に、丸から続く線に付いていないものの割合の元。(解き始め, 解き終わりまで) の (数, 付かない数)。"""
    S = lc.State(g, terms)
    S.run(set(range(g.n)), cut=False)
    out = []
    for trail in (S.trail, lc.human_solve(g, terms)[1].trail):
        on = [t for t in trail if len(t) > 1]
        out.append((len(on), sum(not t[3] and not t[4] for t in on)))
    return out


def wrong_line(g, terms, paths, rng, tries=30):
    """正しい線を何本か引いた盤で、答えと違う線を1本つないだとき、どこで誤りが分かるか。"""
    tally = Counter()
    K = len(paths)
    for _ in range(tries):
        order = rng.sample(range(1, K + 1), K)
        drawn, k = order[: rng.randrange(0, K - 1)], order[-1]
        owner = [0] * g.n
        for d in drawn:
            for c in paths[d - 1]:
                owner[c] = d
        wrong = [p for p in itertools.islice(ways(g, terms, owner, k, rng, [20000]), 12) if not same(p, paths[k - 1])]
        if not wrong:
            continue
        line = rng.choice(wrong)
        for c in line:
            owner[c] = k
        where = "見える" if glance(g, terms, owner, {*drawn, k}) else "先" if basic_ok(g, terms, [paths[d - 1] for d in drawn] + [line]) else "基本"
        tally[f"{'前半' if 2 * len(drawn) < K else '後半'}{where}"] += 1
    return dict(tally)


def in_order(g, terms, rng, reads):
    """短い組から短い順に線をつないで試し、行き詰まりが見えたら引き直す模型（順に試す）。

    reads なら、つないだ後に基本の読みで分かる矛盾でも引き直す。見て駄目と分かる線は、引かずに避けたとして数えない。
    返り値: 解けたか、つないだ線の本数、つないだマスの数、つなぎ終えた線を別の道筋に変えた回数。
    """
    K = max(terms.values())
    owner, lines, last = [0] * g.n, {}, {}
    out = {"solved": False, "lines": 0, "cells": 0, "changes": 0}
    looked = [0]
    rank = {k: (length(g, terms, k), k) for k in range(1, K + 1)}

    class Stop(Exception):
        pass

    def rec():
        rest = [k for k in rank if k not in lines]
        if not rest:
            return all(owner)
        k = min(rest, key=rank.get)
        steps = [STEP_CAP]
        for p in ways(g, terms, owner[:], k, rng, steps):
            looked[0] += 1
            if looked[0] > DRAW_CAP:
                raise Stop
            for c in p:
                owner[c] = k
            lines[k] = p
            if not glance(g, terms, owner, set(lines)):
                out["lines"] += 1
                out["cells"] += len(p)
                out["changes"] += k in last and not same(last[k], p)
                last[k] = p
                if (not reads or basic_ok(g, terms, lines.values())) and rec():
                    return True
            for c in p:
                owner[c] = 0
            del lines[k]
        if steps[0] < 0:
            raise Stop
        return False

    try:
        out["solved"] = rec()
    except Stop:
        pass
    return out


class Watched(lc.State):
    """guess の盤。実際に線を引いた時だけ（読むための仮の線は limit=0 で呼ばれる）、つなぎ終えた線の変化と引いたマスを数える。"""

    __slots__ = ("last", "changes", "cells", "terms_of")
    made = None

    def __init__(self, g, terms, uniq=False):
        super().__init__(g, terms, uniq)
        self.last, self.changes, self.cells = {}, 0, 0
        Watched.made = self
        self.terms_of = ends(terms)

    def run(self, front, limit=10**9, cut=True, each_cut=True):
        before = sum(len(t) > 1 for t in self.trail) if limit else 0
        r = super().run(front, limit, cut, each_cut)
        if limit and r < 0:
            self.cells += sum(len(t) > 1 for t in self.trail) - before + 1
            for k, (a, z) in self.terms_of.items():
                p, c = [a], a
                while c != z:
                    c = next((d for e, d in self.g.inc[c] if self.st[e] == 1 and (len(p) < 2 or d != p[-2])), None)
                    if c is None:
                        break
                    p.append(c)
                else:
                    self.changes += k in self.last and self.last[k] != p
                    self.last[k] = p
        return r


def players(r, g, terms):
    """難易度の観点の素朴な解き方（line_connect_difficulty_naive.py）を、引き直しも数えながら流す。"""
    rng = random.Random(f"naive:{r['cond']}:{r['seed']}")
    out = {"draw": [], "guess": [], "guess1": []}
    K = len(r["paths"])
    route, state = naive.route, lc.State
    for _ in range(TRIES):
        last, count = {}, Counter()

        def watched(g_, owner, terms_, a, b, color, *rest):
            p = route(g_, owner, terms_, a, b, color, *rest)
            if p:
                count["cells"] += len(p)
                count["changes"] += color in last and not same(last[color], p)
                last[color] = p
            return p
        naive.route = watched
        ok, lines = naive.draw(g, terms, rng)
        naive.route = route
        out["draw"].append({"solved": ok, "lines": round(lines * K), "cells": count["cells"], "changes": count["changes"]})
    lc.State = Watched
    for name in ("guess", "guess1"):
        for _ in range(TRIES):
            undo = naive.guess(g, terms, rng, read=name == "guess1")
            S = Watched.made
            out[name].append({"solved": undo < 200, "undo": undo, "cells": S.cells, "changes": S.changes})
    lc.State = state
    return out


def correction(g, terms, paths, rng, orders=20):
    """近道で全部引いてから答えの線へ引き直す。(全部つながったか, マスが余ったか, 違う線の本数, 切れた回数の最少, 最多)。"""
    K = len(paths)
    owner, lines = [0] * g.n, {}
    for k in sorted(range(1, K + 1), key=lambda k: (length(g, terms, k), rng.random())):
        p = next(ways(g, terms, owner, k, rng, [STEP_CAP]), None)
        if p:
            lines[k] = p
            for c in p:
                owner[c] = k
    wrong = [k for k in range(1, K + 1) if k not in lines or not same(lines[k], paths[k - 1])]
    cuts = []
    for _ in range(orders):
        own, live, n = owner[:], {k: p[:] for k, p in lines.items()}, 0
        for k in rng.sample(wrong, len(wrong)):
            for c in live.pop(k, []):
                own[c] = 0
            for c in paths[k - 1]:
                other = own[c]
                if other and other != k:
                    n += 1
                    at = live[other].index(c)
                    for d in live[other][at:]:
                        own[d] = 0
                    live[other] = live[other][:at]
                own[c] = k
            live[k] = paths[k - 1]
        cuts.append(n)
    return len(lines) == K, not all(owner), len(wrong), min(cuts), max(cuts)


def cmd_measure(a):
    i, m = map(int, a.part.split("/"))
    t0 = time.time()
    done = {(r["cond"], r["seed"]) for r in map(json.loads, open(a.out))} if os.path.exists(a.out) else set()
    left = 0
    with open(a.out, "a") as f:
        for r in load(a.inp, a.pool_only)[i::m]:
            if (r["cond"], r["seed"]) in done:
                continue
            if time.time() - t0 > a.limit:
                left += 1
                continue
            g, terms = lc.Grid(r["W"], r["H"]), lc.ends_of(r["paths"])
            rng = random.Random(f"scoring:{r['cond']}:{r['seed']}")
            stalls = [s for s in lc.human_solve(g, terms)[0]["stalls"] if s["open"] > cmp.ENDGAME]
            o = {"cond": r["cond"], "seed": r["seed"], "level": r["level"], "n": g.n, "K": r["K"], "stalls": len(stalls),
                 "chain": sum(s["tier"] == "chain" for s in stalls), "neck": sum(s["tier"] in ("cross", "neck") for s in stalls),
                 "direct": sum(len(p) - 1 == length(g, terms, k) for k, p in enumerate(r["paths"], 1)),
                 "drawable": drawable(g, terms), "wrong": wrong_line(g, terms, r["paths"], rng),
                 "correction": correction(g, terms, r["paths"], rng),
                 "order": in_order(g, terms, rng, False), "order1": in_order(g, terms, rng, True), **players(r, g, terms)}
            f.write(json.dumps(o) + "\n")
            f.flush()
    print("残り", left)


# ---------------------------------------------------------------- 集計

INF = float("inf")


def q(values, digits=1):
    """10/50/90 パーセンタイル。打ち切りは INF で入れ、× と書く。"""
    v = sorted(values)
    show = lambda x: "×" if x == INF else f"{x:.{digits}f}".rstrip("0").rstrip(".") if digits else str(round(x))
    return "/".join(show(v[min(len(v) - 1, int(len(v) * p))]) for p in (0.1, 0.5, 0.9))


def cmd_report(a):
    rows = [json.loads(x) for f in a.inp for x in open(f)]
    names = {"order": "順に試す", "order1": "順に試す+基本", "draw": "引き直すだけ", "guess": "基本+当てずっぽう", "guess1": "1手先+当てずっぽう"}
    for k in sorted(QUOTA):
        rs = [r for r in rows if r["level"] == k]
        if not rs:
            continue
        print(f"== L{k} {len(rs)}問 マス {q([r['n'] for r in rs], 0)} 線 {q([r['K'] for r in rs], 0)} 手詰まり {q([r['stalls'] for r in rs], 0)} 連鎖 {q([r['chain'] for r in rs], 0)}")
        print("  最短の長さが答えの組", round(sum(r["direct"] for r in rs) / sum(r["K"] for r in rs), 2))
        for j, name in enumerate(("解き始め", "解き終わりまで")):
            print(f"  決まった時に丸から続かない線（{name}）", round(sum(r["drawable"][j][1] for r in rs) / sum(r["drawable"][j][0] for r in rs), 2))
        t = sum((Counter(r["wrong"]) for r in rs), Counter())
        for h in ("前半", "後半"):
            total = sum(v for x, v in t.items() if x.startswith(h))
            print(f"  違う線をつないだ直後（{h} {total}例）", {x: round(t[h + x] / total, 2) for x in ("見える", "基本", "先")})
        c = [r["correction"] for r in rs]
        print(f"  近道で全部つながった {sum(x[0] for x in c)}、うち余った {sum(x[0] and x[1] for x in c)}。違う線 {q([x[2] for x in c], 0)}。"
              f"切れた回数 最少 {q([x[3] for x in c], 0)} 最多 {q([x[4] for x in c], 0)}。順で2倍以上 {sum(x[4] >= 2 * max(1, x[3]) for x in c)}")
        for key, name in names.items():
            runs = [(r, x) for r in rs for x in (r[key] if isinstance(r[key], list) else [r[key]])]
            end = lambda f: [f(r, x) if x["solved"] else INF for r, x in runs]
            s = f"  {name}: 解けた {sum(x['solved'] for _, x in runs) / len(runs):.0%}"
            if "lines" in runs[0][1]:
                s += f" 線÷組 {q(end(lambda r, x: x['lines'] / r['K']))}"
            s += f" 引いたマス÷盤 {q(end(lambda r, x: x['cells'] / r['n']))} 引き直し {q(end(lambda r, x: x['changes']), 0)}"
            # 省いた読み: 1手先まで読む人が省くのは、横切り・くびれと連鎖だけ。ほかの模型は手詰まりの全部
            skipped = lambda r: r["neck"] + r["chain"] if key == "guess1" else r["stalls"]
            some = [(r, x) for r, x in runs if skipped(r)]
            if some:
                edge = [(max(0, x["cells"] - r["n"]) / skipped(r) if x["solved"] else INF, x["changes"]) for r, x in some]
                s += f"\n    省いた読み1回あたり、余分に引いたマス {q([e for e, _ in edge], 0)}"
                for n in (5, 10, 30):
                    tie = [c for e, c in edge if e < n]
                    s += f"。{n}マス未満 {len(tie) / len(edge):.0%}（うち引き直し3回以上 {sum(c >= 3 for c in tie) / max(1, len(tie)):.0%}）"
            s += f"\n    解けたプレイのうち引き直し3回以上 {sum(x['changes'] >= 3 for _, x in runs if x['solved']) / max(1, sum(x['solved'] for _, x in runs)):.0%}"
            print(s)
        easy = [x for r in rs for x in r["guess1"] if x["solved"]]
        if len({x["changes"] for x in easy}) > 1:
            print(f"  1手先+当てずっぽう: 引き直しと引いたマスの相関 {statistics.correlation([x['changes'] for x in easy], [x['cells'] for x in easy], method='ranked'):.2f}（解けた {len(easy)} 回）")


# 案の基準時間（秒）と配点。製品の値は frontend/src/games/line-connect/score.ts
BASE, PER_CELL, PER_LINE, PER_READING, PER_LOOKAHEAD, ZERO_RATIO = 10, 1, 3, 8, 15, 3


def seconds(n, K, reading, lookahead):
    return BASE + n * PER_CELL + K * PER_LINE + reading * PER_READING + lookahead * PER_LOOKAHEAD


def cmd_reference(a):
    """2,500問の基準時間と、その中で読みが占める割合。"""
    for level, entries in json.load(open(a.inp[0]))["levels"].items():
        rows = []
        for e in entries:
            g, terms = pool_board(e)
            K = max(terms.values())
            t = seconds(g.n, K, e[4] - e[5], e[5])
            rows.append((t, (t - seconds(g.n, K, 0, 0)) / t, e[5] * PER_LOOKAHEAD / t, e[0]))
        t = [r[0] for r in rows]
        print(f"L{level} 基準時間 {q(t, 0)} [{min(t)}〜{max(t)}] 読みの割合 {q([r[1] for r in rows], 2)} 先読みの割合 {q([r[2] for r in rows], 2)} 最大 {max(r[2] for r in rows):.2f}")


def cmd_points(a):
    """模型ごとの点。読む人は基準時間 × pace で解き、引き直さない。ほかの模型は、省いた読みの時間が減り、余分に引いたマスの時間が増える。"""
    rows = [json.loads(x) for f in a.inp for x in open(f)]
    names = {"order": "順に試す", "order1": "順に試す+基本", "draw": "引き直すだけ", "guess": "基本+当てずっぽう", "guess1": "1手先+当てずっぽう"}
    for pace in a.pace:
        for extra in a.extra:
            print(f"== 速さ {pace} 倍、余分に引く1マス {extra}秒。値は 10/50/90 パーセンタイル（解けたプレイだけ）")
            for level in sorted({r["level"] for r in rows}):
                rs = [r for r in rows if r["level"] == level]
                speed = lambda t, full: a.speed * min(1, max(0, 1 - max(0, t / full - 1) / (ZERO_RATIO - 1)))
                print(f" L{level} 読む人 {round(speed(pace, 1)) + 100 - a.speed}点")
                for key, name in names.items():
                    runs = [(r, x) for r in rs for x in (r[key] if isinstance(r[key], list) else [r[key]])]
                    full, bare, acc, changes, ahead = [], [], [], [], 0
                    for r, x in runs:
                        if not x["solved"]:
                            continue
                        ref = seconds(r["n"], r["K"], r["stalls"] - r["chain"], r["chain"])
                        read = r["stalls"] - r["chain"] - r["neck"] if key == "guess1" else 0
                        t = pace * seconds(r["n"], r["K"], read, 0) + extra * max(0, x["cells"] - r["n"])
                        lost = min(100 - a.speed, a.penalty * x["changes"])
                        full.append(round(speed(t, ref)) + 100 - a.speed - lost)
                        bare.append(round(speed(t, ref) * 100 / a.speed))
                        changes.append(x["changes"])
                        ahead += full[-1] > round(speed(pace, 1)) + 100 - a.speed
                    if full:
                        print(f"   {name}: 解けた {len(full) / len(runs):.0%} 点 {q(full, 0)} 平均 {statistics.mean(full):.0f} / 速さだけ {q(bare, 0)} 平均 {statistics.mean(bare):.0f}"
                              f" / 引き直し {q(changes, 0)} / 90点以上 {sum(x >= 90 for x in full) / len(full):.0%}（速さだけ {sum(x >= 90 for x in bare) / len(bare):.0%}）/ 読む人を上回る {ahead / len(full):.0%}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=("collect", "measure", "report", "pool", "points", "reference"))
    ap.add_argument("--inp", nargs="+")
    ap.add_argument("--out")
    ap.add_argument("--part", default="0/1")
    ap.add_argument("--limit", type=float, default=55)
    ap.add_argument("--each", type=int, default=40)
    ap.add_argument("--pool-only", action="store_true")
    ap.add_argument("--pace", type=float, nargs="+", default=[1, 1.5])
    ap.add_argument("--extra", type=float, nargs="+", default=[0.5, 1])
    ap.add_argument("--speed", type=int, default=70)
    ap.add_argument("--penalty", type=int, default=5)
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
