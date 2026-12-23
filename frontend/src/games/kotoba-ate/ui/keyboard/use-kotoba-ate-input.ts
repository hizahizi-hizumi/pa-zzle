import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import {
  finishKotobaAteRomaji,
  readKotobaAteRomaji,
} from "@/games/kotoba-ate/puzzle/romaji";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { useReleasedButtonFocus } from "@/games/kotoba-ate/ui/keyboard/use-released-button-focus";

type KotobaAteInputOptions = {
  draft: string;
  draftReplaceable: boolean;
  disabled: boolean;
  keyboardAreaRef: RefObject<HTMLElement | null>;
  onPrepareForKana: () => void;
  onAppendKana: (kana: string) => void;
  onEraseKana: () => void;
  onChangeLastKanaForm: () => void;
  onSubmit: () => void;
};

export type KotobaAteInput = {
  pendingRomaji: string;
  erasable: boolean;
  /** 「決定」を押せば、文字の足りた言葉になるか。 */
  complete: boolean;
  pressKana: (kana: string) => void;
  erase: () => void;
  changeForm: () => void;
  submit: () => void;
  discardPending: () => void;
};

const romajiLetterPattern = /^[a-z'-]$/;
const physicalLetterPattern = /^Key([A-Z])$/;
const physicalSymbols: Readonly<Record<string, string>> = {
  Minus: "-",
  Quote: "'",
};

function readPhysicalLetter(code: string): string | undefined {
  return (
    physicalSymbols[code] ??
    physicalLetterPattern.exec(code)?.[1]?.toLowerCase()
  );
}

function readRomajiLetter(event: KeyboardEvent): string | null {
  // 日本語入力がオンのままだと key に打った文字が入らないので、キーの位置から読む。
  const converting = event.isComposing || event.key === "Process";
  const letter = converting
    ? readPhysicalLetter(event.code)
    : event.key.toLowerCase();
  return letter !== undefined && romajiLetterPattern.test(letter)
    ? letter
    : null;
}

function isOnPressable(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("button, a") !== null;
}

export function useKotobaAteInput({
  draft,
  draftReplaceable,
  disabled,
  keyboardAreaRef,
  onPrepareForKana,
  onAppendKana,
  onEraseKana,
  onChangeLastKanaForm,
  onSubmit,
}: KotobaAteInputOptions): KotobaAteInput {
  const [pendingRomaji, setPendingRomaji] = useState("");
  const releaseButtonFocus = useReleasedButtonFocus(keyboardAreaRef, disabled);

  function discardPending() {
    setPendingRomaji("");
  }

  function pressKana(kana: string) {
    discardPending();
    onAppendKana(kana);
  }

  function erase() {
    if (pendingRomaji === "") {
      onEraseKana();
    } else {
      setPendingRomaji(pendingRomaji.slice(0, -1));
    }
  }

  function changeForm() {
    discardPending();
    onChangeLastKanaForm();
  }

  function submit() {
    const kana = finishKotobaAteRomaji(pendingRomaji);
    if (kana !== "") {
      discardPending();
      onAppendKana(kana);
    }
    onSubmit();
  }

  function typeRomaji(letter: string) {
    const { kana, pending } = readKotobaAteRomaji(pendingRomaji, letter);
    const full = draft.length >= KOTOBA_ATE_WORD_LENGTH;
    if (full) {
      if (kana === "" && pending === "") {
        return;
      }
      onPrepareForKana();
      if (!draftReplaceable) {
        return;
      }
    }
    const keptLength = full ? 0 : draft.length;
    const fills = keptLength + kana.length >= KOTOBA_ATE_WORD_LENGTH;
    setPendingRomaji(fills ? "" : pending);
    if (kana !== "") {
      onAppendKana(kana);
    }
  }

  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    const { target } = event;
    // 入力欄に打った文字は、端末の変換を通すため、入力欄の側で読む。
    if (target instanceof HTMLInputElement) {
      return;
    }
    // Safari ではクリックでボタンにフォーカスが移らないため、body にフォーカスがあるときもキーを受ける。
    const targetsArea =
      target === document.body ||
      (target instanceof Node &&
        (keyboardAreaRef.current?.contains(target) ?? false));
    if (
      !targetsArea ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }

    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      releaseButtonFocus();
      erase();
      return;
    }
    if (event.repeat) {
      return;
    }
    if (event.key === "Enter") {
      if (!isOnPressable(target)) {
        event.preventDefault();
        submit();
      }
      return;
    }
    const letter = readRomajiLetter(event);
    if (letter !== null) {
      event.preventDefault();
      releaseButtonFocus();
      typeRomaji(letter);
    }
  });

  useEffect(() => {
    if (disabled) {
      return;
    }
    function receiveKeyDown(event: KeyboardEvent) {
      handleKeyDown(event);
    }
    window.addEventListener("keydown", receiveKeyDown);
    return () => window.removeEventListener("keydown", receiveKeyDown);
  }, [disabled]);

  return {
    pendingRomaji,
    erasable: draft !== "" || pendingRomaji !== "",
    complete:
      draft.length + finishKotobaAteRomaji(pendingRomaji).length ===
      KOTOBA_ATE_WORD_LENGTH,
    pressKana,
    erase,
    changeForm,
    submit,
    discardPending,
  };
}
