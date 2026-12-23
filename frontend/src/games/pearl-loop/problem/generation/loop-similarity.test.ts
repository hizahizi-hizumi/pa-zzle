import {
  createDistinctLoopFilter,
  findLoopInterior,
  measureLoopDifference,
} from "@/games/pearl-loop/problem/generation/loop-similarity";
import { parseResearchThreads } from "@/games/pearl-loop/problem/generation/research-notation.test-support";
import researchCases from "@/games/pearl-loop/problem/generation/research-supply-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

function readLoop({ rows, sol }: { rows: string[]; sol: string }) {
  const grid = parsePearlLoopBoard(rows);
  return {
    grid,
    interior: findLoopInterior(grid, parseResearchThreads(grid, sol)),
  };
}

describe("measureLoopDifference", () => {
  test("盤面の向きをそろえた輪の違いが、調査コードと同じ割合になること", () => {
    const differences = researchCases.pairs.map(({ a, b }) => {
      const { grid, interior } = readLoop(a);
      return measureLoopDifference(grid, interior, readLoop(b).interior);
    });

    expect(differences.map((difference) => difference.toFixed(4))).toEqual(
      researchCases.pairs.map(({ gap }) => gap.toFixed(4)),
    );
  });
});

describe("createDistinctLoopFilter", () => {
  test("番号の順に見せると、調査コードと同じ問題を似た輪として除くこと", () => {
    const keepIfDistinct = createDistinctLoopFilter();

    const kept = researchCases.picks.map((pick) => {
      const { grid, interior } = readLoop(pick);
      return keepIfDistinct(grid, interior);
    });

    expect(kept).toEqual(researchCases.picks.map(({ similar }) => !similar));
  });

  test("広さが違う盤面の輪とは比べないこと", () => {
    const keepIfDistinct = createDistinctLoopFilter();
    const interior = new Uint8Array(6).fill(1);

    const kept = [
      keepIfDistinct({ columns: 3, rows: 4 }, interior),
      keepIfDistinct({ columns: 4, rows: 3 }, interior),
    ];

    expect(kept).toEqual([true, true]);
  });
});
