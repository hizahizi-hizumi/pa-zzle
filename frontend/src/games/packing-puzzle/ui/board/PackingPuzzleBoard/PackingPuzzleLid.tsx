import { useLayoutEffect, useRef } from "react";

import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import { createPackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getTinGeometry,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  LID_CLOSE_MS,
  LID_SEAT_MS,
} from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { PackingPuzzleCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleCookie";
import {
  cocoaDough,
  plainDough,
} from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type PackingPuzzleLidProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
  /** `false` なら、閉まる動きを見せずに閉まった姿で描く。 */
  closing: boolean;
};

/** 蓋に刷った、ぴったりかみ合う2枚のクッキー。 */
const printedCookies = [
  {
    row: 0,
    column: 0,
    dough: plainDough,
    shape: createPackingPuzzleShape([
      { row: 0, column: 0 },
      { row: 0, column: 1 },
      { row: 0, column: 2 },
      { row: 1, column: 0 },
      { row: 2, column: 0 },
    ]),
  },
  {
    row: 1,
    column: 1,
    dough: cocoaDough,
    shape: createPackingPuzzleShape([
      { row: 0, column: 0 },
      { row: 0, column: 1 },
      { row: 1, column: 0 },
      { row: 1, column: 1 },
    ]),
  },
];
const PRINTED_SPAN_CELLS = 3;

const SPARKLE_MS = 520;
const SPARKLE_STAGGER_MS = 70;

/** 降り始めの姿。枠のすぐ上にある題名や文、画面の端に掛からない範囲で、浮いて傾ける。 */
const RAISED_LID_TRANSFORM =
  "translate(min(2.5%, 8px), max(-2%, -8px)) rotate(-1.2deg) scale(1.012)";
/** 蓋と缶は同じ色なので、降りる間だけ影を落として、浮いていると分かるようにする。 */
const descendingShadowKeyframes: Keyframe[] = [
  { filter: PLAY_LIFTED_SHADOW },
  { filter: "drop-shadow(0 0 0 transparent)" },
];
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
}: PackingPuzzleLidProps) {
  const artRef = useRef<SVGSVGElement>(null);
  const lidRef = useRef<SVGGElement>(null);
  const sparklesRef = useRef<SVGGElement>(null);
  const { rect, cornerRadius, lipInset, lipCornerRadius } = getTinGeometry(
    layout,
    frame,
  );
  // 蓋は、枠の1マスを 1 とした長さで描く。
  const { cellPx } = layout.frame;
  const width = rect.width / cellPx;
  const height = rect.height / cellPx;
  const medallionRadius = Math.min(width, height) * 0.27;
  const cookieCellSize = medallionRadius * 0.42;

  useLayoutEffect(() => {
    const art = artRef.current;
    const lid = lidRef.current;
    if (
      !closing ||
      art === null ||
      typeof lid?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const animations = [
      lid.animate(
        [
          {
            transform: RAISED_LID_TRANSFORM,
            opacity: 0,
            easing: MOTION_EASING.exit,
          },
          { opacity: 1, offset: 0.25, easing: MOTION_EASING.exit },
          { transform: "none", opacity: 1 },
        ],
        LID_CLOSE_MS,
      ),
      art.animate(descendingShadowKeyframes, {
        duration: LID_CLOSE_MS,
        easing: MOTION_EASING.exit,
      }),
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
  }, [closing]);

  const sparkles = [
    { x: width * 0.1, y: height * 0.12, size: 0.9 },
    { x: width * 0.92, y: height * 0.3, size: 0.65 },
    { x: width * 0.84, y: height * 0.9, size: 0.95 },
    { x: width * 0.14, y: height * 0.78, size: 0.6 },
  ];

  return (
    <svg
      ref={artRef}
      aria-hidden="true"
      data-tin-lid=""
      className="pointer-events-none absolute z-30 overflow-visible"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g ref={lidRef} className="[transform-box:fill-box] origin-center">
        <rect
          width={width}
          height={height}
          rx={cornerRadius / cellPx}
          fill="var(--packing-tin)"
        />
        <rect
          x={lipInset / cellPx}
          y={lipInset / cellPx}
          width={width - (lipInset / cellPx) * 2}
          height={height - (lipInset / cellPx) * 2}
          rx={lipCornerRadius / cellPx}
          fill="none"
          stroke="var(--packing-tin-lip)"
          vectorEffect="non-scaling-stroke"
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
          <circle r={medallionRadius - 0.09} fill="var(--play-board)" />
          {printedCookies.map(({ row, column, dough, shape }) => (
            <g
              key={`${row},${column}`}
              transform={`translate(${(column - PRINTED_SPAN_CELLS / 2) * cookieCellSize} ${(row - PRINTED_SPAN_CELLS / 2) * cookieCellSize})`}
            >
              <PackingPuzzleCookie
                shape={shape}
                cellPx={cookieCellSize}
                dough={dough}
              />
            </g>
          ))}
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
                  stroke="var(--play-board)"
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
