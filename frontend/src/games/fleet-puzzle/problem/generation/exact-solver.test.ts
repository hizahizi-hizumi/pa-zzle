import {
  hasCell,
  listCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import { countFleetPuzzleSolutions } from "@/games/fleet-puzzle/problem/generation/exact-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import researchCases from "@/games/fleet-puzzle/problem/generation/research-difficulty-cases.json";
import {
  type FleetPuzzleBoard,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";

/** 船のマスの置き方を全部試し、プレイ側のクリア判定に通るものを集める。 */
function listSolutionsByBruteForce(board: FleetPuzzleBoard): bigint[] {
  const cellCount = board.size * board.size;
  const shipCellCount = board.fleet.reduce((sum, length) => sum + length, 0);
  const solutions: bigint[] = [];

  function choose(start: number, chosen: readonly number[]): void {
    if (chosen.length < shipCellCount) {
      for (let cellIndex = start; cellIndex < cellCount; cellIndex += 1) {
        choose(cellIndex + 1, [...chosen, cellIndex]);
      }
      return;
    }
    const ships = toCellSet(chosen);
    const matchesGivens = board.givens.every(
      (given, cellIndex) =>
        given === null || (given === "water") !== hasCell(ships, cellIndex),
    );
    const marks = board.givens.map((_, cellIndex) =>
      hasCell(ships, cellIndex) ? "ship" : "water",
    );
    if (matchesGivens && isFleetPuzzleSolved(board, marks)) {
      solutions.push(ships);
    }
  }

  choose(0, []);
  return solutions;
}

function sortCellSets(sets: readonly bigint[]): bigint[] {
  return sets.toSorted((left, right) => (left < right ? -1 : 1));
}

describe("countFleetPuzzleSolutions", () => {
  test.each(researchCases.cases)(
    "調査と同じ数の答えを、同じ数の局面を調べて見つけること（$source）",
    ({ board, solutionCount, nodeCount, ships }) => {
      const result = countFleetPuzzleSolutions(
        createFleetPuzzleReadingBoard(parseFleetPuzzleBoard(board)),
      );
      const [solution] = result.solutions;

      expect(result.solutions).toHaveLength(solutionCount);
      expect(result.nodeCount).toBe(nodeCount);
      expect(result.exceededNodeLimit).toBe(false);
      expect(
        ships === null || solution === undefined ? null : listCells(solution),
      ).toEqual(ships);
    },
  );

  const smallBoards = [
    ["見えているマスが無い", "4x4|211|1111|1111|................"],
    ["数字が偏る", "4x4|211|2011|2020|................"],
    ["船の端が見えている", "4x4|211|2101|1111|L..............."],
    ["船の途中が見えている", "4x4|31|1111|1120|.....M.........."],
    ["1マスの船と海が見えている", "4x4|211|1111|1111|O......~........"],
    ["船が数字に収まらない", "4x4|211|1111|1111|M..............."],
    ["数字は合うが、見えている船の途中が続かない", "3x3|11|101|101|M........"],
  ] as const;

  test.each(smallBoards)(
    "%s 小さい盤面で、置き方を全部試したときと同じ答えを見つけること",
    (_, encodedBoard) => {
      const board = parseFleetPuzzleBoard(encodedBoard);

      const { solutions } = countFleetPuzzleSolutions(
        createFleetPuzzleReadingBoard(board),
        Number.POSITIVE_INFINITY,
      );

      expect(sortCellSets(solutions)).toEqual(
        sortCellSets(listSolutionsByBruteForce(board)),
      );
    },
  );

  test("局面の数が上限を超えたら打ち切ったと返すこと", () => {
    const board = createFleetPuzzleReadingBoard(
      parseFleetPuzzleBoard("5x5|11111|11111|11111|........................."),
    );

    const { nodeCount, exceededNodeLimit } = countFleetPuzzleSolutions(
      board,
      Number.POSITIVE_INFINITY,
      2,
    );

    expect(nodeCount).toBe(3);
    expect(exceededNodeLimit).toBe(true);
  });
});
