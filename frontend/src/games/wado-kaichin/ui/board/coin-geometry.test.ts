import { wadoKaichinPlaces } from "@/games/wado-kaichin/puzzle/rules";
import {
  getCoinArrow,
  getCoinKanjiPoint,
} from "@/games/wado-kaichin/ui/board/coin-geometry";

describe("getCoinArrow", () => {
  test("どの位置の矢印も、左から右か、上から下へ向くこと", () => {
    const directions = wadoKaichinPlaces.map((place) => {
      const { start, end } = getCoinArrow(place);
      return [Math.sign(end.x - start.x), Math.sign(end.y - start.y)];
    });

    expect(directions).toEqual([
      [1, 0],
      [0, 1],
      [1, 0],
      [0, 1],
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
