import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import {
  canEraseKotobaAteDraft,
  countKotobaAteDraftRoom,
  type KotobaAteDraft,
  type KotobaAteSlots,
  placeKanaInKotobaAteDraft,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  finishKotobaAteRomaji,
  readKotobaAteRomaji,
} from "@/games/kotoba-ate/puzzle/romaji";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { useReleasedButtonFocus } from "@/games/kotoba-ate/ui/keyboard/use-released-button-focus";

type KotobaAteInputOptions = {
  draft: KotobaAteDraft;
  knownKana: KotobaAteSlots;
  draftReplaceable: boolean;
  disabled: boolean;
  keyboardAreaRef: RefObject<HTMLElement | null>;
  /** 文字や消すキーを受けた。言葉を変える知らせより先に届く。 */
  onStartInput: () => void;
  onPrepareForKana: () => void;
  onPlaceKana: (kana: string) => void;
  onEraseKana: () => void;
  onChangeKanaForm: () => void;
  onSubmit: () => void;
  /** 文字にならないローマ字が残ったまま決定した。 */
  onSubmitUnfinished: () => void;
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

function completesWord(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
  pendingRomaji: string,
): boolean {
  const kana = finishKotobaAteRomaji(pendingRomaji);
  if (pendingRomaji !== "" && kana === "") {
    return false;
  }
  const finished =
    kana === "" ? draft : placeKanaInKotobaAteDraft(draft, kana, knownKana);
  return !readKotobaAteDraftSlots(finished, knownKana).includes(null);
}

export function useKotobaAteInput({
  draft,
  knownKana,
  draftReplaceable,
  disabled,
  keyboardAreaRef,
  onStartInput,
  onPrepareForKana,
  onPlaceKana,
  onEraseKana,
  onChangeKanaForm,
  onSubmit,
  onSubmitUnfinished,
}: KotobaAteInputOptions): KotobaAteInput {
  const [pendingRomaji, setPendingRomaji] = useState("");
  const releaseButtonFocus = useReleasedButtonFocus(keyboardAreaRef, disabled);

  function discardPending() {
    setPendingRomaji("");
  }

  function pressKana(kana: string) {
    onStartInput();
    discardPending();
    onPlaceKana(kana);
  }

  function erase() {
    onStartInput();
    if (pendingRomaji === "") {
      onEraseKana();
    } else {
      setPendingRomaji(pendingRomaji.slice(0, -1));
    }
  }

  function changeForm() {
    onStartInput();
    discardPending();
    onChangeKanaForm();
  }

  function submit() {
    const kana = finishKotobaAteRomaji(pendingRomaji);
    if (pendingRomaji !== "" && kana === "") {
      onSubmitUnfinished();
      return;
    }
    if (kana !== "") {
      discardPending();
      onPlaceKana(kana);
    }
    onSubmit();
  }

  function typeRomaji(letter: string) {
    const { kana, pending } = readKotobaAteRomaji(pendingRomaji, letter);
    if (kana === "" && pending === "") {
      discardPending();
      return;
    }
    onStartInput();
    const room = draftReplaceable
      ? KOTOBA_ATE_WORD_LENGTH
      : countKotobaAteDraftRoom(draft, knownKana);
    if (draftReplaceable || room === 0) {
      onPrepareForKana();
      if (!draftReplaceable) {
        return;
      }
    }
    setPendingRomaji(kana.length >= room ? "" : pending);
    if (kana !== "") {
      onPlaceKana(kana);
    }
  }

  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    const { target } = event;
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
    erasable: canEraseKotobaAteDraft(draft) || pendingRomaji !== "",
    complete: completesWord(draft, knownKana, pendingRomaji),
    pressKana,
    erase,
    changeForm,
    submit,
    discardPending,
  };
}
