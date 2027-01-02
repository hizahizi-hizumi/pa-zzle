import { playPartStyles } from "@/components/play-part-styles";
import {
  getRopeControlPoint,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  type RopeUntangleRopeTone,
  ropeUntangleRopeTones,
} from "@/games/rope-untangle/ui/board/rope-untangle-tone";
import { cn } from "@/lib/utils";

export type RopeUntangleRopeEnd = {
  hole: number;
  point: RopeUntanglePoint;
  pinned: boolean;
  selected: boolean;
  /** 留めてあって動かせなかったことを知らせる。 */
  blocking: boolean;
};

type RopeUntangleRopeShapeProps = {
  ends: readonly [RopeUntangleRopeEnd, RopeUntangleRopeEnd];
  tone: RopeUntangleRopeTone;
};

// 長さはどれも盤の座標。
const ROPE_WIDTH = 10;
const OUTLINE_WIDTH = 1.3;
const END_RADIUS = 9.5;
const SELECTED_END_RADIUS = 13;
const PIN_SIZE = 24;
const PIN_NAIL_RADIUS = 3.5;
const PIN_NOTICE_GAP = 1.5;
const PIN_NOTICE_WIDTH = 3;

function createRopePath(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): string {
  const control = getRopeControlPoint(from, to);
  return `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`;
}

function renderSquare(
  { x, y }: RopeUntanglePoint,
  size: number,
  className: string,
) {
  return (
    <rect
      x={x - size / 2}
      y={y - size / 2}
      width={size}
      height={size}
      className={className}
    />
  );
}

function renderEnd({
  hole,
  point,
  pinned,
  selected,
  blocking,
}: RopeUntangleRopeEnd) {
  if (!pinned) {
    return (
      <circle
        key={hole}
        cx={point.x}
        cy={point.y}
        r={selected ? SELECTED_END_RADIUS : END_RADIUS}
        strokeWidth={OUTLINE_WIDTH}
        className={cn(
          "stroke-play-line",
          selected ? "fill-play-selected" : "fill-play-touch",
        )}
      />
    );
  }
  return (
    <g key={hole}>
      {blocking && (
        <g data-blocking-pin={hole}>
          {renderSquare(
            point,
            PIN_SIZE + (PIN_NOTICE_GAP + PIN_NOTICE_WIDTH) * 2,
            playPartStyles.wrongFace,
          )}
          {renderSquare(
            point,
            PIN_SIZE + PIN_NOTICE_GAP * 2,
            playPartStyles.touch,
          )}
        </g>
      )}
      {renderSquare(point, PIN_SIZE, "fill-play-fixed")}
      <circle
        cx={point.x}
        cy={point.y}
        r={PIN_NAIL_RADIUS}
        className={playPartStyles.touch}
      />
    </g>
  );
}

export function RopeUntangleRopeShape({
  ends,
  tone,
}: RopeUntangleRopeShapeProps) {
  const path = createRopePath(ends[0].point, ends[1].point);
  return (
    <g data-rope-tone={tone}>
      <path
        d={path}
        fill="none"
        strokeWidth={ROPE_WIDTH}
        className="stroke-play-line"
      />
      <path
        d={path}
        fill="none"
        strokeWidth={ROPE_WIDTH - OUTLINE_WIDTH * 2}
        className={ropeUntangleRopeTones[tone]}
      />
      <path
        data-rope-light=""
        d={path}
        fill="none"
        strokeWidth={ROPE_WIDTH - OUTLINE_WIDTH * 2}
        opacity={0}
        className="stroke-play-touch"
      />
      {ends.map(renderEnd)}
    </g>
  );
}
