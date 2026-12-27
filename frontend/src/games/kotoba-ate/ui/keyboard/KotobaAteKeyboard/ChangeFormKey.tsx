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

type ChangeFormKeyProps = {
  changeableKana: KotobaAteKana | null;
  idle: boolean;
  disabled: boolean;
  onPress: () => void;
  pressTiming: KeyPressTiming;
  overlay?: ReactNode;
};

export function ChangeFormKey({
  changeableKana,
  idle,
  disabled,
  onPress,
  pressTiming,
  overlay,
}: ChangeFormKeyProps) {
  const changeable =
    changeableKana !== null &&
    getNextKotobaAteKanaForm(changeableKana) !== changeableKana;
  function changeForm() {
    if (changeable) {
      onPress();
    }
  }
  const handlers = useTimedPressHandlers(changeForm, pressTiming);
  return (
    <ActionKey
      state={changeable && !idle ? "available" : "unavailable"}
      disabled={disabled}
      handlers={handlers}
      overlay={overlay}
      round
    >
      <ChangeFormLabel />
    </ActionKey>
  );
}
