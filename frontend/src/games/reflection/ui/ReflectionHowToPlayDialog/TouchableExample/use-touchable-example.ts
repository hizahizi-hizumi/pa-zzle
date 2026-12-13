import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { GameProgress } from "@/games/play";
import {
  createReflectionOperation,
  type ReflectionOperation,
} from "@/games/reflection/play/use-reflection-play";
import type { ReflectionCueTarget } from "@/games/reflection/ui/board/cue";
import {
  clearReflectionExampleSelection,
  createReflectionExampleBoard,
  hasReflectionExampleChanged,
  type ReflectionExampleBoard,
  removeReflectionExamplePiece,
  tapReflectionExample,
} from "@/games/reflection/ui/ReflectionHowToPlayDialog/example-board";
import type { ReflectionHowToPlayExample } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";
import { useReflectionSoundEffects } from "@/games/reflection/ui/use-reflection-sound-effects";

type ReflectionTouchableExample = {
  board: ReflectionExampleBoard;
  progress: GameProgress;
  tap: (target: ReflectionCueTarget) => void;
  removePiece: (cellIndex: number) => void;
  finishClearAnimation: () => void;
};

export function useTouchableExample(
  example: ReflectionHowToPlayExample,
  initialBoard?: ReflectionExampleBoard,
): ReflectionTouchableExample {
  const [initial] = useState(
    () => initialBoard ?? createReflectionExampleBoard(example),
  );
  const [board, setBoard] = useState(initial);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const [operation, setOperation] = useState<ReflectionOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  const progress: GameProgress =
    board.session.status !== "cleared"
      ? "playing"
      : clearAnimationDone
        ? "result"
        : "clearing";

  useReflectionSoundEffects(operation, progress);
  useHowToPlayExampleSelection(
    board.session.selection !== null,
    cancelSelection,
  );

  function apply(next: ReflectionExampleBoard): void {
    if (next === board) {
      return;
    }
    operationIdRef.current += 1;
    setOperation(
      createReflectionOperation(
        operationIdRef.current,
        board.session,
        next.session,
      ),
    );
    setBoard(next);
    reportChange(hasReflectionExampleChanged(next, initial));
  }

  function cancelSelection(): void {
    apply(clearReflectionExampleSelection(board, example));
  }

  const finishClearAnimation = useCallback(
    () => setClearAnimationDone(true),
    [],
  );

  return {
    board,
    progress,
    tap(target) {
      apply(tapReflectionExample(board, example, target));
    },
    removePiece(cellIndex) {
      apply(removeReflectionExamplePiece(board, example, cellIndex));
    },
    finishClearAnimation,
  };
}
