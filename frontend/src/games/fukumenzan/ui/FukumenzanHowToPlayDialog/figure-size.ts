import type { CSSProperties } from "react";

import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import { howToPlayProblem } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";

export const GOAL_GROUND_PADDING_PX = 16;

const unitColumnCount = howToPlayProblem.result.length + 1;

const unitStyle = {
  "--fukumenzan-example-narrow-unit": `min(100cqw / ${unitColumnCount}, (var(--how-to-play-goal-board-max, 100cqw) - ${GOAL_GROUND_PADDING_PX}px) / ${unitColumnCount}, 4rem)`,
  "--fukumenzan-example-wide-unit": `min((100cqw - 2px) / ${2 * unitColumnCount + 1}, 4rem)`,
} as CSSProperties;

const unitClassName =
  "[--fukumenzan-example-unit:var(--fukumenzan-example-narrow-unit)] @min-[35.75rem]:[--fukumenzan-example-unit:var(--fukumenzan-example-wide-unit)]";

const cardClassName =
  "[--fukumenzan-example-card-gap:0.25rem] [--fukumenzan-example-card-width:max(2.75rem,var(--fukumenzan-example-unit)_-_0.2rem)] [--fukumenzan-example-card-height:max(2.75rem,(var(--fukumenzan-example-unit)_-_0.2rem)*52/67.2)] sm:[--fukumenzan-example-card-gap:calc(var(--fukumenzan-example-unit)/12)] sm:[--fukumenzan-example-card-width:max(2.75rem,var(--fukumenzan-example-unit)*0.7)] sm:[--fukumenzan-example-card-height:calc(var(--fukumenzan-example-card-width)*15/14)]";

export const exampleFigureClassName = `grid justify-items-center gap-3 ${unitClassName} ${cardClassName}`;

export const exampleFigureStyle = unitStyle;

export const candidateFigureStyle = {
  ...unitStyle,
  "--fukumenzan-example-wide-unit": "4.5rem",
} as CSSProperties;

/**
 * 札の並びを描かない例（できない形）の下に、札の並びと同じ高さを空ける。対を横に並べたとき、2つの式の行をそろえるため。
 * スマホの幅では対を縦に積むので空けず、例を短くする。
 */
export const cardlessExampleClassName =
  "@min-[35.75rem]:pb-[calc(var(--fukumenzan-example-card-height)_+_0.75rem)]";

/** 例の式の置き場所。本番の盤面はマスの大きさを置き場所の大きさから決めるので、マスの大きさから置き場所の大きさを決めて渡す。 */
export function getExampleEquationStyle(
  problem: FukumenzanEquation,
): CSSProperties {
  return {
    width: `calc(var(--fukumenzan-example-unit) * ${problem.result.length + 1})`,
    height: `calc(var(--fukumenzan-example-unit) * ${problem.addends.length + 1} + 1rem)`,
  };
}
