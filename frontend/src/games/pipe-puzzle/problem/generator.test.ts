import { difficultyLevels } from "@/games/difficulty";
import {
  assessPipePuzzleDifficulty,
  pipePuzzleBoardSizes,
  pipePuzzleLevelCombinations,
} from "@/games/pipe-puzzle/difficulty";
import { analyzePipePuzzleDifficulty } from "@/games/pipe-puzzle/problem/difficulty-analysis";
import { solvePipePuzzleAsHuman } from "@/games/pipe-puzzle/problem/generation/human-solver";
import {
  findLevelChangingVariants,
  generatePipePuzzleProblem,
  type PipePuzzleReadingVariant,
} from "@/games/pipe-puzzle/problem/generator";
import {
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleProblemIdentity,
} from "@/games/pipe-puzzle/problem/problem";
import {
  decodePipePuzzleBoard,
  listPipePuzzlePoolEntries,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";

const identity: PipePuzzleProblemIdentity = {
  generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
  seed: "sample",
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
      unstableCounts: {
        orientation: 0,
        "one-by-one": 0,
        "fewest-pipes": 0,
        counting: 0,
      },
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

describe("findLevelChangingVariants", () => {
  function findVariants(
    encodedPipes: string,
    level: "3" | "4",
  ): readonly PipePuzzleReadingVariant[] {
    const board = decodePipePuzzleBoard(encodedPipes);
    const solve = solvePipePuzzleAsHuman(board);
    return findLevelChangingVariants(
      board,
      solve.status === "solved" ? solve.answer : [],
      pipePuzzleLevelCombinations[level],
    );
  }

  test.each(["3", "4"] as const)(
    "レベル %s の問題集の問題は、どの読み方でもレベルが変わらないこと",
    (level) => {
      const variants = findVariants(
        listPipePuzzlePoolEntries(level)[0]![1],
        level,
      );

      expect(variants).toEqual([]);
    },
  );

  const changingCases = [
    [
      "回すか裏返すと、仮に向ける順が変わる盤",
      "csceeec/cettttc/ectcete/ctesctc/eccttse/eesccte/cteetce/ctectcs/csstecc",
      "4",
      "orientation",
    ],
    [
      "同時に外せる向きを1つずつ外すと、仮に向ける回が変わる盤",
      "etcccece/escccttc/ssecesce/ttctsste/eetcstte/cstttctc/eetteete/ccsectce/etteettc/etsseece",
      "4",
      "one-by-one",
    ],
    [
      "狭い所の口の数を数えると、仮に向けずに解ける盤",
      "eeccsce/ccssetc/ettttce/ectscce/seccetc/tttsttc/eececce",
      "3",
      "counting",
    ],
    [
      "本数の少ない順に探すと、追う段数が変わる盤",
      "etccsece/ctesecte/ssetette/esctcstc/ettctcce/ctctecte/etectstc/etcecece",
      "4",
      "fewest-pipes",
    ],
  ] as const;

  test.each(changingCases)(
    "%sで、その読み方を返すこと",
    (_, encodedPipes, level, variant) => {
      const variants = findVariants(encodedPipes, level);

      expect(variants).toEqual([variant]);
    },
  );
});
