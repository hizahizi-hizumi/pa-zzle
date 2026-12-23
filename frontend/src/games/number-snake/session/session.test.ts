import type { NumberSnakeProblem } from "@/games/number-snake/problem/problem";
import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  beginNumberSnakeSessionTrace,
  canRestartNumberSnakeSession,
  canUndoNumberSnakeSession,
  createNumberSnakeSession,
  endNumberSnakeSessionTrace,
  extendNumberSnakeSessionTrace,
  getNumberSnakeSessionResult,
  type NumberSnakeSession,
  pressNumberSnakeSessionCell,
  restartNumberSnakeSession,
  selectNumberSnakeSessionNumber,
  undoNumberSnakeSession,
} from "@/games/number-snake/session/session";

/**
 * ```
 * 1 . 4     1 3 4
 * . . .  →  8 2 5
 * 9 . .     9 7 6
 * ```
 */
const problem: NumberSnakeProblem = {
  board: parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]),
};
const solvingCells = [4, 1, 5, 8, 7, 3] as const;
const start = createNumberSnakeSession(problem, 100);

function press(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
  operatedAt = 200,
): NumberSnakeSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      pressNumberSnakeSessionCell(current, cellIndex, operatedAt),
    session,
  );
}

function trace(
  session: NumberSnakeSession,
  [startCell = 0, ...cellIndices]: readonly number[],
): NumberSnakeSession {
  return endNumberSnakeSessionTrace(
    cellIndices.reduce(
      (current, cellIndex) =>
        extendNumberSnakeSessionTrace(current, cellIndex, 200),
      beginNumberSnakeSessionTrace(session, startCell, 200),
    ),
  );
}

describe("createNumberSnakeSession", () => {
  test("見えている数字だけの盤面から、いちばん小さいまだ置いていない数字を選んで始めること", () => {
    const session = createNumberSnakeSession(problem, 100);

    expect(session.puzzleState).toEqual(problem.board.givens);
    expect(session.selectedNumber).toBe(2);
    expect(session.startedAt).toBe(100);
  });
});

describe("pressNumberSnakeSessionCell", () => {
  test("空いているマスを押すと選んでいる数字を置き、次の数字を選ぶこと", () => {
    const session = pressNumberSnakeSessionCell(start, 4, 200);

    expect(session.puzzleState[4]).toBe(2);
    expect(session.selectedNumber).toBe(3);
    expect(session.inputCount).toBe(1);
  });

  test("最初から見えている数字を押すと、盤面を変えずに、その先のまだ置いていない数字を選ぶこと", () => {
    const session = pressNumberSnakeSessionCell(start, 2, 200);
    const undoable = canUndoNumberSnakeSession(session);

    expect(session.selectedNumber).toBe(5);
    expect(session.puzzleState).toBe(start.puzzleState);
    expect(session.inputCount).toBe(0);
    expect(undoable).toBe(false);
  });

  test("次の数字が盤面にある数字を置くと、1つ前の数字を選び、小さい方へ続けて置けること", () => {
    const session = press(selectNumberSnakeSessionNumber(start, 8), [3, 7]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 . 4", "8 . .", "9 7 ."]),
    );
    expect(session.selectedNumber).toBe(6);
  });

  test("先にまだ置いていない数字が無く、前も置いてあれば、残りでいちばん小さい数字を選ぶこと", () => {
    const session = press(
      selectNumberSnakeSessionNumber(start, 5),
      [5, 8, 7, 3],
    );

    expect(session.selectedNumber).toBe(2);
  });

  test("最後の数字を押すと、手前でいちばん近いまだ置いていない数字を選ぶこと", () => {
    const session = pressNumberSnakeSessionCell(start, 6, 200);

    expect(session.selectedNumber).toBe(8);
  });

  test("置いた数字を押すと外し、外した数字を選ぶこと", () => {
    const session = press(start, [4, 1, 4]);

    expect(session.puzzleState[4]).toBeNull();
    expect(session.selectedNumber).toBe(2);
  });

  test("離れたマスに置いても受け付けること", () => {
    const session = pressNumberSnakeSessionCell(start, 8, 200);

    expect(session.puzzleState[8]).toBe(2);
    expect(session.status).toBe("playing");
  });

  test("最後の数字を置いて全部つながるとクリアし、終了時刻を記録すること", () => {
    const session = press(start, solvingCells, 5_100);

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(5_100);
    expect(session.selectedNumber).toBeNull();
  });

  test("全部のマスが埋まっても、離れた数字があればクリアしないこと", () => {
    const session = press(start, [8, 7, 5, 4, 1, 3]);

    expect(session.puzzleState).not.toContain(null);
    expect(session.status).toBe("playing");
    expect(session.selectedNumber).toBeNull();
  });

  test("クリアした後は受け付けないこと", () => {
    const cleared = press(start, solvingCells);

    const session = pressNumberSnakeSessionCell(cleared, 4, 6_000);

    expect(session).toBe(cleared);
  });
});

describe("selectNumberSnakeSessionNumber", () => {
  test("まだ置いていない数字を選ぶこと", () => {
    const session = selectNumberSnakeSessionNumber(start, 7);

    expect(session.selectedNumber).toBe(7);
  });

  const rejectedCases = [
    ["盤面にある数字", 4],
    ["今選んでいる数字", 2],
    ["盤面に入らない数字", 10],
  ] as const;

  test.each(rejectedCases)("%sは選び直さないこと", (_, number) => {
    const session = selectNumberSnakeSessionNumber(start, number);

    expect(session).toBe(start);
  });
});

describe("なぞり", () => {
  test("見えている数字から続きを置き、待った1回でなぞる前に戻ること", () => {
    const traced = trace(start, [0, 4, 1, 2, 5]);
    const undone = undoNumberSnakeSession(traced);

    expect(traced.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 5", "9 . ."]),
    );
    expect(traced.selectedNumber).toBe(6);
    expect(traced.inputCount).toBe(1);
    expect(undone.puzzleState).toEqual(start.puzzleState);
    expect(undone.selectedNumber).toBe(2);
  });

  test("空いているマスからは、選んでいる数字を置いて始めること", () => {
    const session = trace(start, [4, 1]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
    );
    expect(session.history).toHaveLength(1);
  });

  test("続けて2回なぞると、待った1回で後のなぞりだけが戻ること", () => {
    const session = undoNumberSnakeSession(
      trace(trace(start, [0, 4, 1]), [2, 5, 8]),
    );

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
    );
  });

  test("盤面を変えないなぞりは履歴に残さないこと", () => {
    const placed = press(start, [4]);

    const session = trace(placed, [0, 4]);

    expect(session.history).toHaveLength(1);
    expect(session.inputCount).toBe(1);
  });

  test("最後の数字までつながるとクリアすること", () => {
    const session = trace(start, [0, 4, 1, 2, 5, 8, 7, 3]);

    expect(session.status).toBe("cleared");
    expect(session.trace).toBeNull();
  });

  test("途中にある見えている数字を通って、その先まで続けて置くこと", () => {
    const session = trace(start, [0, 4, 1, 2, 5]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 5", "9 . ."]),
    );
  });

  test("1つ手前に通ったマスへ指を戻すと、このなぞりで置いた数字だけを外し、その数字を選ぶこと", () => {
    const session = trace(start, [0, 4, 1, 2, 5, 2, 1]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
    );
    expect(session.selectedNumber).toBe(5);
    expect(session.history).toHaveLength(1);
  });

  test("引き戻した後に別のマスへ進めること", () => {
    const session = trace(start, [0, 4, 7, 4, 1]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
    );
  });

  test("始める前の盤面まで引き戻したなぞりは、履歴にも回数にも残さないこと", () => {
    const session = trace(press(start, [4]), [4, 1, 4]);

    expect(session.puzzleState[1]).toBeNull();
    expect(session.history).toHaveLength(1);
    expect(session.inputCount).toBe(1);
    expect(session.withdrawalCount).toBe(0);
  });

  test("1つ前の数字を選んでいれば、小さい方へ続けて置き、待った1回で戻ること", () => {
    const placed = press(selectNumberSnakeSessionNumber(start, 7), [7]);

    const traced = trace(selectNumberSnakeSessionNumber(placed, 6), [7, 8, 5]);
    const undone = undoNumberSnakeSession(traced);

    expect(traced.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 . 4", ". . 5", "9 7 6"]),
    );
    expect(traced.inputCount).toBe(2);
    expect(undone.puzzleState).toEqual(placed.puzzleState);
    expect(undone.selectedNumber).toBe(6);
  });

  test("続く先が無い数字からは、選んでいる数字によらず小さい方へ置くこと", () => {
    const session = trace(start, [6, 3, 7]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 . 4", "8 . .", "9 7 ."]),
    );
  });

  test("小さい方へなぞっても、途中にある見えている数字を通って、その先まで続けて置くこと", () => {
    const session = trace(start, [6, 3, 7, 8, 5, 2, 1, 4]);

    expect(session.status).toBe("cleared");
  });

  test("小さい方へなぞった指を1つ手前のマスへ戻すと、置いた数字だけを外し、その数字を選ぶこと", () => {
    const session = trace(start, [6, 3, 7, 3]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 . 4", "8 . .", "9 . ."]),
    );
    expect(session.selectedNumber).toBe(7);
  });

  test("前だけが空いている数字からも、次の数字のあるマスへ入れば大きい方へ進むこと", () => {
    const placed = press(selectNumberSnakeSessionNumber(start, 5), [5]);

    const session = trace(placed, [2, 5, 8]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 . 4", ". . 5", "9 . 6"]),
    );
  });

  test("進んだ後は、逆の向きへ続かないこと", () => {
    const placed = press(selectNumberSnakeSessionNumber(start, 3), [1]);

    const session = trace(placed, [2, 1, 4, 5]);

    expect(session.puzzleState).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
    );
  });

  test("始めていないなぞりは進めないこと", () => {
    const session = extendNumberSnakeSessionTrace(start, 4, 200);

    expect(session).toBe(start);
  });
});

describe("undoNumberSnakeSession", () => {
  test("外した数字を元のマスに戻し、待ったを数えること", () => {
    const session = undoNumberSnakeSession(press(start, [4, 1, 4]));

    expect(session.puzzleState[4]).toBe(2);
    expect(session.undoCount).toBe(1);
  });

  test("戻すものが無ければ何もしないこと", () => {
    const session = undoNumberSnakeSession(start);

    expect(session).toBe(start);
  });
});

describe("restartNumberSnakeSession", () => {
  test("見えている数字だけの盤面に戻し、始めた時刻を引き継いで回数を数えること", () => {
    const session = restartNumberSnakeSession(press(start, [4, 1]));
    const undoable = canUndoNumberSnakeSession(session);

    expect(session.puzzleState).toEqual(problem.board.givens);
    expect(session.selectedNumber).toBe(2);
    expect(session.startedAt).toBe(100);
    expect(session.restartCount).toBe(1);
    expect(undoable).toBe(false);
  });

  const rejectedCases = [
    ["何も置いていない盤面", start],
    ["クリアした盤面", press(start, solvingCells)],
  ] as const;

  test.each(rejectedCases)("%sでは何もしないこと", (_, session) => {
    const restartable = canRestartNumberSnakeSession(session);
    const restarted = restartNumberSnakeSession(session);

    expect(restartable).toBe(false);
    expect(restarted).toBe(session);
  });
});

describe("外した回数", () => {
  type Operate = (session: NumberSnakeSession) => NumberSnakeSession;
  function pressCells(...cellIndices: number[]): Operate {
    return (session) => press(session, cellIndices);
  }
  function traceCells(...cellIndices: number[]): Operate {
    return (session) => trace(session, cellIndices);
  }
  const cases: readonly (readonly [string, readonly Operate[], number])[] = [
    ["置いた直後に押して外しても数えない", [pressCells(4, 4)], 0],
    [
      "置いた直後に待ったで消しても数えない",
      [pressCells(4), undoNumberSnakeSession],
      0,
    ],
    [
      "なぞった直後に待ったで全部消しても数えない",
      [traceCells(0, 4, 1), undoNumberSnakeSession],
      0,
    ],
    [
      "置いた直後に、なぞって引き戻してから外しても数えない",
      [pressCells(4), traceCells(4, 1, 4), pressCells(4)],
      0,
    ],
    ["ほかの数字を置いた後に外すと数える", [pressCells(4, 1, 4)], 1],
    [
      "ほかの数字を置いた後に待ったで消すと数える",
      [pressCells(4, 1), undoNumberSnakeSession, undoNumberSnakeSession],
      1,
    ],
    [
      "盤面を戻して消えた数字は、何個でも1回と数える",
      [pressCells(4, 1, 5), restartNumberSnakeSession],
      1,
    ],
    [
      "一度数えたら、待ったで戻しても減らさない",
      [pressCells(4, 1, 4), undoNumberSnakeSession],
      1,
    ],
  ];

  test.each(cases)("%sこと", (_, operations, expected) => {
    const { withdrawalCount } = operations.reduce(
      (session, operate) => operate(session),
      start,
    );

    expect(withdrawalCount).toBe(expected);
  });
});

describe("getNumberSnakeSessionResult", () => {
  test("クリア時刻までの事実を返すこと", () => {
    const cleared = press(
      undoNumberSnakeSession(press(start, [8])),
      solvingCells,
      5_100,
    );

    const result = getNumberSnakeSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 5_000,
      withdrawalCount: 0,
      undoCount: 1,
      restartCount: 0,
      inputCount: 7,
    });
  });

  test("プレイ中は返さないこと", () => {
    const result = getNumberSnakeSessionResult(start);

    expect(result).toBeNull();
  });
});
