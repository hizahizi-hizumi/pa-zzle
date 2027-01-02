import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import type { NurikabeInputMode } from "@/games/nurikabe/puzzle/transitions";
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
  inputMode?: NurikabeInputMode,
): NurikabeSession {
  return endNurikabeSessionStroke(
    startNurikabeSessionStroke(
      session,
      cellIndex,
      "primary",
      operatedAt,
      inputMode,
    ),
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
  inputMode?: NurikabeInputMode,
): NurikabeSession {
  const [first, ...rest] = cellIndices;
  if (first === undefined) {
    return session;
  }
  const started = startNurikabeSessionStroke(
    session,
    first,
    "primary",
    operatedAt,
    inputMode,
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
  const pressCases = [
    ["空白を押す", initial, "primary", "sea", "N#....N.N"],
    ["空白を右クリックする", initial, "secondary", "sea", "N+....N.N"],
    [
      "庭の印を付ける切り替えで壁を押す",
      tap(initial, 1, 0),
      "primary",
      "island",
      "N+....N.N",
    ],
  ] as const;

  test.each(pressCases)(
    "%s と、押したマスの姿を変えること",
    (_, before, button, inputMode, expected) => {
      const session = endNurikabeSessionStroke(
        startNurikabeSessionStroke(before, 1, button, slowly, inputMode),
        slowly,
      );

      expect(readCells(session)).toBe(expected);
    },
  );

  test("数字のマスを押しても、盤面も押した回数も変えないこと", () => {
    const session = startNurikabeSessionStroke(initial, 0, "primary", 1_000);

    expect(session).toBe(initial);
  });
});

describe("extendNurikabeSessionStroke", () => {
  describe("印を付けたマスを通ってなぞった場合", () => {
    const markedIsland = tap(initial, 4, 0, "island");

    test("空白のマスだけに壁を塗り、印と数字は変えないこと", () => {
      const session = drag(markedIsland, [3, 4, 5], 5_000);

      expect(readCells(session)).toBe("N..#+#N.N");
    });

    test("なぞりを1回の操作として数えること", () => {
      const session = drag(markedIsland, [3, 4, 5], 5_000);

      expect(session.strokeCount - markedIsland.strokeCount).toBe(1);
    });
  });

  describe("壁か印からなぞり始めた場合", () => {
    const board = tap(tap(initial, 3, 0), 1, slowly, "island");

    const cases = [
      ["壁から空白へなぞる", [3, 4, 5], "sea", "N+.###N.N", 1],
      ["壁から印へなぞる", [3, 0, 1], "sea", "N+.#..N.N", 0],
      ["印から空白へなぞる", [1, 2], "sea", "N+##..N.N", 1],
      ["印から壁へなぞる", [1, 0, 3], "sea", "N+.#..N.N", 0],
      [
        "庭の印を付ける切り替えで、壁から空白へなぞる",
        [3, 4, 5],
        "island",
        "N+.#++N.N",
        1,
      ],
      [
        "庭の印を付ける切り替えで、印から空白へなぞる",
        [1, 2],
        "island",
        "N++#..N.N",
        1,
      ],
    ] as const;

    test.each(cases)(
      "%sと、通った空白だけを切り替えの物に塗り、壁も印も消さないこと",
      (_, cellIndices, inputMode, expected, strokeCount) => {
        const session = drag(board, cellIndices, 5_000, inputMode);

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
  const pressing = startNurikabeSessionStroke(painted, 1, "primary", slowly);

  test("押した壁を離す前にやめると、壁のまま残し、操作に数えないこと", () => {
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

    test("取り消して消えた壁を、壁を消したマスとして数えること", () => {
      const session = undoNurikabeSession(dragged);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(seaErasureCount).toBe(3);
    });
  });

  describe("壁を押して消した後の場合", () => {
    const painted = drag(initial, [3, 4, 5], 0);
    const erased = tap(painted, 3, slowly);

    test("消した壁を数え直し、押す前の数に戻すこと", () => {
      const session = undoNurikabeSession(erased);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(readCells(painted));
      expect(seaErasureCount).toBe(0);
    });
  });

  test("押し間違えた壁をすぐに消したら、その2回を待ったの対象にせず、前の操作を取り消すこと", () => {
    const session = undoNurikabeSession(
      tapAll(initial, [
        [2, 0],
        [1, slowly],
        [1, slowly + quickly],
      ]),
    );

    expect(readCells(session)).toBe("N.....N.N");
  });

  const repeatedPressCases = [
    [
      "壁を塗って、間合いを過ぎてから消した",
      [
        [1, 0],
        [1, slowly],
      ],
      "#",
      0,
    ],
    [
      "壁を塗り、間合いの内に消して塗り直した",
      [
        [1, 0],
        [1, 1],
        [1, 2],
      ],
      ".",
      1,
    ],
  ] as const;

  test.each(repeatedPressCases)(
    "%s盤面を1回取り消すと、続けて押し始める前の状態に戻し、壁を消したマスを数え直すこと",
    (_, presses, expectedCell, expectedCount) => {
      const session = undoNurikabeSession(tapAll(initial, presses));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(`N${expectedCell}....N.N`);
      expect(seaErasureCount).toBe(expectedCount);
    },
  );

  test("間合いの内に同じ壁からなぞったときは、なぞりだけを取り消すこと", () => {
    const session = undoNurikabeSession(
      drag(tap(initial, 3, 0), [3, 4, 5], quickly),
    );

    expect(readCells(session)).toBe("N..#..N.N");
  });

  describe("別々に塗った壁がある場合", () => {
    const painted = tapAll(drag(initial, [3, 4, 5], 0), [
      [1, 1_000],
      [2, 2_000],
    ]);

    test("続けて取り消すと、取り消すたびに消えた壁を足し合わせること", () => {
      const session = undoNurikabeSession(undoNurikabeSession(painted));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe("N..###N.N");
      expect(seaErasureCount).toBe(2);
    });

    test("すべて取り消したときの消した壁を、盤面を戻したときと同じ数にすること", () => {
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
      "壁を塗って、間合いの内に消した",
      0,
      tapAll(initial, [
        [1, 0],
        [1, quickly],
      ]),
    ],
    [
      "壁を塗って、間合いの内に庭の印に変えた",
      0,
      tap(tap(initial, 1, 0), 1, quickly, "island"),
    ],
    [
      "壁を塗って、間合いを過ぎてから消した",
      1,
      tapAll(initial, [
        [1, 0],
        [1, slowly],
      ]),
    ],
    [
      "壁を塗って、間合いを過ぎてから庭の印に変えた",
      1,
      tap(tap(initial, 1, 0), 1, slowly, "island"),
    ],
    [
      "前からある壁を消して、間合いの内に塗り直した",
      0,
      tapAll(initial, [
        [1, 0],
        [1, slowly],
        [1, slowly + quickly],
      ]),
    ],
    [
      "壁を塗ってほかのマスを押した後に、戻って消した",
      1,
      tapAll(initial, [
        [1, 0],
        [2, 100],
        [1, 200],
      ]),
    ],
    [
      "壁を塗って間合いの内に押し始め、間合いを過ぎてから離して消した",
      0,
      endNurikabeSessionStroke(
        startNurikabeSessionStroke(tap(initial, 1, 0), 1, "primary", quickly),
        quickly * 3,
      ),
    ],
    [
      "なぞって塗った壁の始めのマスを、すぐに押して消した",
      1,
      tap(drag(initial, [3, 4, 5], 0), 3, 100),
    ],
  ] as const;

  test.each(cases)(
    "%s盤面で、壁を消したマスを %i と数えること",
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

  test("戻して消えた壁を、壁を消したマスとして数えること", () => {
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

describe("答えの壁を塗り終えた場合", () => {
  const solved = tapAll(
    initial,
    answerSeaCells.map((cellIndex, index) => [
      cellIndex,
      5_000 + index * 1_000,
    ]),
  );

  test("空白を庭とみなしてルールを満たした時刻でクリアにすること", () => {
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

describe("壁を消すとルールを満たす盤面の場合", () => {
  // 2 の右も壁にした盤面で、2 の右の壁を消すと解き終える。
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
    "primary",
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
  describe("壁と端で囲んだ庭がある場合", () => {
    const session = tapAll(initial, [
      [2, 0],
      [3, 1_000],
      [4, 2_000],
      [5, 3_000],
    ]);

    test("ちょうどの広さで囲んだ庭の数字だけを囲んだ庭とし、違反を示さないこと", () => {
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

  describe("囲んだ庭の中を壁にして、続けて押す間合いが明けていない場合", () => {
    const session = tapAll(initial, [
      [2, 0],
      [3, 1_000],
      [4, 2_000],
      [5, 3_000],
      [1, 10_000],
    ]);

    test("数の足りない庭の数字を、囲んだ庭としないこと", () => {
      const views = getNurikabeSessionCellViews(session, 10_100);

      expect(views[0]?.closesIsland).toBe(false);
    });
  });

  describe("空白から壁にしたマスでルールに反した場合", () => {
    // 2 の右の 1 を最後に壁にして、2 を1マスに閉じ込める。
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
    ["空白を押して壁にした", 3_000 + quickly, tap(initial, 1, 3_000)],
    [
      "空白を壁にしたマスを、続けて押している",
      3_000 + quickly * 2,
      startNurikabeSessionStroke(
        tap(initial, 1, 3_000),
        1,
        "primary",
        3_000 + quickly,
      ),
    ],
    ["なぞって壁にした", null, drag(initial, [3, 4], 3_000)],
    [
      "庭の印を消して、続けて壁を塗った",
      null,
      tapAll(tap(initial, 1, 0, "island"), [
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
