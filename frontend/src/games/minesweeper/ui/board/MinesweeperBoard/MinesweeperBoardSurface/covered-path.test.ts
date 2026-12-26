import { buildCoveredPath } from "@/games/minesweeper/ui/board/MinesweeperBoard/MinesweeperBoardSurface/covered-path";

/** `#` は伏せたマス、`.` は開いたマス。 */
function countLoops(rows: readonly string[]): number {
  const path = buildCoveredPath(
    rows.length,
    rows[0]!.length,
    (row, column) => rows[row]![column] === "#",
  );
  return path.split("z").length - 1;
}

describe("buildCoveredPath", () => {
  test.each([
    ["すべて開いた盤", ["..", ".."], 0],
    ["すべて伏せた盤", ["##", "##"], 1],
    ["隣り合う2マスを伏せた盤", ["....", ".##.", "...."], 1],
    ["角だけで触れる2マスを伏せた盤", ["....", ".#..", "..#.", "...."], 2],
    ["真ん中だけを開いた盤", ["###", "#.#", "###"], 2],
  ] as const)("%sを、まとまりの数だけの縁で囲むこと", (_, rows, expected) => {
    const loops = countLoops(rows);

    expect(loops).toBe(expected);
  });

  test("盤の端に、縁を引かないこと", () => {
    const path = buildCoveredPath(1, 2, (_, column) => column === 0);
    const [xs, ys] = [0, 1].map((axis) =>
      [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) =>
        Number(match[axis + 1]),
      ),
    );

    expect(Math.min(...xs!)).toBe(-1);
    expect([Math.min(...ys!), Math.max(...ys!)]).toEqual([-1, 2]);
  });
});
