import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
  type RejectionShakeTiming,
} from "@/lib/motion";

type FigurePart = keyof typeof lineConnectFigureParts;

const shakeTiming: RejectionShakeTiming = {
  durationMs: 280,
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

/** 進めなかったマスの印が消えるまで。 */
export const LINE_CONNECT_BLOCKED_MARK_MS = 450;
const fadingMarkKeyframes: Keyframe[] = [
  { opacity: 0.85 },
  { opacity: 0.85, offset: 0.4 },
  { opacity: 0 },
];
/** ボタンの外へ広がる輪で、押し返したことを見せる。布の縁を越えないよう、輪の大きさまでで止める。 */
const spreadingRingKeyframes: Keyframe[] = [
  { opacity: 0.9, transform: "scale(0.45)" },
  { opacity: 0.9, transform: "scale(0.94)", offset: 0.55 },
  { opacity: 0, transform: "scale(1)" },
];

const TIGHTEN_MS = 300;
const buttonTightenKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.18)", offset: 0.35 },
  { transform: "scale(0.96)", offset: 0.7 },
  { transform: "scale(1)" },
];
/** 離す前から見せていたつながった帯を、細くせずに締める。 */
const previewedThreadScales = [1, 1.3, 1] as const;
const drawnThreadScales = [0.45, 1.3, 1] as const;
const appearKeyframes: Keyframe[] = [
  { opacity: 0, transform: "scale(0.6)" },
  { opacity: 1, transform: "scale(1)" },
];

function listParts(
  figure: SVGSVGElement,
  part: FigurePart,
  value?: number,
): Element[] {
  const attribute = lineConnectFigureParts[part];
  return Array.from(
    figure.querySelectorAll(
      value === undefined ? `[${attribute}]` : `[${attribute}="${value}"]`,
    ),
  );
}

function animateAll(
  elements: readonly Element[],
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): void {
  for (const element of elements) {
    element.animate?.(keyframes, options);
  }
}

function animateBlocked(
  figure: SVGSVGElement,
  { cell, reason }: Extract<LineConnectNotice, { change: "blocked" }>,
): void {
  const blockedButton =
    cell === null ? undefined : listParts(figure, "terminal", cell)[0];
  const line = blockedButton?.getAttribute(lineConnectFigureParts.terminalLine);
  const shakenParts =
    line == null
      ? listParts(figure, "heldHead")
      : listParts(figure, "terminalLine", Number(line));
  for (const part of shakenParts) {
    playRejectionShake(part, shakeKeyframes, shakeTiming);
  }
  const markOptions = {
    duration: LINE_CONNECT_BLOCKED_MARK_MS,
    easing: "ease-out",
  };
  animateAll(
    listParts(figure, "refusalRing"),
    prefersReducedMotion() ? fadingMarkKeyframes : spreadingRingKeyframes,
    markOptions,
  );
  if (reason === "not-adjacent" || reason === "stitched-line") {
    animateAll(
      listParts(figure, "unreachedMark"),
      fadingMarkKeyframes,
      markOptions,
    );
  }
}

/** 縫い目だった糸が太って帯になり、両端のボタンが引き締まる。余りの印は、その後に出す。 */
function animateConnected(
  figure: SVGSVGElement,
  { line, previewed }: Extract<LineConnectNotice, { change: "connected" }>,
): void {
  if (prefersReducedMotion()) {
    return;
  }
  const [startScale, tightScale, endScale] = previewed
    ? previewedThreadScales
    : drawnThreadScales;
  for (const thread of listParts(figure, "connectedThread", line)) {
    const width = Number(thread.getAttribute("stroke-width"));
    thread.animate?.(
      [
        { strokeWidth: `${width * startScale}px` },
        { strokeWidth: `${width * tightScale}px`, offset: 0.55 },
        { strokeWidth: `${width * endScale}px` },
      ],
      { duration: TIGHTEN_MS, easing: MOTION_EASING.standard },
    );
  }
  if (!previewed) {
    animateAll(
      [
        ...listParts(figure, "connectedStitches", line),
        ...listParts(figure, "finishedCloth", line),
      ],
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: TIGHTEN_MS, easing: MOTION_EASING.enter },
    );
  }
  animateAll(listParts(figure, "terminalLine", line), buttonTightenKeyframes, {
    duration: TIGHTEN_MS,
    easing: MOTION_EASING.standard,
  });
  animateAll(listParts(figure, "leftoverCell"), appearKeyframes, {
    duration: TIGHTEN_MS,
    delay: TIGHTEN_MS,
    easing: MOTION_EASING.enter,
    fill: "backwards",
  });
}

/** 操作の結果のうち、描き直しただけでは伝わらないものを動きで見せる。 */
export function animateLineConnectNotice(
  figure: SVGSVGElement | null,
  notice: LineConnectNotice,
): void {
  if (figure === null) {
    return;
  }
  if (notice.change === "blocked") {
    animateBlocked(figure, notice);
  }
  if (notice.change === "connected") {
    animateConnected(figure, notice);
  }
}
