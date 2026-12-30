import type {
  NurikabeBoard,
  NurikabeCell,
  NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";
import type { PressButton } from "@/games/press-button";

export type NurikabeInputMode = "sea" | "island";

export type NurikabeStroke = {
  cellIndex: number;
  /** なぞって入った空白を、この状態に塗る。 */
  paint: NurikabeCell;
  /** なぞりは壁も印も消さないので、押したマスの壁と印は、ほかのマスへ入らずに離したときだけこの状態に変える。 */
  pendingPress: NurikabeCell | null;
};

type StrokedBoard = { board: NurikabeBoard; stroke: NurikabeStroke };

function getNurikabeStrokePaint(
  button: PressButton,
  inputMode: NurikabeInputMode,
): NurikabeCell {
  return inputMode === "sea" && button === "primary" ? "sea" : "island";
}

export function getNextNurikabeCell(
  cell: NurikabeCell,
  button: PressButton,
  inputMode: NurikabeInputMode = "sea",
): NurikabeCell {
  const erases = inputMode === "island" ? cell === "island" : cell !== "blank";
  return erases ? "blank" : getNurikabeStrokePaint(button, inputMode);
}

export function isNurikabeClueCell(
  { clues }: NurikabeClueGrid,
  cellIndex: number,
): boolean {
  return (clues[cellIndex] ?? null) !== null;
}

export function paintNurikabeCell(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
  cell: NurikabeCell,
): NurikabeBoard {
  const currentCell = board.cells[cellIndex];
  if (
    currentCell === undefined ||
    currentCell === cell ||
    isNurikabeClueCell(clueGrid, cellIndex)
  ) {
    return board;
  }

  const cells = [...board.cells];
  cells[cellIndex] = cell;
  return { ...board, cells };
}

export function startNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
  button: PressButton,
  inputMode: NurikabeInputMode,
): StrokedBoard | null {
  const cell = board.cells[cellIndex];
  if (cell === undefined || isNurikabeClueCell(clueGrid, cellIndex)) {
    return null;
  }
  const paint = getNurikabeStrokePaint(button, inputMode);
  return cell === "blank"
    ? {
        board: paintNurikabeCell(clueGrid, board, cellIndex, paint),
        stroke: { cellIndex, paint, pendingPress: null },
      }
    : {
        board,
        stroke: {
          cellIndex,
          paint,
          pendingPress: getNextNurikabeCell(cell, button, inputMode),
        },
      };
}

export function extendNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  stroke: NurikabeStroke,
  cellIndex: number,
): StrokedBoard {
  return {
    board:
      board.cells[cellIndex] === "blank"
        ? paintNurikabeCell(clueGrid, board, cellIndex, stroke.paint)
        : board,
    stroke:
      stroke.pendingPress === null || cellIndex === stroke.cellIndex
        ? stroke
        : { ...stroke, pendingPress: null },
  };
}

export function endNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  { cellIndex, pendingPress }: NurikabeStroke,
): NurikabeBoard {
  return pendingPress === null
    ? board
    : paintNurikabeCell(clueGrid, board, cellIndex, pendingPress);
}
