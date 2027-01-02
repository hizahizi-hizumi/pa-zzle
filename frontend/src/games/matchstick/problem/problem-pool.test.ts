import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import { assessMatchstickDifficulty } from "@/games/matchstick/difficulty";
import { analyzeMatchstickDifficulty } from "@/games/matchstick/problem/difficulty-analysis";
import { createMatchstickProblem } from "@/games/matchstick/problem/problem";
import {
  findMatchstickPoolProblemFeatures,
  listMatchstickPoolEntries,
  listMatchstickPoolProblemIds,
  readMatchstickProblemFeatures,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";
import {
  createMatchstickBoard,
  isMatchstickSolved,
} from "@/games/matchstick/puzzle/equation";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listMatchstickPoolEntries(id).map(toMatchstickPooledProblem),
);

describe("toMatchstickPooledProblem", () => {
  test("始めの式と答えの式の差を、動かす本数にすること", () => {
    const pooled = toMatchstickPooledProblem([
      "12-16=7",
      "12=19-7",
      22.5,
      32.5,
    ]);

    expect(pooled).toEqual({
      problem: { startBoard: createMatchstickBoard("12-16=7"), moveLimit: 2 },
      identity: {
        generatorVersion: "1",
        seed: "12-16=7",
        conditions: { moveLimit: 2 },
      },
      workload: {
        moveLimit: 2,
        calculationCount: 22.5,
        unfilteredCalculationCount: 32.5,
      },
    });
  });

  test("全問の答えの並びが、クリアになること", () => {
    const answerEquations = difficultyLevels.flatMap(({ id }) =>
      listMatchstickPoolEntries(id).map(([, answerEquation]) => answerEquation),
    );

    const unsolved = answerEquations.filter(
      (equation) => !isMatchstickSolved(createMatchstickBoard(equation)),
    );

    expect(unsolved).toEqual([]);
  });

  test("レベルごとに抜き出した問題が、今の解き方と基準でも同じ答え・レベル・式の数になること", () => {
    const sampled = difficultyLevels.flatMap(({ id }) =>
      listMatchstickPoolEntries(id)
        .filter((_, index) => index % 50 === 0)
        .map((entry) => ({ difficulty: id, entry })),
    );

    const assessed = sampled.map(({ entry }) => {
      const analysis = analyzeMatchstickDifficulty(
        toMatchstickPooledProblem(entry).problem,
      );
      const assessment = assessMatchstickDifficulty(analysis);
      if (
        analysis.status !== "analyzed" ||
        assessment.status !== "classified"
      ) {
        return [assessment.status];
      }
      const { calculationCount, unfilteredCalculationCount } =
        assessment.features;
      return [
        assessment.difficulty,
        analysis.answerEquation,
        calculationCount,
        unfilteredCalculationCount,
      ];
    });

    expect(assessed).toEqual(
      sampled.map(({ difficulty, entry }) => [difficulty, ...entry.slice(1)]),
    );
  });

  const unsupportedEntries = [
    ["1-1=1", "8-8=0", 1, 1],
    ["7-1=8", "1-1=8", 1, 1],
    ["1-1=8", "7-1=8", 1, 1],
    ["7-1=6", "7-1=6", 1, 1],
  ] as const;

  test.each(unsupportedEntries)(
    "決められない本数を動かす問題を拒否すること: %s → %s",
    (...entry) => {
      const act = () => toMatchstickPooledProblem(entry);

      expect(act).toThrow(RangeError);
    },
  );
});

describe("readMatchstickProblemFeatures", () => {
  const cases = [
    ["5-5+1=5", { subtractionCount: 1, repeatedDigitCount: 3 }],
    ["12+4=78", { subtractionCount: 0, repeatedDigitCount: 0 }],
  ] as const;

  test.each(cases)(
    "%s の、引き算の数と、いちばん多い数字の個数を数えること",
    (seed, expected) => {
      const features = readMatchstickProblemFeatures(
        createMatchstickProblem({
          generatorVersion: "1",
          seed,
          conditions: { moveLimit: 1 },
        }),
      );

      expect(features).toEqual(expected);
    },
  );
});

describe("findMatchstickPoolProblemFeatures", () => {
  const { problem, identity } = toMatchstickPooledProblem(
    listMatchstickPoolEntries("1")[0]!,
  );
  const problemId = createProblemId(identity);

  test("その ID の問題の特徴を返すこと", () => {
    const features = findMatchstickPoolProblemFeatures("1", problemId);

    expect(features).toEqual(readMatchstickProblemFeatures(problem));
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findMatchstickPoolProblemFeatures(difficulty, unknownId);

      expect(features).toBeNull();
    },
  );
});

describe("listMatchstickPoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listMatchstickPoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
