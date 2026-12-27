"""Hidato（ナンバースネーク）の問題供給の計測: 件数・似た問題・並び・問題集の大きさ。

生成・読むモデル・分類は number_snake_difficulty.py をそのまま使う。標準ライブラリだけ。seed は候補番号で決まる。

    python3 number_snake_supply.py collect <置き場所> <レベル> <件数> [秒]  # 候補番号の順に集める（4プロセス。続きから足せる）
    python3 number_snake_supply.py yields|similar|marks|order|sizes <置き場所>  # 表
    python3 number_snake_supply.py trim|tastes <置き場所>         # 近い問題を除く案の費用 | 解き味の種類
    python3 number_snake_supply.py plays                          # 集めるのにかかる日数（計算）
    python3 number_snake_supply.py paths                          # 5×5 の道の総数の見積もり
    python3 number_snake_supply.py answers <置き場所>             # 採った問題の答えの数
    python3 number_snake_supply.py expected <置き場所>            # 移植の期待値を書き出す
"""

import gzip
import hashlib
import json
import os
import sys
import time
from collections import Counter
from itertools import permutations
from math import sqrt
from multiprocessing import Pool

from number_snake_difficulty import (
    CONDITIONS, LEVELS, Board, Rand, bits, canonical, classify, facts, generate, held, read, solve,
)

HERE = os.path.dirname(os.path.abspath(__file__))
COUNTS = (100, 200, 300, 500, 1000)
# 道の向き。0 から時計回り（上・右上・右・右下・下・左下・左・左上）
STEPS = {(-1, 0): 0, (-1, 1): 1, (0, 1): 2, (1, 1): 3, (1, 0): 4, (1, -1): 5, (0, -1): 6, (-1, -1): 7}


def pct(values, p):
    v = sorted(values)
    return v[min(len(v) - 1, int(p * len(v)))]


def three(values, form="{:g}"):
    return "/".join(form.format(pct(values, p)) for p in (0.1, 0.5, 0.9))


# ---- 集める ----


def workload(board, given):
    """採点の速さの基準に渡せる量（置く数は盤面から数えられる）。"""
    log, left = read(board, given)
    assert not left
    stalls = [e for e in log if e["stage"] >= 3]
    heads = held(board, given, log)
    return {
        "rounds": len(log),
        "cells": sum(e["stage"] == 2 for e in log),
        "now": sum(e["depth"] == 0 for e in stalls),
        "ahead": len(heads),
        "heads": sum(h[1] for h in heads),
    }, [sorted(e["moves"]) for e in log]


def one(job):
    level, number = job
    start = time.process_time()
    board, path, given, over, cond = generate(level, number)
    f = facts(board, given)
    got = classify(board, f)
    ms = (time.process_time() - start) * 1000
    row = {"n": number, "got": got, "side": board.rows, "ms": round(ms, 2), "over": over[0],
           "nodes": over[1]}
    if got == level:
        w, moves = workload(board, given)
        found, budget = [], [200000]
        free = board.full
        for c in given:
            if c >= 0:
                free ^= 1 << c
        solve(board, given, free, budget, found, 2)
        cells = {c: i for i, c in enumerate(board.cells)}
        row.update({
            "answers": len(found), "same": found[0] == path, "solveNodes": 200000 - budget[0], "cond": cond, "facts": f, "work": w, "moves": moves,
            "path": [cells[c] for c in path], "shown": [k for k, c in enumerate(given) if c >= 0],
        })
    return row


def where(folder, level):
    return os.path.join(folder, f"supply-{level}.jsonl")


def load(folder, level):
    if not os.path.exists(where(folder, level)):
        return []
    with open(where(folder, level)) as f:
        return [json.loads(x) for x in f]


def collect(folder, level, want, seconds):
    rows = load(folder, level)
    have, nxt = sum(r["got"] == level for r in rows), len(rows)
    start = time.time()
    with Pool(4) as pool, open(where(folder, level), "a") as out:
        while have < want and time.time() - start < seconds:
            for row in pool.imap(one, [(level, n) for n in range(nxt, nxt + 400)], chunksize=10):
                out.write(json.dumps(row) + "\n")
                have += row["got"] == level
            nxt += 400
            out.flush()
    print(level, "採った", have, "候補", nxt, "秒", round(time.time() - start, 1))


def adopted(folder, level):
    return [r for r in load(folder, level) if r["got"] == level]


# ---- 件数ごとの供給 ----


def show_yields(folder):
    print("L | 候補 | 採った | 候補/問 | ほかのレベル・範囲外・評価不能 | 1候補ms 平均・中央・95% | CPU秒/問 | 打ち切り")
    for level in LEVELS:
        rows = load(folder, level)
        kept = [r for r in rows if r["got"] == level]
        ms = [r["ms"] for r in rows]
        got = Counter("ほか" if isinstance(r["got"], int) and r["got"] != level else r["got"] for r in rows)
        print(level, len(rows), len(kept), round(len(rows) / len(kept), 2),
              got["ほか"], got["unlisted"], got["unsupported"],
              round(sum(ms) / len(ms), 1), pct(ms, 0.5), pct(ms, 0.95),
              round(sum(ms) / len(kept) / 1000, 3), round(sum(r["over"] > 0 for r in rows) / len(rows), 3))
        per, spent = [], 0
        for r in rows:
            spent += r["ms"]
            if r["got"] == level:
                per.append(spent)
                spent = 0
        print("   1問が出るまでのms（1台で作るとき） 50/95/最大",
              round(pct(per, 0.5)), round(pct(per, 0.95)), round(max(per)))
        for want in COUNTS:
            if want <= len(kept):
                last = kept[want - 1]["n"] + 1
                print(f"   {want}問: 候補 {last}、CPU {sum(ms[:last]) / 1000:.0f}秒")
        for side in sorted({r["side"] for r in rows}):
            some = [r for r in rows if r["side"] == side]
            print(f"   一辺{side}: 採った {sum(r['got'] == level for r in some)}",
                  f"候補/問 {len(some) / max(1, sum(r['got'] == level for r in some)):.1f}")


def show_answers(folder):
    for level in LEVELS:
        rows = adopted(folder, level)
        print(level, len(rows), "問（答えの数, 答えの道と同じ）", dict(Counter((r["answers"], r["same"]) for r in rows)),
              "確かめで調べた局面 最大", max(r["solveNodes"] for r in rows),
              "| 作るときに調べた局面 10/50/90", three([r["nodes"] for r in rows]))


# ---- 似た問題 ----


def views(side):
    """マスの番号（行×一辺＋列）を、回転・裏返しで写す8通り。"""
    out = []
    for flip in range(8):
        turn = []
        for r in range(side):
            for c in range(side):
                a, b = (c, r) if flip & 1 else (r, c)
                turn.append((side - 1 - a if flip & 2 else a) * side + (side - 1 - b if flip & 4 else b))
        out.append(turn)
    return out


def links(path, side):
    m = 0
    for a, b in zip(path, path[1:]):
        lo, hi = min(a, b), max(a, b)
        m |= 1 << (lo * 4 + {1: 0, side - 1: 1, side: 2, side + 1: 3}[hi - lo])
    return m


def forms(row):
    """重ねて比べるための形。links: 道のつながり、marks: どのマスに何の数字が見えるか、spots: 見えるマスだけ。"""
    side, n = row["side"], row["side"] ** 2
    path, shown = row["path"], row["shown"]
    out = {"links": [], "marks": [], "spots": []}
    for v in views(side):
        p = [v[c] for c in path]
        out["links"].append(links(p, side))
        out["spots"].append(sum(1 << p[k] for k in shown))
        for back in (0, 1):
            out["marks"].append(sum(1 << p[k] * n + (n - 1 - k if back else k) for k in shown))
    return out


def shape_of_hidden(row):
    """どの数字が隠れているか（番号の反転でそろえる）。"""
    n = row["side"] ** 2
    a = tuple(row["shown"])
    return n, min(a, tuple(sorted(n - 1 - k for k in a)))


def steps_of(row):
    """解く順の指紋: 段ごとに、同時に決まる数字の集まり（番号の反転でそろえる）。"""
    n = row["side"] ** 2
    a = tuple(tuple(m) for m in row["moves"])
    return n, min(a, tuple(tuple(sorted(n - 1 - k for k in m)) for m in a))


def board_form(row):
    w = row["side"] + 1
    given = [-1] * row["side"] ** 2
    for k in row["shown"]:
        c = row["path"][k]
        given[k] = c // row["side"] * w + c % row["side"]
    return canonical(row["side"], row["side"], given)


def path_form(row):
    side = row["side"]
    n = side * side
    best = []
    for v in views(side):
        p = [v[c] for c in row["path"]]
        best += [tuple(p), tuple(p[::-1])]
    return n, min(best)


def nearest(rows, key, counts):
    """件数ごとに、各問題に最も近い問題との一致（0〜1）。同じ広さだけ比べる。"""
    fs = [(r["side"], forms(r)[key]) for r in rows]
    size = [f[0].bit_count() for _, f in fs]
    best = [0.0] * len(rows)
    out, sample = {}, []
    for i, (side, f) in enumerate(fs):
        mine = f[0]
        for j in range(i):
            if fs[j][0] != side:
                continue
            same = max((mine & g).bit_count() for g in fs[j][1])
            s = same / max(size[i], size[j])
            if (i * 31 + j) % 97 == 0:
                sample.append(s)
            if s > best[i]:
                best[i] = s
            if s > best[j]:
                best[j] = s
        if i + 1 in counts:
            out[i + 1] = best[:i + 1]
    return out, sample


def similar_level(job):
    folder, level = job
    rows = adopted(folder, level)
    counts = [c for c in (*COUNTS, 2000) if c <= len(rows)]
    text = [f"レベル{level}（{len(rows)}問）"]
    text.append("同じ問題・同じ答えの道・同じ数字が隠れる組・解く順が同じ組の、余分な件数")
    for c in counts:
        some = rows[:c]
        text.append(f"  {c}問: " + " ".join(
            str(c - len({f(r) for r in some})) for f in (board_form, path_form, shape_of_hidden, steps_of)))
    for key, name, limits in (("links", "道のつながりの一致", (0.7, 0.8, 0.9)),
                              ("marks", "同じマスに同じ数字が見える割合", (0.4, 0.5, 0.7)),
                              ("spots", "見えるマスの置き方の一致", (0.8, 0.9, 1.0))):
        table, sample = nearest(rows, key, counts)
        text.append(f"  {name}: 無作為の2問 {three(sample, '{:.2f}')}")
        for c, best in table.items():
            over = " ".join(f"{x:g}以上 {sum(b >= x for b in best)}" for x in limits)
            text.append(f"    {c}問: 最も近い問題 {three(best, '{:.2f}')} 最大 {max(best):.2f} | {over}")
    return "\n".join(text)


def show_similar(folder):
    with Pool(4) as pool:
        for text in pool.imap(similar_level, [(folder, level) for level in LEVELS]):
            print(text, flush=True)


def too_near(a, b, far, half):
    """a と b が近い問題か。far: 違う道のつながりの数の上限、half: 同じマスに同じ数字が見える割合の下限。"""
    fa, fb = a["forms"], b["forms"]
    if a["side"] != b["side"]:
        return False
    n = a["side"] ** 2
    if n - 1 - max((fa["links"][0] & g).bit_count() for g in fb["links"]) <= far:
        return True
    most = max(len(a["shown"]), len(b["shown"]))
    return max((fa["marks"][0] & g).bit_count() for g in fb["marks"]) >= half * most


NEAR = (2, 0.5)  # 採る案: つながりの違いが2以下か、同じマスに同じ数字が半分以上見える


def without_near(rows, want, far, half):
    """候補番号の順に、同じレベルでもう採った問題と近いものを飛ばして want 問採る。(採った問題, 飛ばした数)。"""
    kept, out = [], 0
    for r in rows:
        if len(kept) == want:
            break
        r.setdefault("forms", forms(r))
        if any(too_near(r, q, far, half) for q in kept):
            out += 1
        else:
            kept.append(r)
    return kept, out


def show_trim(folder):
    pools = {level: adopted(folder, level) for level in LEVELS}
    whole = [board_form(r) for rows in pools.values() for r in rows[:1000]]
    print("レベルをまたいだ同じ問題（各1000問）", len(whole) - len(set(whole)))
    for name, far, half in (("違い2以下か半分以上", *NEAR), ("違い4以下か4割以上", 4, 0.4)):
        for want in (300, 500, 1000):
            line = []
            for level, rows in pools.items():
                kept, out = without_near(rows, want, far, half)
                line.append(f"L{level} {len(kept)}問 飛ばした {out}（候補 {kept[-1]['n'] + 1}）")
            print(name, want, " | ".join(line), flush=True)


def show_tastes(folder):
    """解き味の種類: 置く数・段の数・手詰まりの組み合わせと、向きを変えずに見たときの似かた。"""
    for level in LEVELS:
        rows = adopted(folder, level)
        for c in (300, 500, 1000):
            some = rows[:c]
            kinds = Counter((r["side"] ** 2 - len(r["shown"]), r["work"]["rounds"], r["work"]["cells"],
                             r["work"]["now"], r["work"]["ahead"]) for r in some)
            print(f"L{level} {c}問: 量の組み合わせ {len(kinds)}種、最も多い組 {max(kinds.values())}問", end="")
            worst = []
            for i, a in enumerate(some):
                a.setdefault("plain", sum(1 << a["path"][k] * a["side"] ** 2 + k for k in a["shown"]))
                worst.append(max(((a["plain"] & b["plain"]).bit_count() / max(len(a["shown"]), len(b["shown"]))
                                  for b in some[:i] if b["side"] == a["side"]), default=0))
            print(f"、向きを変えずに同じ数字が見える割合 最も近い問題 {three(worst, '{:.2f}')} 最大 {max(worst):.2f}")


def show_marks(folder):
    """始めの見た目の偏り: 1と最後の場所、間の長さの並び。"""
    print("L 一辺 | 1か最後のどちらかが角・両方が角・どちらも辺か角（全マスなら） | 斜めの割合 | まっすぐ続く最長 | 1と最後の近さ")
    for level in LEVELS:
        rows = adopted(folder, level)
        for side in sorted({r["side"] for r in rows}):
            some = [r for r in rows if r["side"] == side]
            corner = {0, side - 1, side * (side - 1), side * side - 1}
            edge = {c for c in range(side * side) if c // side in (0, side - 1) or c % side in (0, side - 1)}
            ends = [(r["path"][0], r["path"][-1]) for r in some]
            slants, straight, apart = [], [], []
            for r in some:
                p = [divmod(c, side) for c in r["path"]]
                ds = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:])]
                slants.append(sum(bool(x and y) for x, y in ds) / len(ds))
                run = best = 1
                for a, b in zip(ds, ds[1:]):
                    run = run + 1 if a == b else 1
                    best = max(best, run)
                straight.append(best)
                apart.append(max(abs(p[0][0] - p[-1][0]), abs(p[0][1] - p[-1][1])))
            n = len(some)
            print(level, side, n,
                  f"角あり {sum(a in corner or b in corner for a, b in ends) / n:.2f}",
                  f"両方角 {sum(a in corner and b in corner for a, b in ends) / n:.2f}",
                  f"両方が外周 {sum(a in edge and b in edge for a, b in ends) / n:.2f}（無作為 {(len(edge) / side ** 2) ** 2:.2f}）",
                  "斜め", three(slants, "{:.2f}"), "直線", three(straight), "端の距離", three(apart))


# ---- 並び ----


def spread(rows, get):
    half = len(rows) // 2
    return f"{pct([get(r) for r in rows[:half]], 0.5):g}→{pct([get(r) for r in rows[half:]], 0.5):g}"


def show_order(folder):
    """候補番号の順に並べたとき、図鑑の前半と後半・となりどうしに偏りが無いか。"""
    for level in LEVELS:
        rows = adopted(folder, level)[:500]
        hidden = lambda r: r["side"] ** 2 - len(r["shown"])
        runs, run = [], 1
        for a, b in zip(rows, rows[1:]):
            run = run + 1 if a["side"] == b["side"] else 1
            runs.append(run)
        print(f"L{level} 件数 {len(rows)} 置く数 {spread(rows, hidden)} すぐ {spread(rows, lambda r: r['work']['now'])}",
              f"先 {spread(rows, lambda r: r['work']['ahead'])} 入口 {spread(rows, lambda r: r['facts']['entry'])}",
              f"同じ広さの続き 最長 {max(runs)} 広さ {dict(Counter(r['side'] for r in rows))}",
              f"生成条件ごと 最少・最多 {min(Counter(str(r['cond']) for r in rows).values())}・{max(Counter(str(r['cond']) for r in rows).values())}（{len({str(r['cond']) for r in rows})}組）")
        for name in ("rounds", "cells", "now", "ahead", "heads"):
            v = [r["work"][name] for r in rows]
            print("    ", name, three(v), "最小", min(v), "最大", max(v))
        v = [hidden(r) for r in rows]
        print("     置く数", three(v), "最小", min(v), "最大", max(v))


# ---- 表し方と大きさ ----


def encode(row, compact=False):
    """完成した道を始めのマスと向きの並びで書き、見せる数字の所を大文字にする。始めのマスは2桁。"""
    side, path, shown = row["side"], row["path"], set(row["shown"])
    if compact:
        value = 0
        for a, b in zip(path, path[1:]):
            value = value * 8 + STEPS[b // side - a // side, b % side - a % side]
        for k in range(1, len(path) - 1):
            value = value * 2 + (k in shown)
        digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
        text = ""
        for _ in range(-(-((len(path) - 1) * 3 + len(path) - 2) // 6)):
            value, d = divmod(value, 64)
            text = digits[d] + text
        return f"{path[0]:02d}{text}"
    text = f"{path[0]:02d}"
    for k, (a, b) in enumerate(zip(path, path[1:])):
        d = "abcdefgh"[STEPS[b // side - a // side, b % side - a % side]]
        text += d.upper() if k + 1 in shown else d
    return text


def decode(text):
    n = len(text) - 1
    side = round(sqrt(n))
    steps = {v: k for k, v in STEPS.items()}
    path, shown = [int(text[:2])], [0]
    for k, ch in enumerate(text[2:], 1):
        r, c = steps["abcdefgh".index(ch.lower())]
        path.append(path[-1] + r * side + c)
        if ch.isupper():
            shown.append(k)
    return path, shown


def cond_index(level, row):
    return [list(c) for c in CONDITIONS[level]].index(list(row["cond"]))


def entry_forms(level, row):
    w = row["work"]
    work = [w["cells"], w["now"], w["ahead"], w["heads"]]
    given = ["0"] * row["side"] ** 2
    for k in row["shown"]:
        given[row["path"][k]] = str(k + 1)
    return {
        "候補番号だけ": [row["n"]],
        "候補番号＋作業の量4つ": [row["n"], *work],
        "道の文字列": [encode(row)],
        "候補番号＋条件＋道の文字列": [row["n"], cond_index(level, row), encode(row)],
        "候補番号＋条件＋道の文字列＋作業の量4つ": [row["n"], cond_index(level, row), encode(row), *work],
        "候補番号＋条件＋詰めた文字列＋作業の量4つ": [row["n"], cond_index(level, row), encode(row, True), *work],
        "候補番号＋条件＋見える数字＋作業の量4つ": [row["n"], cond_index(level, row), ".".join(given), *work],
    }


def pack(levels):
    """既存の問題集と同じ書き方（1問1行）。"""
    body = ",\n".join(f'    "{k}": [\n' + ",\n".join(
        "      " + json.dumps(e, separators=(",", ":")) for e in v) + "\n    ]" for k, v in levels.items())
    return ('{\n  "generatorVersion": "1",\n  "levels": {\n' + body + "\n  }\n}\n").encode()


def show_sizes(folder):
    pool = {level: adopted(folder, level) for level in LEVELS}
    for rows in pool.values():
        for r in rows:
            assert decode(encode(r)) == (r["path"], r["shown"])
    print("表し方 | " + " | ".join(f"各{c}問" for c in COUNTS) + "（JSON KB / gzip KB。1 KB は 1,000 バイト）")
    for name in entry_forms(1, pool[1][0]):
        line = []
        for c in COUNTS:
            if any(len(v) < c for v in pool.values()):
                continue
            s = pack({k: [entry_forms(k, r)[name] for r in v[:c]] for k, v in pool.items()})
            line.append(f"{len(s) / 1000:.0f} / {len(gzip.compress(s, 9, mtime=0)) / 1000:.0f}")
        print(name, "|", " | ".join(line))
    for level, rows in pool.items():
        for side in sorted({r["side"] for r in rows}):
            print("  1行のバイト数", level, side,
                  three([len(json.dumps(entry_forms(level, r)["候補番号＋条件＋道の文字列＋作業の量4つ"],
                                        separators=(",", ":"))) for r in rows if r["side"] == side]))


# ---- 遊ぶ側の量（計算） ----

MINUTES = {1: 1.5, 2: 2.5, 3: 5, 4: 8, 5: 13}  # 1問の時間の仮定。誰も遊んでいない


def show_plays():
    print("1レベルを集め切る日数（1日に解く数ごと）")
    for c in COUNTS:
        print(f"  {c}問: 1日1問 {c}日、3問 {c / 3:.0f}日、5問 {c / 5:.0f}日 / 全レベル 3問 {5 * c / 3:.0f}日",
              "| 時間（仮定）", " ".join(f"L{k} {c * m / 60:.0f}h" for k, m in MINUTES.items()))
    print("ランダム出題を全状態で k 回遊んだ後に、次の1問が初めての問題である割合と、集まった数")
    for c in COUNTS:
        print(f"  {c}問:", " ".join(f"k={k} {(1 - 1 / c) ** k:.2f}（{c * (1 - (1 - 1 / c) ** k):.0f}問）" for k in (30, 100, 300, 500)))


# ---- 5×5 の道の総数 ----


def king(side):
    b = Board(side, side)
    cells = {c: i for i, c in enumerate(b.cells)}
    return [[cells[x] for x in bits(b.each[c])] for c in b.cells]


def show_paths():
    around = king(4)

    def count(c, used, left):
        if not left:
            return 1
        return sum(count(d, used | 1 << d, left - 1) for d in around[c] if not used >> d & 1)

    print("4×4 の道（向きあり）", sum(count(c, 1 << c, 15) for c in range(16)))
    for side, tries in ((4, 300000), (5, 1500000)):
        around, n, rng = king(side), side * side, Rand(f"paths:{side}")
        total = square = 0
        for _ in range(tries):
            c = int(rng.random() * n)
            used, weight = 1 << c, n
            for _ in range(n - 1):
                nxt = [d for d in around[c] if not used >> d & 1]
                if not nxt:
                    weight = 0
                    break
                weight *= len(nxt)
                c = nxt[int(rng.random() * len(nxt))]
                used |= 1 << c
            total += weight
            square += weight * weight
        mean = total / tries
        print(f"{side}×{side} の見積もり {mean:.4g} ± {sqrt((square / tries - mean * mean) / tries):.2g}（標準誤差）",
              f"回転・裏返し・向きの反転で割ると約 {mean / 16:.3g}")


# ---- 期待値 ----


COUNT = 500  # 問題集の件数（レベルごと）


def write_expected(folder):
    out = {
        "note": "候補番号は number_snake_difficulty.generate(レベル, 番号) の番号。各レベル、番号の順に、同じレベルの近い問題"
                "（つながりの違いが2以下か、同じマスに同じ数字が半分以上見える。回転・裏返し・番号の反転でそろえる）を飛ばして採った500問。",
        "fields": {
            "results": "候補0から順の判定。1〜5 レベル、x 提供範囲外（盤面の広さが合わないものも）、u 評価不能",
            "skipped": "レベルは合うが、近い問題として飛ばした候補番号",
            "cutoffs": "調べた候補全体で、答えの確かめを打ち切った回数の合計",
            "nodes": "調べた候補全体で、答えの確かめで調べた局面の合計",
            "sha256": "500問の text を改行でつないだもの",
            "problems": "採った順の [候補番号, 答えの数（2で止める）, 打ち切りの回数, 調べた局面, すぐ行き詰まる仮置き, "
                        "先をたどる仮置き, 頭に置く数字の最大, マスの読みの段, 頭に置く数字の合計]",
            "first": "先頭12問。text は始めのマス（行×一辺＋列の2桁）と、次のマスへの向き（a=上から時計回り h=左上）。"
                     "見せる数字へ着く向きを大文字で書く",
        },
        "levels": {},
    }
    for level in LEVELS:
        kept, _ = without_near(adopted(folder, level), COUNT, *NEAR)
        assert len(kept) == COUNT and all(r["answers"] == 1 and r["same"] for r in kept)
        last = kept[-1]["n"] + 1
        seen, numbers = load(folder, level)[:last], {r["n"] for r in kept}
        out["levels"][level] = {
            "candidates": last,
            "results": "".join({"unlisted": "x", "unsupported": "u"}.get(r["got"], str(r["got"])) for r in seen),
            "skipped": [r["n"] for r in seen if r["got"] == level and r["n"] not in numbers],
            "cutoffs": sum(r["over"] for r in seen),
            "nodes": sum(r["nodes"] for r in seen),
            "sha256": hashlib.sha256("\n".join(encode(r) for r in kept).encode()).hexdigest(),
            "problems": [[r["n"], r["answers"], r["over"], r["nodes"], r["facts"]["now"], r["facts"]["ahead"],
                          r["facts"]["held"], r["work"]["cells"], r["work"]["heads"]] for r in kept],
            "first": [{"n": r["n"], "text": encode(r)} for r in kept[:12]],
        }
    with open(os.path.join(HERE, "number_snake_supply.expected.json"), "w") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def main():
    name, rest = sys.argv[1], sys.argv[2:]
    if name == "collect":
        collect(rest[0], int(rest[1]), int(rest[2]), float(rest[3]) if len(rest) > 3 else 540)
    elif name in ("plays", "paths"):
        {"plays": show_plays, "paths": show_paths}[name]()
    else:
        {"yields": show_yields, "answers": show_answers, "similar": show_similar, "marks": show_marks, "trim": show_trim, "tastes": show_tastes, "order": show_order,
         "sizes": show_sizes, "expected": write_expected}[name](rest[0])


if __name__ == "__main__":
    main()
