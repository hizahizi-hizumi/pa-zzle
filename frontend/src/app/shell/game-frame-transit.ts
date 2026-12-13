import { handOpeningZukanSheetRow } from "@/features/zukan/zukan-sheet-opening";
import {
  afterScreenTransition,
  type ScreenTransitionCarrier,
} from "@/lib/screen-transition";

const SHARED_PICTOGRAM_SELECTOR = '[data-screen-shared="pictogram"]';

function listPictogramAnimations(): Animation[] {
  const pictogram = document.querySelector(SHARED_PICTOGRAM_SELECTOR);
  return typeof pictogram?.getAnimations === "function"
    ? pictogram.getAnimations({ subtree: true })
    : [];
}

let heldPictogramTimes: (number | null)[] = [];

function holdSharedPictogram(): void {
  const animations = listPictogramAnimations();
  for (const animation of animations) animation.pause();
  heldPictogramTimes = animations.map(({ currentTime }) =>
    currentTime === null ? null : Number(currentTime),
  );
}

function resumeSharedPictogram(): void {
  const times = heldPictogramTimes;
  function hold(): Animation[] {
    const animations = listPictogramAnimations();
    if (animations.length === 0 || animations.length !== times.length) {
      return [];
    }
    for (const [index, animation] of animations.entries()) {
      animation.currentTime = times[index] ?? null;
      animation.pause();
    }
    return animations;
  }
  hold();
  let frame = requestAnimationFrame(() => {
    hold();
    frame = requestAnimationFrame(hold);
  });
  afterScreenTransition(() => {
    cancelAnimationFrame(frame);
    for (const animation of hold()) animation.play();
  });
}

const FRAMED_SHEET_SELECTOR = '[data-screen-shared="surface"]';
const OPEN_SHEET_SELECTOR = '[data-screen-shared="sheet"]';

type OpenSheet = {
  left: number;
  top: number;
  width: number;
  visibleTop: number;
  visibleBottom: number;
  columnCount: number;
};

type FramedSheet = {
  rect: DOMRect;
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
  return {
    rect,
    hiddenTop,
    shownHeight: shown.height,
    openingRow: Math.min(
      squareSize > 0 ? hiddenTop / squareSize : 0,
      Number(sheetLastOpenableRow ?? 0),
    ),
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
  };
}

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
  style.setProperty("--screen-zoom-dx", `${open.left - rect.left * scale}px`);
  style.setProperty("--screen-zoom-dy", `${top - rect.top * scale}px`);
  style.setProperty("--screen-sheet-left", `${rect.left}px`);
  style.setProperty("--screen-sheet-top", `${rect.top}px`);
  const shownTop = opensAtOpeningRow
    ? open.top
    : Math.max(open.top, open.visibleTop);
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
    holdSharedPictogram();
    framedSheetBefore = readFramedSheet();
    handOpeningZukanSheetRow(framedSheetBefore?.openingRow ?? 0);
  },
  after() {
    resumeSharedPictogram();
    pointZoomAtSheet(framedSheetBefore, readOpenSheet(), true);
  },
};

export const gameFrameLeaveCarrier: ScreenTransitionCarrier = {
  before() {
    holdSharedPictogram();
    openSheetBefore = readOpenSheet();
  },
  after() {
    resumeSharedPictogram();
    pointZoomAtSheet(readFramedSheet(), openSheetBefore, false);
  },
};
