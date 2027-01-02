import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  canEraseNumberPyramidSessionCell,
  canRestartNumberPyramidSession,
  canUndoNumberPyramidSession,
  createNumberPyramidSession,
  eraseNumberPyramidSessionCell,
  getNumberPyramidSessionBoard,
  getNumberPyramidSessionResult,
  inputNumberPyramidSessionDigit,
  listNumberPyramidSessionInputDigits,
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

describe("inputNumberPyramidSessionDigit", () => {
  test.each([
    ["どのマスも選んでいない", []],
    ["最初からある数を選んでいる", [{ select: clueCell }]],
  ] as const)("%sと、受けないこと", (_, inputs) => {
    const session = play(started, inputs);
    const next = inputNumberPyramidSessionDigit(session, "value", 1, 2_000);

    expect(next).toBe(session);
  });

  test("別のマスへ移っても書いた所までを残し、戻ると続きから書けること", () => {
    const left = play(started, [{ select: top }, 2, { select: upperLeft }]);
    const returned = play(left, [{ select: top }, 1]);

    expect(left.puzzleState.cells[top]).toBe(2);
    expect(returned.puzzleState.cells[top]).toBe(21);
  });

  test("数の入ったマスにはメモを書かないこと", () => {
    const entered = play(started, [{ select: upperLeft }, 8]);
    const next = inputNumberPyramidSessionDigit(entered, "memo", 7, 2_000);

    expect(next).toBe(entered);
  });

  test("いちばん下の段がそろうと、答えと違っていても上の空きを足し算で埋めること", () => {
    const session = play(started, [
      { select: 1 },
      2,
      { select: 2 },
      6,
      { select: 3 },
      4,
    ]);

    expect(shownCells(session)).toEqual([5, 2, 6, 4, 7, 8, 5, 12, 13, 25]);
    expect(session.status).toBe("playing");
  });

  test("いちばん下の段を1つ変えると、足し算で埋まった数を足し直すこと", () => {
    const filled = play(started, [
      { select: 1 },
      2,
      { select: 2 },
      6,
      { select: 3 },
      4,
    ]);
    const changed = play(filled, [{ select: 1 }, 7]);
    const erased = play(filled, [{ select: 1 }, "erase"]);

    expect(shownCells(changed).slice(4)).toEqual([12, 13, 5, 12, 18, 30]);
    expect(shownCells(erased).slice(4)).toEqual([
      null,
      null,
      5,
      12,
      null,
      null,
    ]);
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

  test("最後の桁を押した時刻でクリアし、選んだマスを外すこと", () => {
    const cleared = inputNumberPyramidSessionDigit(
      beforeLast,
      "value",
      4,
      61_000,
    );
    const result = getNumberPyramidSessionResult(cleared);

    expect(cleared).toMatchObject({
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

  test("間違えて入れた上の段の数を消し、足し算で全部合えばクリアになること", () => {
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
    const erased = eraseNumberPyramidSessionCell(wrongUpper, 61_000);

    expect(wrongUpper.status).toBe("playing");
    expect(erased.status).toBe("cleared");
  });

  test("クリアの後は、どの操作も受けないこと", () => {
    const cleared = play(beforeLast, [4]);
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

describe("undoNumberPyramidSession", () => {
  const cases: readonly [string, readonly Input[], number | null][] = [
    ["続けて押した桁を1回で戻す", [2, 1, "undo"], null],
    ["書き終えた後の新しい数だけを戻す", [2, 1, 1, 9, "undo"], 21],
    ["続けて消した桁を1回で戻す", [2, 1, "erase", "erase", "undo"], 21],
    ["消した桁を押し直した分も1回で戻す", [2, 1, "erase", 0, "undo"], 21],
    [
      "別のマスへ移る前に書いた桁までを残す",
      [2, { select: upperLeft }, { select: top }, 1, "undo"],
      2,
    ],
    [
      "戻した後に押した桁を、前の手に混ぜない",
      [2, 1, "erase", "undo", 1, 9, "undo"],
      21,
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const session = play(started, [{ select: top }, ...inputs]);

    expect(session.puzzleState.cells[top]).toBe(expected);
  });

  test("いちばん下の段の最後の数と、足し算で埋まった数を、まとめて戻すこと", () => {
    const beforeLast = play(started, [{ select: 1 }, 2, { select: 2 }, 6]);
    const filled = play(beforeLast, [{ select: 3 }, 4]);
    const undone = undoNumberPyramidSession(filled);

    expect(shownCells(undone)).toEqual(shownCells(beforeLast));
    expect(undone.undoCount).toBe(1);
  });

  test("押した1桁をすぐ消して元に戻ったら、戻せる手を残さないこと", () => {
    const session = play(started, [{ select: top }, 2, "erase"]);
    const undoable = canUndoNumberPyramidSession(session);

    expect(undoable).toBe(false);
  });

  test("続けて書いたメモの桁も1回で戻すこと", () => {
    const written = play(started, [{ select: upperLeft }, 1, 2, 1, 4], "memo");
    const undone = undoNumberPyramidSession(written);

    expect(undone.puzzleState.memos[upperLeft]).toEqual({
      numbers: [12],
      draft: null,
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

describe("correctionCount", () => {
  const cases: readonly [string, readonly Input[], number][] = [
    ["入れたマスのまま打ち直した数を数えない", [2, 1, 1, 9], 0],
    [
      "ほかのマスへ移った後で変えた数を数える",
      [2, 1, { select: upperLeft }, { select: top }, 1, 9],
      1,
    ],
    [
      "ほかのマスへ移った後で消した数を、桁の数によらず1回と数える",
      [2, 1, { select: upperLeft }, { select: top }, "erase", "erase"],
      1,
    ],
    [
      "ほかのマスへ移った後の待ったで消えた数を数える",
      [2, 1, { select: upperLeft }, "undo"],
      1,
    ],
    ["入れた直後の待ったを数えない", [2, 1, "undo"], 0],
    [
      "書きかけの続きを書くのを数えない",
      [2, { select: upperLeft }, { select: top }, 1],
      0,
    ],
    [
      "続けて直した2マスを1回と数える",
      [
        2,
        1,
        { select: upperLeft },
        7,
        { select: top },
        "erase",
        { select: upperLeft },
        "erase",
      ],
      1,
    ],
    [
      "空いたマスに入れてからまた直すと、別に数える",
      [
        2,
        1,
        { select: upperLeft },
        "undo",
        7,
        { select: top },
        { select: upperLeft },
        6,
      ],
      2,
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const { correctionCount } = play(started, [{ select: top }, ...inputs]);

    expect(correctionCount).toBe(expected);
  });

  test("盤面を戻して消えた数を、まとめて1回と数えること", () => {
    const entered = play(started, [{ select: top }, 2, 1, { select: 1 }, 2]);
    const { correctionCount } = restartNumberPyramidSession(entered);

    expect(correctionCount).toBe(1);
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

  test("上の段のメモが4個でいっぱいなら、書いてある数を消す数字だけを押せること", () => {
    const full = play(
      started,
      [{ select: upperLeft }, 9, 1, 2, 1, 4, 1, 6],
      "memo",
    );
    const first = listNumberPyramidSessionInputDigits(full, "memo");
    const second = listNumberPyramidSessionInputDigits(
      play(full, [1], "memo"),
      "memo",
    );

    expect(first).toEqual([1, 9]);
    expect(second).toEqual([2, 4, 6]);
  });
});

describe("canEraseNumberPyramidSessionCell", () => {
  const filled: readonly Input[] = [
    { select: 1 },
    2,
    { select: 2 },
    6,
    { select: 3 },
    4,
  ];
  const cases: readonly [string, readonly Input[], boolean][] = [
    ["自分で入れた数", [{ select: top }, 2], true],
    ["空いたマス", [{ select: top }], false],
    ["最初からある数", [{ select: clueCell }], false],
    ["足し算で埋まった数", [...filled, { select: top }], false],
  ];

  test.each(cases)("%sを消せるかに正しく答えること", (_, inputs, expected) => {
    const erasable = canEraseNumberPyramidSessionCell(play(started, inputs));

    expect(erasable).toBe(expected);
  });
});
