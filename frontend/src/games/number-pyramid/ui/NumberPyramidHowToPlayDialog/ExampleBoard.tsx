import type { ReactNode } from "react";

import {
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  listNumberPyramidSessionSumCells,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";

type ExampleBoardProps = {
  session: NumberPyramidSession;
  /** 下の段の1マスの幅。 */
  cellSize: string;
  renderCellOverlay?: (cellIndex: number) => ReactNode;
  /** 渡さなければ、押せない図にする。 */
  onSelectCell?: (cellIndex: number) => void;
};

function ignoreSelect() {}

export function ExampleBoard({
  session,
  cellSize,
  renderCellOverlay,
  onSelectCell,
}: ExampleBoardProps) {
  const { clues } = session.problem;
  return (
    <div style={{ width: `calc(${clues.baseSize} * ${cellSize})` }}>
      <NumberPyramidBoard
        clues={clues}
        board={getNumberPyramidSessionBoard(session)}
        memos={session.puzzleState.memos}
        sumCellIndices={listNumberPyramidSessionSumCells(session)}
        selectedCellIndex={session.selectedCellIndex}
        violations={findNumberPyramidSessionViolations(session)}
        interactionDisabled={onSelectCell === undefined}
        renderCellOverlay={renderCellOverlay}
        onSelectCell={onSelectCell ?? ignoreSelect}
      />
    </div>
  );
}
