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
  /** 直前の操作。本番の盤面と同じく、置いた電球の光を伸ばすのに使う。 */
  operation: LightUpOperation | null;
  cycle: (cellIndex: number, direction: LightUpCycleDirection) => void;
  place: (cellIndex: number, placement: LightUpPlacement) => void;
};

/**
 * 触れる例の状態。本番の盤面と同じく、押した床を巡る順に変え、柱は押しても変えず音も鳴らさない。
 * 音は本番と同じ関数で鳴らす。例は解き終える盤面ではないので、クリア音は鳴らさない。
 * 変えるたびに最初の姿から変わったかを例を並べる面に知らせ、最初の姿に戻すときは面が例を作り直す。
 */
export function useTouchableExample(
  figure: LightUpHowToPlayBoard,
): LightUpTouchableExample {
  const [example, setExample] = useState(() =>
    createLightUpExampleBoard(figure),
  );
  const [operation, setOperation] = useState<LightUpOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useLightUpSoundEffects(operation, "playing", 0);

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
    reportChange(differsFromInitialLightUpExample(figure, change.example));
  }

  return {
    example,
    operation,
    cycle(cellIndex, direction) {
      apply(cellIndex, tapLightUpExampleCell(example, cellIndex, direction));
    },
    place(cellIndex, placement) {
      apply(cellIndex, placeLightUpExampleCell(example, cellIndex, placement));
    },
  };
}
