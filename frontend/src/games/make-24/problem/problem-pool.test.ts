import { difficultyLevels } from "@/games/difficulty";
import researchPoolReference from "@/games/make-24/problem/generation/research-pool-reference.json";
import { make24GuideExampleProblems } from "@/games/make-24/problem/guide-examples";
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
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import { createProblemId } from "@/games/problem-id";

const difficulties = difficultyLevels.map(({ id }) => id);

function canMake24(cards: Make24Cards): boolean {
  return (
    isMake24Solved(cards) ||
    cards.some((_, firstIndex) =>
      cards.some((_, secondIndex) =>
        make24Operators.some((operator) => {
          const result = combineMake24Cards(cards, {
            firstIndex,
            operator,
            secondIndex,
          });
          return result.status === "combined" && canMake24(result.cards);
        }),
      ),
    )
  );
}

describe("問題集", () => {
  const pooled = difficulties
    .flatMap(listMake24PoolEntries)
    .map(toMake24PooledProblem);

  test("全問題が、問題として成り立ち、24を作れること", () => {
    const unsolvable = pooled.filter(({ problem }) => {
      assertMake24Problem(problem);
      return !canMake24(createMake24Cards(problem.numbers));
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

  test("作り方を見せる遊び方とチュートリアルの例を含まないこと", () => {
    const seeds = new Set(pooled.map(({ identity }) => identity.seed));

    const included = Object.values(make24GuideExampleProblems)
      .map((problem) => createMake24ProblemIdentity(problem).seed)
      .filter((seed) => seeds.has(seed));

    expect(included).toEqual([]);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listMake24PoolProblemIds);

    expect(new Set(problemIds).size).toBe(pooled.length);
  });
});

describe("toMake24PooledProblem", () => {
  test("4つの数と、採点に使う探す量に分けること", () => {
    const pooledProblem = toMake24PooledProblem([1, 3, 4, 6, 5, 1, 31]);

    expect(pooledProblem).toEqual({
      problem: { numbers: [1, 3, 4, 6] },
      identity: createMake24ProblemIdentity({ numbers: [1, 3, 4, 6] }),
      workload: { formStage: 5, averageFirstMoveMisses: 15 },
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
  const difficulty = "4";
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
