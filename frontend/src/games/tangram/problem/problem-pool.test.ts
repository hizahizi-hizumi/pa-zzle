import { difficultyLevels } from "@/games/difficulty";
import { listTangramSolutions } from "@/games/tangram/problem/generation/solutions";
import { drawTangramInitialOrientations } from "@/games/tangram/problem/initial-orientations";
import {
  findTangramPoolProblemFeatures,
  listTangramPoolEntries,
  listTangramPoolProblemIds,
  type TangramProblemPoolEntry,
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
  const [[outline]] = listTangramPoolEntries("4") as [TangramProblemPoolEntry];
  const cases = [
    ["問題集の問題", problemId!, { cornerCount: outline.split(" ").length }],
    ["問題集に無い問題 ID", "unknown", null],
  ] as const;

  test.each(cases)("%sの特徴を引くこと", (_, id, expected) => {
    const features = findTangramPoolProblemFeatures("4", id);

    expect(features).toEqual(expected);
  });
});
