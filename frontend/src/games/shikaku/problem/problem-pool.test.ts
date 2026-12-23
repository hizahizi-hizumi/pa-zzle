import { difficultyLevels } from "@/games/difficulty";
import { SHIKAKU_GENERATOR_VERSION } from "@/games/shikaku/problem/problem";
import {
  findShikakuPoolEntry,
  findShikakuPoolProblemFeatures,
  listShikakuPoolEntries,
  listShikakuPoolProblemIds,
  readShikakuEncodedBoardFeatures,
  toShikakuPooledProblem,
} from "@/games/shikaku/problem/problem-pool";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  test("どのレベルにも、遊べる盤面の問題があること", () => {
    const counts = difficulties.map(
      (difficulty) =>
        listShikakuPoolEntries(difficulty).map(toShikakuPooledProblem).length,
    );

    expect(counts.every((count) => count > 0)).toBe(true);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listShikakuPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("toShikakuPooledProblem", () => {
  test("候補番号を seed にし、盤面の記法から問題・生成条件・作業の量を作ること", () => {
    const pooled = toShikakuPooledProblem([5000001, "x", "4../..2/3../..3"]);

    expect(pooled.problem.board).toMatchObject({ rows: 4, columns: 3 });
    expect(pooled.identity).toEqual({
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: "5000001",
      conditions: { rows: 4, columns: 3, areaProfile: "extra-large" },
    });
    expect(pooled.workload).toEqual({ cellCount: 12, clueCount: 4 });
  });
});

describe("findShikakuPoolEntry", () => {
  const [entry] = listShikakuPoolEntries("1");
  const identity = entry ? toShikakuPooledProblem(entry).identity : null;

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = identity ? findShikakuPoolEntry(identity) : null;

    expect(result).toBe(entry);
  });

  test("生成条件が違う identity からは引かないこと", () => {
    const result = identity
      ? findShikakuPoolEntry({
          ...identity,
          conditions: { ...identity.conditions, rows: 12 },
        })
      : entry;

    expect(result).toBeNull();
  });
});

describe("findShikakuPoolProblemFeatures", () => {
  const [problemId] = listShikakuPoolProblemIds("1");

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findShikakuPoolProblemFeatures("2", problemId ?? "");

    expect(features).toBeNull();
  });
});

describe("readShikakuEncodedBoardFeatures", () => {
  test("行と列の数・数字の個数・違う数字の種類を数えること", () => {
    const features = readShikakuEncodedBoardFeatures("4a./..2/4../...");

    expect(features).toEqual({
      rows: 4,
      columns: 3,
      clueCount: 4,
      clueKindCount: 3,
    });
  });
});
