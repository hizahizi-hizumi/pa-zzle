import {
  createNumberPyramidExampleHints,
  findNumberPyramidExampleHintStep,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-hint";
import {
  createNumberPyramidExampleSession,
  type NumberPyramidExamplePress,
  type NumberPyramidExampleState,
  pressNumberPyramidExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";

const rows = ["20", ". 8", "9 . ."];
const initial: NumberPyramidExampleState = {
  sessions: [createNumberPyramidExampleSession({ rows, clueRows: rows })],
  inputMode: "value",
};
const memo = { kind: "memo" } as const;
const hintedCell = { kind: "cell", board: 0, cellIndex: 1 } as const;
const otherCell = { kind: "cell", board: 0, cellIndex: 2 } as const;
const two = { kind: "digit", digit: 2 } as const;
const five = { kind: "digit", digit: 5 } as const;

const hints = createNumberPyramidExampleHints(initial, [
  memo,
  hintedCell,
  two,
  two,
  memo,
]);

/** 順に押した後に示す手。無ければ `null`。 */
function findHintAfter(
  presses: readonly NumberPyramidExamplePress[],
): NumberPyramidExamplePress | null {
  let state = initial;
  let step: number | null = 0;
  for (const press of presses) {
    state = pressNumberPyramidExample(state, press).state;
    step = findNumberPyramidExampleHintStep(hints, step, press, state);
  }
  return step === null ? null : (hints[step]?.press ?? null);
}

describe("findNumberPyramidExampleHintStep", () => {
  const cases: readonly [
    string,
    readonly NumberPyramidExamplePress[],
    NumberPyramidExamplePress | null,
  ][] = [
    ["手がかりどおりに押すと、次の手を示す", [memo], hintedCell],
    [
      "途中で同じ盤面に戻っても、終えた手をやり直させない",
      [memo, hintedCell, two, two],
      memo,
    ],
    ["最後まで押すと、消す", [memo, hintedCell, two, two, memo], null],
    ["先にマスを選んでも、メモの切り替えを示す", [hintedCell], memo],
    [
      "手がかりのマスをもう選んでいれば、その次の手を示す",
      [hintedCell, memo],
      two,
    ],
    ["違うマスを選ぶと、手がかりのマスを示す", [memo, otherCell], hintedCell],
    ["手がかりに無い盤面になると、消す", [memo, hintedCell, five], null],
    ["手がかりの盤面に戻すと、また示す", [memo, hintedCell, five, five], two],
  ];

  test.each(cases)("%sこと", (_, presses, expected) => {
    const hint = findHintAfter(presses);

    expect(hint).toEqual(expected);
  });
});
