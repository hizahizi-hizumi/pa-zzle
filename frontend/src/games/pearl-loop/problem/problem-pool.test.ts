import { difficultyLevels } from "@/games/difficulty";
import { assessPearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  analyzePearlLoopDifficulty,
  createPearlLoopPlayWorkload,
} from "@/games/pearl-loop/problem/difficulty-analysis";
import { hasEdge } from "@/games/pearl-loop/problem/generation/edge-set";
import { findSolutionByReading } from "@/games/pearl-loop/problem/generation/human-solver";
import { createReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import { PEARL_LOOP_GENERATOR_VERSION } from "@/games/pearl-loop/problem/problem";
import {
  findPearlLoopPoolEntry,
  findPearlLoopPoolProblemFeatures,
  getPearlLoopPoolEntryFeatures,
  listPearlLoopPoolEntries,
  listPearlLoopPoolProblemIds,
  type PearlLoopProblemPoolEntry,
  pearlLoopProblemFeatureAxes,
  toPearlLoopPooledProblem,
  toPearlLoopPoolIdentity,
} from "@/games/pearl-loop/problem/problem-pool";
import researchFeatures from "@/games/pearl-loop/problem/research-feature-cases.json";
import { formatPearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { isPearlLoopSolved } from "@/games/pearl-loop/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

const entry = [
  10000000,
  6,
  "......BW..B........WW...W.WW........",
  22,
  7,
  0,
  0,
] as const satisfies PearlLoopProblemPoolEntry;

describe("問題集", () => {
  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listPearlLoopPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });

  test("どのレベルも500問あること", () => {
    const counts = difficulties.map(
      (difficulty) => listPearlLoopPoolEntries(difficulty).length,
    );

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("レベルごとに、決めた2つの広さの盤面だけがあり、上のレベルほど狭くならないこと", () => {
    const sizes = difficulties.map((difficulty) => [
      ...new Set(
        listPearlLoopPoolEntries(difficulty).map((pooledEntry) => {
          const { columns, rows } =
            toPearlLoopPoolIdentity(pooledEntry).conditions;
          return `${columns}×${rows}`;
        }),
      ),
    ]);

    expect(sizes.map((labels) => labels.sort())).toEqual([
      ["6×6", "6×8"],
      ["6×8", "7×8"],
      ["7×8", "8×8"],
      ["8×8", "8×9"],
      ["8×10", "8×9"],
    ]);
  });

  test("全問題が、白と黒の真珠を2つ以上ずつ持つこと", () => {
    const lacking = difficulties
      .flatMap(listPearlLoopPoolEntries)
      .filter(([, , encodedPearls]) =>
        ["W", "B"].some((color) => encodedPearls.split(color).length < 3),
      );

    expect(lacking).toEqual([]);
  });

  test.each(difficulties)(
    "レベル %s の先頭の問題が、読んで求めた答えの糸でクリアになり、分類と作業の量も合うこと",
    (difficulty) => {
      const [first = entry] = listPearlLoopPoolEntries(difficulty);
      const { problem, workload } = toPearlLoopPooledProblem(first);
      const solution = findSolutionByReading(createReadingBoard(problem.board));
      const edgeStates = createEmptyPearlLoopEdgeStates(problem.board).map(
        (_, edge) =>
          solution && hasEdge(solution, edge) ? ("thread" as const) : null,
      );

      const solved = isPearlLoopSolved(problem.board, edgeStates);
      const analysis = analyzePearlLoopDifficulty(problem);
      const assessment = assessPearlLoopDifficulty(analysis);

      expect(solved).toBe(true);
      expect(edgeStates.filter((state) => state === "thread")).toHaveLength(
        workload.threadCount,
      );
      expect(
        analysis.status === "analyzed" && createPearlLoopPlayWorkload(analysis),
      ).toEqual(workload);
      expect(assessment).toMatchObject({ status: "classified", difficulty });
    },
  );
});

describe("toPearlLoopPooledProblem", () => {
  test("つないだ文字列を横の数で折って盤面にし、identity と作業の量を添えること", () => {
    const { problem, identity, workload } = toPearlLoopPooledProblem(entry);

    expect(formatPearlLoopBoard(problem.board)).toEqual([
      "......",
      "BW..B.",
      "......",
      ".WW...",
      "W.WW..",
      "......",
    ]);
    expect(identity).toEqual({
      generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
      seed: "10000000",
      conditions: { columns: 6, rows: 6 },
    });
    expect(workload).toEqual({
      threadCount: 22,
      pearlCount: 8,
      roundCount: 7,
      stallCount: 0,
      lookaheadCount: 0,
    });
  });

  test("横の数で割り切れない文字列を拒否すること", () => {
    const act = () =>
      toPearlLoopPooledProblem([10000000, 5, "W......", 4, 1, 0, 0]);

    expect(act).toThrow(RangeError);
  });
});

describe("findPearlLoopPoolEntry", () => {
  const [pooledEntry = entry] = listPearlLoopPoolEntries("1");
  const identity = toPearlLoopPoolIdentity(pooledEntry);

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = findPearlLoopPoolEntry(identity);

    expect(result).toBe(pooledEntry);
  });

  test("盤面の広さが違う identity からは引かないこと", () => {
    const result = findPearlLoopPoolEntry({
      ...identity,
      conditions: { columns: 8, rows: 10 },
    });

    expect(result).toBeNull();
  });
});

describe("findPearlLoopPoolProblemFeatures", () => {
  const [pooledEntry = entry] = listPearlLoopPoolEntries("1");
  const [problemId = ""] = listPearlLoopPoolProblemIds("1");
  const { board } = toPearlLoopPooledProblem(pooledEntry).problem;

  test("盤面の行と列の数と、黒い真珠の数を返すこと", () => {
    const features = findPearlLoopPoolProblemFeatures("1", problemId);

    expect(features).toEqual({
      columns: board.columns,
      rows: board.rows,
      blackPearlCount: board.pearls.filter((pearl) => pearl === "black").length,
    });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findPearlLoopPoolProblemFeatures("2", problemId);

    expect(features).toBeNull();
  });
});

// research-feature-cases.json は、docs/パズル/導入調査/ましゅ/調査コード/pearl_loop_zukan.expected.json から、突き合わせる項目だけを残したもの。
describe("pearlLoopProblemFeatureAxes", () => {
  test.each(researchFeatures.cases)(
    "$name の盤面の広さと黒い真珠の数を、調査の期待値と同じにすること",
    ({ rows, board: [rowCount, columnCount], black }) => {
      const features = getPearlLoopPoolEntryFeatures([
        10000000,
        rows[0]?.length ?? 0,
        rows.join(""),
        0,
        0,
        0,
        0,
      ]);

      const values = pearlLoopProblemFeatureAxes.map(({ getValue }) =>
        getValue(features),
      );

      expect(values).toEqual([
        { kind: "board-size", rows: rowCount, columns: columnCount },
        { kind: "count", count: black },
      ]);
    },
  );
});
