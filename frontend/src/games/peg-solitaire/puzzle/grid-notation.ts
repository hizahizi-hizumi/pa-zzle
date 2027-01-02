import type {
  PegSolitaireBoard,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";

const PEG = "#";
const EMPTY_HOLE = ".";
const OUTSIDE = " ";

export type PegSolitaireGrid = {
  board: PegSolitaireBoard;
  pegs: PegSolitairePegs;
};

/** 上の行から並べた文字列を読む。`#` はペグ、`.` は空いた穴、空白は穴の無い所。 */
export function parsePegSolitaireGrid(
  rows: readonly string[],
): PegSolitaireGrid {
  const columnCount = rows[0]?.length ?? 0;
  const holes = rows.flatMap((line, row) =>
    Array.from(line).flatMap((symbol, column) =>
      symbol === OUTSIDE ? [] : [{ symbol, row, column }],
    ),
  );
  if (
    holes.length === 0 ||
    rows.some((line) => line.length !== columnCount) ||
    holes.some(({ symbol }) => ![PEG, EMPTY_HOLE].includes(symbol))
  ) {
    throw new RangeError(`Invalid Peg Solitaire grid: ${rows.join("/")}`);
  }
  return {
    board: {
      rowCount: rows.length,
      columnCount,
      holes: holes.map(({ row, column }) => ({ row, column })),
    },
    pegs: holes.map(({ symbol }) => symbol === PEG),
  };
}

/** `parsePegSolitaireGrid` で読み戻せる行。 */
export function formatPegSolitaireGrid({
  board: { rowCount, columnCount, holes },
  pegs,
}: PegSolitaireGrid): string[] {
  const rows = Array.from({ length: rowCount }, () =>
    Array.from({ length: columnCount }, () => OUTSIDE),
  );
  for (const [holeIndex, { row, column }] of holes.entries()) {
    rows[row]![column] = pegs[holeIndex] ? PEG : EMPTY_HOLE;
  }
  return rows.map((symbols) => symbols.join(""));
}
