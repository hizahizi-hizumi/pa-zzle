import { difficultyLevels } from "@/games/difficulty";
import { LIGHT_UP_GENERATOR_VERSION } from "@/games/light-up/problem/problem";
import {
  decodeLightUpPoolProblem,
  findLightUpPoolEntry,
  findLightUpPoolProblemFeatures,
  listLightUpPoolEntries,
  listLightUpPoolProblemIds,
  readLightUpEncodedBoardFeatures,
  toLightUpPoolEntry,
  toLightUpPooledProblem,
  toLightUpPoolIdentity,
} from "@/games/light-up/problem/problem-pool";
import featureReference from "@/games/light-up/problem/research-feature-reference.json";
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

  test("どのレベルも500問あること", () => {
    const counts = difficulties.map(
      (difficulty) => listLightUpPoolEntries(difficulty).length,
    );

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("盤面の一辺が6〜10で、遊び方のゴールの盤面（一辺5）と重ならないこと", () => {
    const sizes = new Set(
      difficulties.flatMap((difficulty) =>
        listLightUpPoolEntries(difficulty).map(
          (entry) => decodeLightUpPoolProblem(entry[5]).board.size,
        ),
      ),
    );

    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(10);
  });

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

describe("toLightUpPoolIdentity", () => {
  const entry = [
    1000023,
    20,
    1,
    "u",
    60,
    "#0#1../0#0.../....##/11..../...10#/..1##0",
    4,
    0,
    0,
  ] as const;

  test("候補番号を seed にし、百分率と1文字表記から生成条件を戻すこと", () => {
    const identity = toLightUpPoolIdentity(entry);

    expect(identity).toEqual({
      generatorVersion: LIGHT_UP_GENERATOR_VERSION,
      seed: "1000023",
      conditions: {
        size: 6,
        blackDensity: 0.2,
        pointSymmetric: true,
        clueRemovalCheck: "uniqueness",
        clueKeepRatio: 0.6,
      },
    });
  });

  test("toLightUpPoolEntry で同じ項目へ戻すこと", () => {
    const identity = toLightUpPoolIdentity(entry);

    const result = toLightUpPoolEntry(
      identity,
      decodeLightUpPoolProblem(entry[5]).board,
      toLightUpPooledProblem(entry).workload,
    );

    expect(result).toEqual(entry);
  });
});

describe("toLightUpPooledProblem", () => {
  test("白いマスの数を盤面から数え、読みの量を問題集の値から作業の量にすること", () => {
    const { workload } = toLightUpPooledProblem([
      1000023,
      20,
      1,
      "u",
      60,
      "#0#1../0#0.../....##/11..../...10#/..1##0",
      4,
      1,
      2,
    ]);

    expect(workload).toEqual({
      whiteCellCount: 18,
      basicRoundCount: 4,
      singleLookaheadStallCount: 1,
      chainStallCount: 2,
    });
  });
});

describe("decodeLightUpPoolProblem", () => {
  const encodedBoard = "#0#1../0#0.../....##/11..../...10#/..1##0";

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

  test("生成条件が違う identity からは引かないこと", () => {
    const result = identity
      ? findLightUpPoolEntry({
          ...identity,
          conditions: { ...identity.conditions, clueKeepRatio: 0 },
        })
      : entry;

    expect(result).toBeNull();
  });
});

describe("findLightUpPoolProblemFeatures", () => {
  const [problemId] = listLightUpPoolProblemIds("1");

  test("数字のある黒いマスの数と一辺を、盤面を作り直さずに数えること", () => {
    const features = findLightUpPoolProblemFeatures("1", problemId ?? "");

    expect(features).toEqual({ size: 6, clueCount: 10 });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findLightUpPoolProblemFeatures("2", problemId ?? "");

    expect(features).toBeNull();
  });
});

describe("readLightUpEncodedBoardFeatures", () => {
  test.each(featureReference.cases)(
    "調査の期待値の $source の盤面で、一辺と数字の数が調査と一致すること",
    ({ rows, clueCount }) => {
      const features = readLightUpEncodedBoardFeatures(rows.join("/"));

      expect(features).toEqual({ size: rows.length, clueCount });
    },
  );
});
