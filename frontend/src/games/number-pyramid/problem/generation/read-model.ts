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
 * - `middle`: 3段の上と、2段下の3マスのうち2つから、残りを出す。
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

export type NumberPyramidReadingKind =
  | "middle"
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
};

export type NumberPyramidStall = {
  kind: NumberPyramidReadingKind;
  roundCount: number;
  listingCount: number;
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
const OPEN_CELL_LIMIT = 5;

type Rung = {
  kind: NumberPyramidReadingKind;
  reads: readonly NumberPyramidReadingKind[];
  /** 広い読みは、絞り直しがこの回数より多く減るときだけ、狭い読みの代わりに使う。 */
  penalty: number;
};

const ladder: readonly Rung[] = [
  { kind: "middle", reads: ["middle"], penalty: 0 },
  { kind: "pairs", reads: ["pairs"], penalty: 0 },
  {
    kind: "openings",
    reads: ["pairs", "middle", "openings"],
    penalty: 1,
  },
  {
    kind: "two-numbers",
    reads: ["pairs", "middle", "openings", "two-numbers"],
    penalty: 2,
  },
];

/** `openDepth` は、1つの数を何段下まで直すか。 */
const scopeUses = {
  sums: { rungCount: 0, openDepth: 0 },
  middle: { rungCount: 1, openDepth: 0 },
  pairs: { rungCount: 2, openDepth: 0 },
  "three-rows": { rungCount: 3, openDepth: 2 },
  "four-rows": { rungCount: 3, openDepth: 3 },
  "all-rows": { rungCount: 3, openDepth: Number.POSITIVE_INFINITY },
  "two-numbers": { rungCount: 4, openDepth: Number.POSITIVE_INFINITY },
} as const satisfies Record<
  NumberPyramidReadingScope,
  { rungCount: number; openDepth: number }
>;

type Candidates = readonly (readonly number[])[];

type Narrowing = {
  narrow: (
    cellIndex: number,
    allows: (value: number) => boolean,
    listingCount: number,
  ) => void;
  getResult: () => {
    candidates: Candidates;
    /** 絞れたマスの、並べた通り数の最大。 */
    listingCounts: ReadonlyMap<number, number>;
  };
};

/** 1回の絞りの間は、始めの候補だけを見て絞る。読む順番で結果が変わらないようにするため。 */
function startNarrowing(
  before: Candidates,
  isKnown: (cellIndex: number) => boolean,
): Narrowing {
  const candidates = [...before];
  const listingCounts = new Map<number, number>();
  return {
    narrow(cellIndex, allows, listingCount) {
      if (isKnown(cellIndex) || before[cellIndex]!.every(allows)) {
        return;
      }
      candidates[cellIndex] = candidates[cellIndex]!.filter(allows);
      listingCounts.set(
        cellIndex,
        Math.max(listingCounts.get(cellIndex) ?? 0, listingCount),
      );
    },
    getResult: () => ({ candidates, listingCounts }),
  };
}

function includesSorted(values: readonly number[], value: number): boolean {
  const first = values[0]!;
  return values.at(-1)! - first === values.length - 1
    ? first <= value && value <= values.at(-1)!
    : values.includes(value);
}

type ReadingState = {
  geometry: ReadingGeometry;
  cells: (number | null)[];
  candidates: Candidates;
};

type OpenEquation = {
  total: number;
  cells: readonly { cellIndex: number; weight: number }[];
};

/** 分かっているマスを引いて、残りの空きだけの式にする。 */
function toOpenEquation(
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

function readMiddles(state: ReadingState, { narrow }: Narrowing): void {
  for (const [cellIndex, total] of state.cells.entries()) {
    const opened = state.geometry.openedSums[cellIndex]![1];
    if (total === null || opened === undefined) {
      continue;
    }
    const equation = toOpenEquation(state, total, opened);
    const [only] = equation.cells;
    if (equation.cells.length === 1 && only) {
      narrow(
        only.cellIndex,
        (value) => value * only.weight === equation.total,
        1,
      );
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
      0,
    );
    narrow(
      right,
      (value) => totalLow - leftHigh <= value && value <= totalHigh - leftLow,
      0,
    );
    narrow(
      totalCellIndex,
      (value) => leftLow + rightLow <= value && value <= leftHigh + rightHigh,
      0,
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
    narrow(
      left,
      (value) => pairs.some(([leftValue]) => leftValue === value),
      pairs.length,
    );
    narrow(
      right,
      (value) => pairs.some(([, rightValue]) => rightValue === value),
      pairs.length,
    );
    narrow(
      totalCellIndex,
      (value) =>
        pairs.some(
          ([leftValue, rightValue]) => leftValue + rightValue === value,
        ),
      pairs.length,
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
          narrow(cellIndex, (value) => !shared.includes(value), 2);
        }
      }
    }
  }
}

/** 式に合う並びを並べて絞る。並べきれなければ `false`。 */
function narrowByEquations(
  { candidates }: ReadingState,
  { narrow }: Narrowing,
  equations: readonly OpenEquation[],
  row: number,
  listingLimit: number,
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
  // 早く絞れるマスから並べる。並べる順は結果に関わらない。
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
    cellIndices.map((cellIndex) => candidates[cellIndex]!),
    { distinct: row === 0, limit: listingLimit },
  );
  if (listing === null) {
    return false;
  }
  for (const [index, cellIndex] of cellIndices.entries()) {
    narrow(
      cellIndex,
      (value) => listing.values[index]!.has(value),
      listing.count,
    );
  }
  return true;
}

/** 並べきれなかった数を返す。 */
function readOpenings(
  state: ReadingState,
  narrowing: Narrowing,
  openDepth: number,
  listingLimit: number,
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
      if (depth < 2 || depth > openDepth) {
        continue;
      }
      const equation = toOpenEquation(state, total, opened);
      if (
        equation.cells.length > 0 &&
        equation.cells.length <= OPEN_CELL_LIMIT &&
        !narrowByEquations(
          state,
          narrowing,
          [equation],
          opened.row,
          listingLimit,
        )
      ) {
        overLimitCount += 1;
      }
    }
  }
  return overLimitCount;
}

function listOpenEquations(state: ReadingState, row: number): OpenEquation[] {
  return state.cells.flatMap((total, cellIndex) => {
    const opened =
      state.geometry.openedSums[cellIndex]![
        state.geometry.rows[cellIndex]! - row - 1
      ];
    if (total === null || opened === undefined) {
      return [];
    }
    const equation = toOpenEquation(state, total, opened);
    return equation.cells.length > 0 && equation.cells.length <= OPEN_CELL_LIMIT
      ? [equation]
      : [];
  });
}

/** 並べきれなかった組の数を返す。 */
function readTwoNumbers(
  state: ReadingState,
  narrowing: Narrowing,
  listingLimit: number,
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
          !narrowByEquations(
            state,
            narrowing,
            [first, second],
            row,
            listingLimit,
          )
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
    openDepth,
    listingLimit,
    roundLimit,
  }: { openDepth: number; listingLimit: number; roundLimit: number },
): { found: FoundReading | null; overLimitCount: number } {
  let current = state;
  let overLimitCount = 0;
  for (let roundCount = 1; roundCount <= roundLimit; roundCount += 1) {
    const narrowing = startNarrowing(
      current.candidates,
      (cellIndex) => current.cells[cellIndex] !== null,
    );
    for (const read of reads) {
      switch (read) {
        case "middle":
          readMiddles(current, narrowing);
          break;
        case "pairs":
          readPairs(current, narrowing, listingLimit);
          break;
        case "openings":
          overLimitCount += readOpenings(
            current,
            narrowing,
            openDepth,
            listingLimit,
          );
          break;
        case "two-numbers":
          overLimitCount += readTwoNumbers(current, narrowing, listingLimit);
          break;
      }
    }
    const { candidates, listingCounts } = narrowing.getResult();
    if (listingCounts.size === 0) {
      break;
    }
    current = { ...current, candidates };
    const cellIndices = [...candidates.keys()].filter(
      (cellIndex) =>
        state.cells[cellIndex] === null && candidates[cellIndex]!.length === 1,
    );
    if (cellIndices.length > 0) {
      return {
        found: {
          stall: {
            kind,
            roundCount,
            listingCount: Math.min(
              ...cellIndices.map(
                (cellIndex) => listingCounts.get(cellIndex) ?? 1,
              ),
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
function decideSums({ geometry, cells }: ReadingState): Map<number, number> {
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
function excludeKnownBaseValues({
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

/** 足し引きを全部してから、進めなければ読む、を繰り返す。 */
export function readNumberPyramid(
  clues: NumberPyramidBoard,
  scope: NumberPyramidReadingScope,
  limits: NumberPyramidReadingLimits,
): NumberPyramidReading {
  const geometry = getReadingGeometry(clues.baseSize);
  const { rungCount, openDepth } = scopeUses[scope];
  const steps: NumberPyramidReadingStep[] = [];
  const sumRuns: number[] = [];
  const state = {
    geometry,
    cells: [...clues.cells],
    candidates: geometry.initialCandidates.map((values, cellIndex) => {
      const clue = clues.cells[cellIndex] ?? null;
      return clue === null ? values : [clue];
    }),
  };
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

  function findCheapestReading(): FoundReading | null {
    let best: FoundReading | null = null;
    for (const rung of ladder.slice(0, rungCount)) {
      const result = readUntilDecided(state, rung, {
        openDepth,
        listingLimit: limits.listingCount,
        roundLimit:
          best === null
            ? limits.roundCount
            : Math.min(limits.roundCount, best.cost - rung.penalty - 1),
      });
      overLimitCount += result.overLimitCount;
      best = result.found ?? best;
    }
    return best;
  }

  decideAllSums();
  while (state.cells.includes(null)) {
    const found = findCheapestReading();
    if (found === null) {
      break;
    }
    state.candidates = limits.remembersCandidates
      ? [...found.candidates]
      : state.cells.map((value, cellIndex) =>
          value === null ? geometry.initialCandidates[cellIndex]! : [value],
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
