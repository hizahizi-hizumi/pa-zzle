import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";
import { solitaireSuitSymbols } from "@/games/solitaire/puzzle/card-text";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";

const suitsBySymbol = new Map<string, SolitaireSuit>(
  Object.entries(solitaireSuitSymbols).map(([suit, symbol]) => [
    symbol,
    suit as SolitaireSuit,
  ]),
);

type SolitaireCardTextProps = {
  text: string;
};

/**
 * 札の名前を含む言葉。マークは本番の札と同じ描いた形で、字の高さに合わせて描き、読み上げには字のマークを渡す。
 * 字のマークは、書体によって大きさと形がそろわず、絵文字にもなるので描き替える。
 */
export function SolitaireCardText({ text }: SolitaireCardTextProps) {
  return [...text].map((character, index) => {
    const suit = suitsBySymbol.get(character);
    return suit === undefined ? (
      character
    ) : (
      // 言葉は描き直しても並びが変わらないので、字の位置で見分ける。
      // biome-ignore lint/suspicious/noArrayIndexKey: 言葉の中の字の位置は変わらない。
      <span key={index} className="inline-flex align-[-0.05em]">
        <SolitaireSuitMark suit={suit} size="0.8em" />
        <span className="sr-only">{character}</span>
      </span>
    );
  });
}
