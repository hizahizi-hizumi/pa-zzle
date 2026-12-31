import type { HitofudePuzzleBlockedMove } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleDirection } from "@/games/hitofude-puzzle/puzzle/board";
import { hitofudePuzzleFigureParts } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { measureSvgUnitsPerScreenPx, playRefusalNudge } from "@/lib/motion";

// 印を読む間を確保しつつ、次の操作の邪魔になる前に消す。
export const BLOCKED_MARK_DURATION_MS = 700;
const blockedMarkKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

const directionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<HitofudePuzzleDirection, { x: number; y: number }>;

export function animateBlockedMove(
  figure: SVGSVGElement | null,
  blockedMove: HitofudePuzzleBlockedMove,
): void {
  const head = figure?.querySelector(`[${hitofudePuzzleFigureParts.head}]`);
  playRefusalNudge(head, {
    toward:
      blockedMove.direction === null
        ? undefined
        : directionVectors[blockedMove.direction],
    unitsPerScreenPx: measureSvgUnitsPerScreenPx(head),
  });
  if (blockedMove.cell !== null) {
    figure
      ?.querySelector(`[${hitofudePuzzleFigureParts.blockedMark}]`)
      ?.animate?.(blockedMarkKeyframes, {
        duration: BLOCKED_MARK_DURATION_MS,
      });
  }
}
