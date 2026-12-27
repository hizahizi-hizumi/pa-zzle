import type { TakuzuLine } from "@/games/takuzu/puzzle/board";

/** 3つ以上並んだ数字のうち、直せる入れた数字だけを赤い面に載せ、最初からある数字は字だけを赤くする。 */
export const runViolationFaceClassName = "bg-play-wrong";

/** 隣り合うマスの面の間に、小数の位置で丸めた継ぎ目が出ないよう、少しずつ重ねる。 */
export const runViolationFacePlacementClassName = "absolute -inset-[0.5px]";

export const runViolationDigitClassNames = {
  given:
    "group-data-violated:text-play-wrong group-focus-visible:group-data-violated:text-[color-mix(in_oklab,var(--play-wrong)_75%,black)]",
  placed: "group-data-violated:text-play-touch",
} as const;

export const lineViolationTextClassName = "text-play-wrong";

export const lineViolationMarkClassName = "aspect-square bg-play-wrong";

export const lineViolationMarkPlacementClassNames = {
  row: {
    start:
      "top-1/2 left-0 w-[85%] -translate-y-1/2 [clip-path:polygon(0_0,100%_50%,0_100%)]",
    end: "top-1/2 right-0 w-[85%] -translate-y-1/2 [clip-path:polygon(100%_0,0_50%,100%_100%)]",
  },
  column: {
    start:
      "top-0 left-1/2 h-[85%] -translate-x-1/2 [clip-path:polygon(0_0,100%_0,50%_100%)]",
    end: "bottom-0 left-1/2 h-[85%] -translate-x-1/2 [clip-path:polygon(0_100%,50%_0,100%_100%)]",
  },
} as const satisfies Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
>;
