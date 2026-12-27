import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";

export type PearlLoopPearl = "white" | "black";

/** `pearls` はマスの番号の順に並べ、真珠の無いマスは `null` にする。 */
export type PearlLoopBoard = PearlLoopGrid & {
  pearls: readonly (PearlLoopPearl | null)[];
};

const pearlByNotation = {
  ".": null,
  W: "white",
  B: "black",
} as const satisfies Record<string, PearlLoopPearl | null>;

type PearlNotation = keyof typeof pearlByNotation;

function isPearlNotation(value: string): value is PearlNotation {
  return Object.hasOwn(pearlByNotation, value);
}

function parsePearl(notation: string): PearlLoopPearl | null {
  if (!isPearlNotation(notation)) {
    throw new RangeError(`Unknown pearl loop pearl notation: ${notation}`);
  }
  return pearlByNotation[notation];
}

const notationByPearl = {
  white: "W",
  black: "B",
} as const satisfies Record<PearlLoopPearl, PearlNotation>;

function formatPearl(pearl: PearlLoopPearl | null): PearlNotation {
  return pearl === null ? "." : notationByPearl[pearl];
}

export function parsePearlLoopBoard(rows: readonly string[]): PearlLoopBoard {
  const columns = rows[0]?.length ?? 0;
  if (columns === 0 || rows.some((row) => row.length !== columns)) {
    throw new RangeError("Pearl loop board rows must have the same length");
  }
  return {
    columns,
    rows: rows.length,
    pearls: rows.flatMap((row) => Array.from(row, parsePearl)),
  };
}

export function formatPearlLoopBoard({
  columns,
  rows,
  pearls,
}: PearlLoopBoard): string[] {
  return Array.from({ length: rows }, (_, row) =>
    pearls
      .slice(row * columns, (row + 1) * columns)
      .map(formatPearl)
      .join(""),
  );
}
