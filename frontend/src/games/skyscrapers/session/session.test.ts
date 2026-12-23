import type { SkyscrapersProblem } from "@/games/skyscrapers/problem/problem";
import { parseSkyscrapersBoard } from "@/games/skyscrapers/puzzle/board";
import {
  canInputSkyscrapersSessionHeight,
  canRestartSkyscrapersSession,
  canUndoSkyscrapersSession,
  clearSkyscrapersSessionLot,
  countSkyscrapersSessionRetractions,
  createSkyscrapersSession,
  getSkyscrapersSessionResult,
  inputSkyscrapersSessionHeight,
  restartSkyscrapersSession,
  type SkyscrapersInputMode,
  type SkyscrapersSession,
  selectSkyscrapersSessionCell,
  toggleSkyscrapersSessionViewpoint,
  undoSkyscrapersSession,
} from "@/games/skyscrapers/session/session";

/**
 * ```text
 * 1  3 1 2  .
 * 3  1 2 3  .
 * .  2 3 1  2
 * ```
 */
const problem: SkyscrapersProblem = {
  board: parseSkyscrapersBoard("103002000000"),
};
const solution = [3, 1, 2, 1, 2, 3, 2, 3, 1] as const;

const initial = createSkyscrapersSession(problem, 1_000);

type Step =
  | readonly [cellIndex: number, height: number]
  | "undo"
  | "restart"
  | { select: number };

/** 高さは、マスを選んでから押す。 */
function perform(
  session: SkyscrapersSession,
  steps: readonly Step[],
  inputMode: SkyscrapersInputMode = "building",
): SkyscrapersSession {
  return steps.reduce<SkyscrapersSession>((current, step) => {
    if (step === "undo") {
      return undoSkyscrapersSession(current);
    }
    if (step === "restart") {
      return restartSkyscrapersSession(current);
    }
    if ("select" in step) {
      return selectSkyscrapersSessionCell(current, step.select);
    }
    const [cellIndex, height] = step;
    return inputSkyscrapersSessionHeight(
      selectSkyscrapersSessionCell(current, cellIndex),
      inputMode,
      height,
      5_000,
    ).session;
  }, session);
}

const solvingSteps = solution.map(
  (height, cellIndex): Step => [cellIndex, height],
);

describe("inputSkyscrapersSessionHeight", () => {
  const selected = selectSkyscrapersSessionCell(initial, 4);

  const built = { cellIndex: 4, type: "built", buildingHeight: 2 };
  const demolished = { cellIndex: 4, type: "demolished", buildingHeight: 2 };
  const changeCases = [
    ["空き地に建てる", selected, "building", 2, built],
    ["別の高さに変える", perform(initial, [[4, 1]]), "building", 2, built],
    ["同じ高さで消す", perform(initial, [[4, 2]]), "building", 2, demolished],
    ["メモを書く", selected, "memo", 2, { cellIndex: 4, type: "memo-written" }],
    [
      "メモを消す",
      perform(initial, [[4, 2]], "memo"),
      "memo",
      2,
      { cellIndex: 4, type: "memo-erased" },
    ],
    ["マスを選んでいない", initial, "building", 2, null],
    ["ビルのあるマスのメモ", perform(initial, [[4, 2]]), "memo", 1, null],
  ] as const;

  test.each(changeCases)(
    "%s 操作でマスに起きたことを返すこと",
    (_, session, inputMode, height, expected) => {
      const result = inputSkyscrapersSessionHeight(
        session,
        inputMode,
        height,
        2_000,
      );

      expect(result.change).toEqual(expected);
    },
  );

  test("受け付けない操作では、受け取った session をそのまま返すこと", () => {
    const result = inputSkyscrapersSessionHeight(initial, "building", 2, 2_000);

    expect(result.session).toBe(initial);
  });

  describe("答えのとおりに全部建てた場合", () => {
    const cleared = perform(initial, solvingSteps);

    test("クリアして、選びを外し、終了時刻を記録すること", () => {
      const { status, clearedAt, selectedCellIndex } = cleared;

      expect(status).toBe("cleared");
      expect(clearedAt).toBe(5_000);
      expect(selectedCellIndex).toBeNull();
    });

    test("その後の操作を受け付けないこと", () => {
      const results = [
        selectSkyscrapersSessionCell(cleared, 0),
        undoSkyscrapersSession(cleared),
        restartSkyscrapersSession(cleared),
        toggleSkyscrapersSessionViewpoint(cleared, { side: "left", index: 0 }),
      ];

      expect(results.every((session) => session === cleared)).toBe(true);
    });
  });
});

describe("clearSkyscrapersSessionLot", () => {
  test("選んだマスのビルを消すこと", () => {
    const result = clearSkyscrapersSessionLot(
      perform(initial, [[4, 2]]),
      2_000,
    );

    expect(result.change?.type).toBe("demolished");
    expect(result.session.puzzleState).toEqual(initial.puzzleState);
  });
});

describe("canInputSkyscrapersSessionHeight", () => {
  const built = perform(initial, [[4, 2]]);
  const cases = [
    ["マスを選んでいない", initial, "building", false],
    ["ビルのあるマスを選んだ", built, "building", true],
    ["メモのままビルのあるマスを選んだ", built, "memo", false],
    [
      "メモのまま空き地を選んだ",
      selectSkyscrapersSessionCell(initial, 4),
      "memo",
      true,
    ],
  ] as const;

  test.each(cases)(
    "%s ときに高さを押せるかを返すこと",
    (_, session, inputMode, expected) => {
      const result = canInputSkyscrapersSessionHeight(session, inputMode);

      expect(result).toBe(expected);
    },
  );
});

describe("toggleSkyscrapersSessionViewpoint", () => {
  const viewpoint = { side: "left", index: 1 } as const;
  const viewed = toggleSkyscrapersSessionViewpoint(
    selectSkyscrapersSessionCell(initial, 0),
    viewpoint,
  );

  test("見る所を決め、選んでいるマスは外さないこと", () => {
    const { viewpoint: current, selectedCellIndex } = viewed;

    expect(current).toEqual(viewpoint);
    expect(selectedCellIndex).toBe(0);
  });

  test("同じ数字をもう一度押すと見るのをやめること", () => {
    const result = toggleSkyscrapersSessionViewpoint(viewed, viewpoint);

    expect(result.viewpoint).toBeNull();
  });

  const selectionCases = [
    ["見ている行のマスを選んでも見続ける", 4, viewpoint],
    ["見ている行の外のマスを選ぶと見るのをやめる", 7, null],
  ] as const;

  test.each(selectionCases)("%s こと", (_, cellIndex, expected) => {
    const result = selectSkyscrapersSessionCell(viewed, cellIndex);

    expect(result.viewpoint).toEqual(expected);
  });
});

describe("undoSkyscrapersSession", () => {
  const before = perform(initial, [[0, 3]]);
  const played = perform(initial, [[0, 3], [1, 2], { select: 5 }]);

  test("直前の1手だけを戻して回数を数えること", () => {
    const result = undoSkyscrapersSession(perform(before, [[1, 2]]));

    expect(result.puzzleState).toEqual(before.puzzleState);
    expect(result.undoCount).toBe(1);
  });

  const selectionCases = [
    ["1回", ["undo"], 1],
    ["続けて2回", ["undo", "undo"], 0],
  ] as const;

  test.each(selectionCases)(
    "%s 戻すと、選びを、最後に戻したマスへ移すこと",
    (_, steps, expected) => {
      const { selectedCellIndex } = perform(played, steps);

      expect(selectedCellIndex).toBe(expected);
    },
  );

  test("戻す手が無ければ何もしないこと", () => {
    const result = undoSkyscrapersSession(initial);
    const undoable = canUndoSkyscrapersSession(result);

    expect(result).toBe(initial);
    expect(undoable).toBe(false);
  });
});

describe("restartSkyscrapersSession", () => {
  const played = perform(perform(initial, [[0, 3]]), [[1, 2]], "memo");

  test("ビルとメモと待ったの履歴を消し、開始時刻は保つこと", () => {
    const result = restartSkyscrapersSession(played);
    const undoable = canUndoSkyscrapersSession(result);

    expect(result.puzzleState).toEqual(initial.puzzleState);
    expect(undoable).toBe(false);
    expect(result.startedAt).toBe(1_000);
    expect(result.restartCount).toBe(1);
  });

  test("何も無い街では何もせず、回数も数えないこと", () => {
    const result = restartSkyscrapersSession(initial);
    const restartable = canRestartSkyscrapersSession(initial);

    expect(result).toBe(initial);
    expect(restartable).toBe(false);
  });
});

describe("countSkyscrapersSessionRetractions", () => {
  const cases = [
    [
      "建てただけ",
      [
        [0, 3],
        [1, 1],
      ],
      0,
    ],
    [
      "同じマスの中で高さを変えた",
      [
        [0, 1],
        [0, 2],
        [0, 3],
      ],
      0,
    ],
    ["同じマスの中で建ててすぐ待った", [[0, 1], "undo"], 0],
    ["ほかのマスを選んでから戻って変えた", [[0, 1], { select: 1 }, [0, 3]], 1],
    [
      "戻って変えた後に続けて変えた",
      [
        [0, 1],
        [1, 1],
        [0, 2],
        [0, 3],
      ],
      1,
    ],
    [
      "戻って変えた後に元の高さへ直した",
      [
        [0, 1],
        [1, 1],
        [0, 2],
        [0, 1],
      ],
      0,
    ],
    [
      "戻って同じ高さを押して消した",
      [
        [0, 1],
        [1, 1],
        [0, 1],
      ],
      1,
    ],
    [
      "待ったを続けて前のマスのビルまで消した",
      [[0, 1], [1, 1], "undo", "undo"],
      1,
    ],
    [
      "ほかのマスを選んでから待ったで消した",
      [[0, 1], { select: 5 }, "undo"],
      1,
    ],
    [
      "待ったで消したビルを、そのまま同じ高さで建て直した",
      [[0, 1], { select: 5 }, "undo", [0, 1]],
      0,
    ],
    ["盤面を戻して2棟を消した", [[0, 1], [1, 2], "restart"], 2],
    ["盤面を戻した後に建てた", [[0, 1], "restart", [0, 3]], 1],
  ] as const satisfies readonly (readonly [string, readonly Step[], number])[];

  test.each(cases)("%s ときの建て直しの数を返すこと", (_, steps, expected) => {
    const result = countSkyscrapersSessionRetractions(perform(initial, steps));

    expect(result).toBe(expected);
  });

  const memoOnly = perform(initial, [[0, 1], [1, 1], [0, 1], "undo"], "memo");

  test("メモの操作を数えないこと", () => {
    const result = countSkyscrapersSessionRetractions(memoOnly);

    expect(result).toBe(0);
  });
});

describe("SkyscrapersSession の heightChanges", () => {
  test("続けて消したビルの間に何も建てなかったことが分かる順で残すこと", () => {
    const { heightChanges } = perform(initial, [
      [0, 1],
      [1, 2],
      [0, 1],
      [1, 2],
      [2, 3],
      { select: 3 },
    ]);

    expect(heightChanges).toEqual([
      { cellIndex: 0, before: null, after: 1 },
      { cellIndex: 1, before: null, after: 2 },
      { cellIndex: 0, before: 1, after: null },
      { cellIndex: 1, before: 2, after: null },
      { cellIndex: 2, before: null, after: 3 },
    ]);
  });
});

describe("getSkyscrapersSessionResult", () => {
  test("クリアまでの時間と建て直しの数を返すこと", () => {
    const cleared = perform(initial, [
      [0, 1],
      ...solvingSteps.slice(1),
      [0, 3],
    ]);

    const result = getSkyscrapersSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 4_000,
      retractionCount: 1,
      undoCount: 0,
      restartCount: 0,
    });
  });

  test("クリアの前は null を返すこと", () => {
    const result = getSkyscrapersSessionResult(initial);

    expect(result).toBeNull();
  });
});
