import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";

/** 円は、マスを並べる面の一辺を 100 とした座標で描く。 */
export const RING_CANVAS_SIZE = 100;
export const RING_CENTER = RING_CANVAS_SIZE / 2;

/** 線の太さ。盤面の幅に対する割合で決め、盤面が広い画面では数字より太く見えないよう割合を下げる。 */
export const ringStrokeWidthClassNames = {
  scattered: "stroke-[1px] @min-[480px]:stroke-[0.7px]",
  closed: "stroke-[1.6px] @min-[480px]:stroke-[1.2px]",
} as const;

// 閉じて太くした線も数字に触れない半径にする。数字の大きさか書体を変えたら選び直す。
export const ringRadiusByBoardSize: Record<SlidePuzzleBoardSize, number> = {
  3: 20.52,
  4: 29.74,
  5: 34.2,
};
