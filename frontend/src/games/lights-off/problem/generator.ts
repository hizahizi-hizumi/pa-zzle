import { isInNumericRange, type NumericRange } from "@/games/difficulty";
import {
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  findLightsOffPressRejection,
  type LightsOffScreeningRejection,
  screenLightsOffCandidate,
} from "@/games/lights-off/problem/generation/level-screening";
import { listLightsOffProcedures } from "@/games/lights-off/problem/generation/procedure";
import {
  createLightsOffReadingBoard,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import {
  type LightsOffGenerationConditions,
  type LightsOffReadingWorkload,
  lightsOffBoardSizes,
} from "@/games/lights-off/problem/problem";
import type { LightsOffBoard } from "@/games/lights-off/puzzle/board";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 押すマスを、もう選んだマスと跡が重なる所から選ぶ割合。候補番号の順に替え、跡の固まり方を1つに寄せない。 */
const overlapRatios = [0, 0.5, 0.9] as const;

/** 穴が置けない並びを引いたときに引き直す回数。置ける穴の数より多い穴を求められても終わるよう、上限を置く。 */
const HOLE_ATTEMPT_LIMIT = 200;

/** 読まずに分かる条件を満たすまで、盤と押すマスを選び直す回数。 */
const PRESS_ATTEMPT_LIMIT = 400;

/** どのマスも、押すと3マス以上が入れ替わる形にする。 */
const SMALLEST_FOOTPRINT_CELL_COUNT = 3;

export type LightsOffCandidateResult =
  | {
      status: "accepted";
      board: LightsOffBoard;
      solution: CellSet;
      workload: LightsOffReadingWorkload;
      lightCount: number;
    }
  | {
      status: "rejected";
      reason: LightsOffScreeningRejection | "no-layout" | "no-presses";
    };

function isConnected({
  pressableCells,
  footprints,
}: LightsOffReadingBoard): boolean {
  let reached = emptyCellSet;
  let frontier = pressableCells & -pressableCells;
  while (frontier !== emptyCellSet) {
    reached |= frontier;
    frontier =
      listCells(frontier).reduce(
        (cells, cellIndex) => cells | footprints[cellIndex]!,
        emptyCellSet,
      ) & ~reached;
  }
  return reached === pressableCells;
}

/** 穴を開けても、押せるマスが1つにつながり、どのマスの跡も小さくなりすぎない盤か。 */
export function isLightsOffLayoutPlayable(
  board: LightsOffReadingBoard,
): boolean {
  return (
    isConnected(board) &&
    listCells(board.pressableCells).every(
      (cellIndex) =>
        countCells(board.footprints[cellIndex]!) >=
        SMALLEST_FOOTPRINT_CELL_COUNT,
    )
  );
}

/** 穴を開けてよいマス。外周には開けない。 */
export function listLightsOffHoleCandidates(size: number): number[] {
  return Array.from(
    { length: size * size },
    (_, cellIndex) => cellIndex,
  ).filter((cellIndex) => {
    const row = Math.floor(cellIndex / size);
    const column = cellIndex % size;
    return row > 0 && row < size - 1 && column > 0 && column < size - 1;
  });
}

/** 上下左右で隣り合うか。 */
export function areLightsOffCellsAdjacent(
  size: number,
  left: number,
  right: number,
): boolean {
  return (
    Math.abs(Math.floor(left / size) - Math.floor(right / size)) +
      Math.abs((left % size) - (right % size)) ===
    1
  );
}

function drawBoard(
  { size, holeCount }: LightsOffGenerationConditions,
  random: ProblemRandom,
): { board: LightsOffBoard; readingBoard: LightsOffReadingBoard } | null {
  for (let attempt = 0; attempt < HOLE_ATTEMPT_LIMIT; attempt += 1) {
    const holeCellIndices: number[] = [];
    for (const cellIndex of shuffleProblemValues(
      listLightsOffHoleCandidates(size),
      random,
    )) {
      if (holeCellIndices.length === holeCount) {
        break;
      }
      if (
        holeCellIndices.every(
          (hole) => !areLightsOffCellsAdjacent(size, hole, cellIndex),
        )
      ) {
        holeCellIndices.push(cellIndex);
      }
    }
    if (holeCellIndices.length < holeCount) {
      continue;
    }
    const board = {
      size,
      holeCellIndices: holeCellIndices.sort((left, right) => left - right),
    };
    const readingBoard = createLightsOffReadingBoard(board);
    if (isLightsOffLayoutPlayable(readingBoard)) {
      return { board, readingBoard };
    }
  }
  return null;
}

function drawPresses(
  { pressableCells, footprints }: LightsOffReadingBoard,
  pressCount: number,
  overlapRatio: number,
  random: ProblemRandom,
): CellSet {
  let presses = toCellSet([
    pickProblemValue(listCells(pressableCells), random),
  ]);
  while (countCells(presses) < pressCount) {
    let overlappingCells = emptyCellSet;
    if (random() < overlapRatio) {
      for (const pressedCell of listCells(presses)) {
        for (const affectedCell of listCells(footprints[pressedCell]!)) {
          overlappingCells |= footprints[affectedCell]!;
        }
      }
    }
    const nearChoices = listCells(overlappingCells & ~presses);
    const cellIndex = pickProblemValue(
      nearChoices.length > 0
        ? nearChoices
        : listCells(pressableCells & ~presses),
      random,
    );
    presses |= 1n << BigInt(cellIndex);
  }
  return presses;
}

/** 盤の大きさ・穴の数・押す数を決めて、候補番号ごとに1問を作り、そのレベルの問題集に採れるかを見る。 */
export function generateLightsOffCandidate(
  difficulty: LightsOffDifficulty,
  conditions: LightsOffGenerationConditions,
  candidateIndex: number,
): LightsOffCandidateResult {
  const { size, holeCount, pressCount } = conditions;
  const random = createProblemSeededRandom(
    `lights-off:${difficulty}:${size}:${holeCount}:${pressCount}:${candidateIndex}`,
  );
  const overlapRatio = overlapRatios[candidateIndex % overlapRatios.length]!;
  let drawn = drawBoard(conditions, random);
  for (let attempt = 0; attempt < PRESS_ATTEMPT_LIMIT; attempt += 1) {
    if (holeCount > 0 && attempt > 0) {
      drawn = drawBoard(conditions, random);
    }
    if (drawn === null) {
      return { status: "rejected", reason: "no-layout" };
    }
    const { board, readingBoard } = drawn;
    const solution = drawPresses(
      readingBoard,
      pressCount,
      overlapRatio,
      random,
    );
    const procedures = listLightsOffProcedures(readingBoard);
    if (
      findLightsOffPressRejection(
        difficulty,
        readingBoard,
        procedures,
        solution,
      ) !== null
    ) {
      continue;
    }
    const screening = screenLightsOffCandidate(
      difficulty,
      readingBoard,
      solution,
      procedures,
    );
    return screening.status === "accepted"
      ? { ...screening, board, solution }
      : screening;
  }
  return { status: "rejected", reason: "no-presses" };
}

function listIntegers({ minimum, maximum }: NumericRange): number[] {
  return Array.from(
    { length: maximum - minimum + 1 },
    (_, index) => minimum + index,
  );
}

/** レベルの範囲にある、盤の大きさ・穴の数・押す数の組。 */
export function listLightsOffGenerationConditions(
  difficulty: LightsOffDifficulty,
): LightsOffGenerationConditions[] {
  const { size, holeCount, minimumPressCount } =
    lightsOffLevelCombinations[difficulty];
  return lightsOffBoardSizes
    .filter((value) => isInNumericRange(value, size))
    .flatMap((value) =>
      listIntegers(holeCount).flatMap((holes) =>
        listIntegers(minimumPressCount).map((presses) => ({
          size: value,
          holeCount: holes,
          pressCount: presses,
        })),
      ),
    );
}
