import {
  subtractLengths,
  toDecimalLength,
  ZERO_LENGTH,
} from "@/games/tangram/puzzle/exact-length";
import {
  getDoubleArea,
  type TangramPolygon,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  flipTangramOrientation,
  getTangramPiecePolygon,
  getTangramPolygonCenter,
  TANGRAM_DOUBLE_AREA,
  type TangramOrientation,
  tangramPieces,
  tangramSideSumLengths,
  turnTangramOrientation,
} from "@/games/tangram/puzzle/pieces";

/** 置き場所によらず、同じ形なら同じ文字列になる。 */
function describeShape(polygon: TangramPolygon): string {
  const center = getTangramPolygonCenter(polygon);
  return polygon
    .map(toDecimalPoint)
    .map(
      ({ x, y }) =>
        `${(x - center.x + 9).toFixed(4)},${(y - center.y + 9).toFixed(4)}`,
    )
    .sort()
    .join(" ");
}

const kinds = [...new Set(tangramPieces)];
const upright = { turn: 0, flipped: false };

describe("tangramPieces", () => {
  test("7枚の面積の和が、小さい三角形16枚分になること", () => {
    const smallTriangle = toDecimalLength(
      getDoubleArea(getTangramPiecePolygon("small-triangle", upright)),
    );
    const total = toDecimalLength(TANGRAM_DOUBLE_AREA);

    expect(tangramPieces).toHaveLength(7);
    expect(total / smallTriangle).toBe(16);
  });
});

describe("turnTangramOrientation", () => {
  test.each(kinds)(
    "%s を回すたびに違う形になり、1周で始めの形に戻ること",
    (kind) => {
      const shapes: string[] = [];
      let orientation: TangramOrientation = upright;
      for (let count = 0; count < countTangramTurns(kind); count += 1) {
        shapes.push(describeShape(getTangramPiecePolygon(kind, orientation)));
        orientation = turnTangramOrientation(kind, orientation);
      }

      expect(new Set(shapes).size).toBe(countTangramTurns(kind));
      expect(orientation).toEqual(upright);
    },
  );

  test("画面で右回りに45度回すこと", () => {
    const { turn, flipped } = turnTangramOrientation("small-triangle", upright);
    const [, right] = getTangramPiecePolygon("small-triangle", {
      turn,
      flipped,
    }).map(toDecimalPoint);

    expect(right).toEqual({ x: 1, y: 1 });
  });
});

describe("flipTangramOrientation", () => {
  const turns = [0, 1, 2, 3].flatMap((turn) => [
    { turn, flipped: false },
    { turn, flipped: true },
  ]);

  test.each(turns)(
    "平行四辺形を、見えている形のまま左右に裏返すこと: $turn $flipped",
    (orientation) => {
      const before = getTangramPiecePolygon("parallelogram", orientation);
      const mirrored = before.map(({ x, y }) => ({
        x: subtractLengths(ZERO_LENGTH, x),
        y,
      }));
      const flipped = flipTangramOrientation("parallelogram", orientation);

      expect(
        describeShape(getTangramPiecePolygon("parallelogram", flipped)),
      ).toBe(describeShape(mirrored));
    },
  );

  test("裏返しても回せば同じ形になるピースは、向きを変えないこと", () => {
    const flipped = flipTangramOrientation("large-triangle", upright);

    expect(flipped).toBe(upright);
  });
});

describe("tangramSideSumLengths", () => {
  const decimals = tangramSideSumLengths.map(
    (length) => toDecimalLength(length) / Math.SQRT2,
  );

  test("小さい三角形の短い辺の長さから、短い順に並べること", () => {
    const shortest = decimals.slice(0, 5).map((length) => length.toFixed(3));

    expect(shortest).toEqual(["1.000", "1.414", "2.000", "2.414", "2.828"]);
  });

  test("7枚のいちばん長い辺を全部つないだ長さまでにすること", () => {
    const longest = decimals.at(-1);

    // 大 2√2 が2枚、中 2、小・平行四辺形 √2 が3枚、正方形 1。
    expect(longest).toBeCloseTo(7 * Math.SQRT2 + 3, 6);
  });
});
