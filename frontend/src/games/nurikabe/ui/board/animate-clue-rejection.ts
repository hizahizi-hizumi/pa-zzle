import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const clueShakeTiming: RejectionShakeTiming = {
  durationMs: 240,
  easing: "linear",
};

/** 変えられない数字を、マスの幅に対する割合で小さく左右に揺らす。 */
const clueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-8%)", offset: 0.2 },
  { transform: "translateX(6%)", offset: 0.45 },
  { transform: "translateX(-3%)", offset: 0.7 },
  { transform: "translateX(0)" },
];

export function animateClueRejection(element: Element | null): void {
  playRejectionShake(element, clueShakeKeyframes, clueShakeTiming);
}
