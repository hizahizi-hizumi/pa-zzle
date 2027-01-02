import {
  parseRopeUntangleArrangement,
  type RopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";

export type RopeUntangleFigureMove = readonly [
  fromHole: number,
  toHole: number,
];

export type RopeUntangleHowToPlayExample = {
  figure: RopeUntangleArrangement;
  /** 手がかりで順に指す穴。 */
  hintHoles: readonly number[];
};

/** 上のロープをどけると、下のロープを動かせるようになる例。 */
export const coverRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("8:03-25:"),
  hintHoles: [0, 2, 4, 0, 6],
};

/** 1手でほどけて、どのロープも重ならなくなる例。 */
export const solvedRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("8:03-25:"),
  hintHoles: [2, 4],
};

/** 片方の端が留めてあるロープの例。 */
export const pinRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("8:03-25:2"),
  hintHoles: [2, 5, 1],
};

/** 端を空いた穴へ動かす操作の例。 */
export const moveOperationExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("8:14-36:"),
  hintHoles: [3, 5],
};

export const goalFigure = parseRopeUntangleArrangement("10:04-26-58-79:");

export const goalMoves: readonly RopeUntangleFigureMove[] = [
  [7, 1],
  [5, 7],
  [6, 3],
  [1, 5],
];

export function moveRopeUntangleFigure(
  figure: RopeUntangleArrangement,
  [fromHole, toHole]: RopeUntangleFigureMove,
): RopeUntangleArrangement {
  const ropes = moveRopeEnd(figure.board, figure.ropes, fromHole, toHole);
  return ropes === null ? figure : { ...figure, ropes };
}
