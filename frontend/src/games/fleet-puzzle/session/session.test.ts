import type { FleetPuzzleProblem } from "@/games/fleet-puzzle/problem/problem";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  canRestartFleetPuzzleSession,
  canUndoFleetPuzzleSession,
  confirmFleetPuzzleSessionClear,
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  fillFleetPuzzleSessionLineWater,
  getFleetPuzzleSessionResult,
  getFleetPuzzleSessionRetractedShipCount,
  paintFleetPuzzleSessionStroke,
  restartFleetPuzzleSession,
  undoFleetPuzzleSession,
} from "@/games/fleet-puzzle/session/session";

function drag(cellIndices: readonly number[]): FleetPuzzleStroke {
  return { cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
}

/**
 * ```
 * L . .
 * . . .
 * . . .
 * ```
 * 答えは、見えている 0 のほかに 1 と 6 の船だけ。
 */
const problem: FleetPuzzleProblem = {
  board: parseFleetPuzzleBoard("3x3|21|201|210|L........"),
};

const session = createFleetPuzzleSession(problem, 100);

function pressCells(
  current: FleetPuzzleSession,
  cellIndices: readonly number[],
  operatedAt: number,
): FleetPuzzleSession {
  return cellIndices.reduce(
    (pressed, cellIndex) =>
      paintFleetPuzzleSessionStroke(
        pressed,
        createFleetPuzzlePress(cellIndex),
        operatedAt,
      ),
    current,
  );
}

const waitingForClear = pressCells(session, [1, 6], 5_100);
const cleared = confirmFleetPuzzleSessionClear(waitingForClear);

describe("createFleetPuzzleSession", () => {
  test("見えているマスだけが入った盤面からプレイを始めること", () => {
    const result = createFleetPuzzleSession(problem, 100);

    expect(result.status).toBe("playing");
    expect(result.puzzleState).toEqual(["ship", ...Array(8).fill(null)]);
    expect(result.startedAt).toBe(100);
  });
});

describe("paintFleetPuzzleSessionStroke", () => {
  test("何マス塗っても、操作を1回と数えること", () => {
    const result = paintFleetPuzzleSessionStroke(session, drag([3, 4, 5]), 200);

    expect(result.puzzleState.slice(3, 6)).toEqual(["ship", "ship", "ship"]);
    expect(result.inputCount).toBe(1);
  });

  test("見えているマスを押しても何も記録しないこと", () => {
    const result = paintFleetPuzzleSessionStroke(
      session,
      createFleetPuzzlePress(0),
      200,
    );

    expect(result).toBe(session);
  });

  describe("最後の船のマスを押して解けた場合", () => {
    test("海へ進める途中かもしれないので、まだクリアにしないこと", () => {
      const result = pressCells(session, [1, 6], 5_100);

      expect(result.status).toBe("playing");
      expect(result.pendingClear).toEqual({ cellIndex: 6, solvedAt: 5_100 });
    });

    test("続けて同じマスを海にすると、クリアを取り消すこと", () => {
      const result = pressCells(waitingForClear, [6], 5_200);

      expect(result.puzzleState[6]).toBe("water");
      expect(result.pendingClear).toBeNull();
    });

    test("ほかのマスを押すと、そのマスを変えずに解けた時刻でクリアにすること", () => {
      const result = pressCells(waitingForClear, [8], 9_000);

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(5_100);
      expect(result.puzzleState).toEqual(waitingForClear.puzzleState);
    });
  });

  describe("余分な船を海へ進めて解けた場合", () => {
    const withSurplusShip = pressCells(session, [8, 1, 6], 200);

    test("通り道の船ではないので、すぐクリアにすること", () => {
      const result = pressCells(withSurplusShip, [8], 5_100);

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(5_100);
    });
  });

  describe("なぞって2マス以上を船にして解けた場合", () => {
    const wideProblem: FleetPuzzleProblem = {
      board: parseFleetPuzzleBoard("3x3|3|300|111|........."),
    };
    const wideSession = createFleetPuzzleSession(wideProblem, 100);

    test("すぐクリアにすること", () => {
      const result = paintFleetPuzzleSessionStroke(
        wideSession,
        drag([0, 1, 2]),
        5_100,
      );

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(5_100);
    });
  });

  describe("なぞって1マスだけを船にして解けた場合", () => {
    const beforeLast = pressCells(session, [6], 200);

    test.each([
      ["見えている船から伸ばす", [0, 1]],
      ["空白から見えている船までなぞる", [1, 0]],
    ] as const)(
      "%s と、海へ進める途中ではないので、すぐクリアにすること",
      (_, cellIndices) => {
        const result = paintFleetPuzzleSessionStroke(
          beforeLast,
          drag(cellIndices),
          5_100,
        );

        expect(result.status).toBe("cleared");
        expect(result.clearedAt).toBe(5_100);
      },
    );
  });

  describe("クリアした後の場合", () => {
    test("操作を受け付けないこと", () => {
      const result = pressCells(cleared, [8], 6_000);

      expect(result).toBe(cleared);
    });
  });
});

describe("fillFleetPuzzleSessionLineWater", () => {
  const emptyRow = { axis: "row", index: 1 } as const;

  test("数字の合った行を海で埋め、操作を1回と数えること", () => {
    const result = fillFleetPuzzleSessionLineWater(session, emptyRow);

    expect(result.puzzleState.slice(3, 6)).toEqual(["water", "water", "water"]);
    expect(result.inputCount).toBe(1);
  });

  test("数字の合っていない行では何も記録しないこと", () => {
    const result = fillFleetPuzzleSessionLineWater(session, {
      axis: "row",
      index: 0,
    });

    expect(result).toBe(session);
  });

  test("クリアを待っている間に押すと、解けた時刻でクリアにすること", () => {
    const result = fillFleetPuzzleSessionLineWater(waitingForClear, emptyRow);

    expect(result.status).toBe("cleared");
    expect(result.clearedAt).toBe(5_100);
  });

  test("クリアした後は受け付けないこと", () => {
    const result = fillFleetPuzzleSessionLineWater(cleared, emptyRow);

    expect(result).toBe(cleared);
  });
});

describe("confirmFleetPuzzleSessionClear", () => {
  test("待っているクリアを、解けた時刻で決めること", () => {
    const result = confirmFleetPuzzleSessionClear(waitingForClear);

    expect(result.status).toBe("cleared");
    expect(result.clearedAt).toBe(5_100);
    expect(result.pendingClear).toBeNull();
  });

  test("待っているクリアが無ければ何も変えないこと", () => {
    const result = confirmFleetPuzzleSessionClear(session);

    expect(result).toBe(session);
  });
});

describe("undoFleetPuzzleSession", () => {
  const operations = [
    ["押した1回", pressCells(session, [1], 200)],
    [
      "なぞった1本",
      paintFleetPuzzleSessionStroke(session, drag([3, 4, 5]), 200),
    ],
    [
      "数字を押した1回",
      fillFleetPuzzleSessionLineWater(session, { axis: "row", index: 1 }),
    ],
  ] as const;

  test.each(operations)("%s を1手で戻し、回数を数えること", (_, operated) => {
    const result = undoFleetPuzzleSession(operated, 300);

    expect(result.puzzleState).toEqual(session.puzzleState);
    expect(result.undoCount).toBe(1);
    expect(result.inputCount).toBe(1);
  });

  test("クリアを待っている間は、解ける前へ戻すこと", () => {
    const result = undoFleetPuzzleSession(waitingForClear, 5_200);

    expect(result.puzzleState[6]).toBeNull();
    expect(result.pendingClear).toBeNull();
  });

  describe("解けた盤面の最後の船を海へ進めた後の場合", () => {
    const passed = pressCells(waitingForClear, [6], 5_200);

    test("解けた盤面へ戻し、戻した時刻でクリアにすること", () => {
      const result = undoFleetPuzzleSession(passed, 9_000);

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(9_000);
    });
  });

  test("戻せる操作が無ければ何も変えないこと", () => {
    const result = undoFleetPuzzleSession(session, 200);

    expect(result).toBe(session);
  });
});

describe("canUndoFleetPuzzleSession", () => {
  const cases = [
    ["始めたばかり", session, false],
    ["マスを押した後", pressCells(session, [1], 200), true],
    ["クリアした後", cleared, false],
  ] as const;

  test.each(cases)("%s の待ったの可否を返すこと", (_, target, expected) => {
    const result = canUndoFleetPuzzleSession(target);

    expect(result).toBe(expected);
  });
});

describe("restartFleetPuzzleSession", () => {
  const placed = pressCells(session, [1, 5, 5], 200);

  test("見えているマスだけの盤面へ戻し、回数を数え、待ったの履歴を消すこと", () => {
    const result = restartFleetPuzzleSession(placed);

    expect(result.puzzleState).toEqual(session.puzzleState);
    expect(result.restartCount).toBe(1);
    expect(result.inputCount).toBe(3);
    expect(result.history).toEqual([]);
  });

  test("クリアを待っている間は、待つのをやめること", () => {
    const result = restartFleetPuzzleSession(waitingForClear);

    expect(result.status).toBe("playing");
    expect(result.pendingClear).toBeNull();
  });

  test("何も置いていなければ何も変えないこと", () => {
    const result = restartFleetPuzzleSession(session);

    expect(result).toBe(session);
  });
});

describe("canRestartFleetPuzzleSession", () => {
  const cases = [
    ["見えているマスだけ", session, false],
    ["海だけを付けた", pressCells(session, [5, 5], 200), true],
    ["クリアした後", cleared, false],
  ] as const;

  test.each(cases)("%s の盤面を戻せるかを返すこと", (_, target, expected) => {
    const result = canRestartFleetPuzzleSession(target);

    expect(result).toBe(expected);
  });
});

describe("getFleetPuzzleSessionRetractedShipCount", () => {
  /** 見えているマスは、左上の船の左端だけ。 */
  const wideSession = createFleetPuzzleSession(
    { board: parseFleetPuzzleBoard(`5x5|3211|30121|21112|L${".".repeat(24)}`) },
    100,
  );

  function operate(
    ...strokes: readonly (readonly number[])[]
  ): FleetPuzzleSession {
    return strokes.reduce(
      (current, cellIndices) =>
        paintFleetPuzzleSessionStroke(
          current,
          cellIndices.length === 1
            ? createFleetPuzzlePress(cellIndices[0] ?? 0)
            : drag(cellIndices),
          200,
        ),
      wideSession,
    );
  }

  const cases = [
    ["続けて押して、船を通って海にした", [[12], [12]], 0],
    ["続けて押して、船・海・空白と回した", [[12], [12], [12]], 0],
    ["なぞった船の端を、すぐに押して短くした", [[10, 11, 12], [12]], 0],
    ["置いて、ほかのマスを押してから戻って海にした", [[12], [24], [12]], 1],
    ["戻って押している途中で、また船にした", [[12], [24], [12], [12], [12]], 0],
    [
      "1マスずつ置いた1隻を、1マスずつ消した",
      [[10], [11], [12], [24], [10], [11], [12]],
      1,
    ],
    [
      "なぞって置いた1隻を、なぞって消した",
      [[10, 11, 12], [24], [10, 11, 12]],
      1,
    ],
    [
      "海をまたいだ1本のなぞりで置いた2隻を、それぞれ消した",
      [[11], [11], [10, 11, 12], [24], [10], [12], [20]],
      2,
    ],
    ["離れた2隻を、それぞれ消した", [[10], [12], [24], [10], [12]], 2],
    [
      "見えている船から伸ばした先を消し、伸ばし直してまた消した",
      [[1], [24], [1], [5], [1], [1], [20], [1]],
      2,
    ],
    ["海だけを付けて消した", [[12], [12], [24], [12]], 0],
  ] as const;

  test.each(cases)(
    "%s ときの、置き直した船を数えること",
    (_, strokes, expected) => {
      const result = getFleetPuzzleSessionRetractedShipCount(
        operate(...strokes),
      );

      expect(result).toBe(expected);
    },
  );

  describe("待ったで船が消えた場合", () => {
    test("置いた直後なら、押し間違いの直しとして数えないこと", () => {
      const result = undoFleetPuzzleSession(operate([10, 11, 12]), 300);
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(count).toBe(0);
    });

    test("ほかの所を操作した後なら、押して消したのと同じく数えること", () => {
      const result = undoFleetPuzzleSession(
        undoFleetPuzzleSession(operate([10, 11, 12], [24]), 300),
        300,
      );
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(count).toBe(1);
    });
  });

  describe("消した船を待ったで戻した場合", () => {
    test("消した直後なら数えないこと", () => {
      const result = undoFleetPuzzleSession(operate([12], [24], [12]), 300);
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(result.puzzleState[12]).toBe("ship");
      expect(count).toBe(0);
    });

    test("2隻とも戻してからまた消すと、1隻ずつ数えること", () => {
      const undone = Array.from({ length: 4 }).reduce<FleetPuzzleSession>(
        (current) => undoFleetPuzzleSession(current, 300),
        operate([10], [12], [24], [10], [10], [12], [12], [20]),
      );
      const again = pressCells(undone, [20, 10, 12, 24], 400);

      const count = getFleetPuzzleSessionRetractedShipCount(again);

      expect(count).toBe(4);
    });

    test("ほかの所を操作した後なら、消した記録を残すこと", () => {
      const result = undoFleetPuzzleSession(
        undoFleetPuzzleSession(operate([12], [24], [12], [20]), 300),
        300,
      );
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(result.puzzleState[12]).toBe("ship");
      expect(count).toBe(1);
    });
  });

  describe("盤面を戻した場合", () => {
    const result = restartFleetPuzzleSession(
      operate([10, 11, 12], [24], [20], [20]),
    );

    test("最後に置いた船も含めて、消えた船を1隻ずつ数えること", () => {
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(count).toBe(2);
    });

    test("続けて遊んでも、数えた船を残すこと", () => {
      const next = pressCells(result, [12, 24], 400);
      const count = getFleetPuzzleSessionRetractedShipCount(next);

      expect(count).toBe(2);
    });
  });
});

describe("getFleetPuzzleSessionResult", () => {
  const solved = confirmFleetPuzzleSessionClear(
    pressCells(
      undoFleetPuzzleSession(pressCells(session, [4], 200), 300),
      [1, 6],
      5_100,
    ),
  );

  test("クリア時刻までの事実を返すこと", () => {
    const result = getFleetPuzzleSessionResult(solved);

    expect(result).toEqual({
      elapsedMs: 5_000,
      retractedShipCount: 0,
      restartCount: 0,
      undoCount: 1,
      inputCount: 3,
    });
  });

  test("プレイ中は結果を返さないこと", () => {
    const result = getFleetPuzzleSessionResult(session);

    expect(result).toBeNull();
  });
});
