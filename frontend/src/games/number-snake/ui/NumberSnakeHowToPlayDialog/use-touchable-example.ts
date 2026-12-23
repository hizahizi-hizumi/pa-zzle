import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  findNumberSnakeOperation,
  type NumberSnakeOperation,
} from "@/games/number-snake/play/use-number-snake-play";
import type { NumberSnakeSession } from "@/games/number-snake/session/session";
import {
  createNumberSnakeExampleSession,
  findNumberSnakeExampleHintMark,
  isSameNumberSnakeExample,
  type NumberSnakeExampleHintMark,
  type NumberSnakeExampleOperation,
  operateNumberSnakeExample,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import type { NumberSnakeExampleDefinition } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";

type ExampleState = {
  session: NumberSnakeSession;
  operation: NumberSnakeOperation | null;
  /** 最後に盤面を変えた操作が、なぞりか。 */
  traced: boolean;
};

export type NumberSnakeTouchableExample = {
  session: NumberSnakeSession;
  hintMark: NumberSnakeExampleHintMark | null;
  operate: (operation: NumberSnakeExampleOperation) => void;
};

export function useTouchableExample(
  definition: NumberSnakeExampleDefinition,
): NumberSnakeTouchableExample {
  const [initialSession] = useState(() =>
    createNumberSnakeExampleSession(definition),
  );
  const [state, setState] = useState<ExampleState>({
    session: initialSession,
    operation: null,
    traced: false,
  });
  // 1回のなぞりは描き直しを待たずに続けて届くので、次の操作を今の姿へ当てるために同じ姿を持つ。
  const stateRef = useRef(state);
  const operationCountRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  const { session, operation, traced } = state;

  // 例は解き終える盤面ではないので、クリア音は鳴らさない。
  useNumberSnakeSoundEffects(operation, "playing", session.puzzleState.length);

  function operate(exampleOperation: NumberSnakeExampleOperation): void {
    const before = stateRef.current;
    const nextSession = operateNumberSnakeExample(
      before.session,
      exampleOperation,
    );
    if (nextSession === before.session) {
      return;
    }
    operationCountRef.current += 1;
    const nextOperation = findNumberSnakeOperation(
      nextSession.problem.board.size,
      before.session.puzzleState,
      nextSession.puzzleState,
      operationCountRef.current,
    );
    const next: ExampleState = {
      session: nextSession,
      operation: nextOperation ?? before.operation,
      traced:
        nextOperation === null
          ? before.traced
          : exampleOperation.type === "beginTrace" ||
            exampleOperation.type === "extendTrace",
    };
    stateRef.current = next;
    setState(next);
    reportChange(!isSameNumberSnakeExample(nextSession, initialSession));
  }

  return {
    session,
    hintMark: findNumberSnakeExampleHintMark(definition, session, traced),
    operate,
  };
}
