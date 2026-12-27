import {
  type FleetPuzzleBoard,
  type FleetPuzzleGiven,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  getFleetPuzzleLineClue,
  listFleetPuzzleLineCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  type FleetPuzzleClueState,
  findFleetPuzzleRuleViolations,
  getFleetPuzzleClueState,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleShipCell,
  listFleetPuzzleConnectedShipCells,
  readFleetPuzzleShipCells,
} from "@/games/fleet-puzzle/puzzle/ships";

export type FleetPuzzleShipCellView = FleetPuzzleShipCell & {
  /** 決まりに反している船の、反し方。`misplaced` は、くっついているか長すぎる船。`surplus` は、同じ長さが一覧より多い船。 */
  violation: "misplaced" | "surplus" | null;
};

export type FleetPuzzleCellView = {
  given: FleetPuzzleGiven | null;
  mark: FleetPuzzleMark;
  ship: FleetPuzzleShipCellView | null;
};

export type FleetPuzzleLineView = {
  line: FleetPuzzleLine;
  clue: number;
  state: FleetPuzzleClueState;
  /** 数字を押すと海になる空白が残っている。 */
  fillable: boolean;
};

export type FleetPuzzleFleetView = {
  length: number;
  requiredCount: number;
  /** 盤面で1隻の船に見えている船に合わせてへこませる、一覧の船の数。 */
  markedCount: number;
  /** 両端の決まった船が、一覧の数より多い数。 */
  surplusCount: number;
  /** 盤面に、この長さの両端の決まった船が多すぎるか、いちばん長いこの長さより長い船がある。 */
  violated: boolean;
};

export type FleetPuzzleBoardView = {
  size: number;
  cells: readonly FleetPuzzleCellView[];
  lines: readonly FleetPuzzleLineView[];
  fleet: readonly FleetPuzzleFleetView[];
  touchingPairs: readonly (readonly [number, number])[];
  overlongRuns: readonly (readonly number[])[];
};

/** なぞっている途中の船に知らせを反応させないため、置いてある物は `marks` から、知らせは指を離した操作までの `committedMarks` から読む。 */
export function createFleetPuzzleBoardView(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  committedMarks: FleetPuzzleMarks = marks,
): FleetPuzzleBoardView {
  const { size } = board;
  const shipCells = readFleetPuzzleShipCells(board, marks);
  const violations = findFleetPuzzleRuleViolations(board, committedMarks);
  const misplacedCells = new Set(
    [...violations.touchingPairs, ...violations.overlongRuns]
      .flat()
      .flatMap((cellIndex) =>
        listFleetPuzzleConnectedShipCells(size, committedMarks, cellIndex),
      ),
  );
  const surplusCells = new Set(violations.surplusShips.flat());
  const surplusLengths = new Set(
    violations.surplusShips.map(({ length }) => length),
  );
  const longestLength = Math.max(...board.fleet);

  function getViolation(
    cellIndex: number,
  ): FleetPuzzleShipCellView["violation"] {
    if (misplacedCells.has(cellIndex)) {
      return "misplaced";
    }
    return surplusCells.has(cellIndex) ? "surplus" : null;
  }

  return {
    size,
    cells: marks.map(function createCellView(mark, cellIndex) {
      const ship = shipCells[cellIndex] ?? null;
      return {
        given: board.givens[cellIndex] ?? null,
        mark,
        ship: ship && { ...ship, violation: getViolation(cellIndex) },
      };
    }),
    lines: listFleetPuzzleLines(size).map(function createLineView(line) {
      const state = getFleetPuzzleClueState(board, committedMarks, line);
      return {
        line,
        clue: getFleetPuzzleLineClue(board, line),
        state,
        fillable:
          state === "exact" &&
          listFleetPuzzleLineCells(size, line).some(
            (cellIndex) => marks[cellIndex] === null,
          ),
      };
    }),
    fleet: countFleetPuzzleFleet(board, committedMarks).map(
      ({ length, requiredCount, completeCount, shownCount }) => ({
        length,
        requiredCount,
        markedCount: Math.min(shownCount, requiredCount),
        surplusCount: Math.max(completeCount - requiredCount, 0),
        violated:
          surplusLengths.has(length) ||
          (length === longestLength && violations.overlongRuns.length > 0),
      }),
    ),
    touchingPairs: violations.touchingPairs,
    overlongRuns: violations.overlongRuns,
  };
}
