import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { NumberPyramidOperation } from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  createNumberPyramidExampleHints,
  findNumberPyramidExampleHintStep,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-hint";
import {
  createNumberPyramidExampleSession,
  isSameNumberPyramidExampleState,
  type NumberPyramidExamplePress,
  type NumberPyramidExampleState,
  pressNumberPyramidExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";
import type { NumberPyramidHowToPlayExample } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { useNumberPyramidSoundEffects } from "@/games/number-pyramid/ui/use-number-pyramid-sound-effects";

type NumberPyramidTouchableExample = {
  state: NumberPyramidExampleState;
  hint: NumberPyramidExamplePress | null;
  press: (pressed: NumberPyramidExamplePress) => void;
};

function createInitialPlay({ boards, hints }: NumberPyramidHowToPlayExample) {
  const initial: NumberPyramidExampleState = {
    sessions: boards.map(createNumberPyramidExampleSession),
    inputMode: "value",
  };
  return { initial, hints: createNumberPyramidExampleHints(initial, hints) };
}

export function useTouchableExample(
  example: NumberPyramidHowToPlayExample,
): NumberPyramidTouchableExample {
  const [{ initial, hints }] = useState(() => createInitialPlay(example));
  const [state, setState] = useState(initial);
  const [hintStep, setHintStep] = useState<number | null>(
    hints.length > 0 ? 0 : null,
  );
  const [operation, setOperation] = useState<NumberPyramidOperation | null>(
    null,
  );
  const nextOperationId = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、盤が全部埋まってもクリアの音を鳴らさない。
  useNumberPyramidSoundEffects(
    operation,
    "playing",
    initial.sessions[0]?.problem.clues.baseSize ?? 0,
  );

  function press(pressed: NumberPyramidExamplePress): void {
    const { state: next, operation: pressedOperation } =
      pressNumberPyramidExample(state, pressed, nextOperationId.current++);
    setState(next);
    setHintStep(
      findNumberPyramidExampleHintStep(hints, hintStep, pressed, next),
    );
    if (pressedOperation !== null) {
      setOperation(pressedOperation);
    }
    reportChange(!isSameNumberPyramidExampleState(next, initial));
  }

  return {
    state,
    hint: hintStep === null ? null : (hints[hintStep]?.press ?? null),
    press,
  };
}
