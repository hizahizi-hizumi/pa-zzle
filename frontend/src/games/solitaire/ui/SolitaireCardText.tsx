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

/** 札の名前（数とマーク。数の無いマークだけも含む）と、直後に続くかなの助詞。 */
const cardNamePattern = new RegExp(
  `((?:${rankTexts.join("|")})?[${Object.values(solitaireSuitSymbols).join("")}][ぁ-ゖ]*)`,
  "u",
);

type SolitaireCardTextProps = {
  text: string;
};

/**
 * 札の名前を含む言葉。マークは本番の札と同じ描いた形で、字の高さに合わせて描き、読み上げには字のマークを渡す。
 * 字のマークは、書体によって大きさと形がそろわず、絵文字にもなるので描き替える。
 * 描いたマークの前後では行を折れるので、数とマークと直後の助詞を折らない1つの塊にし、札の名前を行の途中で分けない。
 */
export function SolitaireCardText({ text }: SolitaireCardTextProps) {
  // 札の名前で区切ると、奇数番目が札の名前になる。
  return text.split(cardNamePattern).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      // 言葉は描き直しても並びが変わらないので、区切った位置で見分ける。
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
