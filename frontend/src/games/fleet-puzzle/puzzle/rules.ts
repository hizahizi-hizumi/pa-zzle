import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  getFleetPuzzleLineClue,
  listFleetPuzzleDiagonalCells,
  listFleetPuzzleLineCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  listFleetPuzzleBlockedShipNeighbors,
  listFleetPuzzleShips,
} from "@/games/fleet-puzzle/puzzle/ships";

export type FleetPuzzleClueState = "short" | "exact" | "over";

export type FleetPuzzleRuleViolations = {
  touchingCellIndices: readonly number[];
  overfilledLines: readonly FleetPuzzleLine[];
  /** 最長の船より長く続いた船のマスの並び。 */
  overlongRuns: readonly (readonly number[])[];
  /** 一覧の数より多く見つけた長さの、見つけた船すべて。 */
  surplusShips: readonly (readonly number[])[];
};

export type FleetPuzzleFleetCount = {
  length: number;
  requiredCount: number;
  foundCount: number;
};

export function countFleetPuzzleLineShipCells(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): number {
  return listFleetPuzzleLineCells(board.size, line).filter(
    (cellIndex) => marks[cellIndex] === "ship",
  ).length;
}

export function getFleetPuzzleClueState(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): FleetPuzzleClueState {
  const shipCellCount = countFleetPuzzleLineShipCells(board, marks, line);
  const clue = getFleetPuzzleLineClue(board, line);
  if (shipCellCount < clue) {
    return "short";
  }
  return shipCellCount === clue ? "exact" : "over";
}

function listTouchingCells(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): number[] {
  const touching = new Set<number>();
  marks.forEach(function inspectCell(mark, cellIndex) {
    if (mark !== "ship") {
      return;
    }
    // 直角に曲がった形にも、斜めに接する2マスが必ずある。
    const touched = [
      ...listFleetPuzzleDiagonalCells(board.size, cellIndex).filter(
        (diagonalIndex) => marks[diagonalIndex] === "ship",
      ),
      ...listFleetPuzzleBlockedShipNeighbors(board, marks, cellIndex),
    ];
    if (touched.length > 0) {
      touching.add(cellIndex);
      for (const touchedIndex of touched) {
        touching.add(touchedIndex);
      }
    }
  });
  return [...touching].sort((left, right) => left - right);
}

function listLineRuns(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  for (const cellIndex of listFleetPuzzleLineCells(board.size, line)) {
    if (marks[cellIndex] !== "ship") {
      run = [];
      continue;
    }
    if (run.length === 0) {
      runs.push(run);
    }
    run.push(cellIndex);
  }
  return runs;
}

function listFoundShips(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (readonly number[])[] {
  return listFleetPuzzleShips(board, marks)
    .filter(({ complete }) => complete)
    .map(({ cellIndices }) => cellIndices);
}

function countShipsOfLength(
  ships: readonly (readonly number[])[],
  length: number,
): number {
  return ships.filter((ship) => ship.length === length).length;
}

function countRequiredShips({ fleet }: FleetPuzzleBoard, length: number) {
  return fleet.filter((shipLength) => shipLength === length).length;
}

/** 船の一覧を、長い順に長さごとにまとめて返す。 */
export function countFleetPuzzleFleet(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleFleetCount[] {
  const foundShips = listFoundShips(board, marks);
  return [...new Set(board.fleet)].map((length) => ({
    length,
    requiredCount: countRequiredShips(board, length),
    foundCount: countShipsOfLength(foundShips, length),
  }));
}

export function findFleetPuzzleRuleViolations(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleRuleViolations {
  const lines = listFleetPuzzleLines(board.size);
  const maximumLength = Math.max(...board.fleet);
  const foundShips = listFoundShips(board, marks);

  return {
    touchingCellIndices: listTouchingCells(board, marks),
    overfilledLines: lines.filter(
      (line) => getFleetPuzzleClueState(board, marks, line) === "over",
    ),
    overlongRuns: lines
      .flatMap((line) => listLineRuns(board, marks, line))
      .filter((run) => run.length > maximumLength),
    surplusShips: foundShips.filter(
      ({ length }) =>
        countShipsOfLength(foundShips, length) >
        countRequiredShips(board, length),
    ),
  };
}

/** 海を塗らなくても解けたと言えるように、空白は海とみなす。 */
export function isFleetPuzzleSolved(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): boolean {
  const settled = marks.map((mark) => mark ?? "water");
  const everyClueExact = listFleetPuzzleLines(board.size).every(
    (line) => getFleetPuzzleClueState(board, settled, line) === "exact",
  );
  if (!everyClueExact || listTouchingCells(board, settled).length > 0) {
    return false;
  }

  // 数字が全部合えば船のマスの数は一覧の合計と同じなので、どの長さも足りていれば余る船は無い。
  return countFleetPuzzleFleet(board, settled).every(
    ({ requiredCount, foundCount }) => foundCount === requiredCount,
  );
}
