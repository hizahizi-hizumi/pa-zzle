import { assessPipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import {
  createPipePuzzleReadingFeatures,
  type PipePuzzleDifficultyAnalysis,
  type PipePuzzleDifficultyFeatures,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
import {
  type PipePuzzleHumanSolve,
  solvePipePuzzleAsHuman,
} from "@/games/pipe-puzzle/problem/generation/human-solver";
import researchCases from "@/games/pipe-puzzle/problem/generation/research-reading-cases.json";
import { decodePipePuzzleBoard } from "@/games/pipe-puzzle/problem/problem-pool";

function classify(analysis: PipePuzzleDifficultyAnalysis): string {
  const assessment = assessPipePuzzleDifficulty(analysis);
  return assessment.status === "classified"
    ? assessment.difficulty
    : assessment.status;
}

const neighborOnly: PipePuzzleDifficultyFeatures = {
  shapeReadingCount: 0,
  shapePipeRatio: 0,
  trialCount: 0,
  deepestTrialStepCount: 0,
  widestTrialPipeCount: 0,
  deepTrialCount: 0,
  wideTrialCount: 0,
  trialPipeRatio: 0,
  straightPipeRatio: 0.15,
  blindSolveChance: 1,
};

const shape = { ...neighborOnly, shapeReadingCount: 2, shapePipeRatio: 0.15 };

const shortTrial = {
  ...neighborOnly,
  trialCount: 2,
  deepestTrialStepCount: 1,
  widestTrialPipeCount: 2,
  trialPipeRatio: 0.2,
  blindSolveChance: 0.5,
};

const wideTrial = {
  ...neighborOnly,
  trialCount: 3,
  deepestTrialStepCount: 2,
  widestTrialPipeCount: 4,
  wideTrialCount: 2,
  trialPipeRatio: 0.35,
  blindSolveChance: 0.35,
};

const deepTrial = {
  ...neighborOnly,
  trialCount: 4,
  deepestTrialStepCount: 3,
  widestTrialPipeCount: 5,
  deepTrialCount: 2,
  wideTrialCount: 2,
  trialPipeRatio: 0.5,
  blindSolveChance: 0.25,
};

describe("assessPipePuzzleDifficulty", () => {
  // 当てずっぽうで解ける見込みは求めるのが重いので、analyzePipePuzzleDifficulty のテストで突き合わせた調査の値を使う。
  const analyzedResearchCases = researchCases.map(
    ({ source, level, pipes, blindSolveChance }) => {
      const board = decodePipePuzzleBoard(pipes);
      const { status: _, ...trace } = solvePipePuzzleAsHuman(board) as Extract<
        PipePuzzleHumanSolve,
        { status: "solved" }
      >;
      const analysis: PipePuzzleDifficultyAnalysis = {
        status: "analyzed",
        features: {
          ...createPipePuzzleReadingFeatures(board, trace),
          blindSolveChance,
        },
        trace,
      };
      return { source, level, analysis };
    },
  );

  test.each(analyzedResearchCases)(
    "調査と同じレベルに分類すること（$source）",
    ({ level, analysis }) => {
      const classified = classify(analysis);

      expect(classified).toBe(level);
    },
  );

  const boundaryCases = [
    ["端と隣だけで解ける盤", "1", neighborOnly],
    ["輪や閉じたまとまりを2回見る盤", "2", shape],
    [
      "輪や閉じたまとまりを1回だけ見る盤",
      "out-of-range",
      { ...shape, shapeReadingCount: 1 },
    ],
    ["仮に向けて、すぐ先で外せる盤", "3", shortTrial],
    [
      "当てずっぽうで半分より多く解ける盤",
      "out-of-range",
      { ...shortTrial, blindSolveChance: 0.51 },
    ],
    [
      "まっすぐのパイプが少ない、仮に向ける盤",
      "out-of-range",
      { ...shortTrial, straightPipeRatio: 0.07 },
    ],
    ["4本分の先を2回確かめる盤", "4", wideTrial],
    [
      "4本分の先を1回だけ確かめる盤",
      "out-of-range",
      { ...wideTrial, wideTrialCount: 1 },
    ],
    ["3段先を2回追う盤", "5", deepTrial],
    [
      "3段先を1回だけ追う盤",
      "out-of-range",
      { ...deepTrial, deepTrialCount: 1 },
    ],
    [
      "5段先まで追う盤",
      "out-of-range",
      { ...deepTrial, deepestTrialStepCount: 5 },
    ],
  ] as const;

  test.each(boundaryCases)("%sを、%s とすること", (_, expected, features) => {
    const level = classify({
      status: "analyzed",
      features,
      trace: { answer: [], trials: [] } as never,
    });

    expect(level).toBe(expected);
  });

  const unassessableCases = [
    [{ status: "unsupported" }, "unsupported"],
    [{ status: "invalid", reason: "multiple-solutions" }, "invalid"],
  ] as const;

  test.each(unassessableCases)(
    "レベルを付けられない分析 %o を、%s として返すこと",
    (analysis, expected) => {
      const status = classify(analysis);

      expect(status).toBe(expected);
    },
  );
});
