import {
  type Candidates,
  createReadingState,
  type PathOrder,
  placeAll,
  placeOne,
  type ReadingState,
  readBasicDecisions,
  readOpenCandidates,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  type CellGrid,
  type CellMask,
  countCells,
  createCellGrid,
  getCellMask,
  NO_CELLS,
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";
import {
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 先を読まない解き方の結果。上限まで外して諦めたら `solved` が偽。 */
export type NumberSnakeNaivePlay = {
  solved: boolean;
  /** 外れて戻した数字の個数。 */
  undoneNumberCount: number;
};

/**
 * 1から順に、隣の空きマスへ当てずっぽうに置いて進む。次の数字が見えていて離れてしまう（赤くなる）マスは避け、
 * 進めなくなったら1つ戻る。
 */
export function playNumberSnakeInOrder(
  board: NumberSnakeBoard,
  random: ProblemRandom,
  undoLimit: number,
): NumberSnakeNaivePlay {
  const grid = createCellGrid(board.size);
  const { pathCells, emptyCells: initialEmptyCells } = createReadingState(
    grid,
    board,
  );
  let emptyCells = initialEmptyCells;
  let undoneNumberCount = 0;
  const path: number[] = [];

  function listChoices(order: PathOrder, previousCellIndex: number): number[] {
    const around = grid.neighborMasks[previousCellIndex] ?? NO_CELLS;
    const givenCellIndex = pathCells[order] ?? null;
    if (givenCellIndex !== null) {
      return (around & getCellMask(grid, givenCellIndex)) === NO_CELLS
        ? []
        : [givenCellIndex];
    }
    const nextGivenCellIndex = pathCells[order + 1] ?? null;
    const beside =
      nextGivenCellIndex === null
        ? grid.allCells
        : (grid.neighborMasks[nextGivenCellIndex] ?? NO_CELLS);
    return shuffleProblemValues(
      splitCells(around & emptyCells & beside).map(
        (cell) => grid.cellIndexByMask.get(cell) ?? -1,
      ),
      random,
    );
  }

  const choices = [[pathCells[0] ?? 0]];
  while (path.length < pathCells.length) {
    const cellIndex = choices.at(-1)?.pop();
    if (cellIndex !== undefined) {
      emptyCells &= ~getCellMask(grid, cellIndex);
      path.push(cellIndex);
      choices.push(listChoices(path.length, cellIndex));
      continue;
    }
    choices.pop();
    const undoneCellIndex = path.pop();
    if (undoneCellIndex === undefined) {
      return { solved: false, undoneNumberCount };
    }
    if (pathCells[path.length] === null) {
      emptyCells |= getCellMask(grid, undoneCellIndex);
      undoneNumberCount += 1;
      if (undoneNumberCount >= undoLimit) {
        return { solved: false, undoneNumberCount };
      }
    }
  }
  return { solved: true, undoneNumberCount };
}

type Trial = {
  state: ReadingState;
  order: PathOrder;
  untriedCells: CellMask[];
};

type ReadOnResult = {
  /** 行き詰まりに気づくか、決まる所が無くなるまでに置いた局面。 */
  state: ReadingState;
  /** 行き詰まれば `null`。解き切れば空。 */
  candidates: Candidates | null;
};

/** 数字の読みとマスの読みで決まる所を全部置く。 */
function readOn(grid: CellGrid, initialState: ReadingState): ReadOnResult {
  let state = initialState;
  while (true) {
    const candidates = readOpenCandidates(grid, state);
    const decisions = candidates && readBasicDecisions(candidates);
    if (decisions === null) {
      return { state, candidates: null };
    }
    if (decisions.size === 0) {
      return { state, candidates };
    }
    const nextState = placeAll(grid, state, decisions);
    if (nextState === null) {
      return { state, candidates: null };
    }
    state = nextState;
  }
}

/**
 * 数字の読みとマスの読みで進み、止まったら、入れるマスがいちばん少ない数字を盤に置いて試す。
 * 行き詰まったら、試しに置いた所まで全部戻す。
 */
export function playNumberSnakeByTrial(
  board: NumberSnakeBoard,
  random: ProblemRandom,
  wrongTrialLimit: number,
): NumberSnakeNaivePlay & { wrongTrialCount: number } {
  const grid = createCellGrid(board.size);
  const trials: Trial[] = [];
  let state = createReadingState(grid, board);
  let wrongTrialCount = 0;
  let undoneNumberCount = 0;

  while (true) {
    const { state: reached, candidates } = readOn(grid, state);
    if (candidates?.size === 0) {
      return { solved: true, undoneNumberCount, wrongTrialCount };
    }
    if (candidates) {
      const cellCounts = [...candidates].map(
        ([order, cells]) => [order, countCells(cells)] as const,
      );
      const fewest = Math.min(...cellCounts.map(([, count]) => count));
      const order = pickProblemValue(
        cellCounts
          .filter(([, count]) => count === fewest)
          .map(([narrowOrder]) => narrowOrder),
        random,
      );
      trials.push({
        state: reached,
        order,
        untriedCells: shuffleProblemValues(
          splitCells(candidates.get(order) ?? NO_CELLS),
          random,
        ),
      });
    } else {
      wrongTrialCount += 1;
      undoneNumberCount +=
        countCells(trials.at(-1)?.state.emptyCells ?? NO_CELLS) -
        countCells(reached.emptyCells);
      while (trials.at(-1)?.untriedCells.length === 0) {
        trials.pop();
        wrongTrialCount += 1;
      }
    }
    const trial = trials.at(-1);
    const cell = trial?.untriedCells.pop();
    if (!trial || cell === undefined || wrongTrialCount >= wrongTrialLimit) {
      return { solved: false, undoneNumberCount, wrongTrialCount };
    }
    state = placeOne(grid, trial.state, trial.order, cell);
  }
}
