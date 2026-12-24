import { useLayoutEffect, useRef } from "react";

import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionLitCellRect,
  listReflectionLightHits,
  listReflectionLitSteps,
} from "@/games/reflection/ui/board/board-geometry";
import { ReflectionLaserGlow } from "@/games/reflection/ui/board/ReflectionLaserGlow";
import { ReflectionLaserPath } from "@/games/reflection/ui/board/ReflectionLaserPath";
import { reflectionLightClassNames } from "@/games/reflection/ui/reflection-tone";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type ReflectionLaserBeamProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
};

const TRAVEL_BASE_MS = 120;
const TRAVEL_PER_CELL_MS = 18;
const TRAVEL_MAX_MS = 420;
/** 光の速さは一定に見せる。 */
const TRAVEL_EASING = "linear";
const ARROW_FADE_MS = 40;
/** 線の描画が遅れても、光の先端より先に矢印が現れないようにする。 */
const ARROW_LAG_MS = 30;
const CELL_LIGHT_MS = 90;
const SPARK_MS = 320;
const SPARK_WIDTH = 0.07;
const SPARK_START_RADIUS = 0.3;
const SPARK_END_RADIUS = 0.62;

function getProgress(element: Element): number {
  return Number((element as HTMLElement).dataset.lightProgress ?? 0);
}

function animateAll(
  group: Element | null,
  selector: string,
  keyframes: Keyframe[],
  getOptions: (element: Element) => KeyframeAnimationOptions,
): (Animation | undefined)[] {
  return Array.from(group?.querySelectorAll(selector) ?? [], (element) =>
    element.animate?.(keyframes, getOptions(element)),
  );
}

export function ReflectionLaserBeam({
  size,
  entry,
  trace,
}: ReflectionLaserBeamProps) {
  const groupRef = useRef<SVGGElement>(null);
  const travelMs = Math.min(
    TRAVEL_MAX_MS,
    TRAVEL_BASE_MS + trace.distance * TRAVEL_PER_CELL_MS,
  );

  // 描く前に始めないと、伸びきった光路が一瞬見える。
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;

    const group = groupRef.current;
    const animations = [
      ...animateAll(
        group,
        "[data-laser-line]",
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        () => ({ duration: travelMs, easing: TRAVEL_EASING }),
      ),
      ...animateAll(
        group,
        "[data-laser-arrow]",
        [{ opacity: 0 }, { opacity: 1 }],
        () => ({
          duration: ARROW_FADE_MS,
          delay: travelMs + ARROW_LAG_MS,
          fill: "backwards",
        }),
      ),
      ...animateAll(
        group,
        "[data-lit-cell]",
        [{ opacity: 0 }, { opacity: 1 }],
        (element) => ({
          duration: CELL_LIGHT_MS,
          delay: getProgress(element) * travelMs,
          fill: "backwards",
        }),
      ),
      ...animateAll(
        group,
        "[data-light-spark]",
        [
          { opacity: 1, r: `${SPARK_START_RADIUS}px` },
          { opacity: 0, r: `${SPARK_END_RADIUS}px` },
        ],
        (element) => ({
          duration: SPARK_MS,
          delay: getProgress(element) * travelMs,
          easing: MOTION_EASING.enter,
        }),
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [travelMs]);

  return (
    <g ref={groupRef}>
      {listReflectionLitSteps(trace).map(function renderLitCell({
        cellIndex,
        progress,
        passedAgain,
      }) {
        return (
          <rect
            key={progress}
            {...getReflectionLitCellRect(size, cellIndex)}
            data-lit-cell=""
            data-light-progress={progress}
            className={
              passedAgain
                ? reflectionLightClassNames.cellPassedAgain
                : reflectionLightClassNames.cell
            }
          />
        );
      })}
      <g strokeDasharray="1 1">
        <ReflectionLaserGlow
          size={size}
          entry={entry}
          trace={trace}
          endMarksShown
        />
        <ReflectionLaserPath
          size={size}
          entry={entry}
          trace={trace}
          endMarksShown
        />
      </g>
      {listReflectionLightHits(size, trace).map(({ x, y, progress }) => (
        <circle
          key={progress}
          cx={x}
          cy={y}
          r={SPARK_START_RADIUS}
          opacity={0}
          fill="none"
          strokeWidth={SPARK_WIDTH}
          data-light-spark=""
          data-light-progress={progress}
          className={reflectionLightClassNames.spark}
        />
      ))}
    </g>
  );
}
