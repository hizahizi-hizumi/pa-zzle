import {
  countEntryCells,
  measureEliminationDepth,
  measureMemolessWeight,
  type ReadingStall,
  type ReadingStyle,
  readSkyscrapers,
  type SkyscrapersReading,
} from "@/games/skyscrapers/problem/generation/read-model";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";

/** 1本でこれより多い並びを思い浮かべる読みは、頭で確かめられないものとして使わない。 */
export const SKYSCRAPERS_WEIGHT_LIMIT = 24;

/**
 * 1つ仮に決めた後、基本の読みを何回当てるまでを推理とみなすか。
 * これより先を追わないと決まらない問題は、試しに建てることになるので扱わない。
 */
export const SKYSCRAPERS_CROSS_CHECK_ROUNDS = 1;

/** 重さがこの値以上の1本の読みを、難所と数える。 */
const HEAVY_WEIGHT = 7;

export type SkyscrapersReadingFeatures = {
  size: number;
  /** 止まるたびにいちばん軽い読みから当てて解くときの、いちばん重い読みの重さ。 */
  weight: number;
  /** 消した高さを覚えずに解くときの、いちばん重い読みの重さ。解けなければ `null`。 */
  memolessWeight: number | null;
  /** 次の1棟が決まるまでに、高さを消し重ねる回数の最大。突き合わせが要れば `null`。 */
  eliminationDepth: number | null;
  /** 突き合わせを使わないと、重さの上限を外しても解けない。 */
  needsCrossCheck: boolean;
  stallCount: number;
  heavyStallCount: number;
  /** 1本の読みも突き合わせも使わず、並びを数え上げない読みだけで進む手詰まりの数。 */
  patternStallCount: number;
  crossCheckCount: number;
  /** 基本の読みだけで決まるマスの割合。 */
  entryRatio: number;
  /** 最後に外の数字を使うときの、未定のマスの割合。この後は行・列の重複だけで埋まる。 */
  lastClueOpenRatio: number;
  /**
   * 1本の読みで進む手詰まりでの、読んでも高さを消せない行・列の割合の平均。
   * 解くときの重さの上限までの読みを数え、突き合わせが要らない問題では上限が無い。
   * だから、突き合わせの要否が違う問題どうしでは比べられない。
   */
  idleLineRatio: number;
};

/** `unsupported` は、試しに建てないと決まらない問題。 */
export type SkyscrapersReadingAnalysis =
  | { status: "analyzed"; features: SkyscrapersReadingFeatures }
  | { status: "unsupported"; reason: "requires-trial" };

/** レベルを決める読みで解く。重さの上限を外しても、突き合わせのほかの読みで解けないときだけ、突き合わせを使う。 */
export function solveSkyscrapersByReading(
  clues: ClueNumbers,
  style: ReadingStyle,
): { reading: SkyscrapersReading; needsCrossCheck: boolean } {
  const withoutCrossCheck = readSkyscrapers(
    clues,
    { weightLimit: Number.POSITIVE_INFINITY, crossCheckRounds: 0 },
    style,
  );
  return withoutCrossCheck.solved
    ? { reading: withoutCrossCheck, needsCrossCheck: false }
    : {
        reading: readSkyscrapers(
          clues,
          {
            weightLimit: SKYSCRAPERS_WEIGHT_LIMIT,
            crossCheckRounds: SKYSCRAPERS_CROSS_CHECK_ROUNDS,
          },
          style,
        ),
        needsCrossCheck: true,
      };
}

export function measureIdleLineRatio(stalls: readonly ReadingStall[]): number {
  const ratios = stalls
    .filter(({ kind }) => kind === "line")
    .map(
      ({ effectiveCount, openCluedLineCount }) =>
        1 - effectiveCount / Math.max(openCluedLineCount, effectiveCount),
    );
  return (
    ratios.reduce((sum, ratio) => sum + ratio, 0) / Math.max(1, ratios.length)
  );
}

export function analyzeSkyscrapersReading(
  clues: ClueNumbers,
  style: ReadingStyle,
): SkyscrapersReadingAnalysis {
  const size = clues.length / 4;
  const cellCount = size * size;
  const { reading, needsCrossCheck } = solveSkyscrapersByReading(clues, style);
  if (!reading.solved) {
    return { status: "unsupported", reason: "requires-trial" };
  }
  const { stalls } = reading;
  const lineStalls = stalls.filter(({ kind }) => kind === "line");
  const weight = Math.max(0, ...stalls.map((stall) => stall.weight));
  const crossCheckCount = stalls.filter(
    ({ kind }) => kind === "cross-check",
  ).length;
  return {
    status: "analyzed",
    features: {
      size,
      weight,
      memolessWeight: measureMemolessWeight(clues, style),
      eliminationDepth: needsCrossCheck
        ? null
        : measureEliminationDepth(clues, weight, style),
      needsCrossCheck,
      stallCount: stalls.length,
      heavyStallCount: lineStalls.filter(
        (stall) => stall.weight >= HEAVY_WEIGHT,
      ).length,
      patternStallCount: stalls.length - lineStalls.length - crossCheckCount,
      crossCheckCount,
      entryRatio: countEntryCells(clues) / cellCount,
      lastClueOpenRatio:
        (stalls.findLast(({ usesClue }) => usesClue)?.openCellCount ?? 0) /
        cellCount,
      idleLineRatio: measureIdleLineRatio(stalls),
    },
  };
}
