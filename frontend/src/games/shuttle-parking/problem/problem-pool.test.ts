import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessShuttleParkingDifficulty,
  SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
} from "@/games/shuttle-parking/difficulty";
import { analyzeShuttleParkingDifficulty } from "@/games/shuttle-parking/problem/difficulty-analysis";
import {
  _private,
  findShuttleParkingPoolEntryByProblemId,
  findShuttleParkingPoolProblemFeatures,
  listShuttleParkingPoolEntries,
  listShuttleParkingPoolProblemIds,
  restoreShuttleParkingSeed,
} from "@/games/shuttle-parking/problem/problem-pool";
import { selectShuttleParkingProblemById } from "@/games/shuttle-parking/problem-selection";

const { getShuttleParkingPoolDifficultyModelVersion } = _private;

const SHUTTLE_PARKING_POOL_SIZE = 500;
const ANALYSIS_SAMPLE_STEP = 25;

describe.each(difficultyLevels.map(({ id }) => id))(
  "レベル %s の問題集の場合",
  (difficulty) => {
    const entries = listShuttleParkingPoolEntries(difficulty);

    test("500問あること", () => {
      expect(entries).toHaveLength(SHUTTLE_PARKING_POOL_SIZE);
    });

    // 全問の調べ直しは `bun run --cwd problem-pools generate shuttle-parking --verify` で行う。
    test.each(entries.filter((_, index) => index % ANALYSIS_SAMPLE_STEP === 0))(
      "%s を調べ直しても、同じレベルになること",
      (seed) => {
        const { problem } = restoreShuttleParkingSeed(seed);

        const assessment = assessShuttleParkingDifficulty(
          problem,
          analyzeShuttleParkingDifficulty(problem),
        );

        expect(assessment).toEqual({ status: "classified", difficulty });
      },
    );

    test("並び順の問題IDでその問題を引けること", () => {
      const problemIds = listShuttleParkingPoolProblemIds(difficulty);

      const found = problemIds.map((problemId) =>
        findShuttleParkingPoolEntryByProblemId(difficulty, problemId),
      );

      expect(found).toEqual(entries);
      expect(problemIds).toEqual(
        entries.map((entry) =>
          createProblemId(restoreShuttleParkingSeed(entry).identity),
        ),
      );
    });
  },
);

describe("getShuttleParkingPoolDifficultyModelVersion", () => {
  test("問題集が今の判定モデルの版で作られていること", () => {
    const modelVersion = getShuttleParkingPoolDifficultyModelVersion();

    expect(modelVersion).toBe(SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION);
  });
});

describe("findShuttleParkingPoolEntryByProblemId", () => {
  const [problemId] = listShuttleParkingPoolProblemIds("1");

  test("別のレベルの問題IDには null を返すこと", () => {
    const found = findShuttleParkingPoolEntryByProblemId("2", problemId!);

    expect(found).toBeNull();
  });
});

describe("findShuttleParkingPoolProblemFeatures", () => {
  const [problemId] = listShuttleParkingPoolProblemIds("5");

  test("問題集の問題の乗客の人数と、列で同じ色が続くまとまりの数を返すこと", () => {
    const features = findShuttleParkingPoolProblemFeatures("5", problemId!);
    const { passengers } = selectShuttleParkingProblemById(
      "5",
      problemId!,
    )!.problem;

    expect(features).toEqual({
      passengerCount: passengers.length,
      colorRunCount: passengers.filter(
        (color, index) => color !== passengers[index - 1],
      ).length,
    });
  });

  test("問題集に無い問題IDには null を返すこと", () => {
    const features = findShuttleParkingPoolProblemFeatures("5", "unknown");

    expect(features).toBeNull();
  });
});
