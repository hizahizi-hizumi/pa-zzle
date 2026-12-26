import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteKanaText";
import { kanaAppearClassName } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import { useReleaseHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type UnlocatedKanaButtonProps = {
  kana: KotobaAteKana;
  placedInCurrentWord: boolean;
  disabled: boolean;
  onPress: () => void;
  overlay?: ReactNode;
};

export function UnlocatedKanaButton({
  kana,
  placedInCurrentWord,
  disabled,
  onPress,
  overlay,
}: UnlocatedKanaButtonProps) {
  const pressHandlers = useReleaseHandlers(onPress);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${kana}、答えのどこかに入る`}
      className={cn(
        // 見える丸より広く押せるようにする。
        "grid size-[calc(var(--unit)*52)] touch-manipulation select-none place-items-center rounded-full text-[length:calc(var(--unit)*23)] leading-none",
        kanaAppearClassName,
        keyFocusClassName,
      )}
      {...pressHandlers}
    >
      <span
        className={cn(
          "relative grid size-[calc(var(--unit)*40)] place-items-center rounded-full",
          placedInCurrentWord
            ? [playPartStyles.slot, "font-medium text-play-done"]
            : disabled
              ? "border-(length:--border-width-play-line) border-play-given font-semibold text-play-given"
              : [playPartStyles.touch, "font-semibold text-play-given"],
        )}
      >
        <KotobaAteKanaText kana={kana} />
        {overlay}
      </span>
    </button>
  );
}
