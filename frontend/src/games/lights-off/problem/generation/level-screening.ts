import { isInNumericRange } from "@/games/difficulty";
import {
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
  lightsOffPooledTotalCosts,
} from "@/games/lights-off/difficulty";
import {
  measureLightsOffShape,
  measureLightsOffStraightSolveChance,
  summarizeLightsOffReading,
} from "@/games/lights-off/problem/difficulty-analysis";
import {
  type CellSet,
  countCells,
} from "@/games/lights-off/problem/generation/cell-set";
import { createLightsOffReader } from "@/games/lights-off/problem/generation/human-solver";
import {
  countDirectionsClearedByMemorizedProcedure,
  countDirectionsClearedInFirstPass,
  type LightsOffProcedure,
  listLightsOffProcedures,
} from "@/games/lights-off/problem/generation/procedure";
import {
  getLightsMadeByPresses,
  type LightsOffReadingBoard,
  listEquivalentSolutions,
} from "@/games/lights-off/problem/generation/reading-board";
import type { LightsOffReadingWorkload } from "@/games/lights-off/problem/problem";

/** 読まずに分かる、レベルに当たらない理由。 */
type LightsOffPressRejection =
  | "not-minimum"
  | "ambiguous-minimum"
  | "cleared-in-first-pass"
  | "cleared-by-memorized-procedure";

export type LightsOffScreeningRejection =
  | LightsOffPressRejection
  | "footprints"
  | "hidden-presses"
  | "entry"
  | "too-deep"
  | "too-shallow"
  | "heavy-step"
  | "total-cost"
  | "straight-solvable";

export type LightsOffScreening =
  | {
      status: "accepted";
      workload: LightsOffReadingWorkload;
      lightCount: number;
    }
  | { status: "rejected"; reason: LightsOffScreeningRejection };

/** 大半の候補を、明かりを読む前に、押し方だけから除く。当てはまらなければ `null`。 */
export function findLightsOffPressRejection(
  difficulty: LightsOffDifficulty,
  board: LightsOffReadingBoard,
  procedures: readonly LightsOffProcedure[],
  solution: CellSet,
): LightsOffPressRejection | null {
  const { firstPassDirectionCount, memorizedProcedureDirectionCount } =
    lightsOffLevelCombinations[difficulty];
  const solutions = listEquivalentSolutions(board, solution);
  const pressCount = countCells(solution);
  const pressCounts = solutions.map(countCells);
  if (Math.min(...pressCounts) < pressCount) {
    return "not-minimum";
  }
  if (pressCounts.filter((count) => count === pressCount).length > 1) {
    return "ambiguous-minimum";
  }
  if (
    !isInNumericRange(
      countDirectionsClearedInFirstPass(procedures, solutions),
      firstPassDirectionCount,
    )
  ) {
    return "cleared-in-first-pass";
  }
  return isInNumericRange(
    countDirectionsClearedByMemorizedProcedure(procedures, solutions),
    memorizedProcedureDirectionCount,
  )
    ? null
    : "cleared-by-memorized-procedure";
}

/**
 * 盤の大きさ・穴の数・押す数がレベルの範囲にある候補を、問題集に採れるかを、軽い条件から順に見て決める。
 * 採るのは、分析して分類するとそのレベルになり、`totalCost` が採る範囲に入る問題だけになる。
 */
export function screenLightsOffCandidate(
  difficulty: LightsOffDifficulty,
  board: LightsOffReadingBoard,
  solution: CellSet,
  procedures = listLightsOffProcedures(board),
): LightsOffScreening {
  const combination = lightsOffLevelCombinations[difficulty];

  function reject(reason: LightsOffScreeningRejection): LightsOffScreening {
    return { status: "rejected", reason };
  }

  const pressRejection = findLightsOffPressRejection(
    difficulty,
    board,
    procedures,
    solution,
  );
  if (pressRejection !== null) {
    return reject(pressRejection);
  }
  const lights = getLightsMadeByPresses(board, solution);
  const shape = measureLightsOffShape(board, lights, solution);
  if (
    !isInNumericRange(
      shape.clearFootprintCount,
      combination.clearFootprintCount,
    ) ||
    !isInNumericRange(
      shape.overlappedFootprintCount,
      combination.overlappedFootprintCount,
    )
  ) {
    return reject("footprints");
  }
  const reader = createLightsOffReader(board);
  const pressCount = shape.minimumPressCount;
  const hiddenPressCount = pressCount - reader.countLightGroups(lights);
  if (!isInNumericRange(hiddenPressCount, combination.hiddenPressCount)) {
    return reject("hidden-presses");
  }
  const [entryStep] = reader.trace(lights, pressCount, 1).steps;
  if (
    !isInNumericRange(
      entryStep?.pressedCells.length ?? 0,
      combination.entryCount,
    )
  ) {
    return reject("entry");
  }
  const trace = reader.trace(
    lights,
    pressCount,
    combination.readingDepth.maximum,
  );
  if (!trace.solved) {
    return reject("too-deep");
  }
  const reading = summarizeLightsOffReading(trace, hiddenPressCount);
  if (
    !isInNumericRange(reading.readingDepth, combination.readingDepth) ||
    !isInNumericRange(reading.deepStepCount, combination.deepStepCount)
  ) {
    return reject("too-shallow");
  }
  if (
    !isInNumericRange(reading.heaviestStepCost, combination.heaviestStepCost)
  ) {
    return reject("heavy-step");
  }
  if (
    !isInNumericRange(reading.totalCost, lightsOffPooledTotalCosts[difficulty])
  ) {
    return reject("total-cost");
  }
  if (
    !isInNumericRange(
      measureLightsOffStraightSolveChance(board, lights, pressCount),
      combination.straightSolveChance,
    )
  ) {
    return reject("straight-solvable");
  }
  const { stepCount, heaviestStepCost, totalCost } = reading;
  return {
    status: "accepted",
    workload: { stepCount, heaviestStepCost, totalCost },
    lightCount: shape.lightCount,
  };
}
