import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardPoint,
  getPieceCoreRect,
  getRectCenter,
  type PiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";

/** 缶の紙・チョコ・天板のどの上でも読めるよう、濃い線の下に明るい線を敷く。 */
const LINE_COLOR = "rgb(0 0 0 / 0.72)";
const LINE_BACKING_COLOR = "rgb(255 255 255 / 0.9)";
const LINE_PX = 2;
const LINE_BACKING_PX = 5;
const ARROW_HEAD_PX = 9;
/** 矢印を、ピースと指の印の外から始めるための、中心からの長さの割合。 */
const ARROW_START_RATIO = 0.42;

type DestinationHintProps = {
  /** 運ぶピースの、指で示した所。 */
  from: BoardPoint;
  to: PiecePlacement;
  shape: PackingPuzzleShape;
};

/** 置く先に置いた姿の縁を描き、運ぶピースから矢印でつなぐ。 */
export function DestinationHint({ from, to, shape }: DestinationHintProps) {
  const end = getRectCenter(getPieceCoreRect(to, shape));
  const length = Math.hypot(end.x - from.x, end.y - from.y);
  const unit = { x: (end.x - from.x) / length, y: (end.y - from.y) / length };
  const start = {
    x: from.x + (end.x - from.x) * ARROW_START_RATIO,
    y: from.y + (end.y - from.y) * ARROW_START_RATIO,
  };
  const neck = {
    x: end.x - unit.x * ARROW_HEAD_PX,
    y: end.y - unit.y * ARROW_HEAD_PX,
  };
  const head = [
    end,
    {
      x: neck.x - unit.y * ARROW_HEAD_PX * 0.7,
      y: neck.y + unit.x * ARROW_HEAD_PX * 0.7,
    },
    {
      x: neck.x + unit.y * ARROW_HEAD_PX * 0.7,
      y: neck.y - unit.x * ARROW_HEAD_PX * 0.7,
    },
  ]
    .map(({ x, y }) => `${x},${y}`)
    .join(" ");
  const outline = createStraightOutlinePath(shape.cells, 0.06);
  const lines = [
    { color: LINE_BACKING_COLOR, width: LINE_BACKING_PX },
    { color: LINE_COLOR, width: LINE_PX },
  ];
  return (
    <svg className="absolute inset-0 size-full overflow-visible">
      {lines.map(({ color, width }) => (
        <g
          key={color}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinejoin="round"
        >
          <path
            d={outline}
            transform={`translate(${to.x} ${to.y}) scale(${to.cellPx})`}
            strokeDasharray="5 4"
            vectorEffect="non-scaling-stroke"
          />
          <line x1={start.x} y1={start.y} x2={neck.x} y2={neck.y} />
          <polygon points={head} fill={LINE_COLOR} />
        </g>
      ))}
    </svg>
  );
}
