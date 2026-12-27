import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectLineUnit,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

type LineConnectLeftoverMarkProps = {
  board: LineConnectBoard;
  cell: number;
};

const EDGE_WIDTH_UNITS = 4;

export function LineConnectLeftoverMark({
  board,
  cell,
}: LineConnectLeftoverMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  return (
    <rect
      {...{ [lineConnectFigureParts.leftoverCell]: cell }}
      x={x - 0.5}
      y={y - 0.5}
      width={1}
      height={1}
      className="fill-none stroke-play-wrong"
      strokeWidth={getLineConnectLineUnit(board) * EDGE_WIDTH_UNITS}
    />
  );
}
