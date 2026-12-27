import {
  type Candidates,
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
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";

/** 仮に置いた先を、決まる所を全部置くことを1段として、何段までたどるか。 */
const MAXIMUM_LOOKAHEAD_DEPTH = 6;

/** 1つの数字の候補のうち、仮に置いて消すのはこの数まで。 */
const MAXIMUM_NUMBER_ELIMINATIONS = 5;

/** 1つのマスに入る数字のうち、仮に置いて消すのはこの数まで。 */
const MAXIMUM_CELL_ELIMINATIONS = 2;

export type Assumption = { order: PathOrder; cell: CellMask };

export type LookaheadDecision = {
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
  maximumCellEliminations: number,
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
      ({ length }) => length <= maximumCellEliminations + 1,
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
export function findLookaheadDecision(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
  maximumCellEliminations = MAXIMUM_CELL_ELIMINATIONS,
): LookaheadDecision | null {
  const targets = listEliminationTargets(
    state,
    candidates,
    maximumCellEliminations,
  );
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

/** 仮に置くと、置いた所を見るだけで行き詰まる候補。残り1つまで消せない所の候補も挙げる。 */
export function listImmediateContradictions(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
  maximumCellEliminations: number,
): Assumption[] {
  const assumptions = new Map(
    listEliminationTargets(state, candidates, maximumCellEliminations)
      .flat()
      .map((assumption) => [getAssumptionKey(assumption), assumption]),
  );
  return [...assumptions.values()].filter(
    ({ order, cell }) =>
      readOpenCandidates(grid, placeOne(grid, state, order, cell)) === null,
  );
}
