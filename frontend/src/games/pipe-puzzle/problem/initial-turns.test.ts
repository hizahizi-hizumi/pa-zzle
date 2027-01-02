import { createPipePuzzleInitialTurns } from "@/games/pipe-puzzle/problem/initial-turns";
import type { PipePuzzleProblemIdentity } from "@/games/pipe-puzzle/problem/problem";
import { PIPE_PUZZLE_GENERATOR_VERSION } from "@/games/pipe-puzzle/problem/problem";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";

function createIdentity(
  seed: string,
  difficulty: PipePuzzleProblemIdentity["conditions"]["difficulty"] = "1",
): PipePuzzleProblemIdentity {
  return {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    seed,
    conditions: { difficulty, columns: 3, rows: 1 },
  };
}

describe("createPipePuzzleInitialTurns", () => {
  /** 64通りの向きのうち2通りで全部に水が届く。 */
  const easilySolvedBoard = parsePipePuzzleGrid(["╶┬╴"]).board;
  const everyKindBoard = parsePipePuzzleGrid(["╵│└├"]).board;
  const wideBoard = parsePipePuzzleGrid(["┌─╴", "├┤╷", "╵└┘"]).board;
  const seeds = Array.from({ length: 200 }, (_, seed) => String(seed));

  test("同じ identity からは、いつも同じ向きを作ること", () => {
    const [first, second] = [0, 1].map(() =>
      createPipePuzzleInitialTurns(wideBoard, createIdentity("7")),
    );

    expect(second).toEqual(first);
  });

  test("seed が同じでも、狙ったレベルの違う問題には別の向きを作ること", () => {
    const [first, second] = (["4", "5"] as const).map((difficulty) =>
      createPipePuzzleInitialTurns(wideBoard, createIdentity("2", difficulty)),
    );

    expect(second).not.toEqual(first);
  });

  test("最初から全部に水が届いている向きを作らないこと", () => {
    const solved = seeds.filter((seed) =>
      isPipePuzzleSolved(
        easilySolvedBoard,
        createPipePuzzleInitialTurns(easilySolvedBoard, createIdentity(seed)),
      ),
    );

    expect(solved).toEqual([]);
  });

  test("どの種類のパイプも、取りうる向きを全部使うこと", () => {
    const turns = seeds.map((seed) =>
      createPipePuzzleInitialTurns(everyKindBoard, createIdentity(seed)),
    );

    const usedTurns = everyKindBoard.pipes.map((_, cellIndex) =>
      [...new Set(turns.map((row) => row[cellIndex]))].toSorted(),
    );

    expect(usedTurns).toEqual([
      [0, 1, 2, 3],
      [0, 1],
      [0, 1, 2, 3],
      [0, 1, 2, 3],
    ]);
  });
});
