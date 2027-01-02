import {
  isPipePuzzleSolved,
  listPipePuzzleWaterSteps,
} from "@/games/pipe-puzzle/puzzle/rules";
import {
  edgeFirstExample,
  facingEndsExample,
  flowRuleExample,
  goalFigure,
  goalPresses,
  lockOperationExample,
  loopExample,
  type PipePuzzleExamplePress,
  type PipePuzzleFigureState,
  pressPipePuzzleFigure,
  secondaryLockExample,
  settledNeighborExample,
  solvedRuleExample,
  turnOperationExample,
  wateredEdgeExample,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";

function isSolved({ board, boardState }: PipePuzzleFigureState): boolean {
  return isPipePuzzleSolved(board, boardState.turns);
}

/** 始めの図から、1回押すごとの図。 */
function followPresses(
  figure: PipePuzzleFigureState,
  presses: readonly PipePuzzleExamplePress[],
): readonly PipePuzzleFigureState[] {
  const figures = [figure];
  for (const press of presses) {
    figures.push(pressPipePuzzleFigure(figures.at(-1)!, press));
  }
  return figures;
}

const solvingExamples = [
  ["水の流れの例", flowRuleExample],
  ["完成の例", solvedRuleExample],
  ["端から決める例", edgeFirstExample],
  ["決まったパイプの隣の例", settledNeighborExample],
  ["水の届いた端の例", wateredEdgeExample],
  ["行き止まりの例", facingEndsExample],
  ["輪の例", loopExample],
  ["回し方の例", turnOperationExample],
  ["ゴールの図", { figure: goalFigure, hintedPresses: goalPresses }],
] as const;

test.each(solvingExamples)(
  "%sが、示すとおりに回した最後の1回で、初めて全部に水が届くこと",
  (_, { figure, hintedPresses }) => {
    const solvedByPress = followPresses(figure, hintedPresses).map(isSolved);

    expect(solvedByPress).toEqual([...hintedPresses.map(() => false), true]);
  },
);

const dryCellCases = [
  [
    "水の届いた端の例では、外を向いた左上に水が届き、その下にだけ",
    wateredEdgeExample,
    [3],
  ],
  [
    "決まったパイプの隣の例では、回すパイプに水が届き、左の2本にだけ",
    settledNeighborExample,
    [0, 3],
  ],
  [
    "行き止まりの例では、向き合った2本のほかのすべてに",
    facingEndsExample,
    [0, 1, 2, 5, 6, 7, 8],
  ],
  ["輪の例では、左右の4本にだけ", loopExample, [0, 3, 4, 7]],
] as const;

test.each(dryCellCases)("%s、水が届いていないこと", (_, example, expected) => {
  const { board, boardState } = example.figure;

  const dryCells = listPipePuzzleWaterSteps(board, boardState.turns).flatMap(
    (step, cellIndex) => (step === null ? [cellIndex] : []),
  );

  expect(dryCells).toEqual(expected);
});

test("固定の例で、固定し、押しても変わらず、固定を外して始めに戻ること", () => {
  const { figure, hintedPresses } = lockOperationExample;

  const [, locked, blocked, unlocked] = followPresses(figure, hintedPresses);

  expect(locked?.boardState.locks).toEqual([true, false, false]);
  expect(blocked).toEqual(locked);
  expect(unlocked).toEqual(figure);
});

test("右クリックの例で、固定を付けて外すこと", () => {
  const { figure, hintedPresses } = secondaryLockExample;

  const [, locked, unlocked] = followPresses(figure, hintedPresses);

  expect(locked?.boardState.locks).toEqual([true, false, false]);
  expect(unlocked).toEqual(figure);
});
