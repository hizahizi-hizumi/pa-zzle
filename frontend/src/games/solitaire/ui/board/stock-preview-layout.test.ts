import {
  getSolitaireStockPreviewLayout,
  SOLITAIRE_STOCK_PREVIEW_GAP_PX,
} from "@/games/solitaire/ui/board/stock-preview-layout";

describe("getSolitaireStockPreviewLayout", () => {
  test.each([262, 333, 368, 431, 795])(
    "幅 %ipx に、配った直後の山札の24枚を2段で収めること",
    (width) => {
      const { cardWidth, cardHeight, height } =
        getSolitaireStockPreviewLayout(width);
      const rowWidth = cardWidth * 12 + SOLITAIRE_STOCK_PREVIEW_GAP_PX * 11;

      expect(rowWidth).toBeLessThanOrEqual(width);
      expect(height).toBe(cardHeight * 2 + SOLITAIRE_STOCK_PREVIEW_GAP_PX);
    },
  );
});
