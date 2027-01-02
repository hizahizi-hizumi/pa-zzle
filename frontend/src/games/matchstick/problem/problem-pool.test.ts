import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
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
    const pooled = toMatchstickPooledProblem(["12-16=7", "12=19-7", 22.5]);

    expect(pooled).toEqual({
      problem: { startBoard: createMatchstickBoard("12-16=7"), moveLimit: 2 },
      identity: {
        generatorVersion: "1",
        seed: "12-16=7",
        conditions: { moveLimit: 2 },
      },
      answerBoard: createMatchstickBoard("12=19-7"),
      workload: { moveLimit: 2, calculationCount: 22.5 },
    });
  });

  test("全問の答えの並びが、クリアになること", () => {
    const unsolved = pooledProblems.filter(
      ({ answerBoard }) => !isMatchstickSolved(answerBoard),
    );

    expect(unsolved).toEqual([]);
  });

  test("決められない本数を動かす問題を拒否すること", () => {
    const act = () => toMatchstickPooledProblem(["1-1=1", "8-8=0", 1]);

    expect(act).toThrow(RangeError);
  });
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
