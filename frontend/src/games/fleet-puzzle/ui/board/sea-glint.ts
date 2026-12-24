import type { BoardPoint } from "@/games/fleet-puzzle/ui/board/board-geometry";

/** マスの中央に置く、海の照り返し。 */
export function getGlintPath({ x, y }: BoardPoint): string {
  return `M${x - 0.22} ${y - 0.06}h.26M${x - 0.02} ${y + 0.1}h.24`;
}
