import { isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  LIGHTS_OFF_NON_SQUARE_MINIMUM_CHASE_STARTS,
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import { listLightsOffNonSquareBoards } from "@/games/lights-off/problem/board-shapes";
import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import {
  type CellSet,
  hasCell,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  countChaseStarts,
  getLightsOffReadingBoard,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { lightsOffBoardSizes } from "@/games/lights-off/problem/problem";
import {
  createEmptyLightsOffCellFlags,
  getLightsOffBoardKey,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 押すマスを、もう選んだマスと十字が重なる所から選ぶ割合。候補番号の順に替え、十字の固まり方を1つに寄せない。 */
const overlapRatios = [0, 0.5, 0.9] as const;

/**
 * 答えの押すマスの散らし方。
 * - `"every-edge"`: 盤の4つの辺のどれにも1つ以上置く。
 * - `"two-chase-starts"`: どこにでも置き、どの向きから追っても、当てるマスが2つ以上要る候補だけを残す。
 */
export type LightsOffCandidateGroup = {
  spread: "every-edge" | "two-chase-starts";
  board: LightsOffBoard;
  pressCount: number;
};

export type LightsOffCandidateResult =
  | {
      status: "accepted";
      difficulty: LightsOffDifficulty;
      solution: LightsOffCellFlags;
      readingDepth: number;
      checkedCellCount: number;
    }
  | {
      status: "rejected";
      reason:
        | "invalid"
        | "unsupported"
        | "out-of-range"
        | "not-minimum"
        | "few-chase-starts";
    };

/** 上・下・左・右の辺のマス。角は2つの辺に入る。 */
function listEdges(size: number): number[][] {
  const steps = Array.from({ length: size }, (_, step) => step);
  return [
    steps,
    steps.map((step) => size * (size - 1) + step),
    steps.map((step) => size * step),
    steps.map((step) => size * step + size - 1),
  ];
}

function drawPresses(
  readingBoard: LightsOffReadingBoard,
  { spread, pressCount }: LightsOffCandidateGroup,
  overlapRatio: number,
  random: ProblemRandom,
): number[] {
  const { size, crosses } = readingBoard;
  const presses = new Set<number>();

  function pressOneOf(cellIndices: readonly number[]): void {
    const choices = cellIndices.filter((cellIndex) => !presses.has(cellIndex));
    const overlappingCells = new Set(
      [...presses].flatMap((pressedCell) =>
        crosses[pressedCell]!.flatMap((affectedCell) => crosses[affectedCell]!),
      ),
    );
    const overlappingChoices =
      random() < overlapRatio
        ? choices.filter((cellIndex) => overlappingCells.has(cellIndex))
        : [];
    presses.add(
      pickProblemValue(
        overlappingChoices.length > 0 ? overlappingChoices : choices,
        random,
      ),
    );
  }

  if (spread === "every-edge") {
    for (const edge of shuffleProblemValues(listEdges(size), random)) {
      if (!edge.some((cellIndex) => presses.has(cellIndex))) {
        pressOneOf(edge);
      }
    }
  }
  while (presses.size < pressCount) {
    pressOneOf(
      crosses.flatMap((cross, cellIndex) =>
        cross.length > 0 ? [cellIndex] : [],
      ),
    );
  }
  return [...presses];
}

/** 組と候補番号から1問を作り、そのレベルを調べる。 */
export function generateLightsOffCandidate(
  group: LightsOffCandidateGroup,
  candidateIndex: number,
): LightsOffCandidateResult {
  const { spread, board, pressCount } = group;
  const readingBoard = getLightsOffReadingBoard(board);
  const noLights = createEmptyLightsOffCellFlags(board);

  function toFlags(cells: CellSet): LightsOffCellFlags {
    return noLights.map((_, cellIndex) => hasCell(cells, cellIndex));
  }

  const presses = drawPresses(
    readingBoard,
    group,
    overlapRatios[candidateIndex % overlapRatios.length]!,
    createProblemSeededRandom(
      [
        "lights-off",
        spread,
        getLightsOffBoardKey(board),
        pressCount,
        candidateIndex,
      ].join(":"),
    ),
  );
  if (
    spread === "two-chase-starts" &&
    countChaseStarts(readingBoard, presses) <
      LIGHTS_OFF_NON_SQUARE_MINIMUM_CHASE_STARTS
  ) {
    return { status: "rejected", reason: "few-chase-starts" };
  }
  const initialLights = applyLightsOffPresses(
    board,
    noLights,
    toFlags(toCellSet(presses)),
  );
  const analysis = analyzeLightsOffDifficulty({ board, initialLights });
  const assessment = assessLightsOffDifficulty(analysis);
  if (analysis.status !== "analyzed" || assessment.status !== "classified") {
    return {
      status: "rejected",
      reason:
        assessment.status === "classified" ? "unsupported" : assessment.status,
    };
  }
  const { solution, features } = analysis;
  if (solution.length !== pressCount) {
    return { status: "rejected", reason: "not-minimum" };
  }
  return {
    status: "accepted",
    difficulty: assessment.difficulty,
    solution: toFlags(toCellSet(solution)),
    readingDepth: features.readingDepth,
    checkedCellCount: features.checkedCellCount,
  };
}

/**
 * そのレベルの問題を作る組。
 * 四角い盤では、答えの押すマスが無い辺があると、その辺から1段ずつ追うだけで、形を読まずに最短の手数で消える。
 * 答えが4つの辺のどれにもかかる組から作る。
 */
export function listLightsOffCandidateGroups(
  difficulty: LightsOffDifficulty,
): LightsOffCandidateGroup[] {
  const { size, minimumPressCount } = lightsOffLevelCombinations[difficulty];
  const nonSquareBoards = listLightsOffNonSquareBoards(difficulty);
  const boards =
    nonSquareBoards.length > 0
      ? nonSquareBoards
      : lightsOffBoardSizes
          .filter((value) => isInNumericRange(value, size))
          .map((value) => ({ size: value, holeCellIndices: [] }));
  return boards.flatMap((board) =>
    Array.from(
      { length: minimumPressCount.maximum - minimumPressCount.minimum + 1 },
      (_, index) => ({
        spread: nonSquareBoards.length > 0 ? "two-chase-starts" : "every-edge",
        board,
        pressCount: minimumPressCount.minimum + index,
      }),
    ),
  );
}
