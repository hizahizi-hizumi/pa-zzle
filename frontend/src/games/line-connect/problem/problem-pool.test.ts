import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import {
  findLineConnectPoolEntry,
  findLineConnectPoolProblemFeatures,
  listLineConnectPoolEntries,
  listLineConnectPoolProblemIds,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";

const solutions: Readonly<
  Record<DifficultyLevel, readonly (readonly number[])[]>
> = {
  "1": [
    [0, 5, 10, 15, 16, 21, 20, 25, 26],
    [1, 2, 3, 4, 9],
    [11, 6, 7, 8, 13, 14, 19],
    [12, 17, 18, 23, 24, 29, 28, 27, 22],
  ],
  "2": [
    [2, 1, 0, 6, 12, 13, 19, 25],
    [7, 8, 14, 15, 21, 27, 33, 34, 40, 46, 45, 39, 38],
    [10, 9, 3, 4, 5, 11, 17, 23],
    [16, 22, 28, 29, 35, 41, 47],
    [18, 24, 30, 36, 42],
    [20, 26, 32, 31, 37, 43, 44],
  ],
  "3": [
    [4, 3, 2, 9, 8, 1, 0, 7, 14, 15],
    [5, 6, 13, 20, 27, 34],
    [11, 10, 17, 16, 23, 22, 21, 28, 35, 36],
    [12, 19, 26, 33, 40, 41, 48, 55, 54, 53, 52, 51, 44, 43, 42, 49, 50],
    [18, 25, 24, 31, 32, 39, 46, 47],
    [29, 30, 37, 38, 45],
  ],
  "4": [
    [1, 0, 8, 9, 17, 25, 26],
    [2, 10, 18, 19, 27, 35, 34],
    [5, 4, 3, 11],
    [16, 24, 32, 33, 41, 40],
    [20, 12, 13, 14, 6, 7, 15, 23, 31],
    [21, 22, 30, 38, 39, 47],
    [28, 36, 44, 43, 42, 50, 51, 59, 67, 66, 58, 57, 65, 64, 56, 48, 49],
    [29, 37, 45, 46, 54, 55, 63, 71, 70, 62, 61, 53, 52, 60, 68, 69],
  ],
  "5": [
    [6, 7, 15],
    [10, 11, 19, 27, 35, 43],
    [12, 20, 21, 29, 30, 38, 46, 45, 44, 52, 51],
    [
      18, 26, 34, 33, 32, 40, 48, 49, 57, 65, 66, 67, 75, 76, 77, 78, 79, 71,
      70,
    ],
    [25, 24, 16, 17, 9, 8, 0, 1, 2, 3, 4, 5, 13, 14, 22, 23, 31, 39, 47],
    [28, 36, 37],
    [41, 42, 50, 58, 59, 60, 68, 69],
    [53, 61, 62, 54, 55, 63],
    [56, 64, 72, 73, 74],
  ],
};

describe("toLineConnectPooledProblem", () => {
  test.each(difficultyLevels.map(({ id }) => id))(
    "レベル %s の問題が、答えの線で決まりを全部満たすこと",
    (difficulty) => {
      const [entry] = listLineConnectPoolEntries(difficulty);
      const { problem } = toLineConnectPooledProblem(entry!);
      const solved = isLineConnectSolved(
        problem.board,
        solutions[difficulty].map(createConnectedLineConnectLine),
      );

      expect(solved).toBe(true);
    },
  );

  test("盤面から identity の条件と作業の量を求めること", () => {
    const [entry] = listLineConnectPoolEntries("4");
    const { identity, workload } = toLineConnectPooledProblem(entry!);

    expect(identity.conditions).toEqual({ width: 8, height: 9, lineCount: 8 });
    expect(workload).toEqual({
      cellCount: 72,
      lineCount: 8,
      readingCount: 4,
      lookaheadCount: 1,
    });
  });
});

describe("findLineConnectPoolEntry", () => {
  const [entry] = listLineConnectPoolEntries("2");
  const { identity } = toLineConnectPooledProblem(entry!);

  test("identity から同じ問題を引くこと", () => {
    const found = findLineConnectPoolEntry(identity);

    expect(found).toBe(entry);
  });

  const unknownCases = [
    [
      "問題集と版の違う identity",
      { ...identity, generatorVersion: "0" } as never,
    ],
    ["seed の違う identity", { ...identity, seed: "unknown" }],
    [
      "条件の違う identity",
      { ...identity, conditions: { ...identity.conditions, lineCount: 5 } },
    ],
  ] as const;

  test.each(unknownCases)("%sでは引けないこと", (_, unknownIdentity) => {
    const found = findLineConnectPoolEntry(unknownIdentity);

    expect(found).toBeNull();
  });
});

describe("findLineConnectPoolProblemFeatures", () => {
  test("盤面の行と列・線の数・いちばん外側の丸の数を返すこと", () => {
    const [problemId] = listLineConnectPoolProblemIds("1");
    const features = findLineConnectPoolProblemFeatures("1", problemId!);

    expect(features).toEqual({
      rows: 6,
      columns: 5,
      lineCount: 4,
      outerTerminalCount: 5,
    });
  });

  test("問題集に無い ID には null を返すこと", () => {
    const features = findLineConnectPoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
