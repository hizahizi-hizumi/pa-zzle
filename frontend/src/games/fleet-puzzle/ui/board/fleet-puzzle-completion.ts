import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";

export type FleetPuzzleCompletion = {
  /** 解いたときに霧が残っていたマス。 */
  mistCellIndices: readonly number[];
  /** 最後に手を入れたマス。 */
  originCellIndex: number;
};

type SolvedBoard = {
  size: number;
  /** 解いたときの盤面。塗っていないマスを、霧が残っていたマスとする。 */
  marks: FleetPuzzleMarks;
  operation: FleetPuzzleOperation | null;
};

/** クリアの霧を、最後に手を入れたマスから晴らす。それが分からない、開き直した盤面では、中央から晴らす。 */
export function createFleetPuzzleCompletion({
  size,
  marks,
  operation,
}: SolvedBoard): FleetPuzzleCompletion {
  const operatedCells =
    operation && "cellIndices" in operation ? operation.cellIndices : [];
  const middle = Math.floor(size / 2);
  return {
    mistCellIndices: marks.flatMap((mark, cellIndex) =>
      mark === null ? [cellIndex] : [],
    ),
    originCellIndex: operatedCells.at(-1) ?? middle * size + middle,
  };
}
