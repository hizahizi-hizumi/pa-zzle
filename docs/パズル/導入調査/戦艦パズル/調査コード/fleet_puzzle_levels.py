#!/usr/bin/env python3
"""戦艦パズル（ゲーム ID fleet-puzzle）の、難易度の観点で決めた案（案F）の生成と分類。

問題供給・図鑑の観点は、このファイルだけを import すればよい。

    from fleet_puzzle_levels import candidate, classify, generate, LEVELS
    q = generate(3, 0)            # レベル3の候補番号0から順に試し、最初に当たった問題（dict）
    q = candidate(3, 17)          # 候補番号17の1候補だけ。q["level"] が 3 でなければ採らない
    c = classify(Puzzle.parse(q["key"]))   # 文字の盤面から分類し直す

dict の中身: index 候補番号、key 盤面（`H×W|船|行の数字|列の数字|見せるマス`）、ship 答えの船のマス（bit）、
size・fleet・bias・start 生成条件、status・reason・level 分類、f 特徴（FEATURES の説明を参照）、
kinds 見せるマスの種類ごとの数、zero 0 の行と列の数。

コマンド: python3 fleet_puzzle_levels.py pool --level 5 --from 0 --count 200 --out l5.jsonl   候補番号の範囲を試す
"""
from __future__ import annotations

import argparse
import json
import random
import time
from collections import Counter

from fleet_puzzle_model import FLEET_TIERS, Puzzle, Solver, count_solutions, make_puzzle

STEP = {"basic": 0, "shape": 0, "run": 0, "place": 0, "line": 0, "a1": 1, "f1": 1, "a2": 2, "f2": 2, "a3": 3, "f3": 3}
LOOK = ("a1", "f1", "a2", "f2", "a3", "f3")
TWO = ("a2", "f2", "a3", "f3")
ENDGAME = 6  # 未定のマスがこの数以下で止まった所は、残りを見渡せるので、レベルを分ける読みに数えない

FLEETS = {
    6: ((3, 2, 2, 1, 1, 1), (3, 3, 2, 1, 1), (4, 2, 2, 1, 1)),
    7: ((4, 3, 2, 2, 1, 1), (3, 3, 2, 2, 1, 1, 1), (4, 2, 2, 2, 1, 1, 1)),
    8: ((4, 3, 3, 2, 2, 1, 1, 1), (5, 3, 3, 2, 2, 1, 1), (4, 3, 3, 2, 2, 2, 1, 1, 1)),
    9: ((4, 3, 3, 2, 2, 1, 1, 1), (4, 3, 3, 2, 2, 2, 1, 1, 1, 1), (5, 4, 3, 3, 2, 2, 1, 1, 1)),
    10: ((4, 3, 3, 2, 2, 2, 1, 1, 1, 1), (5, 4, 3, 3, 2, 2, 2, 1, 1, 1), (5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1)),
}
# sizes 盤の一辺、cap 生成で許す段、entry・entry_min 最初に止まるまでに決まるマスの割合の上限と下限
LEVELS = {
    1: {"sizes": (6, 7), "cap": "place", "entry": 0.9, "entry_min": 0.3},
    2: {"sizes": (7, 8), "cap": "place", "entry": 0.8},
    3: {"sizes": (8, 9), "cap": "a1", "entry": 0.7},
    4: {"sizes": (9, 10), "cap": "f1", "entry": 0.6},
    5: {"sizes": (10,), "cap": "f2", "entry": 0.5},
}
BIAS = (("any", False), ("ship", False), ("any", True))  # 見せるマスの選び方。True は最初に一辺の数だけ見せる


def analyze(p: Puzzle, deep=True) -> dict:
    """読むモデルで解いた記録。solved でなければ、3手先までの読みでは解けない（または答えが1つでない）。"""
    sv = Solver(p)
    solved = sv.run()
    open0 = p.H * p.W - len(p.givens)
    und = sv.stalls[0]["und"] if sv.stalls else 0
    r = {"solved": solved, "stalls": [(s["tier"], s["und"], s["cells"], s["hits"]) for s in sv.stalls],
         "entry": round(1 - und / open0, 3), "S": sv.S if solved else None}
    if deep and solved:
        step = max([STEP[t[0]] for t in r["stalls"]] or [0])
        r["no_fleet3"] = Solver(p, "a3", use_fleet=False).run()  # 一覧なし、先読みは3手まで
        r["no_kind"] = Solver(p, ("line", "f1", "f2", "f3")[step], use_kind=False).run()  # 形なし、同じ深さ
        r["plain"] = Solver(p, "a1", use_fleet=False, use_kind=False).run()  # 数字と斜めと1手先だけ
    return r


def kinds_count(p: Puzzle) -> dict:
    return dict(Counter({"~": "sea", "M": "mid", "O": "one"}.get(k, "end") for k in p.givens.values()))


def feat(r: dict, endgame=ENDGAME) -> dict:
    """分類に使う特徴。r は analyze の戻り値に size・fleet・given・kinds を足したもの。"""
    st = r["stalls"]

    def c(ts, e=endgame):
        return sum(s[0] in ts and s[1] > e for s in st)

    look = [s[3] / s[1] for s in st if s[0] in LOOK and s[1] > endgame]
    return {
        "solved": r["solved"], "size": max(r["size"]), "ship": sum(r["fleet"]), "given": r["given"],
        "shapes": sum(v for k, v in r["kinds"].items() if k != "sea"),  # 見せる船のマスの数
        "entry": r["entry"],  # 最初に止まるまでに決まるマスの割合
        "step": max([STEP[s[0]] for s in st] or [0]),  # いちばん深い先読み（終盤も含む）
        **{t: c((t,)) for t in ("shape", "run", "place", "line", "a1", "f1")},  # 段ごとの、止まった回数（終盤を除く）
        "place_all": c(("place",), 0), "f1_all": c(("f1",), 0),
        "two": c(TWO), "look": c(LOOK), "list": c(FLEET_TIERS), "list_all": c(FLEET_TIERS, 0),
        "narrow": round(min(look), 4) if look else None,  # 先読みで効く仮置きの数 ÷ 未定のマスの、最小
        "need_list": not r["no_fleet3"], "need_kind": not r["no_kind"], "not_plain": not r["plain"],
    }


def reading_level(f: dict, entry=True) -> int | None:
    """盤の大きさを除いた、読みの組み合わせだけのレベル。"""
    if not f["need_list"] or not f["shapes"]:
        return None
    lv = None
    if f["step"] == 0 and f["need_kind"]:
        lv = None if f["line"] else 2 if f["place"] else 1
    elif f["step"] == 1 and f["f1"] and f["look"] >= 2:
        lv = 4
    elif f["step"] == 1 and f["a1"] and not f["f1_all"] and f["place_all"] + f["run"]:
        lv = 3
    elif f["step"] == 2 and f["two"] >= 2 and f["look"] >= 3:
        lv = 5
    if not lv or not entry:
        return lv
    return lv if LEVELS[lv].get("entry_min", 0) <= f["entry"] <= LEVELS[lv]["entry"] else None


def record(p: Puzzle, r: dict) -> dict:
    return {**r, "size": [p.H, p.W], "fleet": p.fleet, "given": len(p.givens), "kinds": kinds_count(p)}


def classify(p: Puzzle) -> dict:
    """status: classified / out-of-range（reason: requires-trial 3手先が要る、unlisted-combination）/
    unsupported（答えは1つだが読むモデルが止まる）/ invalid（答えが無い・2つ以上・数え切れない）。"""
    r = analyze(p, deep=True)
    if not r["solved"]:
        n, _, cut, _ = count_solutions(p)
        ok = n == 1 and not cut
        return {"status": "unsupported" if ok else "invalid", "reason": "cut" if cut else f"solutions-{n}",
                "level": None, "f": None, "stalls": r["stalls"], "S": None}
    f = feat(record(p, r))
    out = {**r, "f": f, "level": None, "reason": None}
    if f["step"] > 2:
        return {**out, "status": "out-of-range", "reason": "requires-trial"}
    lv = reading_level(f)
    if lv is None or f["size"] not in LEVELS[lv]["sizes"]:
        return {**out, "status": "out-of-range", "reason": "unlisted-combination"}
    return {**out, "status": "classified", "level": lv}


def candidate(level: int, index: int) -> dict:
    """候補番号 index の1候補。大きさ・船の一覧・見せ方を番号で巡回する。"""
    spec = LEVELS[level]
    conds = [(n, fl, b) for b in BIAS for fl in range(3) for n in spec["sizes"]]
    n, fl, (bias, start) = conds[index % len(conds)]
    rng = random.Random(f"fleet-puzzle/{level}/{index}")
    p, S = make_puzzle(n, n, FLEETS[n][fl], rng, spec["cap"], start=n if start else 0, bias=bias)
    c = classify(p)
    assert c["S"] == S
    c.pop("S")
    return {"index": index, "want": level, "key": p.key(), "ship": S, "size": [n, n], "fleet": p.fleet, "bias": bias,
            "start": start, "given": len(p.givens), "kinds": kinds_count(p),
            "zero": sum(k == 0 for k in p.counts), **c}


def generate(level: int, start: int = 0, limit: int = 100000) -> dict:
    """候補番号 start から順に試し、level に分類された最初の1問。"""
    for i in range(start, start + limit):
        q = candidate(level, i)
        if q["level"] == level:
            return q
    raise RuntimeError("no puzzle")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["pool"])
    ap.add_argument("--level", type=int, required=True)
    ap.add_argument("--from", dest="lo", type=int, default=0)
    ap.add_argument("--count", type=int, default=200)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    t0 = time.time()
    hit = 0
    with open(a.out, "w") as fo:
        for i in range(a.lo, a.lo + a.count):
            t = time.perf_counter()
            q = candidate(a.level, i)
            q["ms"] = round((time.perf_counter() - t) * 1000, 1)
            hit += q["level"] == a.level
            fo.write(json.dumps(q) + "\n")
    print(f"L{a.level} 候補 {a.count} 当たり {hit} {time.time() - t0:.1f}秒")


if __name__ == "__main__":
    main()
