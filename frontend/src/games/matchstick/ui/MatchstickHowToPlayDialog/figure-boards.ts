import type {
  MatchstickBoard,
  MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  listMatchstickCharacterCells,
} from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";
import {
  type MatchstickGuideExample,
  matchstickGuideExamples,
  matchstickIncompleteEquations,
  matchstickMisplacedEquations,
} from "@/games/matchstick/tutorial/guide-examples";

export type MatchstickHowToPlayExample = {
  puzzle: MatchstickPuzzle;
  /** 触る前の盤面。 */
  firstBoard: MatchstickBoard;
  /** 手がかりが導く盤面。完成しない形を見せるだけの例では `null`。 */
  answerBoard: MatchstickBoard | null;
};

type GuidedExample = MatchstickHowToPlayExample & {
  answerBoard: MatchstickBoard;
};

function createExample({
  startEquation,
  answerEquation,
  moveLimit,
}: MatchstickGuideExample): GuidedExample {
  const startBoard = createMatchstickBoard(startEquation);
  return {
    puzzle: { startBoard, moveLimit },
    firstBoard: startBoard,
    answerBoard: createMatchstickBoard(answerEquation),
  };
}

export const goalExample = createExample(matchstickGuideExamples.goal);
export const limitExample = createExample(matchstickGuideExamples.limit);
export const plusExample = createExample(matchstickGuideExamples.plus);
export const equalsExample = createExample(matchstickGuideExamples.equals);
export const moveExample = createExample(matchstickGuideExamples.change);

/** 本数を使い切って外した姿から、動かした棒を置き直す。 */
export const replaceExample: GuidedExample = {
  ...createExample(matchstickGuideExamples.replace),
  firstBoard: createMatchstickBoard(matchstickMisplacedEquations.replace),
};

/** 本数を使い切って外した姿から、動かした棒をもとの場所に戻して、ほかの棒を動かす。 */
export const putBackExample: GuidedExample = {
  ...createExample(matchstickGuideExamples.putBack),
  firstBoard: createMatchstickBoard(matchstickMisplacedEquations.putBack),
};

function createIncompleteExample(
  startBoard: MatchstickBoard,
): MatchstickHowToPlayExample {
  return {
    puzzle: { startBoard, moveLimit: 1 },
    firstBoard: startBoard,
    answerBoard: null,
  };
}

/** 計算が合って見えても、完成しない形。 */
export const incompleteExamples = [
  {
    reason: "「＝」が2つ",
    example: createIncompleteExample(
      createMatchstickBoard(matchstickIncompleteEquations.twoEquals),
    ),
  },
  {
    reason: "0から始まる2けたの数",
    example: createIncompleteExample(
      createMatchstickBoard(matchstickIncompleteEquations.leadingZero),
    ),
  },
] as const;

export type MatchstickFigureState = {
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

/** 答えへ、棒を持つ・置くを1つずつ進めた図を、始めの図から並べる。 */
export function listSolvingFigures({
  puzzle,
  firstBoard,
  answerBoard,
}: GuidedExample): MatchstickFigureState[] {
  const figures: MatchstickFigureState[] = [
    { board: firstBoard, liftedStick: null },
  ];
  for (const { board, liftedStick } of figures) {
    const target = findNextMatchstickTarget(
      puzzle,
      answerBoard,
      board,
      liftedStick,
    );
    if (target !== null) {
      figures.push(
        liftedStick === null
          ? { board, liftedStick: target }
          : {
              board: moveMatchstick(puzzle, board, liftedStick, target),
              liftedStick: null,
            },
      );
    }
  }
  return figures;
}

/** ふつうの形の、0から9までの数字。 */
export const plainDigitBoards = [..."0123456789"].map(createMatchstickBoard);

/** もう1つの形でも読む数字の、ふつうではない方の形。 */
export const variantDigitFigures = [..."0123456789"]
  .map((digit) => ({
    digit,
    board: listMatchstickCharacterCells(digit).slice(1),
  }))
  .filter(({ board }) => board.length > 0);
