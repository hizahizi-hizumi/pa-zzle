import { V } from "@/games/takuzu/ui/board/terminal-geometry";
import type { TakuzuLine } from "@/games/takuzu/puzzle/board";

/** 3つ以上並んだ数字のうち、直せる入れた数字だけを赤い面に載せ、最初からある数字は字だけを赤くする。 */
export const runViolationFaceClassName = "bg-play-wrong";

export const runViolationDigitClassNames = {
  given:
    "group-data-violated:text-play-wrong group-focus-visible:group-data-violated:text-[color-mix(in_oklab,var(--play-wrong)_75%,black)]",
  placed: "group-data-violated:text-play-touch",
} as const;

export const lineViolationTextClassName = "text-play-wrong";

export const lineViolationBarClassName = "bg-play-wrong";

/** 数字の「1」やマスの下線に見えないよう、盤の外枠の線の上に、行・列の端から端までの長さで付ける。 */
const TRIANGLE = V.startsWith("2") || V === "4";
const triangles = {
  row: {
    start: "top-1/2 -left-2.5 size-2.5 -translate-y-1/2 [clip-path:polygon(0_0,100%_50%,0_100%)]",
    end: "top-1/2 -right-2.5 size-2.5 -translate-y-1/2 [clip-path:polygon(100%_0,0_50%,100%_100%)]",
  },
  column: {
    start: "-top-2.5 left-1/2 size-2.5 -translate-x-1/2 [clip-path:polygon(0_0,100%_0,50%_100%)]",
    end: "-bottom-2.5 left-1/2 size-2.5 -translate-x-1/2 [clip-path:polygon(0_100%,100%_100%,50%_0)]",
  },
};
const bars = {
  row: {
    start: "inset-y-px left-0 w-1",
    end: "inset-y-px right-0 w-1",
  },
  column: {
    start: "inset-x-px top-0 h-1",
    end: "inset-x-px bottom-0 h-1",
  },
} as const;

export const lineViolationBarPlacementClassNames: Record<
  TakuzuLine["axis"],
  Record<"start" | "end", string>
> = TRIANGLE ? triangles : bars;
