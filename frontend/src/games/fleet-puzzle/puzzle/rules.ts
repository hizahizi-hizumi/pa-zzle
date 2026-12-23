import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  fillFleetPuzzleBlanks,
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
  /** 接している船のマスの組。 */
  touchingPairs: readonly (readonly [number, number])[];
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

function listTouchingPairs(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (readonly [number, number])[] {
  return marks.flatMap(function listPairsFrom(mark, cellIndex) {
    if (mark !== "ship") {
      return [];
    }
    // 直角に曲がった形にも、斜めに接する2マスが必ずある。
    const diagonals = listFleetPuzzleDiagonalCells(board.size, cellIndex)
      .filter((diagonalIndex) => diagonalIndex > cellIndex)
      .filter((diagonalIndex) => marks[diagonalIndex] === "ship");
    const blocked = listFleetPuzzleBlockedShipNeighbors(
      board,
      marks,
      cellIndex,
    );
    return [...diagonals, ...blocked].map(
      (touchedIndex) => [cellIndex, touchedIndex] as const,
    );
  });
}

/**
 * 船の数が数字に届いた行・列の空白は、海を塗っていなくても船ではないので、海として読む。
 * 船だけを置いて解く人にも、船の端が決まったことを読めるようにするため。
 * 数字より多い行・列も含め、船を足したときに、決まっていた端が決まらない形へ戻らないようにする。
 */
export function readFleetPuzzleImpliedWater(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleMarks {
  const impliedCells = new Set(
    listFleetPuzzleLines(board.size)
      .filter((line) => getFleetPuzzleClueState(board, marks, line) !== "short")
      .flatMap((line) => listFleetPuzzleLineCells(board.size, line)),
  );
  return marks.map((mark, cellIndex) =>
    mark === null && impliedCells.has(cellIndex) ? "water" : mark,
  );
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

function getMaximumShipLength({ fleet }: FleetPuzzleBoard): number {
  return Math.max(...fleet);
}

/** 両端が決まり、一覧の船として見つけた船。ほかの船とくっついた船と、長すぎる船は含めない。 */
export function listFleetPuzzleFoundShips(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (readonly number[])[] {
  const maximumLength = getMaximumShipLength(board);
  const touchingCells = new Set(listTouchingPairs(board, marks).flat());
  return listFleetPuzzleShips(board, readFleetPuzzleImpliedWater(board, marks))
    .filter(
      ({ cellIndices, complete }) =>
        complete &&
        cellIndices.length <= maximumLength &&
        !cellIndices.some((cellIndex) => touchingCells.has(cellIndex)),
    )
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
  const foundShips = listFleetPuzzleFoundShips(board, marks);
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
  const maximumLength = getMaximumShipLength(board);
  const foundShips = listFleetPuzzleFoundShips(board, marks);

  return {
    touchingPairs: listTouchingPairs(board, marks),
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

/**
 * `before` では1隻と決まっていず、`after` で決まった船。
 * 一覧より多い船と、船のマスが数字より多い行・列を通る船は、決まりに反しているので含めない。
 */
export function listFleetPuzzleNewlyFoundShips(
  board: FleetPuzzleBoard,
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): (readonly number[])[] {
  const { surplusShips, overfilledLines } = findFleetPuzzleRuleViolations(
    board,
    after,
  );
  const excludedCells = new Set([
    ...surplusShips.flat(),
    ...overfilledLines.flatMap((line) =>
      listFleetPuzzleLineCells(board.size, line),
    ),
  ]);
  const foundBefore = new Set(
    listFleetPuzzleFoundShips(board, before).map(String),
  );
  return listFleetPuzzleFoundShips(board, after).filter(
    (ship) =>
      !foundBefore.has(String(ship)) &&
      !ship.some((cellIndex) => excludedCells.has(cellIndex)),
  );
}

export function isFleetPuzzleSolved(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): boolean {
  const settled = fillFleetPuzzleBlanks(marks);
  const everyClueExact = listFleetPuzzleLines(board.size).every(
    (line) => getFleetPuzzleClueState(board, settled, line) === "exact",
  );
  if (!everyClueExact || listTouchingPairs(board, settled).length > 0) {
    return false;
  }

  // 数字が全部合えば船のマスの数は一覧の合計と同じなので、どの長さも足りていれば余る船は無い。
  return countFleetPuzzleFleet(board, settled).every(
    ({ requiredCount, foundCount }) => foundCount === requiredCount,
  );
}
