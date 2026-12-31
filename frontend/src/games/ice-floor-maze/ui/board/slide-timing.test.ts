import {
  getIceFloorMazeSlideDurationMs,
  getIceFloorMazeSlideProgressMs,
  getIceFloorMazeSnowPushDelayMs,
} from "@/games/ice-floor-maze/ui/board/slide-timing";

describe("getIceFloorMazeSlideDurationMs", () => {
  const cases = [
    [1, 220],
    [5, 380],
    [11, 620],
    [13, 640],
  ] as const;

  test.each(cases)(
    "%i マスの滑りは %i ミリ秒にすること",
    (distance, expected) => {
      const result = getIceFloorMazeSlideDurationMs(distance);

      expect(result).toBe(expected);
    },
  );
});

describe("getIceFloorMazeSlideProgressMs", () => {
  const cases = [
    [5, 0, 0],
    [5, 2, 162],
    [5, 5, 380],
  ] as const;

  test.each(cases)(
    "%i マスの滑りで %i マス進むまでを %i ミリ秒にすること",
    (distance, cells, expected) => {
      const result = getIceFloorMazeSlideProgressMs(distance, cells);

      expect(result).toBe(expected);
    },
  );
});

describe("getIceFloorMazeSnowPushDelayMs", () => {
  test("駒が雪のマスへ入り始める、最後の1マスを進み始めた時刻にすること", () => {
    const result = getIceFloorMazeSnowPushDelayMs({ path: [1, 2, 3] });

    expect(result).toBe(187);
  });
});
