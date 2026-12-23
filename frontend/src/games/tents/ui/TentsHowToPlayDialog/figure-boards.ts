import {
  parseTentsSolvedLayout,
  type TentsBoard,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import type { TentsLineNumbers } from "@/games/tents/ui/board/board-geometry";

export type TentsFigureState = {
  board: TentsBoard;
  placements: TentsPlacements;
};

export type TentsExampleHint =
  | { type: "press"; cellIndex: number }
  | { type: "sweep"; cellIndices: readonly number[] };

export type TentsHowToPlayExample = {
  /** 見せる置き方。`parseTentsSolvedLayout` の記法に、草 `x` を足して書く。 */
  rows: readonly string[];
  /** 外の数字のもとになる答え。渡さない例は、外の数字を出さない。 */
  answerRows?: readonly string[];
  /** 手がかりが示す手を、打つ順に並べる。形を見比べるだけの例では空にする。 */
  hints: readonly TentsExampleHint[];
};

export type TentsExampleRule =
  | "pair"
  | "shared-tent"
  | "spacing"
  | "count"
  | "blocked-tree"
  | "missing-tent";

export type TentsRuleExample = TentsHowToPlayExample & {
  rule: TentsExampleRule;
};

type TentsRuleExamplePair = readonly [TentsRuleExample, TentsRuleExample];

function parsePlacement(notation: string): TentsPlacement {
  if (notation === "A") {
    return "tent";
  }
  return notation === "x" ? "grass" : null;
}

export function parseTentsFigure(
  rows: readonly string[],
  answerRows: readonly string[] = rows,
): TentsFigureState {
  const { board } = parseTentsSolvedLayout(
    answerRows.map((row) => row.replaceAll("x", ".")),
  );
  return { board, placements: Array.from(rows.join(""), parsePlacement) };
}

export function getTentsExampleLineNumbers({
  answerRows,
}: TentsHowToPlayExample): TentsLineNumbers {
  return answerRows === undefined ? "hidden" : "shown";
}

function press(cellIndex: number): TentsExampleHint {
  return { type: "press", cellIndex };
}

export const pairExamples: TentsRuleExamplePair = [
  { rule: "pair", rows: ["...", "AT.", "..."], hints: [press(5)] },
  { rule: "pair", rows: ["A..", ".TA", "..."], hints: [press(0)] },
];

/** 2本の木の隣にあるテントのマス。左の木とも下の木とも組になれる。 */
export const sharedTentCell = 2;

export const sharedTentExamples: TentsRuleExamplePair = [
  { rule: "shared-tent", rows: [".TA", "..T", "..A"], hints: [] },
  { rule: "shared-tent", rows: ["ATA", "..T", "..."], hints: [] },
];

export const spacingExamples: TentsRuleExamplePair = [
  { rule: "spacing", rows: ["TA.", "..T", "T.A"], hints: [press(3)] },
  { rule: "spacing", rows: ["TA.", "A.T", "T.."], hints: [press(3)] },
];

const countAnswerRows = ["AT.", "T..", "A.."] as const;

export const countExamples: TentsRuleExamplePair = [
  {
    rule: "count",
    rows: countAnswerRows,
    answerRows: countAnswerRows,
    hints: [press(2)],
  },
  {
    rule: "count",
    rows: ["ATA", "T..", "..."],
    answerRows: countAnswerRows,
    hints: [press(2), press(6)],
  },
];

export const redTreeExamples: TentsRuleExamplePair = [
  { rule: "blocked-tree", rows: ["Tx.", "x..", "..."], hints: [press(1)] },
  {
    rule: "missing-tent",
    rows: ["ATA", "T..", "A.T"],
    hints: [press(2), press(5)],
  },
];

export const sweepExample: TentsHowToPlayExample = {
  rows: ["....", "..A.", "..T.", "...."],
  hints: [{ type: "sweep", cellIndices: [4, 5, 6, 7] }],
};

/** 1マスだけの盤面。`parseTentsSolvedLayout` は一辺2マス以上しか読まないので、じかに作る。 */
export function createCellFigure(placement: TentsPlacement): TentsFigureState {
  return {
    board: {
      size: 1,
      squares: ["ground"],
      rowTentCounts: [1],
      columnTentCounts: [1],
    },
    placements: [placement],
  };
}

export type TentsCycleFigure = {
  direction: TentsCycleDirection;
  /** 押すたびに変わる姿。最後は最初の姿に戻る。 */
  steps: readonly TentsPlacement[];
};

export const forwardCycleFigure: TentsCycleFigure = {
  direction: "forward",
  steps: [null, "tent", "grass", null],
};

export const backwardCycleFigure: TentsCycleFigure = {
  direction: "backward",
  steps: [null, "grass", "tent", null],
};

export type TentsRemovalCountMove =
  | { type: "press"; cellIndex: number; count?: number }
  | { type: "undo"; count: number }
  | { type: "restart" };

export type TentsRemovalCountFlow = {
  moves: readonly TentsRemovalCountMove[];
  /** 最後のコマから、1つ前のコマと同じ姿へ戻す手。 */
  returnMove?: TentsRemovalCountMove;
  caption: string;
};

/** 答えのテントを左下にして、右上に張っても解けて流れが止まらないようにする。 */
export const removalCountAnswerRows = ["T.", "A."] as const;

const flowTentCell = 1;
const flowOtherCell = 3;

/** ほかのマスを押してもテントが増えないよう、右下には草を生やしておく。 */
export const removalCountOpening: readonly TentsRemovalCountMove[] = [
  { type: "press", cellIndex: flowOtherCell, count: 2 },
  { type: "press", cellIndex: flowTentCell },
];

export const removalCountFlows: readonly TentsRemovalCountFlow[] = [
  {
    moves: [{ type: "press", cellIndex: flowTentCell }],
    caption: "張った直後に/続けて押す",
  },
  {
    moves: [{ type: "undo", count: 1 }],
    caption: "張った直後に/「待った」",
  },
  {
    moves: [
      { type: "press", cellIndex: flowOtherCell },
      { type: "press", cellIndex: flowTentCell },
    ],
    caption: "ほかのマスを/押した後に/外す",
  },
  {
    moves: [
      { type: "press", cellIndex: flowOtherCell },
      { type: "press", cellIndex: flowTentCell },
    ],
    returnMove: { type: "press", cellIndex: flowTentCell, count: 2 },
    caption: "外した直後に/続けて押して/テントに戻す",
  },
  {
    moves: [
      { type: "press", cellIndex: flowOtherCell },
      { type: "undo", count: 2 },
    ],
    caption: "ほかのマスを/押した後に/「待った」で消す",
  },
  {
    moves: [{ type: "restart" }],
    caption: "「盤面を戻す」で/消す",
  },
];

/** 出題で見る前に答えを見せないよう、問題集のどの盤面（一辺6マス以上）とも重ならない一辺5マスにする。 */
const goalRows = ["TA.AT", ".....", "AT..T", "..ATA", "....."] as const;

/** 上の行から順に張る。 */
const goalTentIndices = Array.from(goalRows.join("")).flatMap(
  (notation, cellIndex) => (notation === "A" ? [cellIndex] : []),
);

export const goalTentCount = goalTentIndices.length;

export function createGoalFigure(pitchedCount: number): TentsFigureState {
  const pitchedTents = goalTentIndices.slice(0, pitchedCount);
  const { board } = parseTentsFigure(goalRows);
  return {
    board,
    placements: board.squares.map((_, cellIndex) =>
      pitchedTents.includes(cellIndex) ? "tent" : null,
    ),
  };
}
