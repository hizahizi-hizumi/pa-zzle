import type {
  PackingPuzzleBoard,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { createPackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";

/** 完成した盤面を、`#` を枠の欠けと穴、`A` から続く文字をピースとして読む。始めの向きは答えの向きにする。 */
export function parseFilledBoard(rows: readonly string[]): {
  board: PackingPuzzleBoard;
  filledState: PackingPuzzleState;
} {
  const cells = rows.flatMap((line, row) =>
    Array.from(line, (notation, column) => ({ notation, row, column })),
  );
  const letters = [...new Set(cells.map(({ notation }) => notation))]
    .filter((notation) => notation !== "#")
    .toSorted();
  const pieces = letters.map((letter) =>
    cells.filter(({ notation }) => notation === letter),
  );
  return {
    board: {
      frame: {
        rowCount: rows.length,
        columnCount: rows[0]?.length ?? 0,
        openCells: cells.map(({ notation }) => notation !== "#"),
      },
      pieces: pieces.map(createPackingPuzzleShape),
    },
    filledState: pieces.map((pieceCells) => ({
      rotation: 0,
      position: {
        row: Math.min(...pieceCells.map(({ row }) => row)),
        column: Math.min(...pieceCells.map(({ column }) => column)),
      },
    })),
  };
}
