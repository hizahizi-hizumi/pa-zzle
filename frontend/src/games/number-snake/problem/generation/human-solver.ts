import {
  type Candidates,
  createReadingState,
  type PathOrder,
  placeAll,
  placeOne,
  type ReadingState,
  readBasicDecisions,
  readCandidates,
  readCellDecisions,
  readCoverage,
  readNumberDecisions,
  readOpenCandidates,
  readReachableCandidates,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  type CellGrid,
  type CellMask,
  countCells,
  createCellGrid,
  hasAtMostOneCell,
  NO_CELLS,
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";
import type {
  NumberSnakeBoard,
  NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

/** 仮に置いた先を、決まる所を全部置くことを1段として、何段までたどるか。 */
const MAXIMUM_LOOKAHEAD_DEPTH = 6;

/** 1つの数字の候補のうち、仮に置いて消すのはこの数まで。 */
const MAXIMUM_NUMBER_ELIMINATIONS = 5;

/** 1つのマスに入る数字のうち、仮に置いて消すのはこの数まで。 */
const MAXIMUM_CELL_ELIMINATIONS = 2;

/** 頭に置く数字の数を数えるときの打ち切り。仮の1つを除いた数の上限と、調べる局面の数の上限。 */
const MAXIMUM_CHAIN_LENGTH = 5;
const CHAIN_STATE_LIMIT = 400;

/** 頭に置く数字の数を比べる所は、見つけた順にこの数まで。 */
const MAXIMUM_COMPARED_SPOTS = 6;

type Assumption = { order: PathOrder; cell: CellMask };

/** 先をたどる手詰まりで、頭に置く数字の数。仮の1つも数える。 */
export type HeldNumbers = {
  /** 1つの候補を消すのに頭に置く数の、いちばん多いもの。 */
  maximum: number;
  /** 消す候補すべての合計。 */
  total: number;
  eliminationCount: number;
};

export type NumberSnakeReadingStep = { decidedCount: number } & (
  | { type: "number-reading" }
  | { type: "cell-reading" }
  | {
      /** 仮に置くと、置いた所を見るだけで行き詰まる。 */
      type: "immediate-contradiction";
      /** 残っている候補の、1つの数字あたりの平均。 */
      candidateCountPerNumber: number;
    }
  | {
      /** 仮に置いた先を `depth` 段たどると行き詰まる。 */
      type: "lookahead";
      depth: number;
      candidateCountPerNumber: number;
      heldNumbers: HeldNumbers;
    }
);

export type NumberSnakeHumanSolve = { steps: NumberSnakeReadingStep[] } & (
  | { status: "solved"; numbers: NumberSnakeNumbers }
  | { status: "stuck" }
  | { status: "contradicted" }
);

type LookaheadDecision = {
  depth: number;
  decisions: Map<PathOrder, CellMask>;
  /** いちばん少ない候補を消すだけで決まる所ごとの、消した候補。 */
  eliminationsOfLightestSpots: (readonly Assumption[])[];
};

function getAssumptionKey({ order, cell }: Assumption): string {
  return `${order}:${cell}`;
}

/** 1つだけ残せば決まる候補の組。前後に置いてある数字のある順番の側から見る組と、マスの側から見る組。 */
function listEliminationTargets(
  { pathCells }: ReadingState,
  candidates: Candidates,
): (readonly Assumption[])[] {
  const targets: Assumption[][] = [];
  const assumptionsByCell = new Map<CellMask, Assumption[]>();
  for (const [order, cells] of candidates) {
    const assumptions = splitCells(cells).map((cell) => ({ order, cell }));
    const besidePlaced =
      (pathCells[order - 1] ?? null) !== null ||
      (pathCells[order + 1] ?? null) !== null;
    if (besidePlaced && assumptions.length <= MAXIMUM_NUMBER_ELIMINATIONS + 1) {
      targets.push(assumptions);
    }
    for (const assumption of assumptions) {
      const sameCell = assumptionsByCell.get(assumption.cell);
      if (sameCell) {
        sameCell.push(assumption);
      } else {
        assumptionsByCell.set(assumption.cell, [assumption]);
      }
    }
  }
  return [
    ...targets,
    ...[...assumptionsByCell.values()].filter(
      ({ length }) => length <= MAXIMUM_CELL_ELIMINATIONS + 1,
    ),
  ];
}

type ExploredState =
  | { status: "contradicted"; extraDepth: 0 | 1 }
  | { status: "stuck" }
  | { status: "open"; state: ReadingState };

/** 仮に置いた局面を見て、行き詰まっていなければ、決まる所を全部置いて1段先へ進める。 */
function exploreOneStep(grid: CellGrid, state: ReadingState): ExploredState {
  const candidates = readOpenCandidates(grid, state);
  if (candidates === null) {
    return { status: "contradicted", extraDepth: 0 };
  }
  // 次に置く所どうしの食い違いは、1段たどって見つかる行き詰まりに数える。
  const decisions = readBasicDecisions(candidates);
  if (decisions === null) {
    return { status: "contradicted", extraDepth: 1 };
  }
  if (decisions.size === 0) {
    return { status: "stuck" };
  }
  const nextState = placeAll(grid, state, decisions);
  return nextState === null
    ? { status: "contradicted", extraDepth: 1 }
    : { status: "open", state: nextState };
}

/** 候補を1つずつ仮に置き、いちばん浅い読みで残り1つまで消せる所を全部見つける。 */
function findLookaheadDecision(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
): LookaheadDecision | null {
  const targets = listEliminationTargets(state, candidates);
  const openStates = new Map<string, ReadingState>();
  for (const assumption of targets.flat()) {
    const key = getAssumptionKey(assumption);
    if (!openStates.has(key)) {
      openStates.set(
        key,
        placeOne(grid, state, assumption.order, assumption.cell),
      );
    }
  }
  const contradictionDepths = new Map<string, number>();

  for (let depth = 0; depth <= MAXIMUM_LOOKAHEAD_DEPTH; depth += 1) {
    for (const [key, openState] of [...openStates]) {
      const explored = exploreOneStep(grid, openState);
      if (explored.status === "open") {
        openStates.set(key, explored.state);
        continue;
      }
      openStates.delete(key);
      if (explored.status === "contradicted") {
        contradictionDepths.set(key, depth + explored.extraDepth);
      }
    }

    const decisions = new Map<PathOrder, CellMask>();
    const spots: (readonly Assumption[])[] = [];
    for (const target of targets) {
      const isEliminated = (assumption: Assumption) =>
        (contradictionDepths.get(getAssumptionKey(assumption)) ??
          Number.POSITIVE_INFINITY) <= depth;
      const [remaining, ...others] = target.filter(
        (assumption) => !isEliminated(assumption),
      );
      if (remaining && others.length === 0) {
        decisions.set(remaining.order, remaining.cell);
        spots.push(target.filter((assumption) => assumption !== remaining));
      }
    }
    if (decisions.size > 0) {
      const lightest = Math.min(...spots.map(({ length }) => length));
      return {
        depth,
        decisions,
        eliminationsOfLightestSpots: spots.filter(
          ({ length }) => length === lightest,
        ),
      };
    }
  }
  return null;
}

/** 仮の1つが行き詰まるまでに、続けて置く数字のいちばん少ない数。仮の1つは除く。 */
function countChainLength(
  grid: CellGrid,
  state: ReadingState,
  { order, cell }: Assumption,
): number {
  let states = [placeOne(grid, state, order, cell)];
  let remainingStateCount = CHAIN_STATE_LIMIT;
  const seenKeys = new Set<string>();
  for (let length = 0; length <= MAXIMUM_CHAIN_LENGTH; length += 1) {
    const nextStates: ReadingState[] = [];
    for (const current of states) {
      const candidates = readOpenCandidates(grid, current);
      if (candidates === null) {
        return length;
      }
      const decisions = readNumberDecisions(candidates);
      const cellDecisions =
        readCellDecisions(candidates, readCoverage(candidates)) ?? [];
      for (const [decidedOrder, decidedCell] of cellDecisions) {
        if (!decisions.has(decidedOrder)) {
          decisions.set(decidedOrder, decidedCell);
        }
      }
      for (const [decidedOrder, decidedCell] of decisions) {
        const nextState = placeOne(grid, current, decidedOrder, decidedCell);
        const key = nextState.pathCells.join();
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          nextStates.push(nextState);
        }
      }
    }
    remainingStateCount -= nextStates.length;
    if (remainingStateCount < 0) {
      break;
    }
    states = nextStates;
  }
  return MAXIMUM_CHAIN_LENGTH + 1;
}

function isLighter(left: HeldNumbers, right: HeldNumbers): boolean {
  const difference =
    left.maximum - right.maximum ||
    left.total - right.total ||
    left.eliminationCount - right.eliminationCount;
  return difference < 0;
}

/** 同じ数の候補を消せば決まる所が並ぶときは、頭に置く数がいちばん少ない所を採る。 */
function measureHeldNumbers(
  grid: CellGrid,
  state: ReadingState,
  { eliminationsOfLightestSpots }: LookaheadDecision,
): HeldNumbers {
  return eliminationsOfLightestSpots
    .slice(0, MAXIMUM_COMPARED_SPOTS)
    .map((assumptions): HeldNumbers => {
      const counts = assumptions.map(
        (assumption) => 1 + countChainLength(grid, state, assumption),
      );
      return {
        maximum: Math.max(...counts),
        total: counts.reduce((sum, count) => sum + count, 0),
        eliminationCount: counts.length,
      };
    })
    .reduce((lightest, held) => (isLighter(held, lightest) ? held : lightest));
}

type DecidedStep = {
  step: NumberSnakeReadingStep;
  decisions: ReadonlyMap<PathOrder, CellMask>;
};

/** いちばん軽い読みで決まる所を、同じ読みの分だけ全部見つける。 */
function findNextStep(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
): DecidedStep | "stuck" | "contradicted" {
  const numberDecisions = readNumberDecisions(
    readReachableCandidates(grid, state) ?? new Map(),
  );
  if (numberDecisions.size > 0) {
    return {
      step: { type: "number-reading", decidedCount: numberDecisions.size },
      decisions: numberDecisions,
    };
  }

  const cellDecisions = readBasicDecisions(candidates);
  if (cellDecisions === null) {
    return "contradicted";
  }
  if (cellDecisions.size > 0) {
    return {
      step: { type: "cell-reading", decidedCount: cellDecisions.size },
      decisions: cellDecisions,
    };
  }

  const lookahead = findLookaheadDecision(grid, state, candidates);
  if (lookahead === null) {
    return "stuck";
  }
  const { depth, decisions } = lookahead;
  const common = {
    decidedCount: decisions.size,
    candidateCountPerNumber:
      [...candidates.values()].reduce(
        (sum, cells) => sum + countCells(cells),
        0,
      ) / candidates.size,
  };
  return {
    decisions,
    step:
      depth === 0
        ? { type: "immediate-contradiction", ...common }
        : {
            type: "lookahead",
            depth,
            heldNumbers: measureHeldNumbers(grid, state, lookahead),
            ...common,
          },
  };
}

function toNumbers({ pathCells }: ReadingState): NumberSnakeNumbers {
  const numbers: (number | null)[] = Array(pathCells.length).fill(null);
  pathCells.forEach((cellIndex, order) => {
    if (cellIndex !== null) {
      numbers[cellIndex] = order + 1;
    }
  });
  return numbers;
}

/**
 * 盤面の数字だけから、軽い読みを先に当てて解く。1つ手前までに消した候補は覚えておかない。
 * 読みは次の順で、同じ読みで決まる所は同時に置く。
 * 1. 数字の読み: 前後の数字から何歩で届くかを数えると、入れるマスが1つだけ。
 * 2. マスの読み: マスの側から見て、入る数字が1つだけか、行き止まりのマスを除くと入れるマスが1つだけ。
 * 3. 仮に置くと、すぐ行き詰まる。
 * 4. 仮に置いた先をたどると、行き詰まる。
 */
export function traceNumberSnakeHumanSolve(
  board: NumberSnakeBoard,
): NumberSnakeHumanSolve {
  const grid = createCellGrid(board.size);
  let state = createReadingState(grid, board);
  const steps: NumberSnakeReadingStep[] = [];
  while (true) {
    const candidates = readOpenCandidates(grid, state);
    if (candidates === null) {
      return { status: "contradicted", steps };
    }
    if (state.emptyCells === NO_CELLS) {
      return { status: "solved", numbers: toNumbers(state), steps };
    }
    const next = findNextStep(grid, state, candidates);
    if (next === "stuck" || next === "contradicted") {
      return { status: next, steps };
    }
    steps.push(next.step);
    const nextState = placeAll(grid, state, next.decisions);
    if (nextState === null) {
      return { status: "contradicted", steps };
    }
    state = nextState;
  }
}

/** 解き始めに、数字の読みとマスの読みを1回ずつ当てて決まる数字の割合。 */
export function measureNumberSnakeEntryRatio(board: NumberSnakeBoard): number {
  const grid = createCellGrid(board.size);
  const candidates = readCandidates(grid, createReadingState(grid, board));
  const decisions = candidates && readBasicDecisions(candidates);
  return decisions && candidates.size > 0
    ? decisions.size / candidates.size
    : 0;
}

/** 1から順に、次の数字を入れられるマスが1つに決まる限り置いて、最後まで届くか。 */
function canPlaceInOrder(grid: CellGrid, initialState: ReadingState): boolean {
  let state = initialState;
  for (const order of initialState.pathCells.keys()) {
    if (state.pathCells[order] !== null) {
      continue;
    }
    const cells = readCandidates(grid, state)?.get(order) ?? NO_CELLS;
    if (cells === NO_CELLS || !hasAtMostOneCell(cells)) {
      return false;
    }
    state = placeOne(grid, state, order, cells);
  }
  return true;
}

/** 1か最後の数字から、番号の順に置いていくだけで解けるか。 */
export function isNumberSnakeSolvableInOrder(board: NumberSnakeBoard): boolean {
  const grid = createCellGrid(board.size);
  const state = createReadingState(grid, board);
  return (
    canPlaceInOrder(grid, state) ||
    canPlaceInOrder(grid, {
      ...state,
      pathCells: state.pathCells.toReversed(),
    })
  );
}
