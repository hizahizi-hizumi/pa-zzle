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
  return { state, progress, answer, before: state.orientations.slice() };
}

describe("readByCounting", () => {
  let reading: ReturnType<typeof createStuckReading>;

  describe("狭い所の口の数から開閉の決まる境目がある盤の場合", () => {
    beforeEach(() => {
      reading = createStuckReading(
        "eeccsce/ccssetc/ettttce/ectscce/seccetc/tttsttc/eececce",
      );
    });

    test("答えの向きを残したまま候補を減らすこと", () => {
      const { state, progress, answer, before } = reading;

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
  });

  describe("口の数を数えても境目の決まらない盤の場合", () => {
    beforeEach(() => {
      reading = createStuckReading("ecetc/etste/ctctc/eccee");
    });

    test("何も外さないこと", () => {
      const { state, progress, answer, before } = reading;

      const narrowedCells = readByCounting(state, progress, answer);

      expect(narrowedCells).toEqual([]);
      expect(state.orientations).toEqual(before);
      expect(state.isSolved()).toBe(false);
    });
  });
});
