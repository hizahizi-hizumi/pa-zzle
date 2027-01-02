import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  canEraseNumberPyramidSessionCell,
  canRestartNumberPyramidSession,
  canUndoNumberPyramidSession,
  createNumberPyramidSession,
  describeNumberPyramidSessionInput,
  deselectNumberPyramidSessionCell,
  eraseNumberPyramidSessionCell,
  fillsNumberPyramidSessionSums,
  findNumberPyramidSessionViolations,
  finishNumberPyramidSessionWriting,
  getNumberPyramidSessionBoard,
  getNumberPyramidSessionResult,
  inputNumberPyramidSessionDigit,
  isWritingNumberPyramidSession,
  listNumberPyramidSessionInputDigits,
  listNumberPyramidSessionSumCells,
  type NumberPyramidSession,
  restartNumberPyramidSession,
  undoNumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  type NumberPyramidTestInput as Input,
  playNumberPyramidInputs as play,
} from "@/games/number-pyramid/session/session.test-support";

/** 答えは下の段から 5 3 1 4、8 4 5、12 9、21。 */
const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 . . ."]);
const started = createNumberPyramidSession({ clues }, 1_000);

const clueCell = 0;
const upperLeft = 4;
const upperMiddle = 5;
const top = 9;

function shownCells(session: NumberPyramidSession) {
  return getNumberPyramidSessionBoard(session).cells;
}

const wrongBaseInputs: readonly Input[] = [
  { select: 1 },
  2,
  { select: 2 },
  6,
  { select: 3 },
  4,
];

describe("inputNumberPyramidSessionDigit", () => {
  const cases: readonly [string, NumberPyramidSession, "value" | "memo"][] = [
    ["どのマスも選んでいないとき", started, "value"],
    [
      "最初からある数を選んでいるとき",
      play(started, [{ select: clueCell }]),
      "value",
    ],
    [
      "数の入ったマスへのメモ",
      play(started, [{ select: upperLeft }, 8]),
      "memo",
    ],
  ];

  test.each(cases)("%sは受けないこと", (_, session, mode) => {
    const next = inputNumberPyramidSessionDigit(session, mode, 7, 2_000);

    expect(next).toBe(session);
  });

  test("別のマスへ移っても、書いた所までを残すこと", () => {
    const left = play(started, [{ select: top }, 2, { select: upperLeft }]);

    expect(left.puzzleState.cells[top]).toBe(2);
  });

  describe("桁の足りない数のマスを選び直した場合", () => {
    const reselected = play(started, [
      { select: top },
      2,
      { select: upperLeft },
      { select: top },
    ]);
    const numberCases: readonly [string, readonly Input[], number][] = [
      ["最初の数字から新しい数を始める", [1, 9], 19],
      ["同じ数字から始めても、次の数字をその続きにする", [2, 1], 21],
      ["1桁戻した後は、残った桁の続きにする", [1, 9, "erase", 8], 18],
    ];

    test.each(numberCases)("%sこと", (_, inputs, expected) => {
      const session = play(reselected, inputs);

      expect(session.puzzleState.cells[top]).toBe(expected);
    });

    test("選んでいるマスをもう一度押すと、次の数字を、書いている数の続きにしないこと", () => {
      const session = play(reselected, [2, { select: top }, 1, 9]);

      expect(session.puzzleState.cells[top]).toBe(19);
      expect(session.corrections.count).toBe(0);
    });

    test("同じ数字から書き直した数を、1回の待ったで元の数に戻すこと", () => {
      const session = play(reselected, [2, 1, "undo"]);

      expect(session.puzzleState.cells[top]).toBe(2);
    });
  });

  test("選んでいるマスをもう一度押すと、メモの書きかけを残して、次の数字から新しい数を始めること", () => {
    const session = play(
      started,
      [{ select: top }, 2, { select: top }, 1, 9],
      "memo",
    );

    expect(session.puzzleState.memos[top]).toEqual({
      numbers: [2, 19],
      draft: null,
    });
  });

  test("いちばん下の段がそろうと、答えと違っていても上の空きを足し算で埋めること", () => {
    const session = play(started, wrongBaseInputs);

    expect(shownCells(session)).toEqual([5, 2, 6, 4, 7, 8, 5, 12, 13, 25]);
    expect(session.status).toBe("playing");
  });

  const changeCases: readonly [string, Input, readonly (number | null)[]][] = [
    ["変えると足し直す", 7, [12, 13, 5, 12, 18, 30]],
    ["消すと一緒に消す", "erase", [null, null, 5, 12, null, null]],
  ];

  test.each(changeCases)(
    "足し算で埋まった数を、いちばん下の段を1つ%sこと",
    (_, input, expected) => {
      const session = play(started, [...wrongBaseInputs, { select: 1 }, input]);

      expect(shownCells(session).slice(4)).toEqual(expected);
    },
  );
});

describe("findNumberPyramidSessionViolations", () => {
  const filled = play(started, [{ select: 1 }, 9, { select: upperLeft }, 1]);
  const cases = [
    ["書いている間は調べない", filled, 0],
    ["ほかのマスを選ぶと調べる", play(filled, [{ select: top }]), 1],
    [
      "選び直しただけなら調べる",
      play(filled, [{ select: top }, { select: upperLeft }]),
      1,
    ],
    [
      "選び直して新しい数を書き始めたら調べない",
      play(filled, [{ select: top }, { select: upperLeft }, 1]),
      0,
    ],
  ] as const;

  test.each(cases)("桁の足りない数を、%sこと", (_, session, expected) => {
    const { mismatchedSums } = findNumberPyramidSessionViolations(session);

    expect(mismatchedSums).toHaveLength(expected);
  });
});

describe("describeNumberPyramidSessionInput", () => {
  const selected = play(started, [{ select: upperLeft }]);
  const memoed = play(selected, [8], "memo");
  const cases = [
    ["最初の桁は入れた", selected, 1, "value", "entered"],
    ["次の桁は続けた", play(selected, [1]), 2, "value", "continued"],
    ["受けない数字は何も無い", selected, 0, "value", null],
    ["新しいメモは書いた", memoed, 9, "memo", "memo-written"],
    ["書いてあるメモは消した", memoed, 8, "memo", "memo-erased"],
    ["メモの書きかけは書いた", memoed, 1, "memo", "memo-written"],
    [
      "桁の足りないまま残したメモの続きは書いた",
      play(selected, [1, { select: upperLeft }], "memo"),
      1,
      "memo",
      "memo-written",
    ],
  ] as const;

  test.each(cases)(
    "%sことになること",
    (_, before, digit, inputMode, expected) => {
      const after = inputNumberPyramidSessionDigit(
        before,
        inputMode,
        digit,
        3_000,
      );
      const type = describeNumberPyramidSessionInput(before, after, inputMode);

      expect(type).toBe(expected);
    },
  );
});

describe("fillsNumberPyramidSessionSums", () => {
  const beforeLast = play(started, wrongBaseInputs.slice(0, -1));
  const filled = play(started, wrongBaseInputs);
  const cases = [
    ["いちばん下の段がそろう", beforeLast, filled, true],
    ["そろう前の数を入れる", started, beforeLast, false],
    [
      "そろった段の数を変えて足し直す",
      play(filled, [{ select: 1 }]),
      play(filled, [{ select: 1 }, 7]),
      true,
    ],
    [
      "そろった段の数を消す",
      play(filled, [{ select: 1 }]),
      play(filled, [{ select: 1 }, "erase"]),
      false,
    ],
  ] as const;

  test.each(cases)("%sとき、正しく答えること", (_, before, after, expected) => {
    const fills = fillsNumberPyramidSessionSums(before, after);

    expect(fills).toBe(expected);
  });
});

describe("listNumberPyramidSessionSumCells", () => {
  test("最初からある数と自分で入れた数を除いて、足し算で埋まったマスを挙げること", () => {
    const session = play(started, [
      { select: upperMiddle },
      8,
      ...wrongBaseInputs,
    ]);
    const cells = listNumberPyramidSessionSumCells(session);

    expect(cells).toEqual([upperLeft, 8, top]);
  });
});

describe("答えの最後の1マスを残した盤面の場合", () => {
  const beforeLast = play(started, [
    { select: 1 },
    3,
    { select: 2 },
    1,
    { select: 3 },
  ]);
  const cleared = play(beforeLast, [4]);

  test("最後の桁を押した時刻でクリアし、選んだマスを外すこと", () => {
    const next = inputNumberPyramidSessionDigit(beforeLast, "value", 4, 61_000);
    const result = getNumberPyramidSessionResult(next);

    expect(next).toMatchObject({
      status: "cleared",
      clearedAt: 61_000,
      selectedCellIndex: null,
    });
    expect(result).toEqual({
      elapsedMs: 60_000,
      correctionCount: 0,
      undoCount: 0,
      restartCount: 0,
    });
  });

  test("クリアの後は、どの操作も受けないこと", () => {
    const operated = [
      play(cleared, [{ select: 1 }]),
      play(cleared, [5]),
      play(cleared, ["erase"]),
      undoNumberPyramidSession(cleared),
      restartNumberPyramidSession(cleared),
    ];

    expect(operated.every((session) => session === cleared)).toBe(true);
  });
});

describe("eraseNumberPyramidSessionCell", () => {
  const wrongUpper = play(started, [
    { select: upperMiddle },
    7,
    { select: 1 },
    3,
    { select: 2 },
    1,
    { select: 3 },
    4,
    { select: upperMiddle },
  ]);

  test("間違えて入れた上の段の数を消し、足し算で全部合えばクリアになること", () => {
    const erased = eraseNumberPyramidSessionCell(wrongUpper, 61_000);

    expect(wrongUpper.status).toBe("playing");
    expect(erased.status).toBe("cleared");
  });
});

describe("undoNumberPyramidSession", () => {
  const cases: readonly [string, readonly Input[], number | null][] = [
    ["続けて押した桁を1回で戻す", [2, 1, "undo"], null],
    ["書き終えた後の新しい数だけを戻す", [2, 1, 1, 9, "undo"], 21],
    ["続けて消した桁を1回で戻す", [2, 1, "erase", "erase", "undo"], 21],
    ["消した桁を押し直した分も1回で戻す", [2, 1, "erase", 0, "undo"], 21],
    [
      "選び直して書いた数を、選び直す前の数に戻す",
      [2, { select: upperLeft }, { select: top }, 1, 9, "undo"],
      2,
    ],
    [
      "戻した後に押した桁を、前の手に混ぜない",
      [2, 1, "erase", "undo", 1, 9, "undo"],
      21,
    ],
    [
      "桁の足りない数に戻した後は、次の数字から新しい数を始める",
      [2, { select: upperLeft }, { select: top }, 1, 9, "undo", 1],
      1,
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const session = play(started, [{ select: top }, ...inputs]);

    expect(session.puzzleState.cells[top]).toBe(expected);
  });

  describe("いちばん下の段がそろい、足し算で埋まった盤面の場合", () => {
    const beforeLast = play(started, wrongBaseInputs.slice(0, -2));
    const filled = play(started, wrongBaseInputs);

    test("最後の数と、足し算で埋まった数を、まとめて戻すこと", () => {
      const undone = undoNumberPyramidSession(filled);

      expect(shownCells(undone)).toEqual(shownCells(beforeLast));
      expect(undone.undoCount).toBe(1);
    });
  });

  test.each(["value", "memo"] as const)(
    "%s の入力を戻すと、戻ったマスを選ぶこと",
    (mode) => {
      const { selectedCellIndex } = play(
        started,
        [{ select: upperLeft }, 8, { select: top }, "undo"],
        mode,
      );

      expect(selectedCellIndex).toBe(upperLeft);
    },
  );

  test("押した1桁をすぐ消して元に戻ったら、戻せる手を残さないこと", () => {
    const session = play(started, [{ select: top }, 2, "erase"]);
    const undoable = canUndoNumberPyramidSession(session);

    expect(undoable).toBe(false);
  });

  describe("桁のそろったメモを2つ続けて書いた盤面の場合", () => {
    const written = play(started, [{ select: upperLeft }, 1, 2, 1, 4], "memo");

    test("続けて書いたメモの桁も1回で戻すこと", () => {
      const undone = undoNumberPyramidSession(written);

      expect(undone.puzzleState.memos[upperLeft]).toEqual({
        numbers: [12],
        draft: null,
      });
    });
  });

  test("書きかけのあるメモを消した後は、書きかけも含めて消す直前の姿に戻すこと", () => {
    const written = play(started, [{ select: upperLeft }, 1, 2, 1], "memo");
    const undone = undoNumberPyramidSession(
      eraseNumberPyramidSessionCell(written, 3_000),
    );

    expect(undone.puzzleState).toEqual(written.puzzleState);
  });
});

describe("finishNumberPyramidSessionWriting", () => {
  test("桁のそろった数を書いた後では、何も変えないこと", () => {
    const session = play(started, [{ select: top }, 2, 1]);
    const finished = finishNumberPyramidSessionWriting(session);

    expect(finished).toBe(session);
  });
});

describe("restartNumberPyramidSession", () => {
  const session = play(started, [{ select: top }, 2, 1]);

  test("最初の盤面に戻し、時間と回数を引き継ぐこと", () => {
    const restartable = canRestartNumberPyramidSession(session);
    const restarted = restartNumberPyramidSession(session);

    expect(restarted).toMatchObject({
      puzzleState: started.puzzleState,
      startedAt: 1_000,
      selectedCellIndex: null,
      history: [],
      restartCount: 1,
    });
    expect(restartable).toBe(true);
  });

  test("最初の盤面では何もせず、回数も数えないこと", () => {
    const restarted = restartNumberPyramidSession(started);

    expect(restarted).toBe(started);
  });
});

describe("selectNumberPyramidSessionCell", () => {
  const written = play(started, [{ select: upperLeft }, 1, 2], "memo");
  const halfWritten = play(written, [1], "memo");

  test("桁の足りないメモを、1つの数として残したまま移ること", () => {
    const moved = play(halfWritten, [{ select: top }]);

    expect(moved.puzzleState.memos[upperLeft]).toEqual({
      numbers: [1, 12],
      draft: null,
    });
  });

  test("桁の足りないまま残したメモの続きを書かずに移ると、残したまま、戻せる手も増やさないこと", () => {
    const left = play(halfWritten, [{ select: top }, { select: upperLeft }]);
    const moved = play(play(left, [1], "memo"), [{ select: top }]);

    expect(moved.puzzleState).toEqual(left.puzzleState);
    expect(moved.history).toEqual(left.history);
  });

  test("メモが4個でいっぱいなら、消す数を選ぶ途中の書きかけを残さず、戻せる手にも残さないこと", () => {
    const full = play(written, [1, 4, 1, 5, 1, 6], "memo");
    const moved = play(play(full, [1], "memo"), [{ select: top }]);

    expect(moved.puzzleState).toEqual(full.puzzleState);
    expect(moved.history).toEqual(full.history);
  });

  test("桁の足りない数は、入れたまま移ること", () => {
    const moved = play(started, [{ select: top }, 2, { select: upperLeft }]);

    expect(moved.puzzleState.cells[top]).toBe(2);
  });
});

describe("deselectNumberPyramidSessionCell", () => {
  test("どのマスも選んでいない状態にし、次の数字を受けないこと", () => {
    const deselected = deselectNumberPyramidSessionCell(
      play(started, [{ select: top }, 2, 1]),
    );

    expect(deselected.selectedCellIndex).toBeNull();
    expect(play(deselected, [3])).toBe(deselected);
  });
});

describe("isWritingNumberPyramidSession", () => {
  const cases: readonly [string, NumberPyramidSession, boolean][] = [
    ["桁の足りない数を書いた直後", play(started, [{ select: top }, 2]), true],
    ["桁がそろった後", play(started, [{ select: top }, 2, 1]), false],
    [
      "桁の足りない数のマスを選び直した後",
      play(started, [
        { select: top },
        2,
        { select: upperLeft },
        { select: top },
      ]),
      false,
    ],
    [
      "桁の足りないメモを書いた直後",
      play(started, [{ select: top }, 2], "memo"),
      true,
    ],
  ];

  test.each(cases)(
    "%sに、書いている途中かを答えること",
    (_, session, expected) => {
      const writing = isWritingNumberPyramidSession(session);

      expect(writing).toBe(expected);
    },
  );
});

describe("listNumberPyramidSessionInputDigits", () => {
  const cases: readonly [string, readonly Input[], readonly number[]][] = [
    ["マスを選ぶまでは何も押せない", [], []],
    ["最初からある数のマスでは何も押せない", [{ select: clueCell }], []],
    [
      "新しい数を始める所では 0 を押せない",
      [{ select: top }],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ],
    [
      "書きかけの数には 0 も押せる",
      [{ select: top }, 2],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 0],
    ],
    [
      "桁の足りない数のマスを選び直すと、0 を押せない",
      [{ select: top }, 2, { select: upperLeft }, { select: top }],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ],
    [
      "もう入っている数字も押せる",
      [{ select: upperLeft }, 8],
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const digits = listNumberPyramidSessionInputDigits(
      play(started, inputs),
      "value",
    );

    expect(digits).toEqual(expected);
  });

  describe("上の段のメモが4個でいっぱいの場合", () => {
    const full = play(
      started,
      [{ select: upperLeft }, 9, 1, 2, 1, 4, 1, 6],
      "memo",
    );
    const fullCases = [
      ["最初の数字", full, [1, 9]],
      ["書きかけの続き", play(full, [1], "memo"), [2, 4, 6]],
    ] as const;

    test.each(fullCases)(
      "%sは、書いてある数を消すものだけを押せること",
      (_, session, expected) => {
        const digits = listNumberPyramidSessionInputDigits(session, "memo");

        expect(digits).toEqual(expected);
      },
    );
  });
});

describe("canEraseNumberPyramidSessionCell", () => {
  const cases: readonly [string, readonly Input[], boolean][] = [
    ["自分で入れた数", [{ select: top }, 2], true],
    ["空いたマス", [{ select: top }], false],
    ["最初からある数", [{ select: clueCell }], false],
    ["足し算で埋まった数", [...wrongBaseInputs, { select: top }], false],
  ];

  test.each(cases)("%sを消せるかに正しく答えること", (_, inputs, expected) => {
    const erasable = canEraseNumberPyramidSessionCell(play(started, inputs));

    expect(erasable).toBe(expected);
  });
});
