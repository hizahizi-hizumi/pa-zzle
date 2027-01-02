import {
  countMissingMatchsticks,
  listMatchstickOpenPlaces,
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  canLiftMatchstick,
  countRemainingMatchstickMoves,
  listMatchstickDestinations,
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";

const startBoard = createMatchstickBoard("7+1=2");
const puzzle: MatchstickPuzzle = { startBoard, moveLimit: 2 };

const plusVertical: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
};
const twoUpperLeft: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-left"),
};
const twoUpperRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-right"),
};
const twoLowerRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("lower-right"),
};
const sevenTop: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("top"),
};

function move(
  board: MatchstickBoard,
  ...moves: readonly (readonly [MatchstickPlace, MatchstickPlace])[]
): MatchstickBoard {
  return moves.reduce(
    (current, [stick, destination]) =>
      moveMatchstick(puzzle, current, stick, destination),
    board,
  );
}

const firstMoved = move(startBoard, [plusVertical, twoUpperLeft]);
const solved = move(firstMoved, [twoUpperRight, twoLowerRight]);

describe("moveMatchstick", () => {
  test("棒を、空いた場所へ移すこと", () => {
    const equation = readMatchstickEquation(solved);

    expect(equation).toBe("7-1=6");
  });

  const ignoredMoves = [
    ["持ち上げる前の場所に置いた", startBoard, plusVertical, plusVertical],
    ["棒のある場所に置いた", startBoard, plusVertical, sevenTop],
    ["棒の無い場所から持った", startBoard, twoUpperLeft, twoLowerRight],
    [
      "決められた本数の後に別の棒を持った",
      solved,
      sevenTop,
      { ...sevenTop, slot: 1 },
    ],
  ] as const;

  test.each(ignoredMoves)(
    "%sときは、同じ盤面を返すこと",
    (_, board, stick, destination) => {
      const moved = moveMatchstick(puzzle, board, stick, destination);

      expect(moved).toBe(board);
    },
  );
});

describe("countRemainingMatchstickMoves", () => {
  const cases = [
    ["始めの盤面", startBoard, 2],
    ["1本動かした盤面", firstMoved, 1],
    [
      "同じ棒をもう一度動かした盤面",
      move(firstMoved, [twoUpperLeft, twoLowerRight]),
      1,
    ],
    [
      "動かした後の空きを別の棒で埋めた盤面",
      move(firstMoved, [twoUpperRight, plusVertical]),
      1,
    ],
    ["2本動かした盤面", solved, 0],
    [
      "動かした棒を元の場所に戻した盤面",
      move(firstMoved, [twoUpperLeft, plusVertical]),
      2,
    ],
  ] as const;

  test.each(cases)(
    "%sで、始めの形との差から残りを数えること",
    (_, board, expected) => {
      const remaining = countRemainingMatchstickMoves(puzzle, board);

      expect(remaining).toBe(expected);
    },
  );
});

describe("canLiftMatchstick", () => {
  test("決められた本数を動かし終えたら、動かした先の棒だけを持てること", () => {
    const liftable = listMatchstickSticks(solved).filter((stick) =>
      canLiftMatchstick(puzzle, solved, stick),
    );

    expect(liftable).toEqual([twoUpperLeft, twoLowerRight]);
  });
});

describe("listMatchstickDestinations", () => {
  test("空いた場所と、持ち上げる前の場所を返すこと", () => {
    const destinations = listMatchstickDestinations(startBoard, plusVertical);

    expect(destinations).toHaveLength(
      listMatchstickOpenPlaces(startBoard).length + 2,
    );
    expect(destinations).toContainEqual(plusVertical);
  });
});

describe("持って置くことを繰り返した盤面", () => {
  const small: MatchstickPuzzle = {
    startBoard: createMatchstickBoard("1-1"),
    moveLimit: 2,
  };
  const operatorSticks = [0b000, 0b001, 0b011, 0b101];
  const everyBoard = Array.from({ length: 128 * 4 * 128 }, (_, index) => [
    { kind: "digit", sticks: index % 128 },
    {
      kind: "operator",
      sticks: operatorSticks[Math.floor(index / 128) % 4] ?? 0,
    },
    { kind: "digit", sticks: Math.floor(index / 512) },
  ]) satisfies MatchstickBoard[];
  const reached = new Map([[JSON.stringify(small.startBoard), true]]);
  const waiting: MatchstickBoard[] = [small.startBoard];
  for (let board = waiting.pop(); board !== undefined; board = waiting.pop()) {
    for (const stick of listMatchstickSticks(board)) {
      for (const destination of listMatchstickDestinations(board, stick)) {
        const next = moveMatchstick(small, board, stick, destination);
        const key = JSON.stringify(next);
        if (!reached.has(key)) {
          reached.set(key, true);
          waiting.push(next);
        }
      }
    }
  }

  test("棒の数が同じで、始めの形との差が決められた本数までの並びの全部になること", () => {
    const expected = everyBoard.filter((board) => {
      const removed = countMissingMatchsticks(small.startBoard, board);
      const added = countMissingMatchsticks(board, small.startBoard);
      return removed === added && removed <= small.moveLimit;
    });

    expect([...reached.keys()].sort()).toEqual(
      expected.map((board) => JSON.stringify(board)).sort(),
    );
  });
});
