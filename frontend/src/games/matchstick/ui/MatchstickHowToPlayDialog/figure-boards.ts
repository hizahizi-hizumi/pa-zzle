import {
  createMatchstickDigitCell,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";
import {
  type MatchstickGuideExample,
  matchstickGuideExamples,
} from "@/games/matchstick/tutorial/guide-examples";

export type MatchstickHowToPlayExample = {
  puzzle: MatchstickPuzzle;
  answerBoard: MatchstickBoard;
};

function createExample({
  startEquation,
  answerEquation,
  moveLimit,
}: MatchstickGuideExample): MatchstickHowToPlayExample {
  return {
    puzzle: { startBoard: createMatchstickBoard(startEquation), moveLimit },
    answerBoard: createMatchstickBoard(answerEquation),
  };
}

export const changeRuleExample = createExample(matchstickGuideExamples.change);

export const limitRuleExample = createExample(matchstickGuideExamples.limit);

export const goalExample = createExample(matchstickGuideExamples.goal);

export type MatchstickFigureState = {
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

/** 答えへ、棒を持つ・置くを1つずつ進めた図を、始めの図から並べる。 */
export function listSolvingFigures({
  puzzle,
  answerBoard,
}: MatchstickHowToPlayExample): MatchstickFigureState[] {
  const figures: MatchstickFigureState[] = [
    { board: puzzle.startBoard, liftedStick: null },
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

/** ふつうと少し違う形でも、同じ数字と認める字。 */
export const acceptedDigitFigures = [
  {
    digit: "6",
    board: [
      createMatchstickDigitCell([
        "upper-left",
        "middle",
        "lower-left",
        "lower-right",
        "bottom",
      ]),
    ],
  },
  {
    digit: "9",
    board: [
      createMatchstickDigitCell([
        "top",
        "upper-left",
        "upper-right",
        "middle",
        "lower-right",
      ]),
    ],
  },
  {
    digit: "7",
    board: [
      createMatchstickDigitCell([
        "top",
        "upper-left",
        "upper-right",
        "lower-right",
      ]),
    ],
  },
  {
    digit: "1",
    board: [createMatchstickDigitCell(["upper-left", "lower-left"])],
  },
] as const satisfies readonly { digit: string; board: MatchstickBoard }[];
