import {
  getPipeKindOfOpenings,
  getPipeTurnOfOpenings,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  growPipeTree,
  type PipeTree,
  rewirePipeTree,
} from "@/games/pipe-puzzle/problem/generation/pipe-tree";
import { getPipePuzzleReadingGrid } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const size = { columns: 7, rows: 9 };
const grid = getPipePuzzleReadingGrid(size);

function isConnectedTree(tree: PipeTree): boolean {
  const pipes = tree.map(getPipeKindOfOpenings);
  const turns = tree.map((openings, cell) =>
    getPipeTurnOfOpenings(pipes[cell]!, openings),
  );
  const endCount = pipes.filter((kind) => kind === "end").length;
  const teeCount = pipes.filter((kind) => kind === "tee").length;
  // 輪が1つでもあれば、行き止まりは三つまたより2つ多くならない。
  return (
    isPipePuzzleSolved({ ...size, pipes }, turns) && endCount === teeCount + 2
  );
}

describe("growPipeTree", () => {
  test.each([0, 0.5, 0.9])(
    "先から続ける割合が %s でも、全部のマスを輪なしでつなぐこと",
    (newestRatio) => {
      const tree = growPipeTree(
        grid,
        newestRatio,
        createProblemSeededRandom("grow"),
      );

      expect(isConnectedTree(tree)).toBe(true);
    },
  );
});

describe("rewirePipeTree", () => {
  const random = createProblemSeededRandom("rewire");
  const tree = growPipeTree(grid, 0.5, random);

  test("つなぎ目を1か所だけ替え、全部のマスが輪なしでつながったままにすること", () => {
    const rewired = rewirePipeTree(grid, tree, random);

    const changedCount = rewired.filter(
      (openings, cell) => openings !== tree[cell],
    ).length;

    expect(isConnectedTree(rewired)).toBe(true);
    expect(changedCount).toBeGreaterThanOrEqual(2);
    expect(changedCount).toBeLessThanOrEqual(4);
  });
});
