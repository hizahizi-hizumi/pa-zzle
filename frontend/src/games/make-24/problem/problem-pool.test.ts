import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  createMake24Parts,
  listMake24CombinedParts,
  type Make24Part,
} from "@/games/make-24/problem/generation/pair-combination";
import researchPoolReference from "@/games/make-24/problem/generation/research-pool-reference.json";
import {
  assertMake24Problem,
  createMake24ProblemIdentity,
} from "@/games/make-24/problem/problem";
import {
  findMake24PoolEntry,
  findMake24PoolProblemFeatures,
  listMake24PoolEntries,
  listMake24PoolProblemIds,
  toMake24PooledProblem,
  toMake24PoolIdentity,
} from "@/games/make-24/problem/problem-pool";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

function canMake24(parts: readonly Make24Part[]): boolean {
  const [part, ...others] = parts;
  return part !== undefined && others.length === 0
    ? isMake24TargetValue(part.value)
    : listMake24CombinedParts(parts).some(canMake24);
}

describe("問題集", () => {
  const pooled = difficulties
    .flatMap(listMake24PoolEntries)
    .map(toMake24PooledProblem);

  test("全問題が、問題として成り立ち、24を作れること", () => {
    const unsolvable = pooled.filter(({ problem }) => {
      assertMake24Problem(problem);
      return !canMake24(createMake24Parts(problem.numbers));
    });

    expect(unsolvable).toEqual([]);
  });

  test.each(difficulties)(
    "レベル %s の問題と並びが、調査と一致すること",
    (difficulty) => {
      const seeds = listMake24PoolEntries(difficulty).map(
        (entry) => toMake24PoolIdentity(entry).seed,
      );

      expect(seeds).toEqual(researchPoolReference.levels[difficulty]);
    },
  );

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listMake24PoolProblemIds);

    expect(new Set(problemIds).size).toBe(pooled.length);
  });
});

describe("toMake24PooledProblem", () => {
  test("4つの数と、採点に使う作業の量に分けること", () => {
    const pooledProblem = toMake24PooledProblem([1, 3, 4, 6, 5, 1, 31, 9]);

    expect(pooledProblem).toEqual({
      problem: { numbers: [1, 3, 4, 6] },
      identity: createMake24ProblemIdentity({ numbers: [1, 3, 4, 6] }),
      workload: {
        formStage: 5,
        averageFirstCalculationMisses: 15,
        writtenTokenCount: 9,
      },
    });
  });
});

describe("findMake24PoolEntry", () => {
  const identity = createMake24ProblemIdentity({ numbers: [1, 3, 4, 6] });

  test("問題の identity から、問題集の項目を引くこと", () => {
    const found = findMake24PoolEntry(identity);

    expect(found?.slice(0, 4)).toEqual([1, 3, 4, 6]);
  });

  test("問題集に無い数の組には null を返すこと", () => {
    const found = findMake24PoolEntry(
      createMake24ProblemIdentity({ numbers: [1, 1, 1, 1] }),
    );

    expect(found).toBeNull();
  });
});

describe("findMake24PoolProblemFeatures", () => {
  const difficulty = "3";
  const problemId = createProblemId(
    createMake24ProblemIdentity({ numbers: [3, 5, 10, 11] }),
  );

  test("2けたの数と奇数の個数を返すこと", () => {
    const features = findMake24PoolProblemFeatures(difficulty, problemId);

    expect(features).toEqual({ twoDigitNumberCount: 2, oddNumberCount: 3 });
  });

  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findMake24PoolProblemFeatures(difficulty, "unknown");

    expect(features).toBeNull();
  });
});
