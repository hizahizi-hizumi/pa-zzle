import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  getLightUpOperationType,
  type LightUpOperation,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import {
  createLightUpExampleBoard,
  differsFromInitialLightUpExample,
  type LightUpExampleBoard,
  type LightUpExampleChange,
  placeLightUpExampleCell,
  tapLightUpExampleCell,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import type { LightUpHowToPlayBoard } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";

export type LightUpTouchableExample = {
  example: LightUpExampleBoard;
  cycle: (cellIndex: number, direction: LightUpCycleDirection) => void;
  place: (cellIndex: number, placement: LightUpPlacement) => void;
};

export function useTouchableExample(
  figure: LightUpHowToPlayBoard,
): LightUpTouchableExample {
  const [example, setExample] = useState(() =>
    createLightUpExampleBoard(figure),
  );
  const [operation, setOperation] = useState<LightUpOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useLightUpSoundEffects(operation, "playing");

  function apply(change: LightUpExampleChange): void {
    if (!change.changed) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: getLightUpOperationType(change.placement),
    });
    setExample(change.example);
    reportChange(differsFromInitialLightUpExample(figure, change.example));
  }

  return {
    example,
    cycle(cellIndex, direction) {
      apply(tapLightUpExampleCell(example, cellIndex, direction));
    },
    place(cellIndex, placement) {
      apply(placeLightUpExampleCell(example, cellIndex, placement));
    },
  };
}
