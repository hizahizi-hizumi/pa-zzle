#!/usr/bin/env python3
"""ロープほどきの難易度の調査: 案の比較と、採った案の検査の表。

python3 rope_untangle_difficulty_compare.py plans <survey の jsonl...>      つまみの案の比較
python3 rope_untangle_difficulty_compare.py raw <survey の jsonl...>        選ぶ前の盤での分布と相関
python3 rope_untangle_difficulty_compare.py levels <pool の jsonl...>       レベルごとの分布・大きさごとの分布・相関・収率
python3 rope_untangle_difficulty_compare.py variants <レベル> <問題数> <pool の jsonl...>  数え方を変えたときにレベルが変わる割合
python3 rope_untangle_difficulty_compare.py variants-F ...                 同じ。2番手の案の基準表で
python3 rope_untangle_difficulty_compare.py legible <pool の jsonl...>      上下を見分けられない重なりがある盤の割合
python3 rope_untangle_difficulty_compare.py forced <pool の jsonl...>       強制手の数
python3 rope_untangle_difficulty_compare.py picks <pool の jsonl...>        代表・境界・最も弱い問題
"""
import json
import statistics
import sys
from collections import Counter, defaultdict

import rope_untangle_difficulty as core
from rope_untangle_difficulty import Board, TooHeavy, analyze, classify, detours, horizon, symmetric_key


def rows(paths):
    for path in paths:
        with open(path) as f:
            for line in f:
                yield json.loads(line)


def spread(values, shares=(.1, .5, .9)):
    v = sorted(values)
    return "/".join(f"{v[min(len(v) - 1, int(len(v) * p))]:g}" for p in shares) if v else "-"


def mid(values):
    return f"{statistics.median(values):.2f}" if values else "-"


def ranks(v):
    order, out, i = sorted(range(len(v)), key=lambda i: v[i]), [0.0] * len(v), 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            out[order[k]] = (i + j) / 2
        i = j + 1
    return out


def rho(a, b):
    if len(a) < 3:
        return float("nan")
    a, b = ranks(a), ranks(b)
    m, n = sum(a) / len(a), sum(b) / len(b)
    down = (sum((x - m) ** 2 for x in a) * sum((y - n) ** 2 for y in b)) ** .5
    return sum((x - m) * (y - n) for x, y in zip(a, b)) / down if down else float("nan")


# ---- つまみの案 ----

def step(value, *edges):
    """edges で区切った 1〜5。最初の区切りより小さければ None。"""
    if value < edges[0]:
        return None
    return sum(value >= e for e in edges)


def plan_moves(r):
    return None if r["d"] < 3 or r["d"] > 12 else step(r["d"], 3, 4, 5, 7, 9)


def plan_detour(r):
    if r["any"] or r["d"] < 3:
        return None
    return 1 if r["out"] > 0 else min(5, 2 + r["detour"])


def plan_reader(r):
    if r["d"] < 3:
        return None
    first = next((k + 1 for k in range(3) if r["p"][k] > 0), 4)
    return first + 1 if first > 1 else 1 if r["p"][0] == 1 else 2


def plan_press(r):
    return None if r["d"] < 3 or r["bare"] < 0 else min(5, 1 + r["d"] - r["bare"])


def plan_entry(r):
    if r["d"] < 3:
        return None
    return (1 if r["near"] / r["legal"] >= .3 else 2) if r["lure"][0] == 0 else min(5, 2 + r["lure"][0])


def plan_ahead(r):
    """先読みの手数 × どける手。動かせない端なし。2通りの測り方の両方が範囲に入るものだけを採る。"""
    if r["any"] or r["d"] < 3 or r["d"] > 12:
        return None
    low, high, k, k_x, d = r["horizon"], r["horizon_x"], r["detour"], r["detour_x"], r["d"]
    if high == 1:
        return 1 if r["out"] > 0 and d <= 4 else 2 if r["out"] == 0 and 4 <= d <= 6 else None
    if low == high == 2:
        return 3 if k == k_x == 1 and 4 <= d <= 7 else 4 if k >= 2 and 5 <= d <= 9 else None
    return 5 if low >= 3 and k >= 2 and d >= 6 else None


def plan_taken(r):
    """採った案: 先読みの手数 × どける手 × 動かせない端。"""
    low, high, d, p = r["horizon"], r["horizon_x"], r["d"], len(r.get("pinned", []))
    if p == 0:
        got = plan_ahead(r)
        return got if got in (1, 2, 3) else None
    if r["any"] or r["detour"] < 2 or p > 3:
        return None
    if low == high == 3 and p <= 2 and 5 <= d <= 9:
        return 4
    return 5 if low >= 4 and high <= 5 and 6 <= d <= 12 else None


PLANS = [("A 最短手数", plan_moves, "base"), ("B どける手の回数（仮説）", plan_detour, "base"), ("C 読み違いの深さ", plan_reader, "base"),
         ("D 押さえで増える手数", plan_press, "base"), ("E 入口の狭さと誘い", plan_entry, "base"), ("F 先読みの手数×どける手", plan_ahead, "base"),
         ("G F＋動かせない端", plan_taken, "pins"), ("H F＋届く長さの上限", plan_ahead, "reach"), ("I F＋動かせないロープ", plan_ahead, "walls")]


def cmd_plans(paths):
    groups, tried = defaultdict(list), Counter()
    for r in rows(paths):
        kind = "pins" if r["pins"] else "walls" if r["walls"] else "reach" if r["reach"] else "base"
        kinds = [kind] + (["pins"] if kind == "base" else [])
        for k in kinds:
            tried[k] += 1
            if r["status"] == "ok":
                groups[k].append(r)
    for name, plan, kind in PLANS:
        by = defaultdict(list)
        for r in groups[kind]:
            level = plan(r)
            if level:
                by[level].append(r)
        print(f"\n## {name}（候補 {tried[kind]}）")
        for level in range(1, 6):
            v = by[level]
            print(f"  L{level} {len(v):5}問 {100 * len(v) / tried[kind]:5.1f}% 最短 {spread([r['d'] for r in v]):8} | 2倍以内に解けた 中央値: "
                  + " ".join(f"{w} {mid([r[w][2] for r in v])}" for w in ("greedy", "loose", "look2", "look3"))
                  + f" | 2手先で7割以上解けた問題 {100 * sum(r['look2'][2] >= .7 for r in v) / max(1, len(v)):.0f}%")
        both = [(l, r) for l in by for r in by[l]]
        lv = [l for l, _ in both]
        same = [rho([l for l, r in both if r["d"] == d], [-r["look2"][2] - r["greedy"][2] for l, r in both if r["d"] == d]) for d in (4, 5, 6, 7)]
        print(f"  レベルと最短手数の順位相関 {rho(lv, [r['d'] for _, r in both]):.2f}、レベルと穴の数 {rho(lv, [r['holes'] for _, r in both]):.2f}、"
              f"最短手数をそろえたときの、レベルと素朴な解き方の解けにくさ（手数4〜7） " + " ".join(f"{x:.2f}" for x in same))


def cmd_raw(paths):
    """選ぶ前の盤での、先読みの手数の分布と、特徴どうしの順位相関。"""
    seen = [r for r in rows(paths) if r["status"] == "ok" and not r["walls"] and not r["reach"]]
    for name, test in (("動かせない端なし", lambda r: not r["pins"]), ("動かせない端あり", lambda r: r["pins"])):
        v = [r for r in seen if test(r)]
        for part, w in (("全部", v), ("先読み2以上", [r for r in v if r["horizon"] > 1])):
            pick = lambda k: [r[k] for r in w]
            print(name, part, f"{len(w)}盤 先読みとどける手 {rho(pick('horizon'), pick('detour')):.2f} 先読みと最短手数 {rho(pick('horizon'), pick('d')):.2f}"
                  f" 先読みと穴 {rho(pick('horizon'), pick('holes')):.2f} どける手と最短手数 {rho(pick('detour'), pick('d')):.2f}")
        for size in sorted({(r["holes"], r["empty"]) for r in v}):
            w = [r["horizon"] for r in v if (r["holes"], r["empty"]) == size]
            print("  穴%d・空き%d" % size, f"{len(w)}盤 先読みの手数ごとの割合 " + " ".join(f"{h}手 {100 * w.count(h) / len(w):.1f}%" for h in range(1, 7) if w.count(h)))


# ---- 採った案の問題集 ----

KEYS = ["moves", "horizon", "detour", "pins", "holes", "x", "press", "legal", "near", "top", "lure", "flat", "up", "free", "again", "nodes"]


def cmd_levels(paths):
    by, notes = defaultdict(list), []
    for r in rows(paths):
        (notes if "summary" in r else by[r["level"]]).append(r)
    levels = sorted(by)
    five = (0, .1, .5, .9, 1)
    print("特徴（最小/10/50/90/最大）", *[f"L{l}({len(by[l])}問)" for l in levels], sep=" | ")
    for k in KEYS:
        print(k, *[spread([r[k] for r in by[l]], five) for l in levels], sep=" | ")
    print("はじめに打てる手のうち最短に近づく割合", *[spread([round(r["near"] / r["legal"], 2) for r in by[l]], five) for l in levels], sep=" | ")
    for way in ("random", "greedy", "loose", "probe", "look2", "look3"):
        for j, name in ((0, "最短"), (2, "2倍以内"), (3, "3倍以内"), (4, "手数の比"), (5, "でたらめに動かした回数")):
            print(way, name, *[spread([r[way][j] for r in by[l]]) for l in levels], sep=" | ")
    print("\n大きさごと: 問題数・最短手数・どける手・2倍以内に解けた割合（greedy / look2 / look3 の中央値）・重なり")
    for l in levels:
        sizes = defaultdict(list)
        for r in by[l]:
            sizes[r["cond"]].append(r)
        for c in sorted(sizes, key=lambda c: (int(c.split("/")[0]), c)):
            v = sizes[c]
            print(f"  L{l} {c:7} {len(v):4} {spread([r['moves'] for r in v]):8} {spread([r['detour'] for r in v]):6} "
                  + " ".join(mid([r[w][2] for r in v]) for w in ("greedy", "look2", "look3")) + f" {spread([r['x'] for r in v])}")
    every = [r for l in levels for r in by[l]]
    print("\n順位相関（全問）: レベルと穴", f"{rho([r['level'] for r in every], [r['holes'] for r in every]):.2f}",
          "レベルと最短手数", f"{rho([r['level'] for r in every], [r['moves'] for r in every]):.2f}",
          "先読みとどける手", f"{rho([r['horizon'] for r in every], [r['detour'] for r in every]):.2f}",
          "先読みと最短手数", f"{rho([r['horizon'] for r in every], [r['moves'] for r in every]):.2f}",
          "どける手と最短手数", f"{rho([r['detour'] for r in every], [r['moves'] for r in every]):.2f}")
    for l in levels:
        v = by[l]
        print(f"  L{l} の中: どける手と最短手数 {rho([r['detour'] for r in v], [r['moves'] for r in v]):.2f}、先読みと最短手数 "
              f"{rho([r['horizon'] for r in v], [r['moves'] for r in v]):.2f}、最短手数と2倍以内に解けた割合（greedy）{rho([r['moves'] for r in v], [r['greedy'][2] for r in v]):.2f}、（look2）{rho([r['moves'] for r in v], [r['look2'][2] for r in v]):.2f}")
    print("\n最短手数をそろえた比較（greedy / look2 / look3 の、2倍以内に解けた割合の中央値）")
    for d in range(3, 11):
        line = [f"L{l}({len(v)}) " + " ".join(mid([r[w][2] for r in v]) for w in ("greedy", "look2", "look3"))
                for l in levels if len(v := [r for r in by[l] if r["moves"] == d]) >= 5]
        if line:
            print(f"  {d}手:", " | ".join(line))
    print("\n解くのに要るものの種類（その種類が要る問題の割合 %）")
    kinds = [("外すだけでは解けない", lambda r: not r["out"]), ("同じロープをもう一度動かす", lambda r: r["again"] > 0), ("重なりが減らない手", lambda r: r["detour"] > 0),
             ("重なりが増える手（最短）", lambda r: r["up"] > 0), ("ほどけたロープを動かす（最短）", lambda r: r["free"] > 0),
             ("どける手が2回以上", lambda r: r["detour"] > 1), ("4手先以上の読み", lambda r: r["horizon"] > 3), ("動かせない端", lambda r: r["pins"] > 0)]
    for name, test in kinds:
        print("  ", name, *[f"{100 * sum(map(test, by[l])) / len(by[l]):.0f}" for l in levels], sep=" | ")
    print("\n収率")
    for l in levels:
        mine = [n for n in notes if n["summary"] == l]
        tried, got, secs = (sum(n[k] for n in mine) for k in ("tried", "got", "analyze_s"))
        result, cond = Counter(), defaultdict(lambda: [0, 0])
        for n in mine:
            result.update(n["result"])
            for c, (a, b) in n["by"].items():
                cond[c][0] += a
                cond[c][1] += b
        print(f"  L{l} 候補{tried} 採用{got}（{100 * got / max(1, tried):.1f}%） 1問あたり{secs / max(1, got):.2f}秒 1候補 p50 {max(n['p50_ms'] for n in mine)}ms p95 {max(n['p95_ms'] for n in mine)}ms", dict(result))
        print("     条件ごと（採用/候補）", {c: f"{a}/{b}" for c, (a, b) in sorted(cond.items())})
    keys = Counter()
    for r in every:
        b = Board(r["holes"]) if r["holes"] not in _plain else _plain[r["holes"]]
        _plain[r["holes"]] = b
        keys[r["holes"], symmetric_key(r["holes"], tuple(r["s"]), b.norm, r["pinned"])] += 1
    print("\n回転・裏返しで同じ問題（レベルをまたぐものも）", sum(n - 1 for n in keys.values()))


_plain = {}


# ---- 数え方の変種 ----


def measure(board, s, score):
    """先読みの手数とどける手を、別の進み具合の測り方で数え直す。"""
    h = horizon(board, s, score)
    return h, 0 if h == 1 else detours(board, s, score)


def double_moves(board):
    """同じロープを続けて動かす手を、まとめて1手とみなす。"""
    plain, memo = board.moves, {}

    def moves(s):
        if s not in memo:
            out = dict(plain(s))
            for t, (r, n) in list(out.items()):
                for u, (r2, n2) in plain(t).items():
                    if r2 == n and u != s:
                        out.setdefault(u, (r, n2))
            memo[s] = out
        return memo[s]

    return moves


def joint_detour(board, s, h, cap=200_000):
    """h 手先までの読みだけで解く道の中で、どける手が最も少ない回数（2つの特徴を同じ解の上で取る）。"""
    best, line, work = {s: 0}, [(0, s)], 0
    while line:
        line.sort(reverse=True)
        cost, t = line.pop()
        if board.crossings(t) == 0:
            return cost
        if best[t] < cost:
            continue
        c, layer = board.tangle(t), {t: 0}
        for _ in range(h):
            ahead = {}
            for u, k in layer.items():
                for v in board.moves(u):
                    work += 1
                    n = k + (board.tangle(v) >= board.tangle(u))
                    if board.tangle(v) < c:
                        if cost + n < best.get(v, 99):
                            best[v] = cost + n
                            line.append((cost + n, v))
                    if n < ahead.get(v, 99):
                        ahead[v] = n
            layer = ahead
        if work > cap:
            return None
    return None


def level_of(f, h, k):
    """先読みの手数とどける手を、1通りの測り方の値で置き換えたときのレベル。"""
    return classify({**f, "horizon": h, "horizon_x": h, "detour": k, "detour_x": k, "out": f["out"] and h == 1})


def cmd_variants(level, count, paths):
    seen = [r for r in rows(paths) if r.get("level") == int(level)][:int(count)]
    shift, joint, turned = defaultdict(Counter), Counter(), 0
    for r in seen:
        board = Board(r["holes"], r["pinned"])
        s = tuple(r["s"])
        f = {k: r[k] for k in ("pins", "holes", "empty", "horizon", "horizon_x", "detour", "detour_x", "out", "any", "moves")}
        x, h, k = board.crossings, f["horizon"], f["detour"]
        ways = {"重なりの数だけで進み具合を見る": x, "重なりと、ほどけたロープの両方を見る": board.tangle,
                "ほどけたロープの数だけを見る": lambda t: sum(any(board.X[a][b] for b in t) for a in t),
                "重なりと、上に何も乗っていないロープの両方を見る":
                    lambda t: 100 * x(t) + sum(any(board.X[a][b] for b in t[i + 1:]) for i, a in enumerate(t)) * (x(t) > 0)}
        for name, score in ways.items():
            shift[name][str(level_of(f, *measure(board, s, score)))] += 1
        shift["どける手を最短の解き方の中だけで数える"][str(level_of(f, f["horizon_x"], r["flat"]))] += 1
        board.moves = double_moves(board)
        shift["同じロープを続けて動かす2手を1手と数える"][str(level_of(f, *measure(board, s, x)))] += 1
        del board.moves
        if h == 1:
            joint["同じ"] += 1
        else:
            j = joint_detour(board, s, h)
            joint["測れない" if j is None else "同じ" if j == k else f"{j - k:+}"] += 1
        m = r["holes"]
        t = [((-a - 3) % m, (-b - 3) % m) for a, b in (divmod(c, m) for c in s)]
        other = Board(m, [(-c - 3) % m for c in r["pinned"]])
        status, g = analyze(other, other.norm([min(e) * m + max(e) for e in t]))
        turned += status != "analyzed" or any(g[c] != f[c] for c in f)
    print(f"L{level} {len(seen)}問。変えたあとのレベル → 問題数")
    for name, c in shift.items():
        print("  ", name, dict(c.most_common()))
    print("   回転・裏返しで特徴が変わった問題", turned, "| どける手を、その先読みの手数だけで解く道の上で数え直したときの差", dict(joint))


def cmd_legible(paths):
    import rope_untangle_mobile as mobile
    boards, count, close, bad, saved = {}, Counter(), Counter(), Counter(), Counter()

    def check(board, ropes):
        found = [(i, j, hit[0]) for j in range(len(ropes)) for i in range(j)
                 if mobile.interleaved(ropes[i], ropes[j]) and (hit := mobile.crossings(board.path(*ropes[i]), board.path(*ropes[j])))]
        near = any(((a[2][0][0] - b[2][0][0]) ** 2 + (a[2][0][1] - b[2][0][1]) ** 2) < 100 for n, a in enumerate(found) for b in found[:n])
        return near, any(mobile.visible_edge(board, ropes, i, j, c, 10, 10) < 4 for i, j, c in found)

    for r in rows(paths):
        if "summary" in r:
            continue
        m = r["holes"]
        board = boards.setdefault(m, mobile.Board("ellipse", "q40", m))
        ropes = [divmod(x, m) for x in r["s"]]
        near, hidden = check(board, ropes)
        for key in ((f"L{r['level']}", ""), (f"L{r['level']}", r["cond"])):
            count[key] += 1
            close[key] += near
            bad[key] += hidden
        if hidden:
            saved[f"L{r['level']}", ""] += any(not check(board, [((a + t) % m, (b + t) % m) for a, b in ropes])[1] for t in (1, 2, 3, m // 2))
    for key in sorted(count):
        print(*key, f"{count[key]}問 重なる点が10px未満まで近づく {100 * close[key] / count[key]:.0f}% 上下を見分けられない重なりがある {100 * bad[key] / count[key]:.1f}%"
              + (f"（そのうち輪を回せば見分けられる {saved[key]}/{bad[key]}）" if not key[1] else ""))


def cmd_forced(paths):
    """強制手（直前の逆の手のほかに、打てる手が1つしかない所）の数。最短の解き方の中で最も多いもの。"""
    by = defaultdict(list)
    for r in rows(paths):
        if "summary" not in r:
            by[r["level"]].append(r)
    for l in sorted(by):
        got, kept = [], 0
        for r in by[l]:
            board, s, memo = Board(r["holes"], r["pinned"]), tuple(r["s"]), {}

            def go(t, prev):
                if board.crossings(t) == 0:
                    return 0
                if (t, prev) not in memo:
                    here = sum(u != prev for u in board.moves(t)) <= 1
                    memo[t, prev] = here + max(go(u, t) for u in board.nearer(t))
                return memo[t, prev]

            n = go(s, None)
            got.append(n)
            kept += classify({**r, "moves": r["moves"] - n}) == l
        print(f"L{l} {len(got)}問 強制手（10/50/90/最大） {spread(got, (.1, .5, .9, 1))} 強制手がある問題 {100 * sum(n > 0 for n in got) / len(got):.0f}% 強制手を除いた手数でも同じレベル {100 * kept / len(got):.0f}%")


def cmd_picks(paths):
    by = defaultdict(list)
    for r in rows(paths):
        if "summary" not in r:
            by[r["level"]].append(r)
    def show(tag, r):
        ropes = " ".join(f"{a}-{b}" for a, b in (divmod(x, r["holes"]) for x in r["s"]))
        print(f"  {tag} 番号{r['i']} 穴{r['holes']} 空き{r['empty']} ロープ（下から）{ropes} 動かせない端{r['pinned']} 最短{r['moves']} 先読み{r['horizon']} どける手{r['detour']}"
              f" 2倍以内: 1手先{r['greedy'][2]:.0%} 2手先{r['look2'][2]:.0%} 3手先{r['look3'][2]:.0%}")
    for l in sorted(by):
        v = by[l]
        print(f"L{l}")
        ease = lambda r: (r["greedy"][2] + r["look2"][2] + r["look3"][2], -r["moves"], r["i"])
        v = sorted(v, key=ease)
        show("代表", v[len(v) // 2])
        show("最も弱い", v[-1])
        show("2番目に弱い", v[-2])
        show("最も重い", v[0])


if __name__ == "__main__":
    command, args = sys.argv[1], sys.argv[2:]
    if command == "variants-F":  # 2番手の案の基準表で数え直す
        core.LEVELS.update(core.SECOND)
        command = "variants"
    {"plans": lambda: cmd_plans(args), "raw": lambda: cmd_raw(args), "levels": lambda: cmd_levels(args), "variants": lambda: cmd_variants(args[0], args[1], args[2:]),
     "legible": lambda: cmd_legible(args), "forced": lambda: cmd_forced(args), "picks": lambda: cmd_picks(args)}[command]()
