import { type RefObject, useEffect, useEffectEvent } from "react";
import { useReleasedButtonFocus } from "@/components/released-button-focus";
import { readRomajiLetter } from "@/components/romaji-key-event";
import { KANJI_CANDIDATE_COLUMNS } from "@/games/wado-kaichin/ui/reading/candidate-columns";

type ReadingKeyboardOptions = {
  areaRef: RefObject<HTMLElement | null>;
  candidatesRef: RefObject<HTMLDivElement | null>;
  disabled: boolean;
  onTypeRomaji: (letter: string) => void;
  onErase: () => void;
};

const candidateSteps: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -KANJI_CANDIDATE_COLUMNS,
  ArrowDown: KANJI_CANDIDATE_COLUMNS,
};

/** ローマ字で読みを打ち、矢印で候補の漢字にフォーカスを移す。移した漢字は、ボタンなので Enter で入る。 */
export function useReadingKeyboard({
  areaRef,
  candidatesRef,
  disabled,
  onTypeRomaji,
  onErase,
}: ReadingKeyboardOptions): void {
  const { releaseFocus, moveFocusByKey } = useReleasedButtonFocus(
    areaRef,
    disabled,
  );

  /** 候補を選んでいなければ、どの矢印でも最初の候補へ移る。 */
  function moveToCandidate(step: number): boolean {
    const candidates: Element[] = [
      ...(candidatesRef.current?.querySelectorAll("button") ?? []),
    ];
    const { activeElement } = document;
    const current = activeElement ? candidates.indexOf(activeElement) : -1;
    const next = candidates[current === -1 ? 0 : current + step];
    if (next instanceof HTMLElement) {
      moveFocusByKey(next);
    }
    return candidates.length > 0;
  }

  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    const { target } = event;
    // Safari ではクリックでボタンにフォーカスが移らないため、body にフォーカスがあるときもキーを受ける。
    const targetsArea =
      target === document.body ||
      (target instanceof Node && (areaRef.current?.contains(target) ?? false));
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
      releaseFocus();
      onErase();
      return;
    }
    const step = candidateSteps[event.key];
    if (step !== undefined) {
      if (moveToCandidate(step)) {
        event.preventDefault();
      }
      return;
    }
    if (event.repeat) {
      // 候補へ移った Enter を押し続けても、移った先の漢字を入れない。
      if (event.key === "Enter") {
        event.preventDefault();
      }
      return;
    }
    if (event.key === "Enter") {
      const onPressable =
        target instanceof Element && target.closest("button, a") !== null;
      if (!onPressable && moveToCandidate(0)) {
        event.preventDefault();
      }
      return;
    }
    const letter = readRomajiLetter(event);
    if (letter !== null) {
      event.preventDefault();
      releaseFocus();
      onTypeRomaji(letter);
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
}
