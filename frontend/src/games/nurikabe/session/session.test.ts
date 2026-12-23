import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import {
  cancelNurikabeSessionStroke,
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
    operatedAt,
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
  return endNurikabeSessionStroke(extended, operatedAt);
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
      1_000,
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

  describe("海か印からなぞり始めた場合", () => {
    const board = tapAll(initial, [
      [3, 0],
      [1, slowly],
      [1, slowly + 1],
    ]);

    const cases = [
      ["海から空白", [3, 4, 5], "N+.###N.N", 1],
      ["海から印", [3, 0, 1], "N+.#..N.N", 0],
      ["印から空白", [1, 2], "N++#..N.N", 1],
      ["印から海", [1, 0, 3], "N+.#..N.N", 0],
    ] as const;

    test.each(cases)(
      "%sへなぞると、通った空白だけを始めのマスと同じ状態にし、海も印も消さないこと",
      (_, cellIndices, expected, strokeCount) => {
        const session = drag(board, cellIndices, 5_000);

        expect(readCells(session)).toBe(expected);
        expect(getNurikabeSessionSeaErasureCount(session)).toBe(0);
        expect(session.strokeCount - board.strokeCount).toBe(strokeCount);
        expect(session.history.length - board.history.length).toBe(strokeCount);
      },
    );
  });
});

describe("cancelNurikabeSessionStroke", () => {
  const painted = tap(initial, 1, 0);
  const pressing = startNurikabeSessionStroke(painted, 1, "forward", slowly);

  test("押した海を離す前にやめると、海のまま残し、操作に数えないこと", () => {
    const session = cancelNurikabeSessionStroke(pressing);

    expect(readCells(session)).toBe(readCells(painted));
    expect(session.stroke).toBeNull();
    expect(session.strokeCount).toBe(painted.strokeCount);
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

  describe("海を押して印にした後の場合", () => {
    const painted = drag(initial, [3, 4, 5], 0);
    const erased = tap(painted, 3, slowly);

    test("消した海を数え直し、押す前の数に戻すこと", () => {
      const session = undoNurikabeSession(erased);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(readCells(painted));
      expect(seaErasureCount).toBe(0);
    });
  });

  const repeatedPressCases = [
    [
      "空白から印へ間合いの内に続けて押した",
      [
        [1, 0],
        [1, quickly],
      ],
      ".",
      0,
    ],
    [
      "空白から海、印と間合いを過ぎてから押した",
      [
        [1, 0],
        [1, slowly],
      ],
      "#",
      0,
    ],
    [
      "空白を海にして、間合いを過ぎてから印と空白へ続けて押した",
      [
        [1, 0],
        [1, slowly],
        [1, slowly + quickly],
      ],
      "#",
      0,
    ],
    [
      "空白へ一巡するまで続けて押し、さらに続けて海にした",
      [
        [1, 0],
        [1, 1],
        [1, 2],
        [1, 3],
      ],
      ".",
      1,
    ],
  ] as const;

  test.each(repeatedPressCases)(
    "%s盤面を1回取り消すと、続けて押し始める前の状態に戻し、海を消したマスを数え直すこと",
    (_, presses, expectedCell, expectedCount) => {
      const session = undoNurikabeSession(tapAll(initial, presses));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(`N${expectedCell}....N.N`);
      expect(seaErasureCount).toBe(expectedCount);
    },
  );

  test("続けて押して元の空白に戻したマスの前の操作を、1回で取り消すこと", () => {
    const session = undoNurikabeSession(
      tapAll(initial, [
        [2, 0],
        [1, slowly],
        [1, slowly + 1],
        [1, slowly + 2],
      ]),
    );

    expect(readCells(session)).toBe("N.....N.N");
  });

  test("間合いの内に同じ海からなぞったときは、なぞりだけを取り消すこと", () => {
    const session = undoNurikabeSession(
      drag(tap(initial, 3, 0), [3, 4, 5], quickly),
    );

    expect(readCells(session)).toBe("N..#..N.N");
  });

  describe("別々に塗った海がある場合", () => {
    const painted = tapAll(drag(initial, [3, 4, 5], 0), [
      [1, 1_000],
      [2, 2_000],
    ]);

    test("続けて取り消すと、取り消すたびに消えた海を足し合わせること", () => {
      const session = undoNurikabeSession(undoNurikabeSession(painted));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe("N..###N.N");
      expect(seaErasureCount).toBe(2);
    });

    test("すべて取り消したときの消した海を、盤面を戻したときと同じ数にすること", () => {
      const undone = painted.history.reduce(undoNurikabeSession, painted);
      const undoneCount = getNurikabeSessionSeaErasureCount(undone);
      const restartedCount = getNurikabeSessionSeaErasureCount(
        restartNurikabeSession(painted),
      );

      expect(readCells(undone)).toBe("N.....N.N");
      expect(undoneCount).toBe(restartedCount);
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
      "空白から印へ間合いの内に押し始めて、間合いを過ぎてから離した",
      0,
      endNurikabeSessionStroke(
        startNurikabeSessionStroke(tap(initial, 1, 0), 1, "forward", quickly),
        quickly * 3,
      ),
    ],
    [
      "空白からなぞって海にした始めのマスを、すぐに押して印にした",
      1,
      tap(drag(initial, [3, 4, 5], 0), 3, 100),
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

  test("空白を島とみなしてルールを満たした時刻でクリアにすること", () => {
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

describe("海を押して印にするとルールを満たす盤面の場合", () => {
  // 2 の右も海にした盤面で、2 の右を海から印にすると解き終える。
  const almostSolved = tapAll(
    initial,
    [1, ...answerSeaCells].map((cellIndex, index) => [
      cellIndex,
      index * 1_000,
    ]),
  );
  const pressing = startNurikabeSessionStroke(
    almostSolved,
    1,
    "forward",
    9_000,
  );

  test("離した時刻でクリアにすること", () => {
    const session = endNurikabeSessionStroke(pressing, 9_100);

    expect(pressing.status).toBe("playing");
    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(9_100);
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

    test("ちょうどの広さで閉じた島の数字だけを閉じた島とし、違反を示さないこと", () => {
      const views = getNurikabeSessionCellViews(session, 10_000);

      expect(listViolatingCells(views)).toEqual([]);
      expect(
        views.flatMap(({ closesIsland }, cellIndex) =>
          closesIsland ? [cellIndex] : [],
        ),
      ).toEqual([0]);
      expect(views[6]).toEqual({
        cell: "island",
        clue: 1,
        violating: false,
        closesIsland: false,
      });
    });
  });

  test("閉じた島の中を海にすると、続けて押す間合いの間も、数の足りない島の数字を閉じた島としないこと", () => {
    const session = tapAll(initial, [
      [2, 0],
      [3, 1_000],
      [4, 2_000],
      [5, 3_000],
      [1, 10_000],
    ]);

    const views = getNurikabeSessionCellViews(session, 10_100);

    expect(views[0]?.closesIsland).toBe(false);
  });

  describe("空白から海にしたマスでルールに反した場合", () => {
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
    [
      "空白を海にしたマスを、続けて押している",
      3_000 + quickly * 2,
      startNurikabeSessionStroke(
        tap(initial, 1, 3_000),
        1,
        "forward",
        3_000 + quickly,
      ),
    ],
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
