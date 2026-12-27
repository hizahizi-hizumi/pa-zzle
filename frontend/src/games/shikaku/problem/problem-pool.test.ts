import { difficultyLevels } from "@/games/difficulty";
import { SHIKAKU_GENERATOR_VERSION } from "@/games/shikaku/problem/problem";
import {
  _private,
  findShikakuPoolEntry,
  findShikakuPoolProblemFeatures,
  listShikakuPoolEntries,
  listShikakuPoolProblemIds,
  toShikakuPoolEntry,
  toShikakuPooledProblem,
} from "@/games/shikaku/problem/problem-pool";
import researchCases from "@/games/shikaku/problem/research-feature-cases.json";

const { readShikakuEncodedBoardFeatures } = _private;

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listShikakuPoolEntries(difficulty).map(toShikakuPooledProblem),
  );

  test("どのレベルも500問あること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("上のレベルほど広い盤面を、1問おきに並べること", () => {
    const sizePatterns = pooledByDifficulty.map((pooled) => {
      const sizes = pooled.map(
        ({ problem: { board } }) => `${board.columns}x${board.rows}`,
      );
      return [0, 1].map((offset) => [
        ...new Set(sizes.filter((_, position) => position % 2 === offset)),
      ]);
    });

    expect(sizePatterns).toEqual([
      [["7x7"], ["7x7"]],
      [["7x7"], ["8x8"]],
      [["8x8"], ["9x9"]],
      [["9x9"], ["10x10"]],
      [["10x10"], ["10x12"]],
    ]);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listShikakuPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("toShikakuPooledProblem", () => {
  const entry = [5000001, "x", "4../..2/3../..3", 7, 1, 2] as const;

  test("候補番号を seed にし、盤面の記法と問題集の値から問題・生成条件・作業の量を作ること", () => {
    const pooled = toShikakuPooledProblem(entry);

    expect(pooled.problem.board).toMatchObject({ rows: 4, columns: 3 });
    expect(pooled.identity).toEqual({
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: "5000001",
      conditions: { rows: 4, columns: 3, areaProfile: "extra-large" },
    });
    expect(pooled.workload).toEqual({
      clueCount: 4,
      basicReadingCount: 7,
      oneAheadCount: 1,
      deepLookaheadCount: 2,
    });
  });

  test("toShikakuPoolEntry で同じ項目へ戻せること", () => {
    const { identity, problem, workload } = toShikakuPooledProblem(entry);

    const result = toShikakuPoolEntry(identity, problem.board, workload);

    expect(result).toEqual(entry);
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
  test("調査の全問で、盤面・数字の個数・数字の種類が調査の値と同じになること", () => {
    const features = researchCases.cases.map(({ board }) =>
      readShikakuEncodedBoardFeatures(board),
    );

    expect(features).toEqual(
      researchCases.cases.map(({ features: expected }) => expected),
    );
  });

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
