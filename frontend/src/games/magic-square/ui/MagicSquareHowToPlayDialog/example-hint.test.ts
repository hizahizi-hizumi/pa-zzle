import { selectMagicSquareSessionCell } from "@/games/magic-square/session/session";
import { createMagicSquareExampleSession } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import {
  createMagicSquareExampleHintProgress,
  findMagicSquareExampleHint,
  followMagicSquareExampleHint,
  type MagicSquareExampleGroupState,
  type MagicSquareExampleHintProgress,
  type MagicSquareExamplePress,
  pressMagicSquareExample,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-hint";
import {
  givenRuleExample,
  lineRuleExample,
  type MagicSquareHowToPlayExample,
  memoClearedOperationExample,
  memoOperationExample,
  placeOperationExample,
  replaceOperationExample,
  usedValueRuleExample,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";

const emptyRows = [". . . .", ". . . .", ". . . ."];
const region = { row: 0, column: 0, rowCount: 1, columnCount: 4 };

/** 1行目が「14（最初から置いてある数） 4 5 空き」の盤面。 */
const initial: MagicSquareExampleGroupState = {
  sessions: [
    createMagicSquareExampleSession({
      region,
      rows: ["14 +4 +5 .", ...emptyRows],
    }),
  ],
  inputMode: "value",
};

const selectEmptyCell: MagicSquareExamplePress = {
  kind: "cell",
  board: 0,
  cellIndex: 3,
};
const placeAnswer: MagicSquareExamplePress = {
  kind: "value",
  board: 0,
  value: 11,
};
const hints = [selectEmptyCell, placeAnswer];

/** `start` の面から押す手を順に押し、最後の面の状態と手がかりの進み具合を返す。 */
function pressAll(
  presses: readonly MagicSquareExamplePress[],
  hintPresses: readonly MagicSquareExamplePress[] = hints,
  start: MagicSquareExampleGroupState = initial,
): {
  state: MagicSquareExampleGroupState;
  progress: MagicSquareExampleHintProgress;
} {
  return presses.reduce(
    ({ state, progress }, pressed) => {
      const { state: next } = pressMagicSquareExample(state, pressed);
      return {
        state: next,
        progress: followMagicSquareExampleHint(
          hintPresses,
          progress,
          pressed,
          state,
          next,
          start,
        ),
      };
    },
    {
      state: start,
      progress: createMagicSquareExampleHintProgress(start),
    },
  );
}

function findHint(
  presses: readonly MagicSquareExamplePress[],
  hintPresses: readonly MagicSquareExamplePress[] = hints,
  start: MagicSquareExampleGroupState = initial,
) {
  const { state, progress } = pressAll(presses, hintPresses, start);
  return findMagicSquareExampleHint(hintPresses, progress, state);
}

describe("pressMagicSquareExample", () => {
  describe("2つの盤面の1つ目でマスを選んだ場合", () => {
    const twoBoards: MagicSquareExampleGroupState = {
      sessions: [
        selectMagicSquareSessionCell(initial.sessions[0]!, 3),
        initial.sessions[0]!,
      ],
      inputMode: "value",
    };

    test("2つ目の盤面のマスを選ぶと、そのマスを選び、1つ目の盤面の選びを外し、知らせを返さないこと", () => {
      const { state, operation } = pressMagicSquareExample(twoBoards, {
        kind: "cell",
        board: 1,
        cellIndex: 3,
      });

      const selected = state.sessions.map(
        ({ selectedCellIndex }) => selectedCellIndex,
      );

      expect({ selected, operation }).toEqual({
        selected: [null, 3],
        operation: null,
      });
    });

    test("2つ目の盤面の下の数を押すと、その盤面でマスを選んでいないので、受け取った状態のまま、選んだマスの無い不成立の知らせを返すこと", () => {
      const { state, operation } = pressMagicSquareExample(
        twoBoards,
        { kind: "value", board: 1, value: 11 },
        5,
      );

      expect(state).toBe(twoBoards);
      expect(operation).toEqual({
        id: 5,
        type: "rejected",
        cellIndex: null,
        value: 11,
      });
    });

    test("1つ目の盤面の下の数を押すと、選んだマスに数を置き、置いた知らせを返すこと", () => {
      const { state, operation } = pressMagicSquareExample(
        twoBoards,
        placeAnswer,
        5,
      );

      const cell = state.sessions[0]?.puzzleState.cells[3];

      expect(cell).toBe(11);
      expect(operation).toEqual({
        id: 5,
        type: "placed",
        cellIndex: 3,
        value: 11,
      });
    });
  });

  describe("メモの切り替えを押した場合", () => {
    test("面の入れ方をメモを書く入れ方にすること", () => {
      const { state } = pressMagicSquareExample(initial, { kind: "memo" });

      expect(state.inputMode).toBe("memo");
    });
  });

  describe("待ったで戻せる操作が無い場合", () => {
    test("待ったを押しても、受け取った状態をそのまま返すこと", () => {
      const { state } = pressMagicSquareExample(initial, {
        kind: "undo",
        board: 0,
      });

      expect(state).toBe(initial);
    });
  });
});

/** 例の最初の姿から手がかりの手を順に押していったときの、押す前ごとと、押し終えた後に示す手がかり。 */
function listHintsShownWhileFollowing(
  example: MagicSquareHowToPlayExample,
): (MagicSquareExamplePress | null)[] {
  const first: MagicSquareExampleGroupState = {
    sessions: example.boards.map(createMagicSquareExampleSession),
    inputMode: "value",
  };
  return Array.from({ length: example.hints.length + 1 }, (_, pressedCount) =>
    findHint(example.hints.slice(0, pressedCount), example.hints, first),
  );
}

describe("findMagicSquareExampleHint", () => {
  test("最初は、最初の手のマスを出すこと", () => {
    expect(findHint([])).toEqual(selectEmptyCell);
  });

  test("手がかりのマスを選ぶと、次の手の数を出すこと", () => {
    expect(findHint([selectEmptyCell])).toEqual(placeAnswer);
  });

  test("手がかりのマスを選んだ後に別のマスを選ぶと、選ぶマスへ手がかりを戻すこと", () => {
    const hint = findHint([
      selectEmptyCell,
      { kind: "cell", board: 0, cellIndex: 1 },
    ]);

    expect(hint).toEqual(selectEmptyCell);
  });

  test("手がかりの手を押し終えると、出さないこと", () => {
    expect(findHint(hints)).toBeNull();
  });

  test("手がかりから外れた数を置くと、盤面が手がかりの姿から離れるので出さないこと", () => {
    const hint = findHint([
      selectEmptyCell,
      { kind: "value", board: 0, value: 12 },
    ]);

    expect(hint).toBeNull();
  });

  test("手がかりから外れた数を外して最初の盤面に戻ると、選んだままのマスの次の手から出し直すこと", () => {
    const hint = findHint([
      selectEmptyCell,
      { kind: "value", board: 0, value: 12 },
      { kind: "value", board: 0, value: 12 },
    ]);

    expect(hint).toEqual(placeAnswer);
  });

  describe("手がかりの手を順に押した場合", () => {
    const examples = [
      ["置き方", placeOperationExample],
      ["置き換え", replaceOperationExample],
      ["メモ", memoOperationExample],
      ["メモが消える", memoClearedOperationExample],
      ["列の合計", lineRuleExample],
      ["数を1回ずつ", usedValueRuleExample],
      ["最初から置いてある数", givenRuleExample],
    ] as const satisfies readonly (readonly [
      string,
      MagicSquareHowToPlayExample,
    ])[];

    test.each(examples)(
      "%s の例は、押す前ごとにその手を示し、押し終えると手がかりを出さないこと",
      (_, example) => {
        const shown = listHintsShownWhileFollowing(example);

        expect(shown).toEqual([...example.hints, null]);
      },
    );
  });
});

describe("手がかりの手から外れた後に、手がかりの次の手と同じ所を押した場合", () => {
  const replaceHints: readonly MagicSquareExamplePress[] = [
    selectEmptyCell,
    placeAnswer,
    { kind: "value", board: 0, value: 9 },
  ];

  test("外れた盤面のままでは進めず、手がかりを出さないこと", () => {
    const hint = findHint(
      [selectEmptyCell, { kind: "value", board: 0, value: 12 }, placeAnswer],
      replaceHints,
    );

    expect(hint).toBeNull();
  });

  test("メモの入れ方で外れたメモを書いた後に、手がかりの数を押しても進めないこと", () => {
    const memoHints: readonly MagicSquareExamplePress[] = [
      selectEmptyCell,
      { kind: "memo" },
      { kind: "value", board: 0, value: 11 },
      { kind: "value", board: 0, value: 11 },
    ];

    const hint = findHint(
      [
        selectEmptyCell,
        { kind: "memo" },
        { kind: "value", board: 0, value: 1 },
        { kind: "value", board: 0, value: 11 },
      ],
      memoHints,
    );

    expect(hint).toBeNull();
  });

  test("外れた手を取り消して手がかりの姿に戻ると、同じ手からまた出すこと", () => {
    const hint = findHint(
      [
        selectEmptyCell,
        placeAnswer,
        { kind: "value", board: 0, value: 12 },
        { kind: "undo", board: 0 },
      ],
      replaceHints,
    );

    expect(hint).toEqual(replaceHints[2]);
  });
});

describe("受け付けられない手が手がかりの手の場合", () => {
  const givenHints: readonly MagicSquareExamplePress[] = [
    { kind: "cell", board: 0, cellIndex: 0 },
    { kind: "value", board: 0, value: 6 },
    { kind: "cell", board: 0, cellIndex: 2 },
    { kind: "value", board: 0, value: 6 },
  ];

  test("受け付けられなくても進め、次の手を出すこと", () => {
    const hint = findHint(givenHints.slice(0, 2), givenHints);

    expect(hint).toEqual(givenHints[2]);
  });

  test("手がかりの外の数を押して受け付けられなければ進めないこと", () => {
    const hint = findHint(
      [givenHints[0]!, { kind: "value", board: 0, value: 7 }],
      givenHints,
    );

    expect(hint).toEqual(givenHints[1]);
  });
});

describe("待ったで手がかりの姿へ戻した場合", () => {
  test("手がかりから外れた数を待ったで外すと、選んだままのマスの次の手から出し直すこと", () => {
    const hint = findHint([
      selectEmptyCell,
      { kind: "value", board: 0, value: 12 },
      { kind: "undo", board: 0 },
    ]);

    expect(hint).toEqual(placeAnswer);
  });
});
