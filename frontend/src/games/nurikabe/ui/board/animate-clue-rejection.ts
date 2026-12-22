import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

const clueShakeTiming: RejectionShakeTiming = {
  durationMs: 320,
  easing: "linear",
};

/** 数字の字面は1マスの3割ほどの幅しか無く、字面に対する割合では揺れが 1px に満たないので、字の大きさに対する長さで揺らす。 */
const clueShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-0.2em)", offset: 0.2 },
  { transform: "translateX(0.16em)", offset: 0.45 },
  { transform: "translateX(-0.1em)", offset: 0.7 },
  { transform: "translateX(0)" },
];

export function animateClueRejection(element: Element | null): void {
  playRejectionShake(element, clueShakeKeyframes, clueShakeTiming);
}
