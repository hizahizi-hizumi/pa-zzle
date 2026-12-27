import type { LineConnectBlockedStep } from "@/games/line-connect/puzzle/drawing";
import type { LineConnectNotice } from "@/games/line-connect/puzzle/drawing-notice";
import {
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
  lineConnectTightThreadLayerWidths,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE,
  LINE_CONNECT_THREAD_LAYER_ATTRIBUTE,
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

/** 進めなかった丸とマスの印が消えるまで。 */
export const LINE_CONNECT_BLOCKED_MARK_MS = 450;
const fadingMarkKeyframes: Keyframe[] = [
  { opacity: 1 },
  { opacity: 1, offset: 0.6 },
  { opacity: 0 },
];

/** 太い線の先が、線の端まで伸びるまでか、縮むまで。 */
const THREAD_SWEEP_MS = 260;
/** 先細りの先が通り過ぎるまで。重ねた線を、この間に1枚ずつずらして動かす。 */
const THREAD_TAPER_MS = 100;
const THREAD_CHANGE_MS = THREAD_SWEEP_MS + THREAD_TAPER_MS;
/** つながった手応えに、いったん太るか縮んで戻るまで。 */
const TIGHTEN_PULSE_MS = 210;
/** 線と両端の丸が、つながった動きを終えるまで。 */
export const LINE_CONNECT_CONNECTED_MS =
  THREAD_CHANGE_MS + TIGHTEN_PULSE_MS / 2;
/** 切れる前の線を見せてから、引き始めるまで。 */
const UNRAVEL_DELAY_MS = 60;

const LEFTOVER_APPEAR_MS = 140;

const PULSED_THREAD_WIDTH = LINE_CONNECT_TIGHT_THREAD_WIDTH * 1.3;
const threadPulseKeyframes: Keyframe[] = [
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
  PULSED_THREAD_WIDTH,
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
].map((width) => ({ strokeWidth: `${width}px` }));

// 破線は、`pathLength` を 1 にした線で使う。
const shrinkingThreadKeyframes: Keyframe[] = [
  { strokeDasharray: "1 1", strokeDashoffset: "0" },
  { strokeDasharray: "1 1", strokeDashoffset: "1" },
];

/** `from` は、線の始めを 0、終わりを 1 とした、両端へ伸び始める所。 */
function createSpreadingThreadKeyframes(from: number): Keyframe[] {
  return [
    { strokeDasharray: "0 1", strokeDashoffset: String(-from), opacity: 0 },
    { opacity: 1, offset: 0.05 },
    { strokeDasharray: "1 1", strokeDashoffset: "0", opacity: 1 },
  ];
}

const terminalTightenKeyframes: Keyframe[] = [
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

/** 余ったマスの知らせは、つながった線が太くなり終えてから見せる。 */
function animateLeftover(elements: readonly Element[]): void {
  animateAll(elements, [{ opacity: 0 }, { opacity: 1 }], {
    duration: LEFTOVER_APPEAR_MS,
    delay: THREAD_CHANGE_MS,
    easing: MOTION_EASING.enter,
    fill: "backwards",
  });
}

const blockedMarkParts = {
  "outside-board": null,
  "own-line": null,
  "other-terminal": "refusedTerminal",
  "not-adjacent": "unreachedMark",
  "stitched-line": "unreachedMark",
} as const satisfies Record<
  LineConnectBlockedStep["reason"],
  FigurePart | null
>;

function animateBlocked(
  figure: SVGSVGElement,
  { cell, reason }: Extract<LineConnectNotice, { change: "blocked" }>,
): void {
  const blockedTerminal =
    cell === null ? undefined : listParts(figure, "terminal", cell)[0];
  const line = blockedTerminal?.getAttribute(
    lineConnectFigureParts.terminalLine,
  );
  const shakenParts =
    line == null
      ? listParts(figure, "heldHead")
      : listParts(figure, "terminalLine", Number(line));
  for (const part of shakenParts) {
    playRejectionShake(part, shakeKeyframes, shakeTiming);
  }
  const mark = blockedMarkParts[reason];
  if (mark !== null) {
    animateAll(listParts(figure, mark), fadingMarkKeyframes, {
      duration: LINE_CONNECT_BLOCKED_MARK_MS,
      easing: "ease-out",
    });
  }
}

/** 重ねた線の細い方からの順番を、いちばん太いものを 1 として返す。 */
function readLayerRatio(thread: Element): number {
  return (
    Number(thread.getAttribute(LINE_CONNECT_THREAD_LAYER_ATTRIBUTE)) /
    (lineConnectTightThreadLayerWidths.length - 1)
  );
}

/** `cell` が、線の始めを 0、終わりを 1 として、どこにあるか。分からなければ終わりとみなす。 */
function getRoutePosition(
  figure: SVGSVGElement,
  line: number,
  cell: number | undefined,
): number {
  const cells = listParts(figure, "connectedThread", line)[0]
    ?.closest(`[${LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE}]`)
    ?.getAttribute(LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE)
    ?.split("-")
    .map(Number);
  const index =
    cells === undefined || cell === undefined ? -1 : cells.indexOf(cell);
  return cells === undefined || index === -1 ? 1 : index / (cells.length - 1);
}

/** 細い線が、つないだ先端から両端の丸へ向かって太くなる。 */
function animateTightening(
  figure: SVGSVGElement,
  line: number,
  from: number | undefined,
): void {
  animateAll(
    listParts(figure, "tighteningThread", line),
    [{ opacity: 1 }, { opacity: 1 }],
    { duration: THREAD_CHANGE_MS },
  );
  const keyframes = createSpreadingThreadKeyframes(
    getRoutePosition(figure, line, from),
  );
  for (const thread of listParts(figure, "connectedThread", line)) {
    thread.animate?.(keyframes, {
      duration: THREAD_SWEEP_MS,
      delay: readLayerRatio(thread) * THREAD_TAPER_MS,
      easing: MOTION_EASING.standard,
      fill: "backwards",
    });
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
  // 離す前から見せていたつながった線は、消さずに太さだけで応える。
  if (previewed) {
    animateAll(
      listParts(figure, "connectedThread", line).filter(
        (thread) => readLayerRatio(thread) === 1,
      ),
      threadPulseKeyframes,
      { duration: TIGHTEN_PULSE_MS, easing: MOTION_EASING.standard },
    );
  } else {
    animateTightening(figure, line, from);
  }
  animateAll(
    listParts(figure, "terminalLine", line),
    terminalTightenKeyframes,
    {
      duration: TIGHTEN_PULSE_MS,
      delay: previewed ? 0 : LINE_CONNECT_CONNECTED_MS - TIGHTEN_PULSE_MS,
      easing: MOTION_EASING.standard,
    },
  );
  animateLeftover(listParts(figure, "leftoverCell"));
}

/** 切れた所から両側へ、太い線が引いて、下の細い線に替わる。 */
function animateUnraveling(figure: SVGSVGElement, line: number): void {
  animateAll(
    listParts(figure, "unravelingLine", line),
    [{ opacity: 1 }, { opacity: 1 }],
    { duration: UNRAVEL_DELAY_MS + THREAD_CHANGE_MS },
  );
  for (const thread of listParts(figure, "unravelingThread", line)) {
    thread.animate?.(shrinkingThreadKeyframes, {
      duration: THREAD_SWEEP_MS,
      delay: UNRAVEL_DELAY_MS + (1 - readLayerRatio(thread)) * THREAD_TAPER_MS,
      easing: MOTION_EASING.standard,
      fill: "both",
    });
  }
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

/** 盤の下の文を、余ったマスの印と同時に見せる。 */
export function animateLineConnectLeftoverText(
  text: Element | null,
  notice: LineConnectNotice,
): void {
  if (
    text !== null &&
    notice.change === "connected" &&
    !prefersReducedMotion()
  ) {
    animateLeftover([text]);
  }
}
