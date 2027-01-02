import {
  createReadingState,
  decideSums,
  excludeKnownBaseValues,
  findCheapestReading,
  getNumberPyramidOpenDepth,
  listOpenEquations,
  type NumberPyramidReadingLimits,
  type NumberPyramidReadingScope,
  numberPyramidReadingScopes,
  OPEN_CELL_LIMIT,
  type OpenEquation,
  type ReadingState,
  toOpenEquation,
} from "@/games/number-pyramid/problem/generation/read-model";
import { listEquationValues } from "@/games/number-pyramid/problem/generation/value-listing";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

/** 紙に書き出した組の行。マスが1つずつ決まっても、どの数とどの数が組だったかを残す。 */
type ListedRows = {
  key: string;
  cellIndices: readonly number[];
  arrangements: readonly (readonly number[])[];
};

export type FewestReadingOptions = {
  /** 人によって違う、並べる通り数と絞り直しの回数の上限。どれで読んでもよい。 */
  limitsByPatience: readonly NumberPyramidReadingLimits[];
  /** 使ってよい、いちばん広い範囲。1つの数を何段下まで直して並べるかも、これで決まる。 */
  widestScope: NumberPyramidReadingScope;
  /** 1つの数に合う組だけでなく、2つの数の両方に合う組も、1回の読みで書き出すか。書いてある行に当てるのは、いつも1つの数ずつ。 */
  listsTwoNumbers: boolean;
  /**
   * 書き出した行に残る数だけを次の読みの候補にし、行ごとの引き算で消す読みも使うか。
   * 使わなければ、足し算だけで確かめられる行を消す。
   */
  worksOnRows: boolean;
};

type NotedState = ReadingState & { notes: readonly ListedRows[] };

function isSolved({ cells }: ReadingState): boolean {
  return !cells.includes(null);
}

function decideCells(
  state: NotedState,
  decided: ReadonlyMap<number, number>,
): NotedState {
  const next = {
    ...state,
    cells: state.cells.map(
      (value, cellIndex) => decided.get(cellIndex) ?? value,
    ),
    candidates: state.candidates.map((values, cellIndex) => {
      const value = decided.get(cellIndex);
      return value === undefined ? values : [value];
    }),
  };
  return { ...next, candidates: excludeKnownBaseValues(next) };
}

/** どの段の数でも、下のマスの合計に直して空きが1マスだけ残れば、計算で決まる。 */
function decideSubstitutions(state: ReadingState): Map<number, number> {
  const decided = new Map<number, number>();
  for (const [cellIndex, total] of state.cells.entries()) {
    if (total === null) {
      continue;
    }
    for (const opened of state.geometry.openedSums[cellIndex]!) {
      const equation = toOpenEquation(state, total, opened);
      const [only] = equation.cells;
      if (equation.cells.length === 1 && only) {
        decided.set(only.cellIndex, equation.total / only.weight);
      }
    }
  }
  return decided;
}

function calculateAll(state: NotedState): NotedState {
  let current = state;
  for (;;) {
    const sums = decideSums(current);
    const decided = sums.size > 0 ? sums : decideSubstitutions(current);
    if (decided.size === 0) {
      return current;
    }
    current = decideCells(current, decided);
  }
}

/** 組の行を当てはめ、足し上げて決まるマスまで埋めた盤。分かっている数に合わなければ `null`。 */
function fillArrangement(
  { geometry, cells, candidates }: ReadingState,
  cellIndices: readonly number[],
  arrangement: readonly number[],
): (number | null)[] | null {
  const filled = [...cells];
  for (const [index, cellIndex] of cellIndices.entries()) {
    const value = arrangement[index]!;
    if (!candidates[cellIndex]!.includes(value)) {
      return null;
    }
    filled[cellIndex] = value;
  }
  for (const {
    totalCellIndex,
    addendCellIndices: [left, right],
  } of geometry.sums) {
    const [leftValue, rightValue] = [filled[left]!, filled[right]!];
    if (leftValue === null || rightValue === null) {
      continue;
    }
    const sum = leftValue + rightValue;
    if (!candidates[totalCellIndex]!.includes(sum)) {
      return null;
    }
    filled[totalCellIndex] = sum;
  }
  const fits = cells.every(
    (total, cellIndex) =>
      total === null ||
      geometry.openedSums[cellIndex]!.every(
        (opened) =>
          opened.cells.some((cell) => filled[cell.cellIndex] === null) ||
          opened.cells.reduce(
            (sum, cell) => sum + cell.weight * filled[cell.cellIndex]!,
            0,
          ) === total,
      ),
  );
  return fits ? filled : null;
}

type CrossedRows = {
  rows: ListedRows;
  /** 残った行のどれでも埋まるマスに、残った行で入る数。 */
  possibleValues: ReadonlyMap<number, ReadonlySet<number>>;
};

/** 分かっている数に合わない行を消す。 */
function crossOutRows(state: NotedState, rows: ListedRows): CrossedRows {
  const boards: (number | null)[][] = [];
  const arrangements = rows.arrangements.filter((arrangement) => {
    const filled = fillArrangement(state, rows.cellIndices, arrangement);
    if (filled !== null) {
      boards.push(filled);
    }
    return filled !== null;
  });
  return {
    rows: { ...rows, arrangements },
    possibleValues: new Map(
      state.cells.flatMap((known, cellIndex) => {
        const values = new Set(boards.map((board) => board[cellIndex] ?? null));
        return known !== null || values.size === 0 || values.has(null)
          ? []
          : [[cellIndex, values as ReadonlySet<number>] as const];
      }),
    ),
  };
}

/** 読みに数えないこと（計算と、書き出してある組の行を足し算で確かめて消すこと）を、進めなくなるまで続ける。 */
function settle(
  state: NotedState,
  { worksOnRows }: FewestReadingOptions,
): NotedState {
  let current = calculateAll(state);
  for (;;) {
    const candidates = [...current.candidates];
    const decided = new Map<number, number>();
    const notes: ListedRows[] = [];
    for (const rows of current.notes) {
      const crossed = crossOutRows(current, rows);
      for (const [cellIndex, values] of crossed.possibleValues) {
        if (!worksOnRows && values.size > 1) {
          continue;
        }
        const left = candidates[cellIndex]!.filter((value) =>
          values.has(value),
        );
        candidates[cellIndex] = left;
        if (left.length === 1) {
          decided.set(cellIndex, left[0]!);
        }
      }
      if (crossed.rows.arrangements.length > 1) {
        notes.push(crossed.rows);
      }
    }
    const narrowed = candidates.some(
      (values, cellIndex) =>
        values.length < current.candidates[cellIndex]!.length,
    );
    current = { ...current, notes, candidates };
    if (!narrowed && decided.size === 0) {
      return current;
    }
    current = calculateAll(decideCells(current, decided));
  }
}

type EquationGroup = { row: number; equations: readonly OpenEquation[] };

/** 1つの数の式と、`listsTwoNumbers` なら、同じ段まで直して重なるマスがある2つの数の式の組。 */
function listEquationGroups(
  state: ReadingState,
  { widestScope, listsTwoNumbers }: FewestReadingOptions,
): EquationGroup[] {
  const openDepth = getNumberPyramidOpenDepth(widestScope);
  return Array.from({ length: state.geometry.baseSize - 1 }, (_, row) => {
    const equations = listOpenEquations(state, row, { openDepth });
    const combined = listsTwoNumbers ? equations : [];
    const pairs = combined.flatMap((first, index) =>
      combined.slice(index + 1).flatMap((second) => {
        const cellIndices = new Set(
          [...first.cells, ...second.cells].map(({ cellIndex }) => cellIndex),
        );
        const isShared =
          cellIndices.size < first.cells.length + second.cells.length;
        return isShared && cellIndices.size <= OPEN_CELL_LIMIT
          ? [[first, second]]
          : [];
      }),
    );
    return [...equations.map((equation) => [equation]), ...pairs].map(
      (group) => ({ row, equations: group }),
    );
  }).flat();
}

function listRows(
  state: ReadingState,
  { row, equations }: EquationGroup,
  limit: number,
): ListedRows | null {
  const cellIndices = [
    ...new Set(
      equations.flatMap(({ cells }) => cells.map(({ cellIndex }) => cellIndex)),
    ),
  ];
  const weighted = equations.map(({ total, cells }) => ({
    total,
    weights: cellIndices.map(
      (cellIndex) =>
        cells.find((cell) => cell.cellIndex === cellIndex)?.weight ?? 0,
    ),
  }));
  const listing = listEquationValues(
    weighted,
    cellIndices.map((cellIndex) => state.candidates[cellIndex]!),
    { distinct: row === 0, limit },
  );
  return listing === null
    ? null
    : {
        key: JSON.stringify([cellIndices, weighted]),
        cellIndices,
        arrangements: listing.arrangements,
      };
}

function describe({ candidates, notes }: NotedState): string {
  return JSON.stringify([
    candidates,
    notes
      .map(({ key, arrangements }) => JSON.stringify([key, arrangements]))
      .sort(),
  ]);
}

/** 範囲と上限ごとの、いちばん手間の少ない読み。広い範囲や高い上限で選ぶ読みが、いつも多くのマスを決めるとは限らない。 */
function advanceByReading(
  state: NotedState,
  { limitsByPatience, widestScope }: FewestReadingOptions,
): NotedState[] {
  const scopes = numberPyramidReadingScopes.slice(
    0,
    numberPyramidReadingScopes.indexOf(widestScope) + 1,
  );
  return scopes.flatMap((scope) =>
    limitsByPatience.flatMap((limits) => {
      const { found } = findCheapestReading(state, scope, limits);
      if (found === null) {
        return [];
      }
      const { candidates, cellIndices } = found;
      return [
        decideCells(
          { ...state, candidates },
          new Map(
            cellIndices.map((cellIndex) => [
              cellIndex,
              candidates[cellIndex]![0]!,
            ]),
          ),
        ),
      ];
    }),
  );
}

function advanceByListing(
  state: NotedState,
  options: FewestReadingOptions,
): NotedState[] {
  const listingLimit = Math.max(
    ...options.limitsByPatience.map(({ listingCount }) => listingCount),
  );
  const groups = listEquationGroups(state, options);
  return groups.flatMap((group) => {
    const rows = listRows(state, group, listingLimit);
    return rows === null || state.notes.some(({ key }) => key === rows.key)
      ? []
      : [{ ...state, notes: [...state.notes, rows] }];
  });
}

/** 組の1行に、残りの空きが1マスなら引き算の答えを足す。入らない数・下の段のほかの数との重なり・大きすぎ・小さすぎなら `null`。 */
function extendBoard(
  { candidates, geometry: { baseSize } }: ReadingState,
  board: readonly (number | null)[],
  { total, cells }: OpenEquation,
): (number | null)[] | null {
  const open = cells.filter(({ cellIndex }) => board[cellIndex] === null);
  const rest =
    total -
    cells.reduce(
      (sum, { cellIndex, weight }) => sum + weight * (board[cellIndex] ?? 0),
      0,
    );
  const [only] = open;
  if (open.length === 1 && only) {
    const value = rest / only.weight;
    const isRepeated =
      only.cellIndex < baseSize && board.slice(0, baseSize).includes(value);
    return candidates[only.cellIndex]!.includes(value) && !isRepeated
      ? board.with(only.cellIndex, value)
      : null;
  }
  function sumCandidates(pick: (values: readonly number[]) => number): number {
    return open.reduce(
      (sum, { cellIndex, weight }) =>
        sum + weight * pick(candidates[cellIndex]!),
      0,
    );
  }
  return sumCandidates((values) => values[0]!) <= rest &&
    rest <= sumCandidates((values) => values.at(-1)!)
    ? [...board]
    : null;
}

/** 書き出してある組の行ごとに、1つの数から残りの1マスを引き算で出し、合わない行を消す。 */
function crossWithEquation(
  state: NotedState,
  rows: ListedRows,
  equation: OpenEquation,
): ListedRows | null {
  const boards = rows.arrangements.flatMap((arrangement) => {
    const filled = fillArrangement(state, rows.cellIndices, arrangement);
    const board = filled && extendBoard(state, filled, equation);
    return board === null ? [] : [board];
  });
  const cellIndices = state.cells.flatMap((value, cellIndex) =>
    value === null && boards.every((board) => board[cellIndex] !== null)
      ? [cellIndex]
      : [],
  );
  const arrangements = boards
    .map((board) => cellIndices.map((cellIndex) => board[cellIndex]!))
    .filter((values) => fillArrangement(state, cellIndices, values) !== null);
  return arrangements.length === rows.arrangements.length &&
    cellIndices.length === rows.cellIndices.length
    ? null
    : {
        key: JSON.stringify([rows.key, equation]),
        cellIndices,
        arrangements,
      };
}

function advanceByCrossing(
  state: NotedState,
  { widestScope }: FewestReadingOptions,
): NotedState[] {
  const equations = Array.from(
    { length: state.geometry.baseSize - 1 },
    (_, row) =>
      listOpenEquations(state, row, {
        openCellLimit: Number.POSITIVE_INFINITY,
        openDepth: getNumberPyramidOpenDepth(widestScope),
      }),
  ).flat();
  return state.notes.flatMap((rows, index) =>
    equations.flatMap((equation) => {
      const crossed = crossWithEquation(state, rows, equation);
      return crossed === null
        ? []
        : [{ ...state, notes: state.notes.with(index, crossed) }];
    }),
  );
}

/** 1回の読みで進める先の全部。同じ先は1つにまとめる。 */
function advanceOnce(
  state: NotedState,
  options: FewestReadingOptions,
): NotedState[] {
  const advanced = [
    ...advanceByReading(state, options),
    ...advanceByListing(state, options),
    ...(options.worksOnRows ? advanceByCrossing(state, options) : []),
  ];
  return [
    ...new Map(advanced.map((next) => [describe(next), next])).values(),
  ].map((next) => settle(next, options));
}

/**
 * いちばん広い範囲まで使い、書き出した組の行を残す人が、`readingCount` 回より少ない読みで解けるか。
 * 同じ行をほかの数に当てて消すことと、何段上の数でも空きが1マスだけ残る計算は、読みに数えない。
 */
export function solvesNumberPyramidWithFewerReadings(
  clues: NumberPyramidBoard,
  readingCount: number,
  options: FewestReadingOptions,
): boolean {
  const start = settle({ ...createReadingState(clues), notes: [] }, options);
  if (isSolved(start)) {
    return readingCount > 0;
  }
  let states = [start];
  for (let count = 1; count < readingCount; count += 1) {
    const advanced = new Map<string, NotedState>();
    for (const state of states) {
      for (const next of advanceOnce(state, options)) {
        if (isSolved(next)) {
          return true;
        }
        advanced.set(describe(next), next);
      }
    }
    states = [...advanced.values()];
  }
  return false;
}
