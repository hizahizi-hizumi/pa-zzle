import { useCallback, useRef, useState } from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { PearlLoopBoardOrigin } from "@/games/pearl-loop/play/use-pearl-loop-play";
import type { PearlLoopInputMode } from "@/games/pearl-loop/puzzle/transitions";
import {
  beginPearlLoopSessionStroke,
  endPearlLoopSessionStroke,
  type PearlLoopSession,
  pressPearlLoopSessionEdge,
} from "@/games/pearl-loop/session/session";
import type { PearlLoopBoardStage } from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import {
  createPearlLoopExampleBoard,
  isPearlLoopExampleChanged,
  movePearlLoopExampleStroke,
  operatePearlLoopExample,
  type PearlLoopExampleBoard,
  togglePearlLoopExampleCrossInput,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import type { PearlLoopHowToPlayExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
import type { PressButton } from "@/games/press-button";

export type PearlLoopTouchableExample = {
  example: PearlLoopExampleBoard;
  changedFromStart: boolean;
  stage: PearlLoopBoardStage;
  toggleCrossInput: () => void;
  pressEdge: (edge: number, button: PressButton) => void;
  beginStroke: (cell: number) => void;
  moveStroke: (cell: number) => void;
  endStroke: () => void;
  completeClearAnimation: () => void;
};

/** 最初の姿に戻すときは親が例を作り直すため、`definition` は初期化にだけ使う。 */
export function useTouchableExample(
  definition: PearlLoopHowToPlayExample,
): PearlLoopTouchableExample {
  const [example, setExample] = useState(() =>
    createPearlLoopExampleBoard(definition),
  );
  // 1回の指の動きで、描き直しを待たずに続けて手を受けるので、次の手を当てる今の姿を同時に持つ。
  const exampleRef = useRef(example);
  const [boardOrigin, setBoardOrigin] =
    useState<PearlLoopBoardOrigin>("returned");
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、輪ができてもクリア音を鳴らさない。
  usePearlLoopSoundEffects(
    definition.board,
    example.session.puzzleState,
    boardOrigin,
    "playing",
  );

  function show(next: PearlLoopExampleBoard): void {
    exampleRef.current = next;
    setExample(next);
    setBoardOrigin("operated");
    reportChange(isPearlLoopExampleChanged(next));
  }

  function operate(
    change: (
      session: PearlLoopSession,
      inputMode: PearlLoopInputMode,
    ) => PearlLoopSession,
  ): void {
    show(operatePearlLoopExample(exampleRef.current, change));
  }

  const completeClearAnimation = useCallback(
    () => setClearAnimationDone(true),
    [],
  );

  return {
    example,
    changedFromStart: isPearlLoopExampleChanged(example),
    stage:
      example.session.status === "playing"
        ? "playing"
        : clearAnimationDone
          ? "completed"
          : "clearing",
    toggleCrossInput() {
      show(togglePearlLoopExampleCrossInput(exampleRef.current));
    },
    pressEdge(edge, button) {
      operate((session, inputMode) =>
        pressPearlLoopSessionEdge(session, edge, button, 0, inputMode),
      );
    },
    beginStroke(cell) {
      operate((session) => beginPearlLoopSessionStroke(session, cell));
    },
    moveStroke(cell) {
      show(movePearlLoopExampleStroke(exampleRef.current, cell));
    },
    endStroke() {
      operate(endPearlLoopSessionStroke);
    },
    completeClearAnimation,
  };
}
