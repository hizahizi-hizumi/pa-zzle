import type { PipePuzzleCellPosition } from "@/games/pipe-puzzle/puzzle/board";
import {
  listPipeOpenings,
  type PipeDirection,
  type PipeKind,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";

export type PipePuzzleCellView = {
  kind: PipeKind;
  turn: number;
  locked: boolean;
  watered: boolean;
  source: boolean;
};

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<PipeDirection, string>;

export function getPipePuzzleCellAccessibleName(
  { row, column }: PipePuzzleCellPosition,
  { kind, turn, locked, watered, source }: PipePuzzleCellView,
): string {
  const openings = listPipeOpenings(kind, turn);
  return [
    `${row + 1}行${column + 1}列`,
    `口${pipeDirections
      .filter((direction) => openings.includes(direction))
      .map((direction) => directionNames[direction])
      .join("")}`,
    source ? "しずくのマス" : watered ? "水あり" : "水なし",
    ...(locked ? ["固定"] : []),
  ].join(" ");
}
