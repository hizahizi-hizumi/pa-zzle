import { isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import {
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  getLightsOffReadingBoard,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { chaseLightsOffRows } from "@/games/lights-off/problem/generation/row-chase";
import { listOrientations } from "@/games/lights-off/problem/generation/symmetry";
import {
  type LightsOffGenerationConditions,
  lightsOffBoardSizes,
} from "@/games/lights-off/problem/problem";
import {
  createEmptyLightsOffCellFlags,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import {
  applyLightsOffPresses,
  areAllLightsOff,
} from "@/games/lights-off/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";

/** 押すマスを、もう選んだマスと十字が重なる所から選ぶ割合。候補番号の順に替え、十字の固まり方を1つに寄せない。 */
const overlapRatios = [0, 0.5, 0.9] as const;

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

function drawPresses(
  { cellCount, crosses }: LightsOffReadingBoard,
  pressCount: number,
  overlapRatio: number,
  random: ProblemRandom,
): Set<number> {
  const cellIndices = crosses.map((_, cellIndex) => cellIndex);
  const presses = new Set([Math.floor(random() * cellCount)]);
  while (presses.size < pressCount) {
    const overlappingCells =
      random() < overlapRatio
        ? new Set(
            [...presses].flatMap((pressedCell) =>
              crosses[pressedCell]!.flatMap(
                (affectedCell) => crosses[affectedCell]!,
              ),
            ),
          )
        : new Set(cellIndices);
    presses.add(
      pickProblemValue(
        cellIndices.filter(
          (cellIndex) =>
            overlappingCells.has(cellIndex) && !presses.has(cellIndex),
        ),
        random,
      ),
    );
  }
  return presses;
}

/**
 * 答えを、上の段から1回追うだけでは消えない向きへ回すか裏返す。どの向きでも消えるなら `null`。
 * 1回追うだけで消える向きのまま出すと、形を読まなくても最短の手数で消せる。
 */
function turnAwayFromRowChase(
  size: number,
  solution: readonly number[],
): LightsOffCellFlags | null {
  const board = { size };
  const noPresses = createEmptyLightsOffCellFlags(board);
  return (
    listOrientations(size, toCellSet(solution))
      .map((cells) => {
        const pressedCells = new Set(listCells(cells));
        return noPresses.map((_, cellIndex) => pressedCells.has(cellIndex));
      })
      .find((presses) => {
        const initialLights = applyLightsOffPresses(board, noPresses, presses);
        return !areAllLightsOff(
          chaseLightsOffRows(board, initialLights).lights,
        );
      }) ?? null
  );
}

/** 盤の大きさと押す数を決めて、候補番号ごとに1問を作り、そのレベルを調べる。 */
export function generateLightsOffCandidate(
  { size, pressCount }: LightsOffGenerationConditions,
  candidateIndex: number,
): LightsOffCandidateResult {
  const board = { size };
  const presses = drawPresses(
    getLightsOffReadingBoard(size),
    pressCount,
    overlapRatios[candidateIndex % overlapRatios.length]!,
    createProblemSeededRandom(
      `lights-off:${size}:${pressCount}:${candidateIndex}`,
    ),
  );
  const noLights = createEmptyLightsOffCellFlags(board);
  const analysis = analyzeLightsOffDifficulty({
    board,
    initialLights: applyLightsOffPresses(
      board,
      noLights,
      noLights.map((_, cellIndex) => presses.has(cellIndex)),
    ),
  });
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
  const turnedSolution = turnAwayFromRowChase(size, solution);
  if (turnedSolution === null) {
    return { status: "rejected", reason: "cleared-by-row-chase" };
  }
  return {
    status: "accepted",
    difficulty: assessment.difficulty,
    solution: turnedSolution,
    checkedCellCount: features.checkedCellCount,
  };
}

/** そのレベルの範囲にある、盤の大きさと押す数の組。 */
export function listLightsOffGenerationConditions(
  difficulty: LightsOffDifficulty,
): LightsOffGenerationConditions[] {
  const { size, minimumPressCount } = lightsOffLevelCombinations[difficulty];
  return lightsOffBoardSizes
    .filter((value) => isInNumericRange(value, size))
    .flatMap((value) =>
      Array.from(
        { length: minimumPressCount.maximum - minimumPressCount.minimum + 1 },
        (_, index) => ({
          size: value,
          pressCount: minimumPressCount.minimum + index,
        }),
      ),
    );
}
