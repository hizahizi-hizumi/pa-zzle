import { createPipePuzzleInitialTurns } from "@/games/pipe-puzzle/problem/initial-turns";
import type { PipePuzzleProblemIdentity } from "@/games/pipe-puzzle/problem/problem";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";

const { board } = parsePipePuzzleGrid(["╶┬╴"]);

function createIdentity(
  seed: string,
  difficulty: PipePuzzleProblemIdentity["conditions"]["difficulty"] = "1",
): PipePuzzleProblemIdentity {
  return {
    generatorVersion: "1",
    seed,
    conditions: { difficulty, columns: 3, rows: 1 },
  };
}

describe("createPipePuzzleInitialTurns", () => {
  const seeds = Array.from({ length: 200 }, (_, seed) => String(seed));

  test("同じ identity からは、いつも同じ向きを作ること", () => {
    const [first, second] = [0, 1].map(() =>
      createPipePuzzleInitialTurns(board, createIdentity("7")),
    );

    expect(second).toEqual(first);
  });

  test("seed が同じでも、狙ったレベルの違う問題には別の向きを作ること", () => {
    const grid = parsePipePuzzleGrid(["┌─╴", "├┤╷", "╵└┘"]);
    const [first, second] = (["4", "5"] as const).map((difficulty) =>
      createPipePuzzleInitialTurns(grid.board, createIdentity("2", difficulty)),
    );

    expect(second).not.toEqual(first);
  });

  // この盤は 64 通りの向きのうち3通りで解けるので、200回のうちに何度も引く。
  test("最初から全部に水が届いている向きを作らないこと", () => {
    const solved = seeds.filter((seed) =>
      isPipePuzzleSolved(
        board,
        createPipePuzzleInitialTurns(board, createIdentity(seed)),
      ),
    );

    expect(solved).toEqual([]);
  });

  test("どの種類のパイプも、取りうる向きを全部使うこと", () => {
    const mixed = parsePipePuzzleGrid(["╵│└├"]).board;
    const turns = seeds.map((seed) =>
      createPipePuzzleInitialTurns(mixed, createIdentity(seed)),
    );

    const usedTurns = mixed.pipes.map((_, cellIndex) =>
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
