import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectHeadAngle,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectNeedleProps = {
  board: LineConnectBoard;
  path: readonly number[];
};

/** 握っている線の先端の針。進んだ向きを指す。 */
export function LineConnectNeedle({ board, path }: LineConnectNeedleProps) {
  const { x, y } = getLineConnectCellCenter(board, path.at(-1)!);
  const angle = getLineConnectHeadAngle(board, path);
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle})`}
      d="M-0.1 -0.07L0.08 -0.085Q0.36 -0.05 0.56 0Q0.36 0.05 0.08 0.085L-0.1 0.07Z"
      fill="#56616a"
      stroke="#ffffff"
      strokeWidth={0.035}
      strokeLinejoin="round"
    />
  );
}
