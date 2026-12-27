"""決めた案で小さな問題集を作り、検査の表を出す。

  python3 packing_puzzle_difficulty_pool.py make 問題.jsonl レベル 候補の数 [並列数]   候補番号 0 から順に調べる
  python3 packing_puzzle_difficulty_pool.py check 問題.jsonl ... [並列数]              検査 A〜E の表
  python3 packing_puzzle_difficulty_pool.py show 問題.jsonl 候補番号 ...               答えと読む順
  python3 packing_puzzle_difficulty_pool.py expected 出力.json 問題.jsonl ...          移植の期待値
"""
import json
import multiprocessing as mp
import sys
import time
from collections import Counter

from packing_puzzle_difficulty import (CUT_SHARES, HOLES, LEVELS, MAX_DEPTH, NODE_CAP, SEE_LIMIT, WEIGHTS, Random, Reader, answer_rows, assess, bits, candidate, count_solutions,
                                       from_rows, kind_of, mirror_kind, problem_key, structure, transform, trial)
from packing_puzzle_difficulty_compare import above, effort, quant, spearman


def make_one(a):
    level, n = a
    t0 = time.process_time()
    made, status, got, f = candidate(level, n)
    out = dict(want=level, n=n, status=status, level=got, sec=time.process_time() - t0, nodes=f.get("nodes", 0))
    if got == level:
        reader = Reader(*made)
        f.update(structure(*made))
        rng = Random(f"trial-{level}-{n}")
        for spot in ("narrow", "wall", "corner", "any"):
            f["T" + spot] = [trial(reader, rng, spot, cap=20 * f["pieces"])[0] for _ in range(3)]
        out.update(f, rows=answer_rows(*made))
    return out


def make(path, level, count, procs):
    with mp.Pool(procs) as pool, open(path, "w") as out:
        for r in pool.imap(make_one, [(level, n) for n in range(count)], chunksize=16):
            out.write(json.dumps(r) + "\n")


def table(name, rows, value):
    print(f"  {name:<22}", " | ".join(quant([value(r) for r in rows[lv]], (0, .1, .5, .9, 1)) for lv in sorted(rows)))


def check(paths, procs):
    log = [json.loads(x) for p in paths for x in open(p)]
    rows = {lv: [r for r in log if r["want"] == lv and r["level"] == lv] for lv in sorted({r["want"] for r in log})}
    print("[E1 収率]")
    for lv in rows:
        mine = [r for r in log if r["want"] == lv]
        sec = sorted(r["sec"] for r in mine)
        node = sorted(r["nodes"] for r in mine)
        print(f"  L{lv} 候補 {len(mine)} 当たり {len(rows[lv])} ({len(rows[lv]) / len(mine):.4f}) CPU {sum(sec) / len(rows[lv]):.2f}秒/問",
              f"1候補 p50 {sec[len(sec) // 2] * 1000:.0f}ms p95 {sec[len(sec) * 95 // 100] * 1000:.0f}ms 最大 {sec[-1]:.2f}秒",
              f"一意の探索の局面 p50 {node[len(node) // 2]} p95 {node[len(node) * 95 // 100]} 最大 {node[-1]}",
              dict(Counter(r["level"] and f"L{r['level']}" or r["status"] for r in mine)))
        print("     条件ごと", dict(sorted(Counter(f"{min(r['H'], r['W'])}x{max(r['H'], r['W'])}" for r in rows[lv]).items())),
              "欠け", dict(sorted(Counter(r["cut"] for r in rows[lv]).items())), "穴", dict(sorted(Counter(r["holes"] for r in rows[lv]).items())))
    print("[B・C レベルごとの 最小/10/50/90/最大]")
    for name, value in {
        "ピース": lambda r: r["pieces"], "マス": lambda r: r["cells"], "見て分からない所の数": lambda r: r["look"],
        "2手先以上の所の数": lambda r: r["deep"], "1か所の重さの最大": lambda r: r["peak"], "重さの合計": lambda r: r["work"],
        "狭い所の候補の数": lambda r: r["opts"], "一目で決まる割合": lambda r: r["glance"], "最初に止まるまで": lambda r: r["before"],
        "誤りの期待値/ピース": lambda r: r["wrong"] / r["pieces"], "試す(最少候補)/ピース": lambda r: effort(r, "Tnarrow"),
        "試す(くぼみ)/ピース": effort, "試す(左上)/ピース": lambda r: effort(r, "Tcorner"), "試す(でたらめ)/ピース": lambda r: effort(r, "Tany"),
        "切り離しの境目": lambda r: r["seam"], "左右対称の組": lambda r: r["mirror"],
    }.items():
        table(name, rows, value)
    print("[D1 ピースの5倍・10倍・20倍以内に解けた試行の割合]")
    for spot, name in (("Tnarrow", "候補が最も少ない所"), ("Twall", "くぼみ・角"), ("Tcorner", "左上から"), ("Tany", "でたらめな所")):
        print(f"  {name}", {lv: "/".join(f"{sum(v is not None and v <= k * r['pieces'] for r in rows[lv] for v in r[spot]) / 3 / len(rows[lv]):.2f}" for k in (5, 10, 20)) for lv in rows})
    lv = sorted(rows)
    print("[B1 隣のレベルとの順]", {f"L{a}<L{b}": f"試す {above([effort(r) for r in rows[b]], [effort(r) for r in rows[a]]):.2f} 重さ {above([r['peak'] for r in rows[b]], [r['peak'] for r in rows[a]]):.2f}" for a, b in zip(lv, lv[1:])})
    print("[B2 同じ広さで隣と比べる]")
    for a, b in zip(lv, lv[1:]):
        for s in sorted({(min(r["H"], r["W"]), max(r["H"], r["W"])) for r in rows[a]} & {(min(r["H"], r["W"]), max(r["H"], r["W"])) for r in rows[b]}):
            x, y = ([r for r in rows[k] if (min(r["H"], r["W"]), max(r["H"], r["W"])) == s] for k in (a, b))
            print(f"  L{a}/L{b} {s}", len(x), len(y), "重さ", quant([r["peak"] for r in x]), "→", quant([r["peak"] for r in y]),
                  "試す", quant([effort(r) for r in x]), "→", quant([effort(r) for r in y]))
    flat = [r for k in lv for r in rows[k]]
    print("  レベルとマスの数の順位相関", f"{spearman([r['level'] for r in flat], [r['cells'] for r in flat]):.2f}")
    print("[A5・B4 レベルの中の順位相関]")
    for k in lv:
        x = rows[k]
        c = lambda f, g: f"{spearman([f(r) for r in x], [g(r) for r in x]):.2f}"
        pk, wr, bf, pc, dp = (lambda r: r["peak"]), (lambda r: r["wrong"]), (lambda r: r["before"]), (lambda r: r["pieces"]), (lambda r: r["deep"])
        print(f"  L{k} 重さ-ピース {c(pk, pc)} 誤り/ピース-ピース {c(lambda r: r['wrong'] / r['pieces'], pc)} 重さ-誤り {c(pk, wr)} 重さ-入口 {c(pk, bf)} 重さ-回数 {c(pk, dp)} 回数-ピース {c(dp, pc)}")
    print("[E3 重複]")
    keys = Counter()
    sets = Counter()
    frames = Counter()
    kinds_used = Counter()
    with mp.Pool(procs) as pool:
        verified = pool.map(verify, flat, chunksize=8)
    for r, (key, kinds, frame, ok) in zip(flat, verified):
        keys[key] += 1
        sets[(r["level"], kinds)] += 1
        frames[(r["level"], frame)] += 1
        kinds_used.update((r["level"], k) for k in set(kinds))
    print("  同じ問題（回転・裏返し）", sum(v - 1 for v in keys.values()), "ピースの組が同じ", {k: sum(v - 1 for (l, _), v in sets.items() if l == k) for k in lv},
          "枠が同じ", {k: sum(v - 1 for (l, _), v in frames.items() if l == k) for k in lv}, "解き直しで食い違い", sum(not v[3] for v in verified))
    print("  使われた形の種類（裏返しは1つに数える）", {k: sum(1 for (l, _) in kinds_used if l == k) for k in lv},
          "最も多い形が出る問題の割合", {k: f"{max(v for (l, _), v in kinds_used.items() if l == k) / len(rows[k]):.2f}" for k in lv})
    print("  答えの中の四角い塊", sum(r["block"] > 0 for r in flat), "半回転で重なる塊", sum(r["turn"] > 0 for r in flat), "同じ形のピース", sum(r["same"] > 0 for r in flat),
          "左右対称の組を含む", {k: f"{sum(r['mirror'] > 0 for r in rows[k]) / len(rows[k]):.2f}" for k in lv},
          "境目2辺以下で切り離せる", {k: f"{sum(r['seam'] <= 2 for r in rows[k]) / len(rows[k]):.2f}" for k in lv})


def verify(r):
    """生成の途中の値を使わず、答えの格子だけから解き直す。"""
    board, pieces = from_rows(r["rows"])
    kinds = [kind_of(board.coords(p)) for p in pieces]
    sols, _, cut = count_solutions(board, kinds)
    status, level, f = assess(board, pieces)
    ok = (len(sols) == 1 and not cut and set(sols[0]) == set(pieces) and level == r["level"]
          and all(f[k] == r[k] for k in ("top", "deep", "peak", "before", "opts", "wrong")))
    frame = min((b.H, b.W, b.cells) for b in (transform(board, [], k)[0] for k in range(8)))
    return problem_key(board, pieces), tuple(sorted(min(k, mirror_kind(k)) for k in kinds)), frame, ok


def show(path, numbers):
    for r in (json.loads(x) for x in open(path)):
        if r["n"] not in numbers or r["level"] != r["want"]:
            continue
        board, pieces = from_rows(r["rows"])
        trail, _ = Reader(board, pieces).solve()
        print(f"packing-puzzle-{r['want']}-{r['n']}", {k: r[k] for k in ("top", "deep", "peak", "work", "before", "opts", "wrong", "Twall", "Tcorner")})
        print("\n".join("   " + x for x in r["rows"]))
        for t in trail:
            print("    段", t["tier"], " ".join(f"{chr(65 + pieces.index(p))}(頭の中で置く{v[0]}・候補{v[2]})" for p, v in sorted(t["found"].items(), key=lambda q: q[1])))


EXPECTED_KEYS = ("H", "W", "cut", "holes", "stuck", "top", "deep", "deep_each", "peak", "work", "before", "opts", "steps", "wrong", "cells", "pieces")


def expected(path, pools):
    """乱数の列・生成・一意の探索の局面の数・読むモデル・分類を seed ごとに固定する。"""
    rng = Random("packing-puzzle-1-0")
    cases = []
    for pool in pools:
        log = [json.loads(x) for x in open(pool)]
        level = log[0]["want"]
        hits = [r["n"] for r in log if r["level"] == level][:8]
        for n in sorted({*range(24 if level < 5 else 40), *hits}):
            made, status, got, f = candidate(level, n)
            cases.append(dict(level=level, number=n, seed=f"packing-puzzle-{level}-{n}", status=status, classified=got,
                              nodes=f["nodes"], rows=answer_rows(*made) if made else None,
                              features={k: f[k] for k in EXPECTED_KEYS} if made else None))
    levels = {k: {**v, "cutShares": CUT_SHARES[k]} for k, v in LEVELS.items()}
    json.dump(dict(random=dict(seed="packing-puzzle-1-0", values=[rng.next() for _ in range(8)]), levels=levels,
                   holes=HOLES, weights=WEIGHTS, nodeCap=NODE_CAP, seeLimit=SEE_LIMIT, maxDepth=MAX_DEPTH, cases=cases),
              open(path, "w"), ensure_ascii=False, indent=1)
    print(len(cases), Counter((c["level"], c["classified"] or c["status"]) for c in cases))


if __name__ == "__main__":
    if sys.argv[1] == "make":
        make(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]) if len(sys.argv) > 5 else 3)
    elif sys.argv[1] == "show":
        show(sys.argv[2], {int(a) for a in sys.argv[3:]})
    elif sys.argv[1] == "expected":
        expected(sys.argv[2], sys.argv[3:])
    else:
        args = [a for a in sys.argv[2:] if not a.isdigit()]
        check(args, next((int(a) for a in sys.argv[2:] if a.isdigit()), 3))
