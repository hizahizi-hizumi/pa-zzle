import { useLayoutEffect, useRef } from "react";

import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import { createPackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  FRAME_RIM_CELLS,
  getTinRect,
  TIN_CORNER_RADIUS_CELLS,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  LID_CLOSE_MS,
  LID_SEAT_MS,
} from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { PackingPuzzleCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleCookie";
import { plainStrawberryIcing } from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type PackingPuzzleLidProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
  /** `false` なら、閉まる動きを見せずに閉まった姿で描く。 */
  closing: boolean;
  /** 閉まる動きを始める高さ。`low` は、すぐ上に文があるとき、文に重ならない高さから始める。 */
  descent: "high" | "low";
};

const printedCookieShape = createPackingPuzzleShape([
  { row: 0, column: 0 },
  { row: 0, column: 1 },
  { row: 1, column: 0 },
  { row: 1, column: 1 },
]);

const LID_LIP_CELLS = 0.1;
const SPARKLE_MS = 520;
const SPARKLE_STAGGER_MS = 70;

const raisedLidTransforms = {
  high: "translate(9%, -26%) rotate(-7deg) scale(1.14)",
  low: "translate(3%, -3%) rotate(-2deg) scale(1.02)",
} as const satisfies Record<PackingPuzzleLidProps["descent"], string>;
const seatKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(0.982)", offset: 0.4 },
  { transform: "none" },
];
const sparkleKeyframes: Keyframe[] = [
  { transform: "scale(0) rotate(-30deg)" },
  { transform: "scale(1) rotate(0deg)", offset: 0.35 },
  { transform: "scale(0) rotate(20deg)" },
];

const sparklePath =
  "M0-0.5Q0.07-0.07 0.5 0Q0.07 0.07 0 0.5Q-0.07 0.07-0.5 0Q-0.07-0.07 0-0.5Z";

/** 缶の蓋。真ん中に、缶の中身のクッキーを刷ってある。 */
export function PackingPuzzleLid({
  frame,
  layout,
  closing,
  descent,
}: PackingPuzzleLidProps) {
  const lidRef = useRef<SVGGElement>(null);
  const sparklesRef = useRef<SVGGElement>(null);
  const tin = getTinRect(layout, frame);
  const { rowCount, columnCount } = frame;
  const width = columnCount + FRAME_RIM_CELLS * 2;
  const height = rowCount + FRAME_RIM_CELLS * 2;
  const medallionRadius = Math.min(width, height) * 0.27;
  const cookieCellSize = medallionRadius * 0.62;

  useLayoutEffect(() => {
    const lid = lidRef.current;
    if (
      !closing ||
      typeof lid?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const animations = [
      lid.animate(
        [
          {
            transform: raisedLidTransforms[descent],
            opacity: 0,
            easing: MOTION_EASING.exit,
          },
          { opacity: 1, offset: 0.25, easing: MOTION_EASING.exit },
          { transform: "none", opacity: 1 },
        ],
        LID_CLOSE_MS,
      ),
      lid.animate(seatKeyframes, {
        duration: LID_SEAT_MS,
        delay: LID_CLOSE_MS,
        easing: MOTION_EASING.standard,
      }),
      ...Array.from(sparklesRef.current?.children ?? [], (sparkle, index) =>
        (sparkle.firstElementChild ?? sparkle).animate(sparkleKeyframes, {
          duration: SPARKLE_MS,
          delay: LID_CLOSE_MS + index * SPARKLE_STAGGER_MS,
          easing: MOTION_EASING.celebrate,
          fill: "both",
        }),
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [closing, descent]);

  const sparkles = [
    { x: width * 0.1, y: height * 0.12, size: 0.9 },
    { x: width * 0.92, y: height * 0.3, size: 0.65 },
    { x: width * 0.84, y: height * 0.9, size: 0.95 },
    { x: width * 0.14, y: height * 0.78, size: 0.6 },
  ];

  return (
    <svg
      aria-hidden="true"
      data-tin-lid=""
      className="pointer-events-none absolute z-30 overflow-visible"
      style={{
        left: tin.x,
        top: tin.y,
        width: tin.width,
        height: tin.height,
      }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g ref={lidRef} className="[transform-box:fill-box] origin-center">
        <rect
          x={0.08}
          y={0.11}
          width={width}
          height={height}
          rx={TIN_CORNER_RADIUS_CELLS}
          fill="var(--packing-shadow)"
        />
        <rect
          width={width}
          height={height}
          rx={TIN_CORNER_RADIUS_CELLS}
          fill="var(--packing-tin-lip)"
        />
        <rect
          x={LID_LIP_CELLS}
          y={LID_LIP_CELLS}
          width={width - LID_LIP_CELLS * 2}
          height={height - LID_LIP_CELLS * 2}
          rx={TIN_CORNER_RADIUS_CELLS - LID_LIP_CELLS}
          fill="var(--packing-tin)"
        />
        <rect
          x={0.42}
          y={0.42}
          width={width - 0.84}
          height={height - 0.84}
          rx={0.2}
          fill="none"
          stroke="var(--packing-tin-print)"
          strokeWidth={0.06}
        />
        <g transform={`translate(${width / 2} ${height / 2})`}>
          <circle r={medallionRadius} fill="var(--packing-tin-print)" />
          <circle r={medallionRadius - 0.09} fill="var(--packing-tin-paper)" />
          <g transform={`translate(${-cookieCellSize} ${-cookieCellSize})`}>
            <PackingPuzzleCookie
              shape={printedCookieShape}
              cellPx={cookieCellSize}
              icing={plainStrawberryIcing}
            />
          </g>
        </g>
      </g>
      {closing && (
        <g ref={sparklesRef}>
          {sparkles.map(({ x, y, size }) => (
            <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
              <g className="scale-0">
                <path
                  d={sparklePath}
                  transform={`scale(${size})`}
                  fill="var(--packing-tin-print)"
                  stroke="var(--packing-tin-paper)"
                  strokeWidth={0.05}
                />
              </g>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
