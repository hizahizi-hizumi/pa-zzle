import {
  isSameNumberPyramidExampleBoards,
  isSameNumberPyramidExampleState,
  type NumberPyramidExamplePress,
  type NumberPyramidExampleState,
  pressNumberPyramidExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";

/** `state` は、`press` を押す前の姿。 */
export type NumberPyramidExampleHint = {
  press: NumberPyramidExamplePress;
  state: NumberPyramidExampleState;
};

export function createNumberPyramidExampleHints(
  initial: NumberPyramidExampleState,
  presses: readonly NumberPyramidExamplePress[],
): readonly NumberPyramidExampleHint[] {
  let state = initial;
  return presses.map((press) => {
    const hint = { press, state };
    state = pressNumberPyramidExample(state, press).state;
    return hint;
  });
}

/** 手がかりの手を続けられる姿か。マスを選ぶ手とメモの切り替えは、どのマスを選んでいても続けられる。 */
function continuesHint(
  { press, state }: NumberPyramidExampleHint,
  current: NumberPyramidExampleState,
): boolean {
  return press.kind === "cell" || press.kind === "memo"
    ? isSameNumberPyramidExampleBoards(state, current)
    : isSameNumberPyramidExampleState(state, current);
}

/** 手がかりのマスをもう選んでいれば、その次の手へ進める。 */
function skipSelectedCell(
  hints: readonly NumberPyramidExampleHint[],
  step: number,
  { sessions }: NumberPyramidExampleState,
): number {
  const press = hints[step]?.press;
  return press?.kind === "cell" &&
    sessions[press.board]?.selectedCellIndex === press.cellIndex &&
    step + 1 < hints.length
    ? step + 1
    : step;
}

/**
 * 今の姿から続けられる手がかりの番号。無ければ `null`。
 * 途中で同じ盤面に戻る手順では、`previousStep` の次を先に選び、終えた手順を始めからやり直させない。
 */
export function findNumberPyramidExampleHintStep(
  hints: readonly NumberPyramidExampleHint[],
  previousStep: number | null,
  pressed: NumberPyramidExamplePress,
  current: NumberPyramidExampleState,
): number | null {
  const previous = previousStep === null ? undefined : hints[previousStep];
  if (
    previousStep !== null &&
    previous !== undefined &&
    isSamePress(previous.press, pressed)
  ) {
    const next = hints[previousStep + 1];
    if (next === undefined) {
      return null;
    }
    if (continuesHint(next, current)) {
      return skipSelectedCell(hints, previousStep + 1, current);
    }
  }
  const sameStep = hints.findIndex(({ state }) =>
    isSameNumberPyramidExampleState(state, current),
  );
  const step =
    sameStep < 0
      ? hints.findIndex((hint) => continuesHint(hint, current))
      : sameStep;
  return step < 0 ? null : skipSelectedCell(hints, step, current);
}

function isSamePress(
  left: NumberPyramidExamplePress,
  right: NumberPyramidExamplePress,
): boolean {
  if (left.kind === "cell") {
    return (
      right.kind === "cell" &&
      right.board === left.board &&
      right.cellIndex === left.cellIndex
    );
  }
  return left.kind === "digit"
    ? right.kind === "digit" && right.digit === left.digit
    : left.kind === right.kind;
}
