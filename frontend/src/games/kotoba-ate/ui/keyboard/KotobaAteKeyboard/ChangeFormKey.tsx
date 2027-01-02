import type { ReactNode } from "react";
import { KanaFormMark } from "@/components/KanaFormMark";
import {
  type KeyPressTiming,
  useTimedPressHandlers,
} from "@/components/key-press";
import { getNextKanaForm, type Kana } from "@/games/kana";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";

type ChangeFormKeyProps = {
  changeableKana: Kana | null;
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
    getNextKanaForm(changeableKana) !== changeableKana;
  function changeForm() {
    if (changeable) {
      onPress();
    }
  }
  const handlers = useTimedPressHandlers(changeForm, pressTiming);
  return (
    <ActionKey
      round
      state={changeable && !idle ? "available" : "unavailable"}
      disabled={disabled}
      handlers={handlers}
      overlay={overlay}
    >
      <span className="sr-only">{KOTOBA_ATE_KEY_LABELS.changeForm}</span>
      <KanaFormMark />
    </ActionKey>
  );
}
