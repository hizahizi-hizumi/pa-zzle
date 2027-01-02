"""パイプパズルの導入判断の調査。標準ライブラリだけで動く。

使い方: python3 pipe_puzzle_adoption.py

- 名前の長さと、ゲーム ID の文字列の近さを、実装済みのゲームと比べる
- 3×3 の問題で、全部の向きの組を試し、「全部に水が届く」だけで輪や開いた口の無い完成になるかを見る
- 差し替えの図の盤面で、答えの数と、印のパイプを回したときに水の届く本数を数える

向きは4ビットで、上=1・右=2・下=4・左=8。
"""

from __future__ import annotations

import random
import re
from difflib import SequenceMatcher
from itertools import combinations, product
from pathlib import Path

NEW_NAME, NEW_ID = "パイプパズル", "pipe-puzzle"
FIGURE = (4, 4, [4, 4, 4, 4, 7, 11, 11, 13, 3, 8, 4, 5, 2, 10, 11, 12])  # 導入判断調査の差し替えの図。左上から横へ
FIGURE_SOURCE, FIGURE_MARK = 5, 15


def turn(mask: int) -> int:
    return (mask << 1 | mask >> 3) & 15


def turns(mask: int) -> list[int]:
    got = [mask]
    while (mask := turn(mask)) != got[0]:
        got.append(mask)
    return got


def neighbours(cols: int, rows: int) -> list[list[int]]:
    return [
        [i - cols if i >= cols else -1, i + 1 if i % cols < cols - 1 else -1, i + cols if i < cols * (rows - 1) else -1, i - 1 if i % cols else -1]
        for i in range(cols * rows)
    ]


def wet(near: list[list[int]], masks: tuple[int, ...] | list[int], source: int = 0) -> int:
    """水の出る所から、口が向き合う所だけを通って届くパイプの数。"""
    seen, stack = {source}, [source]
    while stack:
        i = stack.pop()
        for d in range(4):
            j = near[i][d]
            if masks[i] >> d & 1 and j >= 0 and j not in seen and masks[j] >> (d ^ 2) & 1:
                seen.add(j)
                stack.append(j)
    return len(seen)


def open_ends(near: list[list[int]], masks: tuple[int, ...]) -> int:
    return sum(masks[i] >> d & 1 and (near[i][d] < 0 or not masks[near[i][d]] >> (d ^ 2) & 1) for i in range(len(masks)) for d in range(4))


def tree(cols: int, rows: int, rng: random.Random) -> list[int]:
    """十字の無い全域木。できなければ作り直す。"""
    near, n = neighbours(cols, rows), cols * rows
    while True:
        masks, inside = [0] * n, {rng.randrange(n)}
        while len(inside) < n:
            edges = [(i, d) for i in inside for d in range(4) if near[i][d] >= 0 and near[i][d] not in inside and masks[i].bit_count() < 3]
            if not edges:
                break
            i, d = rng.choice(edges)
            masks[i] |= 1 << d
            masks[near[i][d]] |= 1 << (d ^ 2)
            inside.add(near[i][d])
        if len(inside) == n:
            return masks


def solutions(cols: int, rows: int, masks: list[int]) -> int:
    """全部に水が届く向きの数。口の総数が 2(N−1) なので、どの口も向き合う並びだけを探せばよい。"""
    near, n, count, put = neighbours(cols, rows), cols * rows, 0, [0] * (cols * rows)

    def go(i: int) -> None:
        nonlocal count
        if i == n:
            count += wet(near, put) == n
            return
        up, right, down, left = near[i]
        for m in turns(masks[i]):
            if (m & 1) != (up >= 0 and put[up] >> 2 & 1) or (m >> 3 & 1) != (left >= 0 and put[left] >> 1 & 1):
                continue
            if (m >> 1 & 1 and right < 0) or (m >> 2 & 1 and down < 0):
                continue
            put[i] = m
            go(i + 1)
        put[i] = 0

    go(0)
    return count


def names() -> None:
    games = {p.parent.name: p.read_text() for p in (Path(__file__).resolve().parents[5] / "frontend/src/games").glob("*/display-name.ts") if p.parent.name != NEW_ID}
    titles = [re.search(r'"([^"]+)"', text)[1] for text in games.values()]
    longest = max(titles, key=len)
    print(f"名前: {len(titles)}ゲーム。{NEW_NAME} {len(NEW_NAME)}文字、最長は {longest} {len(longest)}文字")

    def near(a: str, b: str) -> float:
        return max(SequenceMatcher(None, a, b).ratio(), SequenceMatcher(None, b, a).ratio())

    print("ID: 最も近い", max((round(near(NEW_ID, g), 2), g) for g in games), " 今ある ID どうしの最大", max((round(near(a, b), 2), a, b) for a, b in combinations(sorted(games), 2)))


def small() -> None:
    rng, near, rows = random.Random(42), neighbours(3, 3), []
    for _ in range(20):
        answer = tree(3, 3, rng)
        full = [m for m in product(*(turns(v) for v in answer)) if wet(near, m) == 9]
        rows.append((len(full), sum(open_ends(near, m) for m in full)))
    print(f"3×3 の総当たり: {len(rows)}問。全部に水が届く向きの数 {sorted(a for a, _ in rows)}、そのときの開いた口の合計 {sum(b for _, b in rows)}")


def figure() -> None:
    cols, rows, masks = FIGURE
    near, after = neighbours(cols, rows), list(masks)
    after[FIGURE_MARK] = turn(after[FIGURE_MARK])
    print(f"差し替えの図: 答え {solutions(cols, rows, masks)}、水の届くパイプ {wet(near, masks, FIGURE_SOURCE)} → 印を1回押すと {wet(near, after, FIGURE_SOURCE)}")


if __name__ == "__main__":
    names()
    small()
    figure()
