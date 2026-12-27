import {
  parseShikakuBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";

/** 例が見せる手。マスは行優先の番号で書く。 */
export type ShikakuExampleHint =
  | { type: "trace"; startCell: number; endCell: number }
  /** 折り返すマスまでなぞってから、始めのマスへ戻る。 */
  | { type: "trace-back"; startCell: number; turnCell: number }
  | { type: "press"; cell: number };

export type ShikakuHowToPlayExample = {
  board: ShikakuBoard;
  /** 引いた順。 */
  drawn: readonly ShikakuRectangle[];
  hint: ShikakuExampleHint;
};

export type ShikakuHowToPlayExamplePair = readonly [
  ShikakuHowToPlayExample,
  ShikakuHowToPlayExample,
];

/**
 * どの問題（一辺7マス以上）とも重ならない一辺6マスの盤面。四角は、それまでに引いた四角を除くと置き方が1つに決まる順に並べる。
 * ```text
 * 4..3.3    AABBBC
 * ...9..    AADDDC
 * 4.....    EEDDDC
 * .....3    EEDDDF
 * 6...4.    GGGHHF
 * ......    GGGHHF
 * ```
 */
export const goalBoard = parseShikakuBoard([
  "4..3.3",
  "...9..",
  "4.....",
  ".....3",
  "6...4.",
  "......",
]);

export const goalRectangles: readonly ShikakuRectangle[] = [
  { top: 0, left: 0, height: 2, width: 2 },
  { top: 0, left: 2, height: 1, width: 3 },
  { top: 0, left: 5, height: 3, width: 1 },
  { top: 1, left: 2, height: 3, width: 3 },
  { top: 2, left: 0, height: 2, width: 2 },
  { top: 3, left: 5, height: 3, width: 1 },
  { top: 4, left: 0, height: 2, width: 3 },
  { top: 4, left: 3, height: 2, width: 2 },
];

const goalSolved = drawShikakuRectangles(goalBoard, goalRectangles);

/** 番号は引いた四角の数。盤面は同じ四角を動かさずに描くので、どの姿にも同じ四角を使う。 */
export const goalStates: readonly (readonly ShikakuDrawnRectangle[])[] =
  Array.from({ length: goalSolved.length + 1 }, (_, count) =>
    goalSolved.slice(0, count),
  );

const areaBoard = parseShikakuBoard(["...", ".6.", "..3"]);

export const areaExamples: ShikakuHowToPlayExamplePair = [
  {
    board: areaBoard,
    drawn: [{ top: 0, left: 0, height: 2, width: 3 }],
    hint: { type: "trace", startCell: 0, endCell: 4 },
  },
  {
    board: areaBoard,
    drawn: [{ top: 0, left: 0, height: 2, width: 2 }],
    hint: { type: "trace", startCell: 0, endCell: 5 },
  },
];

const singleClueBoard = parseShikakuBoard([".6.", "..3", "..."]);

export const singleClueExamples: ShikakuHowToPlayExamplePair = [
  {
    board: singleClueBoard,
    drawn: [{ top: 0, left: 0, height: 3, width: 2 }],
    hint: { type: "trace", startCell: 0, endCell: 5 },
  },
  {
    board: singleClueBoard,
    drawn: [{ top: 0, left: 0, height: 2, width: 3 }],
    hint: { type: "trace", startCell: 0, endCell: 7 },
  },
];

const coverBoard = parseShikakuBoard([".3.", "...", ".6."]);
const coverTopRectangle = { top: 0, left: 0, height: 1, width: 3 };

export const coverExamples: ShikakuHowToPlayExamplePair = [
  {
    board: coverBoard,
    drawn: [coverTopRectangle, { top: 1, left: 0, height: 2, width: 3 }],
    hint: { type: "press", cell: 4 },
  },
  {
    board: coverBoard,
    drawn: [coverTopRectangle],
    hint: { type: "trace", startCell: 3, endCell: 8 },
  },
];

const placementBoard = parseShikakuBoard(["2.4", "..."]);

/** `placementExamples` の盤面の、1つだけの答え。 */
export const placementSolution: readonly ShikakuRectangle[] = [
  { top: 0, left: 0, height: 2, width: 1 },
  { top: 0, left: 1, height: 2, width: 2 },
];

export const placementExamples: ShikakuHowToPlayExamplePair = [
  {
    board: placementBoard,
    drawn: placementSolution.slice(0, 1),
    hint: { type: "trace", startCell: 1, endCell: 0 },
  },
  {
    board: placementBoard,
    drawn: [{ top: 0, left: 0, height: 1, width: 2 }],
    hint: { type: "trace", startCell: 3, endCell: 0 },
  },
];

export const drawExample: ShikakuHowToPlayExample = {
  board: areaBoard,
  drawn: [],
  hint: { type: "trace", startCell: 0, endCell: 5 },
};

export const cancelExample: ShikakuHowToPlayExample = {
  board: areaBoard,
  drawn: [{ top: 2, left: 0, height: 1, width: 3 }],
  hint: { type: "trace-back", startCell: 0, turnCell: 5 },
};

/** 4 の四角を引くと、2 の四角と1マスだけ重なる。 */
export const redrawExample: ShikakuHowToPlayExample = {
  board: parseShikakuBoard(["4.2", "...", "..3"]),
  drawn: [{ top: 0, left: 1, height: 1, width: 2 }],
  hint: { type: "trace", startCell: 3, endCell: 1 },
};

export const removeExample: ShikakuHowToPlayExample = {
  board: areaBoard,
  drawn: [{ top: 0, left: 0, height: 2, width: 3 }],
  hint: { type: "press", cell: 1 },
};

export type ShikakuMisplacedCountMove =
  | { type: "draw"; rectangle: ShikakuRectangle; step: string }
  | { type: "press"; cell: number; step: string }
  | { type: "undo" };

export type ShikakuMisplacedCountFlow = {
  moves: readonly ShikakuMisplacedCountMove[];
  caption: string;
};

/**
 * コマを3つ並べられるよう、列を2つにする。
 * ```text
 * 2.    AA
 * ..    BB
 * 4.    BB
 * ```
 */
export const misplacedCountBoard = parseShikakuBoard(["2.", "..", "4."]);

/** どの流れも、答えの場所に四角が1つある姿から始めて、同じ姿で終える。 */
export const misplacedCountOpening: ShikakuRectangle = {
  top: 0,
  left: 0,
  height: 1,
  width: 2,
};

/** 流れの後に、盤面を完成させる四角。 */
export const misplacedCountRest: ShikakuRectangle = {
  top: 1,
  left: 0,
  height: 2,
  width: 2,
};

export const misplacedCountFlows: readonly ShikakuMisplacedCountFlow[] = [
  {
    moves: [
      {
        type: "draw",
        rectangle: { top: 0, left: 0, height: 2, width: 1 },
        step: "縦に/引く",
      },
      { type: "undo" },
    ],
    caption: "違う形の/青い四角を/引いて/「待った」で戻す",
  },
  {
    moves: [
      { type: "press", cell: 1, step: "押す" },
      { type: "draw", rectangle: misplacedCountOpening, step: "また/引く" },
    ],
    caption: "消してから/同じ四角を/引く",
  },
  {
    moves: [
      {
        type: "draw",
        rectangle: { top: 1, left: 0, height: 1, width: 2 },
        step: "引く",
      },
      { type: "press", cell: 3, step: "押す" },
    ],
    caption: "赤い四角を/引いて/消す",
  },
];
