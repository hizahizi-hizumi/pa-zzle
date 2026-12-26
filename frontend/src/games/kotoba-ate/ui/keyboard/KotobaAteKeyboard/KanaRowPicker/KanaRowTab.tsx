import type { ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { kanaCenteringClassName } from "@/games/kotoba-ate/ui/kana-font";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type KanaRowTabProps = {
  kana: KotobaAteKana;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  pressTiming: KeyPressTiming;
  overlay: ReactNode;
};

export function KanaRowTab({
  kana,
  selected,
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
        "relative before:absolute before:inset-x-0 before:-top-1 before:bottom-0 min-w-0 touch-manipulation select-none font-ui text-play-given text-[1.0625rem] leading-none",
        keyFocusClassName,
        selected ? "font-bold" : "font-medium",
      )}
      {...pressHandlers}
    >
      <span className={kanaCenteringClassName}>{kana}</span>
      {overlay}
    </button>
  );
}
