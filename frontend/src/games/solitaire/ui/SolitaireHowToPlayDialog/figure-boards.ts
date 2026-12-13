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

/**
 * 遊び方の例の盤面。
 * - `layout`: 並べる山。例が使う山だけにして、スマートフォンの幅の面に札を小さくせずに収める。
 * - `columnCardCapacity`: 列に取る高さ（札の枚数）。手を打った後にいちばん長くなる列が入る枚数にし、触っても面の高さを変えない。
 * - `selectedSource`: 最初から選んでおく置き元。本番でも選べる山にする。
 * - `presses`: 例が見せる手を打ち終えるまでに押す山を、押す順に並べる。押す所の手がかりはこの順に付ける。
 */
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

/**
 * 列に重ねられる札。左の列の ♥7 を選んでおき、手前が数の1つ大きく色の違う ♠8 の列にだけ置ける。
 * ほかの列は、手前が数は合うが同じ色の ♦8 の列と、色は違うが数の合わない ♣9 の列にする。♦8 の奥には ♥7 を置ける ♣8 を
 * 重ねておき、奥の札は相手にならず、いちばん手前の札だけで決まることを見せる。置けない2つの列は、わけの言葉が隣り合って続けて
 * 読めないよう、置ける列を挟んで両側に置く。
 */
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

/** 並びの動く枚数は置く所で変わる。どちらも左の列の ♠9 ♥8 ♣7 を選んでおき、置く所だけを替える。♦10 へは ♠9 から3枚、♣9 へは ♥8 から2枚が動く。 */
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

/**
 * 空いた列へ置ける並び。どちらも左の列を選んでおき、右の空いた列へ置く。
 * - 左: 奥に ♣3 のある ♥K から始まる並び。K から始まるので置ける。
 * - 右: いちばん奥にある ♦K から始まる列。丸ごと空いた列へ動かす手は、列を入れ替えるだけなので打てない。
 * 対の2つの盤面の高さをそろえるため、どちらの列にも、置いた後のいちばん長い列（3枚）の高さを取る。
 */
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

/**
 * 組札へ運べる札。♥ の組札はまだ空で、本番と同じく ♥ のマークの跡が見える。♥A は運べ、A でない ♥2 は運べない。
 */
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

/** 組札から列へ置ける札。♠ の組札のいちばん上の ♠5 を選んでおき、色の違う ♥6 には置け、同じ色の ♣6 には置けない。 */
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

/** 山札を押して1枚めくる。山札の ♠8 がめくれて、捨て札の ♣5 に重なる。 */
export const stockDrawExample = {
  state: createExampleState({
    stock: [card("spades", 8), card("hearts", 2)],
    waste: [card("clubs", 5)],
  }),
  layout: { topRow: [stock, waste], columns: [] },
  columnCardCapacity: 0,
  presses: [stock],
} as const satisfies SolitaireHowToPlayExample;

/**
 * 捨て札のいちばん上の札を動かす。本番と同じく上の段に山札と捨て札を並べ、捨て札の位置で捨て札だと読ませる。捨て札は ♣5 の上に
 * ♠8 が重なっていて、選べるのは上の ♠8 だけ。捨て札を選んで ♠8 を列の ♦9 へ置くと、下の ♣5 が捨て札のいちばん上に出る。
 * 最初は選ばずにおき、まだ何もしていない盤面に起きたことの言葉を出さない。
 */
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

/**
 * 空の山札を押して捨て札を山札へ戻し、同じ順でもう一周めくる。捨て札の ♣5・♠8・♥2 は、戻した後も ♣5・♠8・♥2 の順にめくれる。
 * 3枚めくり終えると最初の盤面に戻り、手がかりも最初から付け直すので、何周でも同じ順でめくれることを続けて見せられる。
 */
export const stockRecycleExample = {
  state: createExampleState({
    waste: [card("clubs", 5), card("spades", 8), card("hearts", 2)],
  }),
  layout: { topRow: [stock, waste], columns: [] },
  columnCardCapacity: 0,
  presses: [stock, stock, stock, stock],
} as const satisfies SolitaireHowToPlayExample;

/**
 * 動かし方。左の列の ♥8 を選び、もう一度押して選ぶのをやめてから、もう一度選んで右の列の ♠9 へ置く。
 * ♥8 の下の ♣4 とは並びにならないので、押した札と動く札が同じ1枚になる。置き終えた後に動かせる札は無い。
 */
export const moveOperationExample = {
  state: createExampleState({
    columns: [[card("clubs", 4), card("hearts", 8)], [card("spades", 9)]],
  }),
  layout: columnsOnly(2),
  columnCardCapacity: 2,
  presses: [column(0), column(0), column(0), column(1)],
} as const satisfies SolitaireHowToPlayExample;

/** 札を選んでいる間に山札を押す。列の ♥8 を選んでおき、山札を押すと、選ぶのをやめて ♠2 をめくる。その後に ♥8 をもう一度選ぶ。 */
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

/** 組札の押し方。列の ♥3 を選び、♥ の組札でなく左端の ♠ の組札を押しても、♥ の組札へ運ばれる。 */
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

/** 並びを選んで組札を押す。列の ♣4・♥3 の並びを選んで ♥ の組札を押すと、いちばん手前の ♥3 だけが運ばれ、♣4 は列に残る。 */
export const foundationRunExample = {
  state: createExampleState({
    columns: [[card("clubs", 4), card("hearts", 3)]],
    foundations: { hearts: 2 },
  }),
  layout: createFoundationLayout("hearts"),
  columnCardCapacity: 2,
  presses: [column(0), foundation("hearts")],
} as const satisfies SolitaireHowToPlayExample;

/** ゴールの盤面の手。配ったときの盤面から打ち、組札に52枚がそろう。 */
type SolitaireGoalFigure = {
  start: SolitaireState;
  layout: SolitaireBoardLayout;
  columnCardCapacity: number;
  moves: readonly SolitaireMove[];
};

/** 組札へ運ぶ順。A から K まで、数ごとに4つのマークを組札の並びの順に運び、4つの組札をそろえて積み上げていく。 */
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

/** 運ぶ順に、列の札は列から組札へ、山札の札はめくってから捨て札から組札へ運ぶ手。 */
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

/**
 * 配ったときの盤面（7つの列に1枚から7枚・山札24枚）から、列を動かす手を打たずに52枚を組札へ運び切る。
 * 盤面はプレイ画面と同じ並び（山札・捨て札・組札4つと7つの列）にし、場所の呼び名と本番の配置を結びつける。
 */
export const goalFigure: SolitaireGoalFigure = {
  start: createSolitaireInitialState(goalDeal.columns, goalDeal.stock),
  layout: solitaireFullLayout,
  columnCardCapacity: SOLITAIRE_COLUMN_COUNT,
  moves: listGoalMoves(),
};

/**
 * 取り消した手の流れのコマ。
 * - `selectedSource`: 次の矢印で動かす置き元。本番の選んだ姿で、どこから動かしたかを示す。
 * - `pressedPile`: 次の矢印の操作で押した山（山札をめくる手など、選んだ姿にならない山）。押せない図なので、無彩の枠で囲んで示す。
 */
export type SolitaireHowToPlayFrame = {
  state: SolitaireState;
  selectedSource?: SolitaireSource;
  pressedPile?: SolitairePile;
};

/**
 * 取り消した手の流れ1つ。始まりのコマから `step` の手を打った2つ目のコマへ進め、待ったで始まりのコマへ戻す。
 * `retractedMoveCount` は本番の数え方で数えた取り消した手。
 */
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

/**
 * 取り消した手の数え方の流れ。どちらも同じ始まりから、捨て札の ♠8 を列へ動かして取り消す流れと、
 * 山札をめくって取り消す流れを並べる。山札を押した手は、取り消しても数えない。
 */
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
