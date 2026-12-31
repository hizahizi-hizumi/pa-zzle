import { type ReactNode, useLayoutEffect, useRef } from "react";

import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionCellRect,
  getReflectionStepProgress,
  listReflectionLitSteps,
} from "@/games/reflection/ui/board/board-geometry";
import {
  createCellLightKeyframes,
  createLightArrivalKeyframes,
  getLightReachMs,
} from "@/games/reflection/ui/board/light-timing";
import { ReflectionLaserPath } from "@/games/reflection/ui/board/ReflectionLaserPath";
import { reflectionLightColors } from "@/games/reflection/ui/reflection-light-colors";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type ReflectionLaserBeamProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
  /** 光を伸ばし始める所の、光路の進み具合。そこまでは、伸びた姿で見せる。 */
  startProgress: number;
  /** 灯ったマスより上、光の線より下に描く物。 */
  children?: ReactNode;
};

export function ReflectionLaserBeam({
  size,
  entry,
  trace,
  startProgress,
  children,
}: ReflectionLaserBeamProps) {
  const groupRef = useRef<SVGGElement>(null);
  const halfCell = getReflectionStepProgress(trace, 0);
  const reachMs = getLightReachMs(size, trace, startProgress);

  // 描く前に始めないと、伸びきった光路が一瞬見える。
  useLayoutEffect(() => {
    if (prefersReducedMotion() || startProgress >= 1) return;

    const group = groupRef.current;
    const options: KeyframeAnimationOptions = {
      duration: reachMs,
      easing: MOTION_EASING.settle,
    };
    const animations = [
      group
        ?.querySelector("[data-laser-line]")
        ?.animate?.(
          [{ strokeDashoffset: 1 - startProgress }, { strokeDashoffset: 0 }],
          options,
        ),
      group
        ?.querySelector("[data-laser-arrow]")
        ?.animate?.(createLightArrivalKeyframes(0.9, 1), options),
      ...Array.from(
        group?.querySelectorAll<SVGElement>("[data-lit-cell]") ?? [],
        (cell) => {
          const progress = Number(cell.dataset.lightProgress);
          return progress > startProgress
            ? cell.animate?.(
                createCellLightKeyframes(halfCell, progress, startProgress),
                options,
              )
            : undefined;
        },
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [halfCell, startProgress, reachMs]);

  return (
    <g ref={groupRef}>
      {listReflectionLitSteps(trace).map(
        ({ cellIndex, progress, passedAgain }) => (
          <rect
            key={progress}
            {...getReflectionCellRect(size, cellIndex)}
            data-lit-cell={passedAgain ? "again" : "once"}
            data-light-progress={progress}
            fill={
              reflectionLightColors[passedAgain ? "passed-again" : "passed"]
            }
          />
        ),
      )}
      {children}
      <g strokeDasharray="1 1">
        <ReflectionLaserPath
          size={size}
          entry={entry}
          trace={trace}
          endMarksShown
        />
      </g>
    </g>
  );
}
