import type { ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { keyFocusClassNames } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/key-focus";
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
        "relative h-10.5 min-w-0 touch-manipulation select-none rounded-[5px] font-sans font-semibold text-[1.0625rem] leading-none",
        keyFocusClassNames.light,
        selected
          ? "bg-[#fbfaf6] text-[#23262b] shadow-[0_1px_2px_#0003]"
          : "text-[#55595f]",
      )}
      {...pressHandlers}
    >
      {kana}
      {overlay}
    </button>
  );
}
