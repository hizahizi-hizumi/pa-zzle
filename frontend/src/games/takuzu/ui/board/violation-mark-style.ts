import type { TakuzuLine } from "@/games/takuzu/puzzle/board";

export const runViolationCellClassName = "bg-play-wrong-face";

/** 違反の面の下に隠れる、マスを指した・押した・選んだときの色の代わり。 */
export const violatedCellPressClassName =
  "absolute inset-0 group-[:enabled:not([aria-disabled]):hover:not(:active)]:bg-play-wrong/10 group-focus-visible:bg-play-wrong/15 group-[:enabled:not([aria-disabled]):active]:bg-play-wrong/25";

export const runViolationDigitClassName = "group-data-violated:text-play-wrong";

export const lineViolationTextClassName = "text-play-wrong";

export const overfilledDigitMarkClassName =
  "left-[22.2%] right-[22.2%] top-[86.3%] h-[5%] bg-play-wrong";

export const lineViolationBarClassName = "bg-play-wrong";

/**
 * マスの下線の1本に見えないよう、画面の外に引く。
 * 印を置く箱から画面の縁まで離れているときは、`--takuzu-screen-padding-*` で渡す。
 */
export const lineViolationBarPlacementClassNames = {
  row: {
    start:
      "top-[13.6%] h-[63.6%] right-[calc(100%+var(--takuzu-screen-padding-inline,0%)+3px)] w-[3px]",
    end: "top-[13.6%] h-[63.6%] left-[calc(100%+var(--takuzu-screen-padding-inline,0%)+3px)] w-[3px]",
  },
  column: {
    start:
      "left-[22.2%] right-[22.2%] bottom-[calc(100%+var(--takuzu-screen-padding-block,0%)+3px)] h-[3px]",
    end: "left-[22.2%] right-[22.2%] top-[calc(100%+var(--takuzu-screen-padding-block,0%)+3px)] h-[3px]",
  },
} as const satisfies Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
>;
