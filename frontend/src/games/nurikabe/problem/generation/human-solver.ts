import {
  checkVisibleContradiction,
  createInitialReadingState,
  createReadingPuzzle,
  type DecidedMark,
  type Deductions,
  deduceBasic,
  deduceConnectionPoints,
  deduceReach,
  deduceShapes,
  ISLAND,
  type IslandComponents,
  isNurikabeContradiction,
  listIslandComponents,
  type ReadingPuzzle,
  type ReadingState,
  SEA,
  type ShapeCounters,
  UNKNOWN,
} from "@/games/nurikabe/problem/generation/deductions";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";

/**
 * 読むモデルの段。低い段ほど狭い範囲を見て決まる読み。
 * 1 基本 / 2 届く範囲 / 3 つながりの急所 / 4 島の形を数える / 5 短い仮置き / 6 長い仮置き。
 */
export type NurikabeReadingTier = 1 | 2 | 3 | 4 | 5 | 6;

export const nurikabeReadingTiers = [
  1, 2, 3, 4, 5, 6,
] as const satisfies readonly NurikabeReadingTier[];

/** 短い仮置き: 仮に塗ってから段1〜2を当てて、この段の数までに矛盾が見える。 */
export const NURIKABE_SHORT_TRIAL_ROUNDS = 1;
/**
 * 長い仮置き: 仮に塗ってから段1〜2を当てて、この段の数までに矛盾が見える。これより長い読みは推理に含めず、
 * それを要する問題は出さない。
 */
export const NURIKABE_LONG_TRIAL_ROUNDS = 4;
/** 仮置きの後に段1〜2を当て続ける段の数の上限。計算の打ち切りで、人の能力の上限ではない。 */
export const NURIKABE_TRIAL_ROUND_LIMIT = 40;

const trialTiers = [1, 2] as const satisfies readonly NurikabeReadingTier[];

/** 1段（今の盤面で決まるマスを同時に置く1回）。 */
export type NurikabeReadingRound = {
  tier: NurikabeReadingTier;
  decidedCellCount: number;
};

/**
 * 読むモデルで解いた特徴。
 * - `maximumTier`: 解き切るのに要った最も高い段。1段も要らなければ 0。
 * - `longTrialChainMaximum`: 段6 で決めたマスの、仮に塗ってから矛盾が見えるまでの段の数の最大。
 * - `entryCellCount`: 最初の段で決まったマスの数。`initialUnknownCount` は最初の空白の数。
 * - `thinRoundCount`: 2マス以下しか決まらない段の数。
 * - `shapeAbortCount`・`shapeNodeCount`: 形の数え上げの打ち切りに関わる量。
 */
export type NurikabeReadingFeatures = {
  maximumTier: NurikabeReadingTier | 0;
  roundCount: number;
  roundCountByTier: Readonly<Record<NurikabeReadingTier, number>>;
  cellCountByTier: Readonly<Record<NurikabeReadingTier, number>>;
  hardRoundCount: number;
  thinRoundCount: number;
  entryCellCount: number;
  initialUnknownCount: number;
  longTrialChainMaximum: number;
  shapeAbortCount: number;
  shapeNodeCount: number;
};

/**
 * - `solved`: 段1〜6で全マスが決まった。`cells` はその答え。
 * - `stuck`: 決まらないマスが残った。`cells` の `null` は決まらなかったマス。
 * - `contradiction`: 始めの盤面か途中で決まりに反した（数字の組が成り立たない）。
 */
export type NurikabeHumanSolve = {
  status: "solved" | "stuck" | "contradiction";
  cells: readonly ("sea" | "island" | null)[];
  rounds: readonly NurikabeReadingRound[];
  features: NurikabeReadingFeatures;
};

type TrialCache = {
  state: ReadingState;
  candidates: number[];
  chains: Map<number, number | null>;
};

type Reader = {
  puzzle: ReadingPuzzle;
  counters: ShapeCounters;
  trialCache: TrialCache | null;
  lastTrialChains: number[];
};

function trialKey(cell: number, mark: DecidedMark): number {
  return cell * 2 + (mark === SEA ? 0 : 1);
}

function opposite(mark: DecidedMark): DecidedMark {
  return mark === SEA ? ISLAND : SEA;
}

function filterUnknown(
  state: ReadingState,
  deductions: Deductions,
): Deductions {
  for (const cell of deductions.keys()) {
    if (state[cell] !== UNKNOWN) {
      deductions.delete(cell);
    }
  }
  return deductions;
}

function deduceTier(
  reader: Reader,
  state: ReadingState,
  tier: NurikabeReadingTier,
  components: IslandComponents,
): Deductions {
  switch (tier) {
    case 1:
      return deduceBasic(reader.puzzle, state, components);
    case 2:
      return deduceReach(reader.puzzle, state, components);
    case 3:
      return deduceConnectionPoints(reader.puzzle, state, components);
    case 4:
      return deduceShapes(reader.puzzle, state, components, reader.counters);
    case 5:
      return deduceByTrial(reader, state, NURIKABE_SHORT_TRIAL_ROUNDS);
    case 6: {
      // 長い仮置きで決まるマスが無いときだけ、もっと長い読みで決める。その段の長さで、問題を提供範囲外にする。
      const deductions = deduceByTrial(
        reader,
        state,
        NURIKABE_LONG_TRIAL_ROUNDS,
      );
      return deductions.size > 0
        ? deductions
        : deduceByTrial(reader, state, NURIKABE_TRIAL_ROUND_LIMIT);
    }
  }
}

/** 仮に `cell` を `mark` にして段1〜2を1段ずつ当て、矛盾が見えるまでの段の数を返す。見えなければ `null`。 */
function measureTrialChain(
  reader: Reader,
  state: ReadingState,
  cell: number,
  mark: DecidedMark,
): number | null {
  const trialState = state.slice();
  trialState[cell] = mark;
  let steps = 0;
  for (;;) {
    let found: Deductions | null = null;
    try {
      const components = listIslandComponents(reader.puzzle, trialState);
      checkVisibleContradiction(reader.puzzle, trialState, components);
      for (const tier of trialTiers) {
        const deductions = filterUnknown(
          trialState,
          deduceTier(reader, trialState, tier, components),
        );
        if (deductions.size > 0) {
          found = deductions;
          break;
        }
      }
    } catch (error) {
      if (!isNurikabeContradiction(error)) throw error;
      return steps;
    }
    if (found === null || steps >= NURIKABE_TRIAL_ROUND_LIMIT) {
      return null;
    }
    for (const [decidedCell, decidedMark] of found) {
      trialState[decidedCell] = decidedMark;
    }
    steps += 1;
  }
}

function sameState(left: ReadingState, right: ReadingState): boolean {
  if (left.length !== right.length) return false;
  for (let cell = 0; cell < left.length; cell += 1) {
    if (left[cell] !== right[cell]) return false;
  }
  return true;
}

/**
 * 段5・段6 仮置き: 決まっているマスに隣り合う空白を仮に海（次に島）にして、`maximumRounds` 段までに矛盾が見えたら、
 * 反対に決める。矛盾までの段の数は盤面ごとに一度だけ求め、段5 と段6 で使い回す。
 */
function deduceByTrial(
  reader: Reader,
  state: ReadingState,
  maximumRounds: number,
): Deductions {
  const { grid } = reader.puzzle;
  if (
    reader.trialCache === null ||
    !sameState(reader.trialCache.state, state)
  ) {
    const candidates: number[] = [];
    for (let cell = 0; cell < grid.cellCount; cell += 1) {
      if (
        state[cell] === UNKNOWN &&
        grid.neighbors[cell]!.some((neighbor) => state[neighbor] !== UNKNOWN)
      ) {
        candidates.push(cell);
      }
    }
    const chains = new Map<number, number | null>();
    for (const cell of candidates) {
      for (const mark of [SEA, ISLAND] as const) {
        chains.set(
          trialKey(cell, mark),
          measureTrialChain(reader, state, cell, mark),
        );
      }
    }
    reader.trialCache = { state: state.slice(), candidates, chains };
  }
  const { candidates, chains } = reader.trialCache;
  const deductions: Deductions = new Map();
  const usedChains: number[] = [];
  for (const cell of candidates) {
    for (const mark of [SEA, ISLAND] as const) {
      const chain = chains.get(trialKey(cell, mark)) ?? null;
      if (chain !== null && chain <= maximumRounds) {
        deductions.set(cell, opposite(mark));
        usedChains.push(chain);
        break;
      }
    }
  }
  reader.lastTrialChains = usedChains;
  return deductions;
}

function createTierCounts(): Record<NurikabeReadingTier, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
}

function toCells(state: ReadingState): ("sea" | "island" | null)[] {
  return Array.from(state, (mark) =>
    mark === SEA ? "sea" : mark === ISLAND ? "island" : null,
  );
}

/**
 * 人の読み方で解く。低い段から当て、決まるマスがある最も低い段で、決まるマスを全部同時に置く（1段）。
 * どの段でも、置いたら段1からやり直す。解き順と同点の扱いに依らない。
 */
export function solveNurikabeLikeHuman(
  problem: NurikabeProblem,
): NurikabeHumanSolve {
  const puzzle = createReadingPuzzle(problem);
  const reader: Reader = {
    puzzle,
    counters: { abortCount: 0, nodeCount: 0 },
    trialCache: null,
    lastTrialChains: [],
  };
  const state = createInitialReadingState(puzzle);
  const initialUnknownCount = state.filter((mark) => mark === UNKNOWN).length;
  const rounds: NurikabeReadingRound[] = [];
  const longTrialChains: number[] = [];
  let contradiction = false;
  try {
    while (state.includes(UNKNOWN)) {
      const components = listIslandComponents(puzzle, state);
      checkVisibleContradiction(puzzle, state, components);
      let found: { tier: NurikabeReadingTier; deductions: Deductions } | null =
        null;
      for (const tier of nurikabeReadingTiers) {
        const deductions = filterUnknown(
          state,
          deduceTier(reader, state, tier, components),
        );
        if (deductions.size > 0) {
          found = { tier, deductions };
          if (tier === 6) {
            longTrialChains.push(
              reader.lastTrialChains.length > 0
                ? Math.max(...reader.lastTrialChains)
                : 0,
            );
          }
          break;
        }
      }
      if (found === null) {
        break;
      }
      for (const [cell, mark] of found.deductions) {
        state[cell] = mark;
      }
      rounds.push({
        tier: found.tier,
        decidedCellCount: found.deductions.size,
      });
    }
    // 最後の段で全マスが決まった盤面も、決まりに反していないかを確かめる。
    checkVisibleContradiction(
      puzzle,
      state,
      listIslandComponents(puzzle, state),
    );
  } catch (error) {
    if (!isNurikabeContradiction(error)) throw error;
    contradiction = true;
  }

  const roundCountByTier = createTierCounts();
  const cellCountByTier = createTierCounts();
  for (const { tier, decidedCellCount } of rounds) {
    roundCountByTier[tier] += 1;
    cellCountByTier[tier] += decidedCellCount;
  }
  const maximumTier = rounds.reduce<NurikabeReadingTier | 0>(
    (maximum, { tier }) => (tier > maximum ? tier : maximum),
    0,
  );
  return {
    status: contradiction
      ? "contradiction"
      : state.includes(UNKNOWN)
        ? "stuck"
        : "solved",
    cells: toCells(state),
    rounds,
    features: {
      maximumTier,
      roundCount: rounds.length,
      roundCountByTier,
      cellCountByTier,
      hardRoundCount: rounds.filter(({ tier }) => tier >= 3).length,
      thinRoundCount: rounds.filter(
        ({ decidedCellCount }) => decidedCellCount <= 2,
      ).length,
      entryCellCount: rounds[0]?.decidedCellCount ?? 0,
      initialUnknownCount,
      longTrialChainMaximum:
        longTrialChains.length > 0 ? Math.max(...longTrialChains) : 0,
      shapeAbortCount: reader.counters.abortCount,
      shapeNodeCount: reader.counters.nodeCount,
    },
  };
}
