#!/usr/bin/env python3
"""ロープほどき（ゲーム ID rope-untangle）の図鑑と問題の特徴の観点の調査コード。

始めたときの盤面だけから求まる特徴の案を比べる。標準ライブラリだけを使い、seed を固定する。
製品のコードではない（`.claude/rules/research-artifacts.md`）。問題の作り方とレベル分け（案G）は難易度の観点の
rope_untangle_difficulty.py・rope_untangle_difficulty_pool.py、上下の見分けの選別は rope_untangle_mobile.py を import して使う。

python3 rope_untangle_zukan.py gen <出力.jsonl> <レベル> <1条件あたりの問題数> <秒> [作る条件の番号,...]
    番号 i の候補は rope_untangle_difficulty_pool.py の candidate と同じ。作る条件（大きさ・動かせない端の数）ごとに、
    同じ数だけ採る。上下を見分けられない重なりがある盤と、回転・裏返しで同じ盤は採らない
python3 rope_untangle_zukan.py measure <jsonl...>   分かれ方・特徴どうしの順位相関・難しさとの順位相関
python3 rope_untangle_zukan.py width <jsonl...>     まとめる幅ごとの選択肢の数と偏り（絞り込みの作りに合わせる）
python3 rope_untangle_zukan.py chosen <jsonl...>    採る特徴だけを、条件ごとに同じ数の問題と、条件ごとの数をそろえない問題の両方で見る
python3 rope_untangle_zukan.py small                穴10・空き2・ロープ4本の盤を全部調べ、レベルごとに何通りあるかを数える

数値の再現（gen は、L1 が110秒で打ち切り、L2・L3 が15秒以内。L4 は2つに分けて3分と9分、L5 は2つに分けて10分と20分。
当たる候補が1%前後しか無いため）
  gen z1.jsonl 1 75 110 ／ gen z2.jsonl 2 100 110 ／ gen z3.jsonl 3 100 110
  gen z4a.jsonl 4 75 1500 0,1 ／ gen z4b.jsonl 4 75 1500 2,3
  gen z5a.jsonl 5 40 2400 0,1,2 ／ gen z5b.jsonl 5 40 2400 3,4,5
  measure z*.jsonl ／ width z*.jsonl ／ chosen z*.jsonl ／ small
"""
import itertools
import json
import random
import sys
import time
from collections import Counter, defaultdict

import rope_untangle_mobile as mobile
from rope_untangle_difficulty import Board, analyze, classify, naive, pressed_depth, seeded_random, symmetric_key
from rope_untangle_difficulty_pool import candidate, conditions

RUNS = 20
FEATURES = ("穴", "ロープ", "空いた穴", "動かせない端", "重なり", "動かせるロープ", "ほどけているロープ", "重なっているロープ",
            "1本が重なる最多", "押さえの連なり", "かたまり", "最大のかたまり", "1か所だけ重なるロープ", "上に乗られたロープ",
            "隣の穴どうしのロープ", "打てる手", "押さえられた留めロープ")
# 難しさ: 先読みの手数・どける手（分類に使う量）、1手先・2手先を試す人が最短の2倍以内で解けなかった割合。最短手数は作業量
READS = ("先読み", "どける手", "1手先で解けない", "2手先で解けない", "最短手数")


def visible(board, s):
    X, m, n = board.X, board.M, len(s)
    deg = [sum(X[r][q] for q in s) for r in s]
    pressed = [any(X[r][q] for q in s[i + 1:]) for i, r in enumerate(s)]
    group = list(range(n))

    def root(i):
        while group[i] != i:
            i = group[i]
        return i

    for i in range(n):
        for j in range(i):
            if X[s[i]][s[j]]:
                group[root(i)] = root(j)
    sizes = [c for c in Counter(root(i) for i in range(n)).values() if c > 1]
    return dict(zip(FEATURES, (
        m, n, m - 2 * n, len(board.pins), sum(deg) // 2, n - sum(pressed), deg.count(0), n - deg.count(0), max(deg),
        pressed_depth(board, s), len(sizes), max(sizes), deg.count(1), sum(pressed),
        sum((b - a) in (1, m - 1) for a, b in (divmod(r, m) for r in s)), len(board.moves(s)),
        sum(p and bool(set(divmod(r, m)) & board.pins) for p, r in zip(pressed, s)))))


_pictures = {}


def hidden(holes, s):
    """上下を見分けられない重なりがあるか。rope_untangle_difficulty_compare.py の legible と同じ条件（太さ10px、4px未満）。"""
    picture = _pictures.setdefault(holes, mobile.Board("ellipse", "q40", holes))
    ropes = [divmod(r, holes) for r in s]
    for j in range(len(ropes)):
        for i in range(j):
            if mobile.interleaved(ropes[i], ropes[j]):
                hit = mobile.crossings(picture.path(*ropes[i]), picture.path(*ropes[j]))
                if hit and mobile.visible_edge(picture, ropes, i, j, hit[0], 10, 10) < 4:
                    return True
    return False


def cmd_gen(path, level, goal, secs, only=None):
    level, goal, secs = int(level), int(goal), float(secs)
    conds = conditions(level)
    todo = [int(x) for x in only.split(",")] if only else list(range(len(conds)))
    began, tried, hit, dropped, seen, i = time.time(), Counter(), Counter(), Counter(), set(), 0
    with open(path, "w") as out:
        while todo and time.time() - began < secs:
            c = i % len(conds)
            i += 1
            if c not in todo:
                continue
            board, s, _ = candidate(level, i - 1, conds)
            status, f = analyze(board, s)
            tried[c] += 1
            if status != "analyzed" or classify(f) != level:
                continue
            key = symmetric_key(board.M, s, board.norm, board.pins)
            if key in seen or hidden(board.M, s):
                dropped["同じ盤" if key in seen else "見分けられない"] += 1
                continue
            seen.add(key)
            rnd = seeded_random(f"rope-untangle:zukan:{level}:{i - 1}")
            fail = [1 - sum(ok and n <= 2 * f["moves"] for n, ok, _ in
                            (naive(board, s, rnd, way, 2 * f["moves"]) for _ in range(RUNS))) / RUNS for way in ("greedy", "look2")]
            out.write(json.dumps({"level": level, "i": i - 1, "cond": c, "s": s, "pins": sorted(board.pins), **visible(board, s),
                                  **dict(zip(READS, (f["horizon_x"], f["detour_x"], *(round(x, 2) for x in fail), f["moves"])))},
                                 ensure_ascii=False) + "\n")
            out.flush()
            hit[c] += 1
            if hit[c] >= goal:
                todo.remove(c)
    print(f"L{level} {time.time() - began:.0f}秒 番号0〜{i - 1}", {"%d/%d:%d" % conds[c]: f"{hit[c]}/{tried[c]}" for c in sorted(tried)},
          dict(dropped), "打ち切り" if todo else "")


def load(paths):
    by = defaultdict(list)
    for p in paths:
        for line in open(p):
            r = json.loads(line)
            by[r["level"]].append(r)
    return dict(sorted(by.items()))


def ranks(v):
    order, out, i = sorted(range(len(v)), key=v.__getitem__), [0.0] * len(v), 0
    while i < len(v):
        j = i
        while j < len(v) and v[order[j]] == v[order[i]]:
            j += 1
        for k in range(i, j):
            out[order[k]] = (i + j - 1) / 2
        i = j
    return out


def rho(a, b):
    a, b = ranks(a), ranks(b)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va, vb = sum((x - ma) ** 2 for x in a), sum((y - mb) ** 2 for y in b)
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (va * vb) ** 0.5 if va and vb else None


def show(x):
    return "   — " if x is None else f"{x:5.2f}"


def col(rows, k):
    return [r[k] for r in rows]


def interval(rows, a, b, rnd):
    got = sorted(x for x in (rho(col(t, a), col(t, b)) for t in (rnd.choices(rows, k=len(rows)) for _ in range(300))) if x is not None)
    return f"［{got[int(len(got) * .025)]:.2f}, {got[int(len(got) * .975)]:.2f}］" if got else ""


def cmd_measure(*paths):
    by = load(paths)
    print("問題数", {k: len(v) for k, v in by.items()})
    print("\n§1 レベルの中の分かれ方: 値ごとの割合%")
    for k in FEATURES:
        print(k)
        for lv, rows in by.items():
            c = Counter(col(rows, k))
            print(f"  L{lv} {len(c)}種類 最多{100 * max(c.values()) / len(rows):.0f}%  " + " ".join(f"{v}:{100 * c[v] / len(rows):.0f}" for v in sorted(c)))
    print("\n§2 難しさとの順位相関（レベルの中。L1/L2/L3/L4/L5）")
    for k in FEATURES:
        print(f"{k:　<12}", " | ".join(f"{q} " + "/".join(show(rho(col(rows, k), col(rows, q))) for rows in by.values()) for q in READS))
    print("\n§2b 全レベルを通した、レベルとの順位相関")
    everything = [r for rows in by.values() for r in rows]
    print(" ".join(f"{k}{show(rho(col(everything, k), col(everything, 'level')))}" for k in FEATURES))
    print("\n§3 特徴どうしの順位相関（レベルの中。L1/L2/L3/L4/L5）")
    for n, a in enumerate(FEATURES):
        for b in FEATURES[:n]:
            v = [rho(col(rows, a), col(rows, b)) for rows in by.values()]
            if any(x is not None and abs(x) >= 0.3 for x in v):
                print(f"{b} × {a}: " + "/".join(map(show, v)))
    print("\n§4 95%区間（ブートストラップ300回）")
    rnd = random.Random(1)
    for k in ("ロープ", "動かせない端", "重なり", "動かせるロープ", "ほどけているロープ", "1本が重なる最多"):
        for q in READS[:4]:
            print(k, q, " ".join(f"L{lv} {show(rho(col(rows, k), col(rows, q)))}{interval(rows, k, q, rnd)}" for lv, rows in by.items()
                                 if rho(col(rows, k), col(rows, q)) is not None))
    print("\n§5 作る条件が同じ問題だけで見た、難しさとの順位相関（条件ごとの値の、問題数で重みを付けた平均）")
    for k in FEATURES:
        for q in READS[:4]:
            line = []
            for rows in by.values():
                parts = defaultdict(list)
                for r in rows:
                    parts[r["cond"]].append(r)
                got = [(rho(col(t, k), col(t, q)), len(t)) for t in parts.values()]
                got = [(x, n) for x, n in got if x is not None]
                line.append(show(sum(x * n for x, n in got) / sum(n for _, n in got) if got else None))
            if any(x.strip() != "—" for x in line):
                print(k, "×", q, "/".join(line))


def options(values, width):
    """frontend/src/features/zukan/zukan-filter.ts と同じまとめ方: 値が8種類以下なら値ごと、多ければ floor(値 / 幅)。"""
    exact = len(set(values)) <= 8 or not width
    groups = defaultdict(list)
    for v in values:
        groups[v if exact else v // width].append(v)
    return [(min(g), max(g), len(g)) for _, g in sorted(groups.items())]


def cmd_width(*paths):
    by = load(paths)
    for k in FEATURES:
        for width in (0, 2, 3, 4):
            if width and all(len(set(col(rows, k))) <= 8 for rows in by.values()):
                continue
            print(k, f"幅{width}" if width else "値ごと")
            for lv, rows in by.items():
                got = options(col(rows, k), width)
                print(f"  L{lv} {len(got)}個 最多{100 * max(n for *_, n in got) / len(rows):.0f}% " +
                      " ".join(f"{a}〜{b}:{n}" if a < b else f"{a}:{n}" for a, b, n in got))


CHOSEN = ("ロープ", "重なり", "動かせない端")


def cmd_chosen(*paths):
    for label, by in (("条件ごとに同じ数", load(paths)), ("数をそろえない", {})):
        if not by:
            # どの条件もまだ目標の数に届いていない番号までの問題は、候補を順に見て採れたままの割合になっている
            for lv, rows in load(paths).items():
                last = defaultdict(int)
                for r in rows:
                    last[r["cond"]] = max(last[r["cond"]], r["i"])
                by[lv] = [r for r in rows if r["i"] <= min(last.values())]
        print(f"## {label}", {lv: len(rows) for lv, rows in by.items()})
        for lv, rows in by.items():
            conds = conditions(lv)
            print(f"L{lv} 作る条件", {"%d/%d:%d" % conds[c]: n for c, n in sorted(Counter(col(rows, "cond")).items())})
            for k in CHOSEN:
                got = options(col(rows, k), 2 if k == "重なり" else 0)
                print(f"  {k} {len(got)}個 最多{100 * max(n for *_, n in got) / len(rows):.0f}%", " ".join(f"{a}〜{b}:{n}" if a < b else f"{a}:{n}" for a, b, n in got),
                      "|", " ".join(f"{q}{show(rho(col(rows, k), col(rows, q)))}" for q in READS))
            print("  特徴どうし", " ".join(f"{a}×{b}{show(rho(col(rows, a), col(rows, b)))}" for a, b in itertools.combinations(CHOSEN, 2)))
            crowd = Counter((r["ロープ"], r["重なり"] // 2, r["動かせない端"]) for r in rows)
            print(f"  3つの値の組 {len(crowd)}通り 最も多い組{100 * max(crowd.values()) / len(rows):.0f}%")
            for k in ("穴", *CHOSEN):
                part = defaultdict(list)
                for r in rows:
                    part[r[k] // (2 if k == "重なり" else 1) * (2 if k == "重なり" else 1)].append(r)
                print(f"  {k}ごとの中央値（1手先で解けない・2手先で解けない・最短手数）",
                      " ".join(f"{v}:{'/'.join(f'{sorted(col(x, q))[len(x) // 2]:g}' for q in READS[2:])}" for v, x in sorted(part.items())))


def pairings(ends):
    if not ends:
        yield ()
        return
    for k in range(1, len(ends)):
        for rest in pairings(ends[1:k] + ends[k + 1:]):
            yield ((ends[0], ends[k]),) + rest


def cmd_small():
    board, keys = Board(10), set()
    # 回転で同じになる盤は調べなくてよいので、空いた穴の1つを0に決める
    for other in range(1, 10):
        for pairs in pairings(tuple(h for h in range(1, 10) if h != other)):
            for order in itertools.permutations(pairs):
                keys.add(symmetric_key(10, board.norm([a * 10 + b for a, b in order]), board.norm))
    count = Counter()
    for s, _ in sorted(keys):
        status, f = analyze(board, s)
        count[str(classify(f) if status == "analyzed" else status)] += 1
    print("穴10・空き2の盤（回転・裏返しを1つに数える）", len(keys), dict(count))


if __name__ == "__main__":
    {"small": cmd_small, "chosen": cmd_chosen, "gen": cmd_gen, "measure": cmd_measure, "width": cmd_width}[sys.argv[1]](*sys.argv[2:])
