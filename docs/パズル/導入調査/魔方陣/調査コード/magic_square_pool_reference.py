#!/usr/bin/env python3
"""魔方陣（ゲーム ID magic-square）の問題集の土台の、移植の期待値を書く。

製品の `frontend/src/games/magic-square/problem/generation/research-reference.json` を作る。
製品の解法器・答えの魔方陣・同型と近さ・例の魔方陣の除外は、この JSON と突き合わせて移植を確かめる。
標準ライブラリだけで書き、乱数は使わない。製品のコードはこのファイルに依存しない。

- 同型・近さ・例の魔方陣: magic_square_supply.expected.json の group_sizes・squares4・cases（難易度の分類の level と reason を除く）・
  transformed・near_pairs・examples をそのまま写す。
- 解法器: magic_square_difficulty.count_solutions で、cases と transformed の与える数、そこから与える数を外して
  2解にした盤面、矛盾する盤面、打ち切る盤面を数える。

使い方（D は調査コードのディレクトリ）:
  python3 $D/magic_square_pool_reference.py $D/magic_square_supply.expected.json <出力先>
"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import magic_square_difficulty as md  # noqa: E402

EXACT_LIMIT = 2
EXACT_NODE_CAP = 2_000_000


def solve(n: int, givens: list[int], limit: int = EXACT_LIMIT, node_cap: int = EXACT_NODE_CAP) -> dict:
    st = md.count_solutions(md.geo_of(n), givens, limit=limit, node_cap=node_cap)
    return {"count": st["count"], "nodes": st["nodes"], "capped": st["capped"]}


def solver_cases(supply: dict) -> list[dict]:
    cases = []

    def add(case_id: str, n: int, givens: list[int], limit: int = EXACT_LIMIT, node_cap: int = EXACT_NODE_CAP):
        cases.append({"id": case_id, "n": n, "givens": list(givens), "limit": limit, "nodeCap": node_cap,
                      **solve(n, givens, limit, node_cap)})

    for c in supply["cases"]:
        add(c["id"], c["n"], c["givens"])
    for i, t in enumerate(supply["transformed"]):
        add(f"{t['of']}-transformed-{i}", int(round(len(t["givens"]) ** 0.5)), t["givens"])
    # 与える数を前から1つずつ外し、初めて2解になった盤面（盤面ごとに最初の2問）
    seen = {4: 0, 5: 0, 6: 0}
    for c in supply["cases"]:
        n = c["n"]
        if seen[n] >= 2:
            continue
        g = list(c["givens"])
        for i, v in enumerate(c["givens"]):
            if not v:
                continue
            g[i] = 0
            if solve(n, g)["count"] >= 2:
                add(f"{c['id']}-ambiguous", n, g)
                seen[n] += 1
                break
    # 同じ数が2つある盤面と、埋まった列の合計が違う盤面
    dup = [0] * 16
    dup[0] = 5
    dup[5] = 5
    add("duplicate-value-4", 4, dup)
    add("wrong-full-row-4", 4, [1, 2, 3, 4] + [0] * 12)
    # 空の盤面: 数え上げを上限で打ち切る
    for n, cap in ((5, 3000), (6, 3000)):
        add(f"empty-{n}-capped", n, [0] * (n * n), limit=10 ** 6, node_cap=cap)
    return cases


def dumps(x, ind: int = 0) -> str:
    """数の並びは1行に、それ以外は1要素1行に書く（製品の JSON の差分を読みやすくする）。"""
    pad = "  " * ind
    if isinstance(x, dict):
        items = [f'{pad}  {json.dumps(k, ensure_ascii=False)}: {dumps(v, ind + 1).lstrip()}' for k, v in x.items()]
        return pad + "{\n" + ",\n".join(items) + "\n" + pad + "}"
    if isinstance(x, list) and x and all(isinstance(v, (int, bool)) for v in x):
        return pad + json.dumps(x)
    if isinstance(x, list):
        return pad + "[\n" + ",\n".join(dumps(v, ind + 1) for v in x) + "\n" + pad + "]"
    return pad + json.dumps(x, ensure_ascii=False)


def main() -> None:
    supply = json.load(open(sys.argv[1], encoding="utf-8"))
    solver = solver_cases(supply)
    full4 = md.count_solutions(md.geo_of(4), [0] * 16, limit=10 ** 6)
    out = {
        "about": "魔方陣の問題集の土台（解法器・答えの魔方陣・同型と近さ・例の魔方陣の除外）の移植の期待値。"
                 "group_sizes から examples までは magic_square_supply.expected.json の写し（cases の level と reason は難易度の分類なので除いた）。"
                 "solver は magic_square_difficulty.py の count_solutions で数えた値。"
                 "作り方は docs/パズル/導入調査/魔方陣/調査コード/magic_square_pool_reference.py。",
        "group_sizes": supply["group_sizes"],
        "squares4": {**supply["squares4"], "enumerationNodes": full4["nodes"]},
        "cases": [{k: v for k, v in c.items() if k not in ("level", "reason")} for c in supply["cases"]],
        "transformed": supply["transformed"],
        "near_pairs": supply["near_pairs"],
        "examples": supply["examples"],
        "solver": solver,
    }
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        f.write(dumps(out) + "\n")
    print(len(solver), "solver cases;", "squares4 nodes", full4["nodes"])


if __name__ == "__main__":
    main()
