import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { GameProgress } from "@/games/play";
import {
  createTentsOperation,
  type TentsOperation,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import {
  getNextTentsPlacement,
  type TentsCycleDirection,
} from "@/games/tents/puzzle/transitions";
import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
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
  progress: GameProgress;
  clearStepCount: number;
  completeClearAnimation: () => void;
  cycle: (cellIndex: number, direction: TentsCycleDirection) => void;
  place: (cellIndex: number, placement: TentsPlacement) => void;
  sweep: (sweptCellIndices: readonly number[]) => void;
  endSweep: () => void;
  cancelSweep: () => void;
};

function neverSolved(): boolean {
  return false;
}

export function useTouchableExample(
  createInitialState: () => TentsFigureState,
  isSolved: (state: TentsFigureState) => boolean = neverSolved,
): TentsTouchableExample {
  const [initial] = useState(createInitialState);
  const [state, setState] = useState(initial);
  const [operation, setOperation] = useState<TentsOperation | null>(null);
  const operationIdRef = useRef(0);
  const sweepBaseRef = useRef<TentsFigureState | null>(null);
  const reportChange = useReportHowToPlayExampleChange();

  const [progress, setProgress] = useState<GameProgress>("playing");
  const clearStepCount = getTentsClearStepCount(
    state.board.squares.filter((square) => square === "tree").length,
  );

  // 例の目的の手を終えても、クリアの音は鳴らさない（GAME-007）。
  useTentsSoundEffects(operation, "playing", 0);

  const completeClearAnimation = useCallback(() => setProgress("result"), []);

  function apply(next: TentsFigureState): void {
    if (progress !== "playing" || isSameTentsExampleState(state, next)) {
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
    if (isSolved(next)) {
      setProgress("clearing");
    }
    reportChange(!isSameTentsExampleState(initial, next));
  }

  function place(cellIndex: number, placement: TentsPlacement): void {
    apply(placeTentsExampleCell(state, cellIndex, placement));
  }

  return {
    state,
    operation,
    progress,
    clearStepCount,
    completeClearAnimation,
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
