import type {
  NurikabeBoard,
  NurikabeCell,
  NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";

/** `forward` は押したとき、`backward` はマウスの右クリックの巡り。 */
export type NurikabeCycleDirection = "forward" | "backward";

/**
 * 押してから離すまでの1回のなぞり。押したマスが `from` から `to` に変わり、
 * なぞって入ったマスのうち、そのとき `from` のマスだけを `to` に塗り替える。
 */
export type NurikabeStroke = {
  from: NurikabeCell;
  to: NurikabeCell;
};

const cycleOrder = [
  "blank",
  "sea",
  "island",
] as const satisfies readonly NurikabeCell[];

export function getNextNurikabeCell(
  cell: NurikabeCell,
  direction: NurikabeCycleDirection,
): NurikabeCell {
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  const nextPosition = (cycleOrder.indexOf(cell) + step) % cycleOrder.length;
  return cycleOrder[nextPosition] ?? "blank";
}

export function isNurikabeClueCell(
  { clues }: NurikabeClueGrid,
  cellIndex: number,
): boolean {
  return (clues[cellIndex] ?? null) !== null;
}

/** 数字のマス・盤の外・同じ状態への塗り替えでは、受け取った盤面をそのまま返す。 */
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

/** 数字のマスと盤の外からは、なぞりを始めない。 */
export function startNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
  direction: NurikabeCycleDirection,
): { board: NurikabeBoard; stroke: NurikabeStroke } | null {
  const from = board.cells[cellIndex];
  if (from === undefined || isNurikabeClueCell(clueGrid, cellIndex)) {
    return null;
  }
  const to = getNextNurikabeCell(from, direction);
  return {
    board: paintNurikabeCell(clueGrid, board, cellIndex, to),
    stroke: { from, to },
  };
}

export function extendNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  stroke: NurikabeStroke,
  cellIndex: number,
): NurikabeBoard {
  return board.cells[cellIndex] === stroke.from
    ? paintNurikabeCell(clueGrid, board, cellIndex, stroke.to)
    : board;
}
