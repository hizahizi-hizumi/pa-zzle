import {
  createSolitaireCard,
  SOLITAIRE_RANK_COUNT,
  type SolitaireSuit,
} from "@/games/solitaire/puzzle/card";
import {
  formatSolitaireRank,
  solitaireSuitSymbols,
} from "@/games/solitaire/puzzle/card-text";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";

const suitsBySymbol = new Map<string, SolitaireSuit>(
  Object.entries(solitaireSuitSymbols).map(([suit, symbol]) => [
    symbol,
    suit as SolitaireSuit,
  ]),
);

const rankTexts = Array.from({ length: SOLITAIRE_RANK_COUNT }, (_, index) =>
  formatSolitaireRank(createSolitaireCard("spades", index + 1)),
);

const cardNamePattern = new RegExp(
  `((?:${rankTexts.join("|")})?[${Object.values(solitaireSuitSymbols).join("")}][ぁ-ゖ]*)`,
  "u",
);

type SolitaireCardTextProps = {
  text: string;
};

export function SolitaireCardText({ text }: SolitaireCardTextProps) {
  // 札の名前で区切ると、奇数番目が札の名前になる。
  return text.split(cardNamePattern).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      // インラインSVGの前後で札名が分かれないように、直後の助詞まで改行しない塊にする。
      // biome-ignore lint/suspicious/noArrayIndexKey: 言葉の中の区切りの位置は変わらない。
      <span key={index} className="whitespace-nowrap">
        {[...part].map((character, characterIndex) => {
          const suit = suitsBySymbol.get(character);
          return suit === undefined ? (
            character
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: 札の名前の中の字の位置は変わらない。
            <span key={characterIndex} className="inline-flex align-[-0.05em]">
              <SolitaireSuitMark suit={suit} size="0.8em" />
              <span className="sr-only">{character}</span>
            </span>
          );
        })}
      </span>
    ),
  );
}
