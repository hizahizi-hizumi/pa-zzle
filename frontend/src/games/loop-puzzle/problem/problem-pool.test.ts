import { difficultyLevels } from "@/games/difficulty";
import { loopPuzzleLevelRequirements } from "@/games/loop-puzzle/difficulty";
import { LOOP_PUZZLE_GENERATOR_VERSION } from "@/games/loop-puzzle/problem/problem";
import {
  findLoopPuzzlePoolEntry,
  findLoopPuzzlePoolProblemFeatures,
  type LoopPuzzleProblemPoolEntry,
  listLoopPuzzlePoolEntries,
  listLoopPuzzlePoolProblemIds,
  readLoopPuzzleEncodedCluesFeatures,
  toLoopPuzzlePoolEntry,
  toLoopPuzzlePooledProblem,
  toLoopPuzzlePoolIdentity,
} from "@/games/loop-puzzle/problem/problem-pool";
import featureReference from "@/games/loop-puzzle/problem/research-feature-reference.json";
import { formatLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

const difficulties = difficultyLevels.map(({ id }) => id);

const entry = [
  1000000,
  45,
  "d",
  45,
  5,
  ".332.....3.3.13.32...20.01.0..",
  30,
  1,
  2,
] as const satisfies LoopPuzzleProblemPoolEntry;

describe("問題集", () => {
  const pooledByLevel = difficulties.map((difficulty) =>
    listLoopPuzzlePoolEntries(difficulty).map(toLoopPuzzlePooledProblem),
  );

  test("どのレベルも500問あること", () => {
    const counts = pooledByLevel.map((pooled) => pooled.length);

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("どの問題も、そのレベルの広さで、生成条件のとおりの盤面であること", () => {
    const mismatched = difficulties.flatMap((difficulty, level) => {
      const { boardSizes } = loopPuzzleLevelRequirements[difficulty];
      return (pooledByLevel[level] ?? []).filter(
        ({ problem: { board }, identity: { conditions } }) =>
          board.columns !== conditions.columns ||
          board.rows !== conditions.rows ||
          !boardSizes.some(
            ({ columns, rows }) =>
              columns === board.columns && rows === board.rows,
          ),
      );
    });

    expect(mismatched).toEqual([]);
  });

  test("どのレベルにも、そのレベルの広さが1割以上ずつあること", () => {
    const shares = difficulties.flatMap((difficulty, level) =>
      loopPuzzleLevelRequirements[difficulty].boardSizes.map(
        ({ columns, rows }) =>
          (pooledByLevel[level] ?? []).filter(
            ({ problem: { board } }) =>
              board.columns === columns && board.rows === rows,
          ).length / 500,
      ),
    );

    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.1);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listLoopPuzzlePoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("toLoopPuzzlePoolIdentity", () => {
  test("候補番号を seed にし、百分率と1文字表記から生成条件を戻すこと", () => {
    const identity = toLoopPuzzlePoolIdentity(entry);

    expect(identity).toEqual({
      generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
      seed: "1000000",
      conditions: {
        columns: 5,
        rows: 6,
        enclosedRatio: 0.45,
        clueRemovalCheck: "clue-and-dot",
        clueRatio: 0.45,
      },
    });
  });
});

describe("toLoopPuzzlePooledProblem", () => {
  const pooled = toLoopPuzzlePooledProblem(entry);

  test("つないだ文字列を横の数で折って盤面にし、作業の量を添えること", () => {
    const { workload } = pooled;
    const rows = formatLoopPuzzleBoard(pooled.problem.board);

    expect(rows).toEqual([
      ".332.",
      "....3",
      ".3.13",
      ".32..",
      ".20.0",
      "1.0..",
    ]);
    expect(workload).toEqual({
      lineCount: 30,
      basicStallCount: 1,
      lookaheadStallCount: 2,
    });
  });

  test("toLoopPuzzlePoolEntry で同じ項目へ戻すこと", () => {
    const result = toLoopPuzzlePoolEntry(
      pooled.identity,
      pooled.problem.board,
      pooled.workload,
    );

    expect(result).toEqual(entry);
  });

  test("横の数で割り切れない文字列を拒否すること", () => {
    const act = () =>
      toLoopPuzzlePooledProblem([1000000, 45, "d", 45, 5, "3.....", 4, 0, 0]);

    expect(act).toThrow(RangeError);
  });
});

describe("findLoopPuzzlePoolEntry", () => {
  const pooledEntry = listLoopPuzzlePoolEntries("1")[0] ?? entry;
  const identity = toLoopPuzzlePoolIdentity(pooledEntry);

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = findLoopPuzzlePoolEntry(identity);

    expect(result).toBe(pooledEntry);
  });

  test("生成条件が違う identity からは引かないこと", () => {
    const result = findLoopPuzzlePoolEntry({
      ...identity,
      conditions: { ...identity.conditions, enclosedRatio: 0.65 },
    });

    expect(result).toBeNull();
  });
});

describe("findLoopPuzzlePoolProblemFeatures", () => {
  const [pooledEntry = entry] = listLoopPuzzlePoolEntries("1");
  const [problemId = ""] = listLoopPuzzlePoolProblemIds("1");
  const { board } = toLoopPuzzlePooledProblem(pooledEntry).problem;

  test("盤面の行と列の数と、3 の数を返すこと", () => {
    const features = findLoopPuzzlePoolProblemFeatures("1", problemId);

    expect(features).toEqual({
      columns: board.columns,
      rows: board.rows,
      threeCount: board.clues.filter((clue) => clue === 3).length,
    });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findLoopPuzzlePoolProblemFeatures("2", problemId);

    expect(features).toBeNull();
  });
});

describe("readLoopPuzzleEncodedCluesFeatures", () => {
  test.each(featureReference.cases)(
    "調査の期待値の $source の盤面で、広さと 3 の数が調査と一致すること",
    ({ rows, rowCount, columnCount, threeCount }) => {
      const features = readLoopPuzzleEncodedCluesFeatures(
        columnCount,
        rows.join(""),
      );

      expect(features).toEqual({
        columns: columnCount,
        rows: rowCount,
        threeCount,
      });
    },
  );
});
