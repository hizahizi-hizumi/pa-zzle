import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import { NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION } from "@/games/number-pyramid/difficulty";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import { NUMBER_PYRAMID_GENERATOR_VERSION } from "@/games/number-pyramid/problem/problem";
import {
  _private,
  findNumberPyramidPoolProblemFeatures,
  listNumberPyramidPoolEntries,
  listNumberPyramidPoolProblemIds,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

const { problemPool } = _private;

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listNumberPyramidPoolEntries(id).map(toNumberPyramidPooledProblem),
);

describe("problemPool", () => {
  test("今の版の作り方と難易度の判定で作ってあること", () => {
    const { generatorVersion, difficultyModelVersion } = problemPool;

    expect(generatorVersion).toBe(NUMBER_PYRAMID_GENERATOR_VERSION);
    expect(difficultyModelVersion).toBe(
      NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION,
    );
  });
});

describe("toNumberPyramidPooledProblem", () => {
  test("下の段の答えから段を積み、見せるマスの数だけを最初からある数にすること", () => {
    const pooled = toNumberPyramidPooledProblem(["6513:0,7,9", 1, 4, 2, 8]);

    expect(pooled).toEqual({
      problem: {
        clues: parseNumberPyramidBoard(["27", "17 .", ". . .", "6 . . ."]),
      },
      identity: {
        generatorVersion: "1",
        seed: "6513:0,7,9",
        conditions: { baseSize: 4, clueCount: 3 },
      },
      workload: {
        readingCount: 1,
        triedCount: 4,
        sumCount: 2,
        keyPressCount: 8,
      },
    });
  });

  test.each([
    ["見せるマスが無い", "6513:"],
    ["盤の外のマスを見せる", "6513:0,10"],
    ["遊べない大きさ", "651:0"],
  ])("%s問題を拒否すること", (_, encodedProblem) => {
    const act = () =>
      toNumberPyramidPooledProblem([encodedProblem, 1, 1, 1, 1]);

    expect(act).toThrow(RangeError);
  });

  test("全問の答えが1つだけであること", () => {
    const answerCounts = pooledProblems.map(
      ({ problem }) => listNumberPyramidAnswers(problem.clues, 2).length,
    );

    expect(answerCounts).toEqual(pooledProblems.map(() => 1));
  });
});

describe("findNumberPyramidPoolProblemFeatures", () => {
  const { problem, identity } = toNumberPyramidPooledProblem(
    listNumberPyramidPoolEntries("1")[0]!,
  );
  const problemId = createProblemId(identity);

  test("その ID の問題の、下の段のマスの数と最初からある数の個数と最大の数を返すこと", () => {
    const features = findNumberPyramidPoolProblemFeatures("1", problemId);

    const clues = problem.clues.cells.filter((value) => value !== null);
    expect(features).toEqual({
      ...identity.conditions,
      largestClue: clues.toSorted((left, right) => right - left)[0],
    });
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findNumberPyramidPoolProblemFeatures(
        difficulty,
        unknownId,
      );

      expect(features).toBeNull();
    },
  );
});

describe("listNumberPyramidPoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listNumberPyramidPoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
