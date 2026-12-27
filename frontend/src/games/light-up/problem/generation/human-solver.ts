import {
  advanceLightUpBasicRound,
  countLightUpUndecided,
  createInitialLightUpReading,
  fixLightUpBasicReading,
  isLightUpReadingContradiction,
  isLightUpUndecided,
  type LightUpBasicRoundCount,
  type LightUpReadingState,
  normalizeLightUpReading,
  readLightUpBasicRound,
} from "@/games/light-up/problem/generation/basic-reading";
import type { LightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";

/**
 * 先読みの種類。
 * - `clue`: 数字の先読み。ここにカメラを置くと、ある数字に接するカメラが多すぎるか、映って置けなくなるマスのせいで足りなくなる。
 * - `light`: 視界の先読み。ここにカメラを置くと、映せなくなるマス（候補がすべて映って置けなくなる）ができる。
 *   数字の先読みが無い手詰まりでだけ当てる。
 * - `chain`: 仮に置く（置かない）と決め、基本の読みを `depth` 回（盤面全体に同時に）当てると矛盾する。
 *   深さ1が2手先、深さ2が3手先。手詰まりでは最も浅い深さだけを当てる（`LightUpChainApplication`）。
 */
export type LightUpLookaheadKind = "clue" | "light" | "chain";

/**
 * 基本の読みで止まった所（手詰まり）で、1つ上の読みを当てた記録。
 * - `depth`: 1手先の先読み（数字・視界）は 0。
 * - `cellCount`: その手詰まりで、先読みで決まったマスの数。
 * - `candidateCount`: 手詰まりの時点で未定のマスの数。
 */
export type LightUpLookaheadStall = {
  kind: LightUpLookaheadKind;
  depth: number;
  cellCount: number;
  candidateCount: number;
};

/**
 * 読むモデルの解き始めと基本の読みの量。
 * - `entryRatio`: 最初の基本の読み1回で決まるマスの割合（白いマスに対する）。
 * - `firstStallDecidedRatio`: 最初の手詰まりまでに（または解き終わるまでに）決まるマスの割合。
 * - `basicRoundCount`: 基本の読みを当てた回数の合計。
 * - `clueBulbCount` / `lightBulbCount`: 基本の読みの数字・視界で決まったカメラの数。
 */
export type LightUpBasicReadingSummary = {
  entryRatio: number;
  firstStallDecidedRatio: number;
  basicRoundCount: number;
  clueBulbCount: number;
  lightBulbCount: number;
};

/** `basicRounds` は、基本の読みを当てた回ごとに新たに決まったマスの数を、当てた順に並べたもの。 */
export type LightUpHumanSolveTrace =
  | { status: "contradiction" }
  | ({
      status: "needs-trial";
      stalls: LightUpLookaheadStall[];
      basicRounds: LightUpBasicRoundCount[];
    } & LightUpBasicReadingSummary)
  | ({
      status: "solved";
      solution: Uint8Array;
      stalls: LightUpLookaheadStall[];
      basicRounds: LightUpBasicRoundCount[];
    } & LightUpBasicReadingSummary);

/**
 * 連鎖の先読みの手詰まりで当てる反証。
 * - `shallowest`: 最も浅い深さで見つかった反証だけを当てる（分類に使う数え方）。
 * - `all-depths`: 調べた深さまでで見つかった反証を全部当てる（数え方の変種。検査 A3 で比べる）。
 * どちらも、手詰まりの記録の深さは最も浅い深さにする。
 */
export type LightUpChainApplication = "shallowest" | "all-depths";

/** 調べる連鎖の先読みの深さの上限。深さ3（4手先）まで調べ、それでも止まる盤面を評価できない盤面とする。 */
export const LIGHT_UP_MAXIMUM_CHAIN_DEPTH = 3;

type LookaheadZero = { clue: boolean; light: boolean };

function readLookaheadZero(
  board: LightUpReadingBoard,
  state: LightUpReadingState,
  cellIndex: number,
): LookaheadZero {
  const sight = board.sights[cellIndex] ?? [];
  function isUndecidedAfter(cell: number): boolean {
    return isLightUpUndecided(state, cell) && !sight.includes(cell);
  }
  function isBulbAfter(cell: number): boolean {
    return state.bulbs[cell] === 1 || cell === cellIndex;
  }

  const clue = board.clues.some(({ neighbors, count }) => {
    const bulbCount = neighbors.filter(isBulbAfter).length;
    const undecidedCount = neighbors.filter(isUndecidedAfter).length;
    return bulbCount > count || bulbCount + undecidedCount < count;
  });
  let light = false;
  for (let cell = 0; cell < board.cellCount && !light; cell += 1) {
    if (state.lit[cell] === 1 || sight.includes(cell)) {
      continue;
    }
    light = !(board.sights[cell] ?? []).some(isUndecidedAfter);
  }
  return { clue, light };
}

/**
 * 連鎖の先読み: `cellIndex` に置く（`placesBulb`）か置かないと仮に決め、基本の読みを1回ずつ当てて、何回目で矛盾するか。
 * 仮に決めて映るマスを求めただけの矛盾は深さ0。`maximumDepth` 回まで当てても矛盾しなければ `null`。
 */
export function readLightUpChainDepth(
  board: LightUpReadingBoard,
  state: LightUpReadingState,
  cellIndex: number,
  placesBulb: boolean,
  maximumDepth: number,
): number | null {
  const bulbs = state.bulbs.slice();
  const blocked = state.blocked.slice();
  (placesBulb ? bulbs : blocked)[cellIndex] = 1;
  let current = normalizeLightUpReading(board, bulbs, blocked);
  if (!current) {
    return 0;
  }
  for (let depth = 0; depth <= maximumDepth; depth += 1) {
    if (isLightUpReadingContradiction(board, current)) {
      return depth;
    }
    if (depth === maximumDepth) {
      break;
    }
    const advance = advanceLightUpBasicRound(
      current,
      readLightUpBasicRound(board, current),
    );
    if (advance.decidedCount === 0) {
      return null;
    }
    const next = normalizeLightUpReading(board, advance.bulbs, advance.blocked);
    if (!next) {
      return depth + 1;
    }
    current = next;
  }
  return null;
}

function summarizeBasicReading(
  board: LightUpReadingBoard,
  basicRounds: readonly LightUpBasicRoundCount[],
  firstRound: LightUpBasicRoundCount | null,
  firstDecidedCount: number,
): LightUpBasicReadingSummary {
  const entryCount = firstRound
    ? firstRound.clueBulbCount +
      firstRound.clueBlockedCount +
      firstRound.lightBulbCount
    : 0;
  return {
    entryRatio: entryCount / board.cellCount,
    firstStallDecidedRatio: firstDecidedCount / board.cellCount,
    basicRoundCount: basicRounds.length,
    clueBulbCount: basicRounds.reduce(
      (sum, round) => sum + round.clueBulbCount,
      0,
    ),
    lightBulbCount: basicRounds.reduce(
      (sum, round) => sum + round.lightBulbCount,
      0,
    ),
  };
}

type ChainRefutation = {
  depth: number;
  cellIndex: number;
  placesBulb: boolean;
};

function findChainRefutations(
  board: LightUpReadingBoard,
  state: LightUpReadingState,
  maximumDepth: number,
): ChainRefutation[] {
  const refutations: ChainRefutation[] = [];
  for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
    if (!isLightUpUndecided(state, cellIndex)) {
      continue;
    }
    for (const placesBulb of [true, false]) {
      const depth = readLightUpChainDepth(
        board,
        state,
        cellIndex,
        placesBulb,
        maximumDepth,
      );
      if (depth !== null && depth >= 1) {
        refutations.push({ depth, cellIndex, placesBulb });
      }
    }
  }
  return refutations;
}

/**
 * 人間向けの読むモデル。低い段（基本 → 数字の先読み → 視界の先読み → 連鎖の先読み）から使い切り、
 * 止まった所（手詰まり）で次の段を使う。段の中では、言えることを盤面全体へ同時に当てるので、当てる順に依らない。
 */
export function traceLightUpHumanSolve(
  board: LightUpReadingBoard,
  maximumChainDepth: number = LIGHT_UP_MAXIMUM_CHAIN_DEPTH,
  chainApplication: LightUpChainApplication = "shallowest",
): LightUpHumanSolveTrace {
  let state = createInitialLightUpReading(board);
  if (!state) {
    return { status: "contradiction" };
  }
  const stalls: LightUpLookaheadStall[] = [];
  const basicRounds: LightUpBasicRoundCount[] = [];
  let firstRound: LightUpBasicRoundCount | null | undefined;
  let firstDecidedCount = 0;
  while (true) {
    const fixpoint = fixLightUpBasicReading(board, state);
    if (!fixpoint) {
      return { status: "contradiction" };
    }
    const current = fixpoint.state;
    state = current;
    if (firstRound === undefined) {
      firstRound = fixpoint.rounds[0] ?? null;
      firstDecidedCount = board.cellCount - countLightUpUndecided(current);
    }
    basicRounds.push(...fixpoint.rounds);
    const candidateCount = countLightUpUndecided(current);
    if (candidateCount === 0) {
      break;
    }

    const lookaheads = Array.from(
      { length: board.cellCount },
      (_, cellIndex) =>
        isLightUpUndecided(current, cellIndex)
          ? readLookaheadZero(board, current, cellIndex)
          : { clue: false, light: false },
    );
    const clueCells = lookaheads.flatMap(({ clue }, cellIndex) =>
      clue ? [cellIndex] : [],
    );
    const anyCells = lookaheads.flatMap(({ clue, light }, cellIndex) =>
      clue || light ? [cellIndex] : [],
    );
    if (anyCells.length > 0) {
      const usesClue = clueCells.length > 0;
      const refuted = usesClue ? clueCells : anyCells;
      stalls.push({
        kind: usesClue ? "clue" : "light",
        depth: 0,
        cellCount: refuted.length,
        candidateCount,
      });
      const blocked = state.blocked.slice();
      for (const cellIndex of refuted) {
        blocked[cellIndex] = 1;
      }
      state = normalizeLightUpReading(board, state.bulbs, blocked);
      if (!state) {
        return { status: "contradiction" };
      }
      continue;
    }

    const refutations = findChainRefutations(board, state, maximumChainDepth);
    if (refutations.length === 0) {
      return {
        status: "needs-trial",
        stalls,
        basicRounds,
        ...summarizeBasicReading(
          board,
          basicRounds,
          firstRound,
          firstDecidedCount,
        ),
      };
    }
    const depth = Math.min(
      ...refutations.map((refutation) => refutation.depth),
    );
    const chosen =
      chainApplication === "all-depths"
        ? refutations
        : refutations.filter((refutation) => refutation.depth === depth);
    stalls.push({
      kind: "chain",
      depth,
      cellCount: new Set(chosen.map(({ cellIndex }) => cellIndex)).size,
      candidateCount,
    });
    const bulbs = state.bulbs.slice();
    const blocked = state.blocked.slice();
    for (const { cellIndex, placesBulb } of chosen) {
      // 置くと仮定して矛盾したら置かない、置かないと仮定して矛盾したら置く。
      (placesBulb ? blocked : bulbs)[cellIndex] = 1;
    }
    state = normalizeLightUpReading(board, bulbs, blocked);
    if (!state) {
      return { status: "contradiction" };
    }
  }
  if (isLightUpReadingContradiction(board, state)) {
    return { status: "contradiction" };
  }
  return {
    status: "solved",
    solution: state.bulbs,
    stalls,
    basicRounds,
    ...summarizeBasicReading(board, basicRounds, firstRound, firstDecidedCount),
  };
}

/** 未定のマスがこの数以下で起きた先読みは、残りを全部見渡せるので、レベルを分ける読みに数えない。 */
export const LIGHT_UP_ENDGAME_CANDIDATE_COUNT = 6;

/**
 * 手詰まりの記録から数える量。`Endgame` の付かない量は、終盤（未定のマスが {@link LIGHT_UP_ENDGAME_CANDIDATE_COUNT} 以下）の
 * 手詰まりを除いて数える。
 * - `deepestChainDepth`: 終盤も含めた先読みの深さの最大。先読みが無ければ -1。
 * - `sharpStallCount`: 先読みで決まるマスが1〜2の手詰まり（一か所の気づき）の数。終盤も含める。
 * - `narrowestStallRatio`: 手詰まりで先読みで決まったマスの数 ÷ 未定のマスの数の最小（効く1か所の見つけにくさ）。
 *   終盤も含め、先読みが無ければ 1。
 */
export type LightUpLookaheadSummary = {
  lookaheadStallCount: number;
  clueLookaheadStallCount: number;
  lightLookaheadStallCount: number;
  chainStallCount: number;
  deepChainStallCount: number;
  trialStallCount: number;
  endgameStallCount: number;
  deepestChainDepth: number;
  sharpStallCount: number;
  narrowestStallRatio: number;
};

export function summarizeLightUpLookaheads(
  stalls: readonly LightUpLookaheadStall[],
): LightUpLookaheadSummary {
  const counted = stalls.filter(
    ({ candidateCount }) => candidateCount > LIGHT_UP_ENDGAME_CANDIDATE_COUNT,
  );
  function countWhere(test: (stall: LightUpLookaheadStall) => boolean): number {
    return counted.filter(test).length;
  }
  return {
    lookaheadStallCount: counted.length,
    clueLookaheadStallCount: countWhere(({ kind }) => kind === "clue"),
    lightLookaheadStallCount: countWhere(({ kind }) => kind === "light"),
    chainStallCount: countWhere(({ depth }) => depth >= 1),
    deepChainStallCount: countWhere(({ depth }) => depth >= 2),
    trialStallCount: countWhere(({ depth }) => depth >= 3),
    endgameStallCount: stalls.length - counted.length,
    deepestChainDepth: Math.max(-1, ...stalls.map(({ depth }) => depth)),
    sharpStallCount: stalls.filter(({ cellCount }) => cellCount <= 2).length,
    narrowestStallRatio: Math.min(
      1,
      ...stalls.map(
        ({ cellCount, candidateCount }) => cellCount / candidateCount,
      ),
    ),
  };
}
