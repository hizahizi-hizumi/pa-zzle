import { type RefObject, useEffect, useEffectEvent } from "react";

import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  getNumberPyramidKeyCommand,
  moveNumberPyramidCellByKey,
  type NumberPyramidKeyCommand,
} from "@/games/number-pyramid/ui/board/keyboard-input";

type NumberPyramidKeyboardOptions = {
  areaRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** どこにもフォーカスが無い間も受けるか。 */
  receivesUnfocused?: boolean;
  clues: NumberPyramidBoard;
  selectedCellIndex: number | null;
  onSelectCell: (cellIndex: number) => void;
  onCommand: (command: NumberPyramidKeyCommand) => void;
};

function focusCell(area: HTMLElement | null, cellIndex: number): void {
  area
    ?.querySelector<HTMLElement>(`[data-pyramid-cell="${cellIndex}"]`)
    ?.focus({ preventScroll: true });
}

export function useNumberPyramidKeyboard({
  areaRef,
  enabled,
  receivesUnfocused = true,
  clues,
  selectedCellIndex,
  onSelectCell,
  onCommand,
}: NumberPyramidKeyboardOptions): void {
  const handleKeyDown = useEffectEvent(function handleKeyDown(
    event: KeyboardEvent,
  ) {
    // メニューやダイアログはプレイ画面の外へ描画されるので、そこでの操作は盤面へ流さない。
    const { target } = event;
    const area = areaRef.current;
    const targetsArea =
      (receivesUnfocused && target === document.body) ||
      (target instanceof Node && (area?.contains(target) ?? false));
    if (!targetsArea || event.defaultPrevented) {
      return;
    }

    const command = getNumberPyramidKeyCommand(event);
    if (command !== null) {
      event.preventDefault();
      // 押し続けた数字とメモの切り替えで、数が入っては替わるのを繰り返さない。
      const repeatable = command.type === "erase" || command.type === "undo";
      if (!event.repeat || repeatable) {
        onCommand(command);
      }
      return;
    }

    const modified =
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    const cellIndex = modified
      ? null
      : moveNumberPyramidCellByKey(event.key, clues, selectedCellIndex);
    if (cellIndex !== null) {
      event.preventDefault();
      focusCell(area, cellIndex);
      onSelectCell(cellIndex);
    }
  });

  // 待ったで選ぶマスが替わったとき、前のマスに枠を残さない。
  useEffect(() => {
    const focusedCell = areaRef.current?.querySelector(
      "[data-pyramid-cell]:focus",
    );
    if (focusedCell && selectedCellIndex !== null) {
      focusCell(areaRef.current, selectedCellIndex);
    }
  }, [areaRef, selectedCellIndex]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    function listen(event: KeyboardEvent) {
      handleKeyDown(event);
    }
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [enabled]);
}
