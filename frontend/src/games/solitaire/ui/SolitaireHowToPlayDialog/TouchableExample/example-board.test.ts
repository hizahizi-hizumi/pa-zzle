import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  emptyColumnExamples,
  foundationReturnExamples,
  moveOperationExample,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  createSolitaireExampleBoard,
  findExamplePlacedColumn,
  findExampleTrialRejection,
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
    ["置ける列へ置いた", stackDestinationExample, [column(1)], true],
    [
      "最初から選んでいる置き元を選ぶのをやめた",
      stackDestinationExample,
      [column(0)],
      false,
    ],
    ["置けない列を押して弾かれた", stackDestinationExample, [column(2)], false],
    [
      "選ぶのをやめてから例が見せる手と別の札を選んだ",
      stackDestinationExample,
      [column(0), column(3)],
      true,
    ],
    [
      "例が見せる手のとおりに置き元を選んだ",
      moveOperationExample,
      [column(0)],
      false,
    ],
  ] as const;

  test.each(cases)("%s姿は %s を返すこと", (_, example, piles, expected) => {
    const changed = hasExampleBoardChanged(pressAll(example, piles), example);

    expect(changed).toBe(expected);
  });
});

describe("getSolitaireExampleHintPile", () => {
  const drawPath = [
    ["最初の姿", [], stock],
    ["山札をめくった後", [stock], waste],
    ["捨て札を選んだ後", [stock, waste], null],
  ] as const;
  const movePath = [
    ["最初の姿", [], column(0)],
    ["札を選んだ後", [column(0)], column(1)],
    ["札を置いた後", [column(0), column(1)], column(1)],
    [
      "置いた札をもう一度選んだ後",
      [column(0), column(1), column(1)],
      column(1),
    ],
    ["選ぶのをやめた後", [column(0), column(1), column(1), column(1)], null],
  ] as const;
  const recyclePath = [
    ["最初の姿", [], stock],
    ["捨て札を山札に戻した後", [stock], stock],
    ["1枚めくった後", [stock, stock], stock],
    ["2枚めくって最初の盤面に戻った後", [stock, stock, stock], stock],
  ] as const;

  test.each(drawPath)(
    "山札の例の%sは、例が見せる手の次に押す山に付けること",
    (_, piles, expected) => {
      const hint = getSolitaireExampleHintPile(
        pressAll(stockDrawExample, piles),
        stockDrawExample,
      );

      expect(hint).toEqual(expected);
    },
  );

  test.each(movePath)(
    "動かし方の例の%sは、置く手と選ぶのをやめる手を順に付けること",
    (_, piles, expected) => {
      const hint = getSolitaireExampleHintPile(
        pressAll(moveOperationExample, piles),
        moveOperationExample,
      );

      expect(hint).toEqual(expected);
    },
  );

  test.each(recyclePath)(
    "山札に戻す例の%sは、山札に付け続けること",
    (_, piles, expected) => {
      const hint = getSolitaireExampleHintPile(
        pressAll(stockRecycleExample, piles),
        stockRecycleExample,
      );

      expect(hint).toEqual(expected);
    },
  );

  test("置けない山を押した後は付けないこと", () => {
    const hint = getSolitaireExampleHintPile(
      pressAll(stackDestinationExample, [column(3)]),
      stackDestinationExample,
    );

    expect(hint).toBeNull();
  });

  test("最初から選んでいる置き元を選ぶのをやめると、置き元に付け直すこと", () => {
    const selectedExample = emptyColumnExamples[0];

    const hint = getSolitaireExampleHintPile(
      pressAll(selectedExample, [column(0)]),
      selectedExample,
    );

    expect(hint).toEqual(column(0));
  });

  test("選び直すと、弾かれた後でもまた置き先に付けること", () => {
    const hint = getSolitaireExampleHintPile(
      pressAll(stackDestinationExample, [column(3), column(0), column(0)]),
      stackDestinationExample,
    );

    expect(hint).toEqual(column(1));
  });

  test("例が見せる手から外れた札を選ぶと付けないこと", () => {
    const hint = getSolitaireExampleHintPile(
      pressAll(stackDestinationExample, [column(0), column(3)]),
      stackDestinationExample,
    );

    expect(hint).toBeNull();
  });
});

describe("hasPlayedExampleTrial", () => {
  const [returnExample] = foundationReturnExamples;
  const [, partialRun] = runAmountExamples;
  const cases = [
    ["例が見せる手を打った", returnExample, [column(0)], true],
    [
      "例が見せる手を打ってから、札を元の組札へ運び直した",
      returnExample,
      [column(0), column(0), spadeFoundation],
      false,
    ],
    [
      "並びを置いてから元の列へ戻した",
      partialRun,
      [column(1), column(1), column(0)],
      false,
    ],
    ["まだ選んでいる", returnExample, [], false],
  ] as const;

  test.each(cases)("%s姿は %s を返すこと", (_, example, piles, expected) => {
    const played = hasPlayedExampleTrial(pressAll(example, piles), example);

    expect(played).toBe(expected);
  });
});

describe("findExampleTrialRejection", () => {
  const cases = [
    ["空いた列へ Q から始まる並びを置く手", emptyColumnExamples[1], "not-king"],
    ["組札の ♠5 を ♣6 へ置く手", foundationReturnExamples[1], "same-color"],
    ["置ける手", foundationReturnExamples[0], null],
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
  test("置いた後は置いた列を返し、元の盤面に戻した後は返さないこと", () => {
    const [returnExample] = foundationReturnExamples;

    const placed = findExamplePlacedColumn(
      pressAll(returnExample, [column(0)]),
      returnExample,
    );
    const returned = findExamplePlacedColumn(
      pressAll(returnExample, [column(0), column(0), spadeFoundation]),
      returnExample,
    );

    expect(placed).toBe(0);
    expect(returned).toBeNull();
  });
});

describe("judgeSolitaireExampleColumns", () => {
  test("列に重ねる例の最初の姿は、♠8 に置けて ♦8 は同じ色・♣9 は数違いで置けないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(
      createSolitaireExampleBoard(stackDestinationExample),
      stackDestinationExample.layout.columns,
    );

    expect(verdicts).toEqual([
      null,
      { allowed: true },
      { allowed: false, rejection: "same-color" },
      { allowed: false, rejection: "rank" },
    ]);
  });

  test("2枚の並びを選ぶと、並びのうち数の合う札で比べ、♦8 にも ♣9 にも同じ色のわけを返し、空いた列には K でないわけを返すこと", () => {
    const verdicts = judgeSolitaireExampleColumns(
      pressAll(stackDestinationExample, [column(1), column(1)]),
      stackDestinationExample.layout.columns,
    );

    expect(verdicts).toEqual([
      { allowed: false, rejection: "not-king" },
      null,
      { allowed: false, rejection: "same-color" },
      { allowed: false, rejection: "same-color" },
    ]);
  });

  test("置き元を選んでいなければ答えを返さないこと", () => {
    const verdicts = judgeSolitaireExampleColumns(
      pressAll(stackDestinationExample, [column(0)]),
      stackDestinationExample.layout.columns,
    );

    expect(verdicts).toBeNull();
  });
});
