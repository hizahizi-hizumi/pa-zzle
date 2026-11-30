import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";

/**
 * 札のマークの形（100 × 100 の枠）。書体の字で描くと、マークごとに別の書体へ落ちて大きさと太さがそろわず、iPhone では ♥ と ♦ が
 * 絵文字になることがあるので、4つとも同じ枠に収まる塗りの形で描く。
 * 1つのマークは1つの形にする。重なる形を別々に塗ると、跡の印のような半透明の色では重なった所だけが濃く見える。
 * クラブの3つの円と軸は、重なった所が抜けないように、どれも同じ回り（時計回り）で描く。
 */
const suitPaths = {
  spades:
    "M50 4C62 22 92 38 92 60C92 74 82 82 70 82C62 82 56 78 53 72C54 82 58 90 66 96H34C42 90 46 82 47 72C44 78 38 82 30 82C18 82 8 74 8 60C8 38 38 22 50 4Z",
  hearts:
    "M50 94C28 74 6 58 6 34C6 18 18 8 31 8C40 8 46 13 50 20C54 13 60 8 69 8C82 8 94 18 94 34C94 58 72 74 50 94Z",
  diamonds: "M50 4L88 50L50 96L12 50Z",
  clubs:
    "M50 8A20 20 0 1 1 49.99 8ZM27 38A20 20 0 1 1 26.99 38ZM73 38A20 20 0 1 1 72.99 38ZM40 46H60V64H40ZM53 60C54 78 58 88 66 96H34C42 88 46 78 47 60Z",
} as const satisfies Record<SolitaireSuit, string>;

type SolitaireSuitMarkProps = {
  suit: SolitaireSuit;
  /** 一辺の長さ（CSS の長さか px の数）。 */
  size: number | string;
};

/** 札のマーク1つ。色は置き場所の文字の色を受け継ぐ。読み上げは札の名前が受け持つので、マークは読み上げない。 */
export function SolitaireSuitMark({ suit, size }: SolitaireSuitMarkProps) {
  return (
    <svg
      aria-hidden="true"
      data-suit-mark={suit}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="currentColor"
      className="inline-block shrink-0"
    >
      <path d={suitPaths[suit]} />
    </svg>
  );
}
