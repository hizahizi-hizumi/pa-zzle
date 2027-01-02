import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import type { PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";

/** 罫線の向きが、パイプの口の向き。文字は、右に90度ずつ回した順に並べる。 */
const pipeNotations = {
  end: "╵╶╷╴",
  straight: "│─",
  curve: "└┌┐┘",
  tee: "├┬┤┴",
} as const satisfies Record<PipeKind, string>;

const pipeByNotation = new Map(
  (Object.keys(pipeNotations) as PipeKind[]).flatMap((kind) =>
    Array.from(pipeNotations[kind], (notation, turn) => [
      notation,
      { kind, turn },
    ]),
  ),
);

/** 上の行から並べた罫線を、パイプの種類と向きに読む。 */
export function parsePipePuzzleGrid(rows: readonly string[]): {
  board: PipePuzzleBoard;
  turns: readonly number[];
} {
  const columns = rows[0]?.length ?? 0;
  const pipes = rows.flatMap((row) =>
    Array.from(row).flatMap((notation) => pipeByNotation.get(notation) ?? []),
  );
  if (
    columns === 0 ||
    rows.some((row) => row.length !== columns) ||
    pipes.length !== columns * rows.length
  ) {
    throw new RangeError(`Invalid Pipe Puzzle grid: ${rows.join("/")}`);
  }
  return {
    board: {
      columns,
      rows: rows.length,
      pipes: pipes.map(({ kind }) => kind),
    },
    turns: pipes.map(({ turn }) => turn),
  };
}
