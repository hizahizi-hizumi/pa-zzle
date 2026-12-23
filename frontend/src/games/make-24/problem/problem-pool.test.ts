import { difficultyLevels } from "@/games/difficulty";
import { assertMake24Problem } from "@/games/make-24/problem/problem";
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

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listMake24PoolProblemIds);

    expect(new Set(problemIds).size).toBe(pooled.length);
  });
});

describe("findMake24PoolEntry", () => {
  const entry = listMake24PoolEntries("2")[0] ?? [1, 1, 1, 1];

  test("問題の identity から、問題集の項目を引くこと", () => {
    const found = findMake24PoolEntry(toMake24PoolIdentity(entry));

    expect(found).toEqual(entry);
  });

  test("問題集に無い数の組には null を返すこと", () => {
    const found = findMake24PoolEntry(toMake24PoolIdentity([1, 1, 1, 1]));

    expect(found).toBeNull();
  });
});

describe("findMake24PoolProblemFeatures", () => {
  const difficulty = "1";
  const entry = listMake24PoolEntries(difficulty).find(
    (numbers) => numbers.join() === "2,5,7,10",
  );
  const position = entry
    ? listMake24PoolEntries(difficulty).indexOf(entry)
    : -1;
  const problemId = listMake24PoolProblemIds(difficulty)[position] ?? "";

  test("2けたの数と奇数の個数を返すこと", () => {
    const features = findMake24PoolProblemFeatures(difficulty, problemId);

    expect(features).toEqual({ twoDigitNumberCount: 1, oddNumberCount: 2 });
  });

  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findMake24PoolProblemFeatures(difficulty, "unknown");

    expect(features).toBeNull();
  });
});
