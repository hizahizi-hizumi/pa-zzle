import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { LoopPuzzleDifficultyAnalysis } from "@/games/loop-puzzle/problem/difficulty-analysis";
import {
  type LoopPuzzleGenerationConditions,
  loopPuzzleEnclosedRatios,
} from "@/games/loop-puzzle/problem/problem";
import type { LoopPuzzleGrid } from "@/games/loop-puzzle/puzzle/grid";

export type LoopPuzzleDifficulty = DifficultyLevel;

/**
 * 分類に使う特徴。`…Share` は、答えの線の全体に占める割合。
 * - `clueShare`: 数字のあるマスの割合。
 * - `entryRatio`: 最初の1回の基本の読みで決まる辺の割合。
 * - `beyondBasicShare`: 数字と点の読みだけでは決まらない線。
 * - `cornerShare`: 輪の読みまで使っても、角の定石を使わないと決まらない線。
 * - `loopShare`: 角の定石まで使っても、輪の読みを使わないと決まらない線。
 * - `lookaheadShare`: 角の定石と輪の読みを使っても、先読みをしないと決まらない線。
 * - `beyondOneStepShare` / `beyondTwoStepsShare`: 1手先・2手先までの先読みでは決まらない線。
 * - `expert…`: 内と外の読みと、そのつながりも知っている人にとっての、同じ量。
 * - `stallCount`: 浅い読みから使って解いたとき、基本の読みで止まった回数。
 * - `combinedLookaheadCount`: 行き詰まる仮置きを深さを問わず同時に当てて解いたとき、先読みで進めた回数。
 * - `…Depth`: 解くのに要る先読みの深さ（`LoopPuzzleLookaheadDepths`）。
 */
export type LoopPuzzleAssessedFeatures = {
  clueShare: number;
  entryRatio: number;
  beyondBasicShare: number;
  cornerShare: number;
  loopShare: number;
  lookaheadShare: number;
  expertLookaheadShare: number;
  beyondOneStepShare: number;
  beyondTwoStepsShare: number;
  expertBeyondTwoStepsShare: number;
  stallCount: number;
  combinedLookaheadCount: number;
  lookaheadDepth: number;
  expertLookaheadDepth: number;
  noviceLookaheadDepth: number;
  lookaheadDepthWithCorners: number;
  expertLookaheadDepthWithCorners: number;
};

type LoopPuzzleLevelRequirements = {
  boardSizes: readonly LoopPuzzleGrid[];
  features: Partial<Record<keyof LoopPuzzleAssessedFeatures, NumericRange>>;
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

function atMost(maximum: number): NumericRange {
  return { minimum: Number.NEGATIVE_INFINITY, maximum };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

/** その読みが要ると言うのに要る、下の読みだけでは決まらない線の割合。最後の数本の後始末でだけ使う問題を除く。 */
const required = atLeast(0.2);

/** L3 の典型より手詰まりが少なく、先読みが1か所混ざるだけの問題を除く。 */
const asManyStallsAsLoopLevel = atLeast(8);

/** 推理として出す先読みの深さの上限。これより深い先読みが要る問題は、どのレベルでも出さない。 */
export const LOOP_PUZZLE_REASONED_LOOKAHEAD_DEPTH = 4;

/**
 * 上のレベルへ1つずつ新しい読みを足す（数字と点 → 角の定石 → 輪の読み → 2手先 → 3〜4手先）。回数では段を分けず、L4・L5 の弱い側を除くのにだけ使う。
 * どのレベルの組も重ならない。広さは隣のレベルと1つ重ね、数字の割合の帯は上のレベルほど上げない。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const loopPuzzleLevelRequirements = {
  "1": {
    boardSizes: [
      { columns: 5, rows: 6 },
      { columns: 6, rows: 7 },
    ],
    features: {
      clueShare: between(0.45, 0.65),
      // 下限は、解き始めが L2 の典型より狭くならないように。上限は、最初の1回で大半が決まる盤面を除くため。
      entryRatio: between(0.13, 0.35),
      beyondBasicShare: atMost(0.25),
      cornerShare: none,
    },
  },
  "2": {
    boardSizes: [
      { columns: 6, rows: 7 },
      { columns: 6, rows: 8 },
    ],
    features: {
      clueShare: between(0.42, 0.55),
      cornerShare: required,
      loopShare: none,
      // 角の定石を覚えていなくても、少し先を読めば見つかる問題に限る。
      noviceLookaheadDepth: atMost(3),
    },
  },
  "3": {
    boardSizes: [
      { columns: 6, rows: 8 },
      { columns: 7, rows: 8 },
    ],
    features: {
      clueShare: between(0.38, 0.5),
      cornerShare: required,
      loopShare: required,
      lookaheadShare: none,
      noviceLookaheadDepth: atMost(4),
    },
  },
  "4": {
    boardSizes: [
      { columns: 7, rows: 8 },
      { columns: 7, rows: 9 },
    ],
    features: {
      clueShare: between(0.34, 0.46),
      lookaheadShare: required,
      expertLookaheadShare: required,
      beyondOneStepShare: required,
      lookaheadDepth: between(2, 2),
      expertLookaheadDepth: between(2, 2),
      lookaheadDepthWithCorners: between(1, 1),
      stallCount: asManyStallsAsLoopLevel,
    },
  },
  "5": {
    boardSizes: [
      { columns: 7, rows: 9 },
      { columns: 8, rows: 10 },
    ],
    features: {
      clueShare: between(0.3, 0.43),
      beyondTwoStepsShare: required,
      expertBeyondTwoStepsShare: required,
      lookaheadDepth: between(3, LOOP_PUZZLE_REASONED_LOOKAHEAD_DEPTH),
      // 内と外の読みを知っていても、仮に決めた後に角の定石を使っても、L4 より深い。
      expertLookaheadDepth: atLeast(3),
      expertLookaheadDepthWithCorners: atLeast(2),
      stallCount: asManyStallsAsLoopLevel,
      // 角の定石と輪を読む人の、先読みの回数。1回だけの問題は、当てずっぽうの戻しが L4 の典型より少ない。内と外の読みを先に使う人には、1回以下になることもある。
      combinedLookaheadCount: atLeast(2),
    },
  },
} as const satisfies Record<LoopPuzzleDifficulty, LoopPuzzleLevelRequirements>;

export type LoopPuzzleDifficultyAssessment = DifficultyAssessment<{
  classified: { features: LoopPuzzleAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | { reason: "unlisted-combination"; features: LoopPuzzleAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function createAssessedFeatures({
  scale,
  reading,
}: Extract<
  LoopPuzzleDifficultyAnalysis,
  { status: "analyzed" }
>): LoopPuzzleAssessedFeatures {
  const { remainingLines, lookaheadDepths } = reading;
  function share(lineCount: number): number {
    return lineCount / scale.lineCount;
  }
  return {
    clueShare: scale.clueShare,
    entryRatio: reading.entryRatio,
    beyondBasicShare: share(remainingLines.basic),
    cornerShare: share(remainingLines.loop),
    loopShare: share(remainingLines.corner),
    lookaheadShare: share(remainingLines.pattern),
    expertLookaheadShare: share(remainingLines.expert),
    beyondOneStepShare: share(remainingLines.patternWithOneStep),
    beyondTwoStepsShare: share(remainingLines.patternWithTwoSteps),
    expertBeyondTwoStepsShare: share(remainingLines.expertWithTwoSteps),
    stallCount: reading.stalls.length,
    combinedLookaheadCount: reading.combinedLookaheadCount,
    lookaheadDepth: lookaheadDepths.pattern,
    expertLookaheadDepth: lookaheadDepths.expert,
    noviceLookaheadDepth: lookaheadDepths.novice,
    lookaheadDepthWithCorners: lookaheadDepths.patternWithCorners,
    expertLookaheadDepthWithCorners: lookaheadDepths.expertWithCorners,
  };
}

function matchesRequirements(
  size: LoopPuzzleGrid,
  features: LoopPuzzleAssessedFeatures,
  { boardSizes, features: ranges }: LoopPuzzleLevelRequirements,
): boolean {
  return (
    boardSizes.some(
      ({ columns, rows }) => columns === size.columns && rows === size.rows,
    ) &&
    (Object.keys(ranges) as (keyof LoopPuzzleAssessedFeatures)[]).every(
      function isInRange(key) {
        const range = ranges[key];
        return range === undefined || isInNumericRange(features[key], range);
      },
    )
  );
}

export function assessLoopPuzzleDifficulty(
  analysis: LoopPuzzleDifficultyAnalysis,
): LoopPuzzleDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const features = createAssessedFeatures(analysis);
  if (features.expertLookaheadDepth > LOOP_PUZZLE_REASONED_LOOKAHEAD_DEPTH) {
    return { status: "out-of-range", reason: "requires-trial" };
  }
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesRequirements(
      analysis.scale,
      features,
      loopPuzzleLevelRequirements[id],
    ),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}

type ClueRemoval = Pick<
  LoopPuzzleGenerationConditions,
  "clueRemovalCheck" | "clueRatio"
>;

/** そのレベルで要る読みだけで解けるときに数字を外すと、そのレベルの問題になりやすい。 */
const clueRemovalsByLevel = {
  "1": [
    { clueRemovalCheck: "clue-and-dot", clueRatio: 0.45 },
    { clueRemovalCheck: "clue-dot-and-loop", clueRatio: 0.45 },
    { clueRemovalCheck: "clue-and-dot", clueRatio: 0.55 },
    { clueRemovalCheck: "clue-dot-and-loop", clueRatio: 0.55 },
  ],
  "2": [
    { clueRemovalCheck: "corner", clueRatio: 0.42 },
    { clueRemovalCheck: "corner", clueRatio: 0.48 },
  ],
  "3": [
    { clueRemovalCheck: "loop", clueRatio: 0.38 },
    { clueRemovalCheck: "loop", clueRatio: 0.44 },
  ],
  "4": [
    { clueRemovalCheck: "two-steps", clueRatio: 0.34 },
    { clueRemovalCheck: "two-steps", clueRatio: 0.4 },
  ],
  "5": [
    { clueRemovalCheck: "four-steps", clueRatio: 0.3 },
    { clueRemovalCheck: "four-steps", clueRatio: 0.37 },
  ],
} as const satisfies Record<LoopPuzzleDifficulty, readonly ClueRemoval[]>;

/** 候補番号の順に巡回する生成条件。隣り合う番号で広さが替わるよう、広さをいちばん内側に回す。 */
export function listLoopPuzzleGenerationConditions(
  difficulty: LoopPuzzleDifficulty,
): LoopPuzzleGenerationConditions[] {
  return loopPuzzleEnclosedRatios.flatMap((enclosedRatio) =>
    clueRemovalsByLevel[difficulty].flatMap((clueRemoval) =>
      loopPuzzleLevelRequirements[difficulty].boardSizes.map((size) => ({
        ...size,
        enclosedRatio,
        ...clueRemoval,
      })),
    ),
  );
}
