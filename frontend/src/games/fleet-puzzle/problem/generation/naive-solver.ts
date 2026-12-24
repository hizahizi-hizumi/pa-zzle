import {
  applyBasicReading,
  applyShapeReading,
  createInitialReading,
  type FleetPuzzleReading,
  isContradictory,
  isSameReading,
  listUndecidedCells,
} from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  countCells,
  noCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  applyContinuationReading,
  applyPlacementReading,
  createInitialSlotCandidates,
  getRunSurroundings,
  listShipRuns,
  narrowRemainingFleet,
} from "@/games/fleet-puzzle/problem/generation/fleet-reading";
import { applyLineFillingReading } from "@/games/fleet-puzzle/problem/generation/line-reading";
import {
  countCellsByLine,
  type FleetPuzzleReadingBoard,
  getDiagonalNeighbors,
} from "@/games/fleet-puzzle/problem/generation/reading-board";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 素朴な解き方の遊び方。
 * - `seesViolations`: 盤面の知らせ（くっつき・多すぎる数字・長すぎる船・多すぎる船）が出たらすぐ戻す。
 * - `readsFleet`: 船の一覧の読み（続き方・置き場所・1行の埋め方）もできる。
 */
export type FleetPuzzleNaivePlayStyle = {
  seesViolations: boolean;
  readsFleet: boolean;
};

export type FleetPuzzleNaivePlayResult = {
  guessCount: number;
  undoCount: number;
  solved: boolean;
};

function countRunLengths(
  { geometry }: FleetPuzzleReadingBoard,
  { ships }: FleetPuzzleReading,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const run of listShipRuns(geometry, ships)) {
    const length = countCells(run);
    counts.set(length, (counts.get(length) ?? 0) + 1);
  }
  return counts;
}

/** 盤面の知らせが出ているか。 */
function showsViolation(
  board: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
): boolean {
  const { geometry, lineClues, shipCounts, longestShipLength } = board;
  if (
    (getDiagonalNeighbors(geometry, ships) & ships) !== noCells ||
    countCellsByLine(geometry, ships).some(
      (count, lineIndex) => count > (lineClues[lineIndex] ?? 0),
    )
  ) {
    return true;
  }
  const foundCounts = new Map<number, number>();
  for (const run of listShipRuns(geometry, ships)) {
    const length = countCells(run);
    if (length > longestShipLength) {
      return true;
    }
    if ((getRunSurroundings(geometry, run) & ~water) === noCells) {
      foundCounts.set(length, (foundCounts.get(length) ?? 0) + 1);
    }
  }
  return [...foundCounts].some(
    ([length, count]) => count > (shipCounts.get(length) ?? 0),
  );
}

/**
 * 先読みをせず、読みで進めなくなったら未定のマスに当てずっぽうで船を置く。行き詰まったら最後に置いた船まで戻し、
 * そのマスを海にする。`undoLimit` 回戻しても解けなければやめる。
 */
export function playFleetPuzzleByGuessing(
  board: FleetPuzzleReadingBoard,
  { seesViolations, readsFleet }: FleetPuzzleNaivePlayStyle,
  random: ProblemRandom,
  undoLimit: number,
): FleetPuzzleNaivePlayResult {
  const initial = createInitialReading(board, true);
  const candidates = createInitialSlotCandidates(board, initial, true);

  function applyFleetReadings(
    reading: FleetPuzzleReading,
  ): FleetPuzzleReading | null {
    const remaining = narrowRemainingFleet(board, reading, candidates);
    if (remaining === null) {
      return null;
    }
    const continued = applyContinuationReading(board, reading, remaining);
    const placed =
      continued && applyPlacementReading(board, continued, remaining);
    if (placed === null) {
      return null;
    }
    if (!isSameReading(placed.reading, reading)) {
      return placed.reading;
    }
    return applyLineFillingReading(board, reading, {
      ...remaining,
      candidates: placed.candidates,
    });
  }

  /** 読みで進めなくなるまで進めた盤面。行き詰まれば `null`。 */
  function settle(start: FleetPuzzleReading): FleetPuzzleReading | null {
    let reading = start;
    while (true) {
      if (seesViolations && showsViolation(board, reading)) {
        return null;
      }
      const basic = applyBasicReading(board, reading);
      let next = basic && applyShapeReading(board, basic);
      if (next === null || isContradictory(board, next)) {
        return null;
      }
      if (readsFleet && isSameReading(next, reading)) {
        next = applyFleetReadings(reading);
        if (next === null) {
          return null;
        }
      }
      if (isSameReading(next, reading)) {
        return reading;
      }
      reading = next;
    }
  }

  function matchesFleet(reading: FleetPuzzleReading): boolean {
    const runLengths = countRunLengths(board, reading);
    return (
      runLengths.size === board.shipCounts.size &&
      [...board.shipCounts].every(
        ([length, count]) => runLengths.get(length) === count,
      )
    );
  }

  const guesses: { before: FleetPuzzleReading; cellIndex: number }[] = [];
  let guessCount = 0;
  let undoCount = 0;
  let current: FleetPuzzleReading | null = initial;
  while (true) {
    const reading: FleetPuzzleReading | null = current && settle(current);
    const undecided: number[] = reading
      ? listUndecidedCells(board, reading)
      : [];
    const finished =
      reading !== null &&
      (undecided.length === 0 ||
        countCells(reading.ships) === board.shipCellCount);
    if (finished && matchesFleet(reading)) {
      return { guessCount, undoCount, solved: true };
    }
    if (reading === null || finished) {
      const guess = guesses.pop();
      if (guess === undefined || undoCount >= undoLimit) {
        return { guessCount, undoCount, solved: false };
      }
      undoCount += 1;
      current = {
        ships: guess.before.ships,
        water: guess.before.water | toCellSet([guess.cellIndex]),
      };
      continue;
    }
    const cellIndex = pickProblemValue(undecided, random);
    guesses.push({ before: reading, cellIndex });
    guessCount += 1;
    current = {
      ships: reading.ships | toCellSet([cellIndex]),
      water: reading.water,
    };
  }
}
