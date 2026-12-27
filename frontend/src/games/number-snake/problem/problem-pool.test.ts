import { difficultyLevels } from "@/games/difficulty";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";
import {
  findNumberSnakePoolProblemFeatures,
  listNumberSnakePoolEntries,
  listNumberSnakePoolProblemIds,
  toNumberSnakePooledProblem,
  toNumberSnakePoolIdentity,
} from "@/games/number-snake/problem/problem-pool";

const difficulties = difficultyLevels.map(({ id }) => id);

function getMedian(values: readonly number[]): number {
  return values.toSorted((left, right) => left - right)[
    Math.floor(values.length / 2)
  ]!;
}

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listNumberSnakePoolEntries(difficulty).map((entry) =>
      toNumberSnakePooledProblem(entry, difficulty),
    ),
  );

  test("どのレベルにも500問あること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test.each(difficulties)(
    "レベル %s の問題が、調査で採った問題と並びまで同じこと",
    async (difficulty) => {
      const encodedPaths = listNumberSnakePoolEntries(difficulty)
        .map(([, , encodedPath]) => encodedPath)
        .join("\n");

      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(encodedPaths),
      );

      expect(Buffer.from(digest).toString("hex")).toBe(
        researchCases.pool[difficulty].sha256,
      );
    },
  );

  test("盤面の一辺が、レベルごとに決めた範囲にあること", () => {
    const sizes = pooledByDifficulty.map((pooled) =>
      pooled.map(({ problem }) => problem.board.size),
    );
    const allowed = [[5], [5, 6], [6, 7], [7, 8], [8]];

    expect(
      sizes.every((levelSizes, level) =>
        levelSizes.every((size) => allowed[level]?.includes(size)),
      ),
    ).toBe(true);
  });

  const readingCases = [
    ["マスの読み", "cellReadingCount"],
    ["すぐ行き詰まる仮置き", "immediateContradictionCount"],
    ["先をたどる仮置き", "lookaheadCount"],
  ] as const;

  test.each(readingCases)(
    "同じレベルでは、広い盤面ほど%sの回数の中央値が下がらないこと",
    (_, key) => {
      const mediansBySize = pooledByDifficulty.map((pooled) =>
        [...Map.groupBy(pooled, ({ problem }) => problem.board.size)]
          .sort(([left], [right]) => left - right)
          .map(([, group]) =>
            getMedian(group.map(({ workload }) => workload[key])),
          ),
      );

      expect(mediansBySize).toEqual(
        mediansBySize.map((medians) =>
          medians.toSorted((left, right) => left - right),
        ),
      );
    },
  );

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listNumberSnakePoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

const entry = [
  9,
  4,
  "02CcceEFEDgbahAGFchhGeCFdcHFEeBEbdGbA",
  2,
  1,
  3,
  5,
] as const;

describe("toNumberSnakePoolIdentity", () => {
  test("候補番号を seed にし、レベルごとの条件の番号から生成条件を引くこと", () => {
    const identity = toNumberSnakePoolIdentity(entry, "2");

    expect(identity).toEqual({
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: "9",
      conditions: { size: 6, keepRatio: 0.55, hiddenRunLimit: 5 },
    });
  });
});

describe("toNumberSnakePooledProblem", () => {
  test("置く数字の数を盤面から数え、読みの量を問題集の値から作業の量にすること", () => {
    const { workload } = toNumberSnakePooledProblem(entry, "2");

    expect(workload).toEqual({
      hiddenNumberCount: 17,
      cellReadingCount: 2,
      immediateContradictionCount: 1,
      lookaheadCount: 3,
      heldNumberCount: 5,
    });
  });
});

describe("findNumberSnakePoolProblemFeatures", () => {
  const [problemId = ""] = listNumberSnakePoolProblemIds("1");
  const cases = [
    ["その難易度の問題 ID から特徴を引く", "1", problemId, true],
    ["別の難易度の問題 ID には null を返す", "2", problemId, false],
  ] as const;

  test.each(cases)("%sこと", (_, difficulty, id, found) => {
    const features = findNumberSnakePoolProblemFeatures(difficulty, id);

    expect(features !== null).toBe(found);
  });
});
