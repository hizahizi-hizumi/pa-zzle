import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import { listSeaWaveSteps } from "@/games/nurikabe/ui/board/clear/sea-wave";

describe("listSeaWaveSteps", () => {
  const { board } = parseNurikabePosition(["1##", "+2#", "###"]);
  const cases = [
    ["最後に塗った壁のマス", 8, [null, 3, 2, null, null, 1, 2, 1, 0]],
    [
      "最後に塗ったマスが壁でないので、最初の壁のマス",
      3,
      [null, 0, 1, null, null, 2, 5, 4, 3],
    ],
    [
      "最後に塗ったマスが無いので、最初の壁のマス",
      null,
      [null, 0, 1, null, null, 2, 5, 4, 3],
    ],
  ] as const;

  test.each(cases)(
    "%sから、つながった壁を1マス進むごとに順番を1増やすこと",
    (_, lastPaintedCell, expected) => {
      const steps = listSeaWaveSteps(
        board.width,
        board.height,
        board.cells,
        lastPaintedCell,
      );

      expect(steps).toEqual(expected);
    },
  );
});
