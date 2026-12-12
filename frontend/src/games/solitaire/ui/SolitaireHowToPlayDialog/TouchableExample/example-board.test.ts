import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  emptyColumnExamples,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  foundationRunExample,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
  wasteTopExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  createSolitaireExampleBoard,
  findExamplePlacedColumn,
  findExampleTrialRejection,
  findExampleTrialTransfer,
  getSolitaireExampleHintPile,
  hasExampleBoardChanged,
  hasPlayedExampleTrial,
  judgeSolitaireExampleColumns,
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

  test("置き元を選んでいて置けない列を押すと、本番と同じく受け付けず、選びと受け付けた押し方を残して押した列を覚えること", () => {
    const { board: next, selection } = pressSolitaireExamplePile(
      board,
      column(1),
      stackDestinationExample,
    );

    expect(selection.type).toBe("invalid");
    expect(next.selectedSource).toEqual(column(0));
    expect(next.lastAccepted).toBeNull();
    expect(next.rejectedPile).toEqual(column(1));
  });

  test("置ける列を押すと、手を打って選びを解き、打った手を残すこと", () => {
    const { board: next } = pressSolitaireExamplePile(
      board,
      column(2),
      stackDestinationExample,
    );

    expect(next.selectedSource).toBeNull();
    expect(next.lastAccepted).toBe("moved");
    expect(next.lastMove).toMatchObject({ kind: "transfer", cardCount: 1 });
  });

  test("捨て札を選んでから選ぶのをやめると、めくった手を残したまま、受け付けた押し方を選ぶのをやめたにすること", () => {
    const next = pressAll(stockDrawExample, [stock, waste, waste]);

    expect(next.lastMove).toEqual({ kind: "draw" });
    expect(next.lastAccepted).toBe("deselected");
  });
});

describe("hasExampleBoardChanged", () => {
  const cases = [
    ["置ける列へ置いた", pressCase(stackDestinationExample, [column(2)]), true],
    [
      "最初から選んでいる置き元を選ぶのをやめた",
      pressCase(stackDestinationExample, [column(0)]),
      false,
    ],
    [
      "置けない列を押して弾かれた",
      pressCase(stackDestinationExample, [column(1)]),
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
    [
      "例が見せる手のとおりに選ぶのをやめ、選び直して置いた",
      pressCase(moveOperationExample, [
        column(0),
        column(0),
        column(0),
        column(1),
      ]),
      true,
    ],
    [
      "山札に戻して最後の札までめくり、最初の盤面に戻った",
      pressCase(stockRecycleExample, [stock, stock, stock, stock]),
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
    ["山札の例の山札をめくった後", pressCase(stockDrawExample, [stock]), null],
    ["捨て札の例の最初の姿", pressCase(wasteTopExample, []), waste],
    [
      "捨て札の例の列へ置いた後",
      pressCase(wasteTopExample, [waste, column(0)]),
      null,
    ],
    ["動かし方の例の最初の姿", pressCase(moveOperationExample, []), column(0)],
    [
      "動かし方の例の札を選んだ後（選ぶのをやめる所）",
      pressCase(moveOperationExample, [column(0)]),
      column(0),
    ],
    [
      "動かし方の例の選ぶのをやめた後（選び直す所）",
      pressCase(moveOperationExample, [column(0), column(0)]),
      column(0),
    ],
    [
      "動かし方の例のもう一度選んだ後",
      pressCase(moveOperationExample, [column(0), column(0), column(0)]),
      column(1),
    ],
    [
      "動かし方の例の札を置いた後",
      pressCase(moveOperationExample, [
        column(0),
        column(0),
        column(0),
        column(1),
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
      "選んでいる間に山札を押す例の山札を押した後（もう一度選ぶ所）",
      pressCase(stockWhileSelectedExample, [stock]),
      column(0),
    ],
    [
      "選んでいる間に山札を押す例のもう一度選んだ後",
      pressCase(stockWhileSelectedExample, [stock, column(0)]),
      null,
    ],
    [
      "組札の押し方の例の最初の姿",
      pressCase(foundationPressExample, []),
      column(0),
    ],
    [
      "組札の押し方の例の札を選んだ後",
      pressCase(foundationPressExample, [column(0)]),
      spadeFoundation,
    ],
    [
      "何も選ばずに札の無い組札を押した後",
      pressCase(foundationPressExample, [spadeFoundation]),
      column(0),
    ],
    [
      "組札の押し方の例の組札へ運んだ後",
      pressCase(foundationPressExample, [column(0), spadeFoundation]),
      null,
    ],
    [
      "並びを組札へ運ぶ例の並びを選んだ後",
      pressCase(foundationRunExample, [column(0)]),
      heartFoundation,
    ],
    [
      "空いた列に置ける例の最初の姿",
      pressCase(emptyColumnExamples[0], []),
      column(1),
    ],
    [
      "空いた列に置ける例の置いた後",
      pressCase(emptyColumnExamples[0], [column(1)]),
      null,
    ],
    [
      "空いた列に置けない例の最初の姿",
      pressCase(emptyColumnExamples[1], []),
      null,
    ],
    [
      "組札へ運べない例の最初の姿",
      pressCase(foundationOrderExamples[1], []),
      null,
    ],
    [
      "置けない山を押した後",
      pressCase(stackDestinationExample, [column(1)]),
      null,
    ],
    [
      "選び直してから置けない山を押した後",
      pressCase(stackDestinationExample, [column(0), column(0), column(1)]),
      null,
    ],
    [
      "最初から選んでいる置き元を選ぶのをやめた後",
      pressCase(runAmountExamples[0], [column(0)]),
      column(0),
    ],
    [
      "弾かれてから選ぶのをやめた後",
      pressCase(stackDestinationExample, [column(1), column(0)]),
      column(0),
    ],
    [
      "弾かれてから選び直した後",
      pressCase(stackDestinationExample, [column(1), column(0), column(0)]),
      column(2),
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
      "例が見せる手を打ってから、運んだ札を組札から選んだ",
      pressCase(carryExample, [heartFoundation, heartFoundation]),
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
    ["空の ♥ の組札へ ♥2 を運ぶ手", foundationOrderExamples[1], "rank"],
    ["空の ♥ の組札へ ♥A を運ぶ手", foundationOrderExamples[0], null],
    [
      "いちばん奥の ♦K から始まる列を空いた列へ置く手",
      emptyColumnExamples[1],
      "bottom-king",
    ],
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

describe("findExampleTrialTransfer", () => {
  const [returnExample] = foundationReturnExamples;
  const initialTransfer = findExampleTrialTransfer(
    createSolitaireExampleBoard(returnExample),
    returnExample,
  );
  const returnedBoard = pressAll(returnExample, [
    column(0),
    column(0),
    spadeFoundation,
  ]);

  test("置いた札を元の組札へ運び直して最初の盤面に戻すと、最初の盤面と同じく打てる手を返すこと", () => {
    const transfer = findExampleTrialTransfer(returnedBoard, returnExample);

    expect(initialTransfer).not.toBeNull();
    expect(transfer).toEqual(initialTransfer);
  });
});

describe("findExamplePlacedColumn", () => {
  const [returnExample] = foundationReturnExamples;
  const cases = [
    ["置いた", pressCase(returnExample, [column(0)]), 0],
    [
      "置いた後に何も選ばずに空いた列を押して弾かれた",
      pressCase(stackDestinationExample, [column(2), column(0)]),
      2,
    ],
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
    column(2),
    column(2),
  ]);
  const deselectedBoard = pressAll(stackDestinationExample, [column(0)]);

  test("列に重ねる例の最初の姿は、いちばん手前の札で比べ、♠8 に置けて ♦8 は同じ色・♣9 は数違いで置けないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(initialBoard, columns);

    expect(verdicts).toEqual([
      null,
      { allowed: false, rejection: "same-color" },
      { allowed: true },
      { allowed: false, rejection: "rank" },
    ]);
  });

  test("2枚の並びを選ぶと、並びのうち数の合う札で比べ、♦8 にも ♣9 にも同じ色のわけを返し、空いた列には K 以外のわけを返すこと", () => {
    const verdicts = judgeSolitaireExampleColumns(runSelectedBoard, columns);

    expect(verdicts).toEqual([
      { allowed: false, rejection: "not-king" },
      { allowed: false, rejection: "same-color" },
      null,
      { allowed: false, rejection: "same-color" },
    ]);
  });

  test("置き元を選んでいなければ答えを返さないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(deselectedBoard, columns);

    expect(verdicts).toBeNull();
  });
});
