import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { NumberPyramidNumberSource } from "@/games/number-pyramid/ui/board/number-source";
import { numberPyramidTone } from "@/games/number-pyramid/ui/number-pyramid-tone";
import { cn } from "@/lib/utils";

// 足し算で埋まった数は、遊ぶ人が入れた数と見分けられるよう、細くする。
const numberClassNames = {
  clue: cn(playPartStyles.given, playLargeDigitClassNames.given),
  entered: cn(playPartStyles.own, playLargeDigitClassNames.own),
  sum: "font-sans font-light text-(--number-pyramid-sum)",
} as const satisfies Record<NumberPyramidNumberSource, string>;

/** `playLargeDigitClassNames` で細くした字は、小さいマスでは線が弱く見えるので、細くする前の太さに戻す。 */
const smallCellNumberClassNames = {
  clue: "@max-[3.25rem]:font-semibold",
  entered: "@max-[3.25rem]:font-medium",
  sum: "@max-[3.25rem]:font-normal",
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

/** マスの大きさで決まる字の太さ。マスの幅を測る入れ物の中で使う。 */
export function getNumberPyramidSmallCellNumberClassName({
  source,
  violating,
}: Pick<NumberPyramidCellToneInput, "source" | "violating">): string {
  return smallCellNumberClassNames[
    violating && source === "entered" ? "clue" : source
  ];
}
