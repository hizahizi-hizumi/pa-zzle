import { countCells } from "@/games/tents/problem/generation/cell-set";
import { countTentsSolutions } from "@/games/tents/problem/generation/exact-solver";
import {
  isTentsSolvableWithoutPairing,
  type TentsReading,
  type TentsStall,
  tentsReadings,
  traceTentsHumanSolve,
} from "@/games/tents/problem/generation/human-solver";
import { hasUniqueTentsPairing } from "@/games/tents/problem/generation/pairing";
import {
  createTentsReadingBoard,
  type TentsReadingBoard,
} from "@/games/tents/problem/generation/reading-board";
import type {
  TentsProblem,
  TentsSolveWorkload,
} from "@/games/tents/problem/problem";

/** 未定のマスがこれ以下の手詰まりは、残りを見渡せるので、レベルを名乗る読みに数えない。 */
const ENDGAME_CELL_COUNT = 6;

/** 読みの深さ。手詰まりが無ければ 0、`tentsReadings` の浅い順に 1 から。 */
export function getTentsReadingDepth(reading: TentsReading | null): number {
  return reading === null ? 0 : tentsReadings.indexOf(reading) + 1;
}

/** 「推理だけで解ける」の線。これより深い読みは、張って確かめないと追いにくい。 */
const deepestOfferedDepth = getTentsReadingDepth("two-step");

/** 数字と木の本数を合わせる読みの始まり。 */
const combiningDepth = getTentsReadingDepth("line-count");

/** `treesideCellCount` は、木の上下左右にある空き地の数。 */
export type TentsScaleFeatures = {
  size: number;
  treeCount: number;
  treesideCellCount: number;
};

/**
 * 手詰まりは、基本の読みで決まる所が無くなり、立ち止まって読む所。
 * - `deepestReadingDepth`: いちばん深い読み。
 * - `pairingStallCount`: どのテントがどの木のものかを読んで進む手詰まりの数。
 * - `combiningStallCount`: 数字と木の本数を合わせる読みより深い手詰まりの数。
 * - `matchedTentCount`: 1つの結論に合わせるテントの数の、手詰まりの中の最大。
 * - `entryRatio`: 木の隣のマスのうち、最初の基本の読み1回で決まる割合。
 * - `narrowestStallRatio`: 手詰まりで決まるマスの、未定のマスに対する割合の最小。
 * - `needsPairing`: 木とテントが1つずつ組になることを使わないと解けない。
 * - `hasUniquePairing`: 木とテントの組の付け方が1通り。
 * - `deepestBeforeEndgame`・`pairingBeforeEndgame`: いちばん深い読みと組の読みが、終盤より前に要る。
 */
export type TentsReadingFeatures = {
  deepestReadingDepth: number;
  stallCount: number;
  pairingStallCount: number;
  combiningStallCount: number;
  matchedTentCount: number;
  basicRoundCount: number;
  entryRatio: number;
  narrowestStallRatio: number;
  needsPairing: boolean;
  hasUniquePairing: boolean;
  deepestBeforeEndgame: boolean;
  pairingBeforeEndgame: boolean;
};

/**
 * - `invalid`: 答えが無いか、2つ以上ある。
 * - `unsupported`: 答えは1つだが、4手先まで読んでも止まる。
 * - `analyzed`: 読みで解けた。`requiresTrial` は、3手先以上が要ったこと。
 */
export type TentsDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      requiresTrial: boolean;
      scale: TentsScaleFeatures;
      reading: TentsReadingFeatures;
    };

function summarizeStalls(stalls: readonly TentsStall[]) {
  const depths = stalls.map(({ reading }) => getTentsReadingDepth(reading));
  const deepestReadingDepth = Math.max(0, ...depths);
  const earlyStalls = stalls.filter(
    ({ undecidedCellCount }) => undecidedCellCount > ENDGAME_CELL_COUNT,
  );
  return {
    deepestReadingDepth,
    stallCount: stalls.length,
    pairingStallCount: stalls.filter(({ usesPairing }) => usesPairing).length,
    combiningStallCount: depths.filter((depth) => depth >= combiningDepth)
      .length,
    matchedTentCount: Math.max(
      0,
      ...stalls.map(({ matchedTentCount }) => matchedTentCount),
    ),
    narrowestStallRatio: Math.min(
      1,
      ...stalls.map(
        ({ decidedCellCount, undecidedCellCount }) =>
          decidedCellCount / undecidedCellCount,
      ),
    ),
    deepestBeforeEndgame: earlyStalls.some(
      ({ reading }) => getTentsReadingDepth(reading) === deepestReadingDepth,
    ),
    pairingBeforeEndgame: earlyStalls.some(({ usesPairing }) => usesPairing),
  };
}

export function analyzeTentsReadingBoard(
  board: TentsReadingBoard,
): TentsDifficultyAnalysis {
  // 読みで解けた盤面は、どのマスも読みで決まるので、答えが1つしか無い。
  const trace = traceTentsHumanSolve(board);
  switch (trace.status) {
    case "contradiction":
      return { status: "invalid" };
    case "stuck":
      return {
        status:
          countTentsSolutions(board).solutionCount === 1
            ? "unsupported"
            : "invalid",
      };
    case "solved": {
      const { stalls, basicRoundCount, entryRatio, state } = trace;
      const summary = summarizeStalls(stalls);
      return {
        status: "analyzed",
        requiresTrial: summary.deepestReadingDepth > deepestOfferedDepth,
        scale: {
          size: board.size,
          treeCount: board.treeIndices.length,
          treesideCellCount: countCells(board.treesideCells),
        },
        reading: {
          ...summary,
          basicRoundCount,
          entryRatio,
          needsPairing:
            stalls.length > 0 && !isTentsSolvableWithoutPairing(board),
          hasUniquePairing: hasUniqueTentsPairing(board, state.tents),
        },
      };
    }
  }
}

export function analyzeTentsDifficulty({
  board,
}: TentsProblem): TentsDifficultyAnalysis {
  return analyzeTentsReadingBoard(createTentsReadingBoard(board));
}

export function createTentsSolveWorkload({
  scale,
  reading,
}: Extract<
  TentsDifficultyAnalysis,
  { status: "analyzed" }
>): TentsSolveWorkload {
  return {
    treeCount: scale.treeCount,
    basicRoundCount: reading.basicRoundCount,
    stallCount: reading.stallCount,
    pairingStallCount: reading.pairingStallCount,
    combiningStallCount: reading.combiningStallCount,
  };
}
