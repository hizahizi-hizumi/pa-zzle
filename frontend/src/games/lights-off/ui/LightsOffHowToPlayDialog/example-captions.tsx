import type { ReactNode } from "react";

import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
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

/** 押す前は手がかりのとおりに押したときに、押した後は今までに、いくつの明かりが元に戻るか。 */
export function renderReturnedLights(
  { hintCellIndices }: LightsOffHowToPlayExample,
  { figure, pressedCells }: LightsOffExampleState,
): ReactNode {
  if (pressedCells.length === 0) {
    const finished = hintCellIndices.reduce(pressLightsOffFigure, figure);
    return `重なった${countLightsOffFigureReturnedLights(finished)}マスは元に戻る`;
  }
  const returnedCount = countLightsOffFigureReturnedLights(figure);
  return returnedCount === 0
    ? "まだ重なっていない"
    : `重なった${returnedCount}マスは元に戻った`;
}

export function renderSolvedVerdict({
  figure,
}: LightsOffExampleState): ReactNode {
  return (
    <HowToPlayVerdict
      verdict={
        areAllLightsOff(getLightsOffFigureLights(figure))
          ? "allowed"
          : "disallowed"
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
    <span className="flex gap-4 tabular-nums">
      <span>
        {LIGHTS_OFF_MARKED_CELL_LABEL}{" "}
        {listFlaggedLightsOffCells(figure.presses).length}
      </span>
      <span>{describeLightsOffMinimumPressCount(minimumPressCount)}</span>
    </span>
  );
}
