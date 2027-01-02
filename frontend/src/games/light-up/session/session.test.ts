import type { LightUpProblem } from "@/games/light-up/problem/problem";
import { parseLightUpBoard } from "@/games/light-up/puzzle/board";
import {
  canRestartLightUpSession,
  canUndoLightUpSession,
  createLightUpSession,
  getLightUpSessionCellViews,
  getLightUpSessionRemovedBulbCount,
  getLightUpSessionResult,
  type LightUpSession,
  placeLightUpSessionCell,
  pressLightUpSessionCell,
  restartLightUpSession,
  undoLightUpSession,
} from "@/games/light-up/session/session";

/**
 * ```
 * . 1 .
 * . # .
 * . . 2
 * ```
 * 答えは 0・5・7 の3つのカメラだけ。
 */
const problem: LightUpProblem = {
  board: parseLightUpBoard([".1.", ".#.", "..2"]),
};

const solvingCells = [0, 5, 7] as const;

function pressCells(
  session: LightUpSession,
  cellIndices: readonly number[],
  operatedAt: number,
): LightUpSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      pressLightUpSessionCell(current, cellIndex, "primary", operatedAt),
    session,
  );
}

function markCells(
  session: LightUpSession,
  cellIndices: readonly number[],
  operatedAt: number,
): LightUpSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      pressLightUpSessionCell(
        current,
        cellIndex,
        "primary",
        operatedAt,
        "mark",
      ),
    session,
  );
}

describe("createLightUpSession", () => {
  test("何も置いていない盤面からプレイを始めること", () => {
    const result = createLightUpSession(problem, 100);

    expect(result.status).toBe("playing");
    expect(result.puzzleState).toEqual(Array(9).fill(null));
    expect(result.startedAt).toBe(100);
  });
});

describe("pressLightUpSessionCell", () => {
  const session = createLightUpSession(problem, 100);

  test("白いマスを押すとカメラを置いて押した回数を数えること", () => {
    const result = pressLightUpSessionCell(session, 3, "primary", 200);

    expect(result.puzzleState[3]).toBe("bulb");
    expect(result.inputCount).toBe(1);
  });

  test("右クリックで白いマスへ印を付けること", () => {
    const result = pressLightUpSessionCell(session, 3, "secondary", 200);

    expect(result.puzzleState[3]).toBe("mark");
  });

  test("印を付けるモードでは、白いマスを押すと印を付けること", () => {
    const result = pressLightUpSessionCell(session, 3, "primary", 200, "mark");

    expect(result.puzzleState[3]).toBe("mark");
  });

  const blackCases = [
    ["数字のある黒いマス", 1],
    ["数字の無い黒いマス", 4],
  ] as const;

  test.each(blackCases)("%s を押しても何も記録しないこと", (_, cellIndex) => {
    const result = pressLightUpSessionCell(session, cellIndex, "primary", 200);

    expect(result).toBe(session);
  });

  describe("答えのとおりにカメラを置いた場合", () => {
    test("クリアして終了時刻を記録すること", () => {
      const result = pressCells(session, solvingCells, 5_100);

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(5_100);
    });
  });

  describe("答えのカメラのほかに印が残っている場合", () => {
    const marked = markCells(session, [3, 2], 200);

    test("印は判定に効かずクリアすること", () => {
      const result = pressCells(marked, solvingCells, 5_100);

      expect(result.status).toBe("cleared");
    });
  });

  describe("クリアした後の場合", () => {
    const cleared = pressCells(session, solvingCells, 5_100);

    test("入力を受け付けないこと", () => {
      const result = pressLightUpSessionCell(cleared, 3, "primary", 6_000);

      expect(result).toBe(cleared);
    });
  });
});

describe("placeLightUpSessionCell", () => {
  const session = createLightUpSession(problem, 100);

  test("白いマスへ印を直接置いて押した回数を数えること", () => {
    const result = placeLightUpSessionCell(session, 3, "mark", 200);

    expect(result.puzzleState[3]).toBe("mark");
    expect(result.inputCount).toBe(1);
  });

  test("すでに同じもののマスへの入力を記録しないこと", () => {
    const result = placeLightUpSessionCell(session, 3, null, 200);

    expect(result).toBe(session);
  });
});

describe("getLightUpSessionRemovedBulbCount", () => {
  const session = createLightUpSession(problem, 100);

  const cases = [
    [
      "カメラを置いてすぐ、同じマスを押して消した",
      pressCells(session, [3, 3], 200),
      0,
    ],
    [
      "カメラを置いてすぐ、印を付けるモードで同じマスを押して印にした",
      markCells(pressCells(session, [3], 200), [3], 200),
      0,
    ],
    [
      "カメラを置いて、ほかのマスを押してから戻って消した",
      pressCells(session, [3, 5, 3], 200),
      1,
    ],
    [
      "カメラを置いて、ほかのマスを押してから、印を付けるモードで戻って印にした",
      markCells(pressCells(session, [3, 5], 200), [3], 200),
      1,
    ],
    [
      "戻って消した後、続けて同じマスを押してカメラに戻した",
      pressCells(session, [3, 5, 3, 3], 200),
      0,
    ],
    [
      "カメラを置き、別のマスを押した後に戻って外し、また別のマスへ移った",
      pressCells(session, [3, 5, 3, 6], 200),
      1,
    ],
    [
      "印を付けた後、ほかのマスから戻って空白にした",
      pressCells(markCells(session, [3], 200), [5, 3], 200),
      0,
    ],
    [
      "2つのカメラを、それぞれほかのマスを押した後に外した",
      pressCells(session, [3, 5, 3, 5], 200),
      2,
    ],
  ] as const;

  test.each(cases)(
    "%s 盤面で、カメラを外した回数を数えること",
    (_, pressed, expected) => {
      const result = getLightUpSessionRemovedBulbCount(pressed);

      expect(result).toBe(expected);
    },
  );
});

describe("undoLightUpSession", () => {
  const session = createLightUpSession(problem, 100);

  describe("ほかのマスを押した後で戻ってカメラを外し、まだそのマスを押している場合", () => {
    const removing = pressCells(session, [3, 5, 3], 200);

    test("外す前の盤面へ戻し、続けて押してカメラへ戻したのと同じく外したカメラに数えないこと", () => {
      const result = undoLightUpSession(removing);

      expect(result.puzzleState[3]).toBe("bulb");
      expect(getLightUpSessionRemovedBulbCount(result)).toBe(0);
      expect(result.undoCount).toBe(1);
      expect(result.inputCount).toBe(3);
    });

    test("戻したカメラをもう一度外すと、外したカメラを1台と数えること", () => {
      const result = pressCells(undoLightUpSession(removing), [3, 6], 300);

      expect(getLightUpSessionRemovedBulbCount(result)).toBe(1);
    });
  });

  describe("カメラを外してほかのマスへ移った後の場合", () => {
    const removed = pressCells(session, [3, 5, 3, 6], 200);

    test("待ったでカメラが戻っても、外した記録を残すこと", () => {
      const result = undoLightUpSession(undoLightUpSession(removed));

      expect(result.puzzleState[3]).toBe("bulb");
      expect(getLightUpSessionRemovedBulbCount(result)).toBe(1);
    });

    test("待ったで戻った同じカメラをもう一度外しても、数え直さないこと", () => {
      const result = pressCells(
        undoLightUpSession(undoLightUpSession(removed)),
        [3, 6],
        300,
      );

      expect(getLightUpSessionRemovedBulbCount(result)).toBe(1);
    });
  });

  describe("置いたカメラを、ほかのマスを押した後で待ったで消した場合", () => {
    const placed = pressCells(session, [3, 5], 200);

    test("押して外したのと同じく、外したカメラに数えること", () => {
      const result = undoLightUpSession(undoLightUpSession(placed));

      expect(result.puzzleState[3]).toBeNull();
      expect(getLightUpSessionRemovedBulbCount(result)).toBe(1);
    });
  });

  describe("置いた直後に待ったで消した場合", () => {
    test("押し間違いの直しとして、外したカメラに数えないこと", () => {
      const result = undoLightUpSession(pressCells(session, [3], 200));

      expect(result.puzzleState[3]).toBeNull();
      expect(getLightUpSessionRemovedBulbCount(result)).toBe(0);
    });
  });

  describe("戻せる操作が無い場合", () => {
    test("何も変えないこと", () => {
      const result = undoLightUpSession(session);

      expect(result).toBe(session);
    });
  });
});

describe("canUndoLightUpSession", () => {
  const session = createLightUpSession(problem, 100);
  const cases = [
    ["置く前", session, false],
    ["置いた後", pressCells(session, [3], 200), true],
    ["クリアした後", pressCells(session, solvingCells, 200), false],
  ] as const;

  test.each(cases)("%s の待ったの可否を返すこと", (_, target, expected) => {
    const result = canUndoLightUpSession(target);

    expect(result).toBe(expected);
  });
});

describe("restartLightUpSession", () => {
  const session = createLightUpSession(problem, 100);

  describe("カメラと印を置いた後の場合", () => {
    const placed = pressCells(
      markCells(session, [2], 200),
      [0, 3, 3, 3, 5],
      200,
    );

    test("何も置いていない盤面へ戻し、盤面を戻した回数を数え、待ったの履歴を消すこと", () => {
      const result = restartLightUpSession(placed);

      expect(result.puzzleState).toEqual(Array(9).fill(null));
      expect(result.restartCount).toBe(1);
      expect(result.history).toEqual([]);
    });

    test("置いていたカメラを、押している途中のマスのカメラも含めて外したカメラに数え、押した回数を引き継ぐこと", () => {
      const result = restartLightUpSession(placed);

      expect(getLightUpSessionRemovedBulbCount(result)).toBe(3);
      expect(result.inputCount).toBe(6);
    });
  });

  describe("印だけを付けた場合", () => {
    test("外したカメラに数えないこと", () => {
      const result = restartLightUpSession(markCells(session, [3, 5], 200));

      expect(getLightUpSessionRemovedBulbCount(result)).toBe(0);
    });
  });

  describe("何も置いていない場合", () => {
    test("何も変えず回数も数えないこと", () => {
      const result = restartLightUpSession(session);

      expect(result).toBe(session);
    });
  });
});

describe("canRestartLightUpSession", () => {
  const session = createLightUpSession(problem, 100);
  const cases = [
    ["何も置いていない", session, false],
    ["印だけを付けた", markCells(session, [3], 200), true],
    ["クリアした後", pressCells(session, solvingCells, 200), false],
  ] as const;

  test.each(cases)("%s 盤面の戻せるかを返すこと", (_, target, expected) => {
    const result = canRestartLightUpSession(target);

    expect(result).toBe(expected);
  });
});

describe("getLightUpSessionResult", () => {
  const session = createLightUpSession(problem, 100);

  describe("クリアした場合", () => {
    const cleared = pressCells(
      undoLightUpSession(pressCells(session, [0, 5], 200)),
      [5, 7],
      5_100,
    );

    test("クリア時刻までの事実を返すこと", () => {
      const result = getLightUpSessionResult(cleared);

      expect(result).toEqual({
        elapsedMs: 5_000,
        removedBulbCount: 0,
        restartCount: 0,
        undoCount: 1,
        inputCount: 4,
      });
    });
  });

  describe("プレイ中の場合", () => {
    test("結果を返さないこと", () => {
      const result = getLightUpSessionResult(session);

      expect(result).toBeNull();
    });
  });
});

describe("getLightUpSessionCellViews", () => {
  const session = pressCells(
    createLightUpSession(problem, 100),
    [0, 2, 6],
    200,
  );

  test("映っているマス・映り合うカメラ・数字の比べを返すこと", () => {
    const result = getLightUpSessionCellViews(session);

    expect(
      result.map(({ placement, lit, conflicting, clueState }) => ({
        placement,
        lit,
        conflicting,
        clueState,
      })),
    ).toEqual([
      { placement: "bulb", lit: true, conflicting: true, clueState: null },
      { placement: null, lit: false, conflicting: false, clueState: "over" },
      { placement: "bulb", lit: true, conflicting: false, clueState: null },
      { placement: null, lit: true, conflicting: false, clueState: null },
      { placement: null, lit: false, conflicting: false, clueState: null },
      { placement: null, lit: true, conflicting: false, clueState: null },
      { placement: "bulb", lit: true, conflicting: true, clueState: null },
      { placement: null, lit: true, conflicting: false, clueState: null },
      { placement: null, lit: false, conflicting: false, clueState: "short" },
    ]);
  });
});
