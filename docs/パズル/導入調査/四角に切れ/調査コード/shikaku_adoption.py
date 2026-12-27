"""四角に切れの導入判断の調査で、カタログの盤面例が決まりを満たすかを数える。

盤面の切り分け方を全部数える総当たり。乱数は使わない。
"""

from itertools import product


def count_solutions(rows, cols, clues):
    """余りなく四角に切り分け、どの四角にも数字が1つで面積と一致する切り方の数。"""
    clue_cells = set(clues)

    def place(covered):
        first = next(
            ((r, c) for r in range(rows) for c in range(cols) if (r, c) not in covered),
            None,
        )
        if first is None:
            return 1
        top, left = first
        total = 0
        for bottom, right in product(range(top, rows), range(left, cols)):
            cells = {
                (r, c)
                for r in range(top, bottom + 1)
                for c in range(left, right + 1)
            }
            if cells & covered:
                continue
            inside = cells & clue_cells
            if len(inside) == 1 and clues[next(iter(inside))] == len(cells):
                total += place(covered | cells)
        return total

    return place(frozenset())


def main():
    rows, cols = 3, 4
    positions = [(0, 1), (2, 0), (2, 2)]
    current = dict(zip(positions, (4, 3, 2)))
    print("今の盤面例:", current, "マス", rows * cols, "数字の和", sum(current.values()),
          "切り方", count_solutions(rows, cols, current))
    print("同じ位置で、数字の和が12になる組と切り方の数:")
    for numbers in product(range(1, 13), repeat=3):
        if sum(numbers) == rows * cols:
            solutions = count_solutions(rows, cols, dict(zip(positions, numbers)))
            if solutions:
                print(" ", numbers, solutions)


main()
