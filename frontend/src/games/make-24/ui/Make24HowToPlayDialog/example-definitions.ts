import type { Make24Selection } from "@/games/make-24/play/press";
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
 * - `outcome`: 手がかりの手か、試した手の式と答え。
 * - `calculation`: 手がかりの手か、試した手の式と、計算できるか。
 */
export type Make24ExampleCaption = "target" | "outcome" | "calculation";

export type Make24HowToPlayExample = {
  label: string;
  cards: Make24Cards;
  initialSelection?: Make24Selection;
  /** 手がかりで順に見せる手。 */
  moves: readonly Make24Combination[];
  /** 例の盤面までに打った手と、その前の盤面。渡すと「待った」を置き、1つだけ残ったら「待った」へ手がかりを付ける。 */
  past?: {
    performed: readonly Make24Combination[];
    history: readonly Make24Cards[];
  };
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
    caption: "outcome",
  },
  {
    label: "6から30を引く例",
    cards: orderCards,
    moves: [{ firstIndex: 1, operator: "subtract", secondIndex: 0 }],
    caption: "outcome",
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
    caption: "calculation",
  },
  {
    label: "2分の1に48を掛ける例",
    cards: createLastPair(
      make24GuideExampleProblems.fraction,
      { firstIndex: 0, operator: "divide", secondIndex: 1 },
      { firstIndex: 2, operator: "multiply", secondIndex: 3 },
    ),
    moves: [{ firstIndex: 0, operator: "multiply", secondIndex: 1 }],
    caption: "calculation",
  },
];

// 計算できる手を試したときに、最後の1枚が残って行き止まりの色にならないよう、ほかの数を残す。
export const zeroExample: Make24HowToPlayExample = {
  label: "8を0で割る例",
  cards: combineExampleCards(
    createMake24Cards(make24GuideExampleProblems.zero.numbers),
    [{ firstIndex: 1, operator: "subtract", secondIndex: 2 }],
  ),
  moves: [{ firstIndex: 3, operator: "divide", secondIndex: 2 }],
  caption: "calculation",
};

export const pressExample: Make24HowToPlayExample = {
  label: "8と3で計算する例",
  cards: createLastPair(
    make24GuideExampleProblems.tutorial,
    { firstIndex: 3, operator: "subtract", secondIndex: 1 },
    { firstIndex: 2, operator: "subtract", secondIndex: 0 },
  ),
  moves: [{ firstIndex: 0, operator: "multiply", secondIndex: 1 }],
};

export const chainExample: Make24HowToPlayExample = {
  label: "できた10で計算を続ける例",
  cards: combineExampleCards(
    createMake24Cards(make24GuideExampleProblems.chain.numbers),
    [{ firstIndex: 3, operator: "add", secondIndex: 2 }],
  ),
  initialSelection: { cardIndex: 2, operator: null, automatic: true },
  moves: [
    { firstIndex: 2, operator: "subtract", secondIndex: 0 },
    { firstIndex: 0, operator: "multiply", secondIndex: 1 },
  ],
};

export const reselectExample: Make24HowToPlayExample = {
  label: "選んだ6を30に選び直す例",
  cards: orderCards,
  initialSelection: { cardIndex: 1, operator: null },
  moves: [{ firstIndex: 0, operator: "subtract", secondIndex: 1 }],
};

const stuckStartCards = createMake24Cards(
  make24GuideExampleProblems.order.numbers,
);

const stuckPastMoves: readonly Make24Combination[] = [
  { firstIndex: 2, operator: "multiply", secondIndex: 3 },
  { firstIndex: 0, operator: "multiply", secondIndex: 1 },
];

const stuckPerformed: readonly Make24Combination[] = [
  ...stuckPastMoves,
  { firstIndex: 3, operator: "add", secondIndex: 1 },
];

export const stuckExample: Make24HowToPlayExample = {
  label: "36だけが残った例",
  cards: combineExampleCards(stuckStartCards, stuckPerformed),
  moves: [
    ...stuckPastMoves,
    { firstIndex: 3, operator: "subtract", secondIndex: 1 },
  ],
  past: {
    performed: stuckPerformed,
    history: stuckPerformed.map((_, index) =>
      combineExampleCards(stuckStartCards, stuckPerformed.slice(0, index)),
    ),
  },
};

export const goalStartCards = createMake24Cards(
  make24GuideExampleProblems.tutorial.numbers,
);

// 2手目でできた数を選んだまま3手目へ続け、できた数を次の計算に使うことを見せる。
export const goalMoves: readonly Make24Combination[] = [
  { firstIndex: 3, operator: "subtract", secondIndex: 1 },
  { firstIndex: 2, operator: "subtract", secondIndex: 0 },
  { firstIndex: 0, operator: "multiply", secondIndex: 1 },
];
