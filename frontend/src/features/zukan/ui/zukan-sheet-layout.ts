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

// ゲームのホームの余白と段組みが決める値。`GameHomeScreen` のクラスと合わせる。
const SMALL_VIEWPORT_WIDTH_PX = 640;
const WIDE_VIEWPORT_WIDTH_PX = 1024;
const NARROW_SHEET_MARGIN_PX = 48;
const SMALL_SHEET_MARGIN_PX = 72;
const WIDE_SHEET_WIDTH_PX = 664;

const SHEET_SURROUNDINGS_MIN_HEIGHT_PX = 240;

/**
 * 画面の高さ `viewportHeightPx` でゲームのホームを開いたときに、台紙が見せられる高さ（px）の上限。
 * 台紙をどの行から見せて開けるかを、開く前に求めるのに使う。実際より低く見積もると、開いたときに台紙をその行まで送れない。
 */
export function estimateZukanSheetMaxVisibleHeightPx(
  viewportHeightPx: number,
): number {
  return Math.max(viewportHeightPx - SHEET_SURROUNDINGS_MIN_HEIGHT_PX, 0);
}

export function estimateZukanSheetWidthPx(viewportWidthPx: number): number {
  if (viewportWidthPx >= WIDE_VIEWPORT_WIDTH_PX) {
    return WIDE_SHEET_WIDTH_PX;
  }
  return (
    viewportWidthPx -
    (viewportWidthPx >= SMALL_VIEWPORT_WIDTH_PX
      ? SMALL_SHEET_MARGIN_PX
      : NARROW_SHEET_MARGIN_PX)
  );
}
