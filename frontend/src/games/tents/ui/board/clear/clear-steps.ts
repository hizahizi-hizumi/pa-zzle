import { listTentsPairs, type TentsPair } from "@/games/tents/puzzle/rules";
import type { TentsBoardView } from "@/games/tents/session/session";

export type TentsClearStep = TentsPair & { step: number };

/** テントを上の行から1つずつともす順。 */
export function listTentsClearSteps({
  size,
  cells,
}: TentsBoardView): TentsClearStep[] {
  return listTentsPairs(
    { size, squares: cells.map(({ square }) => square) },
    cells.map(({ placement }) => placement),
  )
    .sort((left, right) => left.tentIndex - right.tentIndex)
    .map((pair, step) => ({ ...pair, step }));
}
