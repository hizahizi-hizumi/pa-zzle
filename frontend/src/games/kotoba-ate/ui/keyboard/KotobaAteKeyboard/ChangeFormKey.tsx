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

const exampleKana = "は";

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
  const shownKana = changeable ? changeableKana : exampleKana;
  return (
    <ActionKey
      state={changeable && !idle ? "available" : "unavailable"}
      disabled={disabled}
      handlers={handlers}
      overlay={overlay}
    >
      <span className="flex flex-col items-center gap-[0.17em] font-medium leading-none">
        <ChangeFormLabel />
        <span
          aria-hidden="true"
          className="flex items-center gap-1 text-[length:calc(var(--key-text)*0.8125)]"
        >
          {shownKana}
          <svg
            viewBox="-1 -5 12 10"
            className="w-[0.92em] fill-none stroke-[1.2] stroke-current"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M0 0h10M6.5 -3.5L10 0L6.5 3.5" />
          </svg>
          {getNextKotobaAteKanaForm(shownKana)}
        </span>
      </span>
    </ActionKey>
  );
}
