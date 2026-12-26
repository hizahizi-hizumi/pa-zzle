import type { CSSProperties } from "react";

import { getPlaySceneAttributes } from "@/components/play-scene";
import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import {
  getFukumenzanColumnCount,
  getFukumenzanRowCount,
} from "@/games/fukumenzan/ui/board/equation-grid";
import { howToPlayProblem } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";

export const GOAL_GROUND_PADDING_PX = 16;

export const EXAMPLE_TILE_HEIGHT_RATIO = 1.15;

const unitColumnCount = getFukumenzanColumnCount(howToPlayProblem);

const wideUnit = `min((100cqw - 2px) / ${2 * unitColumnCount + 1}, 4rem)`;

const unitClassName =
  "[--fukumenzan-example-unit:var(--fukumenzan-example-narrow-unit)] @min-[35.75rem]:[--fukumenzan-example-unit:var(--fukumenzan-example-wide-unit)]";

export const exampleFigureClassName = `grid justify-items-center gap-3 [--fukumenzan-example-card-height:2.875rem] ${unitClassName}`;

// 対を横に並べるときだけ、札の有無で式の行がずれないようにする。
export const cardlessExampleClassName =
  "@min-[35.75rem]:pb-[calc(var(--fukumenzan-example-card-height)_+_0.75rem)]";

const MIN_CARD_WIDTH = "2.75rem";

/** 式と札の並びの端をそろえるため、札が押しにくい幅になるときは式ごと広げる。 */
function getFigureAttributes(
  problem: FukumenzanEquation,
  unit: string,
  cardCount: number,
) {
  const scene = getPlaySceneAttributes(fukumenzanGroundDesign);
  return {
    ...scene,
    style: {
      ...scene.style,
      "--fukumenzan-example-narrow-unit": `min(100cqw / ${unitColumnCount}, (var(--how-to-play-goal-board-max, 100cqw) - ${GOAL_GROUND_PADDING_PX}px) / ${unitColumnCount}, 4rem)`,
      "--fukumenzan-example-wide-unit": unit,
      "--fukumenzan-example-equation-width": `max(var(--fukumenzan-example-unit) * ${getFukumenzanColumnCount(problem)}, ${cardCount} * ${MIN_CARD_WIDTH})`,
    } as CSSProperties,
  };
}

export function getExampleFigureAttributes(
  problem: FukumenzanEquation,
  cardCount: number,
) {
  return getFigureAttributes(problem, wideUnit, cardCount);
}

export function getCandidateFigureAttributes(problem: FukumenzanEquation) {
  return getFigureAttributes(problem, "4.5rem", 0);
}

export function getExampleEquationStyle(
  problem: FukumenzanEquation,
): CSSProperties {
  return {
    width: "var(--fukumenzan-example-equation-width)",
    height: `calc(var(--fukumenzan-example-unit) * ${getFukumenzanRowCount(problem) * EXAMPLE_TILE_HEIGHT_RATIO})`,
  };
}

/** 札の並びとメモの段の幅。 */
export const exampleRowStyle = {
  width: "var(--fukumenzan-example-equation-width)",
} satisfies CSSProperties;
