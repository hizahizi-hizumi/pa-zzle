import {
  getNurikabeGrid,
  type NurikabeGrid,
} from "@/games/nurikabe/problem/generation/grid";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";

export const UNKNOWN = 0;
export const SEA = 1;
export const ISLAND = 2;

export type ReadingMark = typeof UNKNOWN | typeof SEA | typeof ISLAND;
export type DecidedMark = typeof SEA | typeof ISLAND;

export type ReadingState = Uint8Array;

export type Deductions = Map<number, DecidedMark>;

export type ReadingPuzzle = {
  grid: NurikabeGrid;
  /** 数字の無いマスは 0。 */
  clues: Int32Array;
  seaTotal: number;
};

export type IslandComponent = {
  cells: number[];
  clueCells: number[];
  adjacentUnknownCells: Set<number>;
};

export type IslandComponents = {
  componentOf: Int32Array;
  components: IslandComponent[];
};

export type ShapeCounters = {
  abortCount: number;
  nodeCount: number;
};

// 1つの数字の形を数える計算の打ち切りで、人の能力の上限ではない。
const NURIKABE_SHAPE_LIMIT = 4_000;
const NURIKABE_SHAPE_NODE_LIMIT = 60_000;

const contradiction = new Error("Nurikabe reading contradiction");

function contradict(): never {
  throw contradiction;
}

export function isNurikabeContradiction(error: unknown): boolean {
  return error === contradiction;
}

export function createReadingPuzzle(problem: NurikabeProblem): ReadingPuzzle {
  const grid = getNurikabeGrid(problem.width, problem.height);
  const clues = new Int32Array(grid.cellCount);
  let clueSum = 0;
  problem.clues.forEach((clue, cell) => {
    if (clue !== null) {
      clues[cell] = clue;
      clueSum += clue;
    }
  });
  return { grid, clues, seaTotal: grid.cellCount - clueSum };
}

export function createInitialReadingState(puzzle: ReadingPuzzle): ReadingState {
  return Uint8Array.from(puzzle.clues, (clue) => (clue ? ISLAND : UNKNOWN));
}

function put(deductions: Deductions, cell: number, mark: DecidedMark): void {
  const current = deductions.get(cell);
  if (current !== undefined && current !== mark) {
    contradict();
  }
  deductions.set(cell, mark);
}

export function listIslandComponents(
  { grid, clues }: ReadingPuzzle,
  state: ReadingState,
): IslandComponents {
  const componentOf = new Int32Array(grid.cellCount).fill(-1);
  const components: IslandComponent[] = [];
  for (let start = 0; start < grid.cellCount; start += 1) {
    if (state[start] !== ISLAND || componentOf[start]! >= 0) {
      continue;
    }
    const componentIndex = components.length;
    componentOf[start] = componentIndex;
    const stack = [start];
    const cells: number[] = [];
    const clueCells: number[] = [];
    const adjacentUnknownCells = new Set<number>();
    while (stack.length > 0) {
      const cell = stack.pop()!;
      cells.push(cell);
      if (clues[cell]) {
        clueCells.push(cell);
      }
      for (const neighbor of grid.neighbors[cell]!) {
        const mark = state[neighbor];
        if (mark === ISLAND) {
          if (componentOf[neighbor]! < 0) {
            componentOf[neighbor] = componentIndex;
            stack.push(neighbor);
          }
        } else if (mark === UNKNOWN) {
          adjacentUnknownCells.add(neighbor);
        }
      }
    }
    components.push({ cells, clueCells, adjacentUnknownCells });
  }
  return { componentOf, components };
}

function getClue(puzzle: ReadingPuzzle, component: IslandComponent): number {
  return puzzle.clues[component.clueCells[0]!]!;
}

function countSeaReachableThroughUnknown(
  grid: NurikabeGrid,
  state: ReadingState,
  start: number,
): number {
  const seen = new Uint8Array(grid.cellCount);
  seen[start] = 1;
  const stack = [start];
  let seaCount = 0;
  while (stack.length > 0) {
    const cell = stack.pop()!;
    if (state[cell] === SEA) {
      seaCount += 1;
    }
    for (const neighbor of grid.neighbors[cell]!) {
      if (!seen[neighbor] && state[neighbor] !== ISLAND) {
        seen[neighbor] = 1;
        stack.push(neighbor);
      }
    }
  }
  return seaCount;
}

export function checkVisibleContradiction(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  { components }: IslandComponents,
): void {
  const { grid } = puzzle;
  for (const component of components) {
    if (component.clueCells.length >= 2) {
      contradict();
    }
    if (component.clueCells.length === 1) {
      const clue = getClue(puzzle, component);
      if (component.cells.length > clue) {
        contradict();
      }
      if (
        component.cells.length < clue &&
        component.adjacentUnknownCells.size === 0
      ) {
        contradict();
      }
    } else if (component.adjacentUnknownCells.size === 0) {
      contradict();
    }
  }
  for (const [a, b, c, d] of grid.blocks) {
    if (
      state[a] === SEA &&
      state[b] === SEA &&
      state[c] === SEA &&
      state[d] === SEA
    ) {
      contradict();
    }
  }
  let firstSea = -1;
  let seaCount = 0;
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (state[cell] === SEA) {
      if (firstSea < 0) firstSea = cell;
      seaCount += 1;
    }
  }
  if (seaCount > puzzle.seaTotal) {
    contradict();
  }
  if (
    firstSea >= 0 &&
    countSeaReachableThroughUnknown(grid, state, firstSea) !== seaCount
  ) {
    contradict();
  }
}

/**
 * 段1 基本: 数字と同じ広さの庭の周りは壁、出口が1つの庭・壁はそこへ伸びる、2つの数字の庭に隣り合うマスと
 * つなぐと数字より広くなるマスは壁、壁に囲まれた空白は壁、2×2 の3マスが壁なら残りは庭。
 */
export function deduceBasic(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  { componentOf, components }: IslandComponents,
): Deductions {
  const { grid } = puzzle;
  const deductions: Deductions = new Map();
  for (const component of components) {
    const size = component.cells.length;
    if (component.clueCells.length > 0) {
      if (size === getClue(puzzle, component)) {
        for (const cell of component.adjacentUnknownCells) {
          put(deductions, cell, SEA);
        }
        continue;
      }
    }
    if (component.adjacentUnknownCells.size === 1) {
      put(
        deductions,
        component.adjacentUnknownCells.values().next().value!,
        ISLAND,
      );
    }
  }
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (state[cell] !== UNKNOWN) {
      continue;
    }
    const adjacent = new Set<number>();
    for (const neighbor of grid.neighbors[cell]!) {
      if (state[neighbor] === ISLAND) {
        adjacent.add(componentOf[neighbor]!);
      }
    }
    if (adjacent.size === 0) {
      if (grid.neighbors[cell]!.every((neighbor) => state[neighbor] === SEA)) {
        put(deductions, cell, SEA);
      }
      continue;
    }
    const clued = [...adjacent].filter(
      (index) => components[index]!.clueCells.length > 0,
    );
    if (clued.length >= 2) {
      put(deductions, cell, SEA);
      continue;
    }
    if (clued.length === 1) {
      let total = 1;
      for (const index of adjacent) {
        total += components[index]!.cells.length;
      }
      if (total > getClue(puzzle, components[clued[0]!]!)) {
        put(deductions, cell, SEA);
      }
    }
  }
  const seen = new Uint8Array(grid.cellCount);
  for (let start = 0; start < grid.cellCount; start += 1) {
    if (state[start] !== SEA || seen[start]) {
      continue;
    }
    seen[start] = 1;
    const stack = [start];
    let size = 0;
    const front = new Set<number>();
    while (stack.length > 0) {
      const cell = stack.pop()!;
      size += 1;
      for (const neighbor of grid.neighbors[cell]!) {
        if (state[neighbor] === SEA && !seen[neighbor]) {
          seen[neighbor] = 1;
          stack.push(neighbor);
        } else if (state[neighbor] === UNKNOWN) {
          front.add(neighbor);
        }
      }
    }
    if (size < puzzle.seaTotal && front.size === 1) {
      put(deductions, front.values().next().value!, SEA);
    }
  }
  for (const block of grid.blocks) {
    let seaCount = 0;
    let unknownCell = -1;
    let unknownCount = 0;
    for (const cell of block) {
      if (state[cell] === SEA) {
        seaCount += 1;
      } else if (state[cell] === UNKNOWN) {
        unknownCell = cell;
        unknownCount += 1;
      }
    }
    if (seaCount === 3 && unknownCount === 1) {
      put(deductions, unknownCell, ISLAND);
    }
  }
  return deductions;
}

/** 数字の無い庭のまとまりの番号から、それを持つと決まった数字の庭のまとまりの番号を引く。 */
export type IslandOwners = Map<number, number>;

export type IslandReach = {
  remaining: number;
  cells: Set<number>;
  islands: Set<number>;
};

/**
 * 数字の庭ごとに、残りの数で届く空白と数字の無い庭を求める。数字の無い庭に入るときは、その庭の広さだけ数える。
 * ほかの数字の庭（と、それを持つと決まった庭）に隣り合う空白へは入らない。
 */
export function findIslandReaches(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  { componentOf, components }: IslandComponents,
  owners: IslandOwners,
): Map<number, IslandReach> {
  const { grid } = puzzle;
  const claims = new Map<number, number>();
  components.forEach((component, index) => {
    if (component.clueCells.length > 0) {
      claims.set(index, index);
    }
  });
  for (const [island, owner] of owners) {
    claims.set(island, owner);
  }
  const adjacentOwners: (Set<number> | null)[] = Array.from(
    { length: grid.cellCount },
    () => null,
  );
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (state[cell] !== UNKNOWN) {
      continue;
    }
    const owned = new Set<number>();
    for (const neighbor of grid.neighbors[cell]!) {
      if (state[neighbor] === ISLAND) {
        const owner = claims.get(componentOf[neighbor]!);
        if (owner !== undefined) {
          owned.add(owner);
        }
      }
    }
    adjacentOwners[cell] = owned;
  }

  const reaches = new Map<number, IslandReach>();
  components.forEach((component, index) => {
    if (component.clueCells.length === 0) {
      return;
    }
    const remaining = getClue(puzzle, component) - component.cells.length;
    const cellCost = new Map<number, number>();
    const islandCost = new Map<number, number>();
    const bucketsByCost: { cells: number[]; islands: number[] }[] = Array.from(
      { length: Math.max(0, remaining) + 1 },
      () => ({ cells: [], islands: [] }),
    );
    function expandFrom(cells: readonly number[], cost: number): void {
      for (const cell of cells) {
        for (const neighbor of grid.neighbors[cell]!) {
          const mark = state[neighbor];
          if (mark === UNKNOWN) {
            let blocked = false;
            for (const owner of adjacentOwners[neighbor]!) {
              if (owner !== index) {
                blocked = true;
                break;
              }
            }
            if (blocked) continue;
            const next = cost + 1;
            if (
              next <= remaining &&
              next < (cellCost.get(neighbor) ?? Number.POSITIVE_INFINITY)
            ) {
              cellCost.set(neighbor, next);
              bucketsByCost[next]!.cells.push(neighbor);
            }
          } else if (mark === ISLAND) {
            const island = componentOf[neighbor]!;
            if (island === index) continue;
            const owner = claims.get(island);
            if (owner !== undefined && owner !== index) continue;
            const next = cost + components[island]!.cells.length;
            if (
              next <= remaining &&
              next < (islandCost.get(island) ?? Number.POSITIVE_INFINITY)
            ) {
              islandCost.set(island, next);
              bucketsByCost[next]!.islands.push(island);
            }
          }
        }
      }
    }
    expandFrom(component.cells, 0);
    const reachedCells = new Set<number>();
    const reachedIslands = new Set<number>();
    for (let cost = 1; cost <= remaining; cost += 1) {
      const bucket = bucketsByCost[cost]!;
      // 広げた先の費用は1以上増えるので、広げている間に同じ費用の入れ物は増えない。
      for (const cell of bucket.cells) {
        if (reachedCells.has(cell) || cellCost.get(cell) !== cost) continue;
        reachedCells.add(cell);
        expandFrom([cell], cost);
      }
      for (const island of bucket.islands) {
        if (reachedIslands.has(island) || islandCost.get(island) !== cost)
          continue;
        reachedIslands.add(island);
        expandFrom(components[island]!.cells, cost);
      }
    }
    for (const [island, owner] of owners) {
      if (owner === index && !reachedIslands.has(island)) {
        contradict();
      }
    }
    let capacity = reachedCells.size;
    for (const island of reachedIslands) {
      capacity += components[island]!.cells.length;
    }
    if (capacity < remaining) {
      contradict();
    }
    reaches.set(index, {
      remaining,
      cells: reachedCells,
      islands: reachedIslands,
    });
  });
  return reaches;
}

function sameOwners(left: IslandOwners, right: IslandOwners): boolean {
  if (left.size !== right.size) return false;
  for (const [island, owner] of left) {
    if (right.get(island) !== owner) return false;
  }
  return true;
}

const OWNER_FIXPOINT_LIMIT = 10;

/** 1つの数字からしか届かない数字の無い庭を、その数字のものと決めて、届く範囲を求め直す。決まらなくなるまで繰り返す。 */
export function findIslandReachesWithOwners(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  components: IslandComponents,
): { reaches: Map<number, IslandReach>; owners: IslandOwners } {
  let owners: IslandOwners = new Map();
  let reaches = new Map<number, IslandReach>();
  for (let round = 0; round < OWNER_FIXPOINT_LIMIT; round += 1) {
    reaches = findIslandReaches(puzzle, state, components, owners);
    const nextOwners: IslandOwners = new Map();
    components.components.forEach((component, island) => {
      if (component.clueCells.length > 0) {
        return;
      }
      const reachingClues = [...reaches]
        .filter(([, reach]) => reach.islands.has(island))
        .map(([clueIsland]) => clueIsland);
      if (reachingClues.length === 0) {
        contradict();
      }
      if (reachingClues.length === 1) {
        nextOwners.set(island, reachingClues[0]!);
      }
    });
    if (sameOwners(nextOwners, owners)) {
      return { reaches, owners };
    }
    owners = nextOwners;
  }
  return { reaches, owners };
}

function getReachCapacity(
  reach: IslandReach,
  { components }: IslandComponents,
): number {
  let capacity = reach.cells.size;
  for (const island of reach.islands) {
    capacity += components[island]!.cells.length;
  }
  return capacity;
}

/**
 * 段2 届く範囲: どの数字の庭からも届かない空白は壁。届く空白と庭がちょうど残りの数なら、届く空白は全部庭。
 */
export function deduceReach(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  components: IslandComponents,
): Deductions {
  const { reaches } = findIslandReachesWithOwners(puzzle, state, components);
  const covered = new Set<number>();
  const deductions: Deductions = new Map();
  for (const reach of reaches.values()) {
    for (const cell of reach.cells) {
      covered.add(cell);
    }
    if (
      reach.remaining > 0 &&
      getReachCapacity(reach, components) === reach.remaining
    ) {
      for (const cell of reach.cells) {
        deductions.set(cell, ISLAND);
      }
    }
  }
  for (let cell = 0; cell < puzzle.grid.cellCount; cell += 1) {
    if (state[cell] === UNKNOWN && !covered.has(cell)) {
      put(deductions, cell, SEA);
    }
  }
  return deductions;
}

/** 壁と空白のつながりの関節点のうち、切り離す側に壁がある空白を、深さ優先探索で求める。 */
function findSeaCutCells(
  { grid }: ReadingPuzzle,
  state: ReadingState,
): number[] {
  const root = state.indexOf(SEA);
  if (root < 0) {
    return [];
  }
  const discovered = new Int32Array(grid.cellCount).fill(-1);
  const low = new Int32Array(grid.cellCount);
  const seaCount = new Int32Array(grid.cellCount);
  const parent = new Int32Array(grid.cellCount).fill(-1);
  let time = 0;
  discovered[root] = time;
  low[root] = time;
  time += 1;
  seaCount[root] = 1;
  const cutCells: number[] = [];
  const stack: { cell: number; next: number }[] = [{ cell: root, next: 0 }];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1]!;
    const { cell } = frame;
    const neighbors = grid.neighbors[cell]!;
    let pushed = false;
    while (frame.next < neighbors.length) {
      const neighbor = neighbors[frame.next]!;
      frame.next += 1;
      if (state[neighbor] === ISLAND) continue;
      if (discovered[neighbor]! < 0) {
        parent[neighbor] = cell;
        discovered[neighbor] = time;
        low[neighbor] = time;
        time += 1;
        seaCount[neighbor] = state[neighbor] === SEA ? 1 : 0;
        stack.push({ cell: neighbor, next: 0 });
        pushed = true;
        break;
      }
      if (neighbor !== parent[cell] && discovered[neighbor]! < low[cell]!) {
        low[cell] = discovered[neighbor]!;
      }
    }
    if (pushed) continue;
    stack.pop();
    const parentFrame = stack[stack.length - 1];
    if (!parentFrame) continue;
    const parentCell = parentFrame.cell;
    if (low[cell]! < low[parentCell]!) {
      low[parentCell] = low[cell]!;
    }
    seaCount[parentCell] = seaCount[parentCell]! + seaCount[cell]!;
    if (
      parentCell !== root &&
      state[parentCell] === UNKNOWN &&
      low[cell]! >= discovered[parentCell]! &&
      seaCount[cell]! > 0
    ) {
      cutCells.push(parentCell);
    }
  }
  return cutCells;
}

/**
 * 段3 つながりの急所: 庭にすると壁が切れる空白は壁。壁にすると、ある数字の庭が残りの数だけ広がれなくなるか、
 * その数字のものと決まった庭へ届かなくなる空白は庭。
 */
export function deduceConnectionPoints(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  components: IslandComponents,
): Deductions {
  const deductions: Deductions = new Map();
  const { reaches, owners } = findIslandReachesWithOwners(
    puzzle,
    state,
    components,
  );
  for (const cell of findSeaCutCells(puzzle, state)) {
    deductions.set(cell, SEA);
  }
  for (const [clueIsland, reach] of reaches) {
    if (reach.remaining <= 0) continue;
    const owned = [...owners]
      .filter(([, owner]) => owner === clueIsland)
      .map(([island]) => island);
    for (const cell of reach.cells) {
      if (deductions.has(cell)) continue;
      state[cell] = SEA;
      let starved: boolean;
      try {
        const reached = findIslandReaches(
          puzzle,
          state,
          components,
          owners,
        ).get(clueIsland)!;
        starved =
          getReachCapacity(reached, components) < reach.remaining ||
          owned.some((island) => !reached.islands.has(island));
      } catch (error) {
        if (!isNurikabeContradiction(error)) throw error;
        starved = true;
      } finally {
        state[cell] = UNKNOWN;
      }
      if (starved) {
        deductions.set(cell, ISLAND);
      }
    }
  }
  return deductions;
}

/**
 * 段4 庭の形を数える: 数字の庭ごとに、届く範囲で取りうる形（つながった集まり。周りを壁にして 2×2 の壁ができないもの）を
 * 全部数え、どの形にも入るマスは庭、どの形でも周りになるマスは壁、どの数字のどの形にも入らない空白は壁。
 * 形が多すぎて数え切れない数字からは何も決めない。
 */
export function deduceShapes(
  puzzle: ReadingPuzzle,
  state: ReadingState,
  components: IslandComponents,
  counters: ShapeCounters,
): Deductions {
  const { grid } = puzzle;
  const { reaches, owners } = findIslandReachesWithOwners(
    puzzle,
    state,
    components,
  );
  const deductions: Deductions = new Map();
  const coverage = new Set<number>();
  for (const [clueIsland, reach] of reaches) {
    if (reach.remaining <= 0) continue;
    const component = components.components[clueIsland]!;
    const target = component.cells.length + reach.remaining;
    const allowed = new Set(reach.cells);
    for (const island of reach.islands) {
      for (const cell of components.components[island]!.cells) {
        allowed.add(cell);
      }
    }
    const ownedCells: number[] = [];
    for (const [island, owner] of owners) {
      if (owner === clueIsland) {
        ownedCells.push(...components.components[island]!.cells);
      }
    }
    const shape = [...component.cells];
    const shapeSet = new Set(component.cells);
    const seen = new Set(component.cells);
    const initialUntried: number[] = [];
    for (const cell of component.cells) {
      for (const neighbor of grid.neighbors[cell]!) {
        if (allowed.has(neighbor) && !seen.has(neighbor)) {
          seen.add(neighbor);
          initialUntried.push(neighbor);
        }
      }
    }
    let shapeIntersection: Set<number> | null = null;
    let frontIntersection: Set<number> | null = null;
    const union = new Set<number>();
    let count = 0;
    let nodes = 0;
    let aborted = false;

    function findValidFront(): Set<number> | null {
      const front = new Set<number>();
      for (const cell of shapeSet) {
        for (const neighbor of grid.neighbors[cell]!) {
          if (shapeSet.has(neighbor)) continue;
          if (state[neighbor] === ISLAND) return null;
          if (state[neighbor] === UNKNOWN) front.add(neighbor);
        }
      }
      if (!ownedCells.every((cell) => shapeSet.has(cell))) {
        return null;
      }
      for (const cell of front) {
        for (const blockIndex of grid.blockIndicesByCell[cell]!) {
          const keepsOpen = grid.blocks[blockIndex]!.some(
            (blockCell) =>
              shapeSet.has(blockCell) ||
              (state[blockCell] !== SEA && !front.has(blockCell)),
          );
          if (!keepsOpen) return null;
        }
      }
      return front;
    }

    // 種のまとまりを含むつながった集まりを、重ならずに1つずつ数える（Redelmeier の数え上げ）。
    function enumerate(untriedInput: readonly number[]): void {
      const untried = [...untriedInput];
      while (untried.length > 0) {
        if (aborted) return;
        const cell = untried.pop()!;
        nodes += 1;
        if (nodes > NURIKABE_SHAPE_NODE_LIMIT) {
          aborted = true;
          return;
        }
        shape.push(cell);
        shapeSet.add(cell);
        if (shape.length === target) {
          const front = findValidFront();
          if (front !== null) {
            count += 1;
            if (count > NURIKABE_SHAPE_LIMIT) {
              aborted = true;
            }
            if (shapeIntersection === null || frontIntersection === null) {
              shapeIntersection = new Set(shapeSet);
              frontIntersection = new Set(front);
            } else {
              for (const kept of shapeIntersection) {
                if (!shapeSet.has(kept)) shapeIntersection.delete(kept);
              }
              for (const kept of frontIntersection) {
                if (!front.has(kept)) frontIntersection.delete(kept);
              }
            }
            for (const shapeCell of shapeSet) union.add(shapeCell);
          }
        } else {
          const added: number[] = [];
          for (const neighbor of grid.neighbors[cell]!) {
            if (allowed.has(neighbor) && !seen.has(neighbor)) {
              seen.add(neighbor);
              added.push(neighbor);
            }
          }
          enumerate([...untried, ...added]);
          for (const neighbor of added) seen.delete(neighbor);
        }
        shape.pop();
        shapeSet.delete(cell);
      }
    }

    enumerate(initialUntried);
    counters.nodeCount += nodes;
    if (aborted) {
      counters.abortCount += 1;
      for (const cell of reach.cells) coverage.add(cell);
      continue;
    }
    if (
      count === 0 ||
      shapeIntersection === null ||
      frontIntersection === null
    ) {
      contradict();
    }
    for (const cell of shapeIntersection as Set<number>) {
      if (state[cell] === UNKNOWN) put(deductions, cell, ISLAND);
    }
    for (const cell of frontIntersection as Set<number>) {
      put(deductions, cell, SEA);
    }
    for (const cell of union) {
      if (state[cell] === UNKNOWN) coverage.add(cell);
    }
  }
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (state[cell] === UNKNOWN && !coverage.has(cell)) {
      put(deductions, cell, SEA);
    }
  }
  return deductions;
}

export const _private = { NURIKABE_SHAPE_LIMIT, NURIKABE_SHAPE_NODE_LIMIT };
