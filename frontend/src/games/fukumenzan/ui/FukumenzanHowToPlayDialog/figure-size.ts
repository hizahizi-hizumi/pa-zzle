import type { CSSProperties } from "react";

import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import { howToPlayProblem } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";

/** ゴールの盤面の下に敷く紙の、内側の余白の両側の合計（px）。 */
export const GOAL_GROUND_PADDING_PX = 16;

/** 例のマスを決める列の数。どの例も、遊び方の式（`howToPlayProblem`）の列の数でマスを決め、同じ大きさにそろえる。 */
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

/**
 * 札の大きさ（`--fukumenzan-example-card-width`・`-height`・`-gap`）。本番の札とマスの比にそろえ、どちらの辺も 44px を下回らない。
 * - スマホの幅（本番の札 67.2×52px・マスの約0.94倍の幅）: 幅はマスから札の間を引いた幅、高さは本番の縦横の比から。
 * - 広い画面（本番の札 67.2×72px・マスの0.7倍の幅）: 幅はマスの0.7倍、高さは幅の15/14倍。
 */
const cardClassName =
  "[--fukumenzan-example-card-gap:0.25rem] [--fukumenzan-example-card-width:max(2.75rem,var(--fukumenzan-example-unit)_-_0.2rem)] [--fukumenzan-example-card-height:max(2.75rem,(var(--fukumenzan-example-unit)_-_0.2rem)*52/67.2)] sm:[--fukumenzan-example-card-gap:calc(var(--fukumenzan-example-unit)/12)] sm:[--fukumenzan-example-card-width:max(2.75rem,var(--fukumenzan-example-unit)*0.7)] sm:[--fukumenzan-example-card-height:calc(var(--fukumenzan-example-card-width)*15/14)]";

/** 例と図の根。式と札の並びを縦に並べ、広い方の中央にそろえる。 */
export const exampleFigureClassName = `grid justify-items-center gap-3 ${unitClassName} ${cardClassName}`;

export const exampleFigureStyle = unitStyle;

/**
 * × の数の図の根。右上の丸の小さな数と、× を付けた札の数字を読めるよう、面が広ければマスを本番の大きさに近い 4.5rem にする。
 * 4.5rem は、0〜9 の札を本番の広い画面と同じく1段に並べても、面の内側に収まる大きさ。
 */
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
