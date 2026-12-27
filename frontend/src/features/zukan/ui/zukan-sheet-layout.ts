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

// 問題選択の段組みが決める値。`GameHomeScreen.css` と `GameSpine.css` に合わせる。
const WIDE_VIEWPORT_WIDTH_PX = 1024;
const BOOK_SIDE_MARGINS_PX = 24;
const WIDE_SHEET_WIDTH_PX = 664;

function findNarrowSpineWidthPx(viewportWidthPx: number): number {
  if (viewportWidthPx >= 480) return 53;
  return Math.floor(viewportWidthPx / 7.6);
}

export function estimateZukanSheetWidthPx(viewportWidthPx: number): number {
  return viewportWidthPx >= WIDE_VIEWPORT_WIDTH_PX
    ? WIDE_SHEET_WIDTH_PX
    : viewportWidthPx -
        BOOK_SIDE_MARGINS_PX -
        findNarrowSpineWidthPx(viewportWidthPx);
}
