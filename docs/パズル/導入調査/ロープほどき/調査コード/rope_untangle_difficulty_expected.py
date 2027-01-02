#!/usr/bin/env python3
"""ロープほどきの難易度の調査: 採った案の移植の期待値（rope_untangle_difficulty.expected.json）を書き出す。

python3 rope_untangle_difficulty_expected.py        書き出す（約1分）
python3 rope_untangle_difficulty_expected.py check  今の期待値と作り直した結果を比べる
"""
import json
import pathlib
import sys
from collections import Counter

import rope_untangle_difficulty as core
from rope_untangle_difficulty import analyze, classify, seeded_random, symmetric_key
from rope_untangle_difficulty_pool import candidate, conditions

PATH = pathlib.Path(__file__).with_name("rope_untangle_difficulty.expected.json")
COUNT = {1: 120, 2: 120, 3: 120, 4: 600, 5: 600}
# 分類を問わずに残す、始めの候補の数
HEAD = 30
# 始めの候補より後からは、次の理由の候補だけを、理由ごとにこの数まで残す
KEEP = {"採る": 8, "trial で落ちる": 4, "open で落ちる": 4, "評価できない": 3, "重すぎる": 2}


def reason(status, f, result):
    """始めの候補より後からも残す理由。trial・open で落ちる = その条件さえ無ければ、レベル4か5に入る。"""
    if status != "analyzed":
        return "評価できない" if status == "unsupported" else None
    if result in (4, 5):
        return "採る"
    if f["trial"] is not None and classify({**f, "trial": 0}) in (4, 5):
        return "trial で落ちる"
    # horizon_open が2以下の候補では trial を測っていないので、落ちないことにして比べる
    if classify({**f, "horizon_open": f["horizon"], "trial": f["trial"] or 0}) in (4, 5):
        return "open で落ちる"
    return "重すぎる" if result == "too-heavy" else None


def build():
    rnd = seeded_random("rope-untangle:v1:1:0")
    out = {"note": "候補 i の乱数は seed「rope-untangle:v1:<レベル>:<i>」。作る条件は conditions を番号順に巡回する。"
                   "ropes は下から上の順の [小さい穴, 大きい穴]。opened は探索で開いた盤の数。見分けやすさの選別は含まない",
           "random": {"seed": "rope-untangle:v1:1:0", "first": [rnd() for _ in range(5)]},
           "caps": {"distanceNodes": core.NODE_CAP, "solve": core.SOLVE_CAP, "horizon": 60_000, "detour": 60_000, "out": 40_000},
           "levels": {str(k): v for k, v in core.LEVELS.items()}, "conditions": {}, "counts": {}, "candidates": {}}
    for level, count in COUNT.items():
        conds, tally, kept, rows = conditions(level), Counter(), Counter(), []
        for i in range(count):
            board, s, _ = candidate(level, i, conds)
            status, f = analyze(board, s)
            result = classify(f) if status == "analyzed" else status
            tally[str(result)] += 1
            if i >= HEAD:
                why = reason(status, f, result)
                if why is None or kept[why] >= KEEP[why]:
                    continue
                kept[why] += 1
            row = {"i": i, "holes": board.M, "ropes": [divmod(r, board.M) for r in s], "pins": sorted(board.pins), "result": result}
            if status == "analyzed":
                row["features"] = f
                row["distanceNodes"] = board.nodes
                key, pins = symmetric_key(board.M, s, board.norm, board.pins)
                row["key"] = [[divmod(r, board.M) for r in key], pins]
            row["opened"] = {" ".join(x for x in k if x): n for k, n in board.opened.items()}
            rows.append(row)
        out["conditions"][str(level)] = conds
        out["counts"][str(level)] = {"tried": count, "result": dict(sorted(tally.items()))}
        out["candidates"][str(level)] = rows
    return json.loads(json.dumps(out))


def write(data):
    """候補を1行ずつ書き、差分を読めるようにする。"""
    head = {k: v for k, v in data.items() if k != "candidates"}
    lines = [json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "candidates": {']
    blocks = []
    for level, rows in data["candidates"].items():
        blocks.append(f'  "{level}": [\n' + ",\n".join("   " + json.dumps(r, separators=(",", ":")) for r in rows) + "\n  ]")
    PATH.write_text("\n".join(lines) + "\n" + ",\n".join(blocks) + "\n }\n}\n")


if __name__ == "__main__":
    data = build()
    if sys.argv[1:] == ["check"]:
        print("一致" if json.loads(PATH.read_text()) == data else "食い違い")
    else:
        write(data)
        assert json.loads(PATH.read_text()) == data
        print(PATH.stat().st_size, "バイト", data["counts"])
