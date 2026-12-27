import {
  PLAY_OPERATION_LABELS,
  PLAY_OPERATION_PHRASES,
} from "@/games/play-vocabulary";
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
  /** 見せる置き方。`parseTentsSolvedLayout` の記法に、張らない印 `x` を足して書く。 */
  rows: readonly string[];
  /** 外の数字のもとになる答え。渡さない例は、外の数字を出さない。 */
  answerRows?: readonly string[];
  /** 手がかりが示す手を、打つ順に並べる。 */
  hints: readonly TentsExampleHint[];
};

export type TentsExampleRule =
  | "pair"
  | "shared-tent"
  | "spacing"
  | "count"
  | "blocked-tree";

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
  { rule: "pair", rows: ["...", ".T.", "..."], hints: [press(3)] },
  { rule: "pair", rows: ["A..", ".TA", "..."], hints: [press(0)] },
];

/** 2本の木の隣にあるテントのマス。左の木とも下の木とも組になれる。 */
export const sharedTentCell = 2;

export const sharedTentExamples: TentsRuleExamplePair = [
  {
    rule: "shared-tent",
    rows: [".TA", "..T", "..A"],
    hints: [press(8), press(0)],
  },
  {
    rule: "shared-tent",
    rows: ["ATA", "..T", "..."],
    hints: [press(0), press(8)],
  },
];

export const spacingExamples: TentsRuleExamplePair = [
  { rule: "spacing", rows: ["TA.", "..T", "T.."], hints: [press(8)] },
  { rule: "spacing", rows: ["TA.", "A.T", "T.."], hints: [press(3), press(7)] },
];

const countAnswerRows = ["AT.", "T..", "A.."] as const;

export const countExamples: TentsRuleExamplePair = [
  {
    rule: "count",
    rows: ["AT.", "T..", "..."],
    answerRows: countAnswerRows,
    hints: [press(6)],
  },
  {
    rule: "count",
    rows: ["ATA", "T..", "..."],
    answerRows: countAnswerRows,
    hints: [press(2), press(6)],
  },
];

/** 右下の木のどちらの隣に張っても、ほかのテントとくっつかない。 */
export const unpairedTreeExample: TentsRuleExample = {
  rule: "pair",
  rows: ["ATA.", "T...", "A...", "...T"],
  hints: [press(2), press(11)],
};

export const blockedTreeExample: TentsRuleExample = {
  rule: "blocked-tree",
  rows: ["Tx.", "x..", "..."],
  hints: [press(1)],
};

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
  /** 渡したマスを、順に1回ずつ押す。 */
  | { type: "press"; cellIndices: readonly number[] }
  | { type: "undo"; count: number }
  | { type: "restart" };

export type TentsRemovalCountFlow = {
  moves: readonly TentsRemovalCountMove[];
  caption: string;
};

/** 答えのテントを木の隣でない右下にして、どこに張っても解けて流れが止まらないようにする。 */
export const removalCountAnswerRows = ["T.", ".A"] as const;

const flowTentCell = 1;
const flowNextCell = 2;
const flowOtherCell = 3;

/** ほかのマスを押してもテントが増えないよう、右下には張らない印を付けておく。 */
export const removalCountOpening: readonly TentsRemovalCountMove[] = [
  { type: "press", cellIndices: [flowOtherCell, flowOtherCell, flowTentCell] },
];

export const removalCountFlows: readonly TentsRemovalCountFlow[] = [
  {
    moves: [{ type: "press", cellIndices: [flowTentCell] }],
    caption: "ほかのマスを/押す前に/外す",
  },
  {
    moves: [
      { type: "press", cellIndices: [flowOtherCell] },
      { type: "press", cellIndices: [flowTentCell, flowNextCell] },
    ],
    caption: "ほかのマスを/押した後に/外して/また/ほかのマスを/押す",
  },
  {
    moves: [
      { type: "press", cellIndices: [flowOtherCell] },
      { type: "undo", count: 2 },
    ],
    caption: `ほかのマスを/押した後に/「${PLAY_OPERATION_PHRASES.undo}」で/消す`,
  },
  {
    moves: [{ type: "restart" }],
    caption: `「${PLAY_OPERATION_LABELS.restart}」で/消す`,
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
