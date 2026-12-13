import { SOLITAIRE_STOCK_CARD_COUNT } from "@/games/solitaire/problem/problem";
import {
  createSolitaireCard,
  SOLITAIRE_KING_RANK,
  type SolitaireCard,
  type SolitaireSuit,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type {
  SolitaireMove,
  SolitaireSource,
} from "@/games/solitaire/puzzle/rules";
import {
  createSolitaireInitialState,
  emptySolitaireFoundations,
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireColumn,
  type SolitaireFoundations,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  type SolitaireBoardLayout,
  solitaireFullLayout,
} from "@/games/solitaire/ui/board/board-geometry";

export type SolitaireHowToPlayExample = {
  state: SolitaireState;
  layout: SolitaireBoardLayout;
  columnCardCapacity: number;
  selectedSource?: SolitaireSource;
  presses: readonly SolitairePile[];
};

function card(suit: SolitaireSuit, rank: number): SolitaireCard {
  return createSolitaireCard(suit, rank);
}

function createExampleState({
  columns = [],
  stock = [],
  waste = [],
  foundations = emptySolitaireFoundations,
}: {
  columns?: readonly SolitaireColumn[];
  stock?: readonly SolitaireCard[];
  waste?: readonly SolitaireCard[];
  foundations?: Partial<SolitaireFoundations>;
}): SolitaireState {
  return {
    columns,
    stock,
    waste,
    foundations: { ...emptySolitaireFoundations, ...foundations },
  };
}

function column(columnIndex: number): SolitairePile & { pile: "column" } {
  return { pile: "column", columnIndex };
}

function foundation(
  suit: SolitaireSuit,
): SolitairePile & { pile: "foundation" } {
  return { pile: "foundation", suit };
}

const stock = { pile: "stock" } as const satisfies SolitairePile;
const waste = { pile: "waste" } as const satisfies SolitairePile;

function columnsOnly(count: number): SolitaireBoardLayout {
  return {
    topRow: [],
    columns: Array.from({ length: count }, (_, index) => index),
  };
}

export const stackDestinationExample = {
  state: createExampleState({
    columns: [
      [card("hearts", 7)],
      [card("clubs", 8), card("diamonds", 8)],
      [card("diamonds", 12), card("spades", 8)],
      [card("diamonds", 4), card("clubs", 9)],
    ],
  }),
  layout: columnsOnly(4),
  columnCardCapacity: 3,
  selectedSource: column(0),
  presses: [column(2)],
} as const satisfies SolitaireHowToPlayExample;

export const runAmountExamples = [
  {
    state: createExampleState({
      columns: [
        [card("spades", 9), card("hearts", 8), card("clubs", 7)],
        [card("diamonds", 10)],
      ],
    }),
    layout: columnsOnly(2),
    columnCardCapacity: 4,
    selectedSource: column(0),
    presses: [column(1)],
  },
  {
    state: createExampleState({
      columns: [
        [card("spades", 9), card("hearts", 8), card("clubs", 7)],
        [card("clubs", 9)],
      ],
    }),
    layout: columnsOnly(2),
    columnCardCapacity: 4,
    selectedSource: column(0),
    presses: [column(1)],
  },
] as const satisfies readonly [
  SolitaireHowToPlayExample,
  SolitaireHowToPlayExample,
];

export const emptyColumnExamples = [
  {
    state: createExampleState({
      columns: [
        [
          card("clubs", 3),
          card("hearts", SOLITAIRE_KING_RANK),
          card("spades", 12),
        ],
        [],
      ],
    }),
    layout: columnsOnly(2),
    columnCardCapacity: 3,
    selectedSource: column(0),
    presses: [column(1)],
  },
  {
    state: createExampleState({
      columns: [[card("diamonds", SOLITAIRE_KING_RANK), card("clubs", 12)], []],
    }),
    layout: columnsOnly(2),
    columnCardCapacity: 3,
    selectedSource: column(0),
    presses: [column(1)],
  },
] as const satisfies readonly [
  SolitaireHowToPlayExample,
  SolitaireHowToPlayExample,
];

/**
 * 組札の例の盤面。本番と同じく組札を右上に置き、列を左下に置く。例が使うマークの組札だけを並べる。ほかのマークの組札を並べると、
 * 押しても札のマークの組札へ運ばれて「運べた」と出て、例が教えるマークごとの順と食い違って見えるため。
 */
function createFoundationLayout(suit: SolitaireSuit): SolitaireBoardLayout {
  return {
    topRow: [null, foundation(suit)],
    columns: [0],
  };
}

export const foundationOrderExamples = [
  {
    state: createExampleState({
      columns: [[card("hearts", 1)]],
    }),
    layout: createFoundationLayout("hearts"),
    columnCardCapacity: 1,
    selectedSource: column(0),
    presses: [foundation("hearts")],
  },
  {
    state: createExampleState({
      columns: [[card("hearts", 2)]],
    }),
    layout: createFoundationLayout("hearts"),
    columnCardCapacity: 1,
    selectedSource: column(0),
    presses: [foundation("hearts")],
  },
] as const satisfies readonly [
  SolitaireHowToPlayExample,
  SolitaireHowToPlayExample,
];

export const foundationReturnExamples = [
  {
    state: createExampleState({
      columns: [[card("hearts", 6)]],
      foundations: { spades: 5 },
    }),
    layout: createFoundationLayout("spades"),
    columnCardCapacity: 2,
    selectedSource: foundation("spades"),
    presses: [column(0)],
  },
  {
    state: createExampleState({
      columns: [[card("clubs", 6)]],
      foundations: { spades: 5 },
    }),
    layout: createFoundationLayout("spades"),
    columnCardCapacity: 2,
    selectedSource: foundation("spades"),
    presses: [column(0)],
  },
] as const satisfies readonly [
  SolitaireHowToPlayExample,
  SolitaireHowToPlayExample,
];

const stockLayout: SolitaireBoardLayout = {
  topRow: [stock, waste],
  columns: [0],
};

export const stockDrawExample = {
  state: createExampleState({
    stock: [card("spades", 8), card("hearts", 2)],
    waste: [card("clubs", 5)],
  }),
  layout: { topRow: [stock, waste], columns: [] },
  columnCardCapacity: 0,
  presses: [stock],
} as const satisfies SolitaireHowToPlayExample;

export const wasteTopExample = {
  state: createExampleState({
    columns: [[card("diamonds", 9)]],
    stock: [card("hearts", 2)],
    waste: [card("clubs", 5), card("spades", 8)],
  }),
  layout: stockLayout,
  columnCardCapacity: 2,
  presses: [waste, column(0)],
} as const satisfies SolitaireHowToPlayExample;

export const stockRecycleExample = {
  state: createExampleState({
    waste: [card("clubs", 5), card("spades", 8), card("hearts", 2)],
  }),
  layout: { topRow: [stock, waste], columns: [] },
  columnCardCapacity: 0,
  presses: [stock, stock, stock, stock],
} as const satisfies SolitaireHowToPlayExample;

export const moveOperationExample = {
  state: createExampleState({
    columns: [[card("clubs", 4), card("hearts", 8)], [card("spades", 9)]],
  }),
  layout: columnsOnly(2),
  columnCardCapacity: 2,
  presses: [column(0), column(0), column(0), column(1)],
} as const satisfies SolitaireHowToPlayExample;

export const stockWhileSelectedExample = {
  state: createExampleState({
    columns: [[card("hearts", 8)]],
    stock: [card("spades", 2), card("diamonds", 11)],
  }),
  layout: stockLayout,
  columnCardCapacity: 1,
  selectedSource: column(0),
  presses: [stock, column(0)],
} as const satisfies SolitaireHowToPlayExample;

export const foundationPressExample = {
  state: createExampleState({
    columns: [[card("hearts", 3)]],
    foundations: { hearts: 2 },
  }),
  layout: {
    topRow: solitaireSuits.map(foundation),
    columns: [0],
  },
  columnCardCapacity: 1,
  presses: [column(0), foundation("spades")],
} as const satisfies SolitaireHowToPlayExample;

export const foundationRunExample = {
  state: createExampleState({
    columns: [[card("clubs", 4), card("hearts", 3)]],
    foundations: { hearts: 2 },
  }),
  layout: createFoundationLayout("hearts"),
  columnCardCapacity: 2,
  presses: [column(0), foundation("hearts")],
} as const satisfies SolitaireHowToPlayExample;

type SolitaireGoalFigure = {
  start: SolitaireState;
  layout: SolitaireBoardLayout;
  columnCardCapacity: number;
  moves: readonly SolitaireMove[];
};

const goalCarryOrder: readonly SolitaireCard[] = Array.from(
  { length: SOLITAIRE_KING_RANK },
  (_, index) => index + 1,
).flatMap((rank) => solitaireSuits.map((suit) => card(suit, rank)));

/**
 * 運ぶ順の札ごとの配り先（山札か列の番号）。山札の24枚が運ぶ順の中に散らばるよう、山札の札は順の中に等しい間で置く。
 * 列の札は、運ぶ順に、7つの列のいちばん手前の段・手前から2枚目の段…の順に、段ごとに左の列から置く。
 * どの列も手前の札ほど先に運ぶので、列の札は列を動かす手を打たずに、いちばん手前から組札へ運べる。
 */
function listGoalCardSources(): readonly ("stock" | number)[] {
  const stockCount = SOLITAIRE_STOCK_CARD_COUNT;
  const columnSlots = Array.from(
    { length: SOLITAIRE_COLUMN_COUNT },
    (_, depth) =>
      Array.from(
        { length: SOLITAIRE_COLUMN_COUNT - depth },
        (_, offset) => depth + offset,
      ),
  ).flat();
  return goalCarryOrder.map((_, index) => {
    const isStockCard =
      Math.floor(((index + 1) * stockCount) / goalCarryOrder.length) >
      Math.floor((index * stockCount) / goalCarryOrder.length);
    return isStockCard ? "stock" : (columnSlots.shift() ?? "stock");
  });
}

const goalCardSources = listGoalCardSources();

/** 配ったときの列（奥から手前の順）と山札（めくる順）。列の札は手前から奥へ置いたので、運ぶ順の逆に並べる。 */
function dealGoalCards(): {
  columns: SolitaireColumn[];
  stock: SolitaireCard[];
} {
  const columns: SolitaireCard[][] = Array.from(
    { length: SOLITAIRE_COLUMN_COUNT },
    () => [],
  );
  const stock: SolitaireCard[] = [];
  goalCarryOrder.forEach((goalCard, index) => {
    const source = goalCardSources[index];
    if (source === "stock") {
      stock.push(goalCard);
    } else if (source !== undefined) {
      columns[source]!.unshift(goalCard);
    }
  });
  return { columns, stock };
}

function listGoalMoves(): SolitaireMove[] {
  return goalCardSources.flatMap((source): SolitaireMove[] => {
    const destination = { pile: "foundation" } as const;
    return source === "stock"
      ? [
          { kind: "draw" },
          {
            kind: "transfer",
            source: { pile: "waste" },
            destination,
            cardCount: 1,
          },
        ]
      : [
          {
            kind: "transfer",
            source: column(source),
            destination,
            cardCount: 1,
          },
        ];
  });
}

const goalDeal = dealGoalCards();

export const goalFigure: SolitaireGoalFigure = {
  start: createSolitaireInitialState(goalDeal.columns, goalDeal.stock),
  layout: solitaireFullLayout,
  columnCardCapacity: SOLITAIRE_COLUMN_COUNT,
  moves: listGoalMoves(),
};

export type SolitaireHowToPlayFrame = {
  state: SolitaireState;
  selectedSource?: SolitaireSource;
  pressedPile?: SolitairePile;
};

export type SolitaireRetractionFlow = {
  frames: readonly [SolitaireHowToPlayFrame, SolitaireHowToPlayFrame];
  step: "move" | "draw";
  retractedMoveCount: number;
};

export const retractionFlowLayout = stockLayout;

const retractionStart = createExampleState({
  columns: [[card("diamonds", 9)]],
  stock: [card("hearts", 2)],
  waste: [card("spades", 8)],
});

export const retractionFlows: readonly SolitaireRetractionFlow[] = [
  {
    frames: [
      { state: retractionStart, selectedSource: { pile: "waste" } },
      {
        state: createExampleState({
          columns: [[card("diamonds", 9), card("spades", 8)]],
          stock: [card("hearts", 2)],
        }),
      },
    ],
    step: "move",
    retractedMoveCount: 1,
  },
  {
    frames: [
      { state: retractionStart, pressedPile: stock },
      {
        state: createExampleState({
          columns: [[card("diamonds", 9)]],
          waste: [card("spades", 8), card("hearts", 2)],
        }),
      },
    ],
    step: "draw",
    retractedMoveCount: 0,
  },
];
