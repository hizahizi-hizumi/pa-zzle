import {
  getReadingGeometry,
  type OpenedSum,
  type ReadingGeometry,
} from "@/games/number-pyramid/problem/generation/reading-geometry";
import {
  listEquationValues,
  type WeightedEquation,
} from "@/games/number-pyramid/problem/generation/value-listing";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

/**
 * 使える読みの範囲。後ろほど、合わせて見る範囲が広い。
 * - `sums`: 足し引きだけ。
 * - `middle`: 3段の上と、2段下の3マスのうち2つから、残りを計算で出す。
 * - `pairs`: 3マス組に入る2つの数を並べる。
 * - `three-rows` / `four-rows` / `all-rows`: 1つの数を、3段・4段・いちばん下までの合計に直して並べる。
 * - `two-numbers`: 2つの数を同じ段まで直し、両方に合う並びを並べる。
 */
export const numberPyramidReadingScopes = [
  "sums",
  "middle",
  "pairs",
  "three-rows",
  "four-rows",
  "all-rows",
  "two-numbers",
] as const;

export type NumberPyramidReadingScope =
  (typeof numberPyramidReadingScopes)[number];

/** `substitution` は、1つの数を下のマスの合計に直すと空きが1マスだけ残り、引き算と割り算で決まる所。 */
export type NumberPyramidReadingKind =
  | "substitution"
  | "pairs"
  | "openings"
  | "two-numbers";

/** 人の限界を測った値ではなく、分析を止めるための上限。 */
export type NumberPyramidReadingLimits = {
  /** 1回に並べる通り数。 */
  listingCount: number;
  /** 1回の読みの中で、絞った候補を使って絞り直す回数。 */
  roundCount: number;
  /** 絞った候補を、次の読みまで覚えておくか。 */
  remembersCandidates: boolean;
  /**
   * 空きが1マスだけ残る所を、足し引きと同じ計算とみなし、ほかの読みより先に決めるか。
   * みなさなければ、2段下までの合計で、候補を絞れる所だけに使う。
   */
  calculatesSubstitutions: boolean;
  /** 並べた組のどれでも隣り合う2マスの和が同じなら、その上のマスも同じ読みで決めるか。 */
  readsNeighborSums: boolean;
};

export type NumberPyramidStall = {
  kind: NumberPyramidReadingKind;
  roundCount: number;
  listingCount: number;
  /** 決まったマスを読んだ並べ方で、途中で捨てた並びも含めて当てはめた数。 */
  triedCount: number;
  decidedCellCount: number;
};

/** 同時に決まったマス。`stall` は、足し引きで進めずに読んだときだけ持つ。 */
export type NumberPyramidReadingStep = {
  cellIndices: readonly number[];
  stall: NumberPyramidStall | null;
};

export type NumberPyramidReading = {
  solved: boolean;
  steps: readonly NumberPyramidReadingStep[];
  /** 決まった数。決まらなかったマスは `null`。 */
  cells: readonly (number | null)[];
  /** 最初の読みの前・読みと読みの間・最後の読みの後の、足し引きで決まったマスの数。 */
  sumRuns: readonly number[];
  /** 並べる通り数が上限を越えて、使わなかった読みの延べの数。 */
  overLimitCount: number;
};

/** 1つの式に残る空きが、これより多ければ並べない。 */
export const OPEN_CELL_LIMIT = 5;

type Rung = {
  kind: NumberPyramidReadingKind;
  reads: readonly NumberPyramidReadingKind[];
  /** 広い読みは、絞り直しがこの回数より多く減るときだけ、狭い読みの代わりに使う。 */
  penalty: number;
};

const ladder: readonly Rung[] = [
  { kind: "substitution", reads: ["substitution"], penalty: 0 },
  { kind: "pairs", reads: ["pairs"], penalty: 0 },
  {
    kind: "openings",
    reads: ["pairs", "substitution", "openings"],
    penalty: 1,
  },
  {
    kind: "two-numbers",
    reads: ["pairs", "substitution", "openings", "two-numbers"],
    penalty: 2,
  },
];

/**
 * - `openDepth`: 1つの数を何段下まで直して並べるか。
 * - `substitutionDepth`: 空きが1マスだけ残る計算を、何段下まで直して探すか。3段までの範囲では、4段以上に直す見方をまだ使わない。
 */
const scopeUses = {
  sums: { rungCount: 0, openDepth: 0, substitutionDepth: 0 },
  middle: { rungCount: 1, openDepth: 0, substitutionDepth: 2 },
  pairs: { rungCount: 2, openDepth: 0, substitutionDepth: 2 },
  "three-rows": { rungCount: 3, openDepth: 2, substitutionDepth: 2 },
  "four-rows": {
    rungCount: 3,
    openDepth: 3,
    substitutionDepth: Number.POSITIVE_INFINITY,
  },
  "all-rows": {
    rungCount: 3,
    openDepth: Number.POSITIVE_INFINITY,
    substitutionDepth: Number.POSITIVE_INFINITY,
  },
  "two-numbers": {
    rungCount: 4,
    openDepth: Number.POSITIVE_INFINITY,
    substitutionDepth: Number.POSITIVE_INFINITY,
  },
} as const satisfies Record<
  NumberPyramidReadingScope,
  { rungCount: number; openDepth: number; substitutionDepth: number }
>;

export type Candidates = readonly (readonly number[])[];

/** 1つの読みで、並べた通り数と、当てはめた数の延べの数。 */
type ReadingEffort = { listingCount: number; triedCount: number };

const noListing: ReadingEffort = { listingCount: 0, triedCount: 0 };

type Narrowing = {
  narrow: (
    cellIndex: number,
    allows: (value: number) => boolean,
    effort: ReadingEffort,
  ) => void;
  /** 候補がもう1つに絞れていたマスも、決まったことにする。 */
  determine: (cellIndex: number, value: number) => void;
  getResult: () => {
    candidates: Candidates;
    /** 絞れたマスごとの、いちばん多い手間。 */
    efforts: ReadonlyMap<number, ReadingEffort>;
  };
};

/** 1回の絞りの間は、始めの候補だけを見て絞る。読む順番で結果が変わらないようにするため。 */
function startNarrowing(
  before: Candidates,
  isKnown: (cellIndex: number) => boolean,
): Narrowing {
  const candidates = [...before];
  const efforts = new Map<number, ReadingEffort>();
  return {
    narrow(cellIndex, allows, { listingCount, triedCount }) {
      if (isKnown(cellIndex) || before[cellIndex]!.every(allows)) {
        return;
      }
      candidates[cellIndex] = candidates[cellIndex]!.filter(allows);
      const previous = efforts.get(cellIndex) ?? noListing;
      efforts.set(cellIndex, {
        listingCount: Math.max(previous.listingCount, listingCount),
        triedCount: Math.max(previous.triedCount, triedCount),
      });
    },
    determine(cellIndex, value) {
      candidates[cellIndex] = [value];
      efforts.set(cellIndex, { listingCount: 1, triedCount: 1 });
    },
    getResult: () => ({ candidates, efforts }),
  };
}

function includesSorted(values: readonly number[], value: number): boolean {
  const first = values[0]!;
  return values.at(-1)! - first === values.length - 1
    ? first <= value && value <= values.at(-1)!
    : values.includes(value);
}

export type ReadingState = {
  geometry: ReadingGeometry;
  cells: (number | null)[];
  candidates: Candidates;
};

export type OpenEquation = {
  total: number;
  cells: readonly { cellIndex: number; weight: number }[];
};

/** 分かっているマスを引いて、残りの空きだけの式にする。 */
export function toOpenEquation(
  { cells }: ReadingState,
  total: number,
  opened: OpenedSum,
): OpenEquation {
  const known = opened.cells.reduce(
    (sum, { cellIndex, weight }) => sum + weight * (cells[cellIndex] ?? 0),
    0,
  );
  return {
    total: total - known,
    cells: opened.cells.filter(({ cellIndex }) => cells[cellIndex] === null),
  };
}

/** 2段下までの合計は、どの範囲の読みでも使う。 */
const SHALLOWEST_OPEN_DEPTH = 2;

function readSubstitutions(
  state: ReadingState,
  { narrow, determine }: Narrowing,
  scope: NumberPyramidReadingScope,
  calculates: boolean,
): void {
  const depthLimit = calculates
    ? scopeUses[scope].substitutionDepth
    : SHALLOWEST_OPEN_DEPTH;
  for (const [cellIndex, total] of state.cells.entries()) {
    if (total === null) {
      continue;
    }
    for (const opened of state.geometry.openedSums[cellIndex]!.slice(
      SHALLOWEST_OPEN_DEPTH - 1,
      depthLimit,
    )) {
      const equation = toOpenEquation(state, total, opened);
      const [only] = equation.cells;
      if (equation.cells.length !== 1 || !only) {
        continue;
      }
      const solution = equation.total / only.weight;
      if (calculates) {
        determine(only.cellIndex, solution);
      } else {
        narrow(only.cellIndex, (value) => value === solution, {
          listingCount: 1,
          triedCount: 1,
        });
      }
    }
  }
}

function readPairs(
  { geometry, cells, candidates }: ReadingState,
  { narrow }: Narrowing,
  listingLimit: number,
): void {
  for (const {
    totalCellIndex,
    addendCellIndices: [left, right],
  } of geometry.sums) {
    const knownCount = [totalCellIndex, left, right].filter(
      (cellIndex) => cells[cellIndex] !== null,
    ).length;
    if (knownCount >= 2) {
      continue;
    }
    const totals = candidates[totalCellIndex]!;
    const lefts = candidates[left]!;
    const rights = candidates[right]!;
    const [totalLow, totalHigh] = [totals[0]!, totals.at(-1)!];
    const [leftLow, leftHigh] = [lefts[0]!, lefts.at(-1)!];
    const [rightLow, rightHigh] = [rights[0]!, rights.at(-1)!];
    narrow(
      left,
      (value) => totalLow - rightHigh <= value && value <= totalHigh - rightLow,
      noListing,
    );
    narrow(
      right,
      (value) => totalLow - leftHigh <= value && value <= totalHigh - leftLow,
      noListing,
    );
    narrow(
      totalCellIndex,
      (value) => leftLow + rightLow <= value && value <= leftHigh + rightHigh,
      noListing,
    );

    const isBasePair = left < geometry.baseSize;
    const pairs: [number, number][] = [];
    for (const leftValue of lefts) {
      for (const rightValue of rights) {
        if (
          !(isBasePair && leftValue === rightValue) &&
          includesSorted(totals, leftValue + rightValue)
        ) {
          pairs.push([leftValue, rightValue]);
        }
      }
      if (pairs.length > listingLimit) {
        break;
      }
    }
    if (pairs.length > listingLimit) {
      continue;
    }
    const effort = { listingCount: pairs.length, triedCount: pairs.length };
    narrow(
      left,
      (value) => pairs.some(([leftValue]) => leftValue === value),
      effort,
    );
    narrow(
      right,
      (value) => pairs.some(([, rightValue]) => rightValue === value),
      effort,
    );
    narrow(
      totalCellIndex,
      (value) =>
        pairs.some(
          ([leftValue, rightValue]) => leftValue + rightValue === value,
        ),
      effort,
    );
  }
  readSharedPairs({ geometry, cells, candidates }, narrow);
}

/** 下の段の2マスが同じ2つの数に絞れたら、その2つはほかのマスに入らない。 */
function readSharedPairs(
  { geometry: { baseSize }, cells, candidates }: ReadingState,
  narrow: Narrowing["narrow"],
): void {
  for (let first = 0; first < baseSize; first += 1) {
    const shared = candidates[first]!;
    if (cells[first] !== null || shared.length !== 2) {
      continue;
    }
    for (let second = first + 1; second < baseSize; second += 1) {
      const others = candidates[second]!;
      if (others.length !== 2 || !shared.every((v) => others.includes(v))) {
        continue;
      }
      for (let cellIndex = 0; cellIndex < baseSize; cellIndex += 1) {
        if (cellIndex !== first && cellIndex !== second) {
          narrow(cellIndex, (value) => !shared.includes(value), {
            listingCount: 2,
            triedCount: 2,
          });
        }
      }
    }
  }
}

/** 並べたどの組でも隣り合う2マスの和が同じなら、その上のマスを、その和に絞る。 */
function narrowNeighborSums(
  { geometry, cells }: ReadingState,
  narrow: Narrowing["narrow"],
  cellIndices: readonly number[],
  arrangements: readonly (readonly number[])[],
  effort: ReadingEffort,
): void {
  for (const { totalCellIndex, addendCellIndices } of geometry.sums) {
    const places = addendCellIndices.map((cellIndex) =>
      cellIndices.indexOf(cellIndex),
    );
    const isListedOrKnown = addendCellIndices.every(
      (cellIndex, index) => places[index] !== -1 || cells[cellIndex] !== null,
    );
    if (!isListedOrKnown) {
      continue;
    }
    const sums = new Set(
      arrangements.map((arrangement) =>
        addendCellIndices.reduce(
          (sum, cellIndex, index) =>
            sum + (cells[cellIndex] ?? arrangement[places[index]!]!),
          0,
        ),
      ),
    );
    if (sums.size === 1) {
      narrow(totalCellIndex, (value) => sums.has(value), effort);
    }
  }
}

/** 式に合う並びを並べて絞る。並べきれなければ `false`。 */
function narrowByEquations(
  state: ReadingState,
  { narrow }: Narrowing,
  equations: readonly OpenEquation[],
  row: number,
  { listingCount: limit, readsNeighborSums }: NumberPyramidReadingLimits,
): boolean {
  const weightsByEquation = equations.map(
    ({ cells }) =>
      new Map(cells.map(({ cellIndex, weight }) => [cellIndex, weight])),
  );
  function sumWeights(cellIndex: number): number {
    return weightsByEquation.reduce(
      (sum, weights) => sum + (weights.get(cellIndex) ?? 0),
      0,
    );
  }
  function isShared(cellIndex: number): boolean {
    return weightsByEquation.every((weights) => weights.has(cellIndex));
  }
  // 早く絞れるマスから並べる。並べる順は、残る並びには関わらない。
  const cellIndices = [
    ...new Set(weightsByEquation.flatMap((weights) => [...weights.keys()])),
  ].sort(
    (left, right) =>
      Number(isShared(right)) - Number(isShared(left)) ||
      sumWeights(right) - sumWeights(left),
  );
  const listing = listEquationValues(
    equations.map(
      ({ total }, index): WeightedEquation => ({
        total,
        weights: cellIndices.map(
          (cellIndex) => weightsByEquation[index]!.get(cellIndex) ?? 0,
        ),
      }),
    ),
    cellIndices.map((cellIndex) => state.candidates[cellIndex]!),
    { distinct: row === 0, limit },
  );
  if (listing === null) {
    return false;
  }
  const { arrangements, triedCount } = listing;
  const effort = { listingCount: arrangements.length, triedCount };
  for (const [index, cellIndex] of cellIndices.entries()) {
    const values = new Set(
      arrangements.map((arrangement) => arrangement[index]!),
    );
    narrow(cellIndex, (value) => values.has(value), effort);
  }
  if (readsNeighborSums) {
    narrowNeighborSums(state, narrow, cellIndices, arrangements, effort);
  }
  return true;
}

/** 並べきれなかった数を返す。 */
function readOpenings(
  state: ReadingState,
  narrowing: Narrowing,
  openDepth: number,
  limits: NumberPyramidReadingLimits,
): number {
  let overLimitCount = 0;
  for (const [cellIndex, total] of state.cells.entries()) {
    if (total === null) {
      continue;
    }
    for (const [index, opened] of state.geometry.openedSums[
      cellIndex
    ]!.entries()) {
      const depth = index + 1;
      if (depth < SHALLOWEST_OPEN_DEPTH || depth > openDepth) {
        continue;
      }
      const equation = toOpenEquation(state, total, opened);
      if (
        equation.cells.length > 0 &&
        equation.cells.length <= OPEN_CELL_LIMIT &&
        !narrowByEquations(state, narrowing, [equation], opened.row, limits)
      ) {
        overLimitCount += 1;
      }
    }
  }
  return overLimitCount;
}

/** 1つの数を、何段下のマスの合計まで直して並べる範囲か。 */
export function getNumberPyramidOpenDepth(
  scope: NumberPyramidReadingScope,
): number {
  return scopeUses[scope].openDepth;
}

/** 分かっている数を、`row` の段のマスの合計に直した式の全部。 */
export function listOpenEquations(
  state: ReadingState,
  row: number,
  {
    openCellLimit = OPEN_CELL_LIMIT,
    openDepth = Number.POSITIVE_INFINITY,
  }: { openCellLimit?: number; openDepth?: number } = {},
): OpenEquation[] {
  return state.cells.flatMap((total, cellIndex) => {
    const depth = state.geometry.rows[cellIndex]! - row;
    const opened = state.geometry.openedSums[cellIndex]![depth - 1];
    if (total === null || opened === undefined || depth > openDepth) {
      return [];
    }
    const equation = toOpenEquation(state, total, opened);
    return equation.cells.length > 0 && equation.cells.length <= openCellLimit
      ? [equation]
      : [];
  });
}

/** 並べきれなかった組の数を返す。 */
function readTwoNumbers(
  state: ReadingState,
  narrowing: Narrowing,
  limits: NumberPyramidReadingLimits,
): number {
  let overLimitCount = 0;
  for (let row = 0; row < state.geometry.baseSize - 1; row += 1) {
    const equations = listOpenEquations(state, row);
    for (const [index, first] of equations.entries()) {
      for (const second of equations.slice(index + 1)) {
        const sharedCount = first.cells.filter(({ cellIndex }) =>
          second.cells.some((cell) => cell.cellIndex === cellIndex),
        ).length;
        const openCount =
          first.cells.length + second.cells.length - sharedCount;
        if (
          sharedCount > 0 &&
          openCount <= OPEN_CELL_LIMIT &&
          !narrowByEquations(state, narrowing, [first, second], row, limits)
        ) {
          overLimitCount += 1;
        }
      }
    }
  }
  return overLimitCount;
}

type FoundReading = {
  stall: NumberPyramidStall;
  cost: number;
  candidates: Candidates;
  cellIndices: readonly number[];
};

/** 1マス以上が決まるまで絞り直す。`roundLimit` 回で決まらなければ `null`。 */
function readUntilDecided(
  state: ReadingState,
  { kind, reads, penalty }: Rung,
  {
    scope,
    limits,
    roundLimit,
  }: {
    scope: NumberPyramidReadingScope;
    limits: NumberPyramidReadingLimits;
    roundLimit: number;
  },
): { found: FoundReading | null; overLimitCount: number } {
  const { openDepth } = scopeUses[scope];
  let current = state;
  let overLimitCount = 0;
  for (let roundCount = 1; roundCount <= roundLimit; roundCount += 1) {
    const narrowing = startNarrowing(
      current.candidates,
      (cellIndex) => current.cells[cellIndex] !== null,
    );
    for (const read of reads) {
      switch (read) {
        case "substitution":
          readSubstitutions(
            current,
            narrowing,
            scope,
            limits.calculatesSubstitutions,
          );
          break;
        case "pairs":
          readPairs(current, narrowing, limits.listingCount);
          break;
        case "openings":
          overLimitCount += readOpenings(current, narrowing, openDepth, limits);
          break;
        case "two-numbers":
          overLimitCount += readTwoNumbers(current, narrowing, limits);
          break;
      }
    }
    const { candidates, efforts } = narrowing.getResult();
    if (efforts.size === 0) {
      break;
    }
    current = { ...current, candidates };
    const cellIndices = [...candidates.keys()].filter(
      (cellIndex) =>
        state.cells[cellIndex] === null && candidates[cellIndex]!.length === 1,
    );
    if (cellIndices.length > 0) {
      const decidedEfforts = cellIndices.map(
        (cellIndex) =>
          efforts.get(cellIndex) ?? { listingCount: 1, triedCount: 1 },
      );
      return {
        found: {
          stall: {
            kind,
            roundCount,
            listingCount: Math.min(
              ...decidedEfforts.map(({ listingCount }) => listingCount),
            ),
            triedCount: Math.min(
              ...decidedEfforts.map(({ triedCount }) => triedCount),
            ),
            decidedCellCount: cellIndices.length,
          },
          cost: roundCount + penalty,
          candidates,
          cellIndices,
        },
        overLimitCount,
      };
    }
  }
  return { found: null, overLimitCount };
}

/** 3マス組の2つが分かっている所を、同時に全部決める。 */
export function decideSums({
  geometry,
  cells,
}: ReadingState): Map<number, number> {
  const decided = new Map<number, number>();
  for (const {
    totalCellIndex,
    addendCellIndices: [left, right],
  } of geometry.sums) {
    const [total, leftValue, rightValue] = [
      cells[totalCellIndex] ?? null,
      cells[left] ?? null,
      cells[right] ?? null,
    ];
    if (total === null && leftValue !== null && rightValue !== null) {
      decided.set(totalCellIndex, leftValue + rightValue);
    } else if (total !== null && leftValue === null && rightValue !== null) {
      decided.set(left, total - rightValue);
    } else if (total !== null && leftValue !== null && rightValue === null) {
      decided.set(right, total - leftValue);
    }
  }
  return decided;
}

/** 下の段に入った数を、下の段のほかのマスの候補から外す。 */
export function excludeKnownBaseValues({
  geometry: { baseSize },
  cells,
  candidates,
}: ReadingState): Candidates {
  const used = cells.slice(0, baseSize);
  return candidates.map((values, cellIndex) =>
    cellIndex < baseSize && cells[cellIndex] === null
      ? values.filter((value) => !used.includes(value))
      : values,
  );
}

/** 最初から見えている下の段の数も、ほかのマスの候補から外しておく。 */
export function createReadingState(clues: NumberPyramidBoard): ReadingState {
  const geometry = getReadingGeometry(clues.baseSize);
  const state = {
    geometry,
    cells: [...clues.cells],
    candidates: geometry.initialCandidates.map((values, cellIndex) => {
      const clue = clues.cells[cellIndex] ?? null;
      return clue === null ? values : [clue];
    }),
  };
  return { ...state, candidates: excludeKnownBaseValues(state) };
}

/** その範囲の中で、いちばん手間の少ない1回の読み。 */
export function findCheapestReading(
  state: ReadingState,
  scope: NumberPyramidReadingScope,
  limits: NumberPyramidReadingLimits,
): { found: FoundReading | null; overLimitCount: number } {
  let best: FoundReading | null = null;
  let overLimitCount = 0;
  for (const rung of ladder.slice(0, scopeUses[scope].rungCount)) {
    const result = readUntilDecided(state, rung, {
      scope,
      limits,
      roundLimit:
        best === null
          ? limits.roundCount
          : Math.min(limits.roundCount, best.cost - rung.penalty - 1),
    });
    overLimitCount += result.overLimitCount;
    best = result.found ?? best;
  }
  return { found: best, overLimitCount };
}

/** 足し引きを全部してから、進めなければ読む、を繰り返す。 */
export function readNumberPyramid(
  clues: NumberPyramidBoard,
  scope: NumberPyramidReadingScope,
  limits: NumberPyramidReadingLimits,
): NumberPyramidReading {
  const steps: NumberPyramidReadingStep[] = [];
  const sumRuns: number[] = [];
  const start = createReadingState(clues);
  const state = { ...start, candidates: [...start.candidates] };
  let overLimitCount = 0;

  function decide(cellIndex: number, value: number): void {
    state.cells[cellIndex] = value;
    state.candidates[cellIndex] = [value];
  }

  function decideAllSums(): void {
    let count = 0;
    for (
      let decided = decideSums(state);
      decided.size > 0;
      decided = decideSums(state)
    ) {
      for (const [cellIndex, value] of decided) {
        decide(cellIndex, value);
      }
      count += decided.size;
      steps.push({
        cellIndices: [...decided.keys()].sort((left, right) => left - right),
        stall: null,
      });
    }
    sumRuns.push(count);
    state.candidates = [...excludeKnownBaseValues(state)];
  }

  decideAllSums();
  while (state.cells.includes(null)) {
    const { found, overLimitCount: skippedCount } = findCheapestReading(
      state,
      scope,
      limits,
    );
    overLimitCount += skippedCount;
    if (found === null) {
      break;
    }
    state.candidates = limits.remembersCandidates
      ? [...found.candidates]
      : state.cells.map((value, cellIndex) =>
          value === null
            ? state.geometry.initialCandidates[cellIndex]!
            : [value],
        );
    for (const cellIndex of found.cellIndices) {
      decide(cellIndex, found.candidates[cellIndex]![0]!);
    }
    steps.push({ cellIndices: found.cellIndices, stall: found.stall });
    decideAllSums();
  }
  return {
    solved: !state.cells.includes(null),
    steps,
    cells: state.cells,
    sumRuns,
    overLimitCount,
  };
}
