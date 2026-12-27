import { flushSync } from "react-dom";
import { playPieceFramedSound } from "@/components/app-decision-sound";
import {
  holdZukanPieceOver,
  isZukanPieceHeldOver,
  takeHeldZukanPiece,
} from "@/features/zukan/ui/zukan-held-piece";
import { drawZukanPieceSvgContent } from "@/features/zukan/ui/zukan-piece-material";
import {
  findZukanPieceShape,
  getZukanPiecePath,
  ZUKAN_PIECE_VIEW_BOX,
} from "@/features/zukan/ui/zukan-piece-shape";
import {
  findZukanPlayPiecePath,
  getZukanSolvedPiecePath,
} from "@/features/zukan/ui/zukan-play-piece";
import { alignZukanResultPieceToFront } from "@/features/zukan/ui/zukan-result-piece-pose";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import type { ScreenTransitionCarrier } from "@/lib/screen-transition";

const ZUKAN_PIECE_TRANSIT_DURATION_MS = {
  land: 560,
  press: 180,
  settle: 140,
  stow: 420,
} as const;

/** 台紙のマスは、画面の行き来の動きの後ろで描かれる。戻る先のマスが描かれるのを待つ長さの上限（ms）。 */
const SQUARE_DRAW_WAIT_MS = 900;
const LAND_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";
const LIFT_PX = 18;
const LIFT_SCALE = 0.16;
const LIFTED_SHADOW = { dropPx: 16, blurPx: 9, opacity: 0.22 } as const;
const PRESS_SCALE = 0.88;
const SQUARE_SETTLE_WAIT_MS = 400;
/** 前回からの変化を見せる演出が始まらなかったときに、はめたピースを残さないための上限。 */
const SQUARE_COLOR_WAIT_MS = 1600;
/** 画素の境目に寄せる丸めで、額に見えている端の行も、わずかにはみ出して測れる。 */
const FRAMED_EDGE_SLACK_PX = 1;
const RIPPLE = {
  scale: 3.6,
  strokePx: 2.5,
  durationMs: 420,
  midway: { offset: 0.45, progress: 0.7, opacity: 0.7 },
} as const;
const STOW_EASING = "cubic-bezier(0.45, 0, 0.2, 1)";
const STOW_SCALE = 0.3;
const STOW_FADE_FROM = 0.75;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const RESULT_EMBLEM_SELECTOR = "[data-result-emblem]";
const RESULT_PIECE_SELECTOR = "[data-zukan-result-piece]";
const RESULT_COLLECTION_SELECTOR = "[data-result-collection]";
const RETURNED_SQUARE_SELECTOR = '[data-piece-shape][aria-current="true"]';
const FRAMED_SHEET_SELECTOR = "[data-sheet-columns]";
const PAINTING_SHEET_SELECTOR =
  '[data-screen-shared="surface"] [data-sheet-painting]';
const SHEET_PAINT_WAIT_MS = 600;
const CARRIES_TO_FRAME_ATTRIBUTE = "data-screen-carries-piece";

type SheetPlace = { gameId: string; difficulty: string; index: number };

type Landing = { x: number; y: number; width: number };

type CarriedPiece = {
  layer: SVGSVGElement;
  shadow: SVGSVGElement | null;
  place: SheetPlace | null;
  centerX: number;
  centerY: number;
  size: number;
};

type Framing = {
  showsChange: boolean;
  markFramed: () => void;
};
/** 自分の見せている台紙でなければ null を返す。 */
type FramedListener = (place: SheetPlace) => Framing | null;
const framedListeners = new Set<FramedListener>();

let placeOnTheWay: SheetPlace | null = null;
let placeToFrameWithoutMotion: SheetPlace | null = null;

function findFramings(place: SheetPlace): Framing[] {
  return Array.from(framedListeners).flatMap(
    (listener) => listener(place) ?? [],
  );
}

export function subscribeZukanPieceFramed(
  listener: FramedListener,
): () => void {
  framedListeners.add(listener);
  // 額が描かれる前に、動きが飛ばされたか、動きを見せずに行き来していたら、描かれたところで収める。
  frameWithoutMotion();
  return () => framedListeners.delete(listener);
}

function frameWithoutMotion(): void {
  if (placeToFrameWithoutMotion === null) return;
  const place = placeToFrameWithoutMotion;
  const framings = findFramings(place);
  if (framings.length === 0) return;
  placeToFrameWithoutMotion = null;
  if (findFramedLanding(place) === null) return;
  for (const { markFramed } of framings) markFramed();
}

function giveUpFlight(): void {
  if (placeOnTheWay === null) return;
  placeToFrameWithoutMotion = placeOnTheWay;
  placeOnTheWay = null;
  frameWithoutMotion();
}

let carried: CarriedPiece | null = null;
let framedRipple: SVGSVGElement | null = null;
// 正面へ揃えるのを待つ間はまだ運ぶものが無いので、その間に飛ばされたことを覚えておき、揃えた後に写さない。
let carryingSkipped = false;

function canAnimate(): boolean {
  return typeof document.body.animate === "function" && !prefersReducedMotion();
}

async function settled(animation: Animation): Promise<void> {
  await animation.finished.catch(() => {});
}

// 運んでいる動きを止めてから外し、外したピースの動きの終わりを待たずに、運ぶ動きを終えられるようにする。
function dropCarried(): void {
  if (carried !== null) {
    for (const animation of carried.layer.getAnimations()) animation.cancel();
    carried.layer.remove();
    carried.shadow?.remove();
  }
  carried = null;
  document.documentElement.removeAttribute(CARRIES_TO_FRAME_ATTRIBUTE);
}

function readSheetPlace(piece: SVGElement): SheetPlace | null {
  const { sheetGameId, sheetDifficulty, sheetIndex } = piece.dataset;
  return sheetGameId === undefined ||
    sheetDifficulty === undefined ||
    sheetIndex === undefined
    ? null
    : {
        gameId: sheetGameId,
        difficulty: sheetDifficulty,
        index: Number(sheetIndex),
      };
}

function readResultPlace(): SheetPlace | null {
  const piece = document.querySelector<SVGElement>(
    `${RESULT_EMBLEM_SELECTOR} ${RESULT_PIECE_SELECTOR}`,
  );
  return piece === null ? null : readSheetPlace(piece);
}

function liftResultPiece(): CarriedPiece | null {
  dropCarried();
  const emblem = document.querySelector<HTMLElement>(RESULT_EMBLEM_SELECTOR);
  const piece = emblem?.querySelector(RESULT_PIECE_SELECTOR);
  if (!emblem || !piece || !canAnimate()) return null;
  const { left, top, width, height } = emblem.getBoundingClientRect();
  const layer = piece.cloneNode(true) as SVGSVGElement;
  layer.removeAttribute("class");
  layer.removeAttribute("data-zukan-result-piece");
  layer.dataset.zukanCarriedPiece = "";
  const path = piece.querySelector("clipPath > path")?.getAttribute("d");
  if (path) drawCarried(layer, path);
  const { color } = getComputedStyle(piece);
  Object.assign(layer.style, {
    position: "fixed",
    left: `${left - width / 2}px`,
    top: `${top - height / 2}px`,
    width: `${width * 2}px`,
    height: `${height * 2}px`,
    overflow: "visible",
    pointerEvents: "none",
    color,
    zIndex: "var(--layer-overlay)",
  });
  document.body.append(layer);
  emblem.style.visibility = "hidden";
  carried = {
    layer,
    shadow: null,
    place: readSheetPlace(piece as SVGElement),
    centerX: left + width / 2,
    centerY: top + height / 2,
    size: width,
  };
  return carried;
}

function awaitsChangeStamp(square: HTMLElement): boolean {
  return square.dataset.changeStage === "waiting";
}

/** 変化を押す演出が運んだピースを引き取るまで待ち、演出が始まらないか飛ばされたときは、ここで片付ける。 */
async function releaseOntoSquare(
  { layer, shadow }: CarriedPiece,
  square: HTMLElement,
): Promise<void> {
  const deadline = performance.now() + SQUARE_COLOR_WAIT_MS;
  const wasHeld = isZukanPieceHeldOver(square);
  while (
    layer.isConnected &&
    square.isConnected &&
    awaitsChangeStamp(square) &&
    performance.now() < deadline
  ) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  if (!layer.isConnected) return;
  const isTaken = wasHeld && takeHeldZukanPiece(square) === null;
  if (isTaken) return;
  shadow?.remove();
  await settled(
    layer.animate([{ opacity: 0 }], {
      duration: ZUKAN_PIECE_TRANSIT_DURATION_MS.settle,
      easing: MOTION_EASING.exit,
      fill: "forwards",
    }),
  );
  if (carried?.layer === layer) {
    dropCarried();
  } else {
    layer.remove();
  }
}

async function findReturnedSquare(
  piece: CarriedPiece,
): Promise<HTMLElement | null> {
  const deadline = performance.now() + SQUARE_DRAW_WAIT_MS;
  while (carried === piece) {
    const square = document.querySelector<HTMLElement>(
      RETURNED_SQUARE_SELECTOR,
    );
    if (square !== null || performance.now() >= deadline) return square;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  return null;
}

function readSquareCenter(square: HTMLElement): Landing {
  const { left, top, width, height } = square.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width };
}

/**
 * 台紙は、開いた直後に列の数を決め直し、選んだマスが見えるよう自分でスクロールする。
 * マスの位置が続けて2回同じになるまで待ち、動いている途中のマスへ向けて運び始めない。
 */
async function landingSettled(
  layer: SVGSVGElement,
  readLanding: () => Landing,
): Promise<void> {
  const deadline = performance.now() + SQUARE_SETTLE_WAIT_MS;
  let previous = readLanding();
  while (layer.isConnected && performance.now() < deadline) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const current = readLanding();
    if (current.x === previous.x && current.y === previous.y) return;
    previous = current;
  }
}

function flightTo(
  { x, y, width }: Landing,
  fromX: number,
  fromY: number,
  size: number,
) {
  return { dx: x - fromX, dy: y - fromY, scale: width / size };
}

/** 詳細表示や変化を見せる演出で台紙がスクロールするので、置いた後もピースをマスから離さない。 */
function followLanding(
  layer: SVGSVGElement,
  shadow: SVGSVGElement,
  readLanding: () => Landing,
): Landing {
  const start = readLanding();
  function follow() {
    if (!layer.isConnected) return;
    const { x, y, width } = readLanding();
    const translate = `${x - start.x}px ${y - start.y}px`;
    // 描き直しで運ぶ先が外れている間は、最後の位置に置いておく。
    if (width > 0 && layer.style.translate !== translate) {
      layer.style.translate = translate;
      shadow.style.translate = translate;
    }
    requestAnimationFrame(follow);
  }
  requestAnimationFrame(follow);
  return start;
}

async function pressIntoSheet(
  layer: SVGSVGElement,
  landedTransform: string,
  scale: number,
): Promise<void> {
  await settled(
    layer.animate(
      [
        { transform: `${landedTransform} scale(${scale})` },
        { transform: `${landedTransform} scale(${scale * PRESS_SCALE})` },
        { transform: `${landedTransform} scale(${scale})` },
      ],
      {
        duration: ZUKAN_PIECE_TRANSIT_DURATION_MS.press,
        easing: MOTION_EASING.standard,
      },
    ),
  );
}

function spreadOutlineFromFramedPiece(
  layer: SVGSVGElement,
  landedTransform: string,
  scale: number,
): void {
  const path = layer.querySelector("clipPath > path")?.getAttribute("d");
  const squarePx = layer.getBoundingClientRect().width / 2;
  if (!path || squarePx === 0) return;
  const ripple = layer.cloneNode(false) as SVGSVGElement;
  delete ripple.dataset.zukanCarriedPiece;
  ripple.dataset.zukanPieceRipple = "";
  ripple.innerHTML = `<path d="${path}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="${RIPPLE.strokePx / squarePx}"/>`;
  layer.before(ripple);
  framedRipple = ripple;
  function scaled(ratio: number): string {
    return `${landedTransform} scale(${scale * ratio})`;
  }
  const { midway } = RIPPLE;
  void settled(
    ripple.animate(
      [
        { transform: scaled(1), opacity: 1 },
        {
          transform: scaled(1 + (RIPPLE.scale - 1) * midway.progress),
          opacity: midway.opacity,
          offset: midway.offset,
        },
        { transform: scaled(RIPPLE.scale), opacity: 0 },
      ],
      {
        duration: RIPPLE.durationMs,
        easing: MOTION_EASING.enter,
        fill: "forwards",
      },
    ),
  ).then(() => ripple.remove());
}

/** 変化を押す演出が待っているマスで、運んだピースを浮かせて待たせる大きさ。演出が無ければ 1。 */
function findHeldScale(square: HTMLElement): number {
  return awaitsChangeStamp(square) ? Number(square.dataset.changeLift ?? 1) : 1;
}

/** 影を毎コマぼかし直すと運ぶ動きが途切れるので、ぼかした影を1枚用意し、ピースの下で一緒に運ぶ。 */
function castFlightShadow(layer: SVGSVGElement): SVGSVGElement {
  const shadow = layer.cloneNode(false) as SVGSVGElement;
  delete shadow.dataset.zukanCarriedPiece;
  const path = layer.querySelector("clipPath > path")?.getAttribute("d");
  shadow.innerHTML = path ? `<path d="${path}" fill="#000"/>` : "";
  Object.assign(shadow.style, {
    filter: `blur(${LIFTED_SHADOW.blurPx}px)`,
    opacity: "0",
  });
  layer.before(shadow);
  return shadow;
}

/** 台紙が描き直されても運ぶ動きを止めないよう、描画と別に進む動きにする。 */
async function flyToLanding(
  screensSwapped: Promise<void>,
  layer: SVGSVGElement,
  readLanding: () => Landing,
  fromX: number,
  fromY: number,
  size: number,
  {
    holdOver,
    onLanded,
  }: {
    holdOver?: HTMLElement;
    onLanded?: (landedTransform: string, scale: number) => void;
  } = {},
): Promise<void> {
  // iOS Safari は、画面を入れ替える動きの途中で始めた要素の動きを、入れ替えが終わったときに初めから再生し直すので、入れ替わってから動かし始める。
  await screensSwapped;
  await landingSettled(layer, readLanding);
  if (!layer.isConnected) return;
  const shadow = castFlightShadow(layer);
  if (carried?.layer === layer) carried.shadow = shadow;
  const landing = followLanding(layer, shadow, readLanding);
  const heldScale = holdOver === undefined ? 1 : findHeldScale(holdOver);
  const isHeld = heldScale > 1;
  const { dx, dy, scale: landedScale } = flightTo(landing, fromX, fromY, size);
  const scale = landedScale * heldScale;
  const lifted = (1 + scale) / 2 + (isHeld ? 0 : LIFT_SCALE);
  const timing: KeyframeAnimationOptions = {
    duration: ZUKAN_PIECE_TRANSIT_DURATION_MS.land,
    easing: LAND_EASING,
    fill: "forwards",
  };
  const flight = layer.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      {
        transform: `translate(${dx / 2}px, ${dy / 2 - LIFT_PX}px) scale(${lifted})`,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
    ],
    timing,
  );
  shadow.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 0 },
      {
        transform: `translate(${dx / 2}px, ${dy / 2 - LIFT_PX + LIFTED_SHADOW.dropPx}px) scale(${lifted})`,
        opacity: LIFTED_SHADOW.opacity,
      },
      {
        transform: `translate(${dx}px, ${dy + (isHeld ? LIFTED_SHADOW.dropPx : 0)}px) scale(${scale})`,
        opacity: isHeld ? LIFTED_SHADOW.opacity : 0,
      },
    ],
    timing,
  );
  await settled(flight);
  if (!layer.isConnected) {
    shadow.remove();
    return;
  }
  if (isHeld && holdOver !== undefined) {
    // 一度マスに着けてから押す演出で浮かせ直すと、はまった動きが巻き戻って見えるので、浮かせたまま渡す。
    holdZukanPieceOver(holdOver, {
      fallTo(fallenScale, { duration, easing }) {
        const landed = `translate(${dx}px, ${dy}px) scale(${landedScale * fallenScale})`;
        const falling = { duration, easing, fill: "forwards" } as const;
        shadow.animate([{ transform: landed, opacity: 0 }], falling);
        return layer.animate([{ transform: landed }], falling);
      },
      letGo() {
        shadow.remove();
        layer.remove();
      },
    });
    return;
  }
  shadow.remove();
  const landedTransform = `translate(${dx}px, ${dy}px)`;
  layer.style.transform = `${landedTransform} scale(${scale})`;
  flight.cancel();
  onLanded?.(landedTransform, scale);
  await pressIntoSheet(layer, landedTransform, scale);
}

async function landPiece(screensSwapped: Promise<void>): Promise<void> {
  const piece = carried;
  if (piece === null) return;
  const { layer, centerX, centerY, size } = piece;
  const square = await findReturnedSquare(piece);
  if (carried !== piece) return;
  if (square === null) {
    await fadeAfterSwap(screensSwapped, piece);
    return;
  }
  square.scrollIntoView?.({ block: "nearest" });
  const shape = square.dataset.pieceShape;
  if (shape !== undefined) {
    reshapeCarried(layer, shape);
  }
  await flyToLanding(
    screensSwapped,
    layer,
    () => readSquareCenter(square),
    centerX,
    centerY,
    size,
    { holdOver: square },
  );
  if (carried === piece) void releaseOntoSquare(piece, square);
}

function reshapeCarried(layer: SVGSVGElement, shape: string): void {
  drawCarried(layer, getZukanPiecePath(shape));
}

/**
 * 運ぶピースを、`path` の輪郭で描き直す。
 * 写した結果のピースの切り抜きと階調の ID は、隠した結果のピースと同じで、隠した側の切り抜きが使われると何も描かれないので、運ぶピース自身の ID で描く。
 */
function drawCarried(layer: SVGSVGElement, path: string): void {
  layer.innerHTML = drawZukanPieceSvgContent({
    path,
    idPrefix: "zukan-carried-piece",
    face: "currentColor",
  });
}

function liftAlignedResultPiece():
  | Promise<CarriedPiece | null>
  | CarriedPiece
  | null {
  carryingSkipped = false;
  // 立体の結果ピースをそのまま平面の写しに替えると姿が跳ぶため、先に正面へ揃える。
  const aligning = alignZukanResultPieceToFront();
  if (aligning === null) return liftResultPiece();
  return aligning.then(() => (carryingSkipped ? null : liftResultPiece()));
}

function skipCarrying(): void {
  carryingSkipped = true;
  dropCarried();
  framedRipple?.remove();
}

async function fadeCarried(piece: CarriedPiece): Promise<void> {
  await settled(
    piece.layer.animate([{ opacity: 0 }], {
      duration: ZUKAN_PIECE_TRANSIT_DURATION_MS.settle,
      easing: MOTION_EASING.exit,
      fill: "forwards",
    }),
  );
  if (carried === piece) dropCarried();
}

async function fadeAfterSwap(
  screensSwapped: Promise<void>,
  piece: CarriedPiece,
): Promise<void> {
  await screensSwapped;
  if (carried === piece) await fadeCarried(piece);
}

function findFramedLanding(
  place: SheetPlace,
): { readLanding: () => Landing; shape: string } | null {
  const sheet = document.querySelector<HTMLElement>(
    `[data-screen-shared="surface"]${FRAMED_SHEET_SELECTOR}`,
  );
  const paper = sheet?.parentElement;
  if (
    !sheet ||
    !paper ||
    place.index < 0 ||
    sheet.dataset.sheetGameId !== place.gameId ||
    sheet.dataset.sheetDifficulty !== place.difficulty
  ) {
    return null;
  }
  const columnCount = Number(sheet.dataset.sheetColumns);
  const problemCount = Number(sheet.dataset.sheetProblemCount);
  const column = place.index % columnCount;
  const row = Math.floor(place.index / columnCount);
  function readLanding(): Landing {
    const { left, top, width } = (sheet as HTMLElement).getBoundingClientRect();
    const squareSize = width / columnCount;
    return {
      x: left + (column + 0.5) * squareSize,
      y: top + (row + 0.5) * squareSize,
      width: squareSize,
    };
  }
  const { y, width } = readLanding();
  const shown = paper.getBoundingClientRect();
  if (
    y - width / 2 < shown.top - FRAMED_EDGE_SLACK_PX ||
    y + width / 2 > shown.bottom + FRAMED_EDGE_SLACK_PX
  ) {
    return null;
  }
  return {
    readLanding,
    shape: findZukanPieceShape(
      place.index,
      problemCount,
      problemCount,
      columnCount,
    ),
  };
}

/** 額の台紙がはまったピースを描き終えるまで待ち、運んだピースを先に消して欠けて見せない。 */
async function framedSheetPainted(piece: CarriedPiece): Promise<void> {
  const deadline = performance.now() + SHEET_PAINT_WAIT_MS;
  while (
    carried === piece &&
    document.querySelector(PAINTING_SHEET_SELECTOR) !== null &&
    performance.now() < deadline
  ) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

async function landPieceInFrame(screensSwapped: Promise<void>): Promise<void> {
  const piece = carried;
  if (piece === null) return;
  const { layer, place, centerX, centerY, size } = piece;
  const landing = place === null ? null : findFramedLanding(place);
  if (place === null || landing === null) {
    giveUpFlight();
    document.documentElement.removeAttribute(CARRIES_TO_FRAME_ATTRIBUTE);
    await fadeAfterSwap(screensSwapped, piece);
    return;
  }
  const { readLanding, shape } = landing;
  reshapeCarried(layer, shape);
  // 変化かどうかは全問から求めるので、はまる瞬間に動きと音が遅れないよう、飛ばす前に求めておく。
  const framings = findFramings(place);
  await flyToLanding(
    screensSwapped,
    layer,
    readLanding,
    centerX,
    centerY,
    size,
    {
      onLanded(landedTransform, scale) {
        if (!framings.some(({ showsChange }) => showsChange)) return;
        spreadOutlineFromFramedPiece(layer, landedTransform, scale);
        playPieceFramedSound();
      },
    },
  );
  if (carried !== piece) return;
  placeOnTheWay = null;
  // 台紙が描き直しを始めたことを、続けて待つ側が見落とさないよう、その場で描画へ伝える。
  flushSync(() => {
    for (const { markFramed } of framings) markFramed();
  });
  await framedSheetPainted(piece);
  if (carried !== piece) return;
  await fadeCarried(piece);
}

async function stowPiece(): Promise<void> {
  const collection = document.querySelector(RESULT_COLLECTION_SELECTOR);
  const style = document.documentElement.style;
  if (collection === null) {
    style.setProperty("--screen-piece-entering", "0");
    clearScreenPiece();
    return;
  }
  const target = collection.querySelector(":scope > svg") ?? collection;
  // 次に解く画面は、結果のピースをしまった所から、ピースになって出てくる。形は、次の画面になってから `shapeEmergingPlayPiece` が渡し直す。
  style.setProperty("--screen-piece-entering", "1");
  pointScreenPieceAt(target, getZukanSolvedPiecePath(undefined));
  const piece = await liftAlignedResultPiece();
  if (piece === null) return;
  const { left, top, width, height } = target.getBoundingClientRect();
  const dx = left + width / 2 - piece.centerX;
  const dy = top + height / 2 - piece.centerY;
  await settled(
    piece.layer.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { opacity: 1, offset: STOW_FADE_FROM },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${STOW_SCALE})`,
          opacity: 0,
        },
      ],
      {
        duration: ZUKAN_PIECE_TRANSIT_DURATION_MS.stow,
        easing: STOW_EASING,
        fill: "forwards",
      },
    ),
  );
  if (carried === piece) dropCarried();
}

function pieceMask(piecePath: string): string {
  const svg = `<svg xmlns="${SVG_NAMESPACE}" viewBox="${ZUKAN_PIECE_VIEW_BOX}"><path d="${piecePath}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const SCREEN_PIECE_PROPERTIES = [
  "--screen-piece-mask",
  "--screen-piece-dx",
  "--screen-piece-dy",
  "--screen-piece-scale",
] as const;

function clearScreenPiece(): void {
  for (const property of SCREEN_PIECE_PROPERTIES) {
    document.documentElement.style.removeProperty(property);
  }
}

function pointScreenPieceAt(piece: Element, piecePath: string): void {
  const style = document.documentElement.style;
  const { left, top, width, height } = piece.getBoundingClientRect();
  style.setProperty(
    "--screen-piece-dx",
    `${left + width / 2 - window.innerWidth / 2}px`,
  );
  style.setProperty(
    "--screen-piece-dy",
    `${top + height / 2 - window.innerHeight / 2}px`,
  );
  // ピースの形になった画面は、短い辺を1辺とする。それを、渡されたピースの大きさまで小さくする。
  style.setProperty(
    "--screen-piece-scale",
    String(width / Math.min(window.innerWidth, window.innerHeight)),
  );
  style.setProperty("--screen-piece-mask", pieceMask(piecePath));
}

function pointSettleAtResultPiece(): void {
  const emblem = document.querySelector<HTMLElement>(RESULT_EMBLEM_SELECTOR);
  if (emblem === null) {
    clearScreenPiece();
    return;
  }
  pointScreenPieceAt(
    emblem,
    emblem.querySelector<SVGElement>(RESULT_PIECE_SELECTOR)?.dataset
      .piecePath ?? getZukanSolvedPiecePath(undefined),
  );
}

export const zukanPieceSettleCarrier: ScreenTransitionCarrier = {
  after: pointSettleAtResultPiece,
};

export const zukanPieceReturnCarrier: ScreenTransitionCarrier = {
  before() {
    const lifted = liftAlignedResultPiece();
    if (lifted instanceof Promise) return lifted.then(() => {});
  },
  after: landPiece,
  skip: skipCarrying,
};

export const zukanPieceHomeCarrier: ScreenTransitionCarrier = {
  before() {
    placeToFrameWithoutMotion = null;
    placeOnTheWay = readResultPlace();
    function markCarried(piece: CarriedPiece | null) {
      if (piece?.place != null) {
        // ピースに動く額を追わせないよう、運ぶ間は額と壁の動きを止める。
        document.documentElement.setAttribute(CARRIES_TO_FRAME_ATTRIBUTE, "");
      }
    }
    const lifted = liftAlignedResultPiece();
    if (lifted instanceof Promise) return lifted.then(markCarried);
    markCarried(lifted);
  },
  after: landPieceInFrame,
  skip() {
    skipCarrying();
    giveUpFlight();
  },
  withoutMotion() {
    placeToFrameWithoutMotion = readResultPlace();
  },
};

function shapeEmergingPlayPiece(): void {
  const style = document.documentElement.style;
  if (style.getPropertyValue("--screen-piece-entering") !== "1") return;
  const problemId = window.location.pathname.split("/").at(-1);
  style.setProperty(
    "--screen-piece-mask",
    pieceMask(getZukanSolvedPiecePath(problemId)),
  );
}

export const zukanPieceStowCarrier: ScreenTransitionCarrier = {
  before: stowPiece,
  after: shapeEmergingPlayPiece,
  skip: skipCarrying,
};

const PLAY_ENTRY_PIECE_SELECTOR = "[data-zukan-play-entry-emerge]";

export const zukanPieceEnterCarrier: ScreenTransitionCarrier = {
  before() {
    const piece = document.querySelector(PLAY_ENTRY_PIECE_SELECTOR);
    const piecePath = findZukanPlayPiecePath();
    const style = document.documentElement.style;
    if (piece === null || piecePath === null) {
      style.setProperty("--screen-piece-entering", "0");
      clearScreenPiece();
      return;
    }
    style.setProperty("--screen-piece-entering", "1");
    pointScreenPieceAt(piece, piecePath);
  },
};
