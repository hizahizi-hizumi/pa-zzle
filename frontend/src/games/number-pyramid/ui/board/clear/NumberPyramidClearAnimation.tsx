import { type ReactNode, useEffect, useRef } from "react";

import {
  countNumberPyramidCells,
  getNumberPyramidCellPosition,
  listNumberPyramidSums,
} from "@/games/number-pyramid/puzzle/board";
import { getNumberPyramidClearTimeline } from "@/games/number-pyramid/ui/board/clear/clear-timeline";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberPyramidClearAnimationProps = {
  active: boolean;
  baseSize: number;
  /** 最後の操作で、足し算の数が埋まったか。 */
  fillsSums: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_GATHERED_MS = 480;
const CLEAR_HOLD_MS = 260;
/** 動かさないときも、完成した盤面を見届けられる間を置く。 */
const CLEAR_STILL_HOLD_MS = 900;
const LIGHT_OPACITY = 0.6;

const gatheredKeyframes: Keyframe[] = [
  { opacity: 1, transform: "scale(1)" },
  { opacity: 1, transform: "scale(1.16)", offset: 0.3 },
  { opacity: 0, transform: "scale(1)" },
];
const topNumberKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.3)", offset: 0.3 },
  { transform: "scale(1)" },
];

/** 下の2マスから出た光が、上のマスで重なって1つになるのを、いちばん上まで繰り返す。 */
function animateClear(
  container: HTMLElement,
  baseSize: number,
  fillsSums: boolean,
): Animation[] {
  const { climbs, gatheredMs } = getNumberPyramidClearTimeline(
    baseSize,
    fillsSums,
  );
  const lights = Array.from(
    container.querySelectorAll<HTMLElement>("[data-climbing-light]"),
  ).map((light) => {
    const climb = climbs[Number(light.dataset.row) - 1];
    const fromX = light.dataset.climbingLight === "left" ? "-50%" : "50%";
    return light.animate?.(
      [
        {
          opacity: climb?.row === 1 ? 0 : LIGHT_OPACITY,
          transform: `translate(${fromX}, 100%)`,
        },
        { opacity: LIGHT_OPACITY, offset: 0.35 },
        { opacity: LIGHT_OPACITY, transform: "translate(0, 0)" },
      ],
      {
        duration: climb?.durationMs ?? 0,
        delay: climb?.startMs ?? 0,
        easing: MOTION_EASING.standard,
      },
    );
  });
  const gathered = { duration: CLEAR_GATHERED_MS, delay: gatheredMs };
  return [
    ...lights,
    container
      .querySelector<HTMLElement>("[data-gathered-light]")
      ?.animate?.(gatheredKeyframes, {
        ...gathered,
        easing: MOTION_EASING.exit,
      }),
    container
      .querySelector<HTMLElement>(
        `[data-pyramid-cell="${countNumberPyramidCells(baseSize) - 1}"] [data-pyramid-number]`,
      )
      ?.animate?.(topNumberKeyframes, {
        ...gathered,
        easing: MOTION_EASING.celebrate,
      }),
  ].filter((animation) => animation !== undefined);
}

export function NumberPyramidClearAnimation({
  active,
  baseSize,
  fillsSums,
  onComplete,
  children,
}: NumberPyramidClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!active || container === null) {
      return;
    }

    return playAnimations({
      animate: () => animateClear(container, baseSize, fillsSums),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_STILL_HOLD_MS,
      unanimatedHoldMs: CLEAR_STILL_HOLD_MS,
      onFinished: onComplete,
    });
  }, [active, baseSize, fillsSums, onComplete]);

  const cellSize = `${100 / baseSize}%`;
  return (
    <div ref={containerRef} className="relative isolate w-full">
      {active && (
        // マスの面は透けているので、光を盤面の後ろに敷けば、数字が光に隠れない。
        <div aria-hidden="true" className="absolute inset-0 -z-1">
          {listNumberPyramidSums(baseSize).flatMap(({ totalCellIndex }) => {
            const { row, column } = getNumberPyramidCellPosition(
              baseSize,
              totalCellIndex,
            );
            return (["left", "right"] as const).map((side) => (
              <span
                key={`${totalCellIndex}:${side}`}
                data-climbing-light={side}
                data-row={row}
                className="absolute bg-play-touch opacity-0"
                style={{
                  width: cellSize,
                  height: cellSize,
                  left: `${((row / 2 + column) * 100) / baseSize}%`,
                  top: `${((baseSize - 1 - row) * 100) / baseSize}%`,
                }}
              />
            ));
          })}
          <span
            data-gathered-light=""
            className="absolute top-0 bg-play-touch opacity-0"
            style={{
              width: cellSize,
              height: cellSize,
              left: `${((baseSize - 1) * 50) / baseSize}%`,
            }}
          />
        </div>
      )}
      {children}
    </div>
  );
}

export const _private = { CLEAR_STILL_HOLD_MS };
