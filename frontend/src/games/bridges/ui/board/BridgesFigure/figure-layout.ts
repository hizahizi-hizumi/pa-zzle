import type {
  BoardPoint,
  BoardSegment,
} from "@/games/bridges/ui/board/board-geometry";

export function offsetSegment(
  { start, end }: BoardSegment,
  offset: number,
): BoardSegment {
  const horizontal = start.y === end.y;
  function shift(point: BoardPoint): BoardPoint {
    return horizontal
      ? { x: point.x, y: point.y + offset }
      : { x: point.x + offset, y: point.y };
  }
  return { start: shift(start), end: shift(end) };
}
