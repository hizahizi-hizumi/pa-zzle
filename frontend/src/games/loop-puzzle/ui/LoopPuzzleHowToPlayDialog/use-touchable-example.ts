import { useRef, useState } from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { LoopPuzzleInputMode } from "@/games/loop-puzzle/puzzle/transitions";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSessionFromEdgeStates,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
  pressLoopPuzzleSessionEdge,
} from "@/games/loop-puzzle/session/session";
import { isLoopPuzzleExampleChanged } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import type { LoopPuzzleHowToPlayExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { useLoopPuzzleSoundEffects } from "@/games/loop-puzzle/ui/use-loop-puzzle-sound-effects";
import type { PressButton } from "@/games/press-button";

export type LoopPuzzleTouchableExample = {
  session: LoopPuzzleSession;
  changed: boolean;
  /** 最後に押した辺。最後の操作がなぞりなら `null`。 */
  pressedEdge: number | null;
  inputMode: LoopPuzzleInputMode;
  toggleCrossInput: () => void;
  pressEdge: (edge: number, button: PressButton) => void;
  beginStroke: (dot: number) => void;
  moveStroke: (dot: number) => void;
  endStroke: () => void;
};

type ExampleState = {
  session: LoopPuzzleSession;
  operations: readonly LoopPuzzleOperation[];
  pressedEdge: number | null;
  inputMode: LoopPuzzleInputMode;
};

/** 例は解き終える問題ではないので、輪ができても続けて触れるようにする。 */
const EXAMPLE_OPERATED_AT = null;

export function useTouchableExample(
  example: LoopPuzzleHowToPlayExample,
): LoopPuzzleTouchableExample {
  const [state, setState] = useState<ExampleState>(() => ({
    session: createLoopPuzzleSessionFromEdgeStates(
      { board: example.board },
      example.edgeStates,
      0,
    ),
    operations: [],
    pressedEdge: null,
    inputMode: "line",
  }));
  // 1回のなぞりで描き直しを待たずに続けて手を受けるので、次の手を当てる今の姿を同時に持つ。
  const stateRef = useRef(state);
  const reportChange = useReportHowToPlayExampleChange();

  useLoopPuzzleSoundEffects(state.operations, "playing", 0);

  function update(next: ExampleState): void {
    stateRef.current = next;
    setState(next);
    reportChange(
      next.inputMode !== "line" ||
        isLoopPuzzleExampleChanged(example, next.session.puzzleState),
    );
  }

  function apply(
    operate: (
      session: LoopPuzzleSession,
      inputMode: LoopPuzzleInputMode,
    ) => LoopPuzzleSession,
    pressedEdge: number | null,
  ): void {
    const { session, operations, inputMode } = stateRef.current;
    const next = operate(session, inputMode);
    update({
      ...stateRef.current,
      session: next,
      operations: followLoopPuzzleOperations(operations, session, next),
      pressedEdge,
    });
  }

  return {
    session: state.session,
    changed: isLoopPuzzleExampleChanged(example, state.session.puzzleState),
    pressedEdge: state.pressedEdge,
    inputMode: state.inputMode,
    toggleCrossInput() {
      const { session, inputMode } = stateRef.current;
      update({
        ...stateRef.current,
        session: endLoopPuzzleSessionStroke(session),
        inputMode: inputMode === "cross" ? "line" : "cross",
      });
    },
    pressEdge(edge, button) {
      apply(
        (session, inputMode) =>
          pressLoopPuzzleSessionEdge(
            session,
            edge,
            button,
            EXAMPLE_OPERATED_AT,
            inputMode,
          ),
        edge,
      );
    },
    beginStroke(dot) {
      apply((session) => beginLoopPuzzleSessionStroke(session, dot), null);
    },
    moveStroke(dot) {
      apply(
        (session, inputMode) =>
          moveLoopPuzzleSessionStroke(
            session,
            dot,
            EXAMPLE_OPERATED_AT,
            inputMode,
          ),
        null,
      );
    },
    endStroke() {
      apply(endLoopPuzzleSessionStroke, null);
    },
  };
}
