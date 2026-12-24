import { useState } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";

/** 最後に変わったマス。待ったで変わったマスも含む。描き始めてから変わっていなければ `null`。 */
function useLastChangedCell(marks: FleetPuzzleMarks): number | null {
  const [observed, setObserved] = useState<{
    marks: FleetPuzzleMarks;
    cellIndex: number | null;
  }>({ marks, cellIndex: null });
  if (marks === observed.marks) {
    return observed.cellIndex;
  }
  const changedIndex = marks.findLastIndex(
    (mark, cellIndex) => mark !== observed.marks[cellIndex],
  );
  const cellIndex = changedIndex < 0 ? observed.cellIndex : changedIndex;
  setObserved({ marks, cellIndex });
  return cellIndex;
}

type CompletionInput = {
  size: number;
  /** 解いたときの盤面。塗っていないマスを、霧が残っていたマスとする。 */
  marks: FleetPuzzleMarks;
  operation: FleetPuzzleOperation | null;
  completed: boolean;
};

/** クリアの霧を、最後に手を入れたマスから晴らす。それが分からない、開き直した盤面では、中央から晴らす。 */
export function useCompletion({
  size,
  marks,
  operation,
  completed,
}: CompletionInput): FleetPuzzleCompletion | null {
  const lastChangedCell = useLastChangedCell(marks);
  if (!completed) {
    return null;
  }
  const operatedCells =
    operation && "cellIndices" in operation ? operation.cellIndices : [];
  const middle = Math.floor(size / 2);
  return {
    mistCellIndices: marks.flatMap((mark, cellIndex) =>
      mark === null ? [cellIndex] : [],
    ),
    originCellIndex:
      operatedCells.at(-1) ?? lastChangedCell ?? middle * size + middle,
  };
}
