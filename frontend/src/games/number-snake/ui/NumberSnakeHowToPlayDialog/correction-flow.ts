import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { decidePendingNumberSnakeNumbers } from "@/games/number-snake/session/placement-judgments";
import {
  type NumberSnakeSession,
  undoNumberSnakeSession,
} from "@/games/number-snake/session/session";
import {
  createNumberSnakeExampleSession,
  operateNumberSnakeExample,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import type {
  NumberSnakeCorrectionFlow,
  NumberSnakeCorrectionStep,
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

function operate(
  session: NumberSnakeSession,
  step: NumberSnakeCorrectionStep,
): NumberSnakeSession {
  return step.type === "undo"
    ? undoNumberSnakeSession(session)
    : operateNumberSnakeExample(session, step);
}

/** この盤面のまま次の数字を置いたときの、置き直しの回数。 */
function countCorrections({ judgments, problem }: NumberSnakeSession): number {
  return decidePendingNumberSnakeNumbers(judgments, problem.board.size)
    .correctionCount;
}

/** `numbers` にあった数字のうち、`other` では無くなっているマス。 */
function listCellsMissingFrom(
  numbers: NumberSnakeNumbers,
  other: NumberSnakeNumbers,
): number[] {
  return numbers.flatMap((number, cellIndex) =>
    number !== null && other[cellIndex] === null ? [cellIndex] : [],
  );
}

export function playNumberSnakeCorrectionFlow({
  start,
  steps,
}: NumberSnakeCorrectionFlow): NumberSnakeCorrectionFigure {
  const startSession = createNumberSnakeExampleSession(start);
  const sessions = [startSession];
  for (const step of steps) {
    sessions.push(operate(sessions.at(-1) ?? startSession, step));
  }
  const endSession = sessions.at(-1) ?? startSession;
  const removed = sessions.reduce((fewest, session) =>
    session.puzzleState.filter(Boolean).length <
    fewest.puzzleState.filter(Boolean).length
      ? session
      : fewest,
  );
  const { board } = start;
  return {
    frames: [startSession, endSession].map(({ puzzleState }) => ({
      board,
      numbers: puzzleState,
      operatedCellIndices: listCellsMissingFrom(
        puzzleState,
        removed.puzzleState,
      ),
    })),
    correctionCount:
      countCorrections(endSession) - countCorrections(startSession),
  };
}
