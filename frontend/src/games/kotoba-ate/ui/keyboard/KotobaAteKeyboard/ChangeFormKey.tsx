import type { ReactNode } from "react";
import {
  getNextKotobaAteKanaForm,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { ChangeFormLabel } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ChangeFormLabel";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import type { KotobaAteKeyGround } from "@/games/kotoba-ate/ui/mark-appearance";

type ChangeFormKeyProps = {
  ground: KotobaAteKeyGround;
  lastKana: KotobaAteKana | undefined;
  idle: boolean;
  disabled: boolean;
  onPress: () => void;
  pressTiming: KeyPressTiming;
  overlay?: ReactNode;
};

const exampleKana = "は";

export function ChangeFormKey({
  ground,
  lastKana,
  idle,
  disabled,
  onPress,
  pressTiming,
  overlay,
}: ChangeFormKeyProps) {
  const changeable =
    lastKana !== undefined && getNextKotobaAteKanaForm(lastKana) !== lastKana;
  function changeForm() {
    if (changeable) {
      onPress();
    }
  }
  const handlers = useTimedPressHandlers(changeForm, pressTiming);
  const shownKana = changeable ? lastKana : exampleKana;
  return (
    <ActionKey
      ground={ground}
      tone={changeable && !idle ? "edit" : "edit-idle"}
      disabled={disabled}
      handlers={handlers}
      overlay={overlay}
    >
      <span className="flex flex-col items-center gap-0.5 text-[length:calc(var(--key-text)*0.9375)] leading-none">
        <ChangeFormLabel />
        <span
          aria-hidden="true"
          className="font-normal text-[length:calc(var(--key-text)*0.8125)]"
        >
          {shownKana}→{getNextKotobaAteKanaForm(shownKana)}
        </span>
      </span>
    </ActionKey>
  );
}
