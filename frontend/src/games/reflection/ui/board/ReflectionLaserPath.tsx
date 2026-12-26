import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionCellPx,
  getReflectionFrameWidth,
  getReflectionLaserEnd,
  getReflectionOutwardVector,
  PORT_WIDTH,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";
import {
  CLEAR_LASER_WIDTH,
  formatLaserPoints,
  getLaserArrowLength,
  getLaserArrowTipInset,
  getLaserLinePoints,
  getLaserWidth,
} from "@/games/reflection/ui/board/laser-line";
import { reflectionLightClassNames } from "@/games/reflection/ui/reflection-tone";

type ReflectionLaserPathProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
  endMarksShown: boolean;
};

const ARROW_HALF_WIDTH_RATIO = 0.66;
/** 押した外周ヒントの面とすき間なくつながるよう、面の下まで伸ばす。 */
const ENTRY_MARK_OVERLAP_PX = 4;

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
  const entryMarkEnd =
    -getReflectionFrameWidth(size) -
    ENTRY_MARK_OVERLAP_PX / getReflectionCellPx(size);

  return (
    <g>
      <polyline
        data-laser-line=""
        points={getLaserLinePoints(size, entry, trace, endMarksShown)}
        pathLength={1}
        fill="none"
        strokeWidth={endMarksShown ? getLaserWidth(size) : CLEAR_LASER_WIDTH}
        strokeLinejoin="round"
        className={
          endMarksShown
            ? reflectionLightClassNames.ray
            : reflectionLightClassNames.clearRay
        }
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
          className={reflectionLightClassNames.ray}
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
          className={reflectionLightClassNames.arrow}
        />
      ) : null}
    </g>
  );
}
