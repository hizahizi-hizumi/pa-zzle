import {
  getSolitaireCardSuit,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import {
  formatSolitaireCardName,
  formatSolitaireRank,
} from "@/games/solitaire/puzzle/card-text";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import {
  getSolitaireSuitColor,
  solitaireTone,
} from "@/games/solitaire/ui/solitaire-tone";

type SolitaireStockPreviewProps = {
  stock: readonly SolitaireCard[];
  waste: readonly SolitaireCard[];
};

export function SolitaireStockPreview({
  stock,
  waste,
}: SolitaireStockPreviewProps) {
  const piles = [
    { label: "山札", cards: stock },
    { label: "捨て札", cards: waste },
  ];

  return (
    <section
      aria-label="山札と捨て札の中身"
      className="mx-auto max-h-[calc(100svh-12rem)] max-w-lg space-y-2 overflow-y-auto rounded-md bg-background p-2 shadow-raised"
    >
      <p className="text-play-context">めくる順</p>
      {stock.length + waste.length === 0 ? (
        <p className="text-meta text-muted-foreground">なし</p>
      ) : (
        <ol aria-label="めくる順" className="flex flex-wrap items-center gap-1">
          {piles.flatMap(({ label, cards }) =>
            cards.map((card, index) => {
              const suit = getSolitaireCardSuit(card);
              return (
                <li key={card} className="flex items-center gap-1">
                  {index === 0 && <span className="text-meta">{label}</span>}
                  <span
                    className="flex h-6 w-8 items-center justify-center gap-0.5 rounded-sm font-sans text-xs font-bold"
                    style={{
                      backgroundColor: solitaireTone.cardFace,
                      color: getSolitaireSuitColor(suit),
                      boxShadow: `inset 0 0 0 1px ${solitaireTone.cardEdge}`,
                    }}
                  >
                    <span className="sr-only">
                      {formatSolitaireCardName(card)}
                    </span>
                    <span aria-hidden="true">{formatSolitaireRank(card)}</span>
                    <SolitaireSuitMark suit={suit} size={10} />
                  </span>
                </li>
              );
            }),
          )}
        </ol>
      )}
      {waste.length > 0 && (
        <p className="text-meta text-muted-foreground">
          捨て札は山札に戻した後の順
        </p>
      )}
    </section>
  );
}
