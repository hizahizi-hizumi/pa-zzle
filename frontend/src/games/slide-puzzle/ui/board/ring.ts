import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";

/** 円は、マスを並べる面の一辺を 100 とした座標で描く。 */
export const RING_CANVAS_SIZE = 100;
export const RING_CENTER = RING_CANVAS_SIZE / 2;
export const RING_STROKE_WIDTH = 1.19;
export const CLOSED_RING_STROKE_WIDTH = 2;

// 太くした線も数字に触れない半径にする。数字の大きさか書体を変えたら選び直す。
export const ringRadiusByBoardSize: Record<SlidePuzzleBoardSize, number> = {
  3: 20.52,
  4: 29.74,
  5: 34.2,
};
