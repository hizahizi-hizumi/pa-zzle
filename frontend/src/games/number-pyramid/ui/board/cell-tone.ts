import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

/** `sum` は足し算で埋まった数。 */
export type NumberPyramidNumberSource = "clue" | "entered" | "sum";

/**
 * - `sum`: 遊ぶ人が入れた数と見分けられるよう、細く薄くする。
 * - `memoOnSelected`: 選んだ面の上では、計算した色では小さいメモの字が沈むので、さらに濃くする。
 */
export const numberPyramidTone = {
  sum: "color-mix(in oklab, var(--play-own-color) 86%, var(--play-ground-color))",
  memoOnSelected: "color-mix(in oklab, var(--play-own-color) 25%, #1b2026)",
  wrongOnSelected: "color-mix(in oklab, var(--play-wrong) 75%, black)",
} as const;

const numberClassNames = {
  clue: cn(playPartStyles.given, playLargeDigitClassNames.given),
  entered: cn(playPartStyles.own, playLargeDigitClassNames.own),
  sum: "font-sans font-light text-(--number-pyramid-sum)",
} as const satisfies Record<NumberPyramidNumberSource, string>;

type NumberPyramidCellToneInput = {
  source: NumberPyramidNumberSource;
  selected: boolean;
  violating: boolean;
};

/** 直せるのは自分で入れた数なので、合わない所では、その面だけを塗り、ほかの数は字だけを赤くする。 */
export function getNumberPyramidCellToneClassName({
  source,
  selected,
  violating,
}: NumberPyramidCellToneInput): string {
  const fillsWrongFace = violating && source === "entered";
  return cn(
    numberClassNames[source],
    selected && [
      playPartStyles.selectedFace,
      "[--play-memo:var(--number-pyramid-memo-on-selected)]",
      source === "sum" && "text-(--play-own-on-selected)",
    ],
    violating &&
      !fillsWrongFace &&
      (selected
        ? "text-(--number-pyramid-wrong-on-selected)"
        : "text-play-wrong"),
    fillsWrongFace && [
      playPartStyles.wrongFace,
      playPartStyles.onFilledFace,
      playLargeDigitClassNames.given,
      selected && "inset-ring-3 inset-ring-play-selected",
    ],
  );
}

/** 合わない所が赤くなる前の色。 */
export function getNumberPyramidCellCalmColors(
  source: NumberPyramidNumberSource,
  selected: boolean,
): { color: string; backgroundColor: string } {
  const color = {
    clue: "var(--play-given)",
    entered: "var(--play-own-color)",
    sum: numberPyramidTone.sum,
  }[source];
  return {
    color:
      selected && source !== "clue" ? "var(--play-own-on-selected)" : color,
    backgroundColor: selected ? "var(--play-selected)" : "transparent",
  };
}
