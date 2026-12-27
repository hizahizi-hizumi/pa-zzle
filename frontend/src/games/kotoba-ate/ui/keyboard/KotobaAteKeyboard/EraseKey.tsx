import { Eraser } from "lucide-react";
import type { ReactNode } from "react";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import {
  type KeyPressTiming,
  useRepeatingHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";

type EraseKeyProps = {
  idle: boolean;
  disabled: boolean;
  onPress: () => void;
  pressTiming: KeyPressTiming;
  overlay?: ReactNode;
};

export function EraseKey({
  idle,
  disabled,
  onPress,
  pressTiming,
  overlay,
}: EraseKeyProps) {
  const handlers = useRepeatingHandlers(onPress, pressTiming, disabled);
  return (
    <ActionKey
      round
      state={idle ? "unavailable" : "available"}
      disabled={disabled}
      handlers={handlers}
      overlay={overlay}
    >
      <Eraser
        aria-hidden="true"
        className="size-[calc(var(--action-height)/2)]"
        strokeWidth={1.5}
      />
      <span className="sr-only">{KOTOBA_ATE_KEY_LABELS.erase}</span>
    </ActionKey>
  );
}
