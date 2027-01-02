import { difficultyLevels } from "@/games/difficulty";
import { listTangramSolutions } from "@/games/tangram/problem/generation/solutions";
import { drawTangramInitialOrientations } from "@/games/tangram/problem/initial-orientations";
import {
  findTangramPoolProblemFeatures,
  listTangramPoolEntries,
  listTangramPoolProblemIds,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listTangramPoolEntries(difficulty).map(toTangramPooledProblem),
  );
  const pooled = pooledByDifficulty.flat();

  test("どのレベルにも、同じ数の問題があること", () => {
    const counts = pooledByDifficulty.map(({ length }) => length);

    expect(new Set(counts).size).toBe(1);
    expect(counts[0]).toBeGreaterThan(0);
  });

  test("どの問題も、7枚で埋められること", () => {
    const unsolved = pooled.filter(
      ({ problem }) => listTangramSolutions(problem.outline).length === 0,
    );

    expect(unsolved).toEqual([]);
  });

  test("始めの向きが、影から引き直した向きと同じこと", () => {
    const redrawn = pooled.map(({ problem }) =>
      drawTangramInitialOrientations(problem.outline),
    );

    expect(redrawn).toEqual(
      pooled.map(({ identity }) => identity.conditions.initialOrientations),
    );
  });
});

describe("findTangramPoolProblemFeatures", () => {
  const [problemId] = listTangramPoolProblemIds("4");
  const cases = [
    ["問題集の問題", problemId!, { cornerCount: 10, sharpCornerCount: 3 }],
    ["問題集に無い問題 ID", "unknown", null],
  ] as const;

  test.each(cases)("%sの特徴を引くこと", (_, id, expected) => {
    const features = findTangramPoolProblemFeatures("4", id);

    expect(features).toEqual(expected);
  });

  /** `docs/パズル/導入調査/タングラム/調査コード/tangram_zukan.py` の `pool` が出す、各レベルの先頭10問の影の角ととがった角。 */
  const researchCounts = [
    ["1", "12,0 10,3 9,1 12,3 12,1 10,1 11,0 11,1 10,0 11,2"],
    ["2", "11,1 7,1 11,0 11,2 10,1 12,4 12,1 10,0 12,0 9,2"],
    ["3", "9,1 9,1 10,2 10,1 9,1 10,2 12,3 11,1 11,1 12,2"],
    ["4", "10,3 10,2 9,1 9,1 11,1 9,1 11,3 10,3 11,2 12,2"],
    ["5", "12,1 11,0 10,2 12,2 11,1 11,0 12,3 9,1 10,1 10,2"],
  ] as const;

  test.each(researchCounts)(
    "レベル%sの先頭の問題の角の数が、調査で数えた値と同じこと",
    (difficulty, expected) => {
      const counts = listTangramPoolProblemIds(difficulty)
        .slice(0, 10)
        .map((id) => findTangramPoolProblemFeatures(difficulty, id)!)
        .map(
          ({ cornerCount, sharpCornerCount }) =>
            `${cornerCount},${sharpCornerCount}`,
        )
        .join(" ");

      expect(counts).toBe(expected);
    },
  );
});
