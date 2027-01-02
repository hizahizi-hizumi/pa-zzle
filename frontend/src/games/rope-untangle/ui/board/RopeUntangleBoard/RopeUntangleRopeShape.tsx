import type { CSSProperties } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import {
  getRopeControlPoint,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  type RopeUntangleRopeTone,
  ropeUntangleRopeTones,
  ropeUntangleToneClassNames,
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
  lifted: boolean;
};

// 長さはどれも盤の座標。
const ROPE_WIDTH = 10;
const END_RADIUS = 9.5;
const SELECTED_END_RADIUS = 13;
const PIN_SIZE = 24;
const PIN_NAIL_RADIUS = 3.5;

type RopeEdge = { className: string; width: string };

// 線の輪郭だけを引く方法が SVG に無いので、太い線に面の色の細い線を重ねて縁を残す。
// 縁を `playPartStyles.outlinedTouch` や `playLiftedOutlineClassNames` の線で引けないので、色と太さだけをそろえる。
const ropeEdges = {
  outline: {
    className: "stroke-play-line",
    width: "var(--border-width-play-line)",
  },
  /** 濃い面のロープを持ち上げたときの囲み。明るい面のロープは、`outline` がそのまま囲みになる。 */
  liftedOnDarkFace: {
    className: "stroke-play-touch",
    width: "var(--border-width-play-barrier)",
  },
} as const satisfies Record<string, RopeEdge>;

/** 縁の太さを画面の画素でそろえられるよう、ロープの太さも画面の長さにする。 */
const ropeScreenWidth = `${(ROPE_WIDTH / ROPE_UNTANGLE_BOARD_WIDTH) * 100}cqw`;
const ropeLineClassName = "fill-none [vector-effect:non-scaling-stroke]";

/** 留めてある板を囲む赤い線と、板との間に挟む線。内側の半分は板に隠れるので、太さの2倍で引く。 */
const pinNoticeOutlines = [
  {
    className: "stroke-play-wrong",
    reach: "(var(--border-width-play-line) + var(--border-width-play-wrong))",
  },
  { className: "stroke-play-touch", reach: "var(--border-width-play-line)" },
] as const;

function createRopePath(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): string {
  const control = getRopeControlPoint(from, to);
  return `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`;
}

function renderPinPlate(
  { x, y }: RopeUntanglePoint,
  className: string,
  style?: CSSProperties,
) {
  return (
    <rect
      key={className}
      x={x - PIN_SIZE / 2}
      y={y - PIN_SIZE / 2}
      width={PIN_SIZE}
      height={PIN_SIZE}
      className={className}
      style={style}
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
        className={cn(
          ropeUntangleToneClassNames.end,
          selected && ropeUntangleToneClassNames.selectedEnd,
        )}
      />
    );
  }
  return (
    <g key={hole}>
      {blocking && (
        <g data-blocking-pin={hole}>
          {pinNoticeOutlines.map(({ className, reach }) =>
            renderPinPlate(
              point,
              cn("fill-none [vector-effect:non-scaling-stroke]", className),
              { strokeWidth: `calc(${reach} * 2)` },
            ),
          )}
        </g>
      )}
      {renderPinPlate(point, "fill-play-fixed")}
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
  lifted,
}: RopeUntangleRopeShapeProps) {
  const path = createRopePath(ends[0].point, ends[1].point);
  const edge =
    lifted && tone === "untangled"
      ? ropeEdges.liftedOnDarkFace
      : ropeEdges.outline;
  const faceStyle = {
    strokeWidth: `calc(${ropeScreenWidth} - ${edge.width} * 2)`,
  };
  return (
    <g data-rope-tone={tone}>
      <path
        d={path}
        className={cn(ropeLineClassName, edge.className)}
        style={{ strokeWidth: ropeScreenWidth }}
      />
      <path
        d={path}
        className={cn(ropeLineClassName, ropeUntangleRopeTones[tone])}
        style={faceStyle}
      />
      <path
        data-rope-light=""
        d={path}
        opacity={0}
        className={cn(ropeLineClassName, "stroke-play-touch")}
        style={faceStyle}
      />
      {ends.map(renderEnd)}
    </g>
  );
}
