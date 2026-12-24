import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const shakeTiming: RejectionShakeTiming = {
  durationMs: 260,
  easing: "ease-out",
};

const shakeKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "translateX(-9%)" },
  { transform: "translateX(9%)" },
  { transform: "translateX(-5%)" },
  { transform: "none" },
];

/** なぞって置こうとした数字が既にほかのマスにあることを、その数字を揺らして知らせる。 */
export function animateBlockingNumber(
  boardElement: HTMLElement,
  number: number,
): void {
  playRejectionShake(
    boardElement.querySelector(`[data-number="${number}"]`),
    shakeKeyframes,
    shakeTiming,
  );
}
