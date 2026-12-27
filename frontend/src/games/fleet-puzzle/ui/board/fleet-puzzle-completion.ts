import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";

export type FleetPuzzleCompletion = {
  /** 解いたときに空白だったマス。 */
  blankCellIndices: readonly number[];
  /** 最後に手を入れたマス。 */
  originCellIndex: number;
};

type SolvedBoard = {
  size: number;
  /** 解いたときの盤面。塗っていないマスを、空白だったマスとする。 */
  marks: FleetPuzzleMarks;
  operation: FleetPuzzleOperation | null;
};

/** クリアで、最後に手を入れたマスから空白を海に変える。それが分からない、開き直した盤面では、中央から変える。 */
export function createFleetPuzzleCompletion({
  size,
  marks,
  operation,
}: SolvedBoard): FleetPuzzleCompletion {
  const operatedCells =
    operation && "cellIndices" in operation ? operation.cellIndices : [];
  const middle = Math.floor(size / 2);
  return {
    blankCellIndices: marks.flatMap((mark, cellIndex) =>
      mark === null ? [cellIndex] : [],
    ),
    originCellIndex: operatedCells.at(-1) ?? middle * size + middle,
  };
}
