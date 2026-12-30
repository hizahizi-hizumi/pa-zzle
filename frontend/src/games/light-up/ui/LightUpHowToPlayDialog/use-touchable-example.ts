import { useRef, useState } from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  getLightUpOperationType,
  type LightUpOperation,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpInputMode } from "@/games/light-up/puzzle/transitions";
import {
  createLightUpExampleBoard,
  differsFromInitialLightUpExample,
  type LightUpExampleBoard,
  type LightUpExampleChange,
  placeLightUpExampleCell,
  pressLightUpExampleCell,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import type { LightUpHowToPlayBoard } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
import type { PressButton } from "@/games/press-button";

export type LightUpTouchableExample = {
  example: LightUpExampleBoard;
  operation: LightUpOperation | null;
  inputMode: LightUpInputMode;
  toggleMarkInput: () => void;
  press: (cellIndex: number, button: PressButton) => void;
  place: (cellIndex: number, placement: LightUpPlacement) => void;
};

export function useTouchableExample(
  figure: LightUpHowToPlayBoard,
): LightUpTouchableExample {
  const [example, setExample] = useState(() =>
    createLightUpExampleBoard(figure),
  );
  const [operation, setOperation] = useState<LightUpOperation | null>(null);
  const [inputMode, setInputMode] = useState<LightUpInputMode>("bulb");
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useLightUpSoundEffects(operation, "playing", 0);

  function reportState(
    nextExample: LightUpExampleBoard,
    nextInputMode: LightUpInputMode,
  ): void {
    reportChange(
      nextInputMode !== "bulb" ||
        differsFromInitialLightUpExample(figure, nextExample),
    );
  }

  function apply(cellIndex: number, change: LightUpExampleChange): void {
    if (!change.changed) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: getLightUpOperationType(change.placement),
      cellIndex,
    });
    setExample(change.example);
    reportState(change.example, inputMode);
  }

  return {
    example,
    operation,
    inputMode,
    toggleMarkInput() {
      const next = inputMode === "mark" ? "bulb" : "mark";
      setInputMode(next);
      reportState(example, next);
    },
    press(cellIndex, button) {
      apply(
        cellIndex,
        pressLightUpExampleCell(example, cellIndex, button, inputMode),
      );
    },
    place(cellIndex, placement) {
      apply(cellIndex, placeLightUpExampleCell(example, cellIndex, placement));
    },
  };
}
