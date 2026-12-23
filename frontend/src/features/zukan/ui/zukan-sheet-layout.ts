const WIDE_SQUARE_SIZES = [
  { maxProblemCount: 250, sizePx: 40 },
  { maxProblemCount: 500, sizePx: 32 },
] as const;
const DEFAULT_WIDE_SQUARE_SIZE_PX = 26;

const NARROW_SQUARE_SIZES = [{ maxProblemCount: 250, sizePx: 30 }] as const;
const DEFAULT_NARROW_SQUARE_SIZE_PX = 24;

function findSquareSizePx(
  sizes: readonly { maxProblemCount: number; sizePx: number }[],
  defaultSizePx: number,
  problemCount: number,
): number {
  return (
    sizes.find(({ maxProblemCount }) => problemCount <= maxProblemCount)
      ?.sizePx ?? defaultSizePx
  );
}

export function getWideZukanSquareSizePx(problemCount: number): number {
  return findSquareSizePx(
    WIDE_SQUARE_SIZES,
    DEFAULT_WIDE_SQUARE_SIZE_PX,
    problemCount,
  );
}

export function getNarrowZukanSquareSizePx(problemCount: number): number {
  return findSquareSizePx(
    NARROW_SQUARE_SIZES,
    DEFAULT_NARROW_SQUARE_SIZE_PX,
    problemCount,
  );
}

/** 台紙のクラスの `lg:` と同じ境目にする。 */
const WIDE_MEDIA_QUERY = "(width >= 64rem)";

export function countZukanSheetColumns(
  widthPx: number,
  problemCount: number,
): number {
  const isWide = window.matchMedia?.(WIDE_MEDIA_QUERY).matches ?? false;
  const squareSizePx = isWide
    ? getWideZukanSquareSizePx(problemCount)
    : getNarrowZukanSquareSizePx(problemCount);
  return Math.max(1, Math.floor(widthPx / squareSizePx));
}

// ゲームのホームの余白と段組みが決める値。`GameHomeScreen` のクラスと CSS に合わせる。
const SMALL_VIEWPORT_WIDTH_PX = 640;
const WIDE_VIEWPORT_WIDTH_PX = 1024;
const SCREEN_PADDING_PX = 8;
const NARROW_SHEET_PADDING_PX = 8;
const SMALL_SHEET_PADDING_PX = 12;
const WIDE_SHEET_WIDTH_PX = 656;

/** `--border-width-frame` と同じ値。 */
function findFrameBorderWidthPx(viewportWidthPx: number): number {
  return Math.round(Math.min(8, Math.max(5, viewportWidthPx * 0.015)));
}

const SHEET_SURROUNDINGS_MIN_HEIGHT_PX = 180;

/** 見える高さを実際より低く見積もると、開いた台紙で到達できない行から開くことになるため、過小評価を避ける。 */
export function estimateZukanSheetMaxVisibleHeightPx(
  viewportHeightPx: number,
): number {
  return Math.max(viewportHeightPx - SHEET_SURROUNDINGS_MIN_HEIGHT_PX, 0);
}

export function estimateZukanSheetWidthPx(viewportWidthPx: number): number {
  if (viewportWidthPx >= WIDE_VIEWPORT_WIDTH_PX) {
    return WIDE_SHEET_WIDTH_PX;
  }
  const sheetPaddingPx =
    viewportWidthPx >= SMALL_VIEWPORT_WIDTH_PX
      ? SMALL_SHEET_PADDING_PX
      : NARROW_SHEET_PADDING_PX;
  return (
    viewportWidthPx -
    2 *
      (SCREEN_PADDING_PX +
        findFrameBorderWidthPx(viewportWidthPx) +
        sheetPaddingPx)
  );
}
