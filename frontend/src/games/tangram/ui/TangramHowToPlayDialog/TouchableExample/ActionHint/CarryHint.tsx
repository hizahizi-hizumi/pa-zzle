import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  type BoardPoint,
  createPieceFacePath,
} from "@/games/tangram/ui/board/board-geometry";

type CarryHintProps = {
  layout: BoardLayout;
  shape: TangramPolygon;
  /** 運ぶピースの、指で示した所。 */
  from: BoardPoint;
  /** 置いた姿の真ん中。 */
  to: BoardPoint;
};

/** 影・ピース・手元のどの上でも読めるよう、濃い線の下に明るい線を敷く。 */
const lines = [
  { color: "rgb(255 255 255 / 0.9)", width: 5 },
  { color: "rgb(0 0 0 / 0.72)", width: 2 },
] as const;

const ARROW_HEAD_PX = 9;
/** 矢印を、指の印に掛からない所から始めるための、中心からの長さ。 */
const ARROW_START_PX = 24;

/** 置く先に置いた姿の縁を描き、運ぶピースから矢印でつなぐ。 */
export function CarryHint({ layout, shape, from, to }: CarryHintProps) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const degrees = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const outline = createPieceFacePath(layout, shape);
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
            transform={`translate(${to.x} ${to.y})`}
            strokeDasharray="5 4"
          />
          <g transform={`translate(${from.x} ${from.y}) rotate(${degrees})`}>
            <path d={`M${ARROW_START_PX} 0H${length - ARROW_HEAD_PX}`} />
            <path
              d={`M${length} 0l${-ARROW_HEAD_PX} ${ARROW_HEAD_PX * 0.7}v${-ARROW_HEAD_PX * 1.4}Z`}
              fill={color}
            />
          </g>
        </g>
      ))}
    </svg>
  );
}
