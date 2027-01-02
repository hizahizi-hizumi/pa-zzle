import { difficultyLevels } from "@/games/difficulty";
import {
  assessPipePuzzleDifficulty,
  pipePuzzleBoardSizes,
  pipePuzzleLevelCombinations,
} from "@/games/pipe-puzzle/difficulty";
import { analyzePipePuzzleDifficulty } from "@/games/pipe-puzzle/problem/difficulty-analysis";
import {
  generatePipePuzzleProblem,
  isPipePuzzleReadingStable,
} from "@/games/pipe-puzzle/problem/generator";
import {
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleProblemIdentity,
} from "@/games/pipe-puzzle/problem/problem";
import {
  listPipePuzzlePoolEntries,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";

const identity: PipePuzzleProblemIdentity = {
  generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
  seed: "generator",
  conditions: { difficulty: "2", ...pipePuzzleBoardSizes["2"][0] },
};

describe("generatePipePuzzleProblem", () => {
  const generated = generatePipePuzzleProblem(identity);

  test("狙ったレベルに分類される、条件どおりの大きさの問題を作ること", () => {
    const assessment =
      generated.status === "generated"
        ? assessPipePuzzleDifficulty(
            analyzePipePuzzleDifficulty(generated.problem.board),
          )
        : null;

    expect(generated).toMatchObject({
      problem: { board: pipePuzzleBoardSizes["2"][0] },
    });
    expect(assessment).toMatchObject({ status: "classified", difficulty: "2" });
  });

  test("同じ identity から同じ問題を作ること", () => {
    const regenerated = generatePipePuzzleProblem(identity);

    expect(regenerated).toEqual(generated);
  });

  test.each(difficultyLevels)(
    "レベル $id の問題集の問題を、identity から作り直せること",
    ({ id }) => {
      const pooled = toPipePuzzlePooledProblem(
        listPipePuzzlePoolEntries(id)[0]!,
        id,
      );

      const result = generatePipePuzzleProblem(pooled.identity);

      expect(result).toMatchObject({ status: "generated", ...pooled });
    },
  );

  test("マスの数の30倍の盤を読んでもレベルに届かない木は、打ち切ること", () => {
    const result = generatePipePuzzleProblem({
      ...identity,
      seed: "0",
      conditions: { difficulty: "5", columns: 5, rows: 5 },
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "candidate-limit",
      candidateCount: 750,
    });
  });

  test("知らない版の identity を拒むこと", () => {
    const act = () =>
      generatePipePuzzleProblem({
        ...identity,
        generatorVersion: "unknown",
      } as never);

    expect(act).toThrow("Unsupported Pipe Puzzle generator version");
  });
});

describe("isPipePuzzleReadingStable", () => {
  const { board } = toPipePuzzlePooledProblem(
    listPipePuzzlePoolEntries("3")[0]!,
    "3",
  ).problem;
  const cases = [
    ["3", true],
    ["2", false],
  ] as const;

  test.each(cases)(
    "レベル 3 の問題を、レベル %s の読みで解けるかを %s と答えること",
    (level, expected) => {
      const stable = isPipePuzzleReadingStable(
        board,
        pipePuzzleLevelCombinations[level],
      );

      expect(stable).toBe(expected);
    },
  );
});
