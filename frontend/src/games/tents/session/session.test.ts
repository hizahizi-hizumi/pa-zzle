import type { TentsProblem } from "@/games/tents/problem/problem";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import {
  canRestartTentsSession,
  canUndoTentsSession,
  createTentsSession,
  getTentsSessionBoardView,
  getTentsSessionRemovedTentCount,
  getTentsSessionResult,
  placeTentsSessionCell,
  pressTentsSessionCell,
  restartTentsSession,
  sweepTentsSessionGrass,
  type TentsSession,
  undoTentsSession,
} from "@/games/tents/session/session";

/**
 * ```
 *   1 1 0
 * 1 T . .
 * 0 . . .
 * 1 . T .
 * ```
 * 答えは 1・6 の2つのテントだけ。
 */
const problem: TentsProblem = {
  board: parseTentsSolvedLayout(["TA.", "...", "AT."]).board,
};

const solvingCells = [1, 6] as const;
const treeCell = 0;

const session = createTentsSession(problem, 100);

function pressCells(
  target: TentsSession,
  cellIndices: readonly number[],
  operatedAt = 200,
): TentsSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      pressTentsSessionCell(current, cellIndex, "primary", operatedAt),
    target,
  );
}

function markCell(target: TentsSession, cellIndex: number): TentsSession {
  return placeTentsSessionCell(target, cellIndex, "grass", 200);
}

describe("createTentsSession", () => {
  test("何も置いていない盤面からプレイを始めること", () => {
    const result = createTentsSession(problem, 100);

    expect(result.status).toBe("playing");
    expect(result.puzzleState).toEqual(Array(9).fill(null));
    expect(result.startedAt).toBe(100);
  });
});

describe("pressTentsSessionCell", () => {
  test("空き地を押すとテントを張って押した回数を数えること", () => {
    const result = pressTentsSessionCell(session, 3, "primary", 200);

    expect(result.puzzleState[3]).toBe("tent");
    expect(result.inputCount).toBe(1);
  });

  test("右クリックすると空き地に張らない印を付けること", () => {
    const result = pressTentsSessionCell(session, 3, "secondary", 200);

    expect(result.puzzleState[3]).toBe("grass");
  });

  test("張らない印だけを付け外しする間は、押しても空き地に張らない印を付けること", () => {
    const result = pressTentsSessionCell(session, 3, "primary", 200, "grass");

    expect(result.puzzleState[3]).toBe("grass");
  });

  test("木を押しても何も記録しないこと", () => {
    const result = pressTentsSessionCell(session, treeCell, "primary", 200);

    expect(result).toBe(session);
  });

  describe("答えのとおりにテントを張った場合", () => {
    test("クリアして終了時刻を記録すること", () => {
      const result = pressCells(session, solvingCells, 5_100);

      expect(result.status).toBe("cleared");
      expect(result.clearedAt).toBe(5_100);
    });
  });

  describe("クリアした後の場合", () => {
    const cleared = pressCells(session, solvingCells, 5_100);

    test("入力を受け付けないこと", () => {
      const result = pressTentsSessionCell(cleared, 3, "primary", 6_000);

      expect(result).toBe(cleared);
    });
  });
});

describe("placeTentsSessionCell", () => {
  test("空き地へ張らない印を直接置いて押した回数を数えること", () => {
    const result = placeTentsSessionCell(session, 3, "grass", 200);

    expect(result.puzzleState[3]).toBe("grass");
    expect(result.inputCount).toBe(1);
  });

  test("すでに同じもののマスへの入力を記録しないこと", () => {
    const result = placeTentsSessionCell(session, 3, null, 200);

    expect(result).toBe(session);
  });
});

describe("sweepTentsSessionGrass", () => {
  test("通った空き地だけを張らない印にし、1回の操作と数えること", () => {
    const result = sweepTentsSessionGrass(pressCells(session, [4]), [3, 4, 5]);

    expect(result.puzzleState.slice(3, 6)).toEqual(["grass", "tent", "grass"]);
    expect(result.inputCount).toBe(2);
  });

  test("空き地を通らないなぞりを記録しないこと", () => {
    const result = sweepTentsSessionGrass(session, [treeCell]);

    expect(result).toBe(session);
  });

  describe("クリアした後の場合", () => {
    const cleared = pressCells(session, solvingCells);

    test("なぞりを受け付けないこと", () => {
      const result = sweepTentsSessionGrass(cleared, [3, 4, 5]);

      expect(result).toBe(cleared);
    });
  });
});

describe("getTentsSessionRemovedTentCount", () => {
  const cases = [
    [
      "テントを張ってすぐ、同じマスを押して外した",
      pressCells(session, [3, 3]),
      0,
    ],
    [
      "テントを張ってすぐ、張らない印に変えた",
      markCell(pressCells(session, [3]), 3),
      0,
    ],
    [
      "テントを張り、ほかのマスを押してから戻って外し、まだそのマスを押している",
      pressCells(session, [3, 5, 3]),
      0,
    ],
    [
      "テントを張り、ほかのマスを押してから戻って外し、別のマスへ移った",
      pressCells(session, [3, 5, 3, 4]),
      1,
    ],
    [
      "テントを張り、張らない印をなぞってから戻って外し、別のマスへ移った",
      pressCells(
        sweepTentsSessionGrass(pressCells(session, [3]), [4, 5]),
        [3, 8],
      ),
      1,
    ],
    [
      "ほかのマスから戻って外し、そのまま同じマスを押して張り直した",
      pressCells(session, [3, 5, 3, 3]),
      0,
    ],
    [
      "張らない印を付け、ほかのマスを押してから戻って消した",
      pressCells(markCell(session, 3), [5, 3]),
      0,
    ],
    [
      "2つのテントを、それぞれほかのマスを押した後に外し、別のマスへ移った",
      pressCells(session, [3, 5, 3, 5, 4]),
      2,
    ],
    [
      "余分に張ったテントを外した1手でクリアした",
      pressCells(session, [1, 3, 6, 3]),
      1,
    ],
  ] as const;

  test.each(cases)(
    "%s 盤面で、外したテントを数えること",
    (_, pressed, expected) => {
      const result = getTentsSessionRemovedTentCount(pressed);

      expect(result).toBe(expected);
    },
  );
});

describe("考え違いと数えた時に、もう張ってあったテントの数", () => {
  const twoTents = pressCells(session, [3, 5, 1]);
  const cases = [
    ["1つだけ外した", pressCells(session, [3, 5, 3, 4]), 0],
    ["2つを押して続けて外した", pressCells(session, [3, 5, 3, 5, 4]), 1],
    [
      "2つを待ったで続けて消した",
      undoTentsSession(undoTentsSession(undoTentsSession(twoTents))),
      1,
    ],
    ["3つ張った盤面を戻した", restartTentsSession(twoTents), 2],
    [
      "1つ外すたびに新しいテントを張って、前から張ってあった2つを外した",
      pressCells(session, [3, 5, 3, 1, 5, 4]),
      1,
    ],
    [
      "1つ外した後に張ったテントを、また外した",
      pressCells(session, [3, 5, 3, 1, 4, 4, 1, 7]),
      0,
    ],
    [
      "1つ外した後に張ったテントを、前から張ってあったテントと一緒に、盤面を戻して外した",
      restartTentsSession(pressCells(session, [3, 5, 3, 1])),
      1,
    ],
  ] as const;

  test.each(cases)("%s 盤面で数えること", (_, operated, expected) => {
    const { alreadyPitchedRemovedTentCount } = operated;

    expect(alreadyPitchedRemovedTentCount).toBe(expected);
  });
});

describe("undoTentsSession", () => {
  describe("張ったテントをすぐに張らない印に変えた場合", () => {
    const grown = markCell(pressCells(session, [3]), 3);

    test("押し間違えたテントに止まらず、押す前の空き地へ1回で戻すこと", () => {
      const result = undoTentsSession(grown);

      expect(result.puzzleState).toEqual(session.puzzleState);
      expect(canUndoTentsSession(result)).toBe(false);
      expect(result.undoCount).toBe(1);
      expect(result.inputCount).toBe(2);
    });
  });

  describe("別のマスを押した後、テントを張ってすぐ同じマスを押して外した場合", () => {
    const returned = pressCells(session, [5, 3, 3]);

    test("何も変わっていない1手を飛ばし、別のマスの操作を戻すこと", () => {
      const result = undoTentsSession(returned);

      expect(result.puzzleState).toEqual(session.puzzleState);
    });
  });

  describe("張らない印をなぞった場合", () => {
    const swept = sweepTentsSessionGrass(pressCells(session, [4]), [3, 4, 5]);

    test("1回のなぞりを1回で戻し、なぞる前に張ったテントを残すこと", () => {
      const result = undoTentsSession(swept);

      expect(result.puzzleState).toEqual(pressCells(session, [4]).puzzleState);
    });
  });

  describe("ほかのマスを押した後で戻ってテントを外し、まだそのマスを押している場合", () => {
    const removing = pressCells(session, [3, 5, 3]);

    test("外す前の盤面へ戻し、押して同じテントへ戻したのと同じく外したテントに数えないこと", () => {
      const result = undoTentsSession(removing);

      expect(result.puzzleState[3]).toBe("tent");
      expect(getTentsSessionRemovedTentCount(result)).toBe(0);
    });
  });

  describe("テントを外してほかのマスへ移った後の場合", () => {
    const removed = pressCells(session, [3, 5, 3, 4]);
    const returned = undoTentsSession(undoTentsSession(removed));

    test("待ったでテントが戻っても、外した数を減らさないこと", () => {
      const result = getTentsSessionRemovedTentCount(returned);

      expect(returned.puzzleState[3]).toBe("tent");
      expect(result).toBe(1);
    });

    test("待ったで戻した同じテントをまた外しても、数え直さないこと", () => {
      const result = getTentsSessionRemovedTentCount(
        pressCells(returned, [3, 4]),
      );

      expect(result).toBe(1);
    });
  });

  describe("2つのテントを続けて外し、2つ目のマスをまだ押している場合", () => {
    const removing = pressCells(session, [3, 5, 4, 4, 3, 5]);

    test("待ったのたびに数を変えず、離れたマスのテントだけを数え続けること", () => {
      const undoneOnce = undoTentsSession(removing);
      const undoneTwice = undoTentsSession(undoneOnce);

      const counts = [removing, undoneOnce, undoneTwice].map(
        getTentsSessionRemovedTentCount,
      );

      expect([undoneTwice.puzzleState[3], undoneTwice.puzzleState[5]]).toEqual([
        "tent",
        "tent",
      ]);
      expect(counts).toEqual([1, 1, 1]);
    });
  });

  describe("張ったテントを、ほかのマスを押した後で待ったで消した場合", () => {
    const placed = pressCells(session, [3, 5]);

    test("押して外したのと同じく、外したテントに数えること", () => {
      const result = undoTentsSession(undoTentsSession(placed));

      expect(result.puzzleState[3]).toBeNull();
      expect(getTentsSessionRemovedTentCount(result)).toBe(1);
    });
  });

  describe("張った直後に待ったで消した場合", () => {
    test("押し間違いの直しとして、外したテントに数えないこと", () => {
      const result = undoTentsSession(pressCells(session, [3]));

      expect(result.puzzleState[3]).toBeNull();
      expect(getTentsSessionRemovedTentCount(result)).toBe(0);
    });
  });

  describe("戻せる操作が無い場合", () => {
    test("何も変えないこと", () => {
      const result = undoTentsSession(session);

      expect(result).toBe(session);
    });
  });
});

describe("canUndoTentsSession", () => {
  const cases = [
    ["何も置いていない", session, false],
    ["テントを張った", pressCells(session, [3]), true],
    [
      "テントを張ってすぐ同じマスを押して外した",
      pressCells(session, [3, 3]),
      false,
    ],
    ["クリアした", pressCells(session, solvingCells), false],
  ] as const;

  test.each(cases)("%s 盤面の待ったの可否を返すこと", (_, target, expected) => {
    const result = canUndoTentsSession(target);

    expect(result).toBe(expected);
  });
});

describe("restartTentsSession", () => {
  describe("テントと張らない印を置いた後の場合", () => {
    const placed = pressCells(markCell(pressCells(session, [3]), 4), [5]);

    test("何も置いていない盤面へ戻し、盤面を戻した回数を数え、待ったの履歴を消すこと", () => {
      const result = restartTentsSession(placed);

      expect(result.puzzleState).toEqual(Array(9).fill(null));
      expect(result.restartCount).toBe(1);
      expect(result.history).toEqual([]);
    });

    test("張っていたテントを、押している途中のマスのテントも含めて外したテントに数え、押した回数を引き継ぐこと", () => {
      const result = restartTentsSession(placed);

      expect(getTentsSessionRemovedTentCount(result)).toBe(2);
      expect(result.inputCount).toBe(3);
    });
  });

  describe("何も置いていない場合", () => {
    test("何も変えず回数も数えないこと", () => {
      const result = restartTentsSession(session);

      expect(result).toBe(session);
    });
  });
});

describe("canRestartTentsSession", () => {
  const cases = [
    ["何も置いていない", session, false],
    ["張らない印だけを付けた", markCell(session, 3), true],
    ["クリアした", pressCells(session, solvingCells), false],
  ] as const;

  test.each(cases)("%s 盤面を戻せるかを返すこと", (_, target, expected) => {
    const result = canRestartTentsSession(target);

    expect(result).toBe(expected);
  });
});

describe("getTentsSessionResult", () => {
  describe("クリアした場合", () => {
    const cleared = pressCells(
      undoTentsSession(pressCells(session, [3])),
      solvingCells,
      5_100,
    );

    test("クリア時刻までの事実を返すこと", () => {
      const result = getTentsSessionResult(cleared);

      expect(result).toEqual({
        elapsedMs: 5_000,
        removedTentCount: 0,
        alreadyPitchedRemovedTentCount: 0,
        restartCount: 0,
        undoCount: 1,
        inputCount: 3,
      });
    });
  });

  describe("プレイ中の場合", () => {
    test("結果を返さないこと", () => {
      const result = getTentsSessionResult(session);

      expect(result).toBeNull();
    });
  });
});

describe("getTentsSessionBoardView", () => {
  const placed = markCell(pressCells(session, [1, 2]), 6);

  test("1本の木にしか接しない2つのテントに、同じ木の違反を付けること", () => {
    const { cells } = getTentsSessionBoardView(pressCells(session, [6, 8]));

    expect(cells.map(({ violations }) => violations)).toEqual([
      ["unpairable"],
      [],
      [],
      [],
      [],
      [],
      ["same-tree"],
      [],
      ["same-tree"],
    ]);
  });

  test("マスの置き方と破った決まり、外の数字との比べを返すこと", () => {
    const result = getTentsSessionBoardView(placed);

    expect(result).toEqual({
      size: 3,
      cells: [
        { square: "tree", placement: null, violations: [] },
        { square: "ground", placement: "tent", violations: ["touching"] },
        {
          square: "ground",
          placement: "tent",
          violations: ["touching", "treeless"],
        },
        { square: "ground", placement: null, violations: [] },
        { square: "ground", placement: null, violations: [] },
        { square: "ground", placement: null, violations: [] },
        { square: "ground", placement: "grass", violations: [] },
        { square: "tree", placement: null, violations: ["unpairable"] },
        { square: "ground", placement: null, violations: [] },
      ],
      rows: [
        { tentCount: 1, state: "over" },
        { tentCount: 0, state: "exact" },
        { tentCount: 1, state: "short" },
      ],
      columns: [
        { tentCount: 1, state: "short" },
        { tentCount: 1, state: "exact" },
        { tentCount: 0, state: "over" },
      ],
    });
  });
});
