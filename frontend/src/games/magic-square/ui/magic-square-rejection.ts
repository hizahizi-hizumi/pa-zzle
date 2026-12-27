import type { MagicSquareOperation } from "@/games/magic-square/play/use-magic-square-play";
import type { MagicSquareCellRejection } from "@/games/magic-square/ui/board/MagicSquareBoard";

export function findMagicSquareCellRejection(
  operation: MagicSquareOperation | null,
): MagicSquareCellRejection | null {
  return operation?.type === "rejected" && operation.cellIndex !== null
    ? { id: operation.id, cellIndex: operation.cellIndex }
    : null;
}
