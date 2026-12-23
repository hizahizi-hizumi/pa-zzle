import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSessionFromEdgeStates,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
} from "@/games/loop-puzzle/session/session";
import { isLoopPuzzleExampleChanged } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import type { LoopPuzzleHowToPlayExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { useLoopPuzzleSoundEffects } from "@/games/loop-puzzle/ui/use-loop-puzzle-sound-effects";

export type LoopPuzzleTouchableExample = {
  session: LoopPuzzleSession;
  changed: boolean;
  /** 最後に押した辺。最後の操作がなぞりなら `null`。 */
  pressedEdge: number | null;
  cycleEdge: (edge: number, direction: LoopPuzzleCycleDirection) => void;
  beginStroke: (dot: number) => void;
  moveStroke: (dot: number) => void;
  endStroke: () => void;
};

type ExampleState = {
  session: LoopPuzzleSession;
  operations: readonly LoopPuzzleOperation[];
  pressedEdge: number | null;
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
  }));
  // 1回のなぞりで描き直しを待たずに続けて手を受けるので、次の手を当てる今の姿を同時に持つ。
  const stateRef = useRef(state);
  const reportChange = useReportHowToPlayExampleChange();

  useLoopPuzzleSoundEffects(state.operations, "playing", 0);

  function apply(
    operate: (session: LoopPuzzleSession) => LoopPuzzleSession,
    pressedEdge: number | null,
  ): void {
    const { session, operations } = stateRef.current;
    const next = operate(session);
    stateRef.current = {
      session: next,
      operations: followLoopPuzzleOperations(operations, session, next),
      pressedEdge,
    };
    setState(stateRef.current);
    reportChange(isLoopPuzzleExampleChanged(example, next.puzzleState));
  }

  return {
    session: state.session,
    changed: isLoopPuzzleExampleChanged(example, state.session.puzzleState),
    pressedEdge: state.pressedEdge,
    cycleEdge(edge, direction) {
      apply(
        (session) =>
          cycleLoopPuzzleSessionEdge(
            session,
            edge,
            direction,
            EXAMPLE_OPERATED_AT,
          ),
        edge,
      );
    },
    beginStroke(dot) {
      apply((session) => beginLoopPuzzleSessionStroke(session, dot), null);
    },
    moveStroke(dot) {
      apply(
        (session) =>
          moveLoopPuzzleSessionStroke(session, dot, EXAMPLE_OPERATED_AT),
        null,
      );
    },
    endStroke() {
      apply(endLoopPuzzleSessionStroke, null);
    },
  };
}
