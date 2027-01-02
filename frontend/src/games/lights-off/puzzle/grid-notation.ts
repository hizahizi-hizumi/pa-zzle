import {
  isLightsOffHole,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";

const FLAGGED = "#";
const UNFLAGGED = "-";
const HOLE = ".";

export type LightsOffGrid = {
  board: LightsOffBoard;
  flags: LightsOffCellFlags;
};

/** 上の行から並べた文字列を読む。`#` は明かりか押すマス、`-` はそれ以外のマス、`.` は穴。 */
export function parseLightsOffGrid(rows: readonly string[]): LightsOffGrid {
  const size = rows.length;
  const cells = rows.flatMap((row) => Array.from(row));
  if (
    size === 0 ||
    rows.some((row) => row.length !== size) ||
    cells.some((cell) => ![FLAGGED, UNFLAGGED, HOLE].includes(cell))
  ) {
    throw new RangeError(`Invalid Lights Off grid: ${rows.join("/")}`);
  }
  return {
    board: {
      size,
      holeCellIndices: cells.flatMap((cell, cellIndex) =>
        cell === HOLE ? [cellIndex] : [],
      ),
    },
    flags: cells.map((cell) => cell === FLAGGED),
  };
}

/** `parseLightsOffGrid` で読み戻せる行。 */
export function formatLightsOffGrid({ board, flags }: LightsOffGrid): string[] {
  const { size } = board;
  const notations = flags.map((flagged, cellIndex) => {
    if (isLightsOffHole(board, cellIndex)) {
      return HOLE;
    }
    return flagged ? FLAGGED : UNFLAGGED;
  });
  return Array.from({ length: size }, (_, row) =>
    notations.slice(row * size, (row + 1) * size).join(""),
  );
}
