import { difficultyLevels } from "@/games/difficulty";
import {
  findTangramPoolProblemFeatures,
  listTangramPoolEntries,
  listTangramPoolProblemIds,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";
import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { formatTangramOutline } from "@/games/tangram/puzzle/notation";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listTangramPoolEntries(difficulty).map(toTangramPooledProblem),
  );
  const solutionsByOutline = new Map(
    Object.values(solvedBoards).map(({ board, solution }) => [
      formatTangramOutline(board.outline),
      solution,
    ]),
  );

  test("どのレベルにも問題があること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts.every((count) => count > 0)).toBe(true);
  });

  test("どの問題も、7枚で埋められること", () => {
    const unsolved = pooledByDifficulty
      .flat()
      .filter(({ problem, identity }) => {
        const solution = solutionsByOutline.get(identity.seed);
        return solution === undefined || !isTangramSolved(problem, solution);
      });

    expect(unsolved).toEqual([]);
  });

  test("どの問題も、始めの向きのままでは解答例のとおりに埋められないこと", () => {
    const turnless = pooledByDifficulty
      .flat()
      .filter(({ problem, identity }) => {
        const solution = solutionsByOutline.get(identity.seed);
        return createInitialTangramState(problem).every(
          ({ turn, flipped }, pieceIndex) =>
            solution?.[pieceIndex]?.turn === turn &&
            solution[pieceIndex]?.flipped === flipped,
        );
      });

    expect(turnless).toEqual([]);
  });
});

describe("findTangramPoolProblemFeatures", () => {
  const problemId = listTangramPoolProblemIds("4")[0]!;
  const cases = [
    ["問題集の問題", problemId, { cornerCount: 4 }],
    ["問題集に無い問題 ID", "unknown", null],
  ] as const;

  test.each(cases)("%sの特徴を引くこと", (_, id, expected) => {
    const features = findTangramPoolProblemFeatures("4", id);

    expect(features).toEqual(expected);
  });
});
