import {
  type ReflectionCellCode,
  reflectionCellCodes,
  reflectionCellsByCode,
  toReflectionCellCode,
} from "@/games/reflection/problem/generation/cell-code";
import type {
  ReflectionBoard,
  ReflectionInventory,
} from "@/games/reflection/puzzle/board";
import {
  getReflectionEntryState,
  getReflectionExitEntry,
  getReflectionLeavingDirection,
  listReflectionEntries,
  type ReflectionClue,
  type ReflectionDirection,
  type ReflectionOutcome,
  stepReflectionPosition,
} from "@/games/reflection/puzzle/laser";

export const reflectionReasoningLevels = [1, 2, 3, 4, 5] as const;

export type ReflectionReasoningLevel =
  (typeof reflectionReasoningLevels)[number];

export type ReflectionHumanSolveInput = {
  size: number;
  inventory: ReflectionInventory;
  clues: readonly ReflectionClue[];
};

export type ReflectionHumanSolveTrace = {
  status:
    | "solved"
    | "unresolved"
    | "assumption-limit-reached"
    | "contradiction";
  highestLevel: ReflectionReasoningLevel | null;
  fixedPieceCountByLevel: readonly [number, number, number, number, number];
  propagationRoundCount: number;
  assumptionTestCount: number;
  assumptionEliminationCount: number;
  unresolvedCellCount: number;
};

export type ReflectionHumanSolveOptions = {
  observeDomains?: (domains: Readonly<Uint8Array>) => void;
  knownSolution?: ReflectionBoard;
};

type Domains = Uint8Array;

type LaserState = number;

const absorbed = -1;

type SolverClue = {
  entryOrder: number;
  startState: LaserState;
  outcome: ReflectionOutcome;
  distance: number;
};

type SolverContext = {
  cellCount: number;
  stateCount: number;
  transitions: Int16Array;
  clues: readonly SolverClue[];
  required: readonly number[];
  reached: Uint8Array;
  viable: Uint8Array;
  layers: Int32Array;
  clueAnalysisRecords: ClueAnalysisRecord[][];
  knownSolutionCodes: Uint8Array | null;
};

type NarrowResult = { feasible: boolean; domains: Domains };

const codeCount = reflectionCellCodes.length;
const emptyBit = 1;

function isSingleton(domain: number): boolean {
  return domain !== 0 && (domain & (domain - 1)) === 0;
}

function singletonCode(domain: number): ReflectionCellCode {
  return (31 - Math.clz32(domain)) as ReflectionCellCode;
}

function toExitTransition(entryOrder: number): number {
  return -(2 + entryOrder);
}

function toExitEntryOrder(transition: number): number {
  return -transition - 2;
}

const transitionTableCache = new Map<number, Int16Array>();

function getTransitionTable(size: number): Int16Array {
  const cached = transitionTableCache.get(size);
  if (cached !== undefined) {
    return cached;
  }
  const entryOrderByKey = new Map(
    listReflectionEntries(size).map((entry, order) => [
      `${entry.side}:${entry.index}`,
      order,
    ]),
  );
  const table = new Int16Array(size * size * 4 * codeCount);
  for (let cellIndex = 0; cellIndex < size * size; cellIndex += 1) {
    const row = Math.floor(cellIndex / size);
    const column = cellIndex % size;
    for (let entering = 0; entering < 4; entering += 1) {
      for (const code of reflectionCellCodes) {
        const leaving = getReflectionLeavingDirection(
          reflectionCellsByCode[code],
          entering as ReflectionDirection,
        );
        let transition = absorbed;
        if (leaving !== null) {
          const next = stepReflectionPosition(row, column, leaving);
          const exit = getReflectionExitEntry(size, next.row, next.column);
          transition =
            exit === null
              ? (next.row * size + next.column) * 4 + leaving
              : toExitTransition(
                  entryOrderByKey.get(`${exit.side}:${exit.index}`)!,
                );
        }
        table[(cellIndex * 4 + entering) * codeCount + code] = transition;
      }
    }
  }
  transitionTableCache.set(size, table);
  return table;
}

function createContext(
  { size, inventory, clues }: ReflectionHumanSolveInput,
  knownSolution: ReflectionBoard | undefined,
): SolverContext {
  const entries = listReflectionEntries(size);
  if (clues.length !== entries.length) {
    throw new RangeError("Reflection clues must cover every entry");
  }
  const cellCount = size * size;
  const stateCount = cellCount * 4;
  const required = reflectionCellCodes.map(function countRequired(code) {
    const cell = reflectionCellsByCode[code];
    return cell === null ? 0 : inventory[cell];
  });
  required[0] = cellCount - required.reduce((total, count) => total + count, 0);
  if (required[0] < 0) {
    throw new RangeError("Reflection inventory must fit on the board");
  }
  const solverClues = entries.map(function toSolverClue(entry, entryOrder) {
    const { outcome, distance } = clues[entryOrder]!;
    const start = getReflectionEntryState(size, entry);
    return {
      entryOrder,
      startState: (start.row * size + start.column) * 4 + start.direction,
      outcome,
      distance,
    };
  });
  const layerCount = Math.max(...solverClues.map((clue) => clue.distance)) + 2;
  return {
    cellCount,
    stateCount,
    transitions: getTransitionTable(size),
    clues: solverClues,
    required,
    reached: new Uint8Array(layerCount * stateCount),
    viable: new Uint8Array(layerCount * stateCount),
    layers: new Int32Array(layerCount * stateCount),
    clueAnalysisRecords: solverClues.map(() => []),
    knownSolutionCodes:
      knownSolution === undefined
        ? null
        : Uint8Array.from(knownSolution.cells, toReflectionCellCode),
  };
}

function endsAsClue(
  clue: SolverClue,
  transition: number,
  depth: number,
): boolean {
  if (depth !== clue.distance) {
    return false;
  }
  if (transition === absorbed) {
    return clue.outcome === "absorb";
  }
  if (transition >= 0 || clue.outcome === "absorb") {
    return false;
  }
  const outcome: ReflectionOutcome =
    toExitEntryOrder(transition) === clue.entryOrder ? "reflect" : "exit";
  return outcome === clue.outcome;
}

function continuesInside(
  clue: SolverClue,
  transition: number,
  depth: number,
): LaserState {
  return transition >= 0 && depth < clue.distance ? transition : -1;
}

function listReachedStates(
  context: SolverContext,
  domains: Domains,
  clue: SolverClue,
): number[] {
  const { stateCount, reached, layers, transitions } = context;
  reached.fill(0, 0, (clue.distance + 2) * stateCount);
  layers[stateCount] = clue.startState;
  reached[stateCount + clue.startState] = 1;
  const layerSizes = [0, 1];
  for (let depth = 1; depth <= clue.distance; depth += 1) {
    let nextSize = 0;
    const nextOffset = (depth + 1) * stateCount;
    for (let order = 0; order < layerSizes[depth]!; order += 1) {
      const state = layers[depth * stateCount + order]!;
      const domain = domains[state >> 2]!;
      for (let code = 0; code < codeCount; code += 1) {
        if ((domain & (1 << code)) === 0) {
          continue;
        }
        const next = continuesInside(
          clue,
          transitions[state * codeCount + code]!,
          depth,
        );
        if (next >= 0 && reached[nextOffset + next] === 0) {
          reached[nextOffset + next] = 1;
          layers[nextOffset + nextSize] = next;
          nextSize += 1;
        }
      }
    }
    layerSizes.push(nextSize);
  }
  return layerSizes;
}

function markViableStates(
  context: SolverContext,
  domains: Domains,
  clue: SolverClue,
  layerSizes: readonly number[],
): void {
  const { stateCount, viable, layers, transitions } = context;
  viable.fill(0, 0, (clue.distance + 2) * stateCount);
  for (let depth = clue.distance; depth >= 1; depth -= 1) {
    const nextOffset = (depth + 1) * stateCount;
    for (let order = 0; order < layerSizes[depth]!; order += 1) {
      const state = layers[depth * stateCount + order]!;
      const domain = domains[state >> 2]!;
      for (let code = 0; code < codeCount; code += 1) {
        if ((domain & (1 << code)) === 0) {
          continue;
        }
        const transition = transitions[state * codeCount + code]!;
        const next = continuesInside(clue, transition, depth);
        if (
          endsAsClue(clue, transition, depth) ||
          (next >= 0 && viable[nextOffset + next] === 1)
        ) {
          viable[depth * stateCount + state] = 1;
          break;
        }
      }
    }
  }
}

type ClueAnalysis =
  | { usable: false }
  | {
      usable: true;
      feasible: boolean;
      usedCodes: Uint8Array;
      mustCells: Uint8Array;
    };

const MAXIMUM_PATH_SEARCH_STEPS_PER_CLUE = 20_000;

type ClueAnalysisRecord = {
  domains: Domains;
  traversableCells: readonly number[];
  remainingByCode: readonly number[] | null;
  largestPassedCountByCode: Int32Array;
  analysis: ClueAnalysis;
};

const CLUE_ANALYSIS_RECORDS_PER_CLUE = 8;

function canReuseClueAnalysis(
  record: ClueAnalysisRecord,
  domains: Domains,
  remainingByCode: readonly number[] | null,
): boolean {
  if ((record.remainingByCode === null) !== (remainingByCode === null)) {
    return false;
  }
  if (record.remainingByCode !== null && remainingByCode !== null) {
    for (let code = 0; code < codeCount; code += 1) {
      const remaining = remainingByCode[code]!;
      if (
        remaining > record.remainingByCode[code]! ||
        record.largestPassedCountByCode[code]! >= remaining
      ) {
        return false;
      }
    }
  }
  for (const [cellIndex, domain] of domains.entries()) {
    if ((domain & ~record.domains[cellIndex]!) !== 0) {
      return false;
    }
  }
  return record.traversableCells.every(
    (cellIndex) => domains[cellIndex] === record.domains[cellIndex],
  );
}

function analyzeClue(
  context: SolverContext,
  domains: Domains,
  clue: SolverClue,
  remainingByCode: readonly number[] | null,
): ClueAnalysis {
  const records = context.clueAnalysisRecords[clue.entryOrder]!;
  const reusable = records.find((record) =>
    canReuseClueAnalysis(record, domains, remainingByCode),
  );
  if (reusable !== undefined) {
    return reusable.analysis;
  }
  const record = searchCluePaths(context, domains, clue, remainingByCode);
  records.unshift(record);
  if (records.length > CLUE_ANALYSIS_RECORDS_PER_CLUE) {
    records.pop();
  }
  return record.analysis;
}

function listTraversableCells(
  context: SolverContext,
  clue: SolverClue,
  layerSizes: readonly number[],
): number[] {
  const { stateCount, layers, viable } = context;
  const isListed = new Uint8Array(context.cellCount);
  const cells: number[] = [];
  for (let depth = 1; depth <= clue.distance; depth += 1) {
    for (let order = 0; order < layerSizes[depth]!; order += 1) {
      const state = layers[depth * stateCount + order]!;
      const cellIndex = state >> 2;
      if (
        viable[depth * stateCount + state] === 1 &&
        isListed[cellIndex] === 0
      ) {
        isListed[cellIndex] = 1;
        cells.push(cellIndex);
      }
    }
  }
  return cells;
}

function searchCluePaths(
  context: SolverContext,
  domains: Domains,
  clue: SolverClue,
  remainingByCode: readonly number[] | null,
): ClueAnalysisRecord {
  const { cellCount, stateCount, transitions, viable } = context;
  const layerSizes = listReachedStates(context, domains, clue);
  markViableStates(context, domains, clue, layerSizes);
  const largestPassedCountByCode = new Int32Array(codeCount).fill(-1);
  function toRecord(analysis: ClueAnalysis): ClueAnalysisRecord {
    return {
      domains,
      traversableCells: listTraversableCells(context, clue, layerSizes),
      remainingByCode,
      largestPassedCountByCode,
      analysis,
    };
  }
  const usedCodes = new Uint8Array(cellCount);
  const mustCells = new Uint8Array(cellCount);
  if (viable[stateCount + clue.startState] === 0) {
    return toRecord({ usable: true, feasible: false, usedCodes, mustCells });
  }

  const pathCodes = new Int8Array(cellCount).fill(-1);
  const pathVisitCounts = new Uint8Array(cellCount);
  const pathCells: number[] = [];
  const pathCodeCounts = new Array<number>(codeCount).fill(0);
  let pathCount = 0;
  const pathCountByCell = new Int32Array(cellCount);
  const lastPathByCell = new Int32Array(cellCount);
  let searchSteps = 0;

  function recordPath(): void {
    pathCount += 1;
    for (const cellIndex of pathCells) {
      usedCodes[cellIndex]! |= 1 << pathCodes[cellIndex]!;
      if (lastPathByCell[cellIndex] !== pathCount) {
        lastPathByCell[cellIndex] = pathCount;
        pathCountByCell[cellIndex]! += 1;
      }
    }
  }

  function extendPath(depth: number, state: LaserState): boolean {
    searchSteps += 1;
    if (searchSteps > MAXIMUM_PATH_SEARCH_STEPS_PER_CLUE) {
      return false;
    }
    const cellIndex = state >> 2;
    const visitedCode = pathCodes[cellIndex]!;
    const isFirstVisit = visitedCode < 0;
    const countsTowardRemaining =
      isFirstVisit &&
      remainingByCode !== null &&
      !isSingleton(domains[cellIndex]!);
    const candidates = isFirstVisit ? domains[cellIndex]! : 1 << visitedCode;
    const nextOffset = (depth + 1) * stateCount;
    for (let code = 0; code < codeCount; code += 1) {
      if ((candidates & (1 << code)) === 0) {
        continue;
      }
      if (countsTowardRemaining) {
        if (pathCodeCounts[code]! >= remainingByCode[code]!) {
          continue;
        }
        largestPassedCountByCode[code] = Math.max(
          largestPassedCountByCode[code]!,
          pathCodeCounts[code]!,
        );
      }
      const transition = transitions[state * codeCount + code]!;
      const ends = endsAsClue(clue, transition, depth);
      const next = continuesInside(clue, transition, depth);
      if (!ends && (next < 0 || viable[nextOffset + next] === 0)) {
        continue;
      }
      pathCodes[cellIndex] = code;
      pathVisitCounts[cellIndex]! += 1;
      pathCells.push(cellIndex);
      if (countsTowardRemaining) {
        pathCodeCounts[code]! += 1;
      }
      let completed = true;
      if (ends) {
        recordPath();
      } else {
        completed = extendPath(depth + 1, next);
      }
      if (countsTowardRemaining) {
        pathCodeCounts[code]! -= 1;
      }
      pathCells.pop();
      pathVisitCounts[cellIndex]! -= 1;
      if (isFirstVisit) {
        pathCodes[cellIndex] = -1;
      }
      if (!completed) {
        return false;
      }
    }
    return true;
  }

  if (!extendPath(1, clue.startState)) {
    return toRecord({ usable: false });
  }
  if (pathCount === 0) {
    return toRecord({ usable: true, feasible: false, usedCodes, mustCells });
  }
  for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
    if (pathCountByCell[cellIndex] === pathCount) {
      mustCells[cellIndex] = 1;
    }
  }
  return toRecord({ usable: true, feasible: true, usedCodes, mustCells });
}

function isConsistentWithClue(
  analysis: ClueAnalysis,
  cellIndex: number,
  code: number,
): boolean {
  return (
    !analysis.usable ||
    analysis.mustCells[cellIndex] === 0 ||
    (analysis.usedCodes[cellIndex]! & (1 << code)) !== 0
  );
}

function applyCandidateConsistency(
  context: SolverContext,
  domains: Domains,
  limitsPathsByRemaining = false,
): NarrowResult {
  const remainingByCode = limitsPathsByRemaining
    ? countRemainingCodes(context, domains)
    : null;
  const analyses: ClueAnalysis[] = [];
  for (const clue of context.clues) {
    const analysis = analyzeClue(context, domains, clue, remainingByCode);
    if (analysis.usable && !analysis.feasible) {
      return { feasible: false, domains };
    }
    analyses.push(analysis);
  }
  const updated = domains.slice();
  for (let cellIndex = 0; cellIndex < context.cellCount; cellIndex += 1) {
    const domain = domains[cellIndex]!;
    let consistentDomain = 0;
    for (let code = 0; code < codeCount; code += 1) {
      if (
        (domain & (1 << code)) !== 0 &&
        analyses.every((analysis) =>
          isConsistentWithClue(analysis, cellIndex, code),
        )
      ) {
        consistentDomain |= 1 << code;
      }
    }
    if (consistentDomain === 0) {
      return { feasible: false, domains };
    }
    updated[cellIndex] = consistentDomain;
  }
  return { feasible: true, domains: updated };
}

function countFixedCodes(domains: Domains): number[] {
  const fixed = new Array<number>(codeCount).fill(0);
  for (const domain of domains) {
    if (isSingleton(domain)) {
      fixed[singletonCode(domain)]! += 1;
    }
  }
  return fixed;
}

function countRemainingCodes(
  context: SolverContext,
  domains: Domains,
): number[] {
  const fixed = countFixedCodes(domains);
  return context.required.map((count, code) => count - fixed[code]!);
}

function listPossibleCells(domains: Domains, code: number): number[] {
  const cells: number[] = [];
  for (const [cellIndex, domain] of domains.entries()) {
    if ((domain & (1 << code)) !== 0) {
      cells.push(cellIndex);
    }
  }
  return cells;
}

function isInventoryFeasible(
  context: SolverContext,
  domains: Domains,
): boolean {
  if (domains.includes(0)) {
    return false;
  }
  const fixed = countFixedCodes(domains);
  return context.required.every(
    (count, code) =>
      fixed[code]! <= count && count <= listPossibleCells(domains, code).length,
  );
}

function applyInventory(
  context: SolverContext,
  domains: Domains,
): NarrowResult {
  if (!isInventoryFeasible(context, domains)) {
    return { feasible: false, domains };
  }
  const updated = domains.slice();
  let changed = true;
  while (changed) {
    changed = false;
    const fixed = countFixedCodes(updated);
    const possibleCells = context.required.map((_, code) =>
      listPossibleCells(updated, code),
    );
    for (const [code, count] of context.required.entries()) {
      const cells = possibleCells[code]!;
      if (fixed[code]! > count || cells.length < count) {
        return { feasible: false, domains };
      }
      if (fixed[code] === count) {
        for (const [cellIndex, domain] of updated.entries()) {
          if (!isSingleton(domain) && (domain & (1 << code)) !== 0) {
            updated[cellIndex] = domain & ~(1 << code);
            changed = true;
          }
        }
      } else if (cells.length === count) {
        for (const cellIndex of cells) {
          if (updated[cellIndex] !== 1 << code) {
            updated[cellIndex] = 1 << code;
            changed = true;
          }
        }
      }
    }
  }
  return {
    feasible: isInventoryFeasible(context, updated),
    domains: updated,
  };
}

function isSameDomains(left: Domains, right: Domains): boolean {
  return left.every((domain, cellIndex) => domain === right[cellIndex]);
}

function propagateWithoutAssumption(
  context: SolverContext,
  start: Domains,
): NarrowResult & { rounds: number } {
  let domains = start;
  let rounds = 0;
  while (true) {
    const before = domains;
    const consistency = applyCandidateConsistency(context, domains, true);
    if (!consistency.feasible) {
      return { feasible: false, domains: consistency.domains, rounds };
    }
    const inventory = applyInventory(context, consistency.domains);
    if (!inventory.feasible) {
      return { feasible: false, domains: inventory.domains, rounds };
    }
    domains = inventory.domains;
    if (isSameDomains(domains, before)) {
      return { feasible: true, domains, rounds };
    }
    rounds += 1;
  }
}

function countFixedPieces(domains: Domains): number {
  let count = 0;
  for (const domain of domains) {
    if (isSingleton(domain) && domain !== emptyBit) {
      count += 1;
    }
  }
  return count;
}

function isPlacementComplete(
  context: SolverContext,
  domains: Domains,
): boolean {
  const fixed = countFixedCodes(domains);
  return context.required.every(
    (count, code) => code === 0 || fixed[code] === count,
  );
}

function countUnresolvedCells(domains: Domains): number {
  let count = 0;
  for (const domain of domains) {
    if (!isSingleton(domain) && (domain & ~emptyBit) !== 0) {
      count += 1;
    }
  }
  return count;
}

function applySingleClueDeduction(
  context: SolverContext,
  domains: Domains,
): NarrowResult {
  const forced = new Map<number, number>();
  for (const clue of context.clues) {
    const analysis = analyzeClue(context, domains, clue, null);
    if (!analysis.usable) {
      continue;
    }
    if (!analysis.feasible) {
      return { feasible: false, domains };
    }
    for (let cellIndex = 0; cellIndex < context.cellCount; cellIndex += 1) {
      const narrowed = domains[cellIndex]! & analysis.usedCodes[cellIndex]!;
      if (analysis.mustCells[cellIndex] === 1 && isSingleton(narrowed)) {
        forced.set(cellIndex, (forced.get(cellIndex) ?? 0) | narrowed);
      }
    }
  }
  const updated = domains.slice();
  for (const [cellIndex, pieces] of forced) {
    if (!isSingleton(pieces)) {
      return { feasible: false, domains };
    }
    updated[cellIndex] = pieces;
  }
  return { feasible: true, domains: updated };
}

const MAXIMUM_ASSUMPTION_TESTS = 1000;

type AssumptionCounter = { tests: number; limitReached: boolean };

function eliminateFirstContradictingAssumption(
  context: SolverContext,
  domains: Domains,
  counter: AssumptionCounter,
): Domains | null {
  for (let cellIndex = 0; cellIndex < context.cellCount; cellIndex += 1) {
    const domain = domains[cellIndex]!;
    if (isSingleton(domain)) {
      continue;
    }
    for (let code = 0; code < codeCount; code += 1) {
      if ((domain & (1 << code)) === 0) {
        continue;
      }
      if (counter.tests >= MAXIMUM_ASSUMPTION_TESTS) {
        counter.limitReached = true;
        return null;
      }
      counter.tests += 1;
      if (context.knownSolutionCodes?.[cellIndex] === code) {
        continue;
      }
      const assumed = domains.slice();
      assumed[cellIndex] = 1 << code;
      if (!propagateWithoutAssumption(context, assumed).feasible) {
        const eliminated = domains.slice();
        eliminated[cellIndex] = domain & ~(1 << code);
        return eliminated;
      }
    }
  }
  return null;
}

class HumanSolveProgress {
  readonly fixedPieceCountByLevel: [number, number, number, number, number] = [
    0, 0, 0, 0, 0,
  ];
  propagationRoundCount = 0;
  readonly assumptions: AssumptionCounter = { tests: 0, limitReached: false };
  assumptionEliminationCount = 0;
  private fixedBeforeLevel = 0;
  domains: Domains;

  constructor(
    private readonly context: SolverContext,
    initial: Domains,
    private readonly observeDomains: ReflectionHumanSolveOptions["observeDomains"],
  ) {
    this.domains = initial;
  }

  beginLevel(): void {
    this.fixedBeforeLevel = countFixedPieces(this.domains);
  }

  update(domains: Domains): void {
    this.domains = domains;
    this.observeDomains?.(domains);
  }

  endLevel(level: ReflectionReasoningLevel): void {
    this.fixedPieceCountByLevel[level - 1] = Math.max(
      0,
      countFixedPieces(this.domains) - this.fixedBeforeLevel,
    );
  }

  isComplete(): boolean {
    return isPlacementComplete(this.context, this.domains);
  }

  finish(
    status: ReflectionHumanSolveTrace["status"],
    highestLevel: ReflectionReasoningLevel | null,
  ): ReflectionHumanSolveTrace {
    const unresolvedCellCount =
      status === "contradiction"
        ? this.context.cellCount
        : status !== "solved"
          ? countUnresolvedCells(this.domains)
          : 0;
    return {
      status,
      highestLevel,
      fixedPieceCountByLevel: this.fixedPieceCountByLevel,
      propagationRoundCount: this.propagationRoundCount,
      assumptionTestCount: this.assumptions.tests,
      assumptionEliminationCount: this.assumptionEliminationCount,
      unresolvedCellCount,
    };
  }
}

type LevelOutcome = "complete" | "incomplete" | "contradiction";

function solveBySingleClues(
  progress: HumanSolveProgress,
  context: SolverContext,
): LevelOutcome {
  progress.beginLevel();
  const result = applySingleClueDeduction(context, progress.domains);
  if (!result.feasible) {
    return "contradiction";
  }
  progress.update(result.domains);
  progress.endLevel(1);
  return progress.isComplete() ? "complete" : "incomplete";
}

function solveByDirectConsistency(
  progress: HumanSolveProgress,
  context: SolverContext,
): LevelOutcome {
  progress.beginLevel();
  const result = applyCandidateConsistency(context, progress.domains);
  if (!result.feasible) {
    return "contradiction";
  }
  progress.update(result.domains);
  progress.endLevel(2);
  progress.propagationRoundCount = 1;
  return progress.isComplete() ? "complete" : "incomplete";
}

function solveByPropagation(
  progress: HumanSolveProgress,
  context: SolverContext,
): LevelOutcome {
  progress.beginLevel();
  while (true) {
    const previous = progress.domains;
    const result = applyCandidateConsistency(context, previous);
    if (!result.feasible) {
      return "contradiction";
    }
    progress.update(result.domains);
    if (isSameDomains(result.domains, previous)) {
      break;
    }
    progress.propagationRoundCount += 1;
    if (progress.isComplete()) {
      progress.endLevel(3);
      return "complete";
    }
  }
  progress.endLevel(3);
  return "incomplete";
}

function solveWithInventory(
  progress: HumanSolveProgress,
  context: SolverContext,
): LevelOutcome {
  progress.beginLevel();
  const result = propagateWithoutAssumption(context, progress.domains);
  progress.propagationRoundCount += result.rounds;
  if (!result.feasible) {
    return "contradiction";
  }
  progress.update(result.domains);
  progress.endLevel(4);
  return progress.isComplete() ? "complete" : "incomplete";
}

function solveByAssumption(
  progress: HumanSolveProgress,
  context: SolverContext,
): LevelOutcome {
  progress.beginLevel();
  while (!progress.isComplete()) {
    const eliminated = eliminateFirstContradictingAssumption(
      context,
      progress.domains,
      progress.assumptions,
    );
    if (eliminated === null) {
      break;
    }
    progress.update(eliminated);
    progress.assumptionEliminationCount += 1;
    const result = propagateWithoutAssumption(context, eliminated);
    progress.propagationRoundCount += result.rounds;
    if (!result.feasible) {
      return "contradiction";
    }
    progress.update(result.domains);
  }
  progress.endLevel(5);
  return progress.isComplete() ? "complete" : "incomplete";
}

const levelSolvers = [
  solveBySingleClues,
  solveByDirectConsistency,
  solveByPropagation,
  solveWithInventory,
  solveByAssumption,
] as const satisfies readonly ((
  progress: HumanSolveProgress,
  context: SolverContext,
) => LevelOutcome)[];

export function traceReflectionHumanSolve(
  input: ReflectionHumanSolveInput,
  { observeDomains, knownSolution }: ReflectionHumanSolveOptions = {},
): ReflectionHumanSolveTrace {
  const context = createContext(input, knownSolution);
  const allowed = context.required.reduce(
    (mask, count, code) =>
      code === 0 || count > 0 ? mask | (1 << code) : mask,
    0,
  );
  const progress = new HumanSolveProgress(
    context,
    new Uint8Array(context.cellCount).fill(allowed),
    observeDomains,
  );
  for (const [order, solveLevel] of levelSolvers.entries()) {
    const outcome = solveLevel(progress, context);
    if (outcome === "contradiction") {
      return progress.finish("contradiction", null);
    }
    if (outcome === "complete") {
      return progress.finish("solved", reflectionReasoningLevels[order]!);
    }
  }
  return progress.finish(
    progress.assumptions.limitReached
      ? "assumption-limit-reached"
      : "unresolved",
    null,
  );
}
