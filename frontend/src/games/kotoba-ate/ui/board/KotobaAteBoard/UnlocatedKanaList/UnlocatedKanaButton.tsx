import type { ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteKanaText";
import { kanaAppearClassName } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import { useReleaseHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type UnlocatedKanaButtonProps = {
  kana: KotobaAteKana;
  /** 今の言葉に置いてある。 */
  used: boolean;
  disabled: boolean;
  onPress: () => void;
  overlay?: ReactNode;
};

export function UnlocatedKanaButton({
  kana,
  used,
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
        "relative grid size-[min(11cqh,3.125rem)] touch-manipulation select-none place-items-center rounded-full border-3 border-current font-bold text-(--kotoba-known) text-[length:min(6.4cqh,1.75rem)] leading-none",
        kanaAppearClassName,
        keyFocusClassName,
        used && "opacity-30",
      )}
      {...pressHandlers}
    >
      <KotobaAteKanaText kana={kana} />
      {overlay}
    </button>
  );
}
