import {
  type MatchstickBoard,
  type MatchstickDigitSlot,
  type MatchstickPlace,
  matchstickDigitSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickMoveLimit,
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";

export type MatchstickHowToPlayExample = {
  puzzle: MatchstickPuzzle;
  answerBoard: MatchstickBoard;
};

function createExample(
  startEquation: string,
  answerEquation: string,
  moveLimit: MatchstickMoveLimit,
): MatchstickHowToPlayExample {
  return {
    puzzle: { startBoard: createMatchstickBoard(startEquation), moveLimit },
    answerBoard: createMatchstickBoard(answerEquation),
  };
}

export const changeRuleExample = createExample("5+3=7", "5+2=7", 1);

/** 「＋」と「＝」が入れ替わり、「＝」の場所が変わる例。 */
export const limitRuleExample = createExample("2+1=1", "2=1+1", 2);

export const goalExample = createExample("9-1=5", "6-1=5", 1);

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

function createDigitCell(filledSlots: readonly MatchstickDigitSlot[]) {
  return {
    kind: "digit",
    sticks: filledSlots.reduce(
      (sticks, slot) => sticks | (1 << matchstickDigitSlots.indexOf(slot)),
      0,
    ),
  } as const;
}

/** ふつうと少し違う形でも、同じ数字と認める字。 */
export const acceptedDigitFigures = [
  {
    digit: "6",
    board: [
      createDigitCell([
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
      createDigitCell([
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
      createDigitCell(["top", "upper-left", "upper-right", "lower-right"]),
    ],
  },
  { digit: "1", board: [createDigitCell(["upper-left", "lower-left"])] },
] as const satisfies readonly { digit: string; board: MatchstickBoard }[];
