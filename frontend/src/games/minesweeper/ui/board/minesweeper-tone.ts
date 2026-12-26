import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

/** 伏せたマスは、開いたマスの明るい面とも背景とも見分けられる中間の濃さにするので、共通の色とは別に決める。 */
export const minesweeperToneClassNames = {
  covered: "bg-[#98a852] fill-[#98a852]",
  coveredRule:
    "outline-[color-mix(in_oklab,#98a852_40%,var(--play-line-color))] stroke-[color-mix(in_oklab,#98a852_40%,var(--play-line-color))] stroke-(length:--border-width-play-rule) fill-none [vector-effect:non-scaling-stroke]",
  coveredEdge:
    "stroke-play-line stroke-(length:--border-width-play-line) fill-none [vector-effect:non-scaling-stroke]",
  clearedMineFace: "fill-play-line",
} as const;

const ONE_CLASS_NAME = "font-medium text-play-line";
const TWO_CLASS_NAME =
  "font-semibold text-[color-mix(in_oklab,var(--play-line-color),var(--play-given))]";
const LARGE_NUMBER_CLASS_NAME = "font-extrabold text-play-given";

/** 大きい数字ほど濃く太くして、手がかりの多い所を、字を1つずつ読む前に見つけられるようにする。 */
export function getMinesweeperNumberClassName({
  adjacentMineCount,
  settled,
}: {
  adjacentMineCount: number;
  settled: boolean;
}): string {
  if (settled) {
    return cn(playPartStyles.done, "font-normal");
  }
  return cn(
    playPartStyles.given,
    adjacentMineCount === 1
      ? ONE_CLASS_NAME
      : adjacentMineCount === 2
        ? TWO_CLASS_NAME
        : LARGE_NUMBER_CLASS_NAME,
  );
}
