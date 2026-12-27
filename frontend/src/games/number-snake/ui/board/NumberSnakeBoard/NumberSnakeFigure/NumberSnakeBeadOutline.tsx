import {
  getBeadPath,
  getBeadScale,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import { NumberSnakeBeadFrame } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadFrame";
import type { NumberBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeBeadOutlineProps = {
  bead: NumberBead;
  nearestToSelected: boolean;
  /** 丸を囲むか。 */
  outlined: boolean;
  color: string;
  /** 大きくした後の、丸の縁から外側の端までの太さ。 */
  width: number;
};

/** 丸の形を、外へ `width` だけ広げた面。 */
export function NumberSnakeBeadOutline({
  bead,
  nearestToSelected,
  outlined,
  color,
  width,
}: NumberSnakeBeadOutlineProps) {
  return (
    // 囲んだときに丸と一緒に大きくなり始めるよう、囲まない間も枠を置いておく。
    <NumberSnakeBeadFrame bead={bead} nearestToSelected={nearestToSelected}>
      {outlined && (
        <path
          d={getBeadPath(bead, nearestToSelected)}
          fill={color}
          stroke={color}
          strokeWidth={(width * 2) / getBeadScale(bead, nearestToSelected)}
          strokeLinejoin="round"
        />
      )}
    </NumberSnakeBeadFrame>
  );
}
