import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";

import type { ReflectionBoard } from "@/games/reflection/puzzle/board";
import {
  getReflectionCellRect,
  getReflectionStepProgress,
  listDistinctReflectionLaserTraces,
  type ReflectionTracedEntry,
} from "@/games/reflection/ui/board/board-geometry";
import { ReflectionLaserGlow } from "@/games/reflection/ui/board/clear/ReflectionLaserGlow";
import { ReflectionLaserPath } from "@/games/reflection/ui/board/ReflectionLaserPath";
import { reflectionLightClassNames } from "@/games/reflection/ui/reflection-tone";
import { playAnimations } from "@/lib/motion";

type ReflectionClearLightProps = {
  board: ReflectionBoard;
  active: boolean;
  onComplete: () => void;
  /** 灯ったマスより上、光の線より下に描く物。 */
  children?: ReactNode;
};

const delaySelector = "[data-clear-light-delay]";

export const CLEAR_LIGHT_SPREAD_MS = 640;
export const CLEAR_LIGHT_DRAW_MS = 420;
/** 全光路が点いたときの音（cleared-chord.flac）が鳴り終わるまで保持する。保持時間を変えるなら音も見直す。 */
const CLEAR_LIGHT_HOLD_MS = 700;
const CLEAR_LIGHT_TOTAL_MS =
  CLEAR_LIGHT_SPREAD_MS + CLEAR_LIGHT_DRAW_MS + CLEAR_LIGHT_HOLD_MS;

const lineKeyframes: Keyframe[] = [
  { strokeDashoffset: 1 },
  { strokeDashoffset: 0 },
];

const CELL_LIGHT_MS = 120;

type LitCell = { cellIndex: number; delayMs: number };

function getStaggerMs(traceCount: number): number {
  return traceCount > 1 ? CLEAR_LIGHT_SPREAD_MS / (traceCount - 1) : 0;
}

/** 光が通らないマスは、最後の光路が伸びきるのと同時に灯し、盤面全体を灯して終える。 */
function listLitCells(
  { cells }: ReflectionBoard,
  traces: readonly ReflectionTracedEntry[],
): LitCell[] {
  const staggerMs = getStaggerMs(traces.length);
  const lastMs = (traces.length - 1) * staggerMs + CLEAR_LIGHT_DRAW_MS;
  return cells.map(function findFirstLight(_, cellIndex) {
    const arrivals = traces.flatMap(({ trace }, step) =>
      trace.path.flatMap((pathStep, stepIndex) =>
        pathStep.cellIndex === cellIndex
          ? [
              step * staggerMs +
                getReflectionStepProgress(trace, stepIndex) *
                  CLEAR_LIGHT_DRAW_MS,
            ]
          : [],
      ),
    );
    return { cellIndex, delayMs: Math.min(lastMs, ...arrivals) };
  });
}

function getDelayMs(element: Element): number {
  return Number((element as HTMLElement).dataset.clearLightDelay ?? 0);
}

export function ReflectionClearLight({
  board,
  active,
  onComplete,
  children,
}: ReflectionClearLightProps) {
  const groupRef = useRef<SVGGElement>(null);
  const traces = useMemo(
    () => listDistinctReflectionLaserTraces(board),
    [board],
  );

  // 描く前に始めないと、すべての光路が一瞬見えてから消える。
  useLayoutEffect(() => {
    if (!active) return;

    return playAnimations({
      animate() {
        const group = groupRef.current;
        const lines = Array.from(
          group?.querySelectorAll("[data-laser-line]") ?? [],
          (line) =>
            line.animate?.(lineKeyframes, {
              duration: CLEAR_LIGHT_DRAW_MS,
              delay: getDelayMs(line.closest(delaySelector) ?? line),
              fill: "backwards",
            }),
        );
        const cells = Array.from(
          group?.querySelectorAll("[data-lit-cell]") ?? [],
          (cell) =>
            cell.animate?.([{ opacity: 0 }, { opacity: 1 }], {
              duration: CELL_LIGHT_MS,
              delay: getDelayMs(cell),
              fill: "backwards",
            }),
        );
        return [...lines, ...cells].filter(
          (animation) => animation !== undefined,
        );
      },
      completion: { type: "after-duration", durationMs: CLEAR_LIGHT_TOTAL_MS },
      reducedMotionHoldMs: CLEAR_LIGHT_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  function renderTraces(
    renderLight: (traced: ReflectionTracedEntry) => ReactNode,
  ) {
    return (
      <g>
        {traces.map((traced, step) => (
          <g
            key={`${traced.entry.side}:${traced.entry.index}`}
            data-clear-light-delay={step * getStaggerMs(traces.length)}
          >
            {renderLight(traced)}
          </g>
        ))}
      </g>
    );
  }

  return (
    <g ref={groupRef}>
      {listLitCells(board, traces).map(({ cellIndex, delayMs }) => (
        <rect
          key={cellIndex}
          {...getReflectionCellRect(board.size, cellIndex)}
          data-lit-cell=""
          data-clear-light-delay={delayMs}
          className={reflectionLightClassNames.cell}
        />
      ))}
      {children}
      <g strokeDasharray="1 1">
        {renderTraces((traced) => (
          <ReflectionLaserGlow size={board.size} {...traced} />
        ))}
        {renderTraces((traced) => (
          <ReflectionLaserPath
            size={board.size}
            {...traced}
            endMarksShown={false}
          />
        ))}
      </g>
    </g>
  );
}
