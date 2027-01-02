import {
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
} from "@/games/tsume-reversi/puzzle/board";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";
import {
  canTsumeReversiSideMove,
  findTsumeReversiMove,
  isTsumeReversiAllBlack,
} from "@/games/tsume-reversi/puzzle/rules";
import {
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
} from "@/games/tsume-reversi/session/session";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  startTsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";
import {
  blackPassRuleExample,
  canPlaceTsumeReversiExampleStone,
  choiceExample,
  completionRuleExample,
  cornerExample,
  flipRuleExample,
  goalStart,
  keepsTsumeReversiCornersFromWhite,
  makesTsumeReversiWhitePass,
  placementOperationExample,
  replyRuleExample,
  stuckFigureBoard,
  type TsumeReversiHowToPlayExample,
  whitePassRuleExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import {
  findMostReadBoardCount,
  READ_BOARD_LIMIT,
} from "@/games/tsume-reversi/white-reply-cost.test-support";

/** 指したとおりに置いていった、手ごとの番と休み。 */
function followHints({
  initialBoard,
  hintCellIndices,
}: TsumeReversiHowToPlayExample) {
  const turns: string[] = [];
  let figure = startTsumeReversiUntimedPlay(initialBoard);
  for (const cellIndex of hintCellIndices) {
    figure = placeTsumeReversiUntimedStone(figure, cellIndex);
    turns.push("黒");
    if (getTsumeReversiPassedSide(figure.session) === "white") {
      turns.push("白は休み");
    }
    while (getTsumeReversiSessionPhase(figure.session) === "white") {
      figure = playTsumeReversiUntimedWhiteMove(figure);
      turns.push("白");
      if (getTsumeReversiPassedSide(figure.session) === "black") {
        turns.push("黒は休み");
      }
    }
  }
  return { turns, phase: getTsumeReversiSessionPhase(figure.session) };
}

const followedCases = [
  ["はさみ方", flipRuleExample, ["黒"], "cleared"],
  ["完成", completionRuleExample, ["黒"], "cleared"],
  ["白の番", replyRuleExample, ["黒", "白", "黒"], "cleared"],
  ["白の休み", whitePassRuleExample, ["黒", "白は休み", "黒"], "cleared"],
  [
    "黒の休み",
    blackPassRuleExample,
    ["黒", "白", "黒は休み", "白", "黒", "白は休み", "黒", "白は休み", "黒"],
    "cleared",
  ],
  ["マスの選び方", choiceExample, ["黒", "白は休み", "黒"], "cleared"],
  ["角", cornerExample, ["黒", "白は休み", "黒"], "cleared"],
  ["置き方", placementOperationExample, ["黒", "白", "黒"], "cleared"],
] as const;

test.each(followedCases)(
  "%sの例が、指したとおりに置くと、教えるとおりに進むこと",
  (_, example, expectedTurns, expectedPhase) => {
    const { turns, phase } = followHints(example);

    expect(turns).toEqual(expectedTurns);
    expect(phase).toBe(expectedPhase);
  },
);

test("はさみ方の例が、置けるマスと置けないマスに1つずつ印を付けること", () => {
  const { initialBoard, markedCellIndices } = flipRuleExample;

  const placeable = markedCellIndices?.map((cellIndex) =>
    canPlaceTsumeReversiExampleStone(initialBoard, cellIndex),
  );

  expect(placeable).toEqual([true, false]);
});

test("完成の例が、空いたマスを残して終わること", () => {
  const { session } = placeTsumeReversiUntimedStone(
    startTsumeReversiUntimedPlay(completionRuleExample.initialBoard),
    completionRuleExample.hintCellIndices[0]!,
  );

  const emptyCells = Array.from({ length: 36 }, (_, cellIndex) =>
    getTsumeReversiStone(session.puzzleState, cellIndex),
  ).filter((stone) => stone === null);

  expect(emptyCells.length).toBeGreaterThan(0);
});

test("マスの選び方の例が、多く変わるマスでは白に角を取られ、少なく変わるマスでは白が休みになること", () => {
  const { initialBoard, markedCellIndices } = choiceExample;

  const outcomes = markedCellIndices?.map((cellIndex) => {
    const { flipped } = findTsumeReversiMove(initialBoard, "black", cellIndex)!;
    const placed = placeTsumeReversiUntimedStone(
      startTsumeReversiUntimedPlay(initialBoard),
      cellIndex,
    );
    const { session } = playTsumeReversiUntimedWhiteMove(placed);
    return {
      flippedCount: countTsumeReversiCells(flipped),
      whitePasses: makesTsumeReversiWhitePass(initialBoard, cellIndex),
      cornerTaken: hasTsumeReversiCornerStone(session.puzzleState, "white"),
    };
  });

  expect(outcomes).toEqual([
    { flippedCount: 3, whitePasses: false, cornerTaken: true },
    { flippedCount: 1, whitePasses: true, cornerTaken: false },
  ]);
});

test("角の例が、印の1つでは白に角を取られ、もう1つでは取られないこと", () => {
  const { initialBoard, markedCellIndices } = cornerExample;

  const outcomes = markedCellIndices?.map((cellIndex) => {
    const placed = placeTsumeReversiUntimedStone(
      startTsumeReversiUntimedPlay(initialBoard),
      cellIndex,
    );
    const { session } = playTsumeReversiUntimedWhiteMove(placed);
    return {
      judged: keepsTsumeReversiCornersFromWhite(initialBoard, cellIndex),
      cornerTaken: hasTsumeReversiCornerStone(session.puzzleState, "white"),
    };
  });

  expect(outcomes).toEqual([
    { judged: false, cornerTaken: true },
    { judged: true, cornerTaken: false },
  ]);
});

test("どちらも打てないときの図が、白を残して黒も白も打てない盤であること", () => {
  const blackMoves = canTsumeReversiSideMove(stuckFigureBoard, "black");
  const whiteMoves = canTsumeReversiSideMove(stuckFigureBoard, "white");
  const allBlack = isTsumeReversiAllBlack(stuckFigureBoard);

  expect([blackMoves, whiteMoves, allBlack]).toEqual([false, false, false]);
});

const playedBoards = [
  ...followedCases.map(
    ([name, { initialBoard }]) => [`${name}の例`, initialBoard] as const,
  ),
  ["ゴール", goalStart.board] as const,
];

test.each(playedBoards)(
  "%sの盤で、黒をどこに置いても、白がすぐに置く所を決められること",
  (_, initialBoard) => {
    const readBoardCount = findMostReadBoardCount(initialBoard);

    expect(readBoardCount).toBeLessThanOrEqual(READ_BOARD_LIMIT);
  },
);
