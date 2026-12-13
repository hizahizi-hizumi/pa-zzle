import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const givenCellShakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "linear",
};

/**
 * 変えられない数字が、画面の文字の乱れのように横にぶれて2度暗くなる。
 * 横のぶれはマスの幅に対する割合で、1度目を大きく、2度目で収める。
 */
const givenCellShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)", opacity: 1 },
  { transform: "translateX(-10%)", opacity: 0.3, offset: 0.15 },
  { transform: "translateX(8%)", opacity: 1, offset: 0.35 },
  { transform: "translateX(-4%)", opacity: 0.3, offset: 0.6 },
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
