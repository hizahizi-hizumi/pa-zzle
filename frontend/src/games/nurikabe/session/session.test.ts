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
  NURIKABE_NOTICE_DELAY_MS,
  type NurikabeSession,
  restartNurikabeSession,
  startNurikabeSessionStroke,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";

// 答えは「2 + #」「# # #」「1 # 1」の3行。
const problem = parseNurikabeClueRows(["2..", "...", "1.1"]);
const answerSeaCells = [2, 3, 4, 5, 7];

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
        startNurikabeSessionStroke(before, 1, button, 1_000, inputMode),
        1_000,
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
    const board = tap(tap(initial, 3, 0), 1, 1_000, "island");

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
  const pressing = startNurikabeSessionStroke(painted, 1, "primary", 1_000);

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

    test("ほかのマスを触る前に取り消して消えた壁を、壁を消したマスに数えないこと", () => {
      const session = undoNurikabeSession(dragged);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(seaErasureCount).toBe(0);
    });

    describe("ほかのマスを触った場合", () => {
      const touchedOther = tap(dragged, 2, 6_000);

      test("続けて取り消して消えた壁を、壁を消したマスとして数えること", () => {
        const session = undoNurikabeSession(undoNurikabeSession(touchedOther));
        const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

        expect(readCells(session)).toBe("N#....N.N");
        expect(seaErasureCount).toBe(3);
      });
    });

    describe("最後に通ったマスを押して消した場合", () => {
      const erased = tap(dragged, 5, 60_000);

      test("消したことを別の1手にせず、なぞる前の盤面に戻し、壁を消したマスに数えないこと", () => {
        const session = undoNurikabeSession(erased);
        const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

        expect(readCells(session)).toBe("N#....N.N");
        expect(seaErasureCount).toBe(0);
      });

      describe("同じマスからまたなぞった場合", () => {
        const draggedAgain = drag(erased, [5, 2], 61_000);

        test("後のなぞりだけを取り消すこと", () => {
          const session = undoNurikabeSession(draggedAgain);

          expect(readCells(session)).toBe(readCells(erased));
        });
      });
    });
  });

  describe("壁を押して消した後の場合", () => {
    const painted = drag(initial, [3, 4, 5], 0);
    const erased = tap(painted, 3, 1_000);

    test("消した壁を数え直し、押す前の数に戻すこと", () => {
      const session = undoNurikabeSession(erased);
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(readCells(painted));
      expect(seaErasureCount).toBe(0);
    });
  });

  test("塗った壁をほかのマスを触る前に消したら、その2回を待ったの対象にせず、前の操作を取り消すこと", () => {
    const session = undoNurikabeSession(
      tapAll(initial, [
        [2, 0],
        [1, 1_000],
        [1, 60_000],
      ]),
    );

    expect(readCells(session)).toBe("N.....N.N");
  });

  const repeatedPressCases = [
    [
      "壁を塗ってほかのマスを触った後に消した",
      [
        [1, 0],
        [2, 1_000],
        [1, 2_000],
      ],
      "##",
    ],
    ["壁を塗った", [[1, 0]], ".."],
    [
      "壁を塗り、同じマスを消して塗り直した",
      [
        [1, 0],
        [1, 1_000],
        [1, 2_000],
      ],
      "..",
    ],
  ] as const;

  test.each(repeatedPressCases)(
    "%s盤面を1回取り消すと、続けて押し始める前の状態に戻し、壁を消したマスに数えないこと",
    (_, presses, expectedCells) => {
      const session = undoNurikabeSession(tapAll(initial, presses));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe(`N${expectedCells}...N.N`);
      expect(seaErasureCount).toBe(0);
    },
  );

  test("塗った壁からなぞったときは、なぞりだけを取り消すこと", () => {
    const session = undoNurikabeSession(
      drag(tap(initial, 3, 0), [3, 4, 5], 100),
    );

    expect(readCells(session)).toBe("N..#..N.N");
  });

  describe("庭の印を消したマスからなぞった場合", () => {
    const erased = tapAll(tap(initial, 3, 0, "island"), [
      [1, 1_000],
      [3, 2_000],
    ]);
    const dragged = drag(erased, [3, 4], 60_000);

    test("なぞりだけを取り消し、消した印は戻さないこと", () => {
      const session = undoNurikabeSession(dragged);

      expect(readCells(session)).toBe(readCells(erased));
    });

    test("もう1回取り消すと、消した印を戻すこと", () => {
      const session = undoNurikabeSession(undoNurikabeSession(dragged));

      expect(readCells(session)).toBe("N#.+..N.N");
    });
  });

  describe("別々に塗った壁がある場合", () => {
    const painted = tapAll(drag(initial, [3, 4, 5], 0), [
      [1, 1_000],
      [2, 2_000],
    ]);

    test("続けて取り消すと、最後に触ったマスを除いて、消えた壁を足し合わせること", () => {
      const session = undoNurikabeSession(undoNurikabeSession(painted));
      const seaErasureCount = getNurikabeSessionSeaErasureCount(session);

      expect(readCells(session)).toBe("N..###N.N");
      expect(seaErasureCount).toBe(1);
    });

    test("すべて取り消したときの消した壁を、盤面を戻したときより、最後に触ったマスの分だけ少なくすること", () => {
      const undone = painted.history.reduce(undoNurikabeSession, painted);
      const undoneCount = getNurikabeSessionSeaErasureCount(undone);
      const restartedCount = getNurikabeSessionSeaErasureCount(
        restartNurikabeSession(painted),
      );

      expect(readCells(undone)).toBe("N.....N.N");
      expect(undoneCount).toBe(restartedCount - 1);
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
      "壁を塗り、時間をおいて同じマスを押して消した",
      0,
      tapAll(initial, [
        [1, 0],
        [1, 60_000],
      ]),
    ],
    [
      "壁を塗り、時間をおいて同じマスを庭の印に変えた",
      0,
      tap(tap(initial, 1, 0), 1, 60_000, "island"),
    ],
    [
      "ほかのマスを触った後に壁を庭の印に変えた",
      1,
      tap(
        tapAll(initial, [
          [1, 0],
          [2, 100],
        ]),
        1,
        200,
        "island",
      ),
    ],
    [
      "ほかのマスを触った後に壁を消して、続けて塗り直した",
      0,
      tapAll(initial, [
        [1, 0],
        [2, 100],
        [1, 200],
        [1, 60_000],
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
      "壁を塗り、押した指が隣の数字のマスへずれてから、押して消した",
      0,
      tap(drag(tap(initial, 1, 0), [1, 0], 100), 1, 200),
    ],
    [
      "塗った壁から前からある壁へ、何も塗らずになぞってから、待ったで消した",
      1,
      undoNurikabeSession(
        drag(
          tapAll(initial, [
            [4, 0],
            [3, 100],
          ]),
          [3, 4],
          200,
        ),
      ),
    ],
    [
      "なぞりの途中で塗ったマスへ戻って終え、そのマスを押して消した",
      0,
      tap(drag(initial, [3, 4, 5, 4], 0), 4, 100),
    ],
    [
      "なぞって最後に塗った壁を、時間をおいて押して消した",
      0,
      tap(drag(initial, [3, 4, 5], 0), 5, 60_000),
    ],
    [
      "なぞってほかの操作で塗った壁の上で終え、その壁を押して消した",
      1,
      tap(drag(tap(initial, 5, 0), [3, 4, 5], 1_000), 5, 2_000),
    ],
    [
      "前からある壁の上でなぞり終え、その壁を消して塗り直してから、待ったでなぞりを消した",
      0,
      undoNurikabeSession(
        tapAll(drag(tap(initial, 5, 0), [3, 4, 5], 1_000), [
          [5, 2_000],
          [5, 3_000],
        ]),
      ),
    ],
    [
      "前からある壁の上でなぞり終え、その壁を消してから、待った2回でなぞりまで消した",
      0,
      undoNurikabeSession(
        undoNurikabeSession(
          tap(drag(tap(initial, 5, 0), [3, 4, 5], 1_000), 5, 2_000),
        ),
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

  describe("囲んだ庭の中を壁にして、知らせを控えている場合", () => {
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

    test("知らせを控える時間が過ぎるまで、そのマスによる知らせを出さないこと", () => {
      const views = getNurikabeSessionCellViews(
        session,
        3_000 + NURIKABE_NOTICE_DELAY_MS - 1,
      );

      expect(listViolatingCells(views)).toEqual([]);
    });

    test("控える時間が過ぎたら知らせを出すこと", () => {
      const views = getNurikabeSessionCellViews(
        session,
        3_000 + NURIKABE_NOTICE_DELAY_MS,
      );

      expect(listViolatingCells(views)).toEqual([0]);
    });
  });
});

describe("getNurikabeSessionNoticeHeldUntil", () => {
  const cases = [
    [
      "空白を押して壁にした",
      3_000 + NURIKABE_NOTICE_DELAY_MS,
      tap(initial, 1, 3_000),
    ],
    [
      "空白を壁にしたマスを、続けて押している",
      3_100 + NURIKABE_NOTICE_DELAY_MS,
      startNurikabeSessionStroke(tap(initial, 1, 3_000), 1, "primary", 3_100),
    ],
    ["なぞって壁にした", null, drag(initial, [3, 4], 3_000)],
    [
      "塗って知らせを出した後の壁を、押し始めた",
      null,
      startNurikabeSessionStroke(
        tap(initial, 1, 3_000),
        1,
        "primary",
        3_000 + NURIKABE_NOTICE_DELAY_MS,
      ),
    ],
    [
      "庭の印を消して、続けて壁を塗った",
      3_000 + NURIKABE_NOTICE_DELAY_MS * 2,
      tapAll(tap(initial, 1, 0, "island"), [
        [1, 3_000],
        [1, 3_000 + NURIKABE_NOTICE_DELAY_MS],
      ]),
    ],
  ] as const;

  test.each(cases)(
    "%s盤面で、知らせを控え終える時刻を %s とすること",
    (_, expected, session) => {
      const heldUntil = getNurikabeSessionNoticeHeldUntil(session);

      expect(heldUntil).toBe(expected);
    },
  );
});
