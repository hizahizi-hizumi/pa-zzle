import type { ReactNode } from "react";
import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { keyFocusClassNames } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/key-focus";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import type { KotobaAteKeyGround } from "@/games/kotoba-ate/ui/mark-appearance";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

type KanaKeyButtonProps = {
  kana: KotobaAteKana;
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  disabled: boolean;
  onPress: (kana: KotobaAteKana) => void;
  pressTiming: KeyPressTiming;
  ground: KotobaAteKeyGround;
  className: string;
  children: ReactNode;
};

export function KanaKeyButton({
  kana,
  kanaMarks,
  disabled,
  onPress,
  pressTiming,
  ground,
  className,
  children,
}: KanaKeyButtonProps) {
  const pressHandlers = useTimedPressHandlers(() => onPress(kana), pressTiming);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={getKotobaAteKanaForms(kana)
        .filter((form) => form === kana || kanaMarks.has(form))
        .map((form) => describeKotobaAteKana(form, kanaMarks.get(form)))
        .join("。")}
      className={cn(
        "relative min-w-0 touch-manipulation select-none font-sans leading-none",
        keyFocusClassNames[ground],
        className,
      )}
      {...pressHandlers}
    >
      {children}
    </button>
  );
}
