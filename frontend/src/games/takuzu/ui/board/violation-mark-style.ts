import type { TakuzuLine } from "@/games/takuzu/puzzle/board";

export const runViolationDigitClassName = "group-data-violated:text-play-wrong";

export const lineViolationTextClassName = "text-play-wrong";

export const overfilledDigitMarkClassName =
  "left-[22.2%] right-[22.2%] top-[86.3%] h-[5%] bg-play-wrong";

export const lineViolationBarClassName = "bg-play-wrong";

/** マスの下線の1本に見えないよう、行と列の端のマスのすぐ外に、下線と向きの違う太い線で付ける。 */
export const lineViolationBarPlacementClassNames = {
  row: {
    start: "top-[13.6%] h-[63.6%] right-0 w-[3px]",
    end: "top-[13.6%] h-[63.6%] left-0 w-[3px]",
  },
  column: {
    start: "left-[22.2%] right-[22.2%] bottom-0 h-[3px]",
    end: "left-[22.2%] right-[22.2%] top-0 h-[3px]",
  },
} as const satisfies Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
>;
