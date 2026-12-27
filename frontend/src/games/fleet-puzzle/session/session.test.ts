import type { FleetPuzzleProblem } from "@/games/fleet-puzzle/problem/problem";
import {
  type FleetPuzzlePlacedMark,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  canRestartFleetPuzzleSession,
  canUndoFleetPuzzleSession,
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  fillFleetPuzzleSessionLineWater,
  getFleetPuzzleSessionResult,
  getFleetPuzzleSessionRetractedShipCount,
  paintFleetPuzzleSessionStroke,
  restartFleetPuzzleSession,
  undoFleetPuzzleSession,
} from "@/games/fleet-puzzle/session/session";

function drag(
  cellIndices: readonly number[],
  mark: FleetPuzzlePlacedMark = "ship",
): FleetPuzzleStroke {
  return { mark, cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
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
  mark: FleetPuzzlePlacedMark = "ship",
): FleetPuzzleSession {
  return cellIndices.reduce(
    (pressed, cellIndex) =>
      paintFleetPuzzleSessionStroke(
        pressed,
        createFleetPuzzlePress(cellIndex, mark),
        operatedAt,
      ),
    current,
  );
}

const beforeLast = pressCells(session, [1], 200);
const cleared = pressCells(beforeLast, [6], 5_100);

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
      createFleetPuzzlePress(0, "ship"),
      200,
    );

    expect(result).toBe(session);
  });

  describe("盤面が解けた場合", () => {
    const withSurplusShip = pressCells(session, [8, 1, 6], 200);
    const operations = [
      ["最後の船のマスを押した", beforeLast, createFleetPuzzlePress(6, "ship")],
      [
        "見えている船から最後のマスへなぞった",
        pressCells(session, [6], 200),
        drag([0, 1]),
      ],
      ["余分な船を消した", withSurplusShip, createFleetPuzzlePress(8, "ship")],
      [
        "余分な船を海に替えた",
        withSurplusShip,
        createFleetPuzzlePress(8, "water"),
      ],
    ] as const;

    test.each(operations)(
      "%s とき、その時刻ですぐクリアにすること",
      (_, before, stroke) => {
        const result = paintFleetPuzzleSessionStroke(before, stroke, 5_100);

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

  test("クリアした後は受け付けないこと", () => {
    const result = fillFleetPuzzleSessionLineWater(cleared, emptyRow);

    expect(result).toBe(cleared);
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
    const result = undoFleetPuzzleSession(operated);

    expect(result.puzzleState).toEqual(session.puzzleState);
    expect(result.undoCount).toBe(1);
    expect(result.inputCount).toBe(1);
  });

  test("戻せる操作が無ければ何も変えないこと", () => {
    const result = undoFleetPuzzleSession(session);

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
  const placed = pressCells(pressCells(session, [1], 200), [5], 200, "water");

  test("見えているマスだけの盤面へ戻し、回数を数え、待ったの履歴を消すこと", () => {
    const result = restartFleetPuzzleSession(placed);

    expect(result.puzzleState).toEqual(session.puzzleState);
    expect(result.restartCount).toBe(1);
    expect(result.inputCount).toBe(2);
    expect(result.history).toEqual([]);
  });

  test("何も置いていなければ何も変えないこと", () => {
    const result = restartFleetPuzzleSession(session);

    expect(result).toBe(session);
  });
});

describe("canRestartFleetPuzzleSession", () => {
  const cases = [
    ["見えているマスだけ", session, false],
    ["海だけを付けた", pressCells(session, [5], 200, "water"), true],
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

  function toStroke(
    mark: FleetPuzzlePlacedMark,
    cellIndices: readonly number[],
  ): FleetPuzzleStroke {
    return cellIndices.length === 1
      ? createFleetPuzzlePress(cellIndices[0] ?? 0, mark)
      : drag(cellIndices, mark);
  }

  function ship(...cellIndices: readonly number[]): FleetPuzzleStroke {
    return toStroke("ship", cellIndices);
  }

  function water(...cellIndices: readonly number[]): FleetPuzzleStroke {
    return toStroke("water", cellIndices);
  }

  function operate(
    ...strokes: readonly FleetPuzzleStroke[]
  ): FleetPuzzleSession {
    return strokes.reduce(
      (current, stroke) => paintFleetPuzzleSessionStroke(current, stroke, 200),
      wideSession,
    );
  }

  const cases = [
    ["置いてすぐに消した", [ship(12), ship(12)], 0],
    ["置いてすぐに海へ替えた", [ship(12), water(12)], 0],
    ["置いてすぐに、そこから海をなぞって替えた", [ship(12), water(12, 13)], 0],
    [
      "置いて、ほかのマスを押してから、そこから海をなぞって替えた",
      [ship(12), ship(24), water(12, 13)],
      1,
    ],
    ["なぞった船の端を、すぐに消して短くした", [ship(10, 11, 12), ship(12)], 0],
    [
      "置いて、ほかのマスを押してから戻って消した",
      [ship(12), ship(24), ship(12)],
      1,
    ],
    [
      "置いて、ほかのマスを押してから戻って海へ替えた",
      [ship(12), ship(24), water(12)],
      1,
    ],
    [
      "戻って消してから、続けて船に戻した",
      [ship(12), ship(24), ship(12), ship(12)],
      0,
    ],
    [
      "1マスずつ置いた1隻を、1マスずつ消した",
      [ship(10), ship(11), ship(12), ship(24), ship(10), ship(11), ship(12)],
      1,
    ],
    [
      "なぞって置いた1隻を、なぞって消した",
      [ship(10, 11, 12), ship(24), ship(10, 11, 12)],
      1,
    ],
    [
      "海をまたいだ1本のなぞりで置いた2隻を、それぞれ消した",
      [water(11), ship(10, 11, 12), ship(24), ship(10), ship(12), ship(20)],
      2,
    ],
    [
      "離れた2隻を、それぞれ消した",
      [ship(10), ship(12), ship(24), ship(10), ship(12)],
      2,
    ],
    [
      "見えている船から伸ばした先を消し、伸ばし直してまた消した",
      [ship(1), ship(24), ship(1), ship(5), ship(1), ship(20), ship(1)],
      2,
    ],
    ["海だけを付けて消した", [water(12), ship(24), water(12)], 0],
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
      const result = undoFleetPuzzleSession(operate(ship(10, 11, 12)));
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(count).toBe(0);
    });

    test("ほかの所を操作した後なら、押して消したのと同じく数えること", () => {
      const result = undoFleetPuzzleSession(
        undoFleetPuzzleSession(operate(ship(10, 11, 12), ship(24))),
      );
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(count).toBe(1);
    });
  });

  describe("消した船を待ったで戻した場合", () => {
    test("消した直後なら数えないこと", () => {
      const result = undoFleetPuzzleSession(
        operate(ship(12), ship(24), ship(12)),
      );
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(result.puzzleState[12]).toBe("ship");
      expect(count).toBe(0);
    });

    test("2隻とも戻してからまた消すと、1隻ずつ数えること", () => {
      const undone = Array.from({ length: 3 }).reduce<FleetPuzzleSession>(
        (current) => undoFleetPuzzleSession(current),
        operate(ship(10), ship(12), ship(24), ship(10), ship(12), ship(20)),
      );
      const again = pressCells(undone, [20, 10, 12], 400);

      const count = getFleetPuzzleSessionRetractedShipCount(again);

      expect(count).toBe(4);
    });

    test("ほかの所を操作した後なら、消した記録を残すこと", () => {
      const result = undoFleetPuzzleSession(
        undoFleetPuzzleSession(operate(ship(12), ship(24), ship(12), ship(20))),
      );
      const count = getFleetPuzzleSessionRetractedShipCount(result);

      expect(result.puzzleState[12]).toBe("ship");
      expect(count).toBe(1);
    });
  });

  describe("盤面を戻した場合", () => {
    const result = restartFleetPuzzleSession(
      operate(ship(10, 11, 12), ship(24), water(20)),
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
  const solved = pressCells(
    undoFleetPuzzleSession(pressCells(session, [4], 200)),
    [1, 6],
    5_100,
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
