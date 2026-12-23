import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";
import { LINE_CONNECT_ROPE_STITCH_WIDTH } from "@/games/line-connect/ui/board/figure-geometry";
import {
  LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE,
  LINE_CONNECT_PART_CELL_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";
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

/** 引き締めと刺し埋めが、つないだ先端からいちばん遠い丸へ届くまで。 */
const TIGHTEN_SWEEP_MS = 240;
/** 1マス分の縫い目が締まるまで。 */
const TIGHTEN_CELL_MS = 140;
/** 締まった手応えに、いったん太るか縮んで戻るまで。 */
const TIGHTEN_PULSE_MS = 210;
/** 糸が締まってから、そのマスの布が埋まり始めるまで。 */
const FILL_DELAY_MS = 70;
const TIGHTEN_MS = TIGHTEN_SWEEP_MS + TIGHTEN_CELL_MS;

const LOOSE_STITCH_WIDTH = LINE_CONNECT_ROPE_STITCH_WIDTH * 1.7;
/** 離す前から見せていたつながった線を、消さずに締める。 */
const PREVIEWED_STITCH_WIDTH = LINE_CONNECT_ROPE_STITCH_WIDTH * 1.6;
/** 綱のどの1目よりも長い、破線の1目。ずらして、1目を端から少しずつ見せる。 */
const STITCH_DASH_LENGTH = 1.3;
const STITCH_DASH = `${STITCH_DASH_LENGTH}px ${STITCH_DASH_LENGTH}px`;

/** 切れた所から、いちばん遠い所までほどけるまで。 */
const UNRAVEL_SWEEP_MS = 240;
const UNRAVEL_CELL_MS = 160;
/** ほどける前の綱を見せてから、ほどき始めるまで。 */
const UNRAVEL_DELAY_MS = 60;

const buttonTightenKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(0.92)", offset: 0.45 },
  { transform: "scale(1)" },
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

/**
 * 糸の部品を、`from` のマスから両側へ離れる順に並べ、いちばん遠いものを 1 とした順番を添える。
 * `direction` は、`from` から道筋の先へ離れるなら 1、手前へ離れるなら -1。
 */
function listPartsAlongThread(
  parts: readonly Element[],
  from: number | undefined,
): { element: Element; order: number; direction: 1 | -1 }[] {
  const cells = parts.map((part) =>
    Number(part.getAttribute(LINE_CONNECT_PART_CELL_ATTRIBUTE)),
  );
  const found = from === undefined ? -1 : cells.indexOf(from);
  const start = found < 0 ? parts.length - 1 : found;
  const farthest = Math.max(start, parts.length - 1 - start, 1);
  return parts.map((element, index) => ({
    element,
    order: Math.abs(index - start) / farthest,
    direction: index > start ? 1 : -1,
  }));
}

/** 並縫いが、つないだ先端から丸へ向かって引き締まり、追いかけるようにマスが刺し埋まる。 */
function animateTightening(
  figure: SVGSVGElement,
  line: number,
  from: number | undefined,
): void {
  animateAll(
    listParts(figure, "tighteningThread", line),
    [{ opacity: 1 }, { opacity: 1 }],
    { duration: TIGHTEN_MS },
  );
  for (const { element, order, direction } of listPartsAlongThread(
    listParts(figure, "connectedStitches", line),
    from,
  )) {
    // まだ締まっていない隣のマスへ先に出ないよう、締まった側から伸ばす。
    element.animate?.(
      [
        {
          strokeWidth: `${LOOSE_STITCH_WIDTH}px`,
          strokeDasharray: STITCH_DASH,
          strokeDashoffset: `${STITCH_DASH_LENGTH * direction}px`,
          opacity: 0,
        },
        { opacity: 1, offset: 0.3 },
        {
          strokeWidth: `${LINE_CONNECT_ROPE_STITCH_WIDTH}px`,
          strokeDasharray: STITCH_DASH,
          strokeDashoffset: "0px",
          opacity: 1,
        },
      ],
      {
        duration: TIGHTEN_CELL_MS,
        delay: order * TIGHTEN_SWEEP_MS,
        easing: MOTION_EASING.standard,
        fill: "backwards",
      },
    );
  }
  for (const part of ["connectedThread", "finishedCloth"] as const) {
    for (const { element, order } of listPartsAlongThread(
      listParts(figure, part, line),
      from,
    )) {
      element.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        duration: TIGHTEN_CELL_MS,
        delay: FILL_DELAY_MS + order * TIGHTEN_SWEEP_MS,
        easing: MOTION_EASING.enter,
        fill: "backwards",
      });
    }
  }
}

function animateConnected(
  figure: SVGSVGElement,
  {
    line,
    from,
    previewed,
  }: Extract<LineConnectNotice, { change: "connected" }>,
): void {
  if (previewed) {
    for (const { element, order } of listPartsAlongThread(
      listParts(figure, "connectedStitches", line),
      from,
    )) {
      element.animate?.(
        [
          { strokeWidth: `${LINE_CONNECT_ROPE_STITCH_WIDTH}px` },
          { strokeWidth: `${PREVIEWED_STITCH_WIDTH}px`, offset: 0.4 },
          { strokeWidth: `${LINE_CONNECT_ROPE_STITCH_WIDTH}px` },
        ],
        {
          duration: TIGHTEN_PULSE_MS,
          delay: order * TIGHTEN_SWEEP_MS,
          easing: MOTION_EASING.standard,
        },
      );
    }
  } else {
    animateTightening(figure, line, from);
  }
  animateAll(listParts(figure, "terminalLine", line), buttonTightenKeyframes, {
    duration: TIGHTEN_PULSE_MS,
    delay: TIGHTEN_SWEEP_MS,
    easing: MOTION_EASING.standard,
  });
  animateAll(
    listParts(figure, "leftoverCell"),
    [{ opacity: 0 }, { opacity: 1 }],
    {
      duration: TIGHTEN_CELL_MS,
      delay: TIGHTEN_MS,
      easing: MOTION_EASING.enter,
      fill: "backwards",
    },
  );
}

/** 切れた所から両側へ、綱がほどけて下の並縫いに替わり、連れ立って布の埋まりが引く。 */
function animateUnraveling(figure: SVGSVGElement, line: number): void {
  function listCutParts(part: FigurePart) {
    return listParts(figure, part, line).map((element) => ({
      element,
      distance: Number(
        element.getAttribute(LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE),
      ),
    }));
  }
  const cloths = listCutParts("unravelingCloth");
  const farthest = Math.max(
    ...cloths.map(({ distance }) => Math.abs(distance)),
    2,
  );

  function animateFromCut(
    parts: ReturnType<typeof listCutParts>,
    getKeyframes: (side: number) => Keyframe[],
  ) {
    for (const { element, distance } of parts) {
      element.animate?.(getKeyframes(Math.sign(distance)), {
        duration: UNRAVEL_CELL_MS,
        delay:
          UNRAVEL_DELAY_MS +
          ((Math.abs(distance) - 1) / (farthest - 1)) * UNRAVEL_SWEEP_MS,
        easing: MOTION_EASING.standard,
        fill: "both",
      });
    }
  }

  animateAll(
    listParts(figure, "unravelingLine", line),
    [{ opacity: 1 }, { opacity: 1 }],
    { duration: UNRAVEL_DELAY_MS + UNRAVEL_SWEEP_MS + UNRAVEL_CELL_MS },
  );
  animateFromCut(cloths, () => [{ opacity: 1 }, { opacity: 0 }]);
  animateFromCut(listCutParts("unravelingThread"), () => [
    { opacity: 1 },
    // 上の目が抜けた後に、下の糸だけを残さない。
    { opacity: 0, offset: 0.35 },
    { opacity: 0 },
  ]);
  animateFromCut(listCutParts("unravelingStitches"), (side) => [
    { strokeDasharray: STITCH_DASH, strokeDashoffset: "0px" },
    {
      strokeDasharray: STITCH_DASH,
      strokeDashoffset: `${-STITCH_DASH_LENGTH * side}px`,
    },
  ]);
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
  // 動きを減らす設定では、つながった姿と切れた姿を、描き直しただけで見せる。
  if (prefersReducedMotion()) {
    return;
  }
  if (notice.change === "connected") {
    animateConnected(figure, notice);
  }
  if (notice.change === "cut") {
    for (const { line } of notice.cuts) {
      animateUnraveling(figure, line);
    }
  }
  if ("previewedFrom" in notice) {
    animateTightening(figure, notice.line, notice.previewedFrom);
  }
}
