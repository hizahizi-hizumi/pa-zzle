import type { ReactNode } from "react";
import { keyFocusClassName } from "@/components/key-focus";
import { useTimedPressHandlers } from "@/components/key-press";
import { playPartStyles } from "@/components/play-part-styles";
import type { Kana } from "@/games/kana";
import { cn } from "@/lib/utils";

type KanaKeyProps = {
  name: string;
  kana: Kana;
  /** 行のように、選ばれたままになるキーだけに渡す。 */
  selected?: boolean;
  /** 隣のキーとすき間なくつなぐか。 */
  joined?: boolean;
  place?: { row?: number; column?: number };
  disabled: boolean;
  cue: ReactNode;
  onPress: () => void;
};

export function KanaKey({
  name,
  kana,
  selected,
  joined = false,
  place,
  disabled,
  cue,
  onPress,
}: KanaKeyProps) {
  const pressHandlers = useTimedPressHandlers(onPress, "touch");
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      disabled={disabled}
      style={{ gridRow: place?.row, gridColumn: place?.column }}
      className={cn(
        "relative h-10 min-w-0 touch-manipulation select-none font-medium font-ui text-[1.25rem] text-play-given leading-none",
        joined &&
          "h-full border-play-rule-strong not-first:border-l-(length:--border-width-play-rule)",
        selected
          ? playPartStyles.selectedFace
          : [playPartStyles.touch, !disabled && playPartStyles.touchHover],
        keyFocusClassName,
      )}
      {...pressHandlers}
    >
      {kana}
      {cue}
    </button>
  );
}
