import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import { getNecklacePoints } from "@/games/pearl-loop/ui/board/necklace-shape";

const PEARL_DIAMETER = 0.72;

function getDistance(one: BoardPoint, other: BoardPoint): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}

describe("getNecklacePoints", () => {
  const grid = { columns: 4, rows: 5 };
  /** 盤の外周を、左上から時計回りにたどる輪。 */
  const outerLoop = [0, 1, 2, 3, 7, 11, 15, 19, 18, 17, 16, 12, 8, 4];
  const crowdedPearls = [1, 2, 3, 7, 11, 15, 19];

  const loops = [
    ["時計回りの", outerLoop],
    ["反時計回りの", outerLoop.toReversed()],
  ] as const;

  test.each(loops)(
    "%s輪で真珠が並んでいても、真珠どうしを重ねず、盤の中に収めること",
    (_, loopCells) => {
      const points = getNecklacePoints(grid, loopCells, (cell) =>
        crowdedPearls.includes(cell),
      );

      const pearlPoints = points.filter((_point, order) =>
        crowdedPearls.includes(loopCells[order] ?? -1),
      );
      const gaps = pearlPoints.map((point, order) =>
        getDistance(
          point,
          pearlPoints[(order + 1) % pearlPoints.length] ?? point,
        ),
      );
      const radius = PEARL_DIAMETER / 2;

      expect(Math.min(...gaps)).toBeGreaterThan(PEARL_DIAMETER);
      expect(
        points.every(
          ({ x, y }) =>
            x >= radius &&
            x <= grid.columns - radius &&
            y >= radius &&
            y <= grid.rows - radius,
        ),
      ).toBe(true);
    },
  );

  test.each(loops)(
    "%s輪の向きを保ち、マスを近くの位置へ動かすこと",
    (_, loopCells) => {
      const points = getNecklacePoints(
        grid,
        loopCells,
        (cell) => cell % 2 === 1,
      );

      const moves = points.map((point, order) => {
        const cell = loopCells[order] ?? 0;
        return getDistance(point, {
          x: (cell % grid.columns) + 0.5,
          y: Math.floor(cell / grid.columns) + 0.5,
        });
      });

      expect(Math.max(...moves)).toBeLessThan(1.2);
    },
  );
});
