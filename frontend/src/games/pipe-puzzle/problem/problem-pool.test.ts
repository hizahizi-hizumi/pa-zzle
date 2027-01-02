import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessPipePuzzleDifficulty,
  pipePuzzleBoardSizes,
} from "@/games/pipe-puzzle/difficulty";
import {
  analyzePipePuzzleDifficulty,
  createPipePuzzleSolveWorkload,
  listPipePuzzleAnswerTurns,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
import { PIPE_PUZZLE_GENERATOR_VERSION } from "@/games/pipe-puzzle/problem/problem";
import {
  decodePipePuzzleBoard,
  encodePipePuzzleBoard,
  findPipePuzzlePoolProblemFeatures,
  listPipePuzzlePoolEntries,
  listPipePuzzlePoolProblemIds,
  readPipePuzzleProblemFeatures,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listPipePuzzlePoolEntries(id).map((entry) =>
    toPipePuzzlePooledProblem(entry, id),
  ),
);

describe("toPipePuzzlePooledProblem", () => {
  test("種類の並びから盤を読み、identity に狙ったレベルと大きさを入れること", () => {
    const { problem, identity, workload } = toPipePuzzlePooledProblem(
      ["12", "ecsce/ctcee/ccctc/etccc/essce", 40, 6],
      "3",
    );

    expect(problem.board).toMatchObject({ columns: 5, rows: 5 });
    expect(problem.board.pipes.slice(0, 6)).toEqual([
      "end",
      "curve",
      "straight",
      "curve",
      "end",
      "curve",
    ]);
    expect(identity).toEqual({
      generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
      seed: "12",
      conditions: { difficulty: "3", columns: 5, rows: 5 },
    });
    expect(workload).toEqual({ requiredTurnCount: 40, trialPipeCount: 6 });
  });
});

describe("listPipePuzzlePoolEntries", () => {
  test.each(difficultyLevels)(
    "レベル $id の500問を、そのレベルの盤の大きさごとに同じ数ずつ持つこと",
    ({ id }) => {
      const sizes = listPipePuzzlePoolEntries(id).map(
        (entry) => toPipePuzzlePooledProblem(entry, id).identity.conditions,
      );

      const counts = pipePuzzleBoardSizes[id].map(
        ({ columns, rows }) =>
          sizes.filter((size) => size.columns === columns && size.rows === rows)
            .length,
      );

      expect(sizes).toHaveLength(500);
      expect(counts.reduce((total, count) => total + count, 0)).toBe(500);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    },
  );

  // 全問は問題集の生成スクリプトの --verify で確かめる。
  const firstProblems = difficultyLevels.flatMap(({ id }) =>
    listPipePuzzlePoolEntries(id)
      .slice(0, 3)
      .map((entry) => ({ difficulty: id, seed: entry[0], entry })),
  );

  test.each(firstProblems)(
    "レベル $difficulty の問題（$seed）が、そのレベルに分類され、必要な回数だけ回すと全部に水が届くこと",
    ({ difficulty, entry }) => {
      const { problem, workload } = toPipePuzzlePooledProblem(
        entry,
        difficulty,
      );
      const { board, initialTurns } = problem;
      const analysis = analyzePipePuzzleDifficulty(board);
      const trace =
        analysis.status === "analyzed"
          ? analysis.trace
          : { answer: [], trials: [] };

      const assessment = assessPipePuzzleDifficulty(analysis);
      const solved = isPipePuzzleSolved(
        board,
        listPipePuzzleAnswerTurns(board, trace),
      );
      const recountedWorkload = createPipePuzzleSolveWorkload(
        board,
        initialTurns,
        trace,
      );

      expect(assessment).toMatchObject({ status: "classified", difficulty });
      expect(solved).toBe(true);
      expect(recountedWorkload).toEqual(workload);
    },
  );
});

describe("encodePipePuzzleBoard", () => {
  test("読んだ盤を、元の並びに書き戻すこと", () => {
    const encodedPipes = "ecsc/tees/eete";

    const encoded = encodePipePuzzleBoard(decodePipePuzzleBoard(encodedPipes));

    expect(encoded).toBe(encodedPipes);
  });
});

describe("decodePipePuzzleBoard", () => {
  const invalidPipes = [
    ["空の", ""],
    ["行の長さが違う", "ec/e"],
    ["知らない文字のある", "ex/ee"],
  ] as const;

  test.each(invalidPipes)("%s並びを拒否すること", (_, encodedPipes) => {
    const act = () => decodePipePuzzleBoard(encodedPipes);

    expect(act).toThrow("Invalid Pipe Puzzle pipes");
  });
});

describe("readPipePuzzleProblemFeatures", () => {
  test("盤面の大きさ・まっすぐの数・四隅にある行き止まりの数を数えること", () => {
    const features = readPipePuzzleProblemFeatures(
      decodePipePuzzleBoard("essc/tees/eete"),
    );

    expect(features).toEqual({
      rows: 3,
      columns: 4,
      straightCount: 3,
      cornerEndCount: 3,
    });
  });
});

describe("findPipePuzzlePoolProblemFeatures", () => {
  const [{ problem, identity }] = pooledProblems as [
    (typeof pooledProblems)[number],
  ];
  const problemId = createProblemId(identity);

  test("その ID の問題の特徴を返すこと", () => {
    const features = findPipePuzzlePoolProblemFeatures("1", problemId);

    expect(features).toEqual(readPipePuzzleProblemFeatures(problem.board));
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findPipePuzzlePoolProblemFeatures(difficulty, unknownId);

      expect(features).toBeNull();
    },
  );
});

describe("listPipePuzzlePoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listPipePuzzlePoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
