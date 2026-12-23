import type { LineConnectBlockedStep } from "@/games/line-connect/puzzle/drawing";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/LineConnectFigure";
import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const shakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "ease-out",
};

// SVG の中の要素の CSS の長さは、図の座標（マス幅 1）で読まれる。
const shakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-0.08px)" },
  { transform: "translateX(0.08px)" },
  { transform: "translateX(-0.04px)" },
  { transform: "translateX(0)" },
];

const UNREACHED_MARK_DURATION_MS = 420;
const unreachedMarkKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

/** 通れない丸を揺らす。丸でなければ、いま延ばせる先端を揺らし、届かないマスは一瞬だけ沈める。 */
export function animateBlockedStep(
  figure: SVGSVGElement | null,
  { cell, reason }: LineConnectBlockedStep,
): void {
  const terminal =
    cell === null
      ? null
      : figure?.querySelector(`[${lineConnectFigureParts.terminal}="${cell}"]`);
  playRejectionShake(
    terminal ?? figure?.querySelector(`[${lineConnectFigureParts.heldHead}]`),
    shakeKeyframes,
    shakeTiming,
  );
  if (reason === "not-adjacent") {
    figure
      ?.querySelector(`[${lineConnectFigureParts.unreachedMark}]`)
      ?.animate?.(unreachedMarkKeyframes, {
        duration: UNREACHED_MARK_DURATION_MS,
        easing: "ease-out",
      });
  }
}
