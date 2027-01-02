import { useRef, useState } from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  type NurikabeOperation,
  operateNurikabeStrokeEnd,
  operateNurikabeStrokeExtension,
  operateNurikabeStrokeStart,
} from "@/games/nurikabe/play/stroke-operation";
import { useNurikabeNoticeClock } from "@/games/nurikabe/play/use-nurikabe-notice-clock";
import type { NurikabeBoard } from "@/games/nurikabe/puzzle/board";
import type { NurikabeInputMode } from "@/games/nurikabe/puzzle/transitions";
import {
  cancelNurikabeSessionStroke,
  getNurikabeSessionCellViews,
  getNurikabeSessionNoticedBoard,
  type NurikabeCellView,
  type NurikabeSession,
} from "@/games/nurikabe/session/session";
import {
  createNurikabeExampleSession,
  isSameNurikabeExampleBoard,
  keepNurikabeExamplePlaying,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import type { NurikabeHowToPlayExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { useNurikabeSoundEffects } from "@/games/nurikabe/ui/use-nurikabe-sound-effects";
import type { PressButton } from "@/games/press-button";

export type NurikabeTouchableExample = {
  session: NurikabeSession;
  changed: boolean;
  noticedBoard: NurikabeBoard;
  cells: readonly NurikabeCellView[];
  operation: NurikabeOperation | null;
  inputMode: NurikabeInputMode;
  toggleIslandInput: () => void;
  startStroke: (cellIndex: number, button: PressButton) => void;
  extendStroke: (enteredCellIndices: readonly number[]) => void;
  endStroke: () => void;
  cancelStroke: () => void;
};

export function useTouchableExample(
  example: NurikabeHowToPlayExample,
): NurikabeTouchableExample {
  const [initial] = useState(() => createNurikabeExampleSession(example));
  const [session, setSession] = useState(initial);
  // 1回のなぞりで指が何マスも移ると、描き直しを待たずに続けて操作を受けるので、今の姿を同時に持つ。
  const sessionRef = useRef(session);
  const [operation, setOperation] = useState<NurikabeOperation | null>(null);
  const [inputMode, setInputMode] = useState<NurikabeInputMode>("sea");
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  const noticeClock = useNurikabeNoticeClock(session);
  const { width, height, cells } = session.puzzleState;

  useNurikabeSoundEffects(operation, "playing", width, height, cells);

  function apply(operated: {
    session: NurikabeSession;
    operation: NurikabeOperation | null;
  }): void {
    const next = keepNurikabeExamplePlaying(operated.session);
    sessionRef.current = next;
    setSession(next);
    if (operated.operation === null) {
      return;
    }
    setOperation(operated.operation);
    // 盤面が変わらない拒否された操作でも、判定と手がかりを元に戻せるようにする。
    reportChange(
      inputMode !== "sea" ||
        operated.operation.type === "rejected" ||
        !isSameNurikabeExampleBoard(next.puzzleState, initial.puzzleState),
    );
  }

  function takeOperationId(): number {
    operationIdRef.current += 1;
    return operationIdRef.current;
  }

  return {
    session,
    changed: !isSameNurikabeExampleBoard(
      session.puzzleState,
      initial.puzzleState,
    ),
    noticedBoard: getNurikabeSessionNoticedBoard(session, noticeClock),
    cells: getNurikabeSessionCellViews(session, noticeClock),
    operation,
    inputMode,
    toggleIslandInput() {
      const stopped = cancelNurikabeSessionStroke(sessionRef.current);
      const nextMode = inputMode === "island" ? "sea" : "island";
      sessionRef.current = stopped;
      setSession(stopped);
      // 押せないと知らせたまま残すと、切り替えた後も盤面の手がかりが出ない。
      setOperation((current) =>
        current?.type === "rejected" ? null : current,
      );
      setInputMode(nextMode);
      reportChange(
        nextMode !== "sea" ||
          !isSameNurikabeExampleBoard(stopped.puzzleState, initial.puzzleState),
      );
    },
    startStroke(cellIndex, button) {
      apply(
        operateNurikabeStrokeStart(
          sessionRef.current,
          cellIndex,
          button,
          Date.now(),
          takeOperationId(),
          inputMode,
        ),
      );
    },
    extendStroke(enteredCellIndices) {
      apply(
        operateNurikabeStrokeExtension(
          sessionRef.current,
          enteredCellIndices,
          Date.now(),
          takeOperationId(),
        ),
      );
    },
    endStroke() {
      apply(
        operateNurikabeStrokeEnd(
          sessionRef.current,
          Date.now(),
          takeOperationId(),
        ),
      );
    },
    cancelStroke() {
      apply({
        session: cancelNurikabeSessionStroke(sessionRef.current),
        operation: null,
      });
    },
  };
}
