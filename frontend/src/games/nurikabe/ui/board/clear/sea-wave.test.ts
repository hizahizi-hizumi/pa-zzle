import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import {
  listBloomSteps,
  listSeaWaveSteps,
} from "@/games/nurikabe/ui/board/clear/sea-wave";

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

describe("listBloomSteps", () => {
  test("光が着いた、壁に接するマスから、庭の中へ1マス進むごとに順番を1増やし、壁のマスには付けないこと", () => {
    // 0 と 1 の列が壁、2〜4 の列が庭の1行。
    const steps = listBloomSteps(5, 1, [3, 4, null, null, null]);

    expect(steps).toEqual([null, null, 5, 6, 7]);
  });

  test("2つの壁から光が着く庭のマスには、早く着く方の順番を付けること", () => {
    const steps = listBloomSteps(4, 1, [0, null, null, 6]);

    expect(steps).toEqual([null, 1, 2, null]);
  });
});
