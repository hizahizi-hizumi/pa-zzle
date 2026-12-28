import type { ReactNode } from "react";

import { HowToPlayCaptionFacts } from "@/components/HowToPlayCaptionFacts";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
  countLightsOffFigureChanges,
  countLightsOffFigureReturnedLights,
  getLightsOffFigureLights,
  type LightsOffCountedExample,
  type LightsOffHowToPlayExample,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import type { LightsOffExampleState } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import {
  describeLightsOffMinimumPressCount,
  LIGHTS_OFF_MARKED_CELL_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

/** 押す前は手がかりのマスを、押した後は最後に押したマスを押したときに、いくつのマスが変わるか。 */
export function renderChangedCells(
  { hintCellIndices: [hintCellIndex] }: LightsOffHowToPlayExample,
  { figure, pressedCells }: LightsOffExampleState,
): ReactNode {
  const lastPressedCell = pressedCells.at(-1);
  const changedCount = listLightsOffAffectedCells(
    figure.board,
    lastPressedCell ?? hintCellIndex,
  ).length;
  return `${changedCount}マスが${lastPressedCell === undefined ? "変わる" : "変わった"}`;
}

/** 押す前は手がかりのとおりに押したときに、押した後は今までに、2回以上変わって元に戻るマスの数。 */
export function renderReturnedLights(
  { hintCellIndices }: LightsOffHowToPlayExample,
  { figure, pressedCells }: LightsOffExampleState,
): ReactNode {
  if (pressedCells.length === 0) {
    const finished = hintCellIndices.reduce(pressLightsOffFigure, figure);
    return `${countLightsOffFigureReturnedLights(finished)}マスが元に戻る`;
  }
  const returnedCount = countLightsOffFigureReturnedLights(figure);
  return returnedCount === 0
    ? "元に戻ったマスはない"
    : `${returnedCount}マスが元に戻った`;
}

export function renderCornerChanges(
  cornerCellIndex: number,
  { figure }: LightsOffExampleState,
): ReactNode {
  return `左上の角は${countLightsOffFigureChanges(figure, cornerCellIndex)}回変わった`;
}

export function renderSolvedVerdict({
  figure,
}: LightsOffExampleState): ReactNode {
  return (
    <HowToPlayVerdict
      verdict={
        areAllLightsOff(getLightsOffFigureLights(figure))
          ? "allowed"
          : "incomplete"
      }
      labels={solvedLabels}
    />
  );
}

/** プレイ画面の見出しと同じ言葉と順で、印のマスの数と最少の数を出す。 */
export function renderHeaderCounts(
  { minimumPressCount }: LightsOffCountedExample,
  { figure }: LightsOffExampleState,
): ReactNode {
  return (
    <HowToPlayCaptionFacts
      facts={[
        `${LIGHTS_OFF_MARKED_CELL_LABEL} ${listFlaggedLightsOffCells(figure.presses).length}`,
        describeLightsOffMinimumPressCount(minimumPressCount),
      ]}
    />
  );
}
