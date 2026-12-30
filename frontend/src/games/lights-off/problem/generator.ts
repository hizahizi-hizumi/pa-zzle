import { isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import {
  type CellSet,
  hasCell,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  getLightsOffReadingBoard,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { listRowChaseClears } from "@/games/lights-off/problem/generation/row-chase";
import { listOrientations } from "@/games/lights-off/problem/generation/symmetry";
import {
  type LightsOffGenerationConditions,
  lightsOffBoardSizes,
} from "@/games/lights-off/problem/problem";
import {
  createEmptyLightsOffCellFlags,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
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

/** 答えの押すマスの散らし方。`"every-edge"` は、盤の4つの辺のどれにも1つ以上置く。 */
export type LightsOffCandidateGroup = LightsOffGenerationConditions & {
  spread: "anywhere" | "every-edge";
};

export type LightsOffCandidateResult =
  | {
      status: "accepted";
      difficulty: LightsOffDifficulty;
      solution: LightsOffCellFlags;
      checkedCellCount: number;
    }
  | {
      status: "rejected";
      reason:
        | "invalid"
        | "unsupported"
        | "out-of-range"
        | "not-minimum"
        | "cleared-by-row-chase";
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
  { size, crosses }: LightsOffReadingBoard,
  { spread, pressCount }: LightsOffCandidateGroup,
  overlapRatio: number,
  random: ProblemRandom,
): number[] {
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
    pressOneOf(crosses.map((_, cellIndex) => cellIndex));
  }
  return [...presses];
}

/** 組と候補番号から1問を作り、そのレベルを調べる。 */
export function generateLightsOffCandidate(
  group: LightsOffCandidateGroup,
  candidateIndex: number,
): LightsOffCandidateResult {
  const { spread, size, pressCount } = group;
  const board = { size };
  const noLights = createEmptyLightsOffCellFlags(board);

  function toFlags(cells: CellSet): LightsOffCellFlags {
    return noLights.map((_, cellIndex) => hasCell(cells, cellIndex));
  }

  const presses = drawPresses(
    getLightsOffReadingBoard(size),
    group,
    overlapRatios[candidateIndex % overlapRatios.length]!,
    createProblemSeededRandom(
      `lights-off:${spread}:${size}:${pressCount}:${candidateIndex}`,
    ),
  );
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
  const clears = listRowChaseClears(
    size,
    toCellSet(listFlaggedLightsOffCells(initialLights)),
  );
  const unclearedSolutions = listOrientations(size, toCellSet(solution)).filter(
    (_, orientation) => !clears[orientation],
  );
  const [firstSolution] = unclearedSolutions;
  if (
    firstSolution === undefined ||
    (spread === "every-edge" && clears.includes(true))
  ) {
    return { status: "rejected", reason: "cleared-by-row-chase" };
  }
  return {
    status: "accepted",
    difficulty: assessment.difficulty,
    solution: toFlags(firstSolution),
    checkedCellCount: features.checkedCellCount,
  };
}

/**
 * そのレベルの問題を作る組。
 * 答えの押すマスが無い辺があると、その辺から1段ずつ追うだけで、形を読まずに最短の手数で消える。レベル2から上は、答えが4つの辺の
 * どれにもかかる組から作る。レベル1は十字を見つけるだけで消えるので、見えている向きで上から追っても消えなければよい。
 */
export function listLightsOffCandidateGroups(
  difficulty: LightsOffDifficulty,
): LightsOffCandidateGroup[] {
  const spread = difficulty === "1" ? "anywhere" : "every-edge";
  const { size, minimumPressCount } = lightsOffLevelCombinations[difficulty];
  return lightsOffBoardSizes
    .filter((value) => isInNumericRange(value, size))
    .flatMap((value) =>
      Array.from(
        { length: minimumPressCount.maximum - minimumPressCount.minimum + 1 },
        (_, index) => ({
          spread,
          size: value,
          pressCount: minimumPressCount.minimum + index,
        }),
      ),
    );
}
