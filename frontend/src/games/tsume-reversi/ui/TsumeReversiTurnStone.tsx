import { useLayoutEffect, useRef } from "react";

import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import {
  animateStoneFlip,
  FLIP_MS,
  getStoneTilt,
  showStoneBack,
  stoneSelector,
} from "@/games/tsume-reversi/ui/board/stone-flip";
import { TsumeReversiStone } from "@/games/tsume-reversi/ui/board/TsumeReversiStone";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type TsumeReversiTurnStoneProps = {
  /** 次に打つ側。どちらも打てないときは null。 */
  side: TsumeReversiSide | null;
  /** 直前に休みになった側。 */
  passedSide: TsumeReversiSide | null;
  operation: TsumeReversiOperation | null;
};

/** 休みの側の色に裏返ってから、打てずに揺れるまで。 */
const PASS_SHAKE_START_MS = 480;
const PASS_SHAKE_MS = 240;
/** 白が打つときに石を置くのと同じ頃に、次に打つ側の色へ戻る。 */
const PASS_RETURN_MS = 800;
const PASS_MS = PASS_RETURN_MS + FLIP_MS;

const FLIP_ANGLE_DEG = 0;

const passKeyframes: Keyframe[] = [
  ...[
    { atMs: 0, width: 1 },
    { atMs: FLIP_MS / 2, width: 0 },
    { atMs: FLIP_MS, width: 1 },
    { atMs: PASS_RETURN_MS, width: 1 },
    { atMs: PASS_RETURN_MS + FLIP_MS / 2, width: 0 },
    { atMs: PASS_MS, width: 1 },
  ].map(({ atMs, width }) => ({
    offset: atMs / PASS_MS,
    transform: getStoneTilt(FLIP_ANGLE_DEG, width),
  })),
];

const passShakeKeyframes: Keyframe[] = [
  { translate: "0" },
  { translate: "-18%" },
  { translate: "18%" },
  { translate: "-8%" },
  { translate: "0" },
];

/** 打てる所が無くて休む側の色を見せてから、次に打つ側の色へ戻す。動きを減らす設定では、色だけを替える。 */
function animatePass(stone: Element): Animation[] {
  const back = showStoneBack(stone, FLIP_MS / 2, PASS_RETURN_MS + FLIP_MS / 2);
  const motions = prefersReducedMotion()
    ? []
    : [
        stone.animate?.(passKeyframes, { duration: PASS_MS }),
        stone.animate?.(passShakeKeyframes, {
          delay: PASS_SHAKE_START_MS,
          duration: PASS_SHAKE_MS,
          easing: MOTION_EASING.standard,
        }),
      ];
  return [back, ...motions].filter((animation) => animation !== undefined);
}

/** 盤の上に置く、次に打つ石。 */
export function TsumeReversiTurnStone({
  side,
  passedSide,
  operation,
}: TsumeReversiTurnStoneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const animationsRef = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    if (
      operation?.type === "rejected" ||
      (operation !== null && operation.id === animatedOperationIdRef.current)
    ) {
      return;
    }
    // 続けて打った手と待ったでは、前の手の休みを見せ終えるのを待たない。
    for (const animation of animationsRef.current) {
      animation.cancel();
    }
    animationsRef.current = [];
    animatedOperationIdRef.current = operation?.id ?? null;
    const stone = containerRef.current?.querySelector(stoneSelector);
    if (operation === null || !stone) {
      return;
    }
    animationsRef.current =
      passedSide === null
        ? animateStoneFlip(stone, { angleDeg: FLIP_ANGLE_DEG, delayMs: 0 })
        : animatePass(stone);
  }, [operation, passedSide]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-turn-side={side ?? undefined}
      className="relative size-8 shrink-0"
    >
      {side !== null && <TsumeReversiStone side={side} />}
    </div>
  );
}
