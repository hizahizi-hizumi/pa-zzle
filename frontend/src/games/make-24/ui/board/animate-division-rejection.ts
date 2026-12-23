import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const divisionShakeTiming: RejectionShakeTiming = {
  durationMs: 280,
  easing: "linear",
};

const divisionShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-5%)", offset: 0.2 },
  { transform: "translateX(4%)", offset: 0.45 },
  { transform: "translateX(-2%)", offset: 0.7 },
  { transform: "translateX(0)" },
];

export function animateMake24DivisionRejection(
  element: Element | null | undefined,
): void {
  playRejectionShake(element, divisionShakeKeyframes, divisionShakeTiming);
}
