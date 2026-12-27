import { handOpeningZukanSheetRow } from "@/features/zukan/zukan-sheet-opening";
import type { ScreenTransitionCarrier } from "@/lib/screen-transition";

const FRAMED_SHEET_SELECTOR = '[data-screen-shared="surface"]';
const FRAME_RAIL_SELECTOR = '[data-screen-shared="frame"] [data-frame-rail]';
const FRAME_SELECTOR = '[data-screen-shared="frame"]';
const FRAME_BOARD_SELECTOR = "[data-frame-board]";
const FRAME_FOOT_SELECTOR = "[data-frame-foot]";
const OPEN_SHEET_SELECTOR = '[data-screen-shared="sheet"]';

type OpenSheet = {
  left: number;
  top: number;
  width: number;
  visibleTop: number;
  visibleBottom: number;
  columnCount: number;
  headHeight: number;
  footHeight: number;
};

type FramedSheet = {
  rect: DOMRect;
  railHeight: number;
  hiddenTop: number;
  shownHeight: number;
  openingRow: number;
};

function readFramedSheet(): FramedSheet | null {
  const sheet = document.querySelector<HTMLElement>(FRAMED_SHEET_SELECTOR);
  const paper = sheet?.parentElement;
  if (!sheet || !paper) return null;
  const rect = sheet.getBoundingClientRect();
  const shown = paper.getBoundingClientRect();
  const { sheetColumns, sheetLastOpenableRow } = sheet.dataset;
  const hiddenTop = shown.top - rect.top;
  const squareSize = rect.width / Number(sheetColumns ?? 1);
  const rail = document.querySelector(FRAME_RAIL_SELECTOR);
  return {
    rect,
    railHeight: rail?.getBoundingClientRect().height ?? 0,
    hiddenTop,
    shownHeight: shown.height,
    openingRow: Math.min(
      squareSize > 0 ? hiddenTop / squareSize : 0,
      Number(sheetLastOpenableRow ?? 0),
    ),
  };
}

/** ゲームのホームの額の、見出しと始めるボタンを収めた上下の縁の太さ。縁に収めていなければ 0。 */
function readOpenFrameRails(): { headHeight: number; footHeight: number } {
  const frame = document.querySelector(FRAME_SELECTOR);
  const board = document.querySelector(FRAME_BOARD_SELECTOR);
  const foot = document.querySelector(FRAME_FOOT_SELECTOR);
  if (!frame || !board || !foot) return { headHeight: 0, footHeight: 0 };
  const { top, bottom } = frame.getBoundingClientRect();
  const edge = Number.parseFloat(getComputedStyle(frame).borderTopWidth) || 0;
  const footRect = foot.getBoundingClientRect();
  const isFootInFrame = Math.abs(bottom - edge - footRect.bottom) < 1;
  return {
    headHeight: Math.max(board.getBoundingClientRect().top - top - edge, 0),
    footHeight: isFootInFrame ? footRect.height : 0,
  };
}

function readOpenSheet(): OpenSheet | null {
  const sheet = document.querySelector(OPEN_SHEET_SELECTOR);
  const scroller = sheet?.parentElement;
  if (!sheet || !scroller) return null;
  const { left, top, width } = sheet.getBoundingClientRect();
  const visible = scroller.getBoundingClientRect();
  const columnCount = getComputedStyle(sheet)
    .gridTemplateColumns.split(" ")
    .filter((column) => column !== "").length;
  return {
    left,
    top,
    width,
    visibleTop: visible.top,
    visibleBottom: visible.bottom,
    columnCount: Math.max(columnCount, 1),
    ...readOpenFrameRails(),
  };
}

/**
 * 額の中の台紙の絵の上端（台紙の1行目）が、ゲームのホームの台紙で重なる所の上端。
 * ゲームのホームへ入るときは、台紙が見せ始める行まで送って開くので、今の台紙の上端からその分だけ上に重ねる。
 * ゲームのホームから出るときは、台紙の今の送り方で1行目がある所に重ねる。
 */
function findOverlapTop(
  framed: FramedSheet,
  open: OpenSheet,
  opensAtOpeningRow: boolean,
): number {
  return opensAtOpeningRow
    ? open.top - (framed.openingRow * open.width) / open.columnCount
    : open.top;
}

function pointZoomAtSheet(
  framed: FramedSheet | null,
  open: OpenSheet | null,
  opensAtOpeningRow: boolean,
) {
  if (framed === null || open === null || framed.rect.width === 0) return;
  const { rect } = framed;
  const top = findOverlapTop(framed, open, opensAtOpeningRow);
  const scale = open.width / rect.width;
  const style = document.documentElement.style;
  style.setProperty("--screen-zoom-scale", String(scale));
  style.setProperty("--screen-frame-rail", `${framed.railHeight}px`);
  style.setProperty("--screen-frame-head", `${open.headHeight}px`);
  style.setProperty("--screen-frame-foot", `${open.footHeight}px`);
  style.setProperty("--screen-zoom-dx", `${open.left - rect.left * scale}px`);
  style.setProperty("--screen-zoom-dy", `${top - rect.top * scale}px`);
  style.setProperty("--screen-sheet-left", `${rect.left}px`);
  style.setProperty("--screen-sheet-top", `${rect.top}px`);
  // ゲームのホームの台紙が見せている範囲の上端。入るときは、台紙がまだ送られていないので、台紙の上端がそのまま見せる範囲の上端になる。
  const shownTop = opensAtOpeningRow
    ? open.top
    : Math.max(open.top, open.visibleTop);
  // 絵は大きさを変えながら動くので、範囲は絵ではなく、動かない箱（絵の元の位置）からの距離で渡す。
  const insets = {
    "top-framed": framed.hiddenTop,
    "bottom-framed": rect.height - framed.hiddenTop - framed.shownHeight,
    "top-open": shownTop - rect.top,
    "right-open": rect.right - (open.left + open.width),
    "bottom-open": rect.bottom - open.visibleBottom,
    "left-open": open.left - rect.left,
  };
  for (const [name, inset] of Object.entries(insets)) {
    style.setProperty(`--screen-sheet-clip-${name}`, `${inset}px`);
  }
}

let framedSheetBefore: FramedSheet | null = null;
let openSheetBefore: OpenSheet | null = null;

export const gameFrameEnterCarrier: ScreenTransitionCarrier = {
  before() {
    framedSheetBefore = readFramedSheet();
    handOpeningZukanSheetRow(framedSheetBefore?.openingRow ?? 0);
  },
  after() {
    pointZoomAtSheet(framedSheetBefore, readOpenSheet(), true);
  },
};

export const gameFrameLeaveCarrier: ScreenTransitionCarrier = {
  before() {
    openSheetBefore = readOpenSheet();
  },
  after() {
    pointZoomAtSheet(readFramedSheet(), openSheetBefore, false);
  },
};
