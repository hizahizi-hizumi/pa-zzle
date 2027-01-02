import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { measureTangramCoverage } from "@/games/tangram/puzzle/piece-coverage";

const { board, solution } = solvedBoards.square;
const squareIndex = 4;

describe("measureTangramCoverage", () => {
  const onlyLarge = createInitialTangramState(board).with(0, solution[0]!);

  test("影からはみ出す面積と、置いてあるピースに重なる面積を返すこと", () => {
    const coverage = measureTangramCoverage(board, onlyLarge, squareIndex, {
      x: 3.5,
      y: 3.5,
    });

    expect(coverage.pieceArea).toBeCloseTo(2, 6);
    expect(coverage.outsideArea).toBeCloseTo(0.5, 6);
    expect(coverage.overlappedArea).toBeCloseTo(0.75, 6);
  });
});
