import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  getPipePuzzleSourceCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { listPipePuzzleWaterRoutes } from "@/games/pipe-puzzle/puzzle/rules";
import {
  createWaterFlowLines,
  getCellCenter,
} from "@/games/pipe-puzzle/ui/board/pipe-geometry";
import {
  PIPE_TURN_MS,
  WATER_FLOW_MS,
} from "@/games/pipe-puzzle/ui/board/pipe-timing";
import { SourceMark } from "@/games/pipe-puzzle/ui/board/SourceMark";
import { playAnimations } from "@/lib/motion";

type PipePuzzleClearAnimationProps = {
  /** 水の流れた線を見せておく間。演出の後も、盤を見せる間は `true` のままにする。 */
  solved: boolean;
  /** 線を流す間。 */
  clearing: boolean;
  board: PipePuzzleBoard;
  turns: readonly number[];
  /** 渡すと、盤を押して、線が流れきった姿まで飛ばせる。飛ばしたときに、残りの音を止めるために呼ぶ。 */
  onSkip?: () => void;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;
/** 最後のパイプを続けて押した手で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

/** 水の出る所から、つながったパイプの中を通って、盤面全体へ白い線が流れる。 */
export function PipePuzzleClearAnimation({
  solved,
  clearing,
  board,
  turns,
  onSkip,
  onComplete,
  children,
}: PipePuzzleClearAnimationProps) {
  const waterRef = useRef<SVGSVGElement>(null);
  const flowsRef = useRef<readonly Animation[]>([]);
  const flowStartedAtRef = useRef(0);
  const pressedOnSkipButtonRef = useRef(false);
  const source = getCellCenter(board, getPipePuzzleSourceCell(board));
  const lines = solved
    ? createWaterFlowLines(board, listPipePuzzleWaterRoutes(board, turns))
    : [];

  // 流れきった線を先に1コマも見せないよう、描く前に演出を始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      animate() {
        const lineElements = Array.from(
          waterRef.current?.querySelectorAll("[data-distance-from-source]") ??
            [],
        );
        const lengths = lineElements.map((line) =>
          Number(line.getAttribute("stroke-dasharray")),
        );
        const distances = lineElements.map((line) =>
          Number(line.getAttribute("data-distance-from-source")),
        );
        const farthest = Math.max(
          ...lengths.map((length, index) => distances[index]! + length),
        );
        flowsRef.current = lineElements.flatMap(
          (line, index) =>
            line.animate?.(
              [{ strokeDashoffset: lengths[index] }, { strokeDashoffset: 0 }],
              {
                // 分かれ道に水が着くのと同時に枝へ流れ始めるよう、どの線も同じ速さで流す。
                duration: (lengths[index]! / farthest) * WATER_FLOW_MS,
                delay:
                  PIPE_TURN_MS + (distances[index]! / farthest) * WATER_FLOW_MS,
                fill: "backwards",
              },
            ) ?? [],
        );
        flowStartedAtRef.current = performance.now();
        return flowsRef.current;
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [clearing, onComplete]);

  function skipFlow(): void {
    if (performance.now() - flowStartedAtRef.current < SKIP_GUARD_MS) {
      return;
    }
    for (const flow of flowsRef.current) {
      flow.finish();
    }
    onSkip?.();
  }

  function handleSkipClick(event: ReactMouseEvent<HTMLButtonElement>): void {
    // 最後のパイプを回したタップの click は、指を離した後に置いたこのボタンへ届くので、押し始めた所で見分ける。
    // 読み上げなどの、押した所を持たない click は `detail` が 0 になる。
    if (event.detail === 0 || pressedOnSkipButtonRef.current) {
      skipFlow();
    }
  }

  return (
    <div className="relative size-full">
      {children}
      {solved && (
        <svg
          ref={waterRef}
          viewBox={`0 0 ${board.columns} ${board.rows}`}
          aria-hidden="true"
          data-water-flow=""
          className="pointer-events-none absolute inset-0 size-full"
        >
          {lines.map(({ path, length, distanceFromSource }) => (
            <path
              key={path}
              d={path}
              fill="none"
              strokeWidth={playFigureProportions.solvedLightWidth}
              strokeDasharray={length}
              data-distance-from-source={distanceFromSource}
              className="stroke-play-touch"
            />
          ))}
          {/* 線がしずくの先や底につながって見えないよう、水の出る所の丸の縁から線が出るように重ねる。 */}
          <g transform={`translate(${source.x} ${source.y})`}>
            <SourceMark />
          </g>
        </svg>
      )}
      {clearing && onSkip && (
        // 盤のマスは押せなくしたボタンで埋まっていて、そこへの押しが届かないブラウザがあるので、上に重ねて受ける。
        <button
          type="button"
          aria-label="演出を飛ばす"
          className="absolute inset-0 z-10 cursor-default touch-manipulation bg-transparent outline-none"
          onPointerDown={() => {
            pressedOnSkipButtonRef.current = true;
          }}
          onClick={handleSkipClick}
        />
      )}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS, SKIP_GUARD_MS };
