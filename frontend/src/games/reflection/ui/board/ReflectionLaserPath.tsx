import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  FRAME_WIDTH,
  getReflectionLaserEnd,
  getReflectionOutwardVector,
  PORT_WIDTH,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";
import {
  formatLaserPoints,
  getLaserArrowTipInset,
  getLaserLinePoints,
  LASER_ARROW_LENGTH,
  LASER_ENTRY_INSET,
  LASER_WIDTH,
} from "@/games/reflection/ui/board/laser-line";

type ReflectionLaserPathProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
  endMarksShown: boolean;
};

const ENTRY_MARK_HALF_LENGTH = PORT_WIDTH / 2;
const ENTRY_MARK_WIDTH = FRAME_WIDTH;
const ARROW_HALF_WIDTH = 0.14;

function getArrowPoints(
  tip: ReflectionPoint,
  { dx, dy }: { dx: number; dy: number },
): string {
  const base = {
    x: tip.x - dx * LASER_ARROW_LENGTH,
    y: tip.y - dy * LASER_ARROW_LENGTH,
  };
  return formatLaserPoints([
    tip,
    { x: base.x - dy * ARROW_HALF_WIDTH, y: base.y + dx * ARROW_HALF_WIDTH },
    { x: base.x + dy * ARROW_HALF_WIDTH, y: base.y - dx * ARROW_HALF_WIDTH },
  ]);
}

function getEntryMarkPoints(
  center: ReflectionPoint,
  { dx, dy }: { dx: number; dy: number },
): string {
  return formatLaserPoints([
    {
      x: center.x - dy * ENTRY_MARK_HALF_LENGTH,
      y: center.y + dx * ENTRY_MARK_HALF_LENGTH,
    },
    {
      x: center.x + dy * ENTRY_MARK_HALF_LENGTH,
      y: center.y - dx * ENTRY_MARK_HALF_LENGTH,
    },
  ]);
}

export function ReflectionLaserPath({
  size,
  entry,
  trace,
  endMarksShown,
}: ReflectionLaserPathProps) {
  const { exit } = trace;

  return (
    <g>
      <polyline
        data-laser-line=""
        points={getLaserLinePoints(
          size,
          entry,
          trace,
          endMarksShown ? LASER_ARROW_LENGTH / 2 : null,
        )}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={LASER_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {endMarksShown ? (
        <polyline
          data-laser-entry=""
          points={getEntryMarkPoints(
            getReflectionLaserEnd(size, entry, LASER_ENTRY_INSET),
            getReflectionOutwardVector(entry.side),
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth={ENTRY_MARK_WIDTH}
        />
      ) : null}
      {endMarksShown && exit ? (
        <polygon
          data-laser-arrow=""
          points={getArrowPoints(
            getReflectionLaserEnd(size, exit, getLaserArrowTipInset(trace)),
            getReflectionOutwardVector(exit.side),
          )}
          fill="currentColor"
        />
      ) : null}
    </g>
  );
}
