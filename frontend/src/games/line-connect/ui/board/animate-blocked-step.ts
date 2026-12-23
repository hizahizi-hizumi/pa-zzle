import { lineConnectFigureParts } from "@/games/line-connect/ui/board/LineConnectFigure";
import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const terminalShakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "ease-out",
};

// SVG の中の要素の CSS の長さは、図の座標（マス幅 1）で読まれる。
const terminalShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-0.08px)" },
  { transform: "translateX(0.08px)" },
  { transform: "translateX(-0.04px)" },
  { transform: "translateX(0)" },
];

/** 通れない丸を揺らす。 */
export function animateBlockedStep(
  figure: SVGSVGElement | null,
  cell: number,
): void {
  playRejectionShake(
    figure?.querySelector(`[${lineConnectFigureParts.terminal}="${cell}"]`),
    terminalShakeKeyframes,
    terminalShakeTiming,
  );
}
