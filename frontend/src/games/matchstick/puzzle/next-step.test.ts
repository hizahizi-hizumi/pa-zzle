import type { MatchstickPlace } from "@/games/matchstick/puzzle/board";
import {
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";

const puzzle: MatchstickPuzzle = {
  startBoard: createMatchstickBoard("7+1=2"),
  moveLimit: 2,
};
const answerBoard = createMatchstickBoard("7-1=6");
const plusVertical: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
};
const sevenTop: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("top"),
};
const sevenMiddle: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("middle"),
};
const sevenBottom: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("bottom"),
};

const [twoUpperLeft, twoLowerRight, twoBottom] = (
  ["upper-left", "lower-right", "bottom"] as const
).map((slotName) => ({
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf(slotName),
})) as [MatchstickPlace, MatchstickPlace, MatchstickPlace];
const plusMoved = moveMatchstick(
  puzzle,
  puzzle.startBoard,
  plusVertical,
  twoUpperLeft,
);

describe("findNextMatchstickTarget", () => {
  const boards = [
    ["始めの盤面", puzzle.startBoard],
    [
      "2本とも間違えて動かした盤面",
      moveMatchstick(
        puzzle,
        moveMatchstick(puzzle, puzzle.startBoard, plusVertical, sevenMiddle),
        sevenTop,
        sevenBottom,
      ),
    ],
    [
      "動かさなくてよい棒を、答えの場所へ動かして本数を使い切った盤面",
      moveMatchstick(puzzle, plusMoved, sevenTop, twoLowerRight),
    ],
    [
      "動かさなくてよい棒を、同じ字の答えの場所へ動かして本数を使い切った盤面",
      moveMatchstick(puzzle, plusMoved, twoBottom, twoLowerRight),
    ],
  ] as const;

  test.each(boards)("%sから、示す順に動かすと答えになること", (_, start) => {
    let board = start;
    for (let count = 0; count < 10; count += 1) {
      const stick = findNextMatchstickTarget(puzzle, answerBoard, board, null);
      const destination =
        stick && findNextMatchstickTarget(puzzle, answerBoard, board, stick);
      if (!stick || !destination) {
        break;
      }
      board = moveMatchstick(puzzle, board, stick, destination);
    }
    const equation = readMatchstickEquation(board);

    expect(equation).toBe("7-1=6");
  });

  test("合っている棒を持っているときは、元の場所を示すこと", () => {
    const target = findNextMatchstickTarget(
      puzzle,
      answerBoard,
      answerBoard,
      sevenTop,
    );

    expect(target).toEqual(sevenTop);
  });

  test("動かさなくてよい棒を持っているときは、元の場所を示すこと", () => {
    const target = findNextMatchstickTarget(
      puzzle,
      answerBoard,
      puzzle.startBoard,
      sevenTop,
    );

    expect(target).toEqual(sevenTop);
  });
});
