import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import {
  canRestartNurikabeSession,
  canUndoNurikabeSession,
  createNurikabeSession,
  endNurikabeSessionStroke,
  extendNurikabeSessionStroke,
  getNurikabeSessionCellViews,
  getNurikabeSessionNoticeHeldUntil,
  getNurikabeSessionResult,
  getNurikabeSessionSeaErasureCount,
  NURIKABE_CONSECUTIVE_PRESS_MS,
  type NurikabeSession,
  restartNurikabeSession,
  startNurikabeSessionStroke,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";

// 答えは「2 + #」「# # #」「1 # 1」の3行。
const problem = parseNurikabeClueRows(["2..", "...", "1.1"]);
const answerSeaCells = [2, 3, 4, 5, 7];

// 続けて押したとみなす間合いの内と外で、次に押すまでの長さ。
const quickly = NURIKABE_CONSECUTIVE_PRESS_MS;
const slowly = NURIKABE_CONSECUTIVE_PRESS_MS + 1;

type Press = readonly [cellIndex: number, operatedAt: number];

function tap(
  session: NurikabeSession,
  cellIndex: number,
  operatedAt: number,
): NurikabeSession {
  return endNurikabeSessionStroke(
    startNurikabeSessionStroke(session, cellIndex, "forward", operatedAt),
  );
}

function tapAll(
  session: NurikabeSession,
  presses: readonly Press[],
): NurikabeSession {
  return presses.reduce(
    (current, [cellIndex, operatedAt]) => tap(current, cellIndex, operatedAt),
    session,
  );
}

function drag(
  session: NurikabeSession,
  cellIndices: readonly number[],
  operatedAt: number,
): NurikabeSession {
  const [first, ...rest] = cellIndices;
  if (first === undefined) {
    return session;
  }
  const started = startNurikabeSessionStroke(
    session,
    first,
    "forward",
    operatedAt,
  );
  const extended = rest.reduce(
    (current, cellIndex) =>
      extendNurikabeSessionStroke(current, cellIndex, operatedAt),
    started,
  );
  return endNurikabeSessionStroke(extended);
}

function readCells(session: NurikabeSession): string {
  const notation = { blank: ".", sea: "#", island: "+" } as const;
  return session.puzzleState.cells
    .map((cell, cellIndex) =>
      problem.clues[cellIndex] === null ? notation[cell] : "N",
    )
    .join("");
}

function listViolatingCells(
  views: ReturnType<typeof getNurikabeSessionCellViews>,
) {
  return views.flatMap(({ violating }, cellIndex) =>
    violating ? [cellIndex] : [],
  );
}

const initial = createNurikabeSession(problem, 0);

describe("startNurikabeSessionStroke", () => {
  const cycleCases = [
    [1, "N#....N.N"],
    [2, "N+....N.N"],
    [3, "N.....N.N"],
  ] as const;

  test.each(cycleCases)(
    "押したマスを %i 回押すと、空白→海→印→空白 の順に巡って %s になること",
    (count, expected) => {
      const session = tapAll(
        initial,
        Array.from({ length: count }, (_, index) => [1, index * slowly]),
      );

      expect(readCells(session)).toBe(expected);
    },
  );

  test("逆の向きに押すと、逆の順に巡らせること", () => {
    const session = endNurikabeSessionStroke(
      startNurikabeSessionStroke(initial, 1, "backward", 1_000),
    );

    expect(readCells(session)).toBe("N+....N.N");
  });

  test("数字のマスを押しても、盤面も押した回数も変えないこと", () => {
    const session = startNurikabeSessionStroke(initial, 0, "forward", 1_000);

    expect(session).toBe(initial);
  });
});

describe("extendNurikabeSessionStroke", () => {
  describe("印を付けたマスを通ってなぞった場合", () => {
    const markedIsland = tapAll(initial, [
      [4, 0],
      [4, quickly],
    ]);

    test("押す前と同じ空白のマスだけを海に塗り、印と数字は変えないこと", () => {
      const session = drag(markedIsland, [3, 4, 5], 5_000);

      expect(readCells(session)).toBe("N..#+#N.N");
    });

    test("なぞりを1回の操作として数えること", () => {
      const session = drag(markedIsland, [3, 4, 5], 5_000);

      expect(session.strokeCount - markedIsland.strokeCount).toBe(1);
    });
  });
});

describe("undoNurikabeSession", () => {
  describe("なぞった後の場合", () => {
    const dragged = drag(tap(initial, 1, 0), [3, 4, 5], 5_000);

    test("なぞり全体を1回で取り消すこと", () => {
      const session = undoNurikabeSession(dragged);

      expect(readCells(session)).toBe("N#....N.N");
      expect(session.undoCount).toBe(1);
    });

    test("取り消して消えた海を、海を消したマスとして数えること", () => {
      const session = undoNurikabeSession(dragged);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(seaErasureCount).toBe(3);
    });
  });

  describe("海をなぞって印にした後の場合", () => {
    const painted = drag(initial, [3, 4, 5], 0);
    const erased = drag(painted, [3, 4], 100);

    test("なぞりで消した海を数え直し、なぞる前の数に戻すこと", () => {
      const session = undoNurikabeSession(erased);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(readCells(painted));
      expect(seaErasureCount).toBe(0);
    });
  });

  describe("空白から印へ続けて押した後の場合", () => {
    const marked = tapAll(initial, [
      [1, 0],
      [1, quickly],
    ]);

    test("印にした押しを取り消して海に戻しても、海を消したマスと数えないこと", () => {
      const session = undoNurikabeSession(marked);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe("N#....N.N");
      expect(seaErasureCount).toBe(0);
    });
  });

  describe("操作していない場合", () => {
    test("取り消せないこと", () => {
      const undoable = canUndoNurikabeSession(initial);

      expect(undoable).toBe(false);
    });
  });
});

describe("getNurikabeSessionSeaErasureCount", () => {
  const cases = [
    [
      "空白から印へ間合いの内に続けて押した",
      0,
      tapAll(initial, [
        [1, 0],
        [1, quickly],
      ]),
    ],
    [
      "空白から印へ間合いの内に続けて押して、空白へ戻した",
      0,
      tapAll(initial, [
        [1, 0],
        [1, quickly],
        [1, quickly * 2],
      ]),
    ],
    [
      "空白を海にして、間合いを過ぎてから印にした",
      1,
      tapAll(initial, [
        [1, 0],
        [1, slowly],
      ]),
    ],
    [
      "海にしてほかのマスを押した後に、戻って印にした",
      1,
      tapAll(initial, [
        [1, 0],
        [2, 100],
        [1, 200],
      ]),
    ],
    [
      "なぞって海にしたマスから、海をなぞって印にした",
      2,
      drag(drag(initial, [3, 4, 5], 0), [3, 4], 100),
    ],
  ] as const;

  test.each(cases)(
    "%s盤面で、海を消したマスを %i と数えること",
    (_, expected, session) => {
      const count = getNurikabeSessionSeaErasureCount(session);

      expect(count).toBe(expected);
    },
  );
});

describe("restartNurikabeSession", () => {
  const painted = drag(initial, [3, 4, 5], 0);

  test("盤面を初期状態へ戻し、回数と経過の起点を引き継ぐこと", () => {
    const session = restartNurikabeSession(painted);

    expect(readCells(session)).toBe("N.....N.N");
    expect(session.restartCount).toBe(1);
    expect(session.strokeCount).toBe(1);
    expect(session.startedAt).toBe(0);
  });

  test("戻して消えた海を、海を消したマスとして数えること", () => {
    const session = restartNurikabeSession(painted);
    const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

    expect(seaErasureCount).toBe(3);
  });

  test("戻した後は待ったで戻せないこと", () => {
    const session = restartNurikabeSession(painted);
    const undoable = canUndoNurikabeSession(session);

    expect(undoable).toBe(false);
  });

  test("初期状態の盤面では戻さず、同じ session を返すこと", () => {
    const session = restartNurikabeSession(initial);

    expect(session).toBe(initial);
  });
});

describe("canRestartNurikabeSession", () => {
  test("初期状態の盤面では戻せないこと", () => {
    const restartable = canRestartNurikabeSession(initial);

    expect(restartable).toBe(false);
  });
});

describe("答えの海を塗り終えた場合", () => {
  const solved = tapAll(
    initial,
    answerSeaCells.map((cellIndex, index) => [
      cellIndex,
      5_000 + index * 1_000,
    ]),
  );

  test("空白を島とみなして決まりを満たした時刻でクリアにすること", () => {
    const result = getNurikabeSessionResult(solved);

    expect(solved.status).toBe("cleared");
    expect(result).toEqual({
      elapsedMs: 9_000,
      seaErasureCount: 0,
      restartCount: 0,
      undoCount: 0,
      strokeCount: 5,
    });
  });

  test("クリアした後は盤面を変えないこと", () => {
    const session = tap(solved, 1, 10_000);

    expect(session).toBe(solved);
  });
});

describe("getNurikabeSessionResult", () => {
  const playing = tap(initial, 2, 0);

  test("クリアするまでは結果を返さないこと", () => {
    const result = getNurikabeSessionResult(playing);

    expect(result).toBeNull();
  });
});

describe("getNurikabeSessionCellViews", () => {
  describe("海と端で閉じた島がある場合", () => {
    const session = tapAll(initial, [
      [2, 0],
      [3, 1_000],
      [4, 2_000],
      [5, 3_000],
    ]);

    test("ちょうどの広さで閉じた島の数字だけを薄くし、違反を示さないこと", () => {
      const views = getNurikabeSessionCellViews(session, 10_000);

      expect(listViolatingCells(views)).toEqual([]);
      expect(
        views.flatMap(({ settled }, cellIndex) => (settled ? [cellIndex] : [])),
      ).toEqual([0]);
      expect(views[6]).toEqual({
        cell: "island",
        clue: 1,
        violating: false,
        settled: false,
      });
    });
  });

  describe("空白から海にしたマスで決まりに反した場合", () => {
    // 2 の右の 1 を最後に海にして、2 を1マスに閉じ込める。
    const session = tapAll(initial, [
      [3, 0],
      [4, 1_000],
      [7, 2_000],
      [1, 3_000],
    ]);

    test("続けて押す間合いが明けるまで、そのマスによる知らせを控えること", () => {
      const views = getNurikabeSessionCellViews(session, 3_000 + quickly - 1);

      expect(listViolatingCells(views)).toEqual([]);
    });

    test("間合いが明けたら知らせを出すこと", () => {
      const views = getNurikabeSessionCellViews(session, 3_000 + quickly);

      expect(listViolatingCells(views)).toEqual([0]);
    });
  });
});

describe("getNurikabeSessionNoticeHeldUntil", () => {
  const cases = [
    ["空白を押して海にした", 3_000 + quickly, tap(initial, 1, 3_000)],
    ["なぞって海にした", null, drag(initial, [3, 4], 3_000)],
    [
      "印から空白・海へ続けて押した",
      null,
      tapAll(initial, [
        [1, 0],
        [1, quickly],
        [1, 3_000],
        [1, 3_000 + quickly],
      ]),
    ],
  ] as const;

  test.each(cases)(
    "%s盤面で、知らせを控える間合いが明ける時刻を %s とすること",
    (_, expected, session) => {
      const heldUntil = getNurikabeSessionNoticeHeldUntil(session);

      expect(heldUntil).toBe(expected);
    },
  );
});
