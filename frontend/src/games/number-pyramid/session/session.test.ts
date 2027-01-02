import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import { getNumberPyramidCorrectionCount } from "@/games/number-pyramid/session/correction";
import {
  canEraseNumberPyramidSessionCell,
  canRestartNumberPyramidSession,
  canUndoNumberPyramidSession,
  createNumberPyramidSession,
  describeNumberPyramidSessionInput,
  eraseNumberPyramidSessionCell,
  fillsNumberPyramidSessionSums,
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  getNumberPyramidSessionResult,
  inputNumberPyramidSessionDigit,
  listNumberPyramidSessionInputDigits,
  listNumberPyramidSessionSumCells,
  type NumberPyramidSession,
  restartNumberPyramidSession,
  selectNumberPyramidSessionCell,
  undoNumberPyramidSession,
} from "@/games/number-pyramid/session/session";

/** 答えは下の段から 5 3 1 4、8 4 5、12 9、21。 */
const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 . . ."]);
const started = createNumberPyramidSession({ clues }, 1_000);

const clueCell = 0;
const upperLeft = 4;
const upperMiddle = 5;
const top = 9;

type Input = NumberPyramidDigit | "erase" | "undo" | { select: number };

/** 数字はいま選んでいるマスに入れる。 */
function play(
  session: NumberPyramidSession,
  inputs: readonly Input[],
  mode: "value" | "memo" = "value",
): NumberPyramidSession {
  return inputs.reduce<NumberPyramidSession>((current, input, index) => {
    if (input === "erase") {
      return eraseNumberPyramidSessionCell(current, 2_000 + index);
    }
    if (input === "undo") {
      return undoNumberPyramidSession(current);
    }
    return typeof input === "number"
      ? inputNumberPyramidSessionDigit(current, mode, input, 2_000 + index)
      : selectNumberPyramidSessionCell(current, input.select);
  }, session);
}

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

    test("同じ数字から書き直した数を、1回の待ったで元の数に戻すこと", () => {
      const session = play(reselected, [2, 1, "undo"]);

      expect(session.puzzleState.cells[top]).toBe(2);
    });
  });

  test("書きかけのメモのマスを選び直すと、書きかけを捨てて新しい数を始めること", () => {
    const session = play(
      started,
      [{ select: top }, 2, { select: upperLeft }, { select: top }, 1, 9],
      "memo",
    );

    expect(session.puzzleState.memos[top]).toEqual({
      numbers: [19],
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

  test("書きかけのメモを残したまま移らず、戻せる手にも残さないこと", () => {
    const moved = play(halfWritten, [{ select: top }]);

    expect(moved.puzzleState).toEqual(written.puzzleState);
    expect(moved.history).toEqual(written.history);
  });

  test("桁の足りない数は、入れたまま移ること", () => {
    const moved = play(started, [{ select: top }, 2, { select: upperLeft }]);

    expect(moved.puzzleState.cells[top]).toBe(2);
  });
});

describe("corrections", () => {
  /** 1手ごとに、画面に見せる回数。 */
  function readShownCounts(inputs: readonly Input[]): number[] {
    return inputs.map((_, index) =>
      getNumberPyramidCorrectionCount(
        play(started, inputs.slice(0, index + 1)).corrections,
      ),
    );
  }

  const swappedBase = [{ select: 1 }, 1, { select: 2 }, 3] as const;

  const cases: readonly [string, readonly Input[], number][] = [
    ["入れてすぐの打ち直しを、1度は数えない", [{ select: top }, 2, 1, 1, 9], 0],
    [
      "入れてすぐの打ち直しも、同じマスで2度目からは数える",
      [{ select: top }, 2, 1, 1, 9, 2, 1],
      1,
    ],
    ["入れてすぐの待ったを数えない", [{ select: top }, 2, 1, "undo"], 0],
    [
      "桁の足りないまま移った数を、戻って打ち終えても数えない",
      [{ select: top }, 2, { select: upperLeft }, { select: top }, 1],
      0,
    ],
    [
      "ほかのマスへ移った後でも、同じ数に書き直したときは数えない",
      [{ select: top }, 2, 1, { select: upperLeft }, { select: top }, 2, 1],
      0,
    ],
    [
      "消した後に同じ数を入れ直したときは数えない",
      [{ select: 1 }, 2, { select: 2 }, { select: 1 }, "erase", 2],
      0,
    ],
    [
      "ほかのマスへ移った後で変えた数を数える",
      [{ select: top }, 2, 1, { select: upperLeft }, { select: top }, 1, 9],
      1,
    ],
    [
      "ほかのマスへ移った後で消した数を、桁の数によらず1回と数える",
      [
        { select: top },
        2,
        1,
        { select: upperLeft },
        { select: top },
        "erase",
        "erase",
      ],
      1,
    ],
    [
      "ほかのマスへ移った後の待ったで消えた数を数える",
      [{ select: top }, 2, 1, { select: upperLeft }, "undo"],
      1,
    ],
    [
      "次の数を入れるまでに続けて消した数を、まとめて1回と数える",
      [
        { select: top },
        2,
        1,
        { select: upperLeft },
        7,
        { select: top },
        "erase",
        "erase",
        { select: upperLeft },
        "erase",
      ],
      1,
    ],
    [
      "消した後に入れた数をまた消すと、別に数える",
      [
        { select: top },
        2,
        1,
        { select: upperLeft },
        "undo",
        1,
        9,
        { select: upperLeft },
        { select: top },
        "erase",
      ],
      2,
    ],
    [
      "直した数の真上に積まれる数の直しを、同じ1回に含める",
      [
        { select: 1 },
        2,
        { select: upperLeft },
        7,
        { select: 1 },
        3,
        { select: upperLeft },
        8,
      ],
      1,
    ],
    [
      "上の数から直したときは、その下の数の直しを同じ1回に含める",
      [
        { select: 1 },
        2,
        { select: upperLeft },
        7,
        { select: 1 },
        { select: upperLeft },
        8,
        { select: 1 },
        3,
      ],
      1,
    ],
    [
      "下の段の2つの数の入れ替えを、1回と数える",
      [...swappedBase, { select: 1 }, 3, { select: 2 }, 1],
      1,
    ],
    [
      "消してから入れ直す入れ替えも、1回と数える",
      [...swappedBase, { select: 1 }, "erase", 3, { select: 2 }, "erase", 1],
      1,
    ],
    [
      "同じ数を避けて次々に変えると、入れ替えの2マスより先は別に数える",
      [
        ...swappedBase,
        { select: 3 },
        4,
        { select: 1 },
        3,
        { select: 2 },
        4,
        { select: 3 },
        6,
      ],
      2,
    ],
    [
      "関わりの無い下の段の数を続けて変えると、1つずつ数える",
      [...swappedBase, { select: 1 }, 2, { select: 2 }, 6],
      2,
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const { corrections } = play(started, [...inputs, { select: clueCell }]);

    expect(getNumberPyramidCorrectionCount(corrections)).toBe(expected);
  });

  test("消した数を待ったで戻しても、見せる回数が増えてから減ることはないこと", () => {
    const shown = readShownCounts([
      { select: top },
      2,
      1,
      { select: upperLeft },
      { select: top },
      "erase",
      "undo",
      { select: upperLeft },
    ]);

    expect(shown).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  test("変えた後の数が決まったときに1回増え、元の数に戻しても減らないこと", () => {
    const shown = readShownCounts([
      { select: top },
      2,
      1,
      { select: upperLeft },
      { select: top },
      1,
      9,
      "undo",
      { select: upperLeft },
    ]);

    expect(shown).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1]);
  });

  describe("2マスに数を入れた盤面の場合", () => {
    const entered = play(started, [{ select: top }, 2, 1, { select: 1 }, 2]);

    test("盤面を戻して消えた数を、まとめて1回と数えること", () => {
      const { corrections } = restartNumberPyramidSession(entered);

      expect(getNumberPyramidCorrectionCount(corrections)).toBe(1);
    });
  });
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
