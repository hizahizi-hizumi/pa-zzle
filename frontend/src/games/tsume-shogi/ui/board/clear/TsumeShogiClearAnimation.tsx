import { type ReactNode, useEffect, useRef } from "react";

import { formatTsumeShogiSquareKey } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  CLEAR_WAVE_DURATION_MS,
  planTsumeShogiClearWave,
  type TsumeShogiClearWaveSquare,
} from "@/games/tsume-shogi/ui/board/clear/clear-wave";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TsumeShogiClearAnimationProps = {
  active: boolean;
  onClearAnimationComplete: () => void;
  children: ReactNode;
};

const waveSquareSelector = "[data-board-squares] > button[data-file]";
const pieceSelector = ":scope > [data-piece]";
const glowSelector = ":scope > [data-clear-glow]";
const matedKingAttribute = "data-mated-king";

const matedKingKeyframes: Keyframe[] = [
  { transform: "translateY(0) scale(1) rotate(0deg)" },
  { transform: "translateY(-14%) scale(1.16) rotate(-7deg)", offset: 0.2 },
  { transform: "translateY(-14%) scale(1.16) rotate(7deg)", offset: 0.42 },
  { transform: "translateY(-6%) scale(1.08) rotate(-3deg)", offset: 0.66 },
  { transform: "translateY(0) scale(1) rotate(0deg)" },
];

const wavePieceKeyframes: Keyframe[] = [
  { transform: "translateY(0) scale(1)" },
  { transform: "translateY(-10%) scale(1.07)", offset: 0.4 },
  { transform: "translateY(0) scale(1)" },
];

const CLEAR_GLOW_PEAK_OFFSET = 0.35;
export const CLEAR_GLOW_PEAK_MS =
  CLEAR_WAVE_DURATION_MS * CLEAR_GLOW_PEAK_OFFSET;

const glowKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: CLEAR_GLOW_PEAK_OFFSET },
  { opacity: 0 },
];

function readWaveSquares(squares: readonly HTMLElement[]) {
  return squares.map(
    (element): TsumeShogiClearWaveSquare => ({
      square: {
        file: Number(element.dataset.file),
        rank: Number(element.dataset.rank),
      },
      matedKing: element.hasAttribute(matedKingAttribute),
    }),
  );
}

export function TsumeShogiClearAnimation({
  active,
  onClearAnimationComplete,
  children,
}: TsumeShogiClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;

    const squares = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>(waveSquareSelector) ??
        [],
    );
    const waveSquares = readWaveSquares(squares);
    const plan = planTsumeShogiClearWave(waveSquares);
    const elementsBySquare = new Map(
      waveSquares.map(({ square }, index) => [
        formatTsumeShogiSquareKey(square),
        squares[index],
      ]),
    );

    return playAnimations({
      animate() {
        return plan.steps.flatMap((step) => {
          const square = elementsBySquare.get(
            formatTsumeShogiSquareKey(step.square),
          );
          const timing = {
            duration: step.durationMs,
            delay: step.delayMs,
            easing: MOTION_EASING.celebrate,
          };
          return [
            square
              ?.querySelector<HTMLElement>(pieceSelector)
              ?.animate?.(
                step.matedKing ? matedKingKeyframes : wavePieceKeyframes,
                timing,
              ),
            // 玉の升も照りは波と同じ長さにし、照りの頂点を波の音に合わせる。
            square
              ?.querySelector<HTMLElement>(glowSelector)
              ?.animate?.(glowKeyframes, {
                ...timing,
                duration: CLEAR_WAVE_DURATION_MS,
              }),
          ].filter((animation) => animation !== undefined);
        });
      },
      completion: { type: "after-duration", durationMs: plan.totalMs },
      reducedMotionHoldMs: plan.totalMs,
      unanimatedHoldMs: plan.totalMs,
      onFinished: onClearAnimationComplete,
    });
  }, [active, onClearAnimationComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}
