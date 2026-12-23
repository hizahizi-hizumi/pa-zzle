import { SKYSCRAPERS_DIFFICULTY_MODEL_VERSION } from "@/games/skyscrapers/difficulty";
import { SKYSCRAPERS_GENERATOR_VERSION } from "@/games/skyscrapers/problem/problem";
import {
  _private,
  findSkyscrapersPoolEntry,
  findSkyscrapersPoolProblemFeatures,
  listSkyscrapersPoolEntries,
  listSkyscrapersPoolProblemIds,
  readSkyscrapersEncodedBoardFeatures,
  type SkyscrapersProblemPoolEntry,
  toSkyscrapersPooledProblem,
  toSkyscrapersPoolIdentity,
} from "@/games/skyscrapers/problem/problem-pool";
import { parseSkyscrapersBoard } from "@/games/skyscrapers/puzzle/board";

const { problemPool } = _private;

describe("problemPool", () => {
  test("今の版の生成器と難易度の判定で作ってあること", () => {
    const { generatorVersion, difficultyModelVersion } = problemPool;

    expect(generatorVersion).toBe(SKYSCRAPERS_GENERATOR_VERSION);
    expect(difficultyModelVersion).toBe(SKYSCRAPERS_DIFFICULTY_MODEL_VERSION);
  });

  const sizeCases = [
    ["1", { 4: 100, 5: 400 }],
    ["2", { 5: 250, 6: 250 }],
    ["3", { 6: 500 }],
    ["4", { 6: 250, 7: 250 }],
    ["5", { 7: 500 }],
  ] as const;

  test.each(sizeCases)(
    "レベル %s の盤面の大きさごとの件数がそろうこと",
    (difficulty, expected) => {
      const counts = Object.fromEntries(
        [
          ...Map.groupBy(
            listSkyscrapersPoolEntries(difficulty),
            (entry) => toSkyscrapersPoolIdentity(entry).conditions.size,
          ),
        ].map(([size, entries]) => [size, entries.length]),
      );

      expect(counts).toEqual(expected);
    },
  );

  test("レベル 1 の 4×4 を、前半と後半に同じ数だけ混ぜること", () => {
    const smallCount = listSkyscrapersPoolEntries("1")
      .slice(0, 250)
      .filter(
        (entry) => toSkyscrapersPoolIdentity(entry).conditions.size === 4,
      ).length;

    expect(smallCount).toBe(50);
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
    2,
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
      crossCheckCount: 2,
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
      conditions: {
        ...identity.conditions,
        clueKeepRatio: identity.conditions.clueKeepRatio === 0 ? 0.55 : 0,
      },
    });

    expect(result).toBeNull();
  });
});

describe("readSkyscrapersEncodedBoardFeatures", () => {
  test("盤面の大きさと、外の数字の数と、そのうちの 1 の数を返すこと", () => {
    const features = readSkyscrapersEncodedBoardFeatures("1022002002003000");

    expect(features).toEqual({ size: 4, clueCount: 6, oneClueCount: 1 });
  });
});

describe("findSkyscrapersPoolProblemFeatures", () => {
  const problemId = listSkyscrapersPoolProblemIds("5")[0]!;

  test("その難易度の問題 ID から特徴を引くこと", () => {
    const features = findSkyscrapersPoolProblemFeatures("5", problemId);

    expect(features?.size).toBe(7);
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findSkyscrapersPoolProblemFeatures("2", problemId);

    expect(features).toBeNull();
  });
});
