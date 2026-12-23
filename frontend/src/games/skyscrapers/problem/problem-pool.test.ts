import { difficultyLevels } from "@/games/difficulty";
import { SKYSCRAPERS_GENERATOR_VERSION } from "@/games/skyscrapers/problem/problem";
import {
  findSkyscrapersPoolEntry,
  findSkyscrapersPoolProblemFeatures,
  listSkyscrapersPoolEntries,
  listSkyscrapersPoolProblemIds,
  type SkyscrapersProblemPoolEntry,
  toSkyscrapersPooledProblem,
} from "@/games/skyscrapers/problem/problem-pool";
import { parseSkyscrapersBoard } from "@/games/skyscrapers/puzzle/board";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listSkyscrapersPoolEntries(difficulty).map(toSkyscrapersPooledProblem),
  );

  test("どのレベルにも問題があること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts.every((count) => count > 0)).toBe(true);
  });

  test("レベルが上がるほど盤面が狭くならないこと", () => {
    const sizes = pooledByDifficulty.map((pooled) =>
      Math.min(...pooled.map(({ problem }) => problem.board.size)),
    );

    expect(sizes).toEqual(sizes.toSorted((left, right) => left - right));
  });
});

describe("toSkyscrapersPooledProblem", () => {
  const entry: SkyscrapersProblemPoolEntry = [
    1000104,
    4,
    0,
    40,
    "1022002002003000",
    3,
    1,
  ];

  test("候補番号を seed にし、記法の盤面と生成条件と作業の量を戻すこと", () => {
    const { problem, identity, workload } = toSkyscrapersPooledProblem(entry);

    expect(problem.board).toEqual(parseSkyscrapersBoard(entry[4]));
    expect(identity).toEqual({
      generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
      seed: "1000104",
      conditions: {
        size: 4,
        readingWeightLimit: 4,
        crossCheckRounds: 0,
        clueKeepRatio: 0.4,
      },
    });
    expect(workload).toEqual({
      buildingCount: 16,
      lightStallCount: 3,
      heavyStallCount: 1,
    });
  });
});

describe("findSkyscrapersPoolEntry", () => {
  const entry = listSkyscrapersPoolEntries("1")[0]!;
  const { identity } = toSkyscrapersPooledProblem(entry);

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = findSkyscrapersPoolEntry(identity);

    expect(result).toBe(entry);
  });

  test("生成条件が違う identity からは引かないこと", () => {
    const result = findSkyscrapersPoolEntry({
      ...identity,
      conditions: { ...identity.conditions, clueKeepRatio: 0.55 },
    });

    expect(result).toBeNull();
  });
});

describe("findSkyscrapersPoolProblemFeatures", () => {
  const problemId = listSkyscrapersPoolProblemIds("1")[0]!;

  test("盤面の大きさと、外の数字の数と、そのうちの 1 の数を返すこと", () => {
    const features = findSkyscrapersPoolProblemFeatures("1", problemId);

    expect(features).toEqual({ size: 4, clueCount: 6, oneClueCount: 1 });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findSkyscrapersPoolProblemFeatures("2", problemId);

    expect(features).toBeNull();
  });
});
