import {
  getBeadPath,
  getBeadScale,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import { NumberSnakeBeadFrame } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadFrame";
import type { NumberBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeBeadOutlineProps = {
  bead: NumberBead;
  color: string;
  /** 大きくした後の、丸の縁から外側の端までの太さ。 */
  width: number;
};

/** 大きくした丸の形を、外へ `width` だけ広げた面。 */
export function NumberSnakeBeadOutline({
  bead,
  color,
  width,
}: NumberSnakeBeadOutlineProps) {
  return (
    <NumberSnakeBeadFrame bead={bead} nearestToSelected>
      <path
        d={getBeadPath(bead, true)}
        fill={color}
        stroke={color}
        strokeWidth={(width * 2) / getBeadScale(bead, true)}
        strokeLinejoin="round"
      />
    </NumberSnakeBeadFrame>
  );
}
