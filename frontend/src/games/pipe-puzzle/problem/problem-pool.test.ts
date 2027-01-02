import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import {
  decodePipePuzzleBoard,
  findPipePuzzlePoolProblemFeatures,
  listPipePuzzlePoolEntries,
  listPipePuzzlePoolProblemIds,
  readPipePuzzleProblemFeatures,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";
import { createUnlockedPipePuzzleState } from "@/games/pipe-puzzle/puzzle/board";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { turnPipePuzzlePipe } from "@/games/pipe-puzzle/puzzle/transitions";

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
      generatorVersion: "1",
      seed: "12",
      conditions: { difficulty: "3", columns: 5, rows: 5 },
    });
    expect(workload).toEqual({ requiredTurnCount: 40, trialPipeCount: 6 });
  });

  /** 各マスの答えの向き。問題集は答えを持たないので、ここに置く。 */
  const answers: [PipePuzzleDifficulty, string][] = [
    ["1", "1211213320021321331311133"],
    ["2", "2213113020200300002031311302030012011201331133313"],
    ["3", "122111220320130320322120320300120322020120020000300312030113003"],
    ["4", "2131111202120200001333201322220202002020002133020202113213130030"],
    ["5", "1132131302133132032213122130322001111330121201300013111311311303"],
  ];

  test.each(answers)(
    "レベル %s の問題を、必要な回数だけ回すと、全部に水が届く答えの向きになること",
    (difficulty, answer) => {
      const [entry] = listPipePuzzlePoolEntries(difficulty);
      const { problem, workload } = toPipePuzzlePooledProblem(
        entry!,
        difficulty,
      );
      let state = createUnlockedPipePuzzleState(problem.initialTurns);
      let turnCount = 0;
      Array.from(answer, Number).forEach((answerTurn, cellIndex) => {
        while (state.turns[cellIndex] !== answerTurn) {
          state = turnPipePuzzlePipe(problem.board, state, cellIndex);
          turnCount += 1;
        }
      });

      const solved = isPipePuzzleSolved(problem.board, state.turns);

      expect(solved).toBe(true);
      expect(turnCount).toBe(workload.requiredTurnCount);
    },
  );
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
