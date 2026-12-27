import type { LoopPuzzleGrid } from "@/games/loop-puzzle/puzzle/grid";

export type LoopPuzzleClue = 0 | 1 | 2 | 3;

/** `clues` はマスの番号の順に並べ、数字の無いマスは `null` にする。 */
export type LoopPuzzleBoard = LoopPuzzleGrid & {
  clues: readonly (LoopPuzzleClue | null)[];
};

const blankNotation = ".";

const clueByNotation = {
  [blankNotation]: null,
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
} as const satisfies Record<string, LoopPuzzleClue | null>;

function isClueNotation(value: string): value is keyof typeof clueByNotation {
  return Object.hasOwn(clueByNotation, value);
}

function parseClue(notation: string): LoopPuzzleClue | null {
  if (!isClueNotation(notation)) {
    throw new RangeError(`Unknown loop puzzle clue notation: ${notation}`);
  }
  return clueByNotation[notation];
}

export function parseLoopPuzzleBoard(rows: readonly string[]): LoopPuzzleBoard {
  const columns = rows[0]?.length ?? 0;
  if (columns === 0 || rows.some((row) => row.length !== columns)) {
    throw new RangeError("Loop puzzle board rows must have the same length");
  }
  return {
    columns,
    rows: rows.length,
    clues: rows.flatMap((row) => Array.from(row, parseClue)),
  };
}

export function formatLoopPuzzleBoard({
  columns,
  rows,
  clues,
}: LoopPuzzleBoard): string[] {
  return Array.from({ length: rows }, (_, row) =>
    clues
      .slice(row * columns, (row + 1) * columns)
      .map((clue) => clue ?? blankNotation)
      .join(""),
  );
}
