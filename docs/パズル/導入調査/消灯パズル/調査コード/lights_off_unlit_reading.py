"""消えているマスも手がかりに使う読むモデル。標準ライブラリだけ。

製品の読むモデル（frontend/src/games/lights-off/problem/generation/human-solver.ts）と突き合わせるために、
マスを (行, 列) の集合で持つ別の書き方で書いた。遅いので、少ない問題にだけ当てる。

読み方:
  - 点いているマスを変えられるマス(自分と上下左右)は奇数か所、消えているマスを変えられるマスは偶数か所を押す。
  - 同じマスは2度押さない。押したマスでしか一緒に変えられない2つの明かりは、別の組と数える。
  - 「押すと無理」と分かったマスを除き、偶奇をたどって、押すマスが1つに絞れたら押す。段ごとに、除いたマスは忘れる。
重さ: 押すマスの1つを決めるのに、頭の中で押すマスの数。理由をさかのぼって集めたマスを1回ずつ数え、8つの向きの順で求めて比べる。

使い方:
  python3 lights_off_unlit_reading.py --count-level-1
  5×5 で、消えているマスを使わなくても全部1手先で決まるレベル1の問題の数を、押す数ごとに出す。
  python3 lights_off_unlit_reading.py <答えの盤を1行に1つ書いたファイル>
  押すマスは "#"、押さないマスは "-"、穴は "."、行の区切りは "/"。結果を JSON で標準出力へ出す。
"""
import json
import sys
from functools import lru_cache
from itertools import combinations

INF = float("inf")
DEEPEST = 3
READERS = {
    "default": {},
    "litOnly": {"unlit": False},
    "remembering": {"remember": True},
}


class Puzzle:
    def __init__(self, encoded):
        rows = encoded.split("/")
        self.size = len(rows)
        self.cells = frozenset((r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch != ".")
        self.solution = frozenset((r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "#")
        self.around = {
            (r, c): frozenset({(r, c), (r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)} & self.cells)
            for r, c in self.cells
        }
        self.lights = frozenset()
        for cell in self.solution:
            self.lights ^= self.around[cell]

    @lru_cache(maxsize=None)
    def groups(self, lights, left):
        """left のどれか1つを押しても一緒には消せない明かりの、いちばん多い数。"""
        if not lights:
            return 0
        near = {
            light: ({light}.union(*(self.around[cell] for cell in self.around[light] & left))) & lights
            for light in lights
        }
        fewest = min(near.values(), key=len)
        return 1 + max(self.groups(frozenset(lights - near[light]), left) for light in fewest)

    def hopeless(self, lights, remaining, left):
        if not lights:
            return remaining > 0
        if remaining <= 0:
            return True
        if remaining == 1:
            return all(self.around[cell] != lights for cell in left)
        return (
            len(lights) > 5 * remaining
            or any(not (self.around[light] & left) for light in lights)
            or self.groups(lights, left) > remaining
        )

    @lru_cache(maxsize=None)
    def refute(self, lights, remaining, left, depth):
        """この形が無理だと示すのに、頭の中で押すマスの数の最小。"""
        if self.hopeless(lights, remaining, left):
            return 1
        if depth == 1:
            return INF
        return min(
            1
            + sum(
                self.refute(lights ^ self.around[cell], remaining - 1, left - {cell}, depth - 1)
                for cell in self.around[light] & left
            )
            for light in lights
        )

    def follow_parity(self, lights, left, unlit):
        """消えているマスの偶数で残りのマスを減らし、点いているマスの奇数で押すマスを決める。"""
        while unlit:
            idle = {cell for dark in self.cells - lights for cell in self.around[dark] & left
                    if len(self.around[dark] & left) == 1}
            if not idle:
                break
            left -= idle
        forced = {cell for light in lights for cell in self.around[light] & left if len(self.around[light] & left) == 1}
        return left, forced

    def orders(self):
        last = self.size - 1
        grid = [(r, c) for r in range(self.size) for c in range(self.size)]
        turns = [
            lambda r, c: (r, c), lambda r, c: (c, last - r), lambda r, c: (last - r, last - c), lambda r, c: (last - c, r),
            lambda r, c: (r, last - c), lambda r, c: (last - r, c), lambda r, c: (c, r), lambda r, c: (last - c, last - r),
        ]
        return [[turn(r, c) for r, c in grid] for turn in turns]

    def least_checks(self, lights, left, costs, rest, unlit):
        def weigh(checks):
            return sum(costs[cell] for cell in checks)

        best = INF
        for order in self.orders() if unlit else self.orders()[:1]:
            reasons = {cell: frozenset([cell]) for cell in costs}
            changed = unlit
            while changed:
                changed = False
                for dark in order:
                    if dark not in self.cells or dark in lights:
                        continue
                    choices = self.around[dark] & left
                    for cell in order:
                        if cell not in choices or cell in rest or any(o not in reasons for o in choices - {cell}):
                            continue
                        checks = frozenset().union(*(reasons[o] for o in choices - {cell}))
                        if weigh(checks) < (weigh(reasons[cell]) if cell in reasons else INF):
                            reasons[cell] = checks
                            changed = True
            for light in lights:
                choices = self.around[light] & left
                if len(choices & rest) == 1:
                    best = min(best, weigh(frozenset().union(*(reasons[o] for o in choices - rest))))
        return best

    def read(self, unlit=True, remember=False):
        lights, remaining, left, steps = self.lights, len(self.solution), self.cells, []
        while lights:
            for depth in range(1, DEEPEST + 1):
                seen = left if unlit else frozenset().union(*(self.around[light] & left for light in lights))
                costs = {}
                for cell in seen:
                    cost = self.refute(lights ^ self.around[cell], remaining - 1, left - {cell}, depth)
                    if cost < INF:
                        costs[cell] = cost
                rest, forced = self.follow_parity(lights, left - frozenset(costs), unlit)
                if forced:
                    needs_unlit = not self.follow_parity(lights, left - frozenset(costs), False)[1]
                    cost = self.least_checks(lights, left, costs, rest, unlit)
                elif remember and rest != left:
                    needs_unlit, cost = False, min(costs.values(), default=0)
                else:
                    continue
                steps.append([depth, cost, needs_unlit, sorted(r * self.size + c for r, c in forced)])
                if remember:
                    left = rest
                break
            else:
                return None
            for cell in forced:
                lights ^= self.around[cell]
                left -= {cell}
                remaining -= 1
        return steps


def count_level_1():
    """回転・裏返しで重なるものは1つに数える。条件は frontend/src/games/lights-off/difficulty.ts の "1"。"""
    grid = [(r, c) for r in range(5) for c in range(5)]
    turns = [dict(zip(grid, order)) for order in Puzzle("/".join(["-----"] * 5)).orders()]
    steady = [frozenset()]
    for i in range(1, 1 << 5):  # 1行目の押し方を決めて下へ追い、何も変わらない押し方を集める
        presses = {(0, c) for c in range(5) if i >> c & 1}
        for r, c in grid[:20]:
            if len(presses & {(r, c), (r - 1, c), (r, c - 1), (r, c + 1)}) % 2:
                presses.add((r + 1, c))
        if all(len(presses & {(4, c), (3, c), (4, c - 1), (4, c + 1)}) % 2 == 0 for c in range(5)):
            steady.append(frozenset(presses))
    counts = {}
    for press_count in (3, 4, 5):
        seen, count = set(), 0
        for solution in map(frozenset, combinations(grid, press_count)):
            if solution in seen:
                continue
            seen.update(frozenset(turn[cell] for cell in solution) for turn in turns)
            if any(len(solution ^ other) <= press_count for other in steady[1:]):
                continue
            puzzle = Puzzle("/".join("".join("#" if (r, c) in solution else "-" for c in range(5)) for r in range(5)))
            clear = sum(all(not (puzzle.around[a] & puzzle.around[b]) for b in solution - {a}) for a in solution)
            if not 1 <= clear < press_count or puzzle.groups(puzzle.lights, puzzle.cells) != press_count:
                continue
            readings = [puzzle.read(**options) for options in READERS.values()]
            if all(steps and all(step[0] == 1 for step in steps) for steps in readings):
                costs = [step[1] for step in readings[0]]
                count += max(costs) <= 6 and sum(costs) <= 6 and not any(step[2] for step in readings[0])
        counts[f"k{press_count}"] = count
    print(json.dumps(counts))


def main():
    if sys.argv[1] == "--count-level-1":
        count_level_1()
        return
    cases = []
    with open(sys.argv[1], encoding="utf-8") as file:
        for encoded in file.read().split():
            puzzle = Puzzle(encoded)
            readings = {name: puzzle.read(**options) for name, options in READERS.items()}
            for steps in readings.values():
                pressed = sorted(cell for step in steps or [] for cell in step[3])
                assert steps is None or pressed == sorted(r * puzzle.size + c for r, c in puzzle.solution)
            cases.append({"solution": encoded, **readings})
    json.dump({"source": "docs/パズル/導入調査/消灯パズル/調査コード/lights_off_unlit_reading.py", "cases": cases},
              sys.stdout, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()
