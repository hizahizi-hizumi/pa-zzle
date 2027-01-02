import {
  parseRopeUntangleArrangement,
  type RopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";

export type RopeUntangleFigureMove = readonly [
  fromHole: number,
  toHole: number,
];

export type RopeUntangleHowToPlayHint =
  /** 順に押す穴。 */
  | { gesture: "press"; holes: readonly number[] }
  /** 端を、盤の左側で、真上の穴へ運ぶ手。 */
  | { gesture: "carry"; move: RopeUntangleFigureMove };

export type RopeUntangleHowToPlayExample = {
  figure: RopeUntangleArrangement;
  hint: RopeUntangleHowToPlayHint;
};

/** 左右に渡したロープの上と下に、縦のロープが1本ずつ重なる盤。上の1本をどけると、左右のロープを動かせる。 */
export const coverRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:59-27-04:"),
  hint: { gesture: "press", holes: [2, 4, 1] },
};

/** 離れていたロープを動かすと、左右に渡したロープの上に乗る盤。 */
export const topRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:01-59-27:"),
  hint: { gesture: "press", holes: [1, 4] },
};

/** 1手で、どのロープも重ならなくなる盤。 */
export const solvedRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:89-27-04:"),
  hint: { gesture: "press", holes: [4, 1] },
};

/** 1手目でほどけたロープを、2手目でもう一度動かせる盤。 */
export const untangledRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:36-05-18:"),
  hint: { gesture: "press", holes: [1, 7, 8, 9] },
};

/** いちばん上のロープの、片方の端だけが留めてある盤。 */
export const pinRuleExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:36-05-18:8"),
  hint: { gesture: "press", holes: [8, 1, 7] },
};

export const carryOperationExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:04-27-69:"),
  hint: { gesture: "carry", move: [6, 8] },
};

export const pressOperationExample: RopeUntangleHowToPlayExample = {
  figure: parseRopeUntangleArrangement("10:36-05-18:"),
  hint: { gesture: "press", holes: [8, 2] },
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
