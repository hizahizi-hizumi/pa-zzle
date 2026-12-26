import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const givenCellShakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "linear",
};

const givenCellShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)", opacity: 1 },
  { transform: "translateX(-8%)", opacity: 0.3, offset: 0.15 },
  { transform: "translateX(6.4%)", opacity: 1, offset: 0.35 },
  { transform: "translateX(-3.2%)", opacity: 0.3, offset: 0.6 },
  { transform: "translateX(0)", opacity: 1 },
];

export function animateGivenCellRejection(
  element: HTMLElement | undefined,
): void {
  playRejectionShake(
    element?.querySelector<HTMLElement>("[data-takuzu-tile]"),
    givenCellShakeKeyframes,
    givenCellShakeTiming,
  );
}
