import type {
  HakoiriMusumeLayout,
  HakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  hakoiriMusumeClassicLayout,
  parseHakoiriMusumeClassicBoard,
} from "@/games/hakoiri-musume/puzzle/classic-board";
import { parseHakoiriMusumeArrangement } from "@/games/hakoiri-musume/puzzle/notation";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";

/** 駒を隣のマスへ1つ動かす手。 */
export type HakoiriMusumeExampleStep = {
  pieceIndex: number;
  direction: HakoiriMusumeDirection;
};

/** 触れる例。`hints` は手がかりで誘う手で、誘う手の無い例では空にする。 */
export type HakoiriMusumeHowToPlayExample = {
  layout: HakoiriMusumeLayout;
  pieces: readonly HakoiriMusumePiece[];
  hints: readonly HakoiriMusumeExampleStep[];
};

/**
 * `step` は、例の下の言葉がどの手の答えかを決める手。`question` は、その手で駒が動くか（`move`）、娘が箱から出て完成するか（`exit`）の
 * どちらを答えるか。
 */
export type HakoiriMusumeStepExample = HakoiriMusumeHowToPlayExample & {
  step: HakoiriMusumeExampleStep;
  question: "move" | "exit";
};

/** `markedPieceIndex` は、動かせる向きと動かせない向きの札を付ける駒。 */
export type HakoiriMusumeMarkedExample = HakoiriMusumeHowToPlayExample & {
  markedPieceIndex: number;
};

export function parseFigureBoard(
  notation: string,
): Pick<HakoiriMusumeHowToPlayExample, "layout" | "pieces"> {
  const board = parseHakoiriMusumeArrangement(notation);
  if (board === null) {
    throw new Error(`Invalid how-to-play board: ${notation}`);
  }
  return board;
}

const slideStep = { pieceIndex: 2, direction: "left" } as const;

export const slideRuleExample: HakoiriMusumeMarkedExample = {
  ...parseFigureBoard("3x3;aab/.cb/..."),
  hints: [slideStep],
  markedPieceIndex: slideStep.pieceIndex,
};

const firstPieceDown = { pieceIndex: 0, direction: "down" } as const;

/** 娘の下の1段だけを空け、端まで空いていなくてよいことを見せる。 */
export const widthRuleExamples = [
  {
    ...parseFigureBoard("2x4;AA/AA/../aa;bottom0-1@2.0"),
    hints: [firstPieceDown],
    step: firstPieceDown,
    question: "move",
  },
  {
    ...parseFigureBoard("2x4;AA/AA/b./aa;bottom0-1@2.0"),
    hints: [],
    step: firstPieceDown,
    question: "move",
  },
] as const satisfies readonly HakoiriMusumeStepExample[];

/** できない方は、娘が出られない話に見えないよう娘を置かず、駒が動ける所も残さない。 */
export const goalRuleExamples = [
  {
    ...parseFigureBoard("2x3;AA/AA/..;bottom0-1@1.0"),
    hints: [firstPieceDown],
    step: firstPieceDown,
    question: "exit",
  },
  {
    ...parseFigureBoard("2x3;ab/ab/cc;bottom0-1@1.0"),
    hints: [],
    step: { pieceIndex: 2, direction: "down" },
    question: "exit",
  },
] as const satisfies readonly HakoiriMusumeStepExample[];

const firstPieceRight = { pieceIndex: 0, direction: "right" } as const;

/** L字のへこみの隣から始め、へこみでないマスとへこみの違いを、同じ駒の札で見せる。 */
export const bendRuleExample: HakoiriMusumeMarkedExample = {
  ...parseFigureBoard("2x3;a./b./bb"),
  hints: [firstPieceRight, firstPieceDown],
  markedPieceIndex: firstPieceDown.pieceIndex,
};

export const wallRuleExample: HakoiriMusumeMarkedExample = {
  ...parseFigureBoard("3x2;#a#/..."),
  hints: [firstPieceDown],
  markedPieceIndex: firstPieceDown.pieceIndex,
};

/** どの駒を先に動かしても娘が出られる盤面にし、出口がふさがった姿を作らない。 */
export const exitRuleExamples = [
  {
    ...parseFigureBoard("3x2;AA./AA.;right0-1@0.1"),
    hints: [firstPieceRight],
    step: firstPieceRight,
    question: "exit",
  },
  {
    ...parseFigureBoard("2x3;Ab/Ab/..;bottom0-0@1.0"),
    hints: [firstPieceDown],
    step: firstPieceDown,
    question: "exit",
  },
] as const satisfies readonly HakoiriMusumeStepExample[];

export const twoTargetsRuleExample: HakoiriMusumeHowToPlayExample = {
  ...parseFigureBoard("2x5;../BB/AA/AA/..;bottom0-1@3.0;top0-1@0.0"),
  hints: [
    { pieceIndex: 1, direction: "down" },
    { pieceIndex: 0, direction: "up" },
  ],
};

export const traceOperationExample: HakoiriMusumeHowToPlayExample = {
  ...parseFigureBoard("3x3;a../a../bb."),
  hints: [firstPieceRight, firstPieceRight],
};

export const turnOperationExample: HakoiriMusumeHowToPlayExample = {
  ...parseFigureBoard("3x3;abc/.bc/..."),
  hints: [firstPieceDown, firstPieceDown, firstPieceRight, firstPieceRight],
};

type HakoiriMusumeGoalHand = {
  pieceIndex: number;
  directions: readonly HakoiriMusumeDirection[];
};

const [goalDaughter, ...goalOtherPieces] = parseHakoiriMusumeClassicBoard(
  ".AA..AA..hi.vssvw..w",
)!;

/**
 * 再生するゴールの盤面。娘を最後に置き、抜けた後の箱から娘だけを除いても、ほかの駒の番号と木目を変えない。
 *
 * ```text
 * 始まり     ゴール
 * . A A .    h i . .
 * . A A .    s . . .
 * . h i .    s . . .
 * v s s v    v A A v
 * w . . w    w A A w
 * ```
 */
export const goalFigure = {
  layout: hakoiriMusumeClassicLayout,
  pieces: [...goalOtherPieces, goalDaughter!],
  hands: [
    { pieceIndex: 5, directions: ["right"] },
    { pieceIndex: 0, directions: ["left", "up", "up"] },
    { pieceIndex: 2, directions: ["up", "left", "up"] },
    { pieceIndex: 3, directions: ["up", "left", "left"] },
    { pieceIndex: 5, directions: ["down", "left", "down", "down"] },
  ],
} as const satisfies {
  layout: HakoiriMusumeLayout;
  pieces: readonly HakoiriMusumePiece[];
  hands: readonly HakoiriMusumeGoalHand[];
};
