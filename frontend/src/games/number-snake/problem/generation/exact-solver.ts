import {
  type Candidates,
  createReadingState,
  type PathCells,
  type PathOrder,
  placeAll,
  placeOne,
  type ReadingState,
  readCandidates,
  readCellDecisions,
  readCoverage,
  readNumberDecisions,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  type CellGrid,
  type CellMask,
  countCells,
  createCellGrid,
  NO_CELLS,
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";

type AnswerSearch = {
  grid: CellGrid;
  answerLimit: number;
  /** 調べる局面の数の上限。計算を打ち切る都合の値で、人の解く力とは関わらない。 */
  nodeLimit: number;
  answers: PathCells[];
  nodeCount: number;
};

type SettledState =
  | { status: "dead-end" }
  | { status: "answer" }
  | { status: "open"; state: ReadingState; candidates: Candidates };

/** 数字の読みとマスの読みで決まる所を、決まらなくなるまで置く。 */
function settle(grid: CellGrid, initialState: ReadingState): SettledState {
  let state = initialState;
  while (true) {
    const candidates = readCandidates(grid, state);
    if (candidates === null) {
      return { status: "dead-end" };
    }
    if (candidates.size === 0) {
      return { status: state.emptyCells === NO_CELLS ? "answer" : "dead-end" };
    }
    const coverage = readCoverage(candidates);
    if (coverage.coveredCells !== state.emptyCells) {
      return { status: "dead-end" };
    }
    const numberDecisions = readNumberDecisions(candidates);
    const decisions =
      numberDecisions.size > 0
        ? numberDecisions
        : readCellDecisions(candidates, coverage);
    if (decisions === null) {
      return { status: "dead-end" };
    }
    if (decisions.size === 0) {
      return { status: "open", state, candidates };
    }
    const nextState = placeAll(grid, state, decisions);
    if (nextState === null) {
      return { status: "dead-end" };
    }
    state = nextState;
  }
}

/** 入れるマスがいちばん少ない数字。同じなら小さい数字。 */
function pickNarrowestOrder(candidates: Candidates): PathOrder {
  let narrowest: { order: PathOrder; cellCount: number } | null = null;
  for (const [order, cells] of candidates) {
    const cellCount = countCells(cells);
    if (
      narrowest === null ||
      cellCount < narrowest.cellCount ||
      (cellCount === narrowest.cellCount && order < narrowest.order)
    ) {
      narrowest = { order, cellCount };
    }
  }
  if (narrowest === null) {
    throw new RangeError("Candidates must not be empty");
  }
  return narrowest.order;
}

/** 局面の数の上限に達して打ち切ったら `false`。 */
function searchAnswers(search: AnswerSearch, state: ReadingState): boolean {
  if (search.nodeCount >= search.nodeLimit) {
    return false;
  }
  search.nodeCount += 1;

  const settled = settle(search.grid, state);
  if (settled.status === "dead-end") {
    return true;
  }
  if (settled.status === "answer") {
    search.answers.push(state.pathCells);
    return true;
  }
  const order = pickNarrowestOrder(settled.candidates);
  for (const cell of splitCells(settled.candidates.get(order) ?? NO_CELLS)) {
    const completed = searchAnswers(
      search,
      placeOne(search.grid, settled.state, order, cell),
    );
    if (!completed) {
      return false;
    }
    if (search.answers.length >= search.answerLimit) {
      return true;
    }
  }
  return true;
}

export type NumberSnakeAnswerCount = {
  /** 上限まで数えた答えの数。`completed` が偽なら、打ち切るまでに見つかった数。 */
  answerCount: number;
  nodeCount: number;
  completed: boolean;
};

export function countNumberSnakeAnswers(
  board: NumberSnakeBoard,
  { answerLimit, nodeLimit }: { answerLimit: number; nodeLimit: number },
): NumberSnakeAnswerCount {
  const grid = createCellGrid(board.size);
  const search: AnswerSearch = {
    grid,
    answerLimit,
    nodeLimit,
    answers: [],
    nodeCount: 0,
  };
  const completed = searchAnswers(search, createReadingState(grid, board));
  return {
    answerCount: search.answers.length,
    nodeCount: search.nodeCount,
    completed,
  };
}

export type HiddenNumberCheck = {
  result: "unique" | "ambiguous" | "node-limit";
  nodeCount: number;
};

/** 答えが1つの盤面から順番 `order` の数字を隠した `state` に、その数字が `answerCell` でないマスへ入る答えがあるか。 */
export function checkHiddenNumber(
  grid: CellGrid,
  state: ReadingState,
  order: PathOrder,
  answerCell: CellMask,
  nodeLimit: number,
): HiddenNumberCheck {
  const candidates = readCandidates(grid, state);
  const search: AnswerSearch = {
    grid,
    answerLimit: 1,
    nodeLimit,
    answers: [],
    nodeCount: 0,
  };
  const otherCells = (candidates?.get(order) ?? NO_CELLS) & ~answerCell;
  for (const cell of splitCells(otherCells)) {
    const completed = searchAnswers(search, placeOne(grid, state, order, cell));
    if (!completed) {
      return { result: "node-limit", nodeCount: search.nodeCount };
    }
    if (search.answers.length > 0) {
      return { result: "ambiguous", nodeCount: search.nodeCount };
    }
  }
  return { result: "unique", nodeCount: search.nodeCount };
}
