import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import {
  canEraseKotobaAteDraft,
  countKotobaAteDraftRoom,
  createKotobaAteDraft,
  findKotobaAteDraftCursor,
  type KotobaAteDraft,
  type KotobaAteKanaSource,
  type KotobaAteSlots,
  placeKanaInKotobaAteDraft,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  finishKotobaAteRomaji,
  readKotobaAteRomaji,
} from "@/games/kotoba-ate/puzzle/romaji";
import { useReleasedButtonFocus } from "@/games/kotoba-ate/ui/keyboard/use-released-button-focus";

type KotobaAteInputOptions = {
  draft: KotobaAteDraft;
  knownKana: KotobaAteSlots;
  draftReplaceable: boolean;
  /** 決定した言葉への返事を、まだ見せ終えていない。 */
  replying: boolean;
  disabled: boolean;
  keyboardAreaRef: RefObject<HTMLElement | null>;
  /** 文字や消すキーか、返事の途中の決定を受けた。言葉を変える知らせより先に届く。 */
  onStartInput: () => void;
  onPrepareForKana: () => void;
  onPlaceKana: (kana: string, source: KotobaAteKanaSource) => void;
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
  pressUnlocatedKana: (kana: string) => void;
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

function placeRomajiKana(
  draft: KotobaAteDraft,
  kana: string,
  knownKana: KotobaAteSlots,
): KotobaAteDraft {
  return [...kana].reduce(
    (current, character) =>
      placeKanaInKotobaAteDraft(current, character, knownKana, "romaji"),
    draft,
  );
}

/** 打ちかけの英字が、文字にならないまま入る場所をふさいでいるか。 */
function isBlockedByRomaji(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
  pendingRomaji: string,
): boolean {
  return (
    pendingRomaji !== "" &&
    finishKotobaAteRomaji(pendingRomaji) === "" &&
    findKotobaAteDraftCursor(draft, knownKana) !== null
  );
}

function completesWord(
  draft: KotobaAteDraft,
  knownKana: KotobaAteSlots,
  pendingRomaji: string,
): boolean {
  const finished = placeRomajiKana(
    draft,
    finishKotobaAteRomaji(pendingRomaji),
    knownKana,
  );
  return (
    !isBlockedByRomaji(draft, knownKana, pendingRomaji) &&
    !readKotobaAteDraftSlots(finished, knownKana).includes(null)
  );
}

export function useKotobaAteInput({
  draft,
  knownKana,
  draftReplaceable,
  replying,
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

  function press(kana: string, source: KotobaAteKanaSource) {
    onStartInput();
    discardPending();
    onPlaceKana(kana, source);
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
    if (replying) {
      onStartInput();
      return;
    }
    if (isBlockedByRomaji(draft, knownKana, pendingRomaji)) {
      onSubmitUnfinished();
      return;
    }
    const kana = finishKotobaAteRomaji(pendingRomaji);
    discardPending();
    if (placeRomajiKana(draft, kana, knownKana) !== draft) {
      onPlaceKana(kana, "romaji");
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
    const before = draftReplaceable
      ? createKotobaAteDraft(knownKana.length)
      : draft;
    const full = countKotobaAteDraftRoom(before, knownKana) === 0;
    if (draftReplaceable || full) {
      onPrepareForKana();
      if (full) {
        return;
      }
    }
    const after = placeRomajiKana(before, kana, knownKana);
    setPendingRomaji(
      countKotobaAteDraftRoom(after, knownKana) === 0 ? "" : pending,
    );
    if (kana !== "") {
      onPlaceKana(kana, "romaji");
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
    pressKana: (kana) => press(kana, "key"),
    pressUnlocatedKana: (kana) => press(kana, "unlocatedKana"),
    erase,
    changeForm,
    submit,
    discardPending,
  };
}
