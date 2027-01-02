import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";
import {
  coinGeometry,
  getCoinArrow,
  getCoinBand,
  getCoinKanjiPoint,
} from "@/games/wado-kaichin/ui/board/coin-geometry";

describe("getCoinArrow", () => {
  test("どの位置の矢印も、左から右か、上から下へ向くこと", () => {
    const directions = wadoKaichinPlaces.map((place) => {
      const { start, end } = getCoinArrow(place, 1);
      return [Math.sign(end.x - start.x), Math.sign(end.y - start.y)];
    });

    expect(directions).toEqual([
      [1, 0],
      [0, 1],
      [1, 0],
      [0, 1],
    ]);
  });

  test("線の太さによらず、尖った先が同じ所で止まること", () => {
    const tips = [1, 4].map(
      (strokeWidth) =>
        getCoinArrow("right", strokeWidth).end.x + strokeWidth / Math.SQRT2,
    );

    expect(tips).toEqual([
      expect.closeTo(coinGeometry.arrowFar),
      expect.closeTo(coinGeometry.arrowFar),
    ]);
  });
});

describe("getCoinKanjiPoint", () => {
  test("まわりの漢字を、硬貨の中心から同じだけ離すこと", () => {
    const distances = wadoKaichinPlaces.map((place) => {
      const { x, y } = getCoinKanjiPoint(place);
      return Math.hypot(x, y);
    });

    expect(new Set(distances).size).toBe(1);
  });
});

describe("getCoinBand", () => {
  test("帯が穴の縁のすぐ内側から始まり、硬貨の縁まで届くこと", () => {
    const edges = wadoKaichinPlaces.map((place) => {
      const { x, y, width, height } = getCoinBand(place);
      return [x, y, x + width, y + height];
    });

    expect(edges).toEqual([
      [-100, -28, -27, 28],
      [-28, -100, 28, -27],
      [27, -28, 100, 28],
      [-28, 27, 28, 100],
    ]);
  });
});
