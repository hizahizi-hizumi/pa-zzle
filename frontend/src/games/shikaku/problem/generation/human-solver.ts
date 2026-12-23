import {
  applyShikakuBasicReading,
  type ShikakuBasicReadings,
} from "@/games/shikaku/problem/generation/basic-reading";
import {
  addMaskToMask,
  countMaskCells,
  doMasksOverlap,
  MASK_WORDS,
} from "@/games/shikaku/problem/generation/cell-mask";
import {
  isEveryCellReachable,
  isEveryCellReachableAfterPlacing,
  placeShikakuRectangle,
  type ShikakuReadingBoard,
  type ShikakuReadingState,
} from "@/games/shikaku/problem/generation/reading-board";

/**
 * 人が使う読み。下の読みを使い切ってから次を当て、1つの読みは盤面全体へ同時に当てる。
 * - `single-placement`: 置き方が1つの数字を置く。
 * - `must-cover`: どう置いても入るマスは、その数字のもの。
 * - `sole-reach`: 1つの数字からしか届かないマスは、その数字のもの。
 * - `one-ahead`: ここに置くと、どの数字からも届かないマスが残る。
 * - `two-ahead`・`three-ahead`: 仮に置いて基本の読みを1回・2回進めると行き詰まる。
 */
export const shikakuReadings = [
  "single-placement",
  "must-cover",
  "sole-reach",
  "one-ahead",
  "two-ahead",
  "three-ahead",
] as const;

export type ShikakuReading = (typeof shikakuReadings)[number];

export type ShikakuLookahead = Extract<ShikakuReading, `${string}-ahead`>;

const followingRoundCounts = {
  "one-ahead": 0,
  "two-ahead": 1,
  "three-ahead": 2,
} as const satisfies Record<ShikakuLookahead, number>;

const lookaheads = Object.keys(followingRoundCounts) as ShikakuLookahead[];

const allBasicReadings: ShikakuBasicReadings = {
  mustCover: true,
  soleReach: true,
};

const basicReadings = {
  "single-placement": { mustCover: false, soleReach: false },
  "must-cover": { mustCover: true, soleReach: false },
  "sole-reach": { mustCover: false, soleReach: true },
} as const satisfies Record<
  Exclude<ShikakuReading, ShikakuLookahead>,
  ShikakuBasicReadings
>;

export function isShikakuLookahead(
  reading: ShikakuReading,
): reading is ShikakuLookahead {
  return reading in followingRoundCounts;
}

function countPlacements(state: ShikakuReadingState): number {
  return state.reduce((sum, placementIds) => sum + placementIds.length, 0);
}

function isDecided(placementIds: readonly number[]): boolean {
  return placementIds.length === 1;
}

/** 数字を仮に置き、基本の読みを `followingRoundCount` 回まで進めると行き詰まるか。 */
function isRefuted(
  board: ShikakuReadingBoard,
  state: ShikakuReadingState,
  clueIndex: number,
  placementId: number,
  followingRoundCount: number,
): boolean {
  if (!isEveryCellReachableAfterPlacing(board, state, clueIndex, placementId)) {
    return true;
  }
  if (followingRoundCount === 0) {
    return false;
  }
  let current = placeShikakuRectangle(board, state, clueIndex, placementId);
  for (let round = 0; round < followingRoundCount; round += 1) {
    const next = applyShikakuBasicReading(board, current, allBasicReadings);
    if (!next) {
      return true;
    }
    if (next === current) {
      return false;
    }
    if (!isEveryCellReachable(board, next)) {
      return true;
    }
    current = next;
  }
  return false;
}

/** 先読みを盤面全体へ同時に1回当てる。消えた置き方が無ければ、渡した `state` をそのまま返す。 */
function applyLookahead(
  board: ShikakuReadingBoard,
  state: ShikakuReadingState,
  lookahead: ShikakuLookahead,
): ShikakuReadingState {
  const followingRoundCount = followingRoundCounts[lookahead];
  let hasChanged = false;
  const next = state.map((placementIds, clueIndex) => {
    if (isDecided(placementIds)) {
      return placementIds;
    }
    const kept = placementIds.filter(
      (placementId) =>
        !isRefuted(board, state, clueIndex, placementId, followingRoundCount),
    );
    if (kept.length === placementIds.length) {
      return placementIds;
    }
    hasChanged = true;
    return kept;
  });
  return hasChanged ? next : state;
}

/** 効くいちばん浅い先読みを1回当てる。どれも効かなければ、渡した `state` をそのまま返す。 */
function applyShallowestLookahead(
  board: ShikakuReadingBoard,
  state: ShikakuReadingState,
): ShikakuReadingState {
  for (const lookahead of lookaheads) {
    const next = applyLookahead(board, state, lookahead);
    if (next !== state) {
      return next;
    }
  }
  return state;
}

function applyReading(
  board: ShikakuReadingBoard,
  state: ShikakuReadingState,
  reading: ShikakuReading,
): ShikakuReadingState | null {
  return isShikakuLookahead(reading)
    ? applyLookahead(board, state, reading)
    : applyShikakuBasicReading(board, state, basicReadings[reading]);
}

/**
 * 効いた読み1回の記録。量は当てる直前のもの。
 * - `openClueCount`: 置き方が1つに決まっていない数字の数。
 * - `openCellCount`: 置き方の決まった四角に覆われていないマスの数。
 */
export type ShikakuReadingStep = {
  reading: ShikakuReading;
  removedPlacementCount: number;
  placementCount: number;
  openClueCount: number;
  openCellCount: number;
};

/**
 * - `solved`: すべての数字の置き方が1つに決まり、余りなく切り分けられた。
 * - `stuck`: 与えた読みを使い切っても、置き方の決まらない数字が残る。
 * - `contradiction`: 行き詰まった（答えが無い）。
 */
export type ShikakuHumanSolve = {
  status: "solved" | "stuck" | "contradiction";
  state: ShikakuReadingState;
  steps: readonly ShikakuReadingStep[];
};

function describeStep(
  { placementMasks, cellCount }: ShikakuReadingBoard,
  state: ShikakuReadingState,
  reading: ShikakuReading,
  removedPlacementCount: number,
): ShikakuReadingStep {
  const placed = new Int32Array(MASK_WORDS);
  const decided = state.filter(isDecided);
  for (const [placementId = 0] of decided) {
    addMaskToMask(placed, 0, placementMasks, placementId * MASK_WORDS);
  }
  return {
    reading,
    removedPlacementCount,
    placementCount: countPlacements(state),
    openClueCount: state.length - decided.length,
    openCellCount: cellCount - countMaskCells(placed, 0),
  };
}

function isEveryCellCoveredOnce(
  { placementMasks, cellCount }: ShikakuReadingBoard,
  state: ShikakuReadingState,
): boolean {
  const covered = new Int32Array(MASK_WORDS);
  for (const [placementId = 0] of state) {
    const offset = placementId * MASK_WORDS;
    if (doMasksOverlap(covered, 0, placementMasks, offset)) {
      return false;
    }
    addMaskToMask(covered, 0, placementMasks, offset);
  }
  return countMaskCells(covered, 0) === cellCount;
}

export function traceShikakuHumanSolve(
  board: ShikakuReadingBoard,
  readings: readonly ShikakuReading[] = shikakuReadings,
): ShikakuHumanSolve {
  const steps: ShikakuReadingStep[] = [];
  let state = board.initialState;
  while (!state.every(isDecided)) {
    let next: ShikakuReadingState = state;
    for (const reading of readings) {
      const applied = applyReading(board, state, reading);
      if (!applied || applied.some(({ length }) => length === 0)) {
        return { status: "contradiction", state, steps };
      }
      if (applied !== state) {
        steps.push(
          describeStep(
            board,
            state,
            reading,
            countPlacements(state) - countPlacements(applied),
          ),
        );
        next = applied;
        break;
      }
    }
    if (next === state) {
      return { status: "stuck", state, steps };
    }
    state = next;
  }
  return {
    status: isEveryCellCoveredOnce(board, state) ? "solved" : "contradiction",
    state,
    steps,
  };
}

/** `readingSets` のどの組でも解けるとき、その名前の読みが要ると言う。 */
const requiredReadingRules = [
  { id: "single-placement", readingSets: [["single-placement"]] },
  {
    id: "must-cover-or-sole-reach",
    readingSets: [
      ["single-placement", "must-cover"],
      ["single-placement", "sole-reach"],
    ],
  },
  { id: "must-cover", readingSets: [["single-placement", "must-cover"]] },
  { id: "sole-reach", readingSets: [["single-placement", "sole-reach"]] },
  {
    id: "must-cover-and-sole-reach",
    readingSets: [["single-placement", "must-cover", "sole-reach"]],
  },
  { id: "one-ahead", readingSets: [shikakuReadings.slice(0, 4)] },
  { id: "two-ahead", readingSets: [shikakuReadings.slice(0, 5)] },
  { id: "three-ahead", readingSets: [shikakuReadings] },
] as const satisfies readonly {
  id: string;
  readingSets: readonly (readonly ShikakuReading[])[];
}[];

/**
 * 解くのに要る読み。
 * - `must-cover-or-sole-reach`: 2つの読みのどちらか1つだけで解ける。
 * - `must-cover`・`sole-reach`: その読みでないと解けない。
 */
export type ShikakuRequiredReading =
  (typeof requiredReadingRules)[number]["id"];

/**
 * 「どの読みまで許せば解けるか」で決める。読みは置き方を減らすだけなので、当てる順に依らない。
 * 3手先まで使っても解けなければ `null`。
 */
export function findShikakuRequiredReading(
  board: ShikakuReadingBoard,
): ShikakuRequiredReading | null {
  return (
    requiredReadingRules.find(({ readingSets }) =>
      readingSets.every(
        (readings) =>
          traceShikakuHumanSolve(board, readings).status === "solved",
      ),
    )?.id ?? null
  );
}

/** 最初に基本の読みを1回当てて、置き方が1つに決まる数字の数。 */
export function countShikakuEntryClues(board: ShikakuReadingBoard): number {
  const state = applyShikakuBasicReading(
    board,
    board.initialState,
    allBasicReadings,
  );
  return state?.filter(isDecided).length ?? 0;
}

/** 次の四角が決まるまでに重ねた読みの回数と、そこに先読みが要ったか。 */
export type ShikakuHeldReading = {
  readingCount: number;
  usesLookahead: boolean;
};

/**
 * 盤面に残るのは置いた四角だけで、絞り込みは四角を置くたびに忘れるとしたとき、次の四角が決まるまでに重ねる読み。
 * 基本の読みは盤面全体へ同時に当てて1回、進まなければ効くいちばん浅い先読みを足して1回と数える。
 * 3手先まで使っても進まないか、置き方の無い数字があれば `null`。
 */
export function traceShikakuHeldReadings(
  board: ShikakuReadingBoard,
): readonly ShikakuHeldReading[] | null {
  const { initialState, placementMasks } = board;
  const placedIds = new Map<number, number>();
  const heldReadings: ShikakuHeldReading[] = [];
  while (placedIds.size < initialState.length) {
    const placedMask = new Int32Array(MASK_WORDS);
    for (const placementId of placedIds.values()) {
      addMaskToMask(placedMask, 0, placementMasks, placementId * MASK_WORDS);
    }
    let state: ShikakuReadingState = initialState.map(
      (placementIds, clueIndex) => {
        const placedId = placedIds.get(clueIndex);
        return placedId === undefined
          ? placementIds.filter(
              (id) =>
                !doMasksOverlap(placementMasks, id * MASK_WORDS, placedMask, 0),
            )
          : [placedId];
      },
    );
    let readingCount = 0;
    let usesLookahead = false;
    if (state.some(({ length }) => length === 0)) {
      return null;
    }
    while (
      !state.some(
        (placementIds, clueIndex) =>
          isDecided(placementIds) && !placedIds.has(clueIndex),
      )
    ) {
      const read = applyShikakuBasicReading(board, state, allBasicReadings);
      if (!read) {
        return null;
      }
      readingCount += 1;
      if (read !== state) {
        state = read;
        continue;
      }
      usesLookahead = true;
      const advanced = applyShallowestLookahead(board, state);
      if (advanced === state) {
        return null;
      }
      state = advanced;
    }
    state.forEach(([placementId = 0, ...rest], clueIndex) => {
      if (rest.length === 0) {
        placedIds.set(clueIndex, placementId);
      }
    });
    heldReadings.push({ readingCount, usesLookahead });
  }
  return heldReadings;
}
