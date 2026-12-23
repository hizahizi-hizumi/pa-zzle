import type { Make24Problem } from "@/games/make-24/problem/problem";
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";

/**
 * 例の下に添える言葉。
 * - `target`: 残った数が1つで24になったか。
 * - `equation`: 手がかりの手か、試した手の式と、24になるか。
 */
export type Make24ExampleCaption = "target" | "equation";

export type Make24HowToPlayExample = {
  label: string;
  cards: Make24Cards;
  /** 手がかりで順に見せる手。 */
  moves: readonly Make24Combination[];
  caption?: Make24ExampleCaption;
};

export function combineExampleCards(
  cards: Make24Cards,
  combinations: readonly Make24Combination[],
): Make24Cards {
  return combinations.reduce<Make24Cards>((current, combination) => {
    const result = combineMake24Cards(current, combination);
    if (result.status !== "combined") {
      throw new RangeError("Make 24 how-to-play example has an invalid move");
    }
    return result.cards;
  }, cards);
}

/** 4つの数を2つずつ合わせて、最後の2枚になった盤面。 */
function createLastPair(
  { numbers }: Make24Problem,
  left: Make24Combination,
  right: Make24Combination,
): Make24Cards {
  const cards = combineExampleCards(createMake24Cards(numbers), [left, right]);
  return [cards[left.secondIndex] ?? null, cards[right.secondIndex] ?? null];
}

const orderCards = createLastPair(
  make24GuideExampleProblems.order,
  { firstIndex: 2, operator: "multiply", secondIndex: 3 },
  { firstIndex: 0, operator: "multiply", secondIndex: 1 },
);

export const targetExample: Make24HowToPlayExample = {
  label: "24と2つの1が残った例",
  cards: combineExampleCards(
    createMake24Cards(make24GuideExampleProblems.target.numbers),
    [{ firstIndex: 2, operator: "multiply", secondIndex: 3 }],
  ),
  moves: [
    { firstIndex: 0, operator: "subtract", secondIndex: 1 },
    { firstIndex: 1, operator: "add", secondIndex: 3 },
  ],
  caption: "target",
};

export const orderExamples: readonly Make24HowToPlayExample[] = [
  {
    label: "30から6を引く例",
    cards: orderCards,
    moves: [{ firstIndex: 0, operator: "subtract", secondIndex: 1 }],
    caption: "equation",
  },
  {
    label: "6から30を引く例",
    cards: orderCards,
    moves: [{ firstIndex: 1, operator: "subtract", secondIndex: 0 }],
    caption: "equation",
  },
];

export const valueExamples: readonly Make24HowToPlayExample[] = [
  {
    label: "マイナス1に25を足す例",
    cards: createLastPair(
      make24GuideExampleProblems.negative,
      { firstIndex: 0, operator: "subtract", secondIndex: 1 },
      { firstIndex: 2, operator: "multiply", secondIndex: 3 },
    ),
    moves: [{ firstIndex: 0, operator: "add", secondIndex: 1 }],
    caption: "equation",
  },
  {
    label: "2分の1に48を掛ける例",
    cards: createLastPair(
      make24GuideExampleProblems.fraction,
      { firstIndex: 0, operator: "divide", secondIndex: 1 },
      { firstIndex: 2, operator: "multiply", secondIndex: 3 },
    ),
    moves: [{ firstIndex: 0, operator: "multiply", secondIndex: 1 }],
    caption: "equation",
  },
];

export const zeroExample: Make24HowToPlayExample = {
  label: "24を0で割る例",
  cards: createLastPair(
    make24GuideExampleProblems.zero,
    { firstIndex: 0, operator: "multiply", secondIndex: 3 },
    { firstIndex: 1, operator: "subtract", secondIndex: 2 },
  ),
  moves: [{ firstIndex: 0, operator: "divide", secondIndex: 1 }],
  caption: "equation",
};

export const pressExample: Make24HowToPlayExample = {
  label: "12から2を引いて1を足す例",
  cards: createMake24Cards(make24GuideExampleProblems.press.numbers),
  moves: [
    { firstIndex: 3, operator: "subtract", secondIndex: 2 },
    { firstIndex: 2, operator: "add", secondIndex: 1 },
  ],
};

/** 最後に残った数が24でなく、戻すほかに進めない盤面。 */
export const stuckFigureCards = combineExampleCards(orderCards, [
  { firstIndex: 0, operator: "add", secondIndex: 1 },
]);

export const goalStartCards = createMake24Cards(
  make24GuideExampleProblems.tutorial.numbers,
);

// 2手目でできた数を選んだまま3手目へ続け、できた数を次の計算に使うことを見せる。
export const goalMoves: readonly Make24Combination[] = [
  { firstIndex: 3, operator: "subtract", secondIndex: 1 },
  { firstIndex: 2, operator: "subtract", secondIndex: 0 },
  { firstIndex: 0, operator: "multiply", secondIndex: 1 },
];
