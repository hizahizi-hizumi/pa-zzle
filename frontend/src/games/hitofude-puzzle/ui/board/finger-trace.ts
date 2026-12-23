import {
  type BoardPoint,
  findBoardCellAt,
  listBoardFingerSteps,
} from "@/games/board-finger-trace";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";

export type { BoardPoint } from "@/games/board-finger-trace";

export function findCellAt(size: number, point: BoardPoint): number | null {
  return findBoardCellAt({ width: size, height: size }, point);
}

export function listFingerSteps(
  size: number,
  from: BoardPoint,
  to: BoardPoint,
  current: number,
): { steps: HitofudePuzzleTraceStep[]; cell: number } {
  return listBoardFingerSteps({ width: size, height: size }, from, to, current);
}
