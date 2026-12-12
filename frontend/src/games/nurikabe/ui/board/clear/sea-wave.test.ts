import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import { listSeaWaveSteps } from "@/games/nurikabe/ui/board/clear/sea-wave";

describe("listSeaWaveSteps", () => {
  const { board } = parseNurikabePosition(["1##", "+2#", "###"]);

  test("最初の海のマスから、つながった海を1マス進むごとに順番を1増やすこと", () => {
    const steps = listSeaWaveSteps(board.width, board.height, board.cells);

    expect(steps).toEqual([null, 0, 1, null, null, 2, 5, 4, 3]);
  });
});
