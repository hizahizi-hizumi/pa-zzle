import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";

// 書体による形・太さの差や絵文字化のリスクを避け、半透明でも重なりが濃くならない形にする。クラブの各部分は重なりが抜けないよう同じ向きに描く。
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
  size: number | string;
};

// 札の名前が読み上げを受け持つので、マークの二重読み上げを避ける。
export function SolitaireSuitMark({ suit, size }: SolitaireSuitMarkProps) {
  return (
    <svg
      aria-hidden="true"
      data-suit-mark={suit}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="currentColor"
      // 端数の位置に置かれても、丸めた枠で端を切らせない。
      className="inline-block shrink-0 overflow-visible"
    >
      <path d={suitPaths[suit]} />
    </svg>
  );
}
