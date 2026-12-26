import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";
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

const BUTTON_RADIUS = 0.41;
const RIM_WIDTH_UNITS = 1.6;

/** 縁を布に留める4本の糸。数字に掛からない、斜めの4か所に置く。 */
const tacks = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
/** ボタンの外周から留め糸の両端までの長さ。縁をまたぎ、外側の形は丸のままに見せる。 */
const TACK_INNER_INSET_UNITS = 4.2;
const TACK_OUTER_INSET_UNITS = 0.4;

/** 布に縫い付けたボタン。糸の両端の丸を表す。 */
export function LineConnectButton({
  board,
  line,
  cell,
}: LineConnectButtonProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const color = getLineConnectLineColor(line);
  const unit = getLineConnectClothUnit(board);
  const [tackInner, tackOuter] = [
    TACK_INNER_INSET_UNITS,
    TACK_OUTER_INSET_UNITS,
  ].map((inset) => (BUTTON_RADIUS - unit * inset) * Math.SQRT1_2) as [
    number,
    number,
  ];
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
        fill={`color-mix(in srgb, ${color} 74%, black)`}
      />
      <circle
        cx={x}
        cy={y}
        r={BUTTON_RADIUS - unit * RIM_WIDTH_UNITS}
        fill={color}
      />
      <path
        d={tacks
          .map(
            ([toX, toY]) =>
              `M${x + toX * tackInner} ${y + toY * tackInner}L${x + toX * tackOuter} ${y + toY * tackOuter}`,
          )
          .join("")}
        className="stroke-play-touch"
        strokeWidth={unit * 1.5}
        strokeLinecap="round"
      />
      <text
        x={x}
        y={y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={0.5}
        fontWeight={600}
        className="fill-play-touch font-sans"
      >
        {line + 1}
      </text>
    </g>
  );
}
