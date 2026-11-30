import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  emptyColumnExample,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  createSolitaireExampleBoard,
  findExamplePlacedColumn,
  findExampleTrialRejection,
  getSolitaireExampleHintPile,
  hasExampleBoardChanged,
  hasPlayedExampleTrial,
  judgeSolitaireExampleColumns,
  judgeSolitaireExampleSources,
  pressSolitaireExamplePile,
  type SolitaireExampleBoard,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";

/** 例の最初の姿から、`piles` を順に押した姿。 */
function pressAll(
  example: SolitaireHowToPlayExample,
  piles: readonly SolitairePile[],
): SolitaireExampleBoard {
  return piles.reduce(
    (board, pile) => pressSolitaireExamplePile(board, pile, example).board,
    createSolitaireExampleBoard(example),
  );
}

function column(columnIndex: number): SolitairePile {
  return { pile: "column", columnIndex };
}

const stock = { pile: "stock" } as const satisfies SolitairePile;
const waste = { pile: "waste" } as const satisfies SolitairePile;
const spadeFoundation = {
  pile: "foundation",
  suit: "spades",
} as const satisfies SolitairePile;
const heartFoundation = {
  pile: "foundation",
  suit: "hearts",
} as const satisfies SolitairePile;

/** 例と、その例で `piles` を押した姿。`test.each` に渡す。 */
function pressCase(
  example: SolitaireHowToPlayExample,
  piles: readonly SolitairePile[],
): { example: SolitaireHowToPlayExample; board: SolitaireExampleBoard } {
  return { example, board: pressAll(example, piles) };
}

describe("pressSolitaireExamplePile", () => {
  const board = createSolitaireExampleBoard(stackDestinationExample);

  test("置き元を選んでいて置けない列を押すと、本番と同じく受け付けず、選びを残して押した列を覚えること", () => {
    const { board: next, selection } = pressSolitaireExamplePile(
      board,
      column(2),
      stackDestinationExample,
    );

    expect(selection.type).toBe("invalid");
    expect(next.selectedSource).toEqual(column(0));
    expect(next.rejectedPile).toEqual(column(2));
  });

  test("置ける列を押すと、手を打って選びを解き、打った手を残すこと", () => {
    const { board: next } = pressSolitaireExamplePile(
      board,
      column(1),
      stackDestinationExample,
    );

    expect(next.selectedSource).toBeNull();
    expect(next.lastMove).toMatchObject({ kind: "transfer", cardCount: 1 });
  });
});

describe("hasExampleBoardChanged", () => {
  const cases = [
    ["置ける列へ置いた", pressCase(stackDestinationExample, [column(1)]), true],
    [
      "最初から選んでいる置き元を選ぶのをやめた",
      pressCase(stackDestinationExample, [column(0)]),
      false,
    ],
    [
      "置けない列を押して弾かれた",
      pressCase(stackDestinationExample, [column(2)]),
      false,
    ],
    [
      "選ぶのをやめてから例が見せる手と別の札を選んだ",
      pressCase(stackDestinationExample, [column(0), column(3)]),
      true,
    ],
    [
      "例が見せる手のとおりに置き元を選んだ",
      pressCase(moveOperationExample, [column(0)]),
      false,
    ],
  ] as const;

  test.each(cases)(
    "%s姿は %s を返すこと",
    (_, { example, board }, expected) => {
      const changed = hasExampleBoardChanged(board, example);

      expect(changed).toBe(expected);
    },
  );
});

describe("getSolitaireExampleHintPile", () => {
  const paths = [
    ["山札の例の最初の姿", pressCase(stockDrawExample, []), stock],
    ["山札の例の山札をめくった後", pressCase(stockDrawExample, [stock]), waste],
    [
      "山札の例の捨て札を選んだ後",
      pressCase(stockDrawExample, [stock, waste]),
      null,
    ],
    ["動かし方の例の最初の姿", pressCase(moveOperationExample, []), column(0)],
    [
      "動かし方の例の札を選んだ後",
      pressCase(moveOperationExample, [column(0)]),
      column(1),
    ],
    [
      "動かし方の例の札を置いた後",
      pressCase(moveOperationExample, [column(0), column(1)]),
      column(0),
    ],
    [
      "動かし方の例の残った札を選んだ後",
      pressCase(moveOperationExample, [column(0), column(1), column(0)]),
      column(0),
    ],
    [
      "動かし方の例の選ぶのをやめた後",
      pressCase(moveOperationExample, [
        column(0),
        column(1),
        column(0),
        column(0),
      ]),
      null,
    ],
    ["山札に戻す例の最初の姿", pressCase(stockRecycleExample, []), stock],
    [
      "山札に戻す例の捨て札を山札に戻した後",
      pressCase(stockRecycleExample, [stock]),
      stock,
    ],
    [
      "山札に戻す例の2枚めくった後",
      pressCase(stockRecycleExample, [stock, stock, stock]),
      stock,
    ],
    [
      "山札に戻す例の3枚めくって最初の盤面に戻った後",
      pressCase(stockRecycleExample, [stock, stock, stock, stock]),
      stock,
    ],
    [
      "選んでいる間に山札を押す例の最初の姿",
      pressCase(stockWhileSelectedExample, []),
      stock,
    ],
    [
      "選んでいる間に山札を押す例の山札を押した後",
      pressCase(stockWhileSelectedExample, [stock]),
      null,
    ],
    [
      "組札の押し方の例の最初の姿",
      pressCase(foundationPressExample, []),
      column(0),
    ],
    [
      "組札の押し方の例の並びを選んだ後",
      pressCase(foundationPressExample, [column(0)]),
      spadeFoundation,
    ],
    [
      "組札の押し方の例の組札へ運んだ後",
      pressCase(foundationPressExample, [column(0), spadeFoundation]),
      null,
    ],
    ["空いた列の例の最初の姿", pressCase(emptyColumnExample, []), column(1)],
    [
      "空いた列の例の並びを選んだ後",
      pressCase(emptyColumnExample, [column(1)]),
      column(3),
    ],
    [
      "置けない山を押した後",
      pressCase(stackDestinationExample, [column(3)]),
      null,
    ],
    [
      "最初から選んでいる置き元を選ぶのをやめた後",
      pressCase(runAmountExamples[0], [column(0)]),
      column(0),
    ],
    [
      "弾かれてから選び直した後",
      pressCase(stackDestinationExample, [column(3), column(0), column(0)]),
      column(1),
    ],
    [
      "例が見せる手から外れた札を選んだ後",
      pressCase(stackDestinationExample, [column(0), column(3)]),
      null,
    ],
  ] as const;

  test.each(paths)(
    "%sは、例が見せる手の次に押す山に付けるか、付けないこと",
    (_, { example, board }, expected) => {
      const hint = getSolitaireExampleHintPile(board, example);

      expect(hint).toEqual(expected);
    },
  );
});

describe("hasPlayedExampleTrial", () => {
  const [returnExample] = foundationReturnExamples;
  const [carryExample] = foundationOrderExamples;
  const [, partialRun] = runAmountExamples;
  const cases = [
    ["例が見せる手を打った", pressCase(returnExample, [column(0)]), true],
    [
      "例が見せる手を打ってから、置いた列を選んだ",
      pressCase(returnExample, [column(0), column(0)]),
      true,
    ],
    [
      "例が見せる手を打ってから、運んだ札を選んで空いた列へ置こうとして弾かれた",
      pressCase(carryExample, [heartFoundation, heartFoundation, column(0)]),
      true,
    ],
    [
      "例が見せる手を打ってから、札を元の組札へ運び直した",
      pressCase(returnExample, [column(0), column(0), spadeFoundation]),
      false,
    ],
    [
      "並びを置いてから元の列へ戻した",
      pressCase(partialRun, [column(1), column(1), column(0)]),
      false,
    ],
    ["まだ選んでいる", pressCase(returnExample, []), false],
  ] as const;

  test.each(cases)(
    "%s姿は %s を返すこと",
    (_, { example, board }, expected) => {
      const played = hasPlayedExampleTrial(board, example);

      expect(played).toBe(expected);
    },
  );
});

describe("findExampleTrialRejection", () => {
  const cases = [
    ["組札へ数の飛ぶ ♥5 を運ぶ手", foundationOrderExamples[1], "rank"],
    ["組札へ次の ♥4 を運ぶ手", foundationOrderExamples[0], null],
    ["組札の ♠5 を ♣6 へ置く手", foundationReturnExamples[1], "same-color"],
    ["組札の ♠5 を ♥6 へ置く手", foundationReturnExamples[0], null],
  ] as const;

  test.each(cases)("%sは %s を返すこと", (_, example, expected) => {
    const rejection = findExampleTrialRejection(
      createSolitaireExampleBoard(example),
      example,
    );

    expect(rejection).toBe(expected);
  });
});

describe("findExamplePlacedColumn", () => {
  const [returnExample] = foundationReturnExamples;
  const cases = [
    ["置いた", pressCase(returnExample, [column(0)]), 0],
    [
      "置いてから元の盤面に戻した",
      pressCase(returnExample, [column(0), column(0), spadeFoundation]),
      null,
    ],
  ] as const;

  test.each(cases)(
    "%s姿は %s を返すこと",
    (_, { example, board }, expected) => {
      const placed = findExamplePlacedColumn(board, example);

      expect(placed).toBe(expected);
    },
  );
});

describe("judgeSolitaireExampleColumns", () => {
  const { columns } = stackDestinationExample.layout;
  const initialBoard = createSolitaireExampleBoard(stackDestinationExample);
  const runSelectedBoard = pressAll(stackDestinationExample, [
    column(1),
    column(1),
  ]);
  const deselectedBoard = pressAll(stackDestinationExample, [column(0)]);

  test("列に重ねる例の最初の姿は、♠8 に置けて ♦8 は同じ色・♣9 は数違いで置けないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(initialBoard, columns);

    expect(verdicts).toEqual([
      null,
      { allowed: true },
      { allowed: false, rejection: "same-color" },
      { allowed: false, rejection: "rank" },
    ]);
  });

  test("2枚の並びを選ぶと、並びのうち数の合う札で比べ、♦8 にも ♣9 にも同じ色のわけを返し、空いた列には K でないわけを返すこと", () => {
    const verdicts = judgeSolitaireExampleColumns(runSelectedBoard, columns);

    expect(verdicts).toEqual([
      { allowed: false, rejection: "not-king" },
      null,
      { allowed: false, rejection: "same-color" },
      { allowed: false, rejection: "same-color" },
    ]);
  });

  test("置き元を選んでいなければ答えを返さないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(deselectedBoard, columns);

    expect(verdicts).toBeNull();
  });
});

describe("judgeSolitaireExampleSources", () => {
  const initialBoard = createSolitaireExampleBoard(emptyColumnExample);

  test("空いた列の例の最初の姿は、奥に札のある K の並びだけを動かせ、いちばん奥の K と K の無い並びは動かせないこと", () => {
    const verdicts = judgeSolitaireExampleSources(
      initialBoard,
      emptyColumnExample,
    );

    expect(verdicts).toEqual([
      { allowed: false, rejection: "bottom-king" },
      { allowed: true },
      { allowed: false, rejection: "not-king" },
      null,
    ]);
  });
});
