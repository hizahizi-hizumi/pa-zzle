import type {
  BeadEnd,
  NumberBead,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";
import { emphasizedScales } from "@/games/number-snake/ui/board/number-emphasis";

// 形は、マスの中心を原点に、右を向いた姿で描く。
const beadPaths = {
  middle: "M28 0A28 28 0 0 1 -28 0A28 28 0 0 1 28 0Z",
  tail: "M0 -28C18 -28 34 -14 46 0C34 14 18 28 0 28A28 28 0 0 1 0 -28Z",
  head: "M0 -28C13 -28 24 -26 33 -19.5C42 -13 48.5 -8 48.5 0C48.5 8 42 13 33 19.5C24 26 13 28 0 28A28 28 0 0 1 0 -28Z",
} as const satisfies Record<BeadEnd["kind"] | "middle", string>;

/** `beadPaths` の丸の半径。形を変えるときは一緒に変える。 */
export const BEAD_RADIUS = 28;

/** 大きくしたしっぽと頭。外の輪が隣の丸や線に掛からないよう、先を短くする。 */
const emphasizedEndPaths = {
  tail: "M0 -28C15 -28 27 -13 37 0C27 13 15 28 0 28A28 28 0 0 1 0 -28Z",
  head: "M0 -28C11 -28 20 -25 27 -18.5C34 -12 37.5 -7 37.5 0C37.5 7 34 12 27 18.5C20 25 11 28 0 28A28 28 0 0 1 0 -28Z",
} as const satisfies Record<BeadEnd["kind"], string>;

export function getBeadPath(
  { end }: NumberBead,
  nearestToSelected: boolean,
): string {
  if (!end) {
    return beadPaths.middle;
  }
  return (nearestToSelected ? emphasizedEndPaths : beadPaths)[end.kind];
}

export function getBeadScale(
  { end }: NumberBead,
  nearestToSelected: boolean,
): number {
  return nearestToSelected ? emphasizedScales[end ? "end" : "middle"].bead : 1;
}
