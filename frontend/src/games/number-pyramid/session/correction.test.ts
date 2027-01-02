import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  createNumberPyramidSession,
  restartNumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  type NumberPyramidTestInput as Input,
  playNumberPyramidInputs as play,
} from "@/games/number-pyramid/session/session.test-support";

/** 答えは下の段から 5 3 1 4、8 4 5、12 9、21。 */
const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 . . ."]);
const started = createNumberPyramidSession({ clues }, 1_000);

const clueCell = 0;
const baseA = 1;
const baseB = 2;
const baseC = 3;
const upperLeft = 4;
const top = 9;

describe("数を消すか変えた場合の数え方", () => {
  const enteredTop = [
    { select: top },
    2,
    1,
    { select: upperLeft },
  ] as const satisfies readonly Input[];
  const enteredBase = [
    { select: baseA },
    1,
    { select: baseB },
    3,
    { select: baseC },
    4,
  ] as const satisfies readonly Input[];
  const enteredBaseAndUpper = [
    { select: baseA },
    2,
    { select: upperLeft },
    7,
    { select: baseA },
  ] as const satisfies readonly Input[];

  const uncounted: readonly [string, readonly Input[]][] = [
    ["入れてすぐの打ち直しは、1度目なら", [{ select: top }, 2, 1, 1, 9]],
    ["入れてすぐの待ったは", [{ select: top }, 2, 1, "undo"]],
    [
      "桁の足りないまま移った数を、戻って打ち終えるのは",
      [{ select: top }, 2, { select: upperLeft }, { select: top }, 1],
    ],
  ];

  test.each(uncounted)("%s数えないこと", (_, inputs) => {
    const { corrections } = play(started, [...inputs, { select: clueCell }]);

    expect(corrections.count).toBe(0);
  });

  const countedOnce: readonly [string, readonly Input[]][] = [
    [
      "ほかのマスへ移った後で変えた数を",
      [...enteredTop, { select: top }, 1, 9],
    ],
    [
      "ほかのマスへ移った後で、同じ数に書き直した数を",
      [...enteredTop, { select: top }, 2, 1],
    ],
    [
      "ほかのマスへ移った後で、1桁ずつ消した数を",
      [...enteredTop, { select: top }, "erase", "erase"],
    ],
    ["ほかのマスへ移った後の待ったで消えた数を", [...enteredTop, "undo"]],
    [
      "入れてすぐの打ち直しを、同じマスで2度したときの2度目を",
      [{ select: top }, 2, 1, 1, 9, 2, 1],
    ],
    [
      "消したマスに、数を入れ直すまでを",
      [...enteredBase, { select: baseA }, "erase", 2],
    ],
    [
      "続けて消した3マスを",
      [
        ...enteredBase,
        { select: baseA },
        "erase",
        { select: baseB },
        "erase",
        { select: baseC },
        "erase",
      ],
    ],
    [
      "続けて上書きした3マスを",
      [
        ...enteredBase,
        { select: baseA },
        3,
        { select: baseB },
        4,
        { select: baseC },
        6,
      ],
    ],
    [
      "3マスとも消してから、入れ直すまでを",
      [
        ...enteredBase,
        { select: baseA },
        "erase",
        { select: baseB },
        "erase",
        { select: baseC },
        "erase",
        { select: baseA },
        3,
        { select: baseB },
        4,
        { select: baseC },
        6,
      ],
    ],
    [
      "消した数を別のマスへ上書きし、消したマスに残りの数を入れるまでを",
      [
        ...enteredBase,
        { select: baseA },
        "erase",
        { select: baseB },
        1,
        { select: baseA },
        3,
      ],
    ],
    [
      "下のマスに続けて、上のマスを変えるまでを",
      [...enteredBaseAndUpper, 3, { select: upperLeft }, 8],
    ],
    [
      "上のマスに続けて、下のマスを変えるまでを",
      [...enteredBaseAndUpper, { select: upperLeft }, 8, { select: baseA }, 3],
    ],
  ];

  test.each(countedOnce)("%s、まとめて1回と数えること", (_, inputs) => {
    const { corrections } = play(started, [...inputs, { select: clueCell }]);

    expect(corrections.count).toBe(1);
  });

  const countedTwice: readonly [string, readonly Input[]][] = [
    [
      "続けて変えている間に、同じマスをもう一度変えると",
      [
        ...enteredBase,
        { select: baseA },
        3,
        { select: baseB },
        4,
        { select: baseA },
        6,
      ],
    ],
    [
      "消して入れ直した数を、移った後でまた消すと",
      [
        ...enteredTop,
        "undo",
        1,
        9,
        { select: upperLeft },
        { select: top },
        "erase",
      ],
    ],
    [
      "空いたマスに新しい数を入れた後で、ほかの数を変えると",
      [
        ...enteredTop,
        { select: top },
        1,
        9,
        { select: baseA },
        2,
        { select: baseB },
        6,
        { select: baseA },
        3,
      ],
    ],
  ];

  test.each(countedTwice)("%s、2回目と数えること", (_, inputs) => {
    const { corrections } = play(started, [...inputs, { select: clueCell }]);

    expect(corrections.count).toBe(2);
  });
});

describe("回数を増やす時機", () => {
  const enteredTop = [
    { select: top },
    2,
    1,
    { select: upperLeft },
    { select: top },
  ] as const satisfies readonly Input[];

  /** 1手ごとに、画面に見せる回数。 */
  function readShownCounts(inputs: readonly Input[]): number[] {
    return inputs.map(
      (_, index) => play(started, inputs.slice(0, index + 1)).corrections.count,
    );
  }

  test("消したその場で1回増え、待ったで戻しても減らないこと", () => {
    const shown = readShownCounts([
      ...enteredTop,
      "erase",
      "undo",
      { select: upperLeft },
    ]);

    expect(shown).toEqual([0, 0, 0, 0, 0, 1, 1, 1]);
  });

  test("変え始めたその場で1回増え、続けて打ち終えても、元の数に戻しても、そのままにすること", () => {
    const shown = readShownCounts([
      ...enteredTop,
      1,
      9,
      "undo",
      { select: upperLeft },
    ]);

    expect(shown).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1]);
  });
});

describe("盤面を戻した場合の数え方", () => {
  const cases: readonly [string, readonly Input[], number][] = [
    ["桁を打ち終えた数が無ければ、数えない", [{ select: top }, 2], 0],
    [
      "消えた2つの数を、まとめて1回と数える",
      [{ select: top }, 2, 1, { select: baseA }, 2],
      1,
    ],
    [
      "続けて消した数と、盤面を戻して消えた残りの数を、まとめて1回と数える",
      [
        { select: top },
        2,
        1,
        { select: baseA },
        2,
        { select: top },
        "erase",
        "erase",
      ],
      1,
    ],
  ];

  test.each(cases)("%sこと", (_, inputs, expected) => {
    const { corrections } = restartNumberPyramidSession(play(started, inputs));

    expect(corrections.count).toBe(expected);
  });
});
