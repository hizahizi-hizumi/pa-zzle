import { difficultyLevels } from "@/games/difficulty";
import { LIGHT_UP_GENERATOR_VERSION } from "@/games/light-up/problem/problem";
import {
  decodeLightUpPoolProblem,
  findLightUpPoolEntry,
  findLightUpPoolProblemFeatures,
  listLightUpPoolEntries,
  listLightUpPoolProblemIds,
  toLightUpPooledProblem,
} from "@/games/light-up/problem/problem-pool";
import { formatLightUpBoard } from "@/games/light-up/puzzle/board";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  test.each(difficulties)(
    "難易度 %s の全問題が、数字の満たせる正方形の盤面であること",
    (difficulty) => {
      const pooled = listLightUpPoolEntries(difficulty).map(
        toLightUpPooledProblem,
      );

      expect(pooled.length).toBeGreaterThan(0);
      expect(
        pooled.every(
          ({ problem, identity }) =>
            problem.board.size === identity.conditions.size &&
            identity.generatorVersion === LIGHT_UP_GENERATOR_VERSION,
        ),
      ).toBe(true);
    },
  );

  test("レベルが上がるほど盤面が狭くならないこと", () => {
    const sizes = difficulties.map((difficulty) =>
      Math.min(
        ...listLightUpPoolEntries(difficulty).map(
          (entry) => toLightUpPooledProblem(entry).problem.board.size,
        ),
      ),
    );

    expect(sizes).toEqual([...sizes].sort((left, right) => left - right));
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listLightUpPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("decodeLightUpPoolProblem", () => {
  const encodedBoard = "..2.../..#..0/...2../..3.../1..#../...0..";

  test("行を / でつないだ記法から盤面を作ること", () => {
    const problem = decodeLightUpPoolProblem(encodedBoard);

    expect(formatLightUpBoard(problem.board)).toEqual(encodedBoard.split("/"));
  });
});

describe("findLightUpPoolEntry", () => {
  const [entry] = listLightUpPoolEntries("1");
  const identity = entry ? toLightUpPooledProblem(entry).identity : null;

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = identity ? findLightUpPoolEntry(identity) : null;

    expect(result).toBe(entry);
  });

  test("盤面の大きさが違う identity からは引かないこと", () => {
    const result = identity
      ? findLightUpPoolEntry({ ...identity, conditions: { size: 7 } })
      : entry;

    expect(result).toBeNull();
  });
});

describe("findLightUpPoolProblemFeatures", () => {
  const [problemId] = listLightUpPoolProblemIds("1");

  test("数字のある黒いマスの数と一辺を、盤面を作り直さずに数えること", () => {
    const features = findLightUpPoolProblemFeatures("1", problemId ?? "");

    expect(features).toEqual({ size: 6, clueCount: 6 });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findLightUpPoolProblemFeatures("2", problemId ?? "");

    expect(features).toBeNull();
  });
});
