import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import {
  lineConnectFigureParts,
  lineConnectPartOriginStyle,
} from "@/games/line-connect/ui/board/figure-parts";
import { getLineConnectLineColor } from "@/games/line-connect/ui/board/line-colors";

type LineConnectButtonProps = {
  board: LineConnectBoard;
  line: number;
  cell: number;
};

/** 布に縫い付けたボタン。糸の両端の丸を表す。 */
export function LineConnectButton({
  board,
  line,
  cell,
}: LineConnectButtonProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  return (
    <g
      {...{
        [lineConnectFigureParts.terminal]: cell,
        [lineConnectFigureParts.terminalLine]: line,
      }}
      style={lineConnectPartOriginStyle}
    >
      <circle cx={x} cy={y} r={0.39} fill={getLineConnectLineColor(line)} />
      <circle
        cx={x}
        cy={y}
        r={0.325}
        fill="none"
        stroke="#000000"
        strokeOpacity={0.3}
        strokeWidth={0.04}
      />
      <text
        x={x}
        y={y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={0.46}
        fontWeight={700}
        fill="#ffffff"
        className="font-sans"
      >
        {line + 1}
      </text>
    </g>
  );
}
