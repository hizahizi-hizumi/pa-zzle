import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import {
  lineConnectFigureParts,
  lineConnectPartOriginStyle,
} from "@/games/line-connect/ui/board/figure-parts";
import {
  getLineConnectLineColor,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectButtonProps = {
  board: LineConnectBoard;
  line: number;
  cell: number;
};

const BUTTON_RADIUS = 0.41;
const RIM_WIDTH = 0.045;

/** 縁を布に留める4本の糸。数字に掛からない、斜めの4か所に置く。 */
const tacks = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
/** 留め糸の両端の、中心からの横と縦の長さ。縁をまたぎ、外側の形は丸のままに見せる。 */
const TACK_INNER = 0.235;
const TACK_OUTER = 0.287;

/** 布に縫い付けたボタン。糸の両端の丸を表す。 */
export function LineConnectButton({
  board,
  line,
  cell,
}: LineConnectButtonProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const color = getLineConnectLineColor(line);
  return (
    <g
      {...{
        [lineConnectFigureParts.terminal]: cell,
        [lineConnectFigureParts.terminalLine]: line,
      }}
      style={lineConnectPartOriginStyle}
    >
      <circle
        cx={x}
        cy={y}
        r={BUTTON_RADIUS}
        fill={mixLineConnectColor(color, 74, "#000000")}
      />
      <circle cx={x} cy={y} r={BUTTON_RADIUS - RIM_WIDTH} fill={color} />
      <path
        d={tacks
          .map(
            ([toX, toY]) =>
              `M${x + toX * TACK_INNER} ${y + toY * TACK_INNER}L${x + toX * TACK_OUTER} ${y + toY * TACK_OUTER}`,
          )
          .join("")}
        stroke={mixLineConnectColor(color, 58, "#ffffff")}
        strokeWidth={0.06}
        strokeLinecap="round"
      />
      <text
        x={x}
        y={y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={0.5}
        fontWeight={700}
        fill="#ffffff"
        className="font-sans"
      >
        {line + 1}
      </text>
    </g>
  );
}
