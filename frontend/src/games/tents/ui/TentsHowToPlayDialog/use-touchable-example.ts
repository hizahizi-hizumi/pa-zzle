import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  createTentsOperation,
  type TentsOperation,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import {
  getNextTentsPlacement,
  type TentsCycleDirection,
} from "@/games/tents/puzzle/transitions";
import {
  isSameTentsExampleState,
  placeTentsExampleCell,
  sweepTentsExampleGrass,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import type { TentsFigureState } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { useTentsSoundEffects } from "@/games/tents/ui/use-tents-sound-effects";

export type TentsTouchableExample = {
  state: TentsFigureState;
  operation: TentsOperation | null;
  cycle: (cellIndex: number, direction: TentsCycleDirection) => void;
  place: (cellIndex: number, placement: TentsPlacement) => void;
  sweep: (sweptCellIndices: readonly number[]) => void;
  endSweep: () => void;
  cancelSweep: () => void;
};

export function useTouchableExample(
  createInitialState: () => TentsFigureState,
): TentsTouchableExample {
  const [initial] = useState(createInitialState);
  const [state, setState] = useState(initial);
  const [operation, setOperation] = useState<TentsOperation | null>(null);
  const operationIdRef = useRef(0);
  const sweepBaseRef = useRef<TentsFigureState | null>(null);
  const reportChange = useReportHowToPlayExampleChange();

  useTentsSoundEffects(operation, "playing", 0);

  function apply(next: TentsFigureState): void {
    if (isSameTentsExampleState(state, next)) {
      return;
    }
    operationIdRef.current += 1;
    setOperation(
      createTentsOperation(
        operationIdRef.current,
        state.placements,
        next.placements,
      ),
    );
    setState(next);
    reportChange(!isSameTentsExampleState(initial, next));
  }

  function place(cellIndex: number, placement: TentsPlacement): void {
    apply(placeTentsExampleCell(state, cellIndex, placement));
  }

  return {
    state,
    operation,
    cycle(cellIndex, direction) {
      place(
        cellIndex,
        getNextTentsPlacement(state.placements[cellIndex] ?? null, direction),
      );
    },
    place,
    // 指を戻すと草も戻るよう、なぞっている間はいつもなぞり始める前の盤面から生やし直す。
    sweep(sweptCellIndices) {
      sweepBaseRef.current ??= state;
      apply(sweepTentsExampleGrass(sweepBaseRef.current, sweptCellIndices));
    },
    endSweep() {
      sweepBaseRef.current = null;
    },
    cancelSweep() {
      const base = sweepBaseRef.current;
      sweepBaseRef.current = null;
      if (base !== null) {
        setState(base);
        setOperation(null);
        reportChange(!isSameTentsExampleState(initial, base));
      }
    },
  };
}
