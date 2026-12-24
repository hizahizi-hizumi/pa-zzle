import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";

/** 真珠のふちに沿って、2本の糸の間を近い方で結ぶ弧。糸がまっすぐ通っていれば `null`。 */
export function getBendPath(
  { x, y }: BoardPoint,
  directions: readonly BoardPoint[],
  reach: number,
): string | null {
  const [first, second] = directions;
  if (
    first === undefined ||
    second === undefined ||
    first.x * second.x + first.y * second.y !== 0
  ) {
    return null;
  }
  const clockwise = first.x * second.y - first.y * second.x > 0 ? 1 : 0;
  return `M${x + first.x * reach} ${y + first.y * reach}A${reach} ${reach} 0 0 ${clockwise} ${x + second.x * reach} ${y + second.y * reach}`;
}
