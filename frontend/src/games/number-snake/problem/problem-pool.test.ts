import { difficultyLevels } from "@/games/difficulty";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";
import {
  decodeNumberSnakePoolProblem,
  findNumberSnakePoolProblemFeatures,
  listNumberSnakePoolEntries,
  listNumberSnakePoolProblemIds,
  readNumberSnakeEncodedPathFeatures,
  toNumberSnakePooledProblem,
  toNumberSnakePoolIdentity,
} from "@/games/number-snake/problem/problem-pool";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listNumberSnakePoolEntries(difficulty).map((entry) =>
      toNumberSnakePooledProblem(entry, difficulty),
    ),
  );

  test("どのレベルにも問題があること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts.every((count) => count > 0)).toBe(true);
  });

  test("盤面の一辺が、レベルごとに決めた範囲にあること", () => {
    const sizes = pooledByDifficulty.map((pooled) =>
      pooled.map(({ problem }) => problem.board.size),
    );
    const allowed = [[5], [5, 6], [6, 7], [7, 8], [8]];

    expect(
      sizes.every((levelSizes, level) =>
        levelSizes.every((size) => allowed[level]?.includes(size)),
      ),
    ).toBe(true);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listNumberSnakePoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("decodeNumberSnakePoolProblem", () => {
  test("始めのマスと向きから道をたどり、大文字の向きで着いた数字だけを見せること", () => {
    const { board } = decodeNumberSnakePoolProblem("00daCeEghE");

    expect(board).toEqual(parseNumberSnakeBoard(["1 . 4", ". . .", "9 . 6"]));
  });

  const invalidCases = [
    ["盤面の外へ出る", "00aCcEggEccC"],
    ["同じマスを2度通る", "00cGcEgeccC"],
    ["知らない向きのある", "00cxEggecC"],
  ] as const;

  test.each(invalidCases)("%s道を拒否すること", (_, encodedPath) => {
    const act = () => decodeNumberSnakePoolProblem(encodedPath);

    expect(act).toThrow(RangeError);
  });
});

const entry = [
  9,
  4,
  "02CcceEFEDgbahAGFchhGeCFdcHFEeBEbdGbA",
  2,
  1,
  3,
  5,
] as const;

describe("toNumberSnakePoolIdentity", () => {
  test("候補番号を seed にし、レベルごとの条件の番号から生成条件を引くこと", () => {
    const identity = toNumberSnakePoolIdentity(entry, "2");

    expect(identity).toEqual({
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: "9",
      conditions: { size: 6, keepRatio: 0.55, hiddenRunLimit: 5 },
    });
  });
});

describe("toNumberSnakePooledProblem", () => {
  test("置く数字の数を盤面から数え、読みの量を問題集の値から作業の量にすること", () => {
    const { workload } = toNumberSnakePooledProblem(entry, "2");

    expect(workload).toEqual({
      hiddenNumberCount: 17,
      cellReadingCount: 2,
      immediateContradictionCount: 1,
      lookaheadCount: 3,
      heldNumberCount: 5,
    });
  });
});

describe("readNumberSnakeEncodedPathFeatures", () => {
  test("一辺・見えている数字の数・続けて見えない数字の最長を数えること", () => {
    const features = readNumberSnakeEncodedPathFeatures("00daCeEghE");

    expect(features).toEqual({
      size: 3,
      givenCount: 4,
      longestHiddenRunLength: 2,
    });
  });
});

describe("findNumberSnakePoolProblemFeatures", () => {
  const [problemId = ""] = listNumberSnakePoolProblemIds("1");
  const cases = [
    ["その難易度の問題 ID から特徴を引く", "1", problemId, true],
    ["別の難易度の問題 ID には null を返す", "2", problemId, false],
  ] as const;

  test.each(cases)("%sこと", (_, difficulty, id, found) => {
    const features = findNumberSnakePoolProblemFeatures(difficulty, id);

    expect(features !== null).toBe(found);
  });
});
