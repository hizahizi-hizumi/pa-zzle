import {
  getSolitaireCardSuit,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  formatSolitaireCardName,
  formatSolitaireRank,
} from "@/games/solitaire/puzzle/card-text";
import {
  getSolitaireCardRadius,
  SOLITAIRE_CARD_LINE_SHADOW,
} from "@/games/solitaire/ui/board/card-layout";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import {
  SOLITAIRE_STOCK_PREVIEW_GAP_PX,
  type SolitaireStockPreviewLayout,
} from "@/games/solitaire/ui/board/stock-preview-layout";
import { getSolitaireSuitColor } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireStockPreviewProps = {
  stock: readonly SolitaireCard[];
  waste: readonly SolitaireCard[];
  layout: SolitaireStockPreviewLayout;
};

export function SolitaireStockPreview({
  stock,
  waste,
  layout,
}: SolitaireStockPreviewProps) {
  const wasteTop = waste.at(-1);
  return (
    <ol
      aria-label="山札の中身"
      className="flex w-fit flex-wrap"
      style={{ maxWidth: layout.width, gap: SOLITAIRE_STOCK_PREVIEW_GAP_PX }}
    >
      {[...waste, ...stock].map((card) => {
        const suit = getSolitaireCardSuit(card);
        const isWasteTop = card === wasteTop;
        const suitColor = getSolitaireSuitColor(suit);
        return (
          <li
            key={card}
            aria-current={isWasteTop ? "true" : undefined}
            className={cn(
              "flex items-center justify-center gap-px font-sans leading-none font-semibold tracking-tighter",
              isWasteTop ? "text-play-touch" : "bg-play-touch",
            )}
            style={{
              width: layout.cardWidth,
              height: layout.cardHeight,
              fontSize: layout.rankSize,
              borderRadius: getSolitaireCardRadius(layout.cardWidth),
              boxShadow: SOLITAIRE_CARD_LINE_SHADOW,
              // 選んだ面の緑に赤い字を載せると読めないので、マークの色の面にして、赤と黒の区別を残す。
              ...(isWasteTop
                ? { backgroundColor: suitColor }
                : { color: suitColor }),
            }}
          >
            <span className="sr-only">{formatSolitaireCardName(card)}</span>
            <span aria-hidden="true">{formatSolitaireRank(card)}</span>
            <SolitaireSuitMark suit={suit} size={layout.markSize} />
          </li>
        );
      })}
    </ol>
  );
}
