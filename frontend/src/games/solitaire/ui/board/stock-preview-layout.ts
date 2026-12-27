/** 配った直後の山札の24枚が、2段にちょうど収まる数。 */
const columnCount = 12;
const rowCount = 2;
export const SOLITAIRE_STOCK_PREVIEW_GAP_PX = 3;
const minimumCardHeightPx = 26;
const maximumCardHeightPx = 40;
const cardHeightRatio = 0.8;
const rankSizeInHeightRatio = 0.55;
/** 「10」とマークを並べても、左右に余白が残る大きさ。 */
const rankSizeInWidthRatio = 0.43;
const markSizeInRankRatio = 0.76;

export type SolitaireStockPreviewLayout = {
  width: number;
  cardWidth: number;
  cardHeight: number;
  rankSize: number;
  markSize: number;
  height: number;
};

export function getSolitaireStockPreviewLayout(
  width: number,
): SolitaireStockPreviewLayout {
  const cardWidth =
    Math.floor(
      ((width - SOLITAIRE_STOCK_PREVIEW_GAP_PX * (columnCount - 1)) /
        columnCount) *
        // 端数の丸めで、段の最後の1枚が次の段へ落ちないようにする。
        100,
    ) / 100;
  const cardHeight = Math.min(
    maximumCardHeightPx,
    Math.max(minimumCardHeightPx, cardWidth * cardHeightRatio),
  );
  const rankSize = Math.min(
    cardHeight * rankSizeInHeightRatio,
    cardWidth * rankSizeInWidthRatio,
  );
  return {
    width,
    cardWidth,
    cardHeight,
    rankSize,
    markSize: rankSize * markSizeInRankRatio,
    height:
      cardHeight * rowCount + SOLITAIRE_STOCK_PREVIEW_GAP_PX * (rowCount - 1),
  };
}
