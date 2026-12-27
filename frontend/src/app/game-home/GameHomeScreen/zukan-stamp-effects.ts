import {
  getZukanStampDurationMs,
  ZUKAN_STAMP_DURATION_MS,
  type ZukanStamp,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import { playZukanStampSound } from "@/app/game-home/GameHomeScreen/zukan-stamp-sound";
import { takeHeldZukanPiece } from "@/features/zukan/ui/zukan-held-piece";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import {
  getZukanPiecePath,
  ZUKAN_PIECE_VIEW_BOX,
} from "@/features/zukan/ui/zukan-piece-shape";
import { zukanProblemStatusOrder } from "@/features/zukan/ui/zukan-problem-status-appearance";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
import type { GameResultLevel } from "@/games/result";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

export type ZukanStampTier = {
  liftedScale: number;
  particleCount: number;
  shockwaveScale: number;
  shockwaveWidthPx: number;
  flashesOnLanding: boolean;
  isFinest: boolean;
  countPopScale: number;
};

const zukanStampTiers: Record<GameResultLevel, ZukanStampTier> = {
  clear: {
    liftedScale: 2.2,
    particleCount: 0,
    shockwaveScale: 2.6,
    shockwaveWidthPx: 2,
    flashesOnLanding: false,
    isFinest: false,
    countPopScale: 1.3,
  },
  good: {
    liftedScale: 2.4,
    particleCount: 0,
    shockwaveScale: 3,
    shockwaveWidthPx: 2,
    flashesOnLanding: false,
    isFinest: false,
    countPopScale: 1.35,
  },
  great: {
    liftedScale: 2.8,
    particleCount: 6,
    shockwaveScale: 3.6,
    shockwaveWidthPx: 2,
    flashesOnLanding: true,
    isFinest: false,
    countPopScale: 1.45,
  },
  perfect: {
    liftedScale: 3.4,
    particleCount: 14,
    shockwaveScale: 6,
    shockwaveWidthPx: 3,
    flashesOnLanding: true,
    isFinest: true,
    countPopScale: 1.9,
  },
};

export function getZukanStampTier(level: GameResultLevel): ZukanStampTier {
  return zukanStampTiers[level];
}

const APPEAR_EXTRA_SCALE = 0.2;
const APPEARED_OFFSET = 0.4;
const RAISED_LIFT_PX = -6;
// 着いた後に穴より小さく縮めたり大きく膨らませ直したりすると、はまった動きが巻き戻って見えるので、ぴったりの大きさで着かせ、わずかに沈ませるだけにする。
const LANDED_SCALE = 1;
const SUNK = { scale: 0.96, offset: 0.35 } as const;
const PREVIOUS_COLOR_FADE_END_OFFSET = 0.85;

const SHOCKWAVE_MIDWAY = { offset: 0.45, progress: 0.7, opacity: 0.7 } as const;
const PARTICLE_SIZE_PX = 5;
const PARTICLE_ANGLE_JITTER = 0.6;
const PARTICLE_DISTANCE_RANGE = { min: 0.6, spread: 0.5 } as const;
const PARTICLE_END_SCALE = 0.4;
const PARTICLE_SPIN_MAX_DEG = 180;
const FLASH_OPACITY = 0.55;
const FLASH_BLUR = 0.125;
const FINEST_SPARKLE_COLOR = "rgb(253 224 71)";
const FINEST_GLOW_OPACITY = 0.8;
const GLOW = { width: 0.3, blur: 0.12 } as const;
const FINEST_EFFECTS = {
  innerShockwave: { scaleRatio: 0.6, durationRatio: 0.8, widthPx: 2 },
  sparkles: { count: 6, distancePx: 28 },
  particleDistancePx: 46,
  flash: { durationMs: 260, scale: 2.6 },
  shake: { distancePx: 3, durationMs: 200 },
  // 写した絵の中央には着く前のマスが写っているので、上の押す姿が消えるより後まで残さない。
  push: { distancePx: 3, durationMs: ZUKAN_STAMP_DURATION_MS.settle },
  countPopMs: 360,
} as const;
const OTHER_EFFECTS = {
  particleDistancePx: 28,
  flash: { durationMs: 160, scale: 1.6 },
  countPopMs: 240,
} as const;
const SHAKE_OFFSETS = { push: 0.2, recoil: 0.5 } as const;
const PUSH_PEAK_OFFSET = 0.25;
const COUNT_POP_PEAK_OFFSET = 0.3;
const EFFECT_LAYER_Z_INDEX = "60";

export type ZukanStampParts = {
  face: Element;
  previous: Element | null;
  shadow: Element;
};

export function findZukanStampParts(square: Element): ZukanStampParts | null {
  const face = square.querySelector('[data-stamp-part="face"]');
  const shadow = square.querySelector('[data-stamp-part="shadow"]');
  return face && shadow
    ? {
        face,
        previous: square.querySelector('[data-stamp-part="previous"]'),
        shadow,
      }
    : null;
}

export type ZukanStampEffectLayer = {
  element: HTMLElement;
  toLayerY: (viewportY: number) => number;
  remove: () => void;
};

// 台紙のスクロール領域で効果が切れず、スクロールしてもマスから離れないようにする。
export function createZukanStampEffectLayer(
  scroller: HTMLElement,
): ZukanStampEffectLayer {
  const frame = document.createElement("div");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("data-zukan-stamp-effects", "");
  Object.assign(frame.style, {
    position: "fixed",
    inset: "0",
    pointerEvents: "none",
    zIndex: EFFECT_LAYER_Z_INDEX,
    overflow: "hidden",
  });
  const element = document.createElement("div");
  Object.assign(element.style, { position: "absolute", inset: "0" });
  frame.append(element);
  document.body.append(frame);
  const initialScrollTop = scroller.scrollTop;
  function scrolledBy() {
    return scroller.scrollTop - initialScrollTop;
  }
  function followScroll() {
    element.style.transform = `translateY(${-scrolledBy()}px)`;
  }
  scroller.addEventListener("scroll", followScroll);
  return {
    element,
    toLayerY(viewportY) {
      return viewportY + scrolledBy();
    },
    remove() {
      scroller.removeEventListener("scroll", followScroll);
      frame.remove();
    },
  };
}

type Point = { x: number; y: number };
type SquareBox = Point & { size: number };

const SQUARE_PIECE_SHAPE = "0,0,0,0";

function createPieceSvg(
  path: string,
  attributes: Record<string, string>,
): SVGSVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", ZUKAN_PIECE_VIEW_BOX);
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.style.overflow = "visible";
  const shape = document.createElementNS(namespace, "path");
  shape.setAttribute("d", path);
  shape.setAttribute("stroke-linejoin", "round");
  for (const [name, value] of Object.entries(attributes)) {
    shape.setAttribute(name, value);
  }
  svg.append(shape);
  return svg;
}

let glowSequence = 0;

function createPieceGlowSvg(
  path: string,
  color: string,
  { width, blur }: { width: number; blur: number },
): SVGSVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  glowSequence += 1;
  const maskId = `zukan-stamp-glow-mask-${glowSequence}`;
  const filterId = `zukan-stamp-glow-blur-${glowSequence}`;
  const svg = createPieceSvg(path, {
    fill: "none",
    stroke: color,
    "stroke-width": String(width),
    filter: `url(#${filterId})`,
  });
  const glow = svg.firstElementChild;
  const defs = document.createElementNS(namespace, "defs");
  defs.innerHTML = `<filter id="${filterId}" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="${blur}"/></filter><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-1" y="-1" width="3" height="3"><rect x="-1" y="-1" width="3" height="3" fill="#fff"/><path d="${path}" fill="#000"/></mask>`;
  const group = document.createElementNS(namespace, "g");
  // 光が内側へにじむと、下にある押す面がぼやけて見えるため、外側だけを残す。
  group.setAttribute("mask", `url(#${maskId})`);
  if (glow) {
    group.append(glow);
  }
  svg.replaceChildren(defs, group);
  return svg;
}

/** 拡大しながら毎コマぼかし直さないよう、光のにじみは絵の中に描いておく。 */
function createPieceFlashSvg(path: string, color: string): SVGSVGElement {
  const svg = createPieceSvg(path, { fill: color });
  const haze = createPieceSvg(path, { fill: color }).firstElementChild;
  glowSequence += 1;
  const filterId = `zukan-stamp-flash-blur-${glowSequence}`;
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  defs.innerHTML = `<filter id="${filterId}" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="${FLASH_BLUR}"/></filter>`;
  haze?.setAttribute("filter", `url(#${filterId})`);
  svg.prepend(defs, ...(haze ? [haze] : []));
  return svg;
}

function readSquareBox(element: Element): SquareBox {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    size: rect.width,
  };
}

class StampMotion {
  private readonly animations: Animation[] = [];
  private readonly elements: HTMLElement[] = [];
  private readonly timers: number[] = [];
  private readonly frames = new Set<number>();

  constructor(private readonly layer: ZukanStampEffectLayer) {}

  animate(
    element: Element,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ): Animation {
    return this.track(element.animate(keyframes, options));
  }

  /** ほかで始めた動きも、取り消すときに一緒に止める。 */
  track(animation: Animation): Animation {
    this.animations.push(animation);
    return animation;
  }

  after(delayMs: number, then: () => void) {
    this.timers.push(window.setTimeout(then, delayMs));
  }

  whenFinished(animation: Animation, then: () => void) {
    animation.finished.then(then, function ignoreCancelled() {});
  }

  /** 測った位置を、効果を描く層の中の位置に直す。配置の計算をやり直させないよう、要素を足す前に1度だけ呼ぶ。 */
  locate(element: Element): SquareBox {
    const { x, y, size } = readSquareBox(element);
    return { x, y: this.layer.toLayerY(y), size };
  }

  eachFrame(durationMs: number, draw: (progress: number) => void) {
    const startedAt = performance.now();
    const { frames } = this;
    function step(now: number) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / durationMs));
      draw(progress);
      if (progress < 1) request();
    }
    function request() {
      const frame = window.requestAnimationFrame((now) => {
        frames.delete(frame);
        step(now);
      });
      frames.add(frame);
    }
    request();
  }

  spawn(
    at: Point,
    size: number,
    style: Partial<CSSStyleDeclaration>,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
    content?: Element,
  ) {
    const element = document.createElement("div");
    Object.assign(element.style, {
      position: "absolute",
      left: `${at.x - size / 2}px`,
      top: `${at.y - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      ...style,
    });
    if (content) {
      element.append(content);
    }
    this.layer.element.append(element);
    this.fadeAway(element, keyframes, options);
  }

  /** 動きを終えたら取り除く要素を動かす。 */
  fadeAway(
    element: HTMLElement,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    this.elements.push(element);
    const animation = this.animate(element, keyframes, {
      fill: "forwards",
      ...options,
    });
    animation.finished.then(
      function removeElement() {
        element.remove();
      },
      function ignoreCancelled() {},
    );
  }

  cancel() {
    for (const animation of this.animations) {
      animation.cancel();
    }
    for (const element of this.elements) {
      element.remove();
    }
    for (const timer of this.timers) {
      window.clearTimeout(timer);
    }
    for (const frame of this.frames) {
      window.cancelAnimationFrame(frame);
    }
  }
}

type ParticleBurst = { color: string; count: number; distancePx: number };

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/** 粒を1つずつ要素にすると、着いた瞬間に層が増えて動きが途切れるので、1枚の絵に描く。 */
function burstParticles(
  motion: StampMotion,
  at: SquareBox,
  bursts: readonly ParticleBurst[],
  durationMs: number,
) {
  const particles = bursts.flatMap(({ color, count, distancePx }) =>
    Array.from({ length: count }, (_, i) => {
      const angle =
        (Math.PI * 2 * (i + Math.random() * PARTICLE_ANGLE_JITTER)) / count;
      const distance =
        distancePx *
        (PARTICLE_DISTANCE_RANGE.min +
          Math.random() * PARTICLE_DISTANCE_RANGE.spread);
      return {
        color,
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        spin: (Math.random() * PARTICLE_SPIN_MAX_DEG * Math.PI) / 180,
      };
    }),
  );
  if (particles.length === 0) return;
  const reach = Math.max(...particles.map(({ x, y }) => Math.hypot(x, y)));
  const size = Math.ceil((reach + PARTICLE_SIZE_PX) * 2);
  const canvas = document.createElement("canvas");
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * ratio;
  canvas.height = size * ratio;
  Object.assign(canvas.style, {
    display: "block",
    width: "100%",
    height: "100%",
  });
  motion.spawn(
    at,
    size,
    {},
    [{ opacity: 1 }, { opacity: 1 }],
    { duration: durationMs },
    canvas,
  );
  const context = canvas.getContext("2d");
  if (context === null) return;
  motion.eachFrame(durationMs, function drawParticles(progress) {
    const eased = easeOut(progress);
    const side = PARTICLE_SIZE_PX * (1 - (1 - PARTICLE_END_SCALE) * eased);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1 - eased;
    for (const { color, x, y, spin } of particles) {
      context.setTransform(
        ratio,
        0,
        0,
        ratio,
        (size / 2 + x * eased) * ratio,
        (size / 2 + y * eased) * ratio,
      );
      context.rotate(spin * eased);
      context.fillStyle = color;
      context.fillRect(-side / 2, -side / 2, side, side);
    }
  });
}

function shockwave(
  motion: StampMotion,
  at: SquareBox,
  piecePath: string,
  color: string,
  {
    scale,
    durationMs,
    widthPx,
  }: { scale: number; durationMs: number; widthPx: number },
) {
  motion.spawn(
    at,
    at.size * 2,
    {},
    [
      { transform: "scale(1)", opacity: 1 },
      {
        transform: `scale(${1 + (scale - 1) * SHOCKWAVE_MIDWAY.progress})`,
        opacity: SHOCKWAVE_MIDWAY.opacity,
        offset: SHOCKWAVE_MIDWAY.offset,
      },
      { transform: `scale(${scale})`, opacity: 0 },
    ],
    { duration: durationMs, easing: MOTION_EASING.enter },
    createPieceSvg(piecePath, {
      fill: "none",
      stroke: color,
      "stroke-width": String(widthPx / at.size),
    }),
  );
}

function flash(
  motion: StampMotion,
  at: SquareBox,
  piecePath: string,
  color: string,
  { durationMs, scale }: { durationMs: number; scale: number },
) {
  motion.spawn(
    at,
    at.size * 2,
    {},
    [
      { transform: "scale(1)", opacity: FLASH_OPACITY },
      { transform: `scale(${scale})`, opacity: 0 },
    ],
    { duration: durationMs, easing: MOTION_EASING.enter },
    createPieceFlashSvg(piecePath, color),
  );
}

function glowWhileLifted(
  motion: StampMotion,
  at: SquareBox,
  piecePath: string,
  color: string,
  { liftedScale, durationMs }: { liftedScale: number; durationMs: number },
) {
  const size = at.size * liftedScale;
  motion.spawn(
    at,
    size * 2,
    {},
    [
      { opacity: 0 },
      { opacity: FINEST_GLOW_OPACITY, offset: APPEARED_OFFSET },
      { opacity: 0, transform: `scale(${1 / liftedScale})` },
    ],
    { duration: durationMs, easing: MOTION_EASING.standard },
    createPieceGlowSvg(piecePath, color, GLOW),
  );
}

/** 押し広げる範囲。着いたマスを中央に、周りの8マスとその外の縁までを含める。 */
const PUSHED_SPAN = 3.7;
const PUSHED_SOLID_RATIO = 0.8;

/** 着いたマスの周りを写した1枚を膨らませて、周りのピースを押し退けて見せる。外へ向けて薄め、動かない台紙との境目を見せない。 */
function pushSurroundings(
  motion: StampMotion,
  square: Element,
  size: number,
  { distancePx, durationMs }: { distancePx: number; durationMs: number },
) {
  const squareRect = square.getBoundingClientRect();
  const board = Array.from(
    square.parentElement?.querySelectorAll("[data-sheet-board]") ?? [],
  ).find((candidate) => {
    const { top, bottom } = candidate.getBoundingClientRect();
    return squareRect.top >= top - 1 && squareRect.top <= bottom;
  });
  if (board === undefined) return;
  const pictures = Array.from(board.querySelectorAll("canvas"));
  const patch = document.createElement("canvas");
  const context = patch.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const span = size * PUSHED_SPAN;
  patch.width = Math.max(1, Math.round(span * ratio));
  patch.height = patch.width;
  if (context !== null) {
    context.fillStyle = ZUKAN_SHEET_MATERIAL.boardColor;
    context.fillRect(0, 0, patch.width, patch.height);
    const left = squareRect.left - (span - size) / 2;
    const top = squareRect.top - (span - size) / 2;
    for (const picture of pictures) {
      const rect = picture.getBoundingClientRect();
      context.drawImage(
        picture,
        (rect.left - left) * ratio,
        (rect.top - top) * ratio,
        rect.width * ratio,
        rect.height * ratio,
      );
    }
    const middle = patch.width / 2;
    const fade = context.createRadialGradient(
      middle,
      middle,
      middle * PUSHED_SOLID_RATIO,
      middle,
      middle,
      middle,
    );
    fade.addColorStop(0, "#000");
    fade.addColorStop(1, "transparent");
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = fade;
    context.fillRect(0, 0, patch.width, patch.height);
  }
  patch.setAttribute("data-stamp-push", "");
  Object.assign(patch.style, {
    position: "absolute",
    left: `${(size - span) / 2}px`,
    top: `${(size - span) / 2}px`,
    width: `${span}px`,
    height: `${span}px`,
    maxWidth: "none",
    pointerEvents: "none",
  });
  // 押す姿は手前に見せたまま、台紙の絵にだけ重ねる。
  square.prepend(patch);
  motion.fadeAway(
    patch,
    [
      { transform: "scale(1)" },
      {
        transform: `scale(${1 + distancePx / size})`,
        offset: PUSH_PEAK_OFFSET,
      },
      { transform: "scale(1)" },
    ],
    { duration: durationMs, easing: MOTION_EASING.standard },
  );
}

function shakeSheet(
  motion: StampMotion,
  square: Element,
  { distancePx, durationMs }: { distancePx: number; durationMs: number },
) {
  const grid = square.parentElement;
  if (grid === null) {
    return;
  }
  motion.animate(
    grid,
    [
      { transform: "translateY(0)" },
      {
        transform: `translateY(${distancePx}px)`,
        offset: SHAKE_OFFSETS.push,
      },
      {
        transform: `translateY(${-distancePx / 2}px)`,
        offset: SHAKE_OFFSETS.recoil,
      },
      { transform: "translateY(0)" },
    ],
    { duration: durationMs, easing: MOTION_EASING.standard },
  );
}

function popStatusCount(
  motion: StampMotion,
  status: ZukanProblemStatus,
  { scale, durationMs }: { scale: number; durationMs: number },
) {
  const item = document.querySelectorAll(
    '[aria-label="状態ごとの問題の数"] > li',
  )[zukanProblemStatusOrder.indexOf(status)];
  if (item === undefined) {
    return;
  }
  // 広い画面では行が横いっぱいに広がるので、行ごと大きくすると、印と数がページの外へ出る。
  for (const part of item.querySelectorAll("[data-count-pop]")) {
    motion.animate(
      part,
      [
        { transform: "scale(1)" },
        { transform: `scale(${scale})`, offset: COUNT_POP_PEAK_OFFSET },
        { transform: "scale(1)" },
      ],
      { duration: durationMs, easing: MOTION_EASING.celebrate },
    );
  }
}

export type ZukanStampTarget = {
  square: Element;
  parts: ZukanStampParts;
  stamp: ZukanStamp;
};

type ZukanStampOptions = {
  layer: ZukanStampEffectLayer;
  playsSound: boolean;
  onLanded: () => void;
  onFinished: () => void;
};

function canAnimate({ face, shadow, previous }: ZukanStampParts): boolean {
  return [face, shadow, ...(previous ? [previous] : [])].every(
    (element) => typeof element.animate === "function",
  );
}

export function playZukanStamp(
  { square, parts, stamp }: ZukanStampTarget,
  { layer, playsSound, onLanded, onFinished }: ZukanStampOptions,
): () => void {
  if (prefersReducedMotion() || !canAnimate(parts)) {
    onLanded();
    onFinished();
    return function cancelNothing() {};
  }
  const motion = new StampMotion(layer);
  const tier = getZukanStampTier(stamp.level);
  const isFinest = tier.isFinest;
  const wholeDropMs = isFinest
    ? ZUKAN_STAMP_DURATION_MS.perfectDrop
    : ZUKAN_STAMP_DURATION_MS.drop;
  const impactTailMs = getZukanStampDurationMs(stamp) - wholeDropMs;
  // 運ばれてきたピースは、もう浮いていて今の色をしている。現れ直させず、浮いた所から落とす。
  const held = takeHeldZukanPiece(square);
  const dropMs =
    held === null ? wholeDropMs : wholeDropMs * (1 - APPEARED_OFFSET);
  const color = getComputedStyle(parts.face).color;
  const piecePath = getZukanPiecePath(
    square.getAttribute("data-piece-shape") ?? SQUARE_PIECE_SHAPE,
  );
  const liftPx = stamp.isRaised ? RAISED_LIFT_PX : 0;

  // 台紙の中のマスは台紙を送る枠の端で切れるので、運ばれてきたピースは、着くまで台紙の外に浮いた姿のまま落とす。
  const drop =
    held === null
      ? motion.animate(
          parts.face,
          [
            {
              transform: `scale(${tier.liftedScale + APPEAR_EXTRA_SCALE})`,
              opacity: 0,
              easing: MOTION_EASING.enter,
            },
            {
              transform: `translateY(${liftPx}px) scale(${tier.liftedScale})`,
              opacity: 1,
              offset: APPEARED_OFFSET,
              easing: MOTION_EASING.standard,
            },
            { transform: `scale(${LANDED_SCALE})`, opacity: 1 },
          ],
          { duration: dropMs, fill: "forwards" },
        )
      : motion.track(
          held.fallTo(LANDED_SCALE, {
            duration: dropMs,
            easing: MOTION_EASING.standard,
          }),
        );
  if (parts.previous) {
    motion.animate(
      parts.previous,
      held === null
        ? [
            { opacity: 1 },
            { opacity: 1, offset: APPEARED_OFFSET },
            { opacity: 0, offset: PREVIOUS_COLOR_FADE_END_OFFSET },
            { opacity: 0 },
          ]
        : [{ opacity: 0 }, { opacity: 0 }],
      { duration: dropMs, fill: "forwards" },
    );
  }
  if (held === null) {
    motion.animate(
      parts.shadow,
      [{ opacity: 1 }, { opacity: 1, offset: APPEARED_OFFSET }, { opacity: 0 }],
      { duration: dropMs },
    );
  }
  if (isFinest) {
    glowWhileLifted(motion, motion.locate(square), piecePath, color, {
      liftedScale: tier.liftedScale,
      durationMs: dropMs,
    });
  }

  // 着いたことは時刻の見込みではなく落とす動きの終わりで知らせ、音と数をマスに着いた姿に揃える。
  // 描画が遅れても、音や数をマスに着いた姿と揃えるため、描画完了に同期する。
  motion.whenFinished(drop, function impact() {
    const at = motion.locate(square);
    onLanded();
    motion.after(impactTailMs, onFinished);
    motion.animate(
      parts.face,
      [
        { transform: `scale(${LANDED_SCALE})`, opacity: 1 },
        {
          transform: `scale(${SUNK.scale})`,
          opacity: 1,
          offset: SUNK.offset,
        },
        { transform: "scale(1)", opacity: 1 },
      ],
      {
        duration: ZUKAN_STAMP_DURATION_MS.settle,
        easing: MOTION_EASING.standard,
      },
    );
    // 着いた姿を保っていた動きは、戻りの動きが引き継いだので外す。
    drop.cancel();
    held?.letGo();
    const effects = isFinest ? FINEST_EFFECTS : OTHER_EFFECTS;
    shockwave(motion, at, piecePath, color, {
      scale: tier.shockwaveScale,
      durationMs: impactTailMs,
      widthPx: tier.shockwaveWidthPx,
    });
    if (tier.flashesOnLanding) {
      flash(motion, at, piecePath, color, effects.flash);
    }
    const particles: ParticleBurst = {
      color,
      count: tier.particleCount,
      distancePx: effects.particleDistancePx,
    };
    if (isFinest) {
      const { innerShockwave } = FINEST_EFFECTS;
      shockwave(motion, at, piecePath, color, {
        scale: tier.shockwaveScale * innerShockwave.scaleRatio,
        durationMs: impactTailMs * innerShockwave.durationRatio,
        widthPx: innerShockwave.widthPx,
      });
      shakeSheet(motion, square, FINEST_EFFECTS.shake);
      pushSurroundings(motion, square, at.size, FINEST_EFFECTS.push);
    }
    burstParticles(
      motion,
      at,
      isFinest
        ? [
            particles,
            { color: FINEST_SPARKLE_COLOR, ...FINEST_EFFECTS.sparkles },
          ]
        : [particles],
      impactTailMs,
    );
    popStatusCount(motion, stamp.level, {
      scale: tier.countPopScale,
      durationMs: effects.countPopMs,
    });
    if (playsSound) {
      playZukanStampSound(stamp);
    }
  });

  return function cancel() {
    motion.cancel();
    held?.letGo();
  };
}
