import { hitofudePuzzleFigureParts } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { prefersReducedMotion } from "@/lib/motion";

const DEAD_END_PULSE_DURATION_MS = 360;
const DEAD_END_PULSE_EASING = "ease-out";
// 指に隠れた先端の変化にも気づけるようにする。
const deadEndPulseKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.4)", offset: 0.35 },
  { transform: "scale(1)" },
];

export function animateDeadEnd(figure: SVGSVGElement | null): void {
  const head = figure?.querySelector(`[${hitofudePuzzleFigureParts.head}]`);
  if (typeof head?.animate !== "function" || prefersReducedMotion()) {
    return;
  }
  head.animate(deadEndPulseKeyframes, {
    duration: DEAD_END_PULSE_DURATION_MS,
    easing: DEAD_END_PULSE_EASING,
  });
}
