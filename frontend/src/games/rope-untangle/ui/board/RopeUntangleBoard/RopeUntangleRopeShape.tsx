import type { CSSProperties } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import {
  ROPE_UNTANGLE_BOARD_WIDTH,
  ROPE_UNTANGLE_END_RADIUS,
  ROPE_UNTANGLE_ROPE_WIDTH,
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
  lifted: boolean;
  /** ほどけたときとクリアで弾むときの大きさ。ふだんは 1。 */
  scale: number;
  /** 留めてあって動かせなかったことを知らせる。 */
  blocking: boolean;
};

type RopeUntangleRopeShapeProps = {
  path: string;
  /** ほどけたときとクリアで走る光の線。 */
  lightPaths: readonly string[];
  /** クリアの光が通り過ぎて、明るくなった所。 */
  litPaths: readonly string[];
  litOpacity: number;
  /** 下になる所を切り取るマスク。上を通るロープが無ければ `null`。 */
  gapMaskId: string | null;
  ends: readonly [RopeUntangleRopeEnd, RopeUntangleRopeEnd];
  tone: RopeUntangleRopeTone;
  lifted: boolean;
};

// 長さはどれも盤の座標。
const LIFTED_END_RADIUS = 13;
const PIN_SIZE = 24;
/** 光が通り過ぎた所の明かりの濃さの、走る光に対する割合。太さを変えると、走る光とのつなぎ目が段に見える。 */
const LIT_OPACITY_SHARE = 0.55;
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
const ropeScreenWidth = `${(ROPE_UNTANGLE_ROPE_WIDTH / ROPE_UNTANGLE_BOARD_WIDTH) * 100}cqw`;
const ropeLineClassName =
  "fill-none [stroke-linejoin:round] [vector-effect:non-scaling-stroke]";

/** 留めてある板を囲む赤い線と、板との間に挟む線。内側の半分は板に隠れるので、太さの2倍で引く。 */
const pinNoticeOutlines = [
  {
    className: "stroke-play-wrong",
    reach: "(var(--border-width-play-line) + var(--border-width-play-wrong))",
  },
  { className: "stroke-play-touch", reach: "var(--border-width-play-line)" },
] as const;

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

function renderEnd(
  {
    hole,
    point,
    pinned,
    selected,
    lifted,
    scale,
    blocking,
  }: RopeUntangleRopeEnd,
  ropeEdge: RopeEdge,
) {
  if (!pinned) {
    return (
      <circle
        key={hole}
        cx={point.x}
        cy={point.y}
        r={(lifted ? LIFTED_END_RADIUS : ROPE_UNTANGLE_END_RADIUS) * scale}
        className={cn(
          ropeUntangleToneClassNames.end,
          selected && ropeUntangleToneClassNames.selectedEnd,
          selected && ropeEdge.className,
        )}
        style={selected ? { strokeWidth: ropeEdge.width } : undefined}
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
  path,
  lightPaths,
  litPaths,
  litOpacity,
  gapMaskId,
  ends,
  tone,
  lifted,
}: RopeUntangleRopeShapeProps) {
  const edge =
    lifted && tone !== "tangled"
      ? ropeEdges.liftedOnDarkFace
      : ropeEdges.outline;
  const faceStyle = {
    strokeWidth: `calc(${ropeScreenWidth} - ${edge.width} * 2)`,
  };
  return (
    <g data-rope-tone={tone}>
      <g mask={gapMaskId === null ? undefined : `url(#${gapMaskId})`}>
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
        {litPaths.map((litPath, index) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: 形は毎フレーム変わり、並びは変わらない
            key={index}
            data-rope-lit=""
            d={litPath}
            className={cn(ropeLineClassName, "stroke-play-touch")}
            opacity={litOpacity * LIT_OPACITY_SHARE}
            style={faceStyle}
          />
        ))}
        {lightPaths.map((lightPath, index) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: 形は毎フレーム変わり、並びは変わらない
            key={index}
            data-rope-light=""
            d={lightPath}
            className={cn(
              ropeLineClassName,
              "stroke-play-touch [stroke-linecap:round]",
            )}
            style={faceStyle}
          />
        ))}
      </g>
      {ends.map((end) => renderEnd(end, edge))}
    </g>
  );
}
