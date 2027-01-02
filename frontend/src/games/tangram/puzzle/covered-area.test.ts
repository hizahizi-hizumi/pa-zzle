import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  isTangramPieceAimedAtSilhouette,
  measureTangramCoverage,
} from "@/games/tangram/puzzle/covered-area";

const { board, solution } = solvedBoards.square;
const squareIndex = 4;
const initial = createInitialTangramState(board);

describe("measureTangramCoverage", () => {
  const onlyLarge = initial.with(0, solution[0]!);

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

describe("isTangramPieceAimedAtSilhouette", () => {
  const cases = [
    ["半分が影に掛かる所", 4, true],
    ["半分より多くがはみ出す所", 4.1, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, x, expected) => {
    const aimed = isTangramPieceAimedAtSilhouette(board, initial, squareIndex, {
      x,
      y: 2,
    });

    expect(aimed).toBe(expected);
  });
});
