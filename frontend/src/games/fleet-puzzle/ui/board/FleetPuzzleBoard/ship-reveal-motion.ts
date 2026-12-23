import { MOTION_EASING } from "@/lib/motion";

/** 霧の影から船の姿へ替わる境い目が、船の端から端まで進む時間。長い船も1マスの船も同じにする。 */
const SHIP_REVEAL_DURATION_MS = 280;
const SHIP_WAVE_DELAY_MS = 110;
const SHIP_WAVE_DURATION_MS = 340;

/** 1マスの船は中心へ、続いた船は船に沿って、影が縮み切った姿。 */
const revealedScales = {
  center: "scale(0, 0)",
  row: "scale(0, 1)",
  column: "scale(1, 0)",
} as const;

export type ShipRevealDirection = keyof typeof revealedScales;

const waveKeyframes: Keyframe[] = [
  { opacity: 1, strokeWidth: "0.02" },
  { opacity: 1, strokeWidth: "0.3", offset: 0.55 },
  { opacity: 0, strokeWidth: "0.4" },
];

/** 決まった船の霧の影を端のマスから順に縮めて消し、船のまわりに波を1回だけ広げる。 */
export function animateShipReveal(container: HTMLElement): void {
  for (const piece of container.querySelectorAll<SVGElement>(
    '[data-motion="ship-reveal"]',
  )) {
    const cellCount = Number(piece.dataset.motionCount ?? 1);
    const durationMs = SHIP_REVEAL_DURATION_MS / cellCount;
    const direction = piece.dataset.motionDirection as ShipRevealDirection;
    const keyframes: Keyframe[] = [
      { opacity: 1, transform: "scale(1, 1)" },
      { opacity: 1, transform: revealedScales[direction] },
    ];
    piece.animate?.(keyframes, {
      duration: durationMs,
      delay: Number(piece.dataset.motionOrder ?? 0) * durationMs,
      easing: cellCount === 1 ? MOTION_EASING.standard : "linear",
      fill: "backwards",
    });
  }
  for (const wave of container.querySelectorAll('[data-motion="ship-wave"]')) {
    wave.animate?.(waveKeyframes, {
      duration: SHIP_WAVE_DURATION_MS,
      delay: SHIP_WAVE_DELAY_MS,
      easing: MOTION_EASING.enter,
    });
  }
}
