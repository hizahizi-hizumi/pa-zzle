import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { kanaCenteringClassName } from "@/games/kotoba-ate/ui/kana-font";
import { kanaKeyDividerClassName } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/key-divider";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type KanaRowTabProps = {
  kana: KotobaAteKana;
  selected: boolean;
  first: boolean;
  /** 回数を使い切って、もう押せないか。 */
  faded: boolean;
  disabled: boolean;
  onSelect: () => void;
  pressTiming: KeyPressTiming;
  overlay: ReactNode;
};

export function KanaRowTab({
  kana,
  selected,
  first,
  faded,
  disabled,
  onSelect,
  pressTiming,
  overlay,
}: KanaRowTabProps) {
  const pressHandlers = useTimedPressHandlers(onSelect, pressTiming);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${kana}行`}
      aria-pressed={selected}
      className={cn(
        // 見える面より上へ少し広く押せるようにする。
        "relative before:absolute before:inset-x-0 before:-top-1 before:bottom-0 min-w-0 touch-manipulation select-none font-medium font-ui text-play-given text-[1.0625rem] leading-none",
        selected
          ? playPartStyles.selectedFace
          : [
              !faded && playPartStyles.touch,
              !disabled && playPartStyles.touchHover,
            ],
        !first && kanaKeyDividerClassName,
        keyFocusClassName,
      )}
      {...pressHandlers}
    >
      <span className={kanaCenteringClassName}>{kana}</span>
      {overlay}
    </button>
  );
}
