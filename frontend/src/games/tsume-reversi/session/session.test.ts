import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";
import {
  canRestartTsumeReversiSession,
  canUndoTsumeReversiSession,
  createTsumeReversiSession,
  findLastPassedTsumeReversiSide,
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
  getTsumeReversiSessionResult,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
  restartTsumeReversiSession,
  type TsumeReversiSession,
  undoTsumeReversiSession,
} from "@/games/tsume-reversi/session/session";

const startedAt = 1_000;
const placedAt = 61_000;

/** 32 は正しい手で、白が休みになる。23 と 34 ははずれの手。 */
const notation = "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B";
const rightCell = 32;
const clearingCell = 23;
const wrongCell = 23;
const otherWrongCell = 34;
const unplaceableCell = 30;

const initial = createTsumeReversiSession(
  { initialBoard: parseTsumeReversiBoard(notation) },
  startedAt,
);

function place(
  session: TsumeReversiSession,
  cellIndex: number,
): TsumeReversiSession {
  return placeTsumeReversiSessionStone(session, cellIndex, placedAt);
}

const afterRight = place(initial, rightCell);
const cleared = place(afterRight, clearingCell);
const awaitingWhite = place(initial, wrongCell);
const afterReply = playTsumeReversiSessionWhiteMove(awaitingWhite);
const awaitingWhiteTwice = place(afterReply, rightCell);
const whiteContinuing = playTsumeReversiSessionWhiteMove(awaitingWhiteTwice);
const stuck = playTsumeReversiSessionWhiteMove(whiteContinuing);

describe("createTsumeReversiSession", () => {
  test("始めの盤で、黒の番から始めること", () => {
    const phase = getTsumeReversiSessionPhase(initial);

    expect(phase).toBe("black");
    expect(formatTsumeReversiBoard(initial.puzzleState)).toBe(notation);
  });
});

describe("placeTsumeReversiSessionStone", () => {
  test("はさんだ白を黒に変え、打った手を最後の手として残すこと", () => {
    const session = place(initial, rightCell);

    expect(formatTsumeReversiBoard(session.puzzleState)).toBe(
      "BBBBBB/BBBBB./BBBBBB/BBBBB./BBBBWW/.BBB.B",
    );
    expect(session.lastPlacement).toMatchObject({
      side: "black",
      cellIndex: rightCell,
    });
  });

  test("白が1つも無くなると、空きが残っていてもクリアすること", () => {
    const session = place(afterRight, clearingCell);

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(placedAt);
    expect(formatTsumeReversiBoard(session.puzzleState)).toContain(".");
  });

  const ignoredCases = [
    ["白をはさめないマス", initial, unplaceableCell],
    ["石のあるマス", initial, 0],
    ["盤の外", initial, 36],
    ["白の番の間の、黒が置けたはずのマス", awaitingWhite, rightCell],
    ["どちらも打てなくなった後の空きマス", stuck, unplaceableCell],
    ["クリアした後の空きマス", cleared, unplaceableCell],
  ] as const;

  test.each(ignoredCases)(
    "%sを押しても、渡したセッションをそのまま返すこと",
    (_, session, cellIndex) => {
      const pressed = place(session, cellIndex);

      expect(pressed).toBe(session);
    },
  );
});

describe("getTsumeReversiSessionPhase", () => {
  const cases = [
    ["黒が打って白も打てれば、白の番だ", awaitingWhite, "white", null],
    ["白が打ち返すと、黒の番だ", afterReply, "black", null],
    ["白が打てなければ、黒の番が続く", afterRight, "black", "white"],
    ["黒が打てなければ、白の番が続く", whiteContinuing, "white", "black"],
    ["白が残ってどちらも打てなければ、終わりだ", stuck, "stuck", null],
    ["全部黒になれば、クリアだ", cleared, "cleared", null],
  ] as const;

  test.each(cases)(
    "%sとし、休みになった側を返すこと",
    (_, session, expectedPhase, expectedPassedSide) => {
      const phase = getTsumeReversiSessionPhase(session);
      const passedSide = getTsumeReversiPassedSide(session);

      expect(phase).toBe(expectedPhase);
      expect(passedSide).toBe(expectedPassedSide);
    },
  );
});

describe("findLastPassedTsumeReversiSide", () => {
  const cases = [
    ["黒が打って白の番になった盤", awaitingWhite, null],
    ["白が休みになった盤", afterRight, "white"],
    ["黒が休みになり、白が続けて打つ盤", whiteContinuing, "black"],
    ["黒が休みの間に、白が続けて打った後の盤", stuck, "black"],
    ["まだ1手も打っていない盤", initial, null],
  ] as const;

  test.each(cases)(
    "%sで、最後に黒が打ってから休みになった側を返すこと",
    (_, session, expected) => {
      const passedSide = findLastPassedTsumeReversiSide(session);

      expect(passedSide).toBe(expected);
    },
  );
});

describe("playTsumeReversiSessionWhiteMove", () => {
  test("白の番に、白の手を打ち、黒の手の記録は変えないこと", () => {
    const session = playTsumeReversiSessionWhiteMove(awaitingWhite);

    expect(session.lastPlacement).toMatchObject({
      side: "white",
      cellIndex: 11,
    });
    expect(session.history).toBe(awaitingWhite.history);
    expect(session.blackTurns).toBe(awaitingWhite.blackTurns);
  });

  test("黒の番には、渡したセッションをそのまま返すこと", () => {
    const session = playTsumeReversiSessionWhiteMove(afterRight);

    expect(session).toBe(afterRight);
  });
});

describe("undoTsumeReversiSession", () => {
  const cases = [
    ["白が打つ前", awaitingWhite, initial],
    ["白が打った後", afterReply, initial],
    ["白が休みになった後", afterRight, initial],
    ["白が続けて打つ途中", whiteContinuing, afterReply],
    ["白が続けて打ち終えて、どちらも打てなくなった後", stuck, afterReply],
  ] as const;

  test.each(cases)(
    "%sに、黒の1手とその後の白の手をまとめて戻すこと",
    (_, session, expected) => {
      const undone = undoTsumeReversiSession(session);

      expect(undone.puzzleState).toEqual(expected.puzzleState);
      expect(undone.lastPlacement).toEqual(expected.lastPlacement);
      expect(undone.history).toEqual(expected.history);
    },
  );

  const rejectedCases = [
    ["1手も打っていない盤", initial],
    ["クリアした盤", cleared],
  ] as const;

  test.each(rejectedCases)("%sでは、何もしないこと", (_, session) => {
    const undoable = canUndoTsumeReversiSession(session);
    const undone = undoTsumeReversiSession(session);

    expect(undoable).toBe(false);
    expect(undone).toBe(session);
  });
});

describe("restartTsumeReversiSession", () => {
  const cases = [
    ["白が打ち返した後", afterReply],
    ["白が続けて打つ途中", whiteContinuing],
    ["どちらも打てなくなった後", stuck],
  ] as const;

  test.each(cases)(
    "%sに、始めの盤の黒の番へ戻し、時刻と打った手の記録は残すこと",
    (_, session) => {
      const restarted = restartTsumeReversiSession(session);

      expect(restarted).toEqual({
        ...initial,
        blackTurns: session.blackTurns,
        restartCount: 1,
      });
    },
  );

  const rejectedCases = [
    ["始めの盤", initial],
    ["クリアした盤", cleared],
  ] as const;

  test.each(rejectedCases)("%sでは、何もしないこと", (_, session) => {
    const restartable = canRestartTsumeReversiSession(session);
    const restarted = restartTsumeReversiSession(session);

    expect(restartable).toBe(false);
    expect(restarted).toBe(session);
  });
});

describe("getTsumeReversiSessionResult", () => {
  function clearFrom(session: TsumeReversiSession): TsumeReversiSession {
    return place(place(session, rightCell), clearingCell);
  }
  function undoAfterReply(session: TsumeReversiSession): TsumeReversiSession {
    return undoTsumeReversiSession(playTsumeReversiSessionWhiteMove(session));
  }
  const undoneWrong = undoTsumeReversiSession(afterReply);
  const undoneBeforeReply = undoTsumeReversiSession(awaitingWhite);
  const restartedAfterStuck = restartTsumeReversiSession(stuck);
  const cases = [
    ["はずれの手を打たなかった", initial, 0],
    ["正しい手を戻して打ち直した", undoTsumeReversiSession(afterRight), 0],
    ["はずれの手を、白が打った後に戻した", undoneWrong, 1],
    ["はずれの手を、白が打つ前に待ったで戻した", undoneBeforeReply, 0],
    [
      "はずれの手を、白が打つ前に盤面を戻して消した",
      restartTsumeReversiSession(awaitingWhite),
      0,
    ],
    [
      "はずれの手を、白が続けて打つ途中に戻した",
      undoTsumeReversiSession(undoTsumeReversiSession(whiteContinuing)),
      1,
    ],
    [
      "同じ盤で同じはずれの手を打ち直した",
      undoAfterReply(place(undoneWrong, wrongCell)),
      1,
    ],
    [
      "同じ盤で別のはずれの手も打った",
      undoAfterReply(place(undoneWrong, otherWrongCell)),
      2,
    ],
    [
      "全部黒にできなくなった後も続けて打ち、盤面を戻した",
      restartedAfterStuck,
      1,
    ],
  ] as const;

  test.each(cases)(
    "%sプレイの、クリアまでの時間とはずれの手の数を返すこと",
    (_, session, expected) => {
      const result = getTsumeReversiSessionResult(clearFrom(session));

      expect(result).toMatchObject({
        elapsedMs: 60_000,
        wrongMoveCount: expected,
      });
    },
  );

  const replylessCases = [
    [
      "白が休みになったはずれの手",
      "BBBBB./BBBB../BBBBWW/BBBBW./BBBBW./BBB.W.",
      29,
      [35, 29, 33, 23, 11],
    ],
    [
      "どちらも打てなくなったはずれの手",
      "BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBWW.B/BB.W..",
      28,
      [32, 34],
    ],
  ] as const;

  test.each(replylessCases)(
    "%sを、白の番が来ないうちに戻しても、1回と数えること",
    (_, replylessNotation, wrongCellIndex, rightCellIndices) => {
      const start = createTsumeReversiSession(
        { initialBoard: parseTsumeReversiBoard(replylessNotation) },
        startedAt,
      );
      const undone = undoTsumeReversiSession(place(start, wrongCellIndex));
      const result = getTsumeReversiSessionResult(
        rightCellIndices.reduce(place, undone),
      );

      expect(result?.wrongMoveCount).toBe(1);
    },
  );

  test("待ったと盤面を戻すの回数を、別々に数えて返すこと", () => {
    const undoneTwice = undoTsumeReversiSession(
      place(undoTsumeReversiSession(afterRight), rightCell),
    );
    const result = getTsumeReversiSessionResult(
      clearFrom(restartTsumeReversiSession(place(undoneTwice, rightCell))),
    );

    expect(result).toMatchObject({ undoCount: 2, restartCount: 1 });
  });

  test("クリアするまでは、はずれの手を打っていても null を返すこと", () => {
    const result = getTsumeReversiSessionResult(stuck);

    expect(result).toBeNull();
  });
});
