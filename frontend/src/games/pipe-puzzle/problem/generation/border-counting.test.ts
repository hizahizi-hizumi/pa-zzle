import { readByCounting } from "@/games/pipe-puzzle/problem/generation/border-counting";
import { solvePipePuzzleAsHuman } from "@/games/pipe-puzzle/problem/generation/human-solver";
import {
  createPipePuzzleReadingState,
  readWithoutTrial,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import { decodePipePuzzleBoard } from "@/games/pipe-puzzle/problem/problem-pool";

function createStuckReading(encodedPipes: string) {
  const board = decodePipePuzzleBoard(encodedPipes);
  const solve = solvePipePuzzleAsHuman(board);
  const answer = solve.status === "solved" ? solve.answer : [];
  const state = createPipePuzzleReadingState(board);
  const progress = { stepCount: 0, settledCount: 0 };
  readWithoutTrial(state, progress);
  return { state, progress, answer };
}

describe("readByCounting", () => {
  test("狭い所の口の数から開閉の決まる境目がある盤で、答えの向きを残したまま候補を減らすこと", () => {
    const { state, progress, answer } = createStuckReading(
      "eeccsce/ccssetc/ettttce/ectscce/seccetc/tttsttc/eececce",
    );
    const before = [...state.orientations];

    const narrowedCells = readByCounting(state, progress, answer);

    const keepsAnswer = narrowedCells.every(
      (cell) => ((state.orientations[cell]! >> answer[cell]!) & 1) === 1,
    );
    const isNarrowed = narrowedCells.every(
      (cell) => state.orientations[cell]! < before[cell]!,
    );

    expect(narrowedCells.length).toBeGreaterThan(0);
    expect(keepsAnswer).toBe(true);
    expect(isNarrowed).toBe(true);
  });

  test("口の数を数えても境目の決まらない盤では、何も外さないこと", () => {
    const { state, progress, answer } = createStuckReading(
      "ecetc/etste/ctctc/eccee",
    );

    const narrowedCells = readByCounting(state, progress, answer);

    expect(state.isSolved()).toBe(false);
    expect(narrowedCells).toEqual([]);
  });
});
