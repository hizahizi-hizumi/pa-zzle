import { decidePendingNumberSnakeNumbers } from "@/games/number-snake/session/placement-judgments";
import type { NumberSnakeSession } from "@/games/number-snake/session/session";
import {
  createNumberSnakeExampleSession,
  operateNumberSnakeExample,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import type {
  NumberSnakeCorrectionFlow,
  NumberSnakeFigure,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

export type NumberSnakeCorrectionFrame = NumberSnakeFigure & {
  /** 始めの姿では外すマス、終わりの姿では置いたマス。 */
  operatedCellIndices: readonly number[];
};

export type NumberSnakeCorrectionFigure = {
  frames: readonly NumberSnakeCorrectionFrame[];
  correctionCount: number;
};

/** この盤面のまま次へ進んだときの、置き直しの回数。 */
function countCorrections({ judgments, problem }: NumberSnakeSession): number {
  return decidePendingNumberSnakeNumbers(judgments, problem.board.size)
    .correctionCount;
}

export function playNumberSnakeCorrectionFlow({
  start,
  steps,
}: NumberSnakeCorrectionFlow): NumberSnakeCorrectionFigure {
  const startSession = createNumberSnakeExampleSession(start);
  const endSession = steps.reduce(
    (session, cellIndex) =>
      operateNumberSnakeExample(session, { type: "press", cellIndex }),
    startSession,
  );
  const removalCount = steps.length / 2;
  const { board } = start;
  return {
    frames: [
      {
        board,
        numbers: startSession.puzzleState,
        operatedCellIndices: steps.slice(0, removalCount),
      },
      {
        board,
        numbers: endSession.puzzleState,
        operatedCellIndices: steps.slice(removalCount),
      },
    ],
    correctionCount:
      countCorrections(endSession) - countCorrections(startSession),
  };
}
