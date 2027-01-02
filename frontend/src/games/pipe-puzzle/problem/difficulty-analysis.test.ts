import { difficultyLevels } from "@/games/difficulty";
import {
  analyzePipePuzzleDifficulty,
  createPipePuzzleSolveWorkload,
  listPipePuzzleAnswerTurns,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
// docs/パズル/導入調査/パイプパズル/調査コード/pipe_puzzle_difficulty.expected.json から、突き合わせる項目だけを残したもの。
import researchCases from "@/games/pipe-puzzle/problem/generation/research-reading-cases.json";
import { decodePipePuzzleBoard } from "@/games/pipe-puzzle/problem/problem-pool";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";

function summarizeAnalysis(encodedPipes: string) {
  const analysis = analyzePipePuzzleDifficulty(
    decodePipePuzzleBoard(encodedPipes),
  );
  if (analysis.status !== "analyzed") {
    return analysis;
  }
  const { trace, features } = analysis;
  return {
    pipes: encodedPipes,
    answer: trace.answer.map((openings) => openings.toString(16)).join(""),
    edge: trace.edgePipeCount,
    neighbor: trace.neighborPipeCount,
    shape: trace.shapePipeCount,
    shapeReadings: trace.shapeReadingCount,
    steps: trace.stepCount,
    trials: trace.trials.map(({ stepCount, pipeCount }) => [
      stepCount,
      pipeCount,
    ]),
    blindSolveChance: features.blindSolveChance,
  };
}

describe("analyzePipePuzzleDifficulty", () => {
  test.each(difficultyLevels)(
    "調査でレベル $id とした全部の問題で、調査と同じ読みの道筋と、当てずっぽうで解ける見込みを返すこと",
    ({ id }) => {
      const cases = researchCases.filter(({ level }) => level === id);

      const analyses = cases.map(({ pipes }) => summarizeAnalysis(pipes));

      expect(analyses).toEqual(
        cases.map(({ level: _, blindSolveChance, ...expected }) => ({
          ...expected,
          blindSolveChance: expect.closeTo(blindSolveChance, 5),
        })),
      );
    },
  );

  const invalidCases = [
    ["つなぐ口が足りない盤", ["╶╴╷", "╶╴╵"], "no-solution"],
    ["つなぎ方が2通りある盤", ["╷┌┐╷", "└┤├┘", "╶┘└╴"], "multiple-solutions"],
  ] as const;

  test.each(invalidCases)("%sを、問題でないとすること", (_, rows, reason) => {
    const analysis = analyzePipePuzzleDifficulty(
      parsePipePuzzleGrid(rows).board,
    );

    expect(analysis).toEqual({ status: "invalid", reason });
  });
});

describe("createPipePuzzleSolveWorkload", () => {
  const { board, turns: answerTurns } = parsePipePuzzleGrid([
    "┌─╴",
    "├╴╷",
    "└─┘",
  ]);
  const analysis = analyzePipePuzzleDifficulty(board);
  const trace = {
    answer: analysis.status === "analyzed" ? analysis.trace.answer : [],
    trials: [
      { stepCount: 1, pipeCount: 2 },
      { stepCount: 2, pipeCount: 4 },
    ],
  };

  test("答えの向きを、回した回数で返すこと", () => {
    const turns = listPipePuzzleAnswerTurns(board, trace);

    expect(turns).toEqual(answerTurns);
  });

  test("右回りだけで答えの向きにする回数と、仮に向けた回ごとの本数を合計すること", () => {
    // 左上の曲がりは1回行き過ぎた向き、その右のまっすぐは1回手前の向きから始める。
    const initialTurns = answerTurns.with(0, 2).with(1, 0);

    const workload = createPipePuzzleSolveWorkload(board, initialTurns, trace);

    expect(workload).toEqual({ requiredTurnCount: 4, trialPipeCount: 6 });
  });
});
