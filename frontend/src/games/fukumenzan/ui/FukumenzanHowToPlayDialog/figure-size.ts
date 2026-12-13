import type { CSSProperties } from "react";

import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import { howToPlayProblem } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";


export const GOAL_GROUND_PADDING_PX = 16;


const unitColumnCount = howToPlayProblem.result.length + 1;

/**
 * 遊び方の例と図の、式のマス1つの一辺（`--fukumenzan-example-unit`）。例を並べる面の内側の幅（`@container`）から決め、4rem までにする。
 * - 面の内側が 572px までは、式の幅を面の内側の幅までにし、ゴールの盤面のマス（遊び方の層が渡す盤面の幅の上限
 *   `--how-to-play-goal-board-max` から決まる）を超えないようにする。
 * - 面の内側が 572px からは、できる形とできない形の対を、間を含めて横に並べられる大きさにする（2つの式とその間のマス1つ分）。
 *   572px は、対を横に並べてもマスが本番のスマホの幅のマス（約52px）を下回らない幅。
 */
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





export const cardlessExampleClassName =
  "@min-[35.75rem]:pb-[calc(var(--fukumenzan-example-card-height)_+_0.75rem)]";


export function getExampleEquationStyle(
  problem: FukumenzanEquation,
): CSSProperties {
  return {
    width: `calc(var(--fukumenzan-example-unit) * ${problem.result.length + 1})`,
    height: `calc(var(--fukumenzan-example-unit) * ${problem.addends.length + 1} + 1rem)`,
  };
}
