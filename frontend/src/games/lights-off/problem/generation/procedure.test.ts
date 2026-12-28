import {
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  countDirectionsClearedByMemorizedProcedure,
  countDirectionsClearedInFirstPass,
  listLightsOffProcedures,
} from "@/games/lights-off/problem/generation/procedure";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

const procedures = listLightsOffProcedures(
  createLightsOffReadingBoard({ size: 5, holeCellIndices: [12] }),
);

describe("listLightsOffProcedures", () => {
  test("下・上・右・左へ追う手順ごとに、いちばん手前の段と、穴のすぐ先のマスを、押さないマスとすること", () => {
    const cells = procedures.map(({ skippedCells, behindHoleCells }) => [
      listCells(skippedCells),
      listCells(behindHoleCells),
    ]);

    expect(cells).toEqual([
      [[0, 1, 2, 3, 4, 17], [17]],
      [[7, 20, 21, 22, 23, 24], [7]],
      [[0, 5, 10, 13, 15, 20], [13]],
      [[4, 9, 11, 14, 19, 24], [11]],
    ]);
  });
});

const cases = [
  ["どの向きでも押さないマスを含む答え", [7, 11, 13, 17], 0, 0],
  ["手前の段だけを含む答え", [2, 10, 14, 22], 0, 4],
  ["手順で押すマスだけの答え", [6, 18], 4, 4],
] as const;

describe("countDirectionsClearedInFirstPass", () => {
  test.each(cases)(
    "%sで、1度追うだけで消える向きを数えること",
    (_, solution, expected) => {
      const count = countDirectionsClearedInFirstPass(procedures, [
        toCellSet(solution),
      ]);

      expect(count).toBe(expected);
    },
  );
});

describe("countDirectionsClearedByMemorizedProcedure", () => {
  test.each(cases)(
    "%sで、手前の段の押し方を変えれば消える向きを数えること",
    (_, solution, _firstPassCount, expected) => {
      const count = countDirectionsClearedByMemorizedProcedure(procedures, [
        toCellSet(solution),
      ]);

      expect(count).toBe(expected);
    },
  );
});
