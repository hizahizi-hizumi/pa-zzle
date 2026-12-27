import {
  getBuildingGeometry,
  getMemoPlace,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";

const sizes = [4, 5, 6, 7];

/** 空き地の縁から少し離した内側。 */
const INNER_START = 9;
const INNER_END = LOT_UNITS - INNER_START;

/** 数字の高さは、文字の大きさの約0.72倍。 */
const DIGIT_HEIGHT_RATIO = 0.72;

function listHeights(size: number): number[] {
  return Array.from({ length: size }, (_, index) => index + 1);
}

/** 影の `d` は、四角を右下へ動かした形の並び。それぞれの右下の角の位置を返す。 */
function listShadowEnds(size: number, height: number): number[] {
  const { shadow } = getBuildingGeometry(size, height);
  return Array.from(
    shadow.matchAll(/M(\S+) \S+h(\S+)l(\S+)/g),
    ([, start, side, reach]) => Number(start) + Number(side) + Number(reach),
  );
}

describe("getBuildingGeometry", () => {
  test.each(sizes)(
    "一辺 %s の街で、高いビルほど影を長くし、自分のマスの中に収めること",
    (size) => {
      const reaches = listHeights(size).map((height) =>
        Math.max(...listShadowEnds(size, height)),
      );

      expect(reaches).toEqual(reaches.toSorted((left, right) => left - right));
      expect(new Set(reaches).size).toBe(size);
      expect(Math.max(...reaches)).toBeLessThanOrEqual(LOT_UNITS);
    },
  );

  test.each(sizes)(
    "一辺 %s の街で、いちばん高いビルの影にだけ塔を付けること",
    (size) => {
      const tierCounts = listHeights(size).map(
        (height) => listShadowEnds(size, height).length,
      );

      expect(tierCounts).toEqual([1, ...Array(size - 2).fill(2), 3]);
    },
  );
});

describe("getMemoPlace", () => {
  test.each(sizes)(
    "一辺 %s の街で、高さごとに違う所を空き地の内側に取ること",
    (size) => {
      const places = listHeights(size).map((height) =>
        getMemoPlace(size, height),
      );
      const digitTops = places.map(
        ({ baseline, fontSize }) => baseline - fontSize * DIGIT_HEIGHT_RATIO,
      );

      expect(
        new Set(places.map(({ x, baseline }) => `${x},${baseline}`)).size,
      ).toBe(size);
      expect(Math.min(...digitTops)).toBeGreaterThan(INNER_START);
      expect(Math.max(...places.map(({ baseline }) => baseline))).toBeLessThan(
        INNER_END,
      );
    },
  );
});
