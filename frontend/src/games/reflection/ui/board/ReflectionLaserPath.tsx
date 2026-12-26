import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionLaserEnd,
  getReflectionLitTileGap,
  getReflectionOutwardVector,
  PORT_WIDTH,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";
import {
  CLEAR_LASER_WIDTH,
  formatLaserPoints,
  getLaserArrowLength,
  getLaserArrowTipInset,
  getLaserLinePath,
  getLaserWidth,
} from "@/games/reflection/ui/board/laser-line";

type ReflectionLaserPathProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
  endMarksShown: boolean;
};

const ARROW_HALF_WIDTH_RATIO = 0.66;
/** 押した外周ヒントの面とすき間なくつながるよう、面の下まで伸ばす長さ。 */
const ENTRY_MARK_OVERLAP = 0.03;

function getArrowPoints(
  tip: ReflectionPoint,
  { dx, dy }: { dx: number; dy: number },
  length: number,
): string {
  const halfWidth = length * ARROW_HALF_WIDTH_RATIO;
  const base = { x: tip.x - dx * length, y: tip.y - dy * length };
  return formatLaserPoints([
    tip,
    { x: base.x - dy * halfWidth, y: base.y + dx * halfWidth },
    { x: base.x + dy * halfWidth, y: base.y - dx * halfWidth },
  ]);
}

export function ReflectionLaserPath({
  size,
  entry,
  trace,
  endMarksShown,
}: ReflectionLaserPathProps) {
  const { exit } = trace;
  const entryMarkEnd = -getReflectionLitTileGap(size) - ENTRY_MARK_OVERLAP;

  return (
    <g>
      <path
        data-laser-line=""
        d={getLaserLinePath(size, entry, trace, endMarksShown)}
        pathLength={1}
        fill="none"
        strokeWidth={endMarksShown ? getLaserWidth(size) : CLEAR_LASER_WIDTH}
        strokeLinejoin="round"
        className="stroke-play-own"
      />
      {endMarksShown ? (
        <polyline
          data-laser-entry=""
          points={formatLaserPoints([
            getReflectionLaserEnd(size, entry, 0),
            getReflectionLaserEnd(size, entry, entryMarkEnd),
          ])}
          pathLength={1}
          fill="none"
          strokeWidth={PORT_WIDTH}
          className="stroke-play-own"
        />
      ) : null}
      {endMarksShown && exit ? (
        <polygon
          data-laser-arrow=""
          points={getArrowPoints(
            getReflectionLaserEnd(
              size,
              exit,
              getLaserArrowTipInset(size, trace),
            ),
            getReflectionOutwardVector(exit.side),
            getLaserArrowLength(size, trace),
          )}
          className="fill-play-own"
        />
      ) : null}
    </g>
  );
}
