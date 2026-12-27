import { difficultyLevels } from "@/games/difficulty";
import {
  assessLineConnectDifficulty,
  listLineConnectGenerationConditions,
} from "@/games/line-connect/difficulty";
import {
  analyzeLineConnectDifficulty,
  createLineConnectSolveWorkload,
} from "@/games/line-connect/problem/difficulty-analysis";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectIdentifiedProblem,
} from "@/games/line-connect/problem/problem";
import {
  findLineConnectPoolEntry,
  findLineConnectPoolProblemFeatures,
  getLineConnectProblemFeatures,
  listLineConnectPoolEntries,
  listLineConnectPoolProblemIds,
  toLineConnectPoolEntry,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";

const difficultyIds = difficultyLevels.map(({ id }) => id);

describe("listLineConnectPoolEntries", () => {
  const firstProblems = difficultyIds.map((difficulty) => ({
    difficulty,
    ...toLineConnectPooledProblem(listLineConnectPoolEntries(difficulty)[0]!),
  }));

  test.each(difficultyIds)(
    "レベル %s の500問を、ちがう問題 ID で持つこと",
    (difficulty) => {
      const problemIds = listLineConnectPoolProblemIds(difficulty);

      expect(problemIds).toHaveLength(500);
      expect(new Set(problemIds).size).toBe(500);
    },
  );

  test.each(difficultyIds)(
    "レベル %s の問題が、そのレベルの生成条件で作られていること",
    (difficulty) => {
      const conditions = listLineConnectPoolEntries(difficulty).map(
        (entry) => toLineConnectPooledProblem(entry).identity.conditions,
      );

      const usedConditions = [
        ...new Set(conditions.map((used) => JSON.stringify(used, sortedKeys))),
      ];

      expect(usedConditions.toSorted()).toEqual(
        listLineConnectGenerationConditions(difficulty)
          .map((listed) => JSON.stringify(listed, sortedKeys))
          .toSorted(),
      );
    },
  );

  // 全問は問題集の生成スクリプトの --verify で確かめる。
  test.each(firstProblems)(
    "レベル $difficulty の問題が、そのレベルに分類され、読んで解いた線で決まりを満たすこと",
    ({ difficulty, problem, workload }) => {
      const analysis = analyzeLineConnectDifficulty(problem);
      const assessment = assessLineConnectDifficulty(analysis);
      const solved = analysis.status === "analyzed" && {
        workload: createLineConnectSolveWorkload(analysis),
        isSolved: isLineConnectSolved(
          problem.board,
          analysis.lines.map(createConnectedLineConnectLine),
        ),
      };

      expect(assessment).toMatchObject({ status: "classified", difficulty });
      expect(solved).toEqual({ workload, isSolved: true });
    },
  );
});

const sortedKeys = [
  "width",
  "height",
  "lineCount",
  "readingDepthLimit",
  "deepeningStepCount",
];

const board = parseLineConnectBoard([
  "AB...",
  "....B",
  ".CD..",
  "....C",
  "..D..",
  ".A...",
]);

describe("toLineConnectPoolEntry", () => {
  test("問題と作業の量を、問題集の1問と相互に変換すること", () => {
    const identified: LineConnectIdentifiedProblem = {
      problem: { board },
      identity: {
        generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
        seed: "seed",
        conditions: {
          width: 5,
          height: 6,
          lineCount: 4,
          readingDepthLimit: 4,
          deepeningStepCount: 60,
        },
      },
    };
    const workload = {
      cellCount: 30,
      lineCount: 4,
      readingCount: 3,
      lookaheadCount: 1,
    };

    const entry = toLineConnectPoolEntry(identified, workload);

    expect(entry).toEqual([
      "seed",
      "AB.../....B/.CD../....C/..D../.A...",
      4,
      60,
      3,
      1,
    ]);
    expect(toLineConnectPooledProblem(entry)).toEqual({
      ...identified,
      workload,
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
      {
        ...identity,
        conditions: {
          ...identity.conditions,
          readingDepthLimit: identity.conditions.readingDepthLimit + 1,
        },
      },
    ],
  ] as const;

  test.each(unknownCases)("%sでは引けないこと", (_, unknownIdentity) => {
    const found = findLineConnectPoolEntry(unknownIdentity);

    expect(found).toBeNull();
  });
});

describe("getLineConnectProblemFeatures", () => {
  test("盤面の行と列・線の数・四隅の丸の数を返すこと", () => {
    const features = getLineConnectProblemFeatures(board);

    expect(features).toEqual({
      rows: 6,
      columns: 5,
      lineCount: 4,
      cornerTerminalCount: 1,
    });
  });
});

describe("findLineConnectPoolProblemFeatures", () => {
  test("問題集の問題の特徴を返すこと", () => {
    const [entry] = listLineConnectPoolEntries("1");
    const [problemId] = listLineConnectPoolProblemIds("1");
    const { problem } = toLineConnectPooledProblem(entry!);

    const features = findLineConnectPoolProblemFeatures("1", problemId!);

    expect(features).toEqual(getLineConnectProblemFeatures(problem.board));
  });

  test("問題集に無い ID には null を返すこと", () => {
    const features = findLineConnectPoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
