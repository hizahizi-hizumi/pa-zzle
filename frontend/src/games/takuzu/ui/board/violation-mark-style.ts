import type { TakuzuLine } from "@/games/takuzu/puzzle/board";

/**
 * 違反の印は、盤面と遊び方の図で同じ見え方にする。
 * 共通の `error` 色ではなく、盤面の中だけで使うゲーム固有の色にする。
 */

export const runViolationCellClassName = "bg-(--terminal-run)";

/** 違反を数や文字で添えるときの色。線の色と同じ系統にする。 */
export const lineViolationTextClassName = "text-rose-500 dark:text-rose-400";

/**
 * 遊び方の図で、行・列の数が多すぎる方の数字のすぐ下に引く線。行・列の印と同じ色で引く。
 * 3つ続いた数字の地の赤みと同じ見せ方にすると、行・列全体の違反と見分けられないため。
 */
export const overfilledDigitMarkClassName =
  "left-[22%] right-[22%] top-[92%] h-[5%] bg-rose-600";

/** 個数超過・重複の行・列の、盤面の縁の外に置く細い線の色。 */
export const lineViolationBarClassName = "rounded-full bg-rose-600";

/** 行・列の端のマスに対して、印を盤面の 4px の縁の外へ置く位置。行は左右の外、列は上下の外に置く。 */
export const lineViolationBarPlacementClassNames = {
  row: {
    start: "top-[25%] bottom-[25%] right-[calc(100%+7px)] w-0.5",
    end: "top-[25%] bottom-[25%] left-[calc(100%+7px)] w-0.5",
  },
  column: {
    start: "left-[25%] right-[25%] bottom-[calc(100%+7px)] h-0.5",
    end: "left-[25%] right-[25%] top-[calc(100%+7px)] h-0.5",
  },
} as const satisfies Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
>;
